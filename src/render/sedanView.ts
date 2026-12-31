// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Assets } from './assets';
import type { Mats } from './materials';
import { dirty, kindOf } from './cityView';
import { fuse } from './fuse';
import { BADGE, signTexture } from './signs';
import { dirge } from '../sim/missions';
import type { World } from '../sim/world';

/** Una berlina che si guida: stesso modello delle carcasse, ammaccata meno, senza i pezzi che la renderebbero riconoscibile. */
export function createSedanView(A: Assets, M: Mats, rgb: [number, number, number], twist: number, tuned = false, mine = false, badge = '', bold = false, dirt = 0.5) {
  const g = new THREE.Group(), wheels = [], panes = [], tint = T.uniform(new THREE.Color(...rgb)), lampU = T.uniform(0), shineU = T.uniform(0), by = new Map(), mats = {};
  A.wreck.updateMatrixWorld(true);
  A.wreck.traverse((o) => {
    if (!o.isMesh || /Caliper|Suspension|Misc|Spoiler|Bumper_Front|Blinkers|Brakelights|Reverse|Hood_Inner/i.test(o.name)) return;
    const q = o.geometry.clone().applyMatrix4(o.matrixWorld), k = /Taillights|Trunk_door_inner/.test(o.name) ? 'body' : kindOf(o.material), w = o.name.match(/WheelStock_(FL|FR|RL|RR)/); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a);
    // la tinta è un valore, non codice: le due berline usano gli stessi shader
    const m = (mats[k] ||= dirty(M, o.material, k, k === 'body' ? tint : k === 'inside' ? T.vec3(1.8, 1.55, 1.2) : null, dirt, lampU, null, shineU));
    if (/Glass_(Driver|Passenger)/.test(o.name)) { const t = new THREE.Mesh(q, m); t.receiveShadow = true; g.add(t); panes.push(t); return; }
    if (w) { q.computeBoundingBox(); const c = q.boundingBox.getCenter(new THREE.Vector3()), h = new THREE.Group(), t = new THREE.Mesh(q.translate(-c.x, -c.y, -c.z), m); t.castShadow = t.receiveShadow = true; h.position.copy(c); h.userData.y = c.y; h.add(t); g.add(h); wheels[['FL', 'FR', 'RL', 'RR'].indexOf(w[1])] = h; return; }
    const p = q.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = Math.sin(x * 4.1 + z * 3.3 + twist * 2) * Math.cos(z * 4.7 - y * 3.9 + twist), f = Math.max(0, x - 1.1), b = Math.max(0, -x - 1.5); x += b * b * 0.2 - f * f * (0.16 + 0.12 * n); y += f * 0.07 * n + n * 0.012; z += n * 0.018; p.setXYZ(i, x, y, z); }
    q.computeVertexNormals(); by.has(m) || by.set(m, []); by.get(m).push(q.index ? q.toNonIndexed() : q);
  });
  let shell = null; for (const [m, l] of by) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = !m.transparent; o.receiveShadow = true; g.add(o); if (m === mats.body) shell = o; }
  // muso saldato alla buona: tubo, tondini e due faretti spaiati
  const iron = M.flat(0x2a1a10, 0.9, 0.3), spot = M.flat(0xb8b09a, 0.15, 0.2, { emissive: 0xffd9a0, emissiveIntensity: 0 }), stop = M.flat(0x3a0604, 0.3, 0, { emissive: 0xff1606, emissiveIntensity: 0 });
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); };
  add(new THREE.BoxGeometry(0.05, 0.3, 1.2), M.flat(0x070605, 1), 2.0, 0.55, 0); for (let i = 0; i < 9; i++) add(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 6), iron, 2.05, 0.55, -0.52 + i * 0.13); for (const y of [0.4, 0.7]) add(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 10), iron, 2.07, y, 0, Math.PI / 2);
  for (const [z, r] of [[-0.42, 0.09], [0.45, 0.07]]) { add(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.08, 18), iron, 2.12, 0.62, z, 0, Math.PI / 2); add(new THREE.CylinderGeometry(r, r, 0.012, 18), spot, 2.165, 0.62, z, 0, Math.PI / 2); }
  // coda: i fanali di serie sono coperti di lamiera; al loro posto due fanalini tondi da rimorchio per lato, appoggiati alla carrozzeria ovunque sia finita
  { const rc = new THREE.Raycaster(), back = new THREE.Vector3(-1, 0, 0), up = new THREE.Vector3(0, 1, 0); g.updateMatrixWorld(true);
    for (const [z, y, r] of [[-0.58, 0.8, 0.058], [-0.43, 0.8, 0.058], [0.58, 0.8, 0.058], [0.44, 0.79, 0.046]]) { rc.set(new THREE.Vector3(-4, y, z), new THREE.Vector3(1, 0, 0)); const h = rc.intersectObject(shell)[0]; if (!h) continue;
      for (const [R, l, m, off] of [[r + 0.012, 0.16, iron, -0.02], [r, 0.012, stop, 0.066]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(R, R, l, 20), m); o.quaternion.setFromUnitVectors(up, back); o.position.copy(h.point).addScaledVector(back, off); o.castShadow = true; g.add(o); } } }
  // migliorie di Attilio, una per furto: paraurti da camion, fari sul tetto, panchina come alettone
  const badges = [], extra = [[], [], []], fit = (n, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; o.visible = false; g.add(o); extra[n].push(o); }, rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 10);
  if (tuned) {
    const wood = M.flat(0x5a3a1e, 0.9), H = Math.PI / 2;
    for (const y of [0.42, 0.66, 0.9]) fit(0, rod(0.035, 1.5), iron, 2.34, y, 0, H); for (const z of [-0.62, -0.22, 0.22, 0.62]) fit(0, rod(0.03, 0.62), iron, 2.34, 0.63, z); for (const z of [-0.5, 0.5]) fit(0, rod(0.03, 0.4), iron, 2.15, 0.48, z, 0, 0, H);
    fit(1, rod(0.022, 1.1), iron, 0.12, 1.47, 0, H); for (const z of [-0.36, 0, 0.36]) fit(1, rod(0.018, 0.2), iron, 0.12, 1.38, z); for (const z of [-0.42, -0.14, 0.14, 0.42]) { fit(1, rod(0.1, 0.1), iron, 0.14, 1.58, z, 0, 0, H); fit(1, rod(0.085, 0.012), spot, 0.197, 1.58, z, 0, 0, H); }
    for (const z of [-0.5, 0.5]) { fit(2, new THREE.BoxGeometry(0.05, 0.5, 0.05), iron, -1.72, 1.18, z); fit(2, new THREE.BoxGeometry(0.05, 0.4, 0.05), iron, -1.98, 1.58, z, 0, 0, 0.25); } for (let i = 0; i < 3; i++) { fit(2, new THREE.BoxGeometry(0.11, 0.03, 1.5), wood, -1.62 - i * 0.135, 1.44, 0); fit(2, new THREE.BoxGeometry(0.03, 0.1, 1.5), wood, -1.96 - i * 0.034, 1.53 + i * 0.13, 0, 0, 0, 0.25); }
  }
  // migliorie del rottame: ogni pezzo montato si vede. Tubi e lamiere poggiano sulla carrozzeria, la strada resta libera
  const kit = {}, nets = [];
  if (mine) {
    const H = Math.PI / 2, dark = M.flat(0x17120d, 0.7, 0.4), steel = M.flat(0x6f6b62, 0.4, 0.7), chrome = M.flat(0xb9b4a6, 0.18, 0.9), brass = M.flat(0x9a7430, 0.3, 0.85), red = M.flat(0x8c1a10, 0.5), blue = M.flat(0x123a6a, 0.25, 0.1, { emissive: 0x2a7bff, emissiveIntensity: 0 }), teeth = M.flat(0xb8ad93, 0.7);
    kit.blue = blue; const part = (n, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; o.visible = false; g.add(o); (kit[n] ||= []).push(o); return o; };
    const bar = (n, a, b, r, m = dark) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), o = part(n, rod(r, d.length()), m, ...p.clone().addScaledVector(d, 0.5).toArray()); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; };
    // rollbar: arco dietro i sedili, croce, puntoni verso il baule e longheroni bassi alle porte
    for (const z of [-0.56, 0.56]) { bar('rollbar', [-0.62, 0.35, z], [-0.62, 1.12, z * 0.94], 0.026); bar('rollbar', [-0.62, 1.12, z * 0.94], [-0.62, 1.23, z * 0.72], 0.026); bar('rollbar', [-0.62, 1.2, z * 0.8], [-1.3, 0.78, z * 0.86], 0.022); bar('rollbar', [-0.6, 0.52, z * 1.02], [0.42, 0.42, z * 1.04], 0.024); } bar('rollbar', [-0.62, 1.23, -0.42], [-0.62, 1.23, 0.42], 0.026); bar('rollbar', [-0.62, 0.45, -0.55], [-0.62, 1.18, 0.45], 0.02); bar('rollbar', [-0.62, 0.45, 0.55], [-0.62, 1.18, -0.45], 0.02);
    // grate: tondini saldati fuori dai finestrini, seguendo il vetro vero. Quelle anteriori spariscono quando si abbassa il vetro
    const beam = new THREE.Raycaster(), glass = []; A.wreck.traverse((o) => { if (o.isMesh && /_Glass_(UCB|Driver|Passenger)/.test(o.name)) glass.push(o); });
    const side = (x, y, sd) => { beam.set(new THREE.Vector3(x, y, sd * 3), new THREE.Vector3(0, 0, -sd)); const h = beam.intersectObjects(glass, false)[0]; return h && h.point.z * sd > 0.3 ? h.point.z + sd * 0.035 : null; };
    for (const sd of [-1, 1]) for (const front of [true, false]) {
      const [a0, a1] = front ? [-0.45, 1.1] : [-1.5, -0.45], on = (x, y) => { const z = side(x, y, sd); return z === null ? null : [x, y, z]; }, keep = (a, b, r) => { if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.08) { const o = bar('grate', a, b, r); if (front) nets.push(o); } };
      for (let y = 0.8; y < 1.3; y += 0.12) { let a = null, b = null; for (let x = a0; x <= a1; x += 0.05) { const p = on(x, y); if (p) { a ||= p; b = p; } } keep(a, b, 0.012); }
      for (let x = a0 + 0.08; x < a1; x += 0.16) { let a = null, b = null; for (let y = 0.74; y < 1.34; y += 0.03) { const p = on(x, y); if (p) { a ||= p; b = p; } } keep(a, b, 0.008); }
    }
    // paraurti cattivi, attaccati alla carrozzeria: tubo da ponteggio, piastra e denti da scavatrice; dietro, due gomme da kart
    for (const y of [0.3, 0.47, 0.83]) bar('davanti', [2.2, y, -0.78], [2.2, y, 0.78], 0.036); for (const z of [-0.76, -0.14, 0.14, 0.76]) bar('davanti', [2.2, 0.26, z], [2.2, 0.86, z], 0.03); for (const z of [-0.62, 0.62]) for (const y of [0.42, 0.68]) bar('davanti', [2.2, y, z], [1.6, y, z * 0.9], 0.03); part('davanti', new THREE.BoxGeometry(0.04, 0.2, 1.66), steel, 2.25, 0.36, 0, 0, 0, 0.1); for (let i = 0; i < 6; i++) part('davanti', new THREE.ConeGeometry(0.04, 0.16, 4), teeth, 2.34, 0.34, -0.65 + i * 0.26, 0, 0, -H);
    for (const y of [0.34, 0.6]) bar('dietro', [-2.17, y, -0.78], [-2.17, y, 0.78], 0.038); for (const z of [-0.76, 0, 0.76]) bar('dietro', [-2.17, 0.28, z], [-2.17, 0.66, z], 0.032); for (const z of [-0.55, 0.55]) bar('dietro', [-2.17, 0.47, z], [-1.7, 0.47, z * 0.92], 0.03); part('dietro', new THREE.BoxGeometry(0.035, 0.17, 1.5), steel, -2.215, 0.47, 0); for (const z of [-0.36, 0.36]) part('dietro', new THREE.TorusGeometry(0.095, 0.042, 8, 18), dark, -2.265, 0.47, z, 0, H);
    // i donatori lasciano qualcosa addosso: lampeggiante e croce il V6, scarichi laterali e angelo il V8, caldaia cromata il turbo
    const rc = new THREE.Raycaster(), top = (x, z) => { rc.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0)); return rc.intersectObject(shell)[0]?.point.y ?? 0.9; };
    { const y = top(-0.5, 0.2); part('v6', new THREE.BoxGeometry(0.2, 0.04, 0.24), dark, -0.5, y + 0.02, 0.2); part('v6', new THREE.CylinderGeometry(0.06, 0.075, 0.12, 18), blue, -0.5, y + 0.1, 0.2); const h = top(1.15, 0.38); part('v6', new THREE.BoxGeometry(0.3, 0.012, 0.1), red, 1.15, h + 0.012, 0.38, 0, 0, -0.08); part('v6', new THREE.BoxGeometry(0.1, 0.012, 0.3), red, 1.15, h + 0.013, 0.38, 0, 0, -0.08); }
    for (const z of [-0.8, 0.8]) { bar('v8', [1.0, 0.24, z], [-0.95, 0.24, z], 0.045, chrome); bar('v8', [-0.95, 0.24, z], [-1.12, 0.3, z * 1.13], 0.048, chrome); for (let i = 0; i < 4; i++) bar('v8', [0.9 - i * 0.16, 0.27, z * 0.98], [1.02 - i * 0.16, 0.44, z * 0.9], 0.026, chrome); } { const y = top(1.7, 0); part('v8', new THREE.ConeGeometry(0.03, 0.11, 10), chrome, 1.7, y + 0.05, 0); part('v8', new THREE.SphereGeometry(0.017, 10, 8), chrome, 1.7, y + 0.115, 0); for (const z of [-1, 1]) part('v8', new THREE.BoxGeometry(0.025, 0.012, 0.09), chrome, 1.685, y + 0.09, z * 0.045, z * 0.5, 0, 0); }
    { const x = 1.5, z = -0.34, y = top(x, z) - 0.02; part('turbo', new THREE.CylinderGeometry(0.085, 0.085, 0.34, 20), chrome, x, y + 0.05, z, H); for (const e of [-0.17, 0.17]) part('turbo', new THREE.CylinderGeometry(0.092, 0.092, 0.02, 20), brass, x, y + 0.05, z + e, H); bar('turbo', [x + 0.05, y + 0.1, z - 0.08], [x + 0.17, y + 0.15, z - 0.08], 0.01, brass); part('turbo', new THREE.SphereGeometry(0.02, 10, 8), dark, x + 0.18, y + 0.155, z - 0.08); bar('turbo', [x + 0.08, y + 0.03, z + 0.08], [x + 0.15, y - 0.01, z + 0.08], 0.014, dark); }
  }
  if (mine) {
    // pezzi unici, sul baule: bombola azzurra con la mascherina, e un fusto che di notte non ha bisogno di fari
    const H = Math.PI / 2, sky = M.flat(0x3a86ad, 0.3, 0.5), cap = M.flat(0xb9b4a6, 0.25, 0.8), rubber = M.flat(0x1a1613, 0.8), drum = M.flat(0xb98a12, 0.55, 0.3), slime = M.flat(0x14300e, 0.4, 0.1, { emissive: 0x4dff3a, emissiveIntensity: 1.6 }), rc = new THREE.Raycaster(), top = (x, z) => { rc.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0)); return rc.intersectObject(shell)[0]?.point.y ?? 0.95; };
    const on = (n, geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; o.visible = false; g.add(o); (kit[n] ||= []).push(o); };
    { const x = -1.62, y = top(x, 0.42) + 0.1; on('gas', new THREE.CylinderGeometry(0.095, 0.095, 0.5, 20), sky, x, y, 0.42, H); for (const e of [-1, 1]) on('gas', new THREE.SphereGeometry(0.095, 16, 10), sky, x, y, 0.42 + e * 0.25); on('gas', new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), cap, x, y, 0.1, H); for (const e of [-0.15, 0.15]) on('gas', new THREE.TorusGeometry(0.1, 0.012, 6, 20), rubber, x, y, 0.42 + e); on('gas', new THREE.ConeGeometry(0.07, 0.09, 14, 1, true), rubber, x + 0.06, y + 0.1, 0.3, 0.5, 0.4); }
    { const x = -1.6, y = top(x, -0.38) + 0.17; on('reattore', new THREE.CylinderGeometry(0.165, 0.165, 0.2, 24), drum, x, y, -0.55, H); on('reattore', new THREE.CylinderGeometry(0.165, 0.165, 0.16, 24), drum, x, y, -0.25, H); on('reattore', new THREE.CylinderGeometry(0.15, 0.15, 0.14, 24), slime, x, y, -0.39, H); for (const z of [-0.65, -0.46, -0.32, -0.17]) on('reattore', new THREE.TorusGeometry(0.166, 0.013, 6, 24), rubber, x, y, z); for (const z of [-0.6, -0.22]) on('reattore', new THREE.BoxGeometry(0.3, 0.1, 0.05), rubber, x, y - 0.14, z); on('reattore', new THREE.CylinderGeometry(0.028, 0.028, 0.16, 10), cap, x + 0.12, y + 0.16, -0.25, 0, -0.6); }
  }
  if (mine) {
    // il caro estinto: cassa vera sul tetto, due cinghie strette come si deve e una corona che ha visto altri funerali
    const wood = M.flat(0x3b1d0e, 0.35, 0.05), brass = M.flat(0x9a7430, 0.3, 0.85), strap = M.flat(0x6d5a34, 0.9), leaf = M.flat(0x22361a, 0.95), bloom = M.flat(0xb9b0a0, 0.9), rc = new THREE.Raycaster(new THREE.Vector3(-0.25, 3, 0), new THREE.Vector3(0, -1, 0)), y = (rc.intersectObject(shell)[0]?.point.y ?? 1.36) + 0.05;
    const lay = (geo, m, x, h, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y + h, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; o.visible = false; g.add(o); (kit.bara ||= []).push(o); };
    const plan = (k) => { const q = new THREE.Shape(); [[-0.98, 0.17], [0.42, 0.34], [0.98, 0.2], [0.98, -0.2], [0.42, -0.34], [-0.98, -0.17]].forEach(([x, z], i) => (i ? q.lineTo(x * k, z * k) : q.moveTo(x * k, z * k))); q.closePath(); return q; }, slab = (k, h) => new THREE.ExtrudeGeometry(plan(k), { depth: h, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
    lay(slab(1, 0.27), wood, -0.25, 0.03, 0, -Math.PI / 2); lay(slab(1.03, 0.03), wood, -0.25, 0.335, 0, -Math.PI / 2); lay(slab(0.72, 0.03), wood, -0.25, 0.39, 0, -Math.PI / 2);
    for (const x of [-0.85, 0.35]) lay(new THREE.BoxGeometry(0.07, 0.03, 1.06), strap, x, 0.0, 0); for (const x of [-0.7, 0.2]) { lay(new THREE.BoxGeometry(0.05, 0.012, 0.72), strap, x, 0.44, 0); for (const z of [-0.365, 0.365]) lay(new THREE.BoxGeometry(0.05, 0.45, 0.012), strap, x, 0.215, z); }
    for (const z of [-1, 1]) for (const x of [-0.45, -0.05]) lay(new THREE.TorusGeometry(0.05, 0.01, 8, 16), brass, x, 0.17, z * (0.285 + (x + 0.45) * 0.12), 0.25 * z);
    lay(new THREE.TorusGeometry(0.17, 0.05, 8, 20), leaf, -0.25, 0.49, 0, Math.PI / 2 + 0.08); for (let i = 0; i < 7; i++) lay(new THREE.SphereGeometry(0.032, 8, 6), bloom, -0.25 + Math.cos(i * 0.9) * 0.17, 0.535, Math.sin(i * 0.9) * 0.17);
  }
  // matricola sulle portiere: vernice di qualcun altro, grattata senza convinzione
  if (badge) { const W = bold ? 0.98 : 0.62, H = bold ? 0.42 : 0.26, t = signTexture(W, H, BADGE(badge, bold), 260), m = new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }), rc = new THREE.Raycaster(); for (const sd of [-1, 1]) { const q = new THREE.PlaneGeometry(W, H, 8, 4), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = 0.2 + p.getX(i) * sd, y = 0.62 + p.getY(i); rc.set(new THREE.Vector3(x, y, sd * 3), new THREE.Vector3(0, 0, -sd)); p.setXYZ(i, x, y, (rc.intersectObject(shell)[0]?.point.z ?? sd * 0.9) + sd * 0.012); } q.computeVertexNormals(); const o = new THREE.Mesh(q, m); o.receiveShadow = true; g.add(o); badges.push(o); }
    // chi ti sorpassa si vede soprattutto da dietro
    if (bold) { const q = new THREE.PlaneGeometry(0.78, 0.32, 8, 4), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = 0.6 + p.getY(i); rc.set(new THREE.Vector3(-4, y, z), new THREE.Vector3(1, 0, 0)); p.setXYZ(i, (rc.intersectObject(shell)[0]?.point.x ?? -2.1) - 0.012, y, z); } q.computeVertexNormals(); const o = new THREE.Mesh(q, m); o.receiveShadow = true; g.add(o); badges.push(o); } }
  // i pezzi che stanno insieme si disegnano insieme: il rottame da solo faceva un terzo di tutte le chiamate
  { const moving = new Set([...wheels, ...panes, ...nets, ...extra.flat(), ...Object.values(kit).filter(Array.isArray).flat()]); fuse(g.children.filter((o) => o.isMesh && o !== shell && !moving.has(o) && !badges.includes(o)), g);
    const pack = (l) => { const q = fuse(l, g); for (const o of q) o.visible = false; return q; }; extra.forEach((l, i) => { extra[i] = pack(l); }); const front = pack(nets); for (const k of Object.keys(kit)) if (Array.isArray(kit[k])) kit[k] = pack(kit[k].filter((o) => !nets.includes(o))); nets.splice(0, nets.length, ...front); if (kit.grate) kit.grate.push(...front); }
  const windows = panes.map((o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()));
  g.rotation.order = 'YZX'; let dusk = 0, lit = 1;
  return {
    group: g, windows, shell,
    /** Quanto resta addosso l'acqua dell'autolavaggio, da 0 a 1. */
    shine(v: number) { shineU.value = v; },
    panes(v: number) { for (const o of nets) o.visible = kit.shown && v < 0.05; for (const o of panes) { o.position.y = -0.42 * v; o.visible = v < 0.98; } },
    /** Mostra i pezzi montati sul rottame; il lampeggiante gira solo in fuga, per abitudine. */
    wear(w: World, t: number) { const { grades: q, extras: x } = w.job, set = { rollbar: x.rollbar, grate: x.grate, davanti: x.davanti, dietro: x.dietro, turbo: x.turbo, gas: x.gas, reattore: x.reattore, v6: q.motore === 2, v8: q.motore === 3, bara: w.car === w.heap && dirge(w.job.contract?.kind) && w.job.contract.stage === 'consegna' }; if (set.bara) set.v6 = false; for (const [k, on] of Object.entries(set)) for (const o of kit[k] ?? []) if (!nets.includes(o)) o.visible = on; kit.shown = x.grate; kit.blue.emissiveIntensity = w.job.phase === 'fuga' ? (Math.sin(t * 14) > 0 ? 14 : 0.5) : 0.4; },
    /** Mostra le migliorie fino al livello dato. */
    tune(n: number) { extra.forEach((l, i) => { for (const o of l) o.visible = i < n; }); },
    night(n: number) { dusk = n; lampU.value = (0.1 + 2.9 * n) * lit; },
    /** Da 0, tutto spento, a 1: a fari spenti restano solo gli stop, quando si frena. */
    lit(v: number) { lit = v; lampU.value = (0.1 + 2.9 * dusk) * v; },
    update(car, p, braking: boolean, alive: boolean, raised = 0) {
      g.position.set(p.x, p.y + raised, p.z); g.rotation.set(p.roll, p.yaw, p.pitch);
      wheels.forEach((w, i) => { w.position.y = w.userData.y + car.susp[i] * 0.8; w.rotation.y = i < 2 ? -car.steer : 0; w.children[0].rotation.z = -(i < 2 ? car.spin : car.rearSpin); });
      spot.emissiveIntensity = alive ? (2.5 + 6.5 * dusk) * lit : 0; stop.emissiveIntensity = alive ? (braking ? 5 : 0.8 * dusk * lit) : 0;
    },
  };
}
