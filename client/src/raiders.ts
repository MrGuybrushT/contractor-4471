import * as THREE from 'three';
import { WINCH } from '../../sim/cable.ts';
import { CENTER_HEIGHT, type CarState } from '../../sim/car.ts';
import { placePoint } from '../../sim/gear.ts';
import { groundHeight, roadCenter, type Leg } from '../../sim/leg.ts';
import { MODEL_IDS, type ModelId } from '../../sim/models.ts';
import { GUNNER, hitching, present, type LootKind, type Raid, type Shot } from '../../sim/raid.ts';
import type { Target } from '../../sim/workshop.ts';
import {
  LOOT_MODELS,
  buildCollector,
  buildDriver,
  buildHiker,
  buildLivery,
  buildRivalSign,
  buildSidearm,
} from './models/raiders.ts';
import { buildHarpoon, buildRod } from './models/gear.ts';
import type { PartLibrary } from './partLibrary.ts';
import { createPose, readPose } from './prediction.ts';
import { bake } from './render/bake.ts';
import { surface, type SharedUniforms } from './render/surfaces.ts';
import type { Vehicle } from './vehicle.ts';

/** Quanto resta visibile la scia di un rivetto, e quanto è lunga. */
const TRACER_SECONDS = 0.09;
const TRACER_LENGTH = 2.4;
const TRACERS = 8;
/** A che velocità scappa chi ha appena perso l'auto, e dopo quanto non lo si vede più. */
const FLEE_SPEED = 4.6;
const FLEE_SECONDS = 16;
/** Dove si tiene la rivettatrice rispetto agli occhi, e quanto scende quando non serve. */
const SIDEARM = new THREE.Vector3(0.23, -0.17, -0.5);
const HOLSTERED = 0.45;
/** Tratti dritti di cui è fatto un cavo, e quanto pende quando non tira. */
const LINKS = 9;
const SAG = 1.1;
/** Secondi che l'arpione impiega ad arrivare, e a tornare con il pezzo. */
const FLIGHT = 0.13;
const REEL_SECONDS = 1.1;
const SIGHT = 420;

interface Tracer {
  mesh: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
}

/** Un cavo tra due punti, con l'arpione in cima. */
class Rope {
  private readonly links: THREE.Object3D[];
  private readonly head: THREE.Group;
  private age = 0;

  constructor(scene: THREE.Scene, link: THREE.Object3D, harpoon: THREE.Group) {
    this.links = Array.from({ length: LINKS }, () => link.clone());
    this.head = harpoon;
    scene.add(...this.links, this.head);
    this.hide();
  }

  hide(): void {
    this.age = 0;
    for (const mesh of [...this.links, this.head]) mesh.visible = false;
  }

  /** `tension` raddrizza il cavo. */
  show(from: THREE.Vector3, to: THREE.Vector3, tension: number, dt: number): void {
    this.age += dt;
    const tip = from.clone().lerp(to, Math.min(1, this.age / FLIGHT));
    const sag = SAG * Math.max(0, 1 - tension * 5);
    const at = (t: number) =>
      from
        .clone()
        .lerp(tip, t)
        .setY(from.y + (tip.y - from.y) * t - sag * 4 * t * (1 - t));
    this.links.forEach((mesh, i) => {
      const [a, b] = [at(i / LINKS), at((i + 1) / LINKS)];
      mesh.visible = true;
      mesh.position.copy(a).lerp(b, 0.5);
      mesh.lookAt(b);
      mesh.scale.set(1, 1, Math.max(0.01, a.distanceTo(b)));
    });
    this.head.visible = true;
    this.head.position.copy(tip);
    // Il modello punta verso −Z, `lookAt` verso +Z: si guarda all'indietro.
    this.head.lookAt(from);
  }
}

