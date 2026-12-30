// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR, NX, NZ, PITCH_X, PITCH_Z } from '../sim/city';
import { rng } from '../sim/math';

/** Quello che dà a ogni quartiere la sua faccia. Gli ingombri veri (cantieri, container, tubi) li decide `sim/city.ts`: qui si disegnano e basta. */
export function dress(kit) { ({ 1: rubble, 2: patched, 3: factory })[kit.world.city.look]?.(kit); }
const { PI, sin, cos } = Math;
const tools = (kit, seed) => { const q = rng(seed); return { q, rnd: (a, b) => a + q() * (b - a), pick: (l) => l[Math.floor(q() * l.length)], clear: (x, z, d) => ![...kit.world.city.wrecks, ...kit.world.city.barriers].some((o) => Math.hypot(o.x - x, o.z - z) < d) }; };

/** Primo quartiere: buche nell'asfalto e sassi. I sassi grossi stanno solo ai lati, quelli in mezzo si schiacciano. */
function rubble(kit) {
  const { M, still, at, slabG, V } = kit, { q, rnd, clear } = tools(kit, 77), hole = M.flat(0x1a130b, 1), rim = new THREE.TorusGeometry(1, 0.2, 7, 26), disc = new THREE.CircleGeometry(1.02, 22); rim.rotateX(PI / 2); rim.scale(1, 0.3, 1); disc.rotateX(-PI / 2);
  const wave = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.16 * sin(a * 3 + 1) + 0.09 * sin(a * 7); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); }; wave(rim); wave(disc);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) { const l = []; for (let k = 0; k < 4; k++) { const x = i * PITCH_X + 10 + rnd(0, 42), z = j * PITCH_Z + rnd(-3.4, 3.4), s = rnd(0.6, 1.7); if (!clear(x, z, 3.6) || (i === 0 && j === 0) || l.some(([a, b, c]) => Math.hypot(a - x, b - z) < (c + s) * 1.4)) continue; l.push([x, z, s]); const m = at(x, 0.008, z, 0, rnd(0, 6), 0, V(s, 1, s * rnd(0.7, 1))); still(rim, M.rubble, m, false); still(disc, hole, m.clone().multiply(at(0, 0.008, 0)), false); } }
  for (let i = 0; i < 1300; i++) { const ax = q() < 0.6, side = q() < 0.55, t = side ? (q() < 0.5 ? -1 : 1) * rnd(4.6, 5.5) : rnd(-4.6, 4.6), l = ax ? rnd(0, NX * PITCH_X) : rnd(0, NZ * PITCH_Z), k = Math.floor(rnd(0, (ax ? NZ : NX) + 1)), x = ax ? l : k * PITCH_X + t, z = ax ? k * PITCH_Z + t : l, s = side ? 0.12 + q() ** 3 * 0.42 : 0.07 + q() ** 3 * 0.12; still(slabG(s * rnd(1, 1.8), s * 0.6, s, 0.7), M.concrete, at(x, s * 0.16, z, rnd(-0.4, 0.4), rnd(0, 6), rnd(-0.4, 0.4)), s > 0.25, s < 0.2); }
}

