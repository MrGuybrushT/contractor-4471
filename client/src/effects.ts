import * as THREE from 'three';
import { CENTER_HEIGHT, engineRunning, forwardSpeed, type CarState } from '../../sim/car.ts';
import { groundAt, type Leg } from '../../sim/leg.ts';
import { PART, output } from '../../sim/parts.ts';
import { MODELS, type ModelId } from '../../sim/models.ts';
import { noise3 } from '../../sim/noise.ts';
import { ENGINE_OFF } from './audio.ts';
import { addMesh, deform, sphere, type Vec3 } from './geometry.ts';
import { bake } from './render/bake.ts';
import { GROUND_OUTLINE, surface, type SharedUniforms } from './render/surfaces.ts';

/** Da dove esce il fumo. */
const EXHAUST: Record<ModelId, Vec3> = {
  vedova: [-2.3, 0.27, 0.46],
  cavalletta: [-2.3, 1.14, 0.52],
  mulo: [-1.46, 1.78, 0.9],
};

interface Puff {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  turn: number;
}

/** Sbuffi pieni e contornati, come nei fumetti: crescono, salgono e si restringono fino a sparire. */
class Puffs {
  private readonly mesh: THREE.InstancedMesh;
  private readonly puffs: Puff[] = [];
  private readonly matrix = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    shared: SharedUniforms,
    tint: Vec3,
    private readonly rise: number,
    private readonly capacity: number,
    outline = true,
  ) {
    const root = new THREE.Group();
    // Bozzoli, non palline.
    const lump = deform(sphere(1, 14, 10), (v) =>
      v.multiplyScalar(0.72 + 0.55 * noise3(v.x * 1.7 + 4, v.y * 1.7, v.z * 1.7)),
    );
    addMesh(root, lump, surface('flat', tint, outline ? {} : { outline: GROUND_OUTLINE }));
    const { geometry, material } = bake(root, shared).children[0] as THREE.Mesh;
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
  }

  emit(position: THREE.Vector3, velocity: THREE.Vector3, size: number, life: number): void {
    if (this.puffs.length >= this.capacity) this.puffs.shift();
    this.puffs.push({
      position: position.clone(),
      velocity: velocity.clone(),
      age: 0,
      life,
      size,
      turn: Math.random() * 6,
    });
  }

  clear(): void {
    this.puffs.length = 0;
  }

  update(dt: number): void {
    let count = 0;
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const puff = this.puffs[i];
      puff.age += dt;
      if (puff.age >= puff.life) {
        this.puffs.splice(i, 1);
        continue;
      }
      const slow = Math.exp(-2.4 * dt);
      puff.velocity.multiplyScalar(slow);
      puff.velocity.y += this.rise * dt;
      puff.position.addScaledVector(puff.velocity, dt);
      const t = puff.age / puff.life;
      const size = puff.size * Math.sin(Math.PI * Math.min(1, t ** 0.55)) ** 0.8;
      this.matrix
        .makeRotationY(puff.turn + puff.age)
        .scale(this.scale.set(size, size * 0.8, size))
        .setPosition(puff.position);
      this.mesh.setMatrixAt(count++, this.matrix);
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Polvere, vapore e fumo: ogni guasto si riconosce da ciò che esce e da dove. */
export class Effects {
  private readonly dust: Puffs;
  private readonly steam: Puffs;
  private readonly smoke: Puffs;
  private readonly debts = { dust: 0, steam: 0, smoke: 0 };

  constructor(scene: THREE.Scene, shared: SharedUniforms) {
    this.dust = new Puffs(scene, shared, [0.8, 0.57, 0.36], 0.5, 130, false);
    this.steam = new Puffs(scene, shared, [0.92, 0.9, 0.86], 2.2, 40);
    this.smoke = new Puffs(scene, shared, [0.06, 0.055, 0.06], 1.4, 50);
  }

  clear(): void {
    for (const puffs of [this.dust, this.steam, this.smoke]) puffs.clear();
  }

  update(car: CarState, model: THREE.Object3D, leg: Leg, dt: number): void {
    const velocity = new THREE.Vector3().fromArray(car.velocity);
    const speed = Math.abs(forwardSpeed(car));
    const at = (x: number, y: number, z: number) =>
      model.localToWorld(new THREE.Vector3(x, y - CENTER_HEIGHT, z));
    const jitter = (amount: number) =>
      new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() * 0.6,
        Math.random() - 0.5,
      ).multiplyScalar(amount);

    // Polvere dalle ruote posteriori, di più sulla sabbia e quando slittano.
    const { asphalt } = groundAt(leg, car.position[0]!, car.position[2]!);
    const slip = Math.min(1.5, Math.max(car.wheels[2]!.slip, car.wheels[3]!.slip));
    const touching = car.wheels[2]!.contact || car.wheels[3]!.contact;
    const loose =
      (1 - 0.88 * asphalt) * Math.min(1, speed / 14) + 0.5 * slip * Math.min(1, speed / 3);
    this.repeat('dust', touching ? loose * 60 : 0, dt, () => {
      const side = Math.random() < 0.5 ? -0.7 : 0.7;
      const size = 0.07 + 0.24 * Math.random() * Math.min(1, speed / 16);
      this.dust.emit(
        at(MODELS[car.model].wheels[2]!.x - 0.33, 0.12, side),
        velocity.clone().multiplyScalar(0.25).add(jitter(1.6)),
        size,
        0.9,
      );
    });

    const steam = Math.max(0, car.heat - 0.72) * 34;
    this.repeat('steam', steam, dt, () =>
      this.steam.emit(
        at(1.95, 0.95, (Math.random() - 0.5) * 0.6),
        velocity.clone().multiplyScalar(0.85).add(jitter(0.9)).setY(1.3),
        0.06 + 0.11 * Math.random(),
        0.8,
      ),
    );

    const engine = output(car.parts[PART.motore]!);
    const running = engineRunning(car) && car.rpm > ENGINE_OFF;
    const smoke = running
      ? Math.max(0, 0.62 - engine) * (5 + 22 * car.throttle) + 1.2 * car.throttle
      : 0;
    this.repeat('smoke', smoke, dt, () =>
      this.smoke.emit(
        at(...EXHAUST[car.model]),
        velocity.clone().multiplyScalar(0.5).add(jitter(0.5)),
        0.06 + 0.12 * Math.random(),
        1,
      ),
    );
    for (const puffs of [this.dust, this.steam, this.smoke]) puffs.update(dt);
  }

  /** Scoppio dello scarico o motore che muore. */
  burst(model: THREE.Object3D, car: CarState): void {
    const position = new THREE.Vector3(...EXHAUST[car.model]).setY(
      EXHAUST[car.model][1] - CENTER_HEIGHT,
    );
    model.localToWorld(position);
    for (let i = 0; i < 5; i++) {
      const velocity = new THREE.Vector3().randomDirection().multiplyScalar(1.6);
      velocity.addScaledVector(new THREE.Vector3().fromArray(car.velocity), 0.5);
      this.smoke.emit(position, velocity, 0.1 + 0.12 * Math.random(), 0.8);
    }
  }

  /** Nuvola attorno all'auto per urti e atterraggi. */
  impact(car: CarState, force: number): void {
    for (let i = 0; i < 4 + force * 10; i++) {
      const angle = Math.random() * 2 * Math.PI;
      const position = new THREE.Vector3().fromArray(car.position);
      position.add(new THREE.Vector3(Math.cos(angle) * 1.6, -0.35, Math.sin(angle) * 1.6));
      const velocity = new THREE.Vector3(Math.cos(angle) * 2.4, 0.8, Math.sin(angle) * 2.4);
      this.dust.emit(position, velocity, 0.16 + 0.22 * force, 0.8);
    }
  }

  private repeat(
    kind: 'dust' | 'steam' | 'smoke',
    perSecond: number,
    dt: number,
    emit: () => void,
  ) {
    this.debts[kind] = Math.min(4, this.debts[kind] + perSecond * dt);
    while (this.debts[kind] >= 1) {
      this.debts[kind]--;
      emit();
    }
  }
}
