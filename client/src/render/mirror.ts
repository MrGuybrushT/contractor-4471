import * as THREE from 'three';
import { CENTER_HEIGHT } from '../../../sim/car.ts';
import { materialFor } from './bake.ts';
import { surface, type SharedUniforms } from './surfaces.ts';

/** Larghezza e altezza dello specchietto, in metri. */
export const MIRROR = { width: 0.27, height: 0.078 } as const;
const PIXELS = { width: 640, height: 184 } as const;
/** Ogni quanti fotogrammi si aggiorna: a chi insegue basta. */
const EVERY = 2;

// Due immagini a turno: mentre se ne disegna una, gli specchietti in scena mostrano l'altra.
const targets = [0, 1].map(
  () =>
    new THREE.WebGLRenderTarget(PIXELS.width, PIXELS.height, {
      type: THREE.HalfFloatType,
      samples: 4,
    }),
) as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
/** Il vetro dello specchietto. */
export const mirrorGlass = surface('mirror', [1, 1, 1], { map: targets[0].texture });

/** Lo specchietto retrovisore: un secondo disegno della scena, piccolo e rivolto all'indietro. */
export class Mirror {
  private readonly camera = new THREE.PerspectiveCamera(22, MIRROR.width / MIRROR.height, 0.3, 320);
  private readonly material: THREE.MeshStandardMaterial;
  private frame = 0;
  private next = 1;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    shared: SharedUniforms,
  ) {
    this.material = materialFor(mirrorGlass, shared);
  }

  /** `car` è l'auto di chi guida: non si riflette, altrimenti si vedrebbe solo lei. */
  render(scene: THREE.Scene, car: THREE.Object3D): void {
    if (this.frame++ % EVERY) return;
    const target = targets[this.next]!;
    this.camera.position.set(-1, 1.5 - CENTER_HEIGHT, 0);
    car.localToWorld(this.camera.position);
    this.camera.up.set(0, 1, 0).applyQuaternion(car.quaternion);
    this.camera.lookAt(car.localToWorld(new THREE.Vector3(-21, 0.1 - CENTER_HEIGHT, 0)));
    car.visible = false;
    this.renderer.setRenderTarget(target);
    this.renderer.clear();
    this.renderer.render(scene, this.camera);
    car.visible = true;
    this.material.map = target.texture;
    this.next = 1 - this.next;
  }
}