/** Secondo quartiere: ponteggi, teli, finestre murate, rappezzi di età diverse e cantieri mai finiti. */
function patched(kit) {
  const { world: { city, job }, M, still, at, slabG, local, V, rust } = kit, { rnd } = tools(kit, 78);
  const pole = M.flat(0x7d858a, 0.4, 0.7), plank = M.flat(0x6d6048, 0.9), cloths = [0x3f5f55, 0x3d5566, 0x8d918b, 0x86583c].map((c) => { const m = M.flat(c, 0.75, 0, { side: THREE.DoubleSide }); m.colorNode = T.color(c).mul(M.fbm(T.positionWorld.mul(T.vec3(0.8, 0.25, 0.8))).mul(0.28).add(0.86)); return m; });
  const block = M.std(M.tex.concrete_wall_008); block.colorNode = T.texture(M.tex.concrete_wall_008.d, T.uv()).rgb.mul(T.vec3(0.5, 0.52, 0.56)).mul(T.mix(0.55, 1, T.step(0.07, T.fract(T.uv().y.mul(4))).mul(T.step(0.05, T.fract(T.uv().x.mul(2).add(T.floor(T.uv().y.mul(4)).mul(0.5)))))));
  const up = V(0, 1, 0), one = V(1, 1, 1), bar = (a, b, r = 0.028) => { const d = b.clone().sub(a), l = d.length(); still(new THREE.CylinderGeometry(r, r, l, 5, 1, true), pole, new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), one), true, true); };
  // dove si entra, si parla o si parcheggia niente ponteggi
  const doors = [city.garage, city.home, { x: job.bank.bay.x, z: job.bank.bay.z + 4 }], free = (x, z) => doors.every((d) => Math.hypot(d.x - x, d.z - z) > 15);
  let n = 0; for (const f of city.faces) {
    if (f.plain || f.bays < 3) continue; const r = rng(f.seed + 9), mid = local(f, f.bays * 1.5, 0, 0);
    for (let k = 0; k < f.floors; k++) for (let b = 0; b < f.bays; b++) { if (r() > 0.2 || (k === 0 && f.garage >= 0 && (b === f.garage || b === f.garage + 1))) continue; const p = local(f, b * 3 + 1.5, k * FLOOR + 1.62, -0.02); if (city.bites.some((t) => Math.hypot((p.x - t.x) / t.rx, (p.y - t.y) / t.ry, (p.z - t.z) / t.rz) < 1.3)) continue; still(slabG(f.kit === 'apt' ? 1.5 : 2.1, 1.95, 0.12, 0.5), block, at(p.x, p.y, p.z, 0, f.dir)); }
    if (!free(mid.x, mid.z) || n++ % 2) continue;
    const span = Math.min(f.bays * 3 - 1, 12), s0 = Math.floor(r() * 2) * (f.bays * 3 - span), cols = Math.floor(span / 2), H = f.floors * 3 + 1, o0 = 0.45, o1 = 1.35, P = (x, y, z) => local(f, s0 + x, y, z);
    for (let i = 0; i <= cols; i++) for (const z of [o0, o1]) bar(P(i * 2, 0.1, z), P(i * 2, H + (i % 3) * 0.5, z));
    for (let y = 2.1; y < H; y += 2) { for (const z of [o0, o1]) bar(P(0, y, z), P(cols * 2, y, z)); bar(P(0, y + 1, o1), P(cols * 2, y + 1, o1)); for (let i = 0; i < cols; i++) if (r() > 0.12) { const p = P(i * 2 + 1, y + 0.05, (o0 + o1) / 2); still(slabG(1.96, 0.05, 0.85, 0.7), plank, at(p.x, p.y, p.z, 0, f.dir)); } }
    for (let i = 0; i < cols; i += 2) for (let y = 0.1; y < H - 2; y += 2) bar(P(i * 2, y, o1), P(i * 2 + 2, y + 2, o1), 0.022);
    const cloth = (x0, w, y0, h, m) => { const g = new THREE.PlaneGeometry(w, h, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), t = 0.5 - Y / h; p.setZ(i, 0.14 * sin(X * 2.3 + n) * t + 0.09 * sin(X * 5 + Y * 1.3) * t); if (t > 0.92) p.setY(i, Y + 0.4 * Math.abs(sin(X * 1.9 + n))); } g.computeVertexNormals(); const c = P(x0 + w / 2, y0 + h / 2, o1 + 0.16); still(g, m, at(c.x, c.y, c.z, 0, f.dir)); };
    const w1 = Math.min(cols, 2 + Math.floor(r() * 3)) * 2, a = Math.floor(r() * (cols - w1 / 2 + 1)) * 2; cloth(a, w1, 2.2, H - 2.4, cloths[n % 4]); if (a >= 4) cloth(0, 4, H - 4.4, 3.6, cloths[(n + 1) % 4]); else if (a + w1 <= cols * 2 - 2) cloth(a + w1, 2, H - 3.2, 2.6, cloths[(n + 2) % 4]);
  }
  // rappezzi: ognuno a una quota sua, o due sovrapposti si contendono i pixel
  const patch = [0x1b1f22, 0x34393c, 0x25282a].map((c) => { const m = M.std(M.tex.asphalt_02); m.colorNode = T.texture(M.tex.asphalt_02.d, T.positionWorld.xz.mul(0.5)).rgb.mul(T.color(c)).mul(3.4); return m; });
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) for (let k = 0; k < 9; k++) still(slabG(rnd(1.2, 5.5), 0.02, rnd(0.8, 2.4), 0.5), patch[k % 3], at(i * PITCH_X + 9 + rnd(0, 44), 0.002 + k * 0.0025, j * PITCH_Z + rnd(-3.8, 3.8), 0, rnd(-0.04, 0.04)), false);
  const mesh = M.flat(0xc8551c, 0.8, 0, { side: THREE.DoubleSide }), white = M.flat(0xb9b6aa, 0.7), red = M.flat(0xa32a1c, 0.7), amber = M.flat(0xffb040, 0.4, 0, { emissive: 0xff8a10, emissiveIntensity: 2.5 }), pit = M.flat(0x14100c, 1); mesh.maskNode = T.step(0.35, T.fract(T.uv().x.mul(46))).add(T.step(0.45, T.fract(T.uv().y.mul(9)))).greaterThan(0.5);
  for (const { x, z } of city.works) { const w = 5.4, d = 2.6; still(slabG(w - 0.5, 0.03, d - 0.4, 0.5), pit, at(x, 0.03, z), false); still(new THREE.SphereGeometry(1, 20, 8, 0, 6.29, 0, 1.4), M.rubble, at(x + 0.9, 0, z, 0, 0, 0, V(1.5, 0.75, 0.95)));
    for (const [px, pz, l, a] of [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, PI / 2], [w / 2, 0, d, PI / 2]]) still(new THREE.PlaneGeometry(l, 0.95), mesh, at(x + px, 0.62, z + pz, 0, a), false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { still(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 6), rust, at(x + (sx * w) / 2, 0.62, z + (sz * d) / 2)); still(new THREE.SphereGeometry(0.09, 10, 8), amber, at(x + (sx * w) / 2, 1.3, z + (sz * d) / 2)); }
    for (const e of [-1, 1]) for (const y of [0.55, 0.95]) for (let k = 0; k < 8; k++) still(new THREE.BoxGeometry(0.05, 0.2, d / 8 - 0.004), k % 2 ? red : white, at(x + e * (w / 2 + 0.05), y, z - d / 2 + ((k + 0.5) * d) / 8)); }
  // gru ferme sullo sfondo
  const yellow = M.flat(0x8a7a3a, 0.7, 0.3); for (const [x, z, h, a] of [[215, -26, 48, 2.5], [300, 34, 58, 0.5], [-34, 120, 44, 4], [130, 236, 50, 2]]) { still(new THREE.BoxGeometry(1.2, h, 1.2), yellow, at(x, h / 2, z)); still(new THREE.BoxGeometry(44, 0.9, 0.9), yellow, at(x + cos(a) * 12, h, z - sin(a) * 12, 0, a)); still(new THREE.BoxGeometry(3.4, 2.4, 2.4), M.concrete, at(x - cos(a) * 9, h - 0.6, z + sin(a) * 9, 0, a)); still(new THREE.BoxGeometry(0.7, 7, 0.7), yellow, at(x, h + 3.5, z)); }
}

