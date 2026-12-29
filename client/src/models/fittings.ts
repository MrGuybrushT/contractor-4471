import type * as THREE from 'three';
import {
  PI,
  addGroup,
  addMesh,
  cylinder,
  lathe,
  parametric,
  roundedBox,
  sphere,
  type Vec3,
} from '../geometry.ts';
import { surface, type Surface } from '../render/surfaces.ts';
import { palette } from './palette.ts';

const SIDES = [-1, 1];

/** Accessori che compaiono su più carrozzerie. */

/** Parafango ad arco sopra una ruota, largo da `z - width / 2` a `z + width / 2`. */
export function addFender(
  car: THREE.Object3D,
  [x, z]: readonly [number, number],
  paint: Surface,
  { radius = 0.44, width = 0.3, from = -0.1, to = 1.1, drop = 0.05 } = {},
) {
  // I bordi scendono un po': visto di taglio, un foglio di lamiera non si vedrebbe.
  const arch = parametric(
    (u, v) => {
      const angle = (from + (to - from) * u) * PI;
      const edge = Math.abs(v * 2 - 1);
      const r = radius - drop * edge ** 6;
      return [x + Math.cos(angle) * r, 0.36 + Math.sin(angle) * r, z + (v - 0.5) * width];
    },
    28,
    12,
  );
  addMesh(car, arch, paint);
  const inside = parametric(
    (u, v) => {
      const angle = (to - (to - from) * u) * PI;
      const r = radius - 0.015 - drop * Math.abs(v * 2 - 1) ** 6;
      return [x + Math.cos(angle) * r, 0.36 + Math.sin(angle) * r, z + (v - 0.5) * width];
    },
    28,
    12,
  );
  addMesh(car, inside, surface('flat', [0.018, 0.016, 0.015]));
}

/** Faro tondo rivolto in avanti. */
export function addLamp(car: THREE.Object3D, at: Vec3, radius = 0.12, shell = palette.chrome) {
  const bowl: [number, number][] = [
    [0.001, -0.85],
    [0.45, -0.8],
    [0.97, 0],
    [1.08, 0.2],
    [0.92, 0.26],
  ];
  const profile = bowl.map(([r, y]): [number, number] => [r * radius, y * radius]);
  addMesh(car, lathe(profile).rotateZ(-PI / 2), shell, at);
  const lens = sphere(radius * 0.92).scale(0.3, 1, 1);
  const light = surface('lens', [1, 0.9, 0.7], { extra: -2.4 });
  addMesh(car, lens, light, [at[0] + radius * 0.12, at[1], at[2]]);
}

/** Bulloni in fila, dalla parte di chi guarda. */
export function addBolts(car: THREE.Object3D, places: readonly Vec3[], axis: 'x' | 'z') {
  for (const at of places) {
    const bolt = cylinder(0.014, 0.014, 0.022, 6);
    addMesh(car, axis === 'x' ? bolt.rotateZ(PI / 2) : bolt.rotateX(PI / 2), palette.steel, at);
  }
}

/** Morsa, martello e una scatola di rivetti, appoggiati sul fondo del loro vano. */
export function addTools(car: THREE.Object3D, bench: Vec3) {
  const { red, steel, wood } = palette;
  const tools = addGroup(car, bench);
  addVise(tools, [0.08, 0, 0.1], 0.8);
  addMesh(tools, cylinder(0.012, 0.015, 0.26, 8).rotateX(PI / 2), wood, [-0.16, 0.02, 0.02]);
  addMesh(tools, roundedBox(0.05, 0.045, 0.11, 0.008), steel, [-0.16, 0.03, -0.11]);
  addMesh(tools, cylinder(0.05, 0.045, 0.07, 18), red, [0.14, 0.037, -0.18]);
}

/** Morsa da banco, con la ganascia rivolta verso -X. */
export function addVise(parent: THREE.Object3D, position: Vec3, scale = 1) {
  const { chrome, iron, teal } = palette;
  const vise = addGroup(parent, position, [0, 0, 0], scale);
  addMesh(vise, roundedBox(0.2, 0.05, 0.13, 0.012), iron, [0, 0.02, 0]);
  addMesh(vise, roundedBox(0.09, 0.13, 0.1, 0.015), teal, [0.045, 0.1, 0]);
  addMesh(vise, roundedBox(0.05, 0.13, 0.1, 0.015), teal, [-0.075, 0.1, 0]);
  for (const jaw of [-0.045, -0.005])
    addMesh(vise, roundedBox(0.012, 0.045, 0.13, 0.003), chrome, [jaw, 0.155, 0]);
  addMesh(vise, cylinder(0.014, 0.014, 0.2, 10).rotateZ(PI / 2), chrome, [-0.15, 0.085, 0]);
  addMesh(vise, cylinder(0.007, 0.007, 0.16, 8), chrome, [-0.24, 0.085, 0], [0.5, 0, 0]);
}

/** Pezzi di serie tolti quando un accessorio prende il loro posto. */
export type Stock = Record<'davanti' | 'dietro', THREE.Group>;

/** Rivestimento dietro il vano della portiera, che resta aperto: chi vuole chiuderlo la compra. */
export function addDoorPanels(car: THREE.Object3D) {
  const panel = surface('leather', [0.24, 0.15, 0.09]);
  for (const s of SIDES) {
    addMesh(car, roundedBox(0.86, 0.44, 0.03, 0.01), panel, [-0.83, 0.71, s * 0.69]);
    addMesh(car, roundedBox(1.02, 0.05, 0.1, 0.01), palette.iron, [0.12, 0.4, s * 0.69]);
  }
}

/** Vano del motore, vuoto: ciò che ci va dentro è in `parts.ts`. */
export function addEngineBay(car: THREE.Object3D) {
  const { iron } = palette;
  addMesh(car, roundedBox(1.02, 0.05, 1.1, 0.02), iron, [1.36, 0.42, 0]);
  for (const z of [-0.55, 0.55])
    addMesh(car, roundedBox(1, 0.34, 0.03, 0.01), iron, [1.36, 0.7, z]);
}
