// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fuse } from './fuse';
import type { Mats } from './materials';
import { ASIDE, PARTS_LIST, PARTS_SIGN, PIZZA, PIZZA_BOX, PIZZO_MENU, PIZZO_NEON, PLATES, RENT_MENU, RENT_SIGN, SCRATCH, SCRATCHES, signTexture } from './signs';
import type { Assets } from './assets';
import { createSedanView } from './sedanView';
import { createCar, SEDAN } from '../sim/car';

/** Le attività oltre l'autolavaggio: si accostano alla stessa corsia coperta. Fronte verso z minore, chiosco o scaffale a destra. */
const F = -3.6, B = 5, L = B - F, R = 2.62, MID = (F + B) / 2, { PI } = Math;
function kit(M: Mats) {
  const g = new THREE.Group(); let s = 23; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, rnd = (a, b) => a + (b - a) * r();
  const metres = (q, k = 0.6) => { const u = q.attributes.uv, p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < u.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) * k, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) * k); return q; };
  const put = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const box = (a, b, c) => metres(new THREE.BoxGeometry(a, b, c)), rod = (q, l, n = 10) => new THREE.CylinderGeometry(q, q, l, n), ring = (q, t, a = 8, b = 20) => new THREE.TorusGeometry(q, t, a, b);
  const sign = (w, h, draw, res, x, y, z, rx = 0, ry = PI, rz = 0) => put(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: signTexture(w, h, draw, res), roughness: 0.65 }), x, y, z, rx, ry, rz);
  /** Listino a due gambe, dove l'autolavaggio tiene il suo. */
  const menu = (draw, post) => { sign(1.25, 1.5, draw, 260, -3.75, 1.5, F - 0.03, 0, PI, 0.03); put(new THREE.BoxGeometry(1.33, 1.58, 0.05), post, -3.75, 1.5, F + 0.01, 0, 0, -0.03); for (const x of [-4.2, -3.3]) put(rod(0.035, 1.6), post, x, 0.75, F + 0.06); };
  return { g, put, box, rod, ring, sign, menu, rnd, r };
}
type View = { group: THREE.Group; turn(dt: number, on: boolean, spare: boolean): void };

