import * as THREE from 'three';
import { PI, addGroup, addMesh, parametric, roundedBox, tube, type Vec3 } from '../geometry.ts';
import { MIRROR, mirrorGlass } from '../render/mirror.ts';
import { surface } from '../render/surfaces.ts';
import { palette } from './palette.ts';
import { cabinSection } from './shape.ts';
import { addSkull } from './skeleton.ts';

export interface ShellOptions {
  tint: Vec3;
  wear: number;
  /** Quota di vertici rispetto al modello pieno. */
  detail: number;
}

/** Tetto, montanti e vetri. */
export function addCabin(car: THREE.Object3D, { tint, wear, detail }: ShellOptions) {
  const cabin = parametric(
    (u, v) => cabinSection(-1.42 + 2.16 * u, Math.cos(v * PI), Math.max(0, Math.sin(v * PI))),
    Math.round(100 * detail),
    Math.round(76 * detail),
  );
  if (detail === 1) {
    const glass = cabin.clone().scale(0.985, 0.992, 0.985);
    addMesh(car, glass, surface('carGlass', [0.6, 0.68, 0.7], { glass: true }));
  }
  addMesh(car, cabin, surface('carCabin', tint, { wear, dust: 0.6 }));
}

/** Tutto ciò che se ne va insieme al tetto: portapacchi, teschio, tergicristallo. */
export function addRoofGear(car: THREE.Object3D) {
  const { iron } = palette;
  const wiper: Vec3[] = [
    [0.7, 0.99, 0.1],
    [0.5, 1.17, 0.28],
  ];
  addMesh(car, tube(wiper, [0.007, 0.005], { segments: 6, sides: 6 }), iron);
  for (const x of [-0.78, -0.4, 0]) {
    const bar: Vec3[] = [
      [x, 1.38, -0.59],
      [x, 1.555, -0.56],
      [x, 1.555, 0.56],
      [x, 1.38, 0.59],
    ];
    addMesh(car, tube(bar, [0.013, 0.013], { sides: 8 }), iron);
  }
  for (const z of [-0.5, 0.5]) {
    const rail: Vec3[] = [
      [-0.95, 1.57, z],
      [0.12, 1.57, z],
    ];
    addMesh(car, tube(rail, [0.013, 0.013], { segments: 8, sides: 8 }), iron);
  }
  const string: Vec3[] = [
    [0.36, 1.38, 0.1],
    [0.36, 1.27, 0.1],
  ];
  addMesh(car, tube(string, [0.0015, 0.0015], { segments: 3, sides: 5 }), palette.rope);
  addSkull(car, [0.36, 1.235, 0.1], [0, PI - 0.5, 0], 0.27);
}

/** Lo specchietto sta su un'asta avvitata al cruscotto: i tetti vanno e vengono. */
export function addMirror(car: THREE.Object3D) {
  const { iron } = palette;
  const { width, height } = MIRROR;
  const at: Vec3 = [0.345, 1.36, -0.02];
  const rod: Vec3[] = [
    [0.56, 1.03, 0.02],
    [0.45, 1.22, 0],
    [at[0] + 0.02, at[1], at[2]],
  ];
  addMesh(car, tube(rod, [0.007, 0.006], { segments: 14, sides: 8 }), iron);
  const head = addGroup(car, at, [0, -PI / 2 - 0.12, 0]);
  addMesh(head, roundedBox(width + 0.016, height + 0.016, 0.018, 0.008), iron, [0, 0, -0.011]);
  const glass = new THREE.PlaneGeometry(width, height);
  // Chi sta dietro a destra si vede a destra: l'immagine va rovesciata.
  const uv = glass.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  addMesh(head, glass, mirrorGlass);
}
