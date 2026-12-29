import * as THREE from 'three';
import { CENTER_HEIGHT, WHEEL_RADIUS, engineRunning, type CarState } from '../../sim/car.ts';
import { groundHeight, type Leg } from '../../sim/leg.ts';
import { PLACES, PLACE, WOBBLY } from '../../sim/gear.ts';
import { MODELS, MODEL_IDS, type ModelId } from '../../sim/models.ts';
import { PART, PARTS } from '../../sim/parts.ts';
import type { Vec3 } from './geometry.ts';
import type { Stock } from './models/fittings.ts';
import { DOORWAY } from './models/shape.ts';
import type { PartLibrary } from './partLibrary.ts';
import { SKELETON, SKELETON_SCALE, SKELETON_TILT, buildCabin, buildShell } from './models/car.ts';
import {
  FULL_HEAT,
  STEERING,
  STEERING_TILT,
  type Cockpit,
  type Measure,
} from './models/cockpit.ts';
import { NECK } from './models/skeleton.ts';
import type { Pose } from './prediction.ts';
import { bake } from './render/bake.ts';
import type { SharedUniforms } from './render/surfaces.ts';

/** Da `sim/car.ts`: posizione del centro ruota rispetto alla base del modello. */
const REST_COMPRESSION = 0.15;
const MAX_DEBRIS = 8;
/** Inclinazione del cofano posteriore aperto. */
const LID_OPEN = -1.25;
const LUGGAGE_LIMITS = [0.5, 0.25, 0.001];

/** Pezzo che si è staccato e rotola per conto suo. */
interface Debris {
  object: THREE.Object3D;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  /** Altezza da terra a cui si ferma. */
  clearance: number;
}

/** I modelli già pronti: si costruiscono una volta e ogni auto ne prende una copia leggera. */
export interface VehicleKit {
  interior: THREE.Group;
  shells: Record<ModelId, { body: THREE.Group; cover: THREE.Group; stock: Stock; hinge: Vec3 }>;
  hands: THREE.Group;
  cockpits: Record<ModelId, Cockpit>;
  passenger: THREE.Group;
  skull: THREE.Group;
  luggage: THREE.Group[];
}

export function buildVehicleKit(shared: SharedUniforms): VehicleKit {
  const cabin = buildCabin();
  const shells = Object.fromEntries(
    MODEL_IDS.map((id) => {
      const { body, lid, stock, hinge } = buildShell(id);
      const ready = {
        davanti: bake(stock.davanti, shared),
        dietro: bake(stock.dietro, shared),
      };
      return [id, { body: bake(body, shared), cover: bake(lid, shared), stock: ready, hinge }];
    }),
  ) as VehicleKit['shells'];
  const cockpits = Object.fromEntries(
    MODEL_IDS.map((id) => {
      const { body, gauges } = cabin.cockpits[id];
      const ready = gauges.map((gauge) => ({ ...gauge, needle: bake(gauge.needle, shared) }));
      return [id, { body: bake(body, shared), gauges: ready }];
    }),
  ) as VehicleKit['cockpits'];
  return {
    interior: bake(cabin.interior, shared),
    shells,
    hands: bake(cabin.hands, shared),
    cockpits,
    passenger: bake(cabin.passenger, shared),
    skull: bake(cabin.skull, shared),
    luggage: cabin.luggage.map((item) => bake(item, shared)),
  };
}

/** Le stesse carrozzerie in color servizio pubblico: chi insegue non deve sembrare lo specchietto. */
export function repaint(kit: VehicleKit, [r, g, b]: Vec3): VehicleKit {
  const paint = (source: THREE.Group) => {
    const group = source.clone();
    for (const child of group.children as THREE.Mesh[]) {
      child.geometry = child.geometry.clone();
      const tint = (child.geometry.attributes.aTint as THREE.BufferAttribute).clone();
      for (let i = 0; i < tint.count; i++) {
        const [x, y, z] = [tint.getX(i), tint.getY(i), tint.getZ(i)];
        const [low, high] = [Math.min(x, y, z), Math.max(x, y, z)];
        // Ruggine, legno e cromature restano come sono: cambia solo la vernice.
        if (high - low < 0.12 || (x > y && x < 0.45)) continue;
        tint.setXYZ(i, r, g, b);
      }
      child.geometry.setAttribute('aTint', tint);
    }
    return group;
  };
  const shells = Object.fromEntries(
    MODEL_IDS.map((id) => {
      const { body, cover, ...rest } = kit.shells[id];
      return [id, { ...rest, body: paint(body), cover: paint(cover) }];
    }),
  ) as VehicleKit['shells'];
  return { ...kit, shells };
}