export function createPizzoView(M: Mats): View {
  const { g, put, box, rod, ring, sign, menu, rnd } = kit(M), rust = M.flat(0x3a1c0f, 0.9, 0.3), frame = M.flat(0x4a1510, 0.6, 0.3), cream = M.flat(0xb8ab8c, 0.85), red = M.flat(0x7c2418, 0.8), dark = M.flat(0x100e0c, 0.85), steel = M.flat(0x6f6b62, 0.45, 0.7), wood = M.flat(0x5a4128, 0.85), brick = M.flat(0x6a3322, 0.95), cash = M.flat(0x4d6b48, 0.9);
  const glow = T.uniform(0.5), lamp = M.flat(0xe8d9a8, 0.4, 0, { emissive: 0xffb060, emissiveIntensity: 1 });
  put(box(5.3, 0.06, L), M.concrete, 0, 0, MID);
  // corsia: muretto a sinistra, chiosco a destra, tettoia su quattro pali
  put(box(0.24, 0.95, L), M.plaster, -R, 0.47, MID); put(box(0.32, 0.08, L + 0.06), M.concrete, -R, 0.98, MID); put(box(0.24, 0.95, L), M.plaster, R, 0.47, MID);
  for (const x of [-R, R]) for (const z of [F + 0.1, 0.7, B - 0.1]) put(rod(0.06, 2.3), frame, x, 2.05, z);
  put(box(5.9, 0.12, L + 0.5), M.iron, 0, 3.26, MID, 0, 0, 0.012); put(box(5.7, 0.05, L + 0.3), cream, 0, 3.16, MID, 0, 0, 0.012);
  for (let i = 0; i < 14; i++) { const x = -2.73 + i * 0.42; put(new THREE.BoxGeometry(0.42, 0.03, 0.72), i % 2 ? cream : red, x, 3.02 + x * 0.012 - (i === 9 ? 0.09 : 0), F - 0.52, -0.42, 0, i === 9 ? 0.16 : 0); }
  for (const z of [-1.6, 1.2, 3.8]) { put(new THREE.CylinderGeometry(0.12, 0.22, 0.14, 16, 1, true), rust, 0, 3.02, z); put(new THREE.SphereGeometry(0.075, 10, 8), lamp, 0, 2.96, z).castShadow = false; }
  // chiosco: banco aperto verso la corsia, forno freddo, camino
  const kx = 3.8; put(box(2.2, 0.1, 6.6), M.concrete, kx, 0.05, 0.9); put(box(0.14, 3.1, 6.6), M.plaster, kx + 1.05, 1.6, 0.9); for (const z of [-2.35, 4.15]) put(box(2.2, 3.1, 0.14), M.plaster, kx, 1.6, z); put(box(2.45, 0.12, 6.9), M.iron, kx + 0.05, 3.18, 0.9, 0, 0, -0.03);
  put(box(0.5, 0.07, 6.3), wood, 2.98, 1.05, 0.9); put(box(0.12, 0.75, 6.4), red, 2.8, 2.78, 0.9); put(box(0.1, 0.9, 6.3), cream, 2.98, 0.55, 0.9);
  put(new THREE.SphereGeometry(0.85, 24, 12, 0, PI * 2, 0, PI / 2), brick, 4.05, 1.12, 2.9); put(new THREE.CylinderGeometry(0.88, 0.92, 1.05, 24), brick, 4.05, 0.62, 2.9); put(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 18, 1, false, 0, PI), dark, 3.22, 1.14, 2.9, 0, 0, PI / 2); put(rod(0.13, 2.4, 14), rust, 4.25, 2.9, 3.1); put(new THREE.ConeGeometry(0.24, 0.18, 14), rust, 4.25, 4.2, 3.1);
  // cartoni della pizza: quelli in fondo non contengono pizza
  { const lid = new THREE.MeshStandardNodeMaterial({ map: signTexture(0.5, 0.5, PIZZA_BOX, 300), roughness: 0.9 }), card = M.flat(0x9a8456, 0.95); for (const [x, z, n] of [[3, -1.75, 7], [3.02, -1.1, 4], [4.35, -1.7, 15], [4.35, -1.05, 12], [4.4, -0.35, 9]]) { const y0 = x > 4 ? 0.1 : 1.09; for (let i = 0; i < n; i++) put(new THREE.BoxGeometry(0.46, 0.05, 0.46), card, x + rnd(-0.03, 0.03), y0 + 0.03 + i * 0.056, z + rnd(-0.03, 0.03), 0, rnd(-0.15, 0.15)); const t = new THREE.PlaneGeometry(0.44, 0.44); t.rotateX(-PI / 2); t.rotateY(-PI / 2); put(t, lid, x, y0 + 0.03 + (n - 1) * 0.056 + 0.03, z).castShadow = false; } }
  put(new THREE.BoxGeometry(0.46, 0.05, 0.46), M.flat(0x9a8456, 0.95), 3, 1.12, 0.35); put(new THREE.BoxGeometry(0.46, 0.46, 0.03), M.flat(0x9a8456, 0.95), 3.22, 1.32, 0.35, 0, PI / 2 , 0); for (let i = 0; i < 9; i++) put(new THREE.BoxGeometry(0.16, 0.05, 0.08), cash, 2.88 + (i % 3) * 0.115, 1.17 + (i > 6 ? 0.05 : 0), 0.22 + Math.floor((i % 9) / 3) * 0.12, 0, PI / 2 + rnd(-0.2, 0.2));
  // insegna doppia, vernice e luce
  { const m = new THREE.MeshStandardNodeMaterial({ map: signTexture(6.2, 1.5, PIZZO_NEON(false), 200), roughness: 0.55 }), e = signTexture(6.2, 1.5, PIZZO_NEON(true), 200); m.emissiveNode = T.texture(e, T.uv()).rgb.mul(glow.mul(1.3).add(0.3)); put(new THREE.BoxGeometry(6.3, 1.6, 0.16), rust, 0, 4.32, F - 0.2, 0, 0, -0.014); put(new THREE.PlaneGeometry(6.2, 1.5), m, 0, 4.32, F - 0.29, 0, PI, 0.014); for (const x of [-2.4, 2.4]) { put(rod(0.045, 1.5), frame, x, 3.95, F - 0.05); put(rod(0.035, 1.9), frame, x, 4, F + 0.6, 0.7); } }
  // la pizza sul tetto, con lo spicchio mancante: il 20%
  const pie = new THREE.Group(); pie.position.set(2.45, 6.05, F - 0.2); g.add(pie); { const cut = PI * 2 * 0.8, crust = M.flat(0x9a6428, 0.9), face = new THREE.MeshStandardNodeMaterial({ map: signTexture(1.9, 1.9, PIZZA, 200), roughness: 0.75, side: THREE.DoubleSide }); for (const s of [-1, 1]) put(new THREE.CircleGeometry(0.95, 40, 0.5, cut), face, 0, 0, s * 0.05, 0, 0, 0, pie); put(new THREE.TorusGeometry(0.93, 0.085, 10, 44, cut), crust, 0, 0, 0, 0, 0, 0.5, pie); put(rod(0.045, 1.1), steel, 0, -0.62, 0, 0, 0, 0, pie); fuse([...pie.children], pie); }
  // motorino delle consegne, parcheggiato da qualcuno che torna subito
  { const X = -3.8, Z = 0.6; for (const z of [-0.62, 0.62]) { put(ring(0.23, 0.065, 8, 22), dark, X, 0.3, Z + z, 0, PI / 2); put(rod(0.07, 0.1, 12), steel, X, 0.3, Z + z, 0, 0, PI / 2); } put(new THREE.BoxGeometry(0.3, 0.07, 0.72), red, X, 0.34, Z); put(new THREE.BoxGeometry(0.34, 0.36, 0.62), red, X, 0.6, Z + 0.42, 0.08); put(new THREE.BoxGeometry(0.28, 0.1, 0.62), dark, X, 0.83, Z + 0.32); put(new THREE.BoxGeometry(0.36, 0.62, 0.07), red, X, 0.65, Z - 0.4, -0.22); put(rod(0.03, 0.75), steel, X, 0.72, Z - 0.53, 0.22); put(rod(0.022, 0.6), steel, X, 1.07, Z - 0.44, 0, 0, PI / 2); for (const x of [-0.27, 0.27]) put(rod(0.03, 0.12), dark, X + x, 1.07, Z - 0.44, 0, 0, PI / 2); put(new THREE.SphereGeometry(0.09, 12, 10), lamp, X, 0.95, Z - 0.55); put(new THREE.BoxGeometry(0.52, 0.46, 0.5), cream, X, 1.13, Z + 0.62); sign(0.5, 0.42, PIZZA_BOX, 320, X, 1.13, Z + 0.875, 0, 0); for (const s of [-1, 1]) sign(0.48, 0.42, PIZZA_BOX, 320, X + s * 0.265, 1.13, Z + 0.62, 0, (s * PI) / 2); }
  menu(PIZZO_MENU, rust);
  return { group: g, turn(dt, on) { if (on) pie.rotation.y += dt * 0.8; glow.value = on ? 1.1 : 0.2; lamp.emissiveIntensity = on ? 3.5 : 0.5; } };
}

