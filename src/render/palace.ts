// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import { fit, grime, signTexture } from './signs';

/** Il palazzo che tiene al pian terreno l'officina e il garage: quattro piani di mattoni, 28,5 metri per 9, con la torre delle scale in mezzo. Gli ingombri sono in `sim/city.ts`. */
const W = 28.5, D = 9, FLOORS = 4, STAIRS = [18, 19.5], { PI } = Math;

/** Facciate vere, con le due aperture lasciate vuote. `holes` sono le campate senza pian terreno. */
export function palaceFaces({ x, z }) {
  const f = (o) => ({ floors: FLOORS, kit: 'fac', garage: -1, plain: false, ...o });
  return [f({ x: x + 18, z, dir: PI, bays: 6, seed: 31, holes: [3, 4] }), f({ x: x + W, z, dir: PI, bays: 3, seed: 35, holes: [1, 2] }), f({ x, z, dir: -PI / 2, bays: 3, seed: 32 }), f({ x: x + W, z: z + D, dir: PI / 2, bays: 3, seed: 33 }), f({ x, z: z + D, dir: 0, bays: 6, seed: 34 }), f({ x: x + 19.5, z: z + D, dir: 0, bays: 3, seed: 36 })];
}
/** Volumi dietro le facciate: pieni tra un'apertura e l'altra, vuoti dove si entra con l'auto. */
export function palaceShell({ x, z }, M, still, at, slabG) {
  const H = FLOORS * 3, cx = x + W / 2, cz = z + D / 2;
  still(slabG(W - 1.3, 0.24, D - 1.3, 0.35), M.slab, at(cx, 3.85, cz)); for (let k = 2; k <= FLOORS; k++) still(slabG(W - 1.3, 0.24, D - 1.3, 0.35), M.slab, at(cx, k * 3 - 0.1, cz));
  for (const [a, b] of [[0.62, 2.7], [9.3, 19.2], [25.8, W - 0.62]]) still(slabG(b - a, 3.3, D - 1.24, 0.3), M.shell, at(x + (a + b) / 2, 1.75, cz));
  for (const s of [-1, 1]) { still(slabG(W - 1.24, H - 3.6, 0.2, 0.3), M.wall, at(cx, (H + 3.6) / 2, cz + s * (D / 2 - 0.7))); still(slabG(0.2, H - 3.6, D - 1.5, 0.3), M.wall, at(cx + s * (W / 2 - 0.72), (H + 3.6) / 2, cz)); }
  // la torre delle scale sporge appena, da terra al tetto
  still(slabG(1.66, H + 1.5, D + 0.36, 0.4), M.plaster, at(x + (STAIRS[0] + STAIRS[1]) / 2, (H + 1.5) / 2, cz)); still(slabG(1.9, 0.16, D + 0.6, 0.4), M.concrete, at(x + (STAIRS[0] + STAIRS[1]) / 2, H + 1.58, cz));
}
const panel = (w, h, bg, ink, a, b) => signTexture(w, h, (x, W0, H) => { x.fillStyle = bg; x.fillRect(0, 0, W0, H); x.textAlign = 'center'; x.fillStyle = ink; fit(x, a, '"Saira Stencil One"', W0, H * 0.5, H * 0.5); fit(x, b, '"Caveat Brush"', W0 * 0.9, H * 0.3, H * 0.86); grime(x, W0, H, 0.6); });
/** Insegna comune, tettoia che lega le due aperture e scivoli sul marciapiede. */
export function createPalace({ x, z }, { M, still, at, slabG, V, rust }) {
  still(slabG(9.4, 1.5, 0.14, 0.4), rust, at(x + 12.4, 7.3, z - 0.62)); still(new THREE.PlaneGeometry(9.2, 1.35), new THREE.MeshStandardNodeMaterial({ map: panel(9.2, 1.35, '#1f2c2a', '#e2c27a', 'AUTORIMESSA BIELLE & FIGLI', 'i figli sono scappati'), roughness: 0.6 }), at(x + 12.4, 7.3, z - 0.7, 0, PI), false);
  still(slabG(W + 1, 0.09, 1.9, 0.6), M.iron, at(x + W / 2, 4.98, z - 0.95, 0.1)); for (const a of [0.3, 5.4, 10.9, 14.6, 20.6, 24.6, 28.2]) still(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6), rust, at(x + a, 5.42, z - 0.9, 1.08));
  const pale = M.flat(0xb0a27c, 0.9); for (const a of [6, 22.5]) { still(slabG(6.2, 0.05, 2.5, 0.4), M.concrete, at(x + a, 0.155, z - 1.4), false); for (const e of [-3, 3]) still(new THREE.BoxGeometry(0.12, 0.012, 2.5), pale, at(x + a + e, 0.186, z - 1.4), false); }
  // portone delle scale, citofono e bidoni della posta che nessuno ritira
  still(new THREE.BoxGeometry(1.05, 2.2, 0.06), M.iron, at(x + 18.75, 1.25, z - 0.2)); still(new THREE.BoxGeometry(0.24, 0.34, 0.06), rust, at(x + 18.05, 1.45, z - 0.2));
}