/** Terzo quartiere: tetti a shed, ciminiere che fumano ancora, tubi sopra la strada e container lungo i muri. */
function factory(kit) {
  const { scene, world: { city }, M, still, at } = kit, { q, rnd, pick } = tools(kit, 79), { size } = city;
  const steel = M.flat(0x4d3f38, 0.55, 0.5), glass = M.flat(0x3a2a22, 0.25, 0.1, { side: THREE.DoubleSide }), brick = M.std(M.tex.broken_brick_wall); brick.colorNode = T.texture(M.tex.broken_brick_wall.d, T.uv()).rgb.mul(T.vec3(0.62, 0.36, 0.27));
  const coats = [0x7a2f1c, 0x2f4a52, 0x7a6a3a, 0x4a4f3a, 0x8a4a22].map((c) => { const m = M.std(M.tex.rusty_metal_sheet, { metalness: 0.3 }); m.colorNode = T.mix(T.color(c), T.texture(M.tex.rusty_metal_sheet.d, T.uv()).rgb.mul(T.vec3(0.9, 0.6, 0.45)), T.smoothstep(0.42, 0.7, M.fbm(T.positionWorld.mul(0.9)).mul(0.5).add(0.5))); return m; });
  for (const b of city.buildings) {
    if (b.ruined || b.hx < 4 || b.hz < 4) continue; const h = b.floors * FLOOR + 0.15, L = b.hx * 2, D = b.hz * 2, n = Math.max(2, Math.round(L / 5)), w = L / n, yaw = b.yaw ?? 0, set = (g, m, l, y, t, turn, cast) => still(g, m, at(b.x + cos(yaw) * l + sin(yaw) * t, y, b.z - sin(yaw) * l + cos(yaw) * t, 0, yaw + turn), cast);
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [w, 0], [0.1, 2.5], [0, 2.5]].map((p) => new THREE.Vector2(...p))), { depth: D - 0.2, bevelEnabled: false }), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 0.3, u.getY(k) * 0.3);
    for (let i = 0; i < n; i++) { set(g, M.iron, -b.hx + i * w, h, -b.hz + 0.1, 0); set(new THREE.PlaneGeometry(D - 1, 1.9), glass, -b.hx + i * w - 0.03, h + 1.3, 0, -PI / 2, false); }
  }
  // ciminiere: dentro il quartiere escono dai tetti, fuori fanno da sfondo
  const tube = (r0, r1, h, m, x, y, z) => { const g = new THREE.CylinderGeometry(r0, r1, h, 20), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(2, Math.round(r1 * 2.2)), u.getY(i) * h * 0.35); still(g, m, at(x, y + h / 2, z)); }, puffs = [];
  const stack = (x, z, h, r) => { tube(r * 0.68, r, h, brick, x, 0, z); for (const k of [0.62, 0.8, 0.97]) tube(r * (1 - 0.32 * k) + 0.14, r * (1 - 0.32 * k) + 0.14, 0.5, steel, x, h * k, z); const s = r * 1.2; for (let i = 0; i < 11; i++) puffs.push([x + i * s * 0.4, h + i * s * 1.05 + 1, z - i * i * s * 0.075 - i * s * 0.5, s * (2.4 + i * 1.4)]); };
  const homes = city.buildings.filter((b) => !b.ruined && b.hx >= 4 && b.hz >= 4); for (let i = 0; i < 7; i++) { const b = homes[Math.floor(((i + 0.5) / 7) * homes.length)]; if (b) stack(b.x, b.z, rnd(26, 36), rnd(1.2, 1.7)); }
  for (const [a, b, h, r] of [[1.14, 0.25, 54, 3.4], [1.18, -0.08, 62, 3.6], [0.55, -0.2, 48, 3], [-0.17, 0.6, 52, 3.2]]) stack(size.x * a, size.z * b, h, r);
  { const n = puffs.length, g = mergeGeometries(puffs.map(([x, y, z, k]) => { const p = new THREE.PlaneGeometry(1, 1), c = new Float32Array(16); for (let i = 0; i < 4; i++) c.set([x, y, z, k], i * 4); p.setAttribute('nuvola', new THREE.BufferAttribute(c, 4)); return p; })), c = T.attribute('nuvola', 'vec4'), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); void n;
    // un disegno solo per tutto il fumo: ogni sbuffo si gira da sé verso chi guarda
    m.positionNode = c.xyz.add(T.cameraWorldMatrix.mul(T.vec4(T.positionGeometry.xy.mul(T.vec2(1.25, 1)).mul(c.w), 0, 0)).xyz);
    const d = T.uv().sub(0.5).length(), f = M.fbm(T.positionWorld.mul(0.09).sub(T.vec3(0, T.time.mul(0.05), 0))).mul(0.5).add(0.5); m.colorNode = T.mix(T.color(0x2a1713), T.color(0x9a4a30), f); m.opacityNode = T.smoothstep(0.5, 0.08, d.add(f.sub(0.5).mul(0.3))).mul(0.34); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.layers.set(1); scene.add(o); }
  for (const { x, z, yaw } of city.pipes) { const P = (l, t) => [x + cos(yaw) * l + sin(yaw) * t, z - sin(yaw) * l + cos(yaw) * t]; for (const [l, y, r] of [[-0.85, 6.6, 0.42], [0.1, 6.5, 0.3], [0.8, 6.45, 0.24]]) { const g = new THREE.CylinderGeometry(r, r, 17, 16), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 2, u.getY(k) * 8); const m = at(x, y, z, 0, yaw).multiply(at(l, 0, 0, PI / 2)); still(g, r > 0.4 ? M.iron : steel, m); }
    for (const s of [-1, 1]) { for (const l of [-1.4, 1.4]) { const [a, b] = P(l, s * 6.7); still(new THREE.BoxGeometry(0.22, 6.1, 0.22), steel, at(a, 3.05, b, 0, yaw)); } const [a, b] = P(0, s * 6.7); still(new THREE.BoxGeometry(3.2, 0.22, 0.26), steel, at(a, 6.02, b, 0, yaw)); } }
  // container: la lamiera è piegata davvero, ma con quello che basta
  const crate = (() => { const L = 6.06, H = 2.55, W = 2.4, g = new THREE.BoxGeometry(L, H, W, 66, 1, 26), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i); u.setXY(i, X * 0.4, p.getY(i) * 0.4); if (Math.abs(n.getZ(i)) > 0.5 && Math.abs(X) < L / 2 - 0.1) p.setZ(i, Z - (sin((X / 0.37) * 2 * PI) > 0 ? 0.05 * Math.sign(Z) : 0)); if (Math.abs(n.getX(i)) > 0.5 && Math.abs(Z) < W / 2 - 0.1) p.setX(i, X - (sin((Z / 0.37) * 2 * PI) > 0 ? 0.05 * Math.sign(X) : 0)); } g.computeVertexNormals(); return g; })();
  for (const s of city.stacks) { still(crate, pick(coats), at(s.x, 1.32, s.z, 0, s.yaw)); if (s.high) still(crate, pick(coats), at(s.x, 3.89, s.z, 0, s.yaw + (q() - 0.5) * 0.06)); }
}
