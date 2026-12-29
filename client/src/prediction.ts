import * as THREE from 'three';
import { stepCar, type CarState } from '../../sim/car.ts';
import type { Leg } from '../../sim/leg.ts';
import { carInput, type PlayerInput } from '../../sim/world.ts';

/** Oltre questa distanza non è un errore di previsione: l'auto è altrove. */
const TELEPORT = 4;
const CORRECTION_RATE = 12;

export interface Pose {
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
}

export const createPose = (): Pose => ({
  position: new THREE.Vector3(),
  rotation: new THREE.Quaternion(),
});

export function readPose(car: CarState, out: Pose): Pose {
  out.position.fromArray(car.position);
  out.rotation.fromArray(car.rotation);
  return out;
}

/**
 * Applica subito i comandi di chi guida, senza aspettare il server. Quando arriva lo stato vero,
 * riparte da quello e ripete i comandi non ancora confermati. Se i conti tornano non si vede nulla,
 * altrimenti la differenza si riassorbe in pochi fotogrammi.
 */
export class Prediction {
  car: CarState | null = null;
  /** Scarto dell'ultima correzione, in metri. */
  lastError = 0;
  private pending: PlayerInput[] = [];
  private readonly before = createPose();
  private readonly after = createPose();
  private readonly shown = createPose();
  private readonly offset = new THREE.Vector3();
  private readonly twist = new THREE.Quaternion();

  reset(): void {
    this.car = null;
    this.pending = [];
  }

  step(input: PlayerInput, leg: Leg): void {
    if (!this.car) return;
    this.pending.push(input);
    this.advance(this.car, input, leg);
  }

  reconcile(server: CarState, ack: number, leg: Leg): void {
    const first = !this.car;
    this.pending = this.pending.filter((input) => input.seq > ack);
    this.shown.position.copy(this.after.position);
    this.shown.rotation.copy(this.after.rotation);
    const car = structuredClone(server);
    this.car = car;
    if (!this.pending.length) {
      readPose(car, this.after);
      if (first) readPose(car, this.before);
    }
    for (const input of this.pending) this.advance(car, input, leg);

    const error = this.shown.position.sub(this.after.position);
    this.lastError = first ? 0 : error.length();
    if (first || this.lastError > TELEPORT) {
      this.offset.set(0, 0, 0);
      this.twist.identity();
      readPose(car, this.before);
    } else if (this.lastError > 1e-6) {
      this.offset.add(error);
      this.twist.multiply(this.shown.rotation.multiply(this.after.rotation.clone().invert()));
    }
  }

  private advance(car: CarState, input: PlayerInput, leg: Leg): void {
    readPose(car, this.before);
    stepCar(car, carInput(input), leg);
    readPose(car, this.after);
  }

  /** Posa da disegnare: `alpha` è la frazione di passo già trascorsa. */
  pose(alpha: number, dt: number, out: Pose): Pose {
    const keep = Math.exp(-CORRECTION_RATE * dt);
    this.offset.multiplyScalar(keep);
    this.twist.slerp(IDENTITY, 1 - keep);
    out.position.lerpVectors(this.before.position, this.after.position, alpha).add(this.offset);
    out.rotation
      .slerpQuaternions(this.before.rotation, this.after.rotation, alpha)
      .premultiply(this.twist);
    return out;
  }
}

const IDENTITY = new THREE.Quaternion();
