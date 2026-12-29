import * as THREE from 'three';
import { GARAGE } from '../../sim/bazaar.ts';
import type { CarState } from '../../sim/car.ts';
import { groundHeight, roadCenter, yardZ, type Leg } from '../../sim/leg.ts';
import { isGear } from '../../sim/gear.ts';
import { MODELS } from '../../sim/models.ts';
import type { Loot } from '../../sim/raid.ts';
import type { PlayerState } from '../../sim/world.ts';
import { aim, bestPlace, type Item, type Person, type Target } from '../../sim/workshop.ts';
import { buildHands } from './models/cockpit.ts';
import { buildWorkshop } from './models/workshop.ts';
import type { PartLibrary } from './partLibrary.ts';
import { bake } from './render/bake.ts';
import type { SharedUniforms } from './render/surfaces.ts';
import type { Vehicle } from './vehicle.ts';

/** Dove sta, rispetto agli occhi, ciò che si porta in mano e ciò che si esamina. */
const CARRIED = new THREE.Vector3(0.16, -0.31, -1);
const EXAMINED = new THREE.Vector3(0, -0.1, -0.85);
const HANDS = new THREE.Vector3(0.11, -0.29, -0.68);
/** Ingombro massimo di un oggetto in mano: oltre, nasconde la strada. */
const HELD_SIZE = 0.52;

/** Ingombro di un pezzo nel bagagliaio. */
const STORED_SIZE = 0.46;