export function createPartsView(M: Mats): View {
  const { g, put, box, rod, ring, sign, menu, rnd } = kit(M), rust = M.flat(0x3a1c0f, 0.9, 0.3), frame = M.flat(0x3a4238, 0.65, 0.35), dark = M.flat(0x100e0c, 0.85), steel = M.flat(0x6f6b62, 0.45, 0.7), wood = M.flat(0x5a4128, 0.88), grey = M.flat(0x4c4a44, 0.55, 0.5), tint = [0x5c1a12, 0x24404f, 0x5e5a28, 0x37402c, 0x7a746a].map((c) => M.flat(c, 0.55, 0.2)), glass = M.flat(0x14191a, 0.15, 0.2);
  const lamp = M.flat(0xe8d9a8, 0.4, 0, { emissive: 0xffc46a, emissiveIntensity: 1 });
  put(box(5.3, 0.06, L), M.concrete, 0, 0, MID); for (const x of [-R, R]) { put(box(0.24, 0.95, L), M.plaster, x, 0.47, MID); put(box(0.32, 0.08, L + 0.06), M.concrete, x, 0.98, MID); }
  // capannone aperto: travi, falda storta, una lamiera che se n'è andata
  for (const z of [F, F + L / 3, F + (2 * L) / 3, B]) { for (const [x, h] of [[-R, 2.95], [R, 3.4]]) put(box(0.12, h - 0.95, 0.12), frame, x, (h + 0.95) / 2, z); put(box(5.5, 0.16, 0.1), frame, 0, 3.16, z, 0, 0, 0.0857); }
  for (let i = 0; i < 6; i++) if (i !== 3) put(box(5.95, 0.04, L / 6 - 0.03), M.iron, 0, 3.29 + (i % 2) * 0.012, F + (i + 0.5) * (L / 6), 0, 0, 0.0857 + (i === 4 ? 0.02 : 0));
  // portiere appese alla parete di sinistra, ognuna di un colore e di un proprietario diversi
  put(rod(0.03, L - 0.3), steel, -R - 0.02, 2.5, MID, PI / 2);
  for (let i = 0; i < 6; i++) { const z = F + 0.95 + i * 1.32, m = tint[i % 5], a = rnd(-0.07, 0.07), x = -R - 0.02; put(new THREE.BoxGeometry(0.07, 0.6, 1.02), m, x, 1.5, z, a); put(new THREE.BoxGeometry(0.05, 0.06, 0.8), m, x, 2.22, z + 0.05, a); for (const q of [-0.36, 0.45]) put(new THREE.BoxGeometry(0.05, 0.46, 0.06), m, x, 2, z + q, a + (q < 0 ? 0.3 : 0)); if (i % 3 !== 1) put(new THREE.BoxGeometry(0.015, 0.4, 0.72), glass, x, 2, z + 0.06, a); for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.02, 0.035, 0.15), steel, x + s * 0.045, 1.66, z + 0.33, a); put(rod(0.012, 0.3, 6), steel, x, 2.37, z); }
  // scaffale: gomme, monoblocchi, marmitte e fari spaiati che guardano la corsia
  const X = 3.85; for (const x of [2.95, 4.8]) for (const z of [-2.3, 0.9, 4.1]) put(box(0.08, 2.9, 0.08), frame, x, 1.5, z); for (const y of [0.34, 1.12, 1.95, 2.75]) put(box(1.95, 0.06, 6.55), wood, X, y, 0.9); put(box(0.05, 2.7, 6.5), M.iron, 4.87, 1.5, 0.9);
  const block = (x, y, z, a, k = 1, to = g) => { put(new THREE.BoxGeometry(0.42 * k, 0.36 * k, 0.62 * k), grey, x, y, z, 0, a, 0, to); put(new THREE.BoxGeometry(0.34 * k, 0.12 * k, 0.6 * k), rust, x, y + 0.24 * k, z, 0, a, 0, to); for (const q of [-0.21, -0.07, 0.07, 0.21]) put(rod(0.045 * k, 0.1 * k, 8), steel, x + Math.sin(a) * q * k, y + 0.33 * k, z + Math.cos(a) * q * k, 0, 0, 0, to); put(rod(0.13 * k, 0.06 * k, 14), steel, x - Math.sin(a) * 0.34 * k, y - 0.02, z - Math.cos(a) * 0.34 * k, PI / 2, a, 0, to); };
  for (let i = 0; i < 7; i++) put(ring(0.24, 0.1, 10, 22), dark, 3.6 + (i % 2) * 0.06, 0.72, -2 + i * 0.3, 0, 0.12 * ((i % 3) - 1)); block(3.4, 0.56, 1.1, 0.2); block(3.5, 0.56, 2.2, -0.35); block(4.3, 0.56, 1.7, 1.1); for (let i = 0; i < 4; i++) put(ring(0.24, 0.1, 10, 22), dark, 3.55, 0.47 + i * 0.17, 3.45, PI / 2); 
  for (let i = 0; i < 6; i++) { const z = -1.95 + i * 0.52; put(new THREE.CylinderGeometry(0.17, 0.12, 0.16, 18), steel, 3.12, 1.38, z, 0, 0, PI / 2); put(new THREE.SphereGeometry(0.15, 14, 8, 0, PI * 2, 0, PI / 2), i % 4 === 1 ? lamp : glass, 3.04, 1.38, z, 0, 0, PI / 2); } for (let i = 0; i < 4; i++) { put(new THREE.CapsuleGeometry(0.11, 0.55, 4, 12), rust, 3.7, 1.27, 1.5 + i * 0.27, 0, 0, PI / 2); } put(new THREE.BoxGeometry(0.45, 0.5, 0.45), tint[2], 3.4, 1.4, 3.2); put(new THREE.BoxGeometry(0.45, 0.62, 0.1), tint[2], 3.6, 1.72, 3.2, 0, PI / 2);
  for (let i = 0; i < 5; i++) { put(ring(0.17, 0.018, 8, 22), dark, 3.02, 2.24, -1.9 + i * 0.55, 0, PI / 2); put(new THREE.BoxGeometry(0.02, 0.035, 0.32), dark, 3.02, 2.24, -1.9 + i * 0.55); } for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.7, 0.12, 1), tint[(i + 3) % 5], 3.7, 2.06 + i * 0.13, 1.5, 0, 0.06 * i); block(3.5, 2.17, 3, 0.4, 0.9);
  // insegna, targhe sul fronte dello scaffale
  sign(6.2, 1.35, PARTS_SIGN, 200, 0, 4.2, F - 0.25, 0, PI, -0.03); put(new THREE.BoxGeometry(6.32, 1.47, 0.12), rust, 0, 4.2, F - 0.17, 0, 0, 0.03); for (const x of [-2.4, 2.4]) { put(rod(0.045, 1.3), frame, x, 3.75, F - 0.04); put(rod(0.03, 0.55), rust, x * 0.6, 5.05, F - 0.42, 0.9); put(new THREE.ConeGeometry(0.15, 0.2, 14, 1, true), rust, x * 0.6, 4.98, F - 0.66, 0.7); put(new THREE.SphereGeometry(0.07, 10, 8), lamp, x * 0.6, 4.93, F - 0.68).castShadow = false; }
  sign(1.7, 1.9, PLATES, 200, 3.85, 1.65, -2.42); put(new THREE.BoxGeometry(1.8, 2, 0.05), wood, 3.85, 1.65, -2.385);
  // gru a bandiera con un motore appeso, che dondola se qualcuno ci lavora
  put(rod(0.075, 2.6), frame, -4.15, 1.3, -1.2); put(rod(0.2, 0.06, 16), rust, -4.15, 0.05, -1.2); put(new THREE.BoxGeometry(0.95, 0.1, 0.1), frame, -3.75, 2.58, -1.2); put(rod(0.03, 0.75), frame, -3.92, 2.32, -1.2, 0, 0, -0.8);
  const hang = new THREE.Group(); hang.position.set(-3.6, 2.54, -1.2); g.add(hang); for (let i = 0; i < 11; i++) put(ring(0.035, 0.01, 6, 10), steel, 0, -0.05 - i * 0.062, 0, 0, (i % 2) * (PI / 2), 0, hang); block(0, -1.13, 0, 0.5, 1, hang); fuse([...hang.children], hang);
  // il bancale per il capo: la cassa c'è solo quando c'è un pezzo
  for (const z of [-0.38, 0, 0.38]) put(new THREE.BoxGeometry(1.1, 0.03, 0.26), wood, -3.85, 0.14, 1.7 + z); for (const x of [-0.45, 0, 0.45]) put(new THREE.BoxGeometry(0.1, 0.1, 1.06), wood, -3.85 + x, 0.07, 1.7);
  const crate = new THREE.Group(); crate.position.set(-3.85, 0.17, 1.7); g.add(crate); { for (let i = 0; i < 4; i++) { put(new THREE.BoxGeometry(0.88, 0.15, 0.03), wood, 0, 0.09 + i * 0.18, -0.4, 0, 0, 0, crate); put(new THREE.BoxGeometry(0.88, 0.15, 0.03), wood, 0, 0.09 + i * 0.18, 0.4, 0, 0, 0, crate); for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.03, 0.15, 0.78), wood, s * 0.42, 0.09 + i * 0.18, 0, 0, 0, 0, crate); } const q = new THREE.PlaneGeometry(1.06, 1, 12, 12); q.rotateX(-PI / 2); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.max(Math.abs(x) / 0.45, Math.abs(z) / 0.42); p.setY(i, d > 1 ? -0.2 : 0.16 * Math.cos(x * 4) * Math.cos(z * 4.2) + 0.03); } q.computeVertexNormals(); put(q, tint[1], 0, 0.76, 0, 0, 0, 0, crate); const t = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshStandardNodeMaterial({ map: signTexture(0.6, 0.3, ASIDE, 400), roughness: 0.8 })); t.position.set(0, 0.36, -0.43); t.rotation.y = PI; crate.add(t); fuse([...crate.children], crate); }
  menu(PARTS_LIST, rust); let t = 0;
  return { group: g, turn(dt, on, spare) { if (on) t += dt; hang.rotation.z = 0.05 * Math.sin(t * 1.3); hang.rotation.y = 0.25 * Math.sin(t * 0.37); lamp.emissiveIntensity = on ? 3.5 : 0.5; crate.visible = spare; } };
}