/** Chi si incontra per strada: predoni, rivale, autostoppista, con cavi, colpi e bottino. */
export class Raiders {
  private readonly hiker: THREE.Group;
  private readonly ropes: { mine: Rope; theirs: Rope };
  private readonly reels: { key: string; object: THREE.Group; from: THREE.Vector3 }[] = [];
  private readonly people: Record<'gun' | 'driver' | 'flee1' | 'flee2', THREE.Group>;
  private readonly liveries: Record<ModelId, THREE.Group>[];
  private readonly loot: Record<LootKind, THREE.Group>;
  private readonly sidearm: THREE.Group;
  private marked: { key: string; ghost: THREE.Object3D | null } = { key: '', ghost: null };
  private drawn = 0;
  private recoil = 0;
  private readonly tracers: Tracer[] = [];
  private readonly pose = createPose();
  private leg: Leg | null = null;
  private lastShot = 0;
  private fled = -1;
  private crouch = 0;

  constructor(
    private readonly scene: THREE.Scene,
    /** L'auto dei predoni e quella del rivale. */
    private readonly vehicles: readonly [Vehicle, Vehicle],
    private readonly library: PartLibrary,
    shared: SharedUniforms,
  ) {
    const ready = (root: THREE.Group) => bake(root, shared);
    this.hiker = ready(buildHiker());
    const link = ready(buildRod(0.028, surface('flat', [0.03, 0.025, 0.02])));
    const harpoon = ready(buildHarpoon());
    this.ropes = {
      mine: new Rope(scene, link, harpoon.clone()),
      theirs: new Rope(scene, link, harpoon),
    };
    this.people = {
      gun: ready(buildCollector('gun')),
      driver: ready(buildDriver('drive')),
      flee1: ready(buildCollector('run')),
      flee2: ready(buildDriver('run')),
    };
    const [crew, rival] = vehicles;
    crew.attach(this.people.gun);
    for (const [vehicle, body] of [
      [crew, this.people.driver],
      [rival, this.people.driver.clone()],
    ] as const) {
      body.position.set(-0.24, -0.2, -0.36);
      body.scale.setScalar(0.86);
      vehicle.attach(body);
    }
    this.liveries = [buildLivery, buildRivalSign].map(
      (build, i) =>
        Object.fromEntries(
          MODEL_IDS.map((id) => {
            const livery = ready(build(id));
            vehicles[i]!.attach(livery);
            return [id, livery];
          }),
        ) as Record<ModelId, THREE.Group>,
    );
    this.loot = {
      rivetti: ready(LOOT_MODELS.rivetti()),
      benzina: ready(LOOT_MODELS.benzina()),
      cassa: ready(LOOT_MODELS.cassa()),
    };
    this.sidearm = ready(buildSidearm());
    this.sidearm.scale.setScalar(0.8);
    scene.add(this.sidearm);
    for (const vehicle of vehicles) {
      vehicle.showHands(false);
      vehicle.showPassenger(false);
    }
    const streak = ready(buildRod(0.018, surface('lens', [1, 0.8, 0.4], { extra: 2 })));
    for (let i = 0; i < TRACERS; i++) {
      const mesh = streak.clone();
      mesh.visible = false;
      scene.add(mesh);
      this.tracers.push({ mesh, from: new THREE.Vector3(), to: new THREE.Vector3(), age: 1 });
    }
    scene.add(this.hiker, this.people.flee1, this.people.flee2);
    scene.add(...Object.values(this.loot));
  }

  setLeg(leg: Leg): void {
    this.leg = leg;
    this.hiker.visible = false;
    for (const vehicle of this.vehicles) vehicle.reset();
    this.fled = -1;
    this.lastShot = Infinity;
    for (const tracer of this.tracers) tracer.mesh.visible = false;
  }