/** L'officina e i pezzi che non stanno sull'auto. */
export class Workshop {
  readonly root = new THREE.Group();
  /** La stessa officina, accanto al bazar d'arrivo. */
  private readonly arrival: THREE.Group;
  readonly lamps: THREE.Vector3[];
  private readonly models = new Map<number, { key: string; object: THREE.Group }>();
  private readonly hands: THREE.Group;
  private readonly carried = CARRIED.clone();
  private ghost: { key: string; object: THREE.Object3D } | null = null;
  private turn = 0;
  private leg: Leg | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly library: PartLibrary,
    private readonly vehicle: Vehicle,
    shared: SharedUniforms,
  ) {
    const { root, lamps } = buildWorkshop();
    const garage = bake(root, shared);
    this.arrival = garage.clone();
    this.root.add(garage);
    this.arrival.position.set(GARAGE.x, 0, GARAGE.z);
    this.lamps = lamps.map((p) => new THREE.Vector3(...p));
    const hands = new THREE.Group();
    hands.add(buildHands());
    this.hands = bake(hands, shared);
    this.hands.visible = false;
    scene.add(this.root, this.arrival, this.hands);
  }

  setLeg(leg: Leg): void {
    this.leg = leg;
    const z = yardZ(leg);
    this.root.position.set(roadCenter(leg, z), groundHeight(leg, roadCenter(leg, z), z), z);
    this.clear();
  }

  /** Nasconde mani e sagome, per esempio durante le misure. */
  clear(): void {
    this.hands.visible = false;
    this.show('', null);
  }

  /** Disegna i pezzi e restituisce ciò che si sta guardando, se si è a piedi. */
  update(
    items: Item[],
    players: PlayerState[],
    self: PlayerState | null,
    camera: THREE.PerspectiveCamera,
    car: CarState,
    people: readonly Person[],
    loot: readonly Loot[],
    dt: number,
  ): { target: Target | null; held: Item | null } {
    this.sync(items);
    const held = items.find((item) => self && item.holder === self.id) ?? null;
    for (const item of items) {
      const { object } = this.models.get(item.id)!;
      const holder = players.find((p) => p.id === item.holder);
      this.house(object, item.boot >= 0);
      if (item === held) continue;
      if (item.boot >= 0) {
        const { size } = object.userData as { size: number };
        object.scale.setScalar(Math.min(1, STORED_SIZE / size));
        object.position.set(...MODELS[car.model].boot[item.boot]!);
        object.rotation.set(0, item.boot * 1.3, 0);
        continue;
      }
      object.scale.setScalar(1);
      if (holder) {
        object.position.set(
          holder.x - Math.sin(holder.yaw) * 0.6,
          holder.y - 0.6,
          holder.z - Math.cos(holder.yaw) * 0.6,
        );
        object.rotation.set(0, holder.yaw, 0);
      } else {
        object.position.set(item.x, item.y, item.z);
        object.rotation.set(0, item.yaw, 0);
      }
    }
    this.hands.visible = !!held;
    if (held) this.carry(this.models.get(held.id)!.object, camera, self!.work === 'inspect', dt);
    if (!self) {
      this.show('', null);
      return { target: null, held: null };
    }
    const gaze = {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
      yaw: camera.rotation.y,
      pitch: camera.rotation.x,
    };
    const target = aim(gaze, car, this.leg!, items, held, people, loot);
    this.point(target, held, car);
    return { target, held };
  }

  /** Ciò che sta nel bagagliaio si muove con l'auto, il resto sta nel mondo. */
  private house(object: THREE.Group, stored: boolean): void {
    if (object.userData.stored === stored) return;
    object.userData.stored = stored;
    if (stored) this.vehicle.attach(object);
    else this.scene.add(object);
  }

  private carry(object: THREE.Group, camera: THREE.Camera, examine: boolean, dt: number): void {
    const settle = 1 - Math.exp(-10 * dt);
    this.carried.lerp(examine ? EXAMINED : CARRIED, settle);
    // Mentre si esamina il pezzo gira; dopo torna dritto passando per la via più breve.
    this.turn = examine
      ? this.turn + 3.2 * dt
      : this.turn - Math.atan2(Math.sin(this.turn), Math.cos(this.turn)) * settle;
    const { size, center } = object.userData as { size: number; center: THREE.Vector3 };
    const scale = Math.min(1, HELD_SIZE / size);
    camera.updateMatrixWorld();
    const place = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(0.25, 0.6 + this.turn, 0))
      .setPosition(this.carried)
      .premultiply(camera.matrixWorld);
    place.decompose(object.position, object.quaternion, object.scale);
    object.scale.setScalar(scale);
    object.position.sub(center.clone().multiplyScalar(scale).applyQuaternion(object.quaternion));
    this.hands.position.copy(HANDS).applyMatrix4(camera.matrixWorld);
    this.hands.quaternion
      .copy(camera.quaternion)
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0)));
  }

  /** Evidenzia il pezzo mirato o il posto dove andrebbe quello che si ha in mano. */
  private point(target: Target | null, held: Item | null, car: CarState): void {
    if (held) {
      const { part, state } = held;
      const ready = target?.type === 'slot' || target?.type === 'gear';
      const kind = ready ? 'aimed' : 'empty';
      const place = target?.type === 'gear' ? target.place : bestPlace(car, part);
      // Il posto si vede anche da lontano: è l'unica istruzione di montaggio.
      this.show(`posto ${car.model} ${part} ${state.fit} ${place} ${kind}`, () => {
        const ghost = this.library.ghost(
          isGear(part)
            ? this.library.fitted(car, place, part, state.flaw)
            : this.library.inPlace(car.model, part, state.fit),
          ready ? 'empty' : 'aimed',
        );
        this.vehicle.attach(ghost);
        return ghost;
      });
    } else if (target?.type === 'item') {
      const { id } = target.item;
      this.show(`oggetto ${id}`, () => {
        const { object } = this.models.get(id)!;
        const ghost = this.library.ghost(object.children[0]!, 'aimed');
        object.add(ghost);
        return ghost;
      });
    } else if (target?.type === 'gear') {
      const { place } = target;
      const { part, state } = car.extras[place]!;
      this.show(`accessorio ${car.model} ${place} ${part}`, () => {
        const fitted = this.library.fitted(car, place, part, state.flaw);
        const ghost = this.library.ghost(fitted, 'aimed');
        this.vehicle.attach(ghost);
        return ghost;
      });
    } else if (target?.type === 'slot') {
      const { part } = target;
      const { fit } = car.parts[part]!;
      this.show(`auto ${car.model} ${part} ${fit}`, () => {
        const ghost = this.library.ghost(this.library.inPlace(car.model, part, fit), 'aimed');
        this.vehicle.attach(ghost);
        return ghost;
      });
    } else this.show('', null);
  }

  private show(key: string, build: (() => THREE.Object3D) | null): void {
    if ((this.ghost?.key ?? '') === key) return;
    this.ghost?.object.removeFromParent();
    this.ghost = build ? { key, object: build() } : null;
  }

  /** Un modello per oggetto. Cambia se il pezzo in mano è stato scambiato con quello montato. */
  private sync(items: Item[]): void {
    const present = new Set(items.map((item) => item.id));
    for (const [id, { object }] of this.models)
      if (!present.has(id)) {
        object.removeFromParent();
        this.models.delete(id);
      }
    for (const { id, part, state } of items) {
      const key = `${part} ${state.fit} ${state.flaw && isGear(part)}`;
      const current = this.models.get(id);
      if (current?.key === key) continue;
      current?.object.removeFromParent();
      const object = this.library.loose(part, state);
      const box = new THREE.Box3().setFromObject(object);
      object.userData = {
        size: Math.max(...box.getSize(new THREE.Vector3()).toArray()),
        center: box.getCenter(new THREE.Vector3()),
      };
      this.scene.add(object);
      this.models.set(id, { key, object });
    }
  }
}