/** L'autonoleggio: sbarra, banco, campionario dei graffi e un'auto pronta, già graffiata. */
export function createRentView(M: Mats, A: Assets): View {
  const { g, put, box, rod, sign, menu, rnd } = kit(M), ink = M.flat(0x15130f, 0.7, 0.2), gold = M.flat(0xc79a1c, 0.6, 0.1), rust = M.flat(0x3a1c0f, 0.9, 0.3), steel = M.flat(0x6f6b62, 0.45, 0.7), wood = M.flat(0x4a3524, 0.8), cream = M.flat(0xb8ab8c, 0.85), glass = M.flat(0x14191a, 0.15, 0.2);
  const lamp = M.flat(0xe8d9a8, 0.4, 0, { emissive: 0xffc890, emissiveIntensity: 1 });
  put(box(5.3, 0.06, L), M.concrete, 0, 0, MID); for (const x of [-R, R]) { put(box(0.24, 0.95, L), M.plaster, x, 0.47, MID); put(box(0.32, 0.08, L + 0.06), M.concrete, x, 0.98, MID); }
  // pensilina gialla e nera su sei pali
  for (const x of [-R, R]) for (const z of [F + 0.1, 0.7, B - 0.1]) put(rod(0.06, 2.3), ink, x, 2.05, z);
  put(box(5.9, 0.12, L + 0.5), M.iron, 0, 3.26, MID, 0, 0, -0.012); put(box(5.7, 0.05, L + 0.3), cream, 0, 3.16, MID, 0, 0, -0.012); for (let i = 0; i < 12; i++) put(new THREE.BoxGeometry(0.5, 0.26, 0.05), i % 2 ? gold : ink, -2.75 + i * 0.5, 3.24, F - 0.31);
  for (const z of [-1.6, 1.2, 3.8]) { put(new THREE.CylinderGeometry(0.12, 0.22, 0.14, 16, 1, true), ink, 0, 3.02, z); put(new THREE.SphereGeometry(0.075, 10, 8), lamp, 0, 2.96, z).castShadow = false; }
  // sbarra alzata, dal lato di chi torna
  put(new THREE.BoxGeometry(0.22, 0.5, 0.22), gold, -R, 1.27, B - 0.6); for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(0.07, 0.3, 0.07), i % 2 ? ink : gold, -R + 0.14, 1.5 + i * 0.25, B - 0.6);
  // ufficio: banco, chiavi, sedia di chi aspetta
  const kx = 3.8; put(box(2.2, 0.1, 6.6), M.concrete, kx, 0.05, 0.9); put(box(0.14, 3.1, 6.6), M.plaster, kx + 1.05, 1.6, 0.9); for (const z of [-2.35, 4.15]) put(box(2.2, 3.1, 0.14), M.plaster, kx, 1.6, z); put(box(2.45, 0.12, 6.9), M.iron, kx + 0.05, 3.18, 0.9, 0, 0, -0.03);
  put(box(0.5, 0.07, 3.1), wood, 2.98, 1.05, -0.7); put(box(0.1, 0.9, 3.1), ink, 2.98, 0.55, -0.7); put(box(0.12, 0.6, 6.4), gold, 2.8, 2.8, 0.9);
  put(new THREE.BoxGeometry(0.04, 1, 1.9), wood, 4.76, 1.85, -0.7); for (let i = 0; i < 24; i++) { const y = 2.2 - Math.floor(i / 8) * 0.32, z = -1.5 + (i % 8) * 0.23; put(rod(0.008, 0.07, 6), steel, 4.71, y, z, 0, 0, PI / 2); if (i % 5 !== 3) { put(new THREE.BoxGeometry(0.02, 0.09, 0.05), i % 3 ? gold : cream, 4.69, y - 0.08, z, rnd(-0.2, 0.2)); put(new THREE.BoxGeometry(0.012, 0.09, 0.02), steel, 4.69, y - 0.16, z, rnd(-0.2, 0.2)); } }
  put(new THREE.BoxGeometry(0.26, 0.2, 0.34), glass, 2.98, 1.19, -1.5, 0, 0.3); put(new THREE.SphereGeometry(0.06, 14, 8, 0, PI * 2, 0, PI / 2), steel, 2.9, 1.09, -0.3); for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.22, 0.012, 0.3), cream, 3, 1.092 + i * 0.013, 0.3, 0, rnd(-0.2, 0.2));
  // campionario: quattro lamiere, dal graffietto alla fiancata
  for (let i = 0; i < 4; i++) { const z = 1.55 + (i % 2) * 1.15, y = 1.9 - Math.floor(i / 2) * 0.95; put(new THREE.BoxGeometry(0.05, 0.86, 1.06), rust, 2.94, y, z + 0.1); sign(1, 0.8, SCRATCH(i), 240, 2.905, y, z + 0.1, 0, -PI / 2); } sign(2.2, 0.36, SCRATCHES, 260, 2.73, 2.8, 2.1, 0, -PI / 2);
  // insegna e listino
  put(new THREE.BoxGeometry(6.3, 1.45, 0.16), ink, 0, 4.25, F - 0.2, 0, 0, 0.014); { const m = new THREE.MeshStandardNodeMaterial({ map: signTexture(6.2, 1.35, RENT_SIGN, 200), roughness: 0.6 }); put(new THREE.PlaneGeometry(6.2, 1.35), m, 0, 4.25, F - 0.29, 0, PI, -0.014); } for (const x of [-2.4, 2.4]) { put(rod(0.045, 1.5), ink, x, 3.9, F - 0.05); put(rod(0.03, 0.6), ink, x * 0.6, 5.12, F - 0.45, 0.9); put(new THREE.ConeGeometry(0.15, 0.2, 14, 1, true), ink, x * 0.6, 5.02, F - 0.7, 0.7); put(new THREE.SphereGeometry(0.07, 10, 8), lamp, x * 0.6, 4.97, F - 0.72).castShadow = false; }
  menu(RENT_MENU, ink);
  // un'auto pronta, col muso verso la strada
  const car = createSedanView(A, M, [0.5, 0.34, 0.05], 0.9, false, false, '', false, 0.05), still = createCar(SEDAN, 0, 0, 0); g.add(car.group); car.shine(0); car.update(still, { x: -3.95, y: 0, z: 1.1, yaw: PI / 2, pitch: 0, roll: 0 }, false, false);
  return { group: g, turn(_dt, on) { lamp.emissiveIntensity = on ? 3.5 : 0.5; } };
}