  /** `eye` è il punto da cui si guarda, `home` l'auto di chi guida come la si vede adesso. */
  update(
    raid: Raid,
    prey: CarState,
    home: THREE.Object3D,
    night: number,
    eye: THREE.Vector3,
    dt: number,
  ): void {
    const { leg, people } = this;
    if (!leg) return;
    const { car, phase } = raid;
    const mine = raid.kind === 'rival' ? 1 : 0;
    const vehicle = this.vehicles[mine];
    const visible = present(raid) && eye.distanceTo(readPose(car, this.pose).position) < SIGHT;
    this.vehicles.forEach(({ root }, i) => (root.visible = visible && i === mine));
    if (visible) vehicle.update(this.pose, car, leg, night, dt);
    for (const id of MODEL_IDS) this.liveries[mine]![id].visible = id === car.model;
    this.wait(raid, leg, eye);
    this.pull(raid, prey, home, vehicle.root, dt);
    people.driver.visible = phase !== 'beaten';
    people.gun.visible = phase === 'chase' || phase === 'leaving';
    const [gx, gy, gz] = GUNNER[car.model];
    // Sotto tiro ci si abbassa: il coraggio non è nel contratto.
    this.crouch += ((raid.duck > 0 ? 0.75 : 0) - this.crouch) * (1 - Math.exp(-14 * dt));
    people.gun.position.set(gx, gy - 0.55 - this.crouch, gz);
    if (people.gun.visible) this.face(eye);

    this.flee(raid, leg, dt);
    this.fire(raid.shots, dt);
    for (const [kind, object] of Object.entries(this.loot)) {
      const found = raid.loot.find((loot) => loot.kind === kind && loot.amount > 0);
      object.visible = !!found;
      if (found) object.position.set(found.x, found.y, found.z);
    }
  }

  /** L'autostoppista sul ciglio, girato verso chi arriva. */
  private wait(raid: Raid, leg: Leg, eye: THREE.Vector3): void {
    this.hiker.visible = hitching(raid);
    if (!this.hiker.visible) return;
    const { x, z, side } = leg.encounters[raid.index]!;
    this.hiker.position.set(x, groundHeight(leg, x, z), z);
    const [dx, dz] = [eye.x - x, eye.z - z];
    // Da lontano guarda la strada, da vicino chi guida.
    const near = Math.hypot(dx, dz) < 30;
    this.hiker.rotation.y = near
      ? Math.atan2(-dz, dx)
      : Math.atan2(-60, roadCenter(leg, z + 60) - side * 2 - x);
  }

  /** Cavi in tiro e pezzi che li risalgono. */
  private pull(
    { hook, grapple, reels, car }: Raid,
    prey: CarState,
    home: THREE.Object3D,
    away: THREE.Object3D,
    dt: number,
  ): void {
    const point = (root: THREE.Object3D, [x, y, z]: readonly [number, number, number]) =>
      root.localToWorld(new THREE.Vector3(x, y - CENTER_HEIGHT, z));
    const winch = (mine: boolean) =>
      mine ? point(home, WINCH[prey.model]) : point(away, WINCH[car.model]);
    const { mine, theirs } = this.ropes;
    if (hook) mine.show(winch(true), point(away, placePoint(car, hook.place)), hook.tension, dt);
    if (grapple)
      theirs.show(winch(false), point(home, placePoint(prey, grapple.place)), grapple.tension, dt);

    const wanted = reels.map((reel) => `${reel.mine} ${reel.part}`);
    for (const shown of [...this.reels])
      if (!wanted.includes(shown.key)) {
        shown.object.removeFromParent();
        this.reels.splice(this.reels.indexOf(shown), 1);
      }
    let [busyMine, busyTheirs] = [!!hook, !!grapple];
    reels.forEach(({ mine: ours, part, state, seconds }, i) => {
      let shown = this.reels.find(({ key }) => key === wanted[i]);
      if (!shown) {
        const from = (ours ? away : home).getWorldPosition(new THREE.Vector3());
        shown = { key: wanted[i]!, object: this.library.loose(part, state), from };
        this.reels.push(shown);
        this.scene.add(shown.object);
      }
      const { object, from } = shown;
      const to = winch(ours);
      const t = 1 - Math.max(0, seconds / REEL_SECONDS);
      object.position.lerpVectors(from, to, t).y += 1.6 * Math.sin(Math.PI * t);
      object.rotation.set(t * 7, t * 5, 0);
      (ours ? mine : theirs).show(to, object.position, 1, dt);
      if (ours) busyMine = true;
      else busyTheirs = true;
    });
    if (!busyMine) mine.hide();
    if (!busyTheirs) theirs.hide();
  }

  /** Accende di giallo l'accessorio da prendere, -1 nessuno. */
  mark({ kind, car }: Raid, place: number): void {
    const gear = car.extras[place];
    const key = gear ? `${kind} ${car.model} ${place} ${gear.part}` : '';
    if (key === this.marked.key) return;
    this.marked.ghost?.removeFromParent();
    const { part, state } = gear ?? {};
    const ghost = part && state && this.library.fitted(car, place, part, state.flaw);
    this.marked = { key, ghost: ghost ? this.library.ghost(ghost, 'empty') : null };
    if (this.marked.ghost) this.vehicles[kind === 'rival' ? 1 : 0].attach(this.marked.ghost);
  }

