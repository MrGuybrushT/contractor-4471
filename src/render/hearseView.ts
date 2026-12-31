// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Assets } from './assets';
import type { Mats } from './materials';
import { fuse } from './fuse';
import { createSedanView } from './sedanView';
import { CURTAIN, HEARSE_PLATE, signTexture } from './signs';

/** Il carro del Cavaliere: la berlina di tutti, nera e lucida, con la cassa allungata in codice. Nessun modello di carro vero, nessuna marca. */
export function createHearseView(A: Assets, M: Mats) {
  const view = createSedanView(A, M, [0.014, 0.012, 0.018], 0.1, false, false, '', false, 0.04), g = view.group, box = new THREE.Group(), PI = Math.PI;
  const black = M.flat(0x050406, 0.42, 0, { envMapIntensity: 0.45 }), chrome = M.flat(0xb9b4a6, 0.18, 0.9), brass = M.flat(0x9a7430, 0.3, 0.85), plume = M.flat(0x1a0d22, 0.95);
  const put = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; box.add(o); return o; }, rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 12);
  // cassa: comincia dietro i sedili, così dal posto di guida non si vede e la strada resta libera
  { const s = new THREE.Shape(); [[-0.42, 0.9], [-0.42, 1.36], [-0.62, 1.53], [-2.02, 1.55], [-2.2, 1.45], [-2.25, 0.97]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const W = 1.36, q = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 3 }); q.translate(0, 0, -W / 2);
    // i fianchi rientrano verso il tetto
    const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1.04 - 0.2 * Math.max(0, p.getY(i) - 0.9))); q.computeVertexNormals(); put(q, black, 0, 0, 0); }
  // vetri con le tendine: ci si vede dentro quanto serve per non chiedere
  { const m = new THREE.MeshStandardNodeMaterial({ map: signTexture(1.36, 0.4, CURTAIN, 320), roughness: 0.12, metalness: 0.1 }), lean = Math.atan(0.2 * 0.73);
    for (const sd of [-1, 1]) { const z = (y) => sd * (0.73 * (1.04 - 0.2 * (y - 0.9)) + 0.012); const o = put(new THREE.PlaneGeometry(1.36, 0.4), m, -1.36, 1.22, z(1.22), 0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.set(-lean, sd > 0 ? 0 : PI, 0); for (const y of [0.995, 1.445]) put(rod(0.012, 1.44), chrome, -1.36, y, z(y), 0, 0, PI / 2); }
    const k = new THREE.MeshStandardNodeMaterial({ map: signTexture(0.9, 0.2, HEARSE_PLATE, 320), roughness: 0.5 }); put(new THREE.PlaneGeometry(0.9, 0.2), k, -2.31, 1.16, 0, 0, -PI / 2, 0).rotation.set(0, -PI / 2, 0); }
  // mancorrenti, pennacchi e due vasi: il Cavaliere ha fatto le cose per bene
  for (const z of [-0.5, 0.5]) { put(rod(0.016, 1.3), chrome, -1.32, 1.665, z, 0, 0, PI / 2); for (const x of [-1.9, -1.32, -0.74]) put(rod(0.012, 0.1), chrome, x, 1.61, z); }
  for (const x of [-0.72, -1.94]) for (const z of [-0.3, 0.3]) { put(new THREE.CylinderGeometry(0.05, 0.025, 0.1, 14), brass, x, 1.62, z); for (let i = 0; i < 5; i++) put(new THREE.SphereGeometry(0.05, 10, 8), plume, x + Math.cos(i * 1.26) * 0.035, 1.7 + (i % 2) * 0.05, z + Math.sin(i * 1.26) * 0.035); }
  view.shell.material = black; g.add(box); fuse([...box.children], box); g.visible = false;
  return view;
}