/** L'auto sullo schermo: segue lo stato della simulazione e non decide nulla. */
export class Vehicle {
  readonly root = new THREE.Group();
  private readonly model = new THREE.Group();
  /** Per ogni gruppo, il contenitore e che cosa contiene adesso. */
  private readonly slots: { holder: THREE.Group; shown: string }[];
  /** Accessori montati: il contenitore sta nel punto in cui sono avvitati. */
  private readonly extras: { holder: THREE.Group; shown: string }[];
  private readonly wheels: { pivot: THREE.Group; tyre: THREE.Group }[] = [];
  private readonly steeringWheel = new THREE.Group();
  private readonly hands: THREE.Group;
  /** Il defunto: scheletro seduto e, a parte, la testa che ciondola. */
  private readonly passenger = new THREE.Group();
  private readonly skull: THREE.Group;
  private readonly cockpits: Record<ModelId, Cockpit>;
  private readonly readings: Record<Measure, number> = { speed: 0, fuel: 0, heat: 0 };
  private readonly luggage: THREE.Group[];
  private readonly shells: Record<ModelId, { body: THREE.Group; lid: THREE.Group; stock: Stock }>;
  private shown: ModelId | null = null;
  private readonly debris: Debris[] = [];
  private readonly beam = new THREE.SpotLight(0xffdfae, 0, 75, 0.5, 0.8, 1.15);
  private readonly cabinLight = new THREE.PointLight(0xffb060, 0, 1.6, 1.6);
  private readonly bob = new THREE.Vector2();
  private readonly bobSpeed = new THREE.Vector2();
  private readonly lastVelocity = new THREE.Vector3();
  private lost = 0;
  private wheelLost = -1;
  /** Quanto è accesa la batteria adesso, tra 0 e 1. */
  private power = 1;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly library: PartLibrary,
    kit: VehicleKit,
    /** Le luci costano a ogni fotogramma: ce le ha solo l'auto di chi gioca. */
    lights = true,
  ) {
    this.root.add(this.model);
    this.model.position.y = -CENTER_HEIGHT;
    this.model.add(kit.interior.clone());
    this.shells = Object.fromEntries(
      MODEL_IDS.map((id) => {
        const { hinge } = kit.shells[id];
        const body = kit.shells[id].body.clone();
        const cover = kit.shells[id].cover.clone();
        // Il coperchio gira attorno alla cerniera.
        const lid = new THREE.Group();
        lid.position.set(...hinge);
        cover.position.copy(lid.position).negate();
        lid.add(cover);
        const { davanti, dietro } = kit.shells[id].stock;
        const stock = { davanti: davanti.clone(), dietro: dietro.clone() };
        body.add(lid, stock.davanti, stock.dietro);
        this.model.add(body);
        return [id, { body, lid, stock }];
      }),
    ) as Vehicle['shells'];
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      const tyre = new THREE.Group();
      pivot.add(tyre);
      this.model.add(pivot);
      this.wheels.push({ pivot, tyre });
    }
    this.mount(this.steeringWheel, STEERING, STEERING_TILT);
    this.slots = PARTS.map((_, i) => {
      const holder = i === PART.sterzo ? this.steeringWheel : new THREE.Group();
      if (i !== PART.sterzo) this.model.add(holder);
      return { holder, shown: '' };
    });
    this.extras = PLACES.map(() => {
      const holder = new THREE.Group();
      this.model.add(holder);
      return { holder, shown: '' };
    });
    this.hands = this.mount(kit.hands.clone(), STEERING, STEERING_TILT);
    this.cockpits = Object.fromEntries(
      MODEL_IDS.map((id) => {
        const body = kit.cockpits[id].body.clone();
        this.model.add(body);
        const gauges = kit.cockpits[id].gauges.map((gauge) => ({
          ...gauge,
          needle: this.mount(gauge.needle.clone(), gauge.position, gauge.tilt, body),
        }));
        return [id, { body, gauges }];
      }),
    ) as Record<ModelId, Cockpit>;

    const seat = new THREE.Group();
    seat.position.set(...SKELETON);
    seat.rotation.set(...SKELETON_TILT);
    seat.scale.setScalar(SKELETON_SCALE);
    this.skull = kit.skull.clone();
    this.skull.position.set(...NECK);
    seat.add(this.skull);
    this.passenger.add(kit.passenger.clone(), seat);
    this.model.add(this.passenger);

    this.luggage = kit.luggage.map((item) => {
      const group = item.clone();
      this.model.add(group);
      return group;
    });
    this.beam.position.set(2.15, 0.85, 0);
    this.beam.target.position.set(16, -0.1, 0);
    this.cabinLight.position.set(0.1, 1.2, 0.05);
    if (lights) this.model.add(this.beam, this.beam.target, this.cabinLight);
    scene.add(this.root);
  }

  /** Monta un pezzo rivolto verso chi guida, inclinato di `tilt`. */
  private mount(part: THREE.Group, position: Vec3, tilt: number, parent = this.model) {
    const outer = new THREE.Group();
    outer.position.set(...position);
    outer.rotation.y = -Math.PI / 2;
    const inner = new THREE.Group();
    inner.rotation.x = -tilt;
    inner.add(part);
    outer.add(inner);
    parent.add(outer);
    return part;
  }

  /** Aggiunge un oggetto espresso nelle coordinate del modello. */
  attach(object: THREE.Object3D): void {
    this.model.add(object);
  }

  /** Cambiando auto cambiano la carrozzeria e il posto di ogni pezzo. */
  private showModel(id: ModelId): void {
    if (id === this.shown) return;
    this.shown = id;
    for (const model of MODEL_IDS) {
      this.shells[model].body.visible = model === id;
      this.cockpits[model].body.visible = model === id;
    }
    for (const slot of [...this.slots, ...this.extras]) slot.shown = '';
  }

  /** Mette in mostra i pezzi montati adesso. */
  private showParts(car: CarState): void {
    this.showModel(car.model);
    car.parts.forEach(({ missing, fit }, i) => {
      const slot = this.slots[i];
      const wanted = missing ? 'vuoto' : String(fit);
      if (slot.shown === wanted) return;
      slot.shown = wanted;
      if (i === PART.ruote)
        this.wheels.forEach(({ tyre }, w) => {
          tyre.clear();
          if (missing) return;
          const wheel = this.library.mounted(i, fit);
          if (MODELS[car.model].wheels[w].z < 0) wheel.rotation.y = Math.PI;
          tyre.add(wheel);
        });
      else {
        slot.holder.clear();
        if (missing) return;
        const model =
          i === PART.sterzo
            ? this.library.mounted(i, fit)
            : this.library.inPlace(car.model, i, fit);
        slot.holder.add(model);
      }
    });
    this.showExtras(car);
    // Il carico sul tetto vuole un tetto, e che non ci sia già altro.
    const roof = car.parts[PART.carrozzeria]!;
    for (const i of [0, 1])
      this.luggage[i].visible =
        i >= this.lost && !roof.missing && roof.fit === 0 && !car.extras[PLACE.tetto];
    // La valigia si lega alla fiancata, e la sportiva non ne ha.
    if (car.model === 'cavalletta' || car.extras[PLACE.destra]) this.luggage[2].visible = false;
    else this.luggage[2].visible = this.lost < 3;
  }

  /** Gli accessori, e quanto ballano quelli allentati. */
  private showExtras(car: CarState): void {
    const pace = Math.min(1, Math.hypot(...car.velocity) / 14);
    const time = performance.now() / 1000;
    const roof = car.parts[PART.carrozzeria]!;
    const racked = roof.missing || roof.fit > 0 ? `castello ${roof.missing ? 0 : roof.fit}` : '';
    const { stock } = this.shells[car.model];
    stock.davanti.visible = !car.extras[PLACE.davanti];
    stock.dietro.visible = !car.extras[PLACE.dietro];
    car.extras.forEach((gear, place) => {
      const slot = this.extras[place];
      const door = place === PLACE.sinistra || place === PLACE.destra;
      const wanted = gear
        ? `${gear.part} ${gear.state.flaw} ${place === PLACE.tetto ? racked : ''}`
        : 'vuoto';
      if (slot.shown !== wanted) {
        slot.shown = wanted;
        slot.holder.clear();
        slot.holder.rotation.set(0, 0, 0);
        if (gear) {
          const model = this.library.fitted(car, place, gear.part, gear.state.flaw);
          // Le portiere girano sulle cerniere, il resto attorno al proprio centro.
          const hinge = door ? DOORWAY.hx : 0;
          slot.holder.position.copy(model.position).x += hinge;
          model.position.set(-hinge, 0, 0);
          slot.holder.add(model);
        }
      }
      if (!gear) return;
      // Chi sta per staccarsi pende da un lato e sbatte a ogni buca.
      const loose = Math.max(0, 1 - gear.grip / WOBBLY);
      const beat = Math.sin(time * 31 + place * 2) + 0.5 * Math.sin(time * 47 + place);
      const swing = loose * (0.1 + 0.09 * pace * beat);
      if (door) {
        const open = Math.max(0, loose * 0.45 + 2 * swing);
        slot.holder.rotation.set(0, place === PLACE.destra ? open : -open, 0.25 * swing);
      } else slot.holder.rotation.set(swing, 0, swing * 0.5);
    });
  }

  /** Da fuori due braccia senza proprietario farebbero concorrenza al passeggero. */
  showHands(visible: boolean): void {
    this.hands.visible = visible;
  }

  /** Il defunto viaggia solo sulla propria auto, cioè la prima. */
  showPassenger(visible: boolean): void {
    this.passenger.visible = visible;
  }

  /** Il cofano degli attrezzi si apre a chi si avvicina e si richiude da solo. */
  openBoot(open: boolean, dt: number): void {
    for (const { lid } of Object.values(this.shells))
      lid.rotation.z += ((open ? LID_OPEN : 0) - lid.rotation.z) * (1 - Math.exp(-7 * dt));
  }

  /** Auto nuova: tutto torna al suo posto. */
  reset(): void {
    for (const { object } of this.debris) this.scene.remove(object);
    this.debris.length = 0;
    this.lost = 0;
    this.wheelLost = -1;
    for (const item of this.luggage) item.visible = true;
  }

  update(pose: Pose, car: CarState, leg: Leg, night: number, dt: number): void {
    this.root.position.copy(pose.position);
    this.root.quaternion.copy(pose.rotation);
    this.showParts(car);
    this.moveWheels(car, dt);
    this.moveDials(car, night, dt);
    this.moveSkull(car, dt);

    const { health, missing } = car.parts[PART.carrozzeria]!;
    while (!missing && this.lost < LUGGAGE_LIMITS.length && health < LUGGAGE_LIMITS[this.lost]) {
      const item = this.luggage[this.lost++];
      if (item.visible) this.throwAway(item, car, 0.25);
      item.visible = false;
    }
    if (car.lost !== this.wheelLost) {
      if (car.lost >= 0) this.throwAway(this.wheels[car.lost].tyre, car, WHEEL_RADIUS * 0.4);
      this.wheelLost = car.lost;
    }
    this.moveDebris(leg, dt);
  }

  private moveWheels(car: CarState, dt: number): void {
    this.steeringWheel.rotation.z = Math.max(-1.7, Math.min(1.7, car.steer * 4.2));
    // Le mani scorrono sulla corona: seguendola tutta, le braccia coprirebbero la strada.
    this.hands.rotation.z = Math.max(-0.3, Math.min(0.3, this.steeringWheel.rotation.z * 0.3));
    car.wheels.forEach((wheel, i) => {
      const { pivot, tyre } = this.wheels[i];
      const { x, z } = MODELS[car.model].wheels[i];
      const y = WHEEL_RADIUS + wheel.compression - REST_COMPRESSION;
      const settle = 1 - Math.exp(-40 * dt);
      pivot.position.set(x, pivot.position.y + (y - pivot.position.y) * settle, z);
      pivot.rotation.y = i < 2 ? car.steer : 0;
      // Gomma a terra: schiacciata e storta.
      pivot.rotation.x = car.flat === i ? 0.09 * Math.sign(z) : 0;
      tyre.rotation.z = -wheel.angle;
      tyre.visible = car.lost !== i;
    });
  }

  private moveDials(car: CarState, night: number, dt: number): void {
    const battery = car.parts[PART.batteria]!.health;
    const flicker = battery < 0.5 && Math.random() < (0.55 - battery) * 0.5 ? 0.15 : 1;
    // A motore spento restano le luci di posizione: al bazar i fari in faccia non aiutano a vendere.
    const target = car.engineOn && car.stalled <= 0 ? flicker : 0.12;
    this.power += (target - this.power) * Math.min(1, 25 * dt);
    const speed = Math.hypot(...car.velocity) / MODELS[car.model].gears[3];
    const nervous = engineRunning(car) ? (0.02 + 0.05 * car.heat) * (Math.random() - 0.5) : 0;
    const { readings } = this;
    const settle = Math.min(1, 9 * dt);
    readings.speed += (speed + nervous * 0.5 - readings.speed) * settle;
    readings.fuel += (car.fuel - readings.fuel) * settle;
    readings.heat += (car.heat / FULL_HEAT - readings.heat) * settle;
    for (const { measure, needle, move } of this.cockpits[car.model].gauges)
      move(needle, Math.min(1.02, Math.max(-0.02, readings[measure])));
    const lit = Math.min(1, Math.max(0, night * 2.5 - 1)) * this.power;
    this.beam.intensity = 150 * lit * Math.min(1, 0.35 + battery);
    this.cabinLight.intensity = 0.07 * lit;
  }

  /** Il teschio ciondola in ritardo rispetto all'auto, come farebbe chiunque. */
  private moveSkull(car: CarState, dt: number): void {
    const velocity = new THREE.Vector3().fromArray(car.velocity);
    const push = velocity
      .clone()
      .sub(this.lastVelocity)
      .divideScalar(Math.max(dt, 1 / 240));
    this.lastVelocity.copy(velocity);
    push.applyQuaternion(this.root.quaternion.clone().invert()).clampLength(0, 25);
    const step = Math.min(dt, 1 / 30);
    this.bobSpeed.x += (-push.x * 1.1 - 90 * this.bob.x - 5 * this.bobSpeed.x) * step;
    this.bobSpeed.y +=
      (-push.z * 1.3 + push.y * 0.5 - 90 * this.bob.y - 5 * this.bobSpeed.y) * step;
    this.bob.addScaledVector(this.bobSpeed, step).clampLength(0, 0.6);
    this.skull.rotation.set(this.bob.y, this.bob.y * 0.7, -this.bob.x);
  }

  private throwAway(source: THREE.Object3D, car: CarState, clearance: number): void {
    const object = source.clone();
    object.visible = true;
    source.updateWorldMatrix(true, false);
    // I bagagli hanno l'origine sotto l'auto: si riporta il perno al loro centro.
    const box = new THREE.Box3().setFromObject(source);
    const center = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    holder.position.copy(center);
    source.matrixWorld.decompose(object.position, object.quaternion, object.scale);
    object.position.sub(center);
    holder.add(object);
    this.scene.add(holder);
    const side = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(2.5);
    this.debris.push({
      object: holder,
      velocity: new THREE.Vector3().fromArray(car.velocity).multiplyScalar(0.8).add(side).setY(3.2),
      spin: new THREE.Vector3().randomDirection().multiplyScalar(5),
      clearance,
    });
    if (this.debris.length > MAX_DEBRIS) this.scene.remove(this.debris.shift()!.object);
  }

  private moveDebris(leg: Leg, dt: number): void {
    for (const { object, velocity, spin, clearance } of this.debris) {
      if (velocity.lengthSq() < 0.02) continue;
      velocity.y -= 9.8 * dt;
      object.position.addScaledVector(velocity, dt);
      object.rotateOnWorldAxis(spin.clone().normalize(), spin.length() * dt);
      const floor = groundHeight(leg, object.position.x, object.position.z) + clearance;
      if (object.position.y > floor) continue;
      object.position.y = floor;
      velocity.y = Math.abs(velocity.y) > 1 ? Math.abs(velocity.y) * 0.4 : 0;
      const rub = Math.exp(-2.2 * dt);
      velocity.x *= rub;
      velocity.z *= rub;
      spin.multiplyScalar(rub);
    }
  }
}