  /** Chi spara guarda verso il cliente. */
  private face(eye: THREE.Vector3): void {
    const local = this.vehicles[0].root.worldToLocal(eye.clone());
    this.people.gun.rotation.y = Math.atan2(-local.z, local.x);
  }

  /** L'equipaggio lascia l'auto e prosegue a piedi, verso un impiego migliore. */
  private flee(raid: Raid, leg: Leg, dt: number): void {
    const { flee1, flee2 } = this.people;
    const running = raid.phase === 'beaten' && raid.loot.length > 0;
    if (!running) this.fled = -1;
    else if (this.fled < 0) this.fled = raid.seconds > 8 ? FLEE_SECONDS : 0;
    this.fled += running ? dt : 0;
    [flee1, flee2].forEach((body, i) => {
      body.visible = running && this.fled < FLEE_SECONDS;
      if (!body.visible) return;
      const angle = 0.35 + 0.3 * i;
      const run = 1.6 + FLEE_SPEED * (1 - 0.12 * i) * this.fled;
      const x = raid.car.position[0]! + Math.cos(angle) * run;
      const z = raid.car.position[2]! + Math.sin(angle) * run + (i ? -0.8 : 0.8);
      const step = this.fled * 11 + i;
      body.position.set(x, groundHeight(leg, x, z) + 0.12 * Math.abs(Math.sin(step)), z);
      body.rotation.set(0.1 * Math.sin(step), -angle, -0.16);
    });
  }

  /** La rivettatrice in mano a chi guida, solo quando serve a qualcosa. */
  hold(camera: THREE.Camera, ready: boolean, dt: number): void {
    this.drawn += ((ready ? 1 : 0) - this.drawn) * (1 - Math.exp(-9 * dt));
    this.recoil *= Math.exp(-13 * dt);
    this.sidearm.visible = this.drawn > 0.03;
    if (!this.sidearm.visible) return;
    this.sidearm.position
      .copy(SIDEARM)
      .add(new THREE.Vector3(0, -HOLSTERED * (1 - this.drawn), 0.07 * this.recoil))
      .applyMatrix4(camera.matrixWorld);
    this.sidearm.quaternion
      .setFromEuler(new THREE.Euler(0.04 + 0.13 * this.recoil, 0.1, 0))
      .premultiply(camera.quaternion);
  }

  private fire(shots: Shot[], dt: number): void {
    const newest = shots.at(-1)?.id ?? 0;
    // Tratta nuova o pagina appena aperta: i colpi vecchi non si raccontano.
    if (this.lastShot === Infinity) this.lastShot = newest;
    for (const shot of shots) {
      if (shot.id <= this.lastShot) continue;
      const tracer = this.tracers.reduce((old, t) => (t.age > old.age ? t : old));
      tracer.from.set(...shot.from);
      tracer.to.set(...shot.to);
      tracer.age = 0;
      if (shot.mine) this.recoil = 1;
    }
    this.lastShot = Math.max(this.lastShot, newest);
    for (const tracer of this.tracers) {
      tracer.age += dt;
      const { mesh, from, to, age } = tracer;
      mesh.visible = age < TRACER_SECONDS + dt;
      if (!mesh.visible) continue;
      const t = Math.min(1, age / TRACER_SECONDS);
      const length = Math.min(TRACER_LENGTH, from.distanceTo(to));
      mesh.position.lerpVectors(from, to, t);
      mesh.lookAt(to.x + 1e-4, to.y, to.z);
      mesh.scale.set(1, 1, length);
    }
  }

  /** Cassa, secchio o tanica che si sta guardando: un piccolo salto basta a farlo capire. */
  highlight(target: Target | null, raid: Raid, time: number): void {
    if (target?.type !== 'loot') return;
    const loot = raid.loot[target.index];
    if (loot) this.loot[loot.kind].position.y += 0.04 + 0.03 * Math.sin(time * 9);
  }
}
