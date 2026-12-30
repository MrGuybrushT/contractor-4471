// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CURB, FLOOR, NX, NZ, PITCH_X, PITCH_Z } from '../sim/city';
import { rng } from '../sim/math';
import { along } from '../sim/plan';
import { marble as vein } from './planView';
import { fit, signTexture } from './signs';

/** Quello che dà a ogni quartiere la sua faccia. Gli ingombri veri (cantieri, container, tubi) li decide `sim/city.ts`: qui si disegnano e basta. */
export function dress(kit) { ({ 1: rubble, 2: patched, 3: factory, 4: funeral, 5: advert })[kit.world.city.look]?.(kit); }
const { PI, sin, cos } = Math;
const tools = (kit, seed) => { const q = rng(seed); return { q, rnd: (a, b) => a + q() * (b - a), pick: (l) => l[Math.floor(q() * l.length)], clear: (x, z, d) => ![...kit.world.city.wrecks, ...kit.world.city.barriers].some((o) => Math.hypot(o.x - x, o.z - z) < d) }; };

/** Primo quartiere: buche nell'asfalto e sassi. I sassi grossi stanno solo ai lati, quelli in mezzo si schiacciano. */
function rubble(kit) {
  const { M, still, at, slabG, V } = kit, { q, rnd, clear } = tools(kit, 77), hole = M.flat(0x1a130b, 1), rim = new THREE.TorusGeometry(1, 0.2, 7, 26), disc = new THREE.CircleGeometry(1.02, 22); rim.rotateX(PI / 2); rim.scale(1, 0.3, 1); disc.rotateX(-PI / 2);
  const wave = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.16 * sin(a * 3 + 1) + 0.09 * sin(a * 7); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); }; wave(rim); wave(disc);
  const { plan, start } = kit.world.city;
  if (plan) {
    const l = []; for (const o of along(plan, 13, 9)) { if (q() < 0.3) continue; const t = rnd(-3.4, 3.4), x = o.x + sin(o.yaw) * t, z = o.z + cos(o.yaw) * t, s = rnd(0.6, 1.7); if (!clear(x, z, 3.6) || Math.hypot(x - start.x, z - start.z) < 14 || l.some(([a, b, c]) => Math.hypot(a - x, b - z) < (c + s) * 1.4)) continue; l.push([x, z, s]); const m = at(x, 0.008, z, 0, rnd(0, 6), 0, V(s, 1, s * rnd(0.7, 1))); still(rim, M.rubble, m, false); still(disc, hole, m.clone().multiply(at(0, 0.008, 0)), false); }
    const road = along(plan, 2, 6); for (let i = 0; i < 1300; i++) { const o = road[Math.floor(q() * road.length)], side = q() < 0.55, t = side ? (q() < 0.5 ? -1 : 1) * rnd(4.6, 5.5) : rnd(-4.6, 4.6), s = side ? 0.12 + q() ** 3 * 0.42 : 0.07 + q() ** 3 * 0.12; still(slabG(s * rnd(1, 1.8), s * 0.6, s, 0.7), M.concrete, at(o.x + sin(o.yaw) * t, s * 0.16, o.z + cos(o.yaw) * t, rnd(-0.4, 0.4), rnd(0, 6), rnd(-0.4, 0.4)), s > 0.25, s < 0.2); }
    return;
  }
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
  if (city.plan) along(city.plan, 7.5, 9).forEach((o, k) => { const t = rnd(-3.8, 3.8), l = rnd(-3, 3); still(slabG(rnd(1.2, 5.5), 0.02, rnd(0.8, 2.4), 0.5), patch[k % 3], at(o.x + cos(o.yaw) * l + sin(o.yaw) * t, 0.002 + (k % 9) * 0.0025, o.z - sin(o.yaw) * l + cos(o.yaw) * t, 0, o.yaw + rnd(-0.04, 0.04)), false); });
  else for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) for (let k = 0; k < 9; k++) still(slabG(rnd(1.2, 5.5), 0.02, rnd(0.8, 2.4), 0.5), patch[k % 3], at(i * PITCH_X + 9 + rnd(0, 44), 0.002 + k * 0.0025, j * PITCH_Z + rnd(-3.8, 3.8), 0, rnd(-0.04, 0.04)), false);
  const mesh = M.flat(0xc8551c, 0.8, 0, { side: THREE.DoubleSide }), white = M.flat(0xb9b6aa, 0.7), red = M.flat(0xa32a1c, 0.7), amber = M.flat(0xffb040, 0.4, 0, { emissive: 0xff8a10, emissiveIntensity: 2.5 }), pit = M.flat(0x14100c, 1); mesh.maskNode = T.step(0.35, T.fract(T.uv().x.mul(46))).add(T.step(0.45, T.fract(T.uv().y.mul(9)))).greaterThan(0.5);
  for (const { x: X, z: Z, yaw } of city.works) { const w = 5.4, d = 2.6, base = at(X, 0, Z, 0, yaw), x = 0, z = 0, put = (g, m, mx, ...o) => still(g, m, base.clone().multiply(mx), ...o); put(slabG(w - 0.5, 0.03, d - 0.4, 0.5), pit, at(x, 0.03, z), false); put(new THREE.SphereGeometry(1, 20, 8, 0, 6.29, 0, 1.4), M.rubble, at(x + 0.9, 0, z, 0, 0, 0, V(1.5, 0.75, 0.95)));
    for (const [px, pz, l, a] of [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, PI / 2], [w / 2, 0, d, PI / 2]]) put(new THREE.PlaneGeometry(l, 0.95), mesh, at(x + px, 0.62, z + pz, 0, a), false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { put(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 6), rust, at(x + (sx * w) / 2, 0.62, z + (sz * d) / 2)); put(new THREE.SphereGeometry(0.09, 10, 8), amber, at(x + (sx * w) / 2, 1.3, z + (sz * d) / 2)); }
    for (const e of [-1, 1]) for (const y of [0.55, 0.95]) for (let k = 0; k < 8; k++) put(new THREE.BoxGeometry(0.05, 0.2, d / 8 - 0.004), k % 2 ? red : white, at(x + e * (w / 2 + 0.05), y, z - d / 2 + ((k + 0.5) * d) / 8)); }
  // gru ferme sullo sfondo
  const yellow = M.flat(0x8a7a3a, 0.7, 0.3); for (const [x, z, h, a] of city.plan ? [[city.size.x * 0.9, -34, 48, 2.5], [city.size.x + 58, city.size.z * 0.3, 58, 0.5], [-52, city.size.z * 0.45, 44, 4], [city.size.x * 0.3, city.size.z + 52, 50, 2]] : [[215, -26, 48, 2.5], [300, 34, 58, 0.5], [-34, 120, 44, 4], [130, 236, 50, 2]]) { still(new THREE.BoxGeometry(1.2, h, 1.2), yellow, at(x, h / 2, z)); still(new THREE.BoxGeometry(44, 0.9, 0.9), yellow, at(x + cos(a) * 12, h, z - sin(a) * 12, 0, a)); still(new THREE.BoxGeometry(3.4, 2.4, 2.4), M.concrete, at(x - cos(a) * 9, h - 0.6, z + sin(a) * 9, 0, a)); still(new THREE.BoxGeometry(0.7, 7, 0.7), yellow, at(x, h + 3.5, z)); }
  if (city.plan) grove(kit, city.size.x * 0.66, city.size.z + 48);
}

/** Due torri col bosco sui balconi. Nessuno ha più annaffiato. */
function grove(kit, x0, z0) {
  const { M, still, at, slabG, V } = kit, { q, rnd } = tools(kit, 81), wall = M.flat(0x3b3d3e, 0.8), rail = M.flat(0x8f9290, 0.75), glass = M.flat(0x14181a, 0.25, 0.3), twig = M.flat(0x33261a, 0.95), leaf = M.flat(0x5a4a2a, 0.95);
  for (const [dx, dz, w, d, n] of [[0, 0, 15, 15, 21], [30, 12, 14, 14, 15]]) {
    const x = x0 + dx, z = z0 + dz; still(new THREE.BoxGeometry(w, n * 3.2, d), wall, at(x, n * 1.6, z));
    for (let k = 1; k <= n; k++) for (let f = 0; f < 4; f++) {
      const a = (f * PI) / 2, W = f % 2 ? d : w, D = f % 2 ? w : d, y = k * 3.2 - 1.6, P = (l, h, t) => at(x + cos(a) * l + sin(a) * t, y + h, z - sin(a) * l + cos(a) * t, 0, a), L = W * rnd(0.35, 0.62), l0 = rnd(-1, 1) * (W - L) * 0.5;
      still(new THREE.PlaneGeometry(W - 1.2, 1.9), glass, P(0, 1.3, D / 2 + 0.03), false); if (q() < 0.06) continue;
      still(new THREE.BoxGeometry(L, 1.1, 2.6), rail, P(l0, 0, D / 2 + 1.3));
      for (let i = 0; i < 3; i++) { if (q() < 0.3) continue; const h = rnd(1.8, 4), l = l0 + ((i - 1) * L) / 3 + rnd(-0.4, 0.4), t = D / 2 + rnd(1.2, 2.1); still(new THREE.CylinderGeometry(0.05, 0.11, h, 4), twig, P(l, 0.5 + h / 2, t)); for (let b = 0; b < 4; b++) still(new THREE.CylinderGeometry(0.02, 0.05, h * 0.55, 3), twig, P(l, 0.5 + h * rnd(0.5, 0.95), t).multiply(at(0, 0, 0, rnd(-0.9, 0.9), rnd(0, 6), rnd(-0.9, 0.9)))); if (q() < 0.8) for (let b = 0; b < 2; b++) still(new THREE.IcosahedronGeometry(rnd(0.6, 1.3), 0), leaf, P(l + rnd(-0.6, 0.6), 0.5 + h * rnd(0.5, 0.95), t)); }
    }
  }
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

/** Punti di una superficie spinti un po' fuori: quello che cresce non è mai tornito. */
const lumpy = (g, k, f) => { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + k * (sin(v.x * f + v.y * 1.7) * sin(v.y * f * 0.8 + v.z * 2.1) + 0.6 * sin(v.z * f * 1.9 + v.y * f * 1.3) * sin(v.x * f * 2.3)); p.setXYZ(i, v.x * n, v.y, v.z * n); } g.computeVertexNormals(); return g; };

/** Quarto quartiere: marmo, cipressi, lumini e colonnati. Il lutto qui è un settore in crescita. */
function funeral(kit) {
  const { world: { city, job }, M, still, at, slabG, local, V } = kit, { rnd } = tools(kit, 80), base = CURB;
  const marble = vein(M), black = vein(M, true), gold = M.flat(0xc79a4a, 0.3, 0.9), bark = M.flat(0x2b2226, 0.95), flame = M.flat(0xff5a30, 0.4, 0, { emissive: 0xff3a14, emissiveIntensity: 5 }), wax = M.flat(0x9a1a1c, 0.3, 0, { emissive: 0xa01408, emissiveIntensity: 1.3 });
  const green = M.flat(0xffffff, 1); { const wp = T.positionWorld, n = M.prl(wp.mul(T.vec3(5, 2.2, 5))).mul(0.5).add(0.5); green.colorNode = T.mix(T.vec3(0.012, 0.022, 0.018), T.vec3(0.07, 0.1, 0.06), n); }
  const girth = (t) => 0.95 * Math.pow(t, 0.42) * Math.pow(1 - t, 0.62) * 1.5, cypress = [0, 1, 2].map((k) => { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(Math.max(0.01, girth(t) * (1 + 0.09 * sin(i * 2.1 + k))), t * 9.5)); } return lumpy(new THREE.LatheGeometry(pts, 12), 0.11, 4.2 + k); });
  // ciuffi: senza, un cipresso sembra un birillo
  const tuft = new THREE.ConeGeometry(0.16, 0.85, 4, 1, true), trunk = new THREE.CylinderGeometry(0.13, 0.18, 1.2, 7);
  city.trees.forEach(({ x, z, s }, k) => { still(cypress[k % 3], green, at(x, 0.5, z, 0, rnd(0, 6), 0, s)); still(trunk, bark, at(x, 0.6, z)); for (let i = 0; i < 48; i++) { const t = rnd(0.04, 0.93), a = rnd(0, 2 * PI), r = girth(t) * s; still(tuft, green, at(x + cos(a) * r, 0.5 + t * 9.5 * s, z + sin(a) * r, rnd(-0.25, 0.25), a, rnd(-0.35, 0.1), s), false, true); } });
  const candle = (x, y, z) => { still(new THREE.CylinderGeometry(0.055, 0.05, 0.16, 8), wax, at(x, y + 0.08, z), false, true); still(new THREE.SphereGeometry(0.028, 6, 4), flame, at(x, y + 0.19, z, 0, 0, 0, V(1, 1.6, 1)), false, true); };
  const urn = new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.24, 0.07], [0.08, 0.16], [0.1, 0.26], [0.34, 0.52], [0.37, 0.72], [0.28, 0.82], [0.34, 0.9], [0.3, 0.9], [0, 0.84]].map((p) => new THREE.Vector2(...p)), 18);
  city.urns.forEach(({ x, z, yaw }, k) => { still(slabG(0.7, 0.8, 0.7), marble, at(x, base + 0.4, z, 0, yaw)); still(urn, k % 3 ? gold : black, at(x, base + 0.8, z)); still(new THREE.SphereGeometry(0.14, 10, 8), flame, at(x, base + 1.78, z, 0, 0, 0, V(1, 1.7, 1)), false); for (const d of [1.1, 1.6, -1.3]) candle(x + cos(yaw) * d, base, z - sin(yaw) * d); });
  for (const [x, z, yaw, hl] of city.plan?.graves ?? []) for (let l = -hl + 0.65; l < hl; l += 1.3) for (const s of [-1, 1]) if (rnd(0, 1) < 0.4) { const t = s * 0.78, e = l + rnd(-0.25, 0.25); candle(x + cos(yaw) * e + sin(yaw) * t, base + 0.21, z - sin(yaw) * e + cos(yaw) * t); }
  // facciate: colonnato con timpano, dove `sim/city.ts` ha lasciato il posto; sulle altre drappi neri coi galloni
  const rose = M.flat(0x8a1a3a, 0.6), drape = M.flat(0x2a1440, 0.85, 0, { side: THREE.DoubleSide }), trim = M.flat(0xb98a3c, 0.45, 0.6, { side: THREE.DoubleSide });
  const signs = ['POMPE FUNEBRI RAPIDE', 'MARMI, LAPIDI E SCUSE', 'ULTIMO DOMICILIO, AFFITTASI', 'FIORI FRESCHI DI IERI'].map((s) => new THREE.MeshStandardNodeMaterial({ map: signTexture(7, 0.5, (x, W, h) => { x.fillStyle = '#17131c'; x.fillRect(0, 0, W, h); x.textAlign = 'center'; x.fillStyle = '#d9b25e'; fit(x, s, 'Oswald', W, h * 0.66, h * 0.76); }, 160), roughness: 0.6 }));
  const doors = [city.garage, city.home, city.wash, { x: job.bank.bay.x, z: job.bank.bay.z + 4 }]; let n = 0;
  city.faces.forEach((f, i) => {
    if (f.plain || f.bays < 3 || f.floors < 2) return; const o = f.bays * 1.5, mid = local(f, o, 0, 0), on = (g, m, l, y, t, cast = true, small = false) => { const p = local(f, l, y, t); still(g, m, at(p.x, p.y, p.z, 0, f.dir), cast, small); };
    if (city.porches.includes(i)) {
      const w = Math.min(9, f.bays * 3 - 1), H = 5.6; for (let c = 0; c < 4; c++) { const l = o - w / 2 + 0.5 + (c * (w - 1)) / 3; on(new THREE.CylinderGeometry(0.25, 0.31, H - 0.6, 16), marble, l, H / 2 + 0.1, 0.85); on(slabG(0.8, 0.3, 0.8), marble, l, 0.3, 0.85); on(slabG(0.76, 0.26, 0.76), marble, l, H - 0.12, 0.85); } on(slabG(w + 0.5, 0.75, 1.2), marble, o, H + 0.38, 0.72);
      on(new THREE.ExtrudeGeometry(new THREE.Shape([[-w / 2 - 0.4, 0], [w / 2 + 0.4, 0], [0, 1.9]].map((p) => new THREE.Vector2(...p))), { depth: 1.2, bevelEnabled: false }), marble, o, H + 0.755, 0.12); on(new THREE.PlaneGeometry(w * 0.85, 0.5), signs[n++ % 4], o, H + 0.38, 1.35, false);
    } else if (!doors.some((d) => Math.hypot(d.x - mid.x, d.z - mid.z) < 14) && !city.bites.some((t) => Math.hypot(t.x - mid.x, t.z - mid.z) < 9)) for (let b = i % 2; b < f.bays; b += 3) {
      const h = Math.min(f.floors * 3 - 1.6, 7), l = b * 3 + 0.15, top = f.floors * 3, g = new THREE.PlaneGeometry(1.5, h, 14, 4), p = g.attributes.position; if (l < 0.8) continue; for (let k = 0; k < p.count; k++) p.setZ(k, 0.09 * sin(p.getX(k) * 9)); g.computeVertexNormals(); on(g, drape, l, top - h / 2 - 0.3, 0.55); for (const y of [0.35, 0.6]) on(new THREE.PlaneGeometry(1.52, 0.09), trim, l, top - h - 0.3 + y, 0.66, false, true);
      const y = top - h * 0.45; on(new THREE.TorusGeometry(0.42, 0.13, 6, 14), green, l, y, 0.72, false, true); for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; on(new THREE.IcosahedronGeometry(0.11, 0), k % 3 ? rose : gold, l + cos(a) * 0.42, y + sin(a) * 0.42, 0.84, false, true); } }
  });
  // festoni di lumini da un lato all'altro della via
  const wire = M.flat(0x100d14, 0.8); if (city.plan) for (const o of along(city.plan, 26, 12)) for (let k = 0; k < 22; k++) { const t = (k + 0.5) / 22, d = -8 + t * 16, y = 7.4 - 5.6 * t * (1 - t), x = o.x + sin(o.yaw) * d, z = o.z + cos(o.yaw) * d; still(new THREE.OctahedronGeometry(0.06, 0), k % 2 ? wax : flame, at(x, y, z), false); still(new THREE.BoxGeometry(0.02, 0.02, 0.78), wire, at(x, y + 0.08, z, 0, o.yaw).multiply(at(0, 0, 0, Math.atan(((1 - 2 * t) * 5.6) / 16))), false, true); }
}

/** Quinto quartiere: tutto nuovo, tutto finto. Sotto il prato c'è il quartiere di sempre. */
function advert(kit) {
  const { world: { city, job }, M, still, at, slabG, local, V } = kit, { rnd, pick } = tools(kit, 81), wp = T.positionWorld;
  const panel = (w, h, draw, k = 160, o = {}) => new THREE.MeshStandardNodeMaterial({ map: signTexture(w, h, draw, k), roughness: 0.6, ...o });
  const turf = M.flat(0xffffff, 0.55), leaf = M.flat(0xffffff, 0.4); { const n = M.prl(wp.mul(14)).mul(0.5).add(0.5), g = M.prl(wp.mul(7)).mul(0.5).add(0.5); turf.colorNode = T.mix(T.vec3(0.05, 0.36, 0.045), T.vec3(0.1, 0.52, 0.07), T.step(0.5, T.fract(wp.x.div(2.4)))).mul(n.mul(0.5).add(0.72)); leaf.colorNode = T.mix(T.vec3(0.03, 0.22, 0.05), T.vec3(0.12, 0.5, 0.1), g); }
  const white = M.flat(0xf4f2ea, 0.35), petals = [0xff4f7a, 0xffd23a, 0xff7a2a, 0xffffff, 0xb05af0].map((c) => M.flat(c, 0.35)), eye = M.flat(0xffc21a, 0.5), stem = M.flat(0x2f9a3a, 0.4), trunk = M.flat(0x8a5a34, 0.45), steel = M.flat(0x8d959b, 0.35, 0.8), tape = M.flat(0xc9c2a8, 0.6), back = M.flat(0x2a2c2a, 0.9);
  const picket = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.055, 0], [0.055, 0], [0.055, 0.42], [0, 0.52], [-0.055, 0.42]].map((p) => new THREE.Vector2(...p))), { depth: 0.03, bevelEnabled: false }), ball = lumpy(new THREE.IcosahedronGeometry(0.72, 3), 0.02, 9), stalk = new THREE.CylinderGeometry(0.014, 0.014, 0.4, 4, 1, true), petal = new THREE.OctahedronGeometry(0.11, 0), pot = new THREE.CylinderGeometry(0.4, 0.32, 0.42, 14), pole = new THREE.CylinderGeometry(0.09, 0.11, 2.2, 8);
  // aiuole: prato, steccato, albero tondo. `z` negativa guarda la strada
  city.beds.forEach(({ x, z, yaw, hl }, k) => {
    const base = at(x, CURB, z, 0, yaw), put = (g, m, mx, ...o) => still(g, m, base.clone().multiply(mx), ...o); put(slabG(hl * 2, 0.08, 1.7), turf, at(0, 0.04, 0), false);
    for (let l = -hl + 0.1; l < hl; l += 0.22) for (const s of [-1, 1]) put(picket, white, at(l, 0.04, s * 0.84), s < 0, true); for (const s of [-1, 1]) for (const y of [0.18, 0.4]) put(slabG(hl * 2, 0.06, 0.03), white, at(0, y, s * 0.81), false); for (const s of [-1, 1]) put(slabG(0.05, 0.3, 1.66), white, at(s * hl, 0.28, 0), false);
    put(pot, white, at(0, 0.28, 0)); put(pole, trunk, at(0, 1.1, 0)); put(ball, leaf, at(0, 2.45, 0, 0, k, 0, k % 2 ? 1.15 : 1)); if (k % 2) put(ball, leaf, at(0, 3.65, 0, 0, 1, 0, 0.68));
    for (let i = 0; i < 12; i++) { const fx = (i % 2 ? 1 : -1) * rnd(0.6, hl - 0.2), fz = rnd(-0.6, 0.6), h = rnd(0.32, 0.5), m = pick(petals); put(stalk, stem, at(fx, h / 2, fz, 0, 0, 0, V(1, h / 0.4, 1)), false, true); for (let p = 0; p < 5; p++) { const a = (p / 5) * 2 * PI; put(petal, m, at(fx + cos(a) * 0.1, h, fz + sin(a) * 0.1, 0, 0, 0, V(0.8, 0.3, 0.8)), false, true); } put(petal, eye, at(fx, h + 0.02, fz, 0, 0, 0, 0.6), false, true); }
  });
  // tende a righe e fioriere
  const awn = M.flat(0xffffff, 0.6, 0, { side: THREE.DoubleSide }); awn.colorNode = T.mix(T.vec3(0.93, 0.92, 0.88), T.vec3(0.85, 0.16, 0.14), T.step(0.5, T.fract(T.uv().x.mul(5)))); const cloth = new THREE.PlaneGeometry(2.7, 1.25), bloom = new THREE.IcosahedronGeometry(0.12, 0);
  const doors = [city.garage, city.home, city.wash, { x: job.bank.bay.x, z: job.bank.bay.z + 4 }];
  city.faces.forEach((f, k) => { if (f.plain || f.bays < 3 || f.holes) return; const mid = local(f, f.bays * 1.5, 0, 0); if (doors.some((d) => Math.hypot(d.x - mid.x, d.z - mid.z) < 13)) return;
    for (let b = 0; b < f.bays; b++) { if ((b + k) % 2 && b !== f.garage && b !== f.garage + 1) { const p = local(f, b * 3 + 1.5, 2.95, 0.62); still(cloth, awn, at(p.x, p.y, p.z, 0, f.dir).multiply(at(0, 0, 0, -0.95))); }
      for (let y = 1; y < f.floors; y++) if ((b * 3 + y + k) % 3 === 0) { const p = local(f, b * 3 + 1.5, y * 3 + 0.75, 0.3); still(slabG(1.5, 0.26, 0.3), white, at(p.x, p.y, p.z, 0, f.dir)); for (let i = 0; i < 8; i++) { const g = local(f, b * 3 + 0.9 + i * 0.17, y * 3 + 0.98, 0.3 + rnd(-0.07, 0.07)); still(bloom, i % 3 ? petals[(k + b) % 5] : leaf, at(g.x, g.y, g.z), false, true); } } } });
  // il sole da pubblicità: compensato giallo su un traliccio, coi fari puntati, e nuvole appese col nastro
  const sun = panel(9, 9, (x, W) => { const r = W / 2; x.translate(r, r); for (let i = 0; i < 24; i++) { x.rotate(PI / 12); x.fillStyle = i % 2 ? '#ffb400' : '#ffd84a'; x.beginPath(); x.moveTo(-r * 0.13, -r * 0.6); x.lineTo(0, -r * 0.99); x.lineTo(r * 0.13, -r * 0.6); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, r * 0.68); g.addColorStop(0, '#fff3a8'); g.addColorStop(1, '#ffc21a'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r * 0.68, 0, 7); x.fill(); x.strokeStyle = '#8a4a10'; x.fillStyle = '#8a4a10'; x.lineWidth = r * 0.045; x.lineCap = 'round'; for (const e of [-1, 1]) { x.beginPath(); x.arc(e * r * 0.23, -r * 0.13, r * 0.055, 0, 7); x.fill(); } x.beginPath(); x.arc(0, r * 0.02, r * 0.34, 0.35, PI - 0.35); x.stroke(); }, 110, { transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.35 }); sun.emissiveMap = sun.map; const cloud = panel(5, 2.4, (x, W, H) => { x.fillStyle = '#ffffff'; for (const [a, b, r] of [[0.22, 0.66, 0.26], [0.42, 0.44, 0.38], [0.64, 0.5, 0.32], [0.8, 0.7, 0.22], [0.5, 0.74, 0.24]]) { x.beginPath(); x.arc(a * W, b * H, r * H, 0, 7); x.fill(); } x.fillRect(W * 0.2, H * 0.7, W * 0.62, H * 0.2); }, 90, { alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.25 }); cloud.emissiveMap = cloud.map;
  for (const o of city.suns) {
    const base = at(o.x, 0, o.z, 0, o.yaw), put = (g, m, mx, ...e) => still(g, m, base.clone().multiply(mx), ...e), Y = 14.5; put(new THREE.PlaneGeometry(9, 9), sun, at(0, Y, 0, 0, PI / 2));
    for (const s of [-1, 1]) { for (const e of [-0.35, 0.35]) put(slabG(0.12, 19, 0.12), steel, at(e, 9.5, s * 7.2)); for (let y = 1; y < 19; y += 1.2) put(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 5), steel, at(0, y, s * 7.2, 0, 0, y % 2.4 > 1.2 ? 0.55 : -0.55)); put(new THREE.CylinderGeometry(0.02, 0.02, 4.2, 5), steel, at(-0.2, Y + 3.6, s * 4.6, s * 1.15)); for (const e of [1.2, 2.6]) put(new THREE.CylinderGeometry(0.3, 0.2, 0.45, 12), steel, at(0.7, 10.4, s * e, 0, 0, -0.7)); }
    for (const y of [18.9, 10.2]) put(slabG(0.18, 0.18, 14.6), steel, at(-0.2, y, 0));
    for (const [x, y, z, k] of [[22, 14.5, -4.5, 1], [13, 16.5, 4, 1.25], [-14, 13.5, -4.5, 0.9], [-24, 16, 4.5, 1.15]]) { put(new THREE.PlaneGeometry(5 * k, 2.4 * k), cloud, at(x, y, z, 0, PI / 2 + 0.15)); for (const e of [-1, 1]) put(new THREE.CylinderGeometry(0.012, 0.012, 14, 4), tape, at(x, y + 7.8, z + e * 1.3 * k), false); }
  }
  const ads = panel(6, 2.45, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5fb8f0'); g.addColorStop(1, '#d8f0ff'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#4db848'; x.beginPath(); x.ellipse(W / 2, H * 1.15, W * 0.75, H * 0.42, 0, 0, 7); x.fill(); x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.strokeStyle = '#1b5a8a'; x.lineWidth = H * 0.05; x.font = `${H * 0.27}px "Saira Stencil One"`; x.strokeText('QUI SI VIVE', W / 2, H * 0.34); x.fillText('QUI SI VIVE', W / 2, H * 0.34); x.fillStyle = '#b01e3a'; fit(x, 'salvo morosità', '"Caveat Brush"', W * 0.8, H * 0.26, H * 0.64); x.fillStyle = '#ffffff'; fit(x, 'MEZZAVITA RESIDENCE', 'Oswald', W * 0.7, H * 0.15, H * 0.94); }, 140); 
  for (const o of city.boards) { const base = at(o.x, 0, o.z, 0, o.yaw), put = (g, m, mx) => still(g, m, base.clone().multiply(mx)); put(new THREE.PlaneGeometry(6, 2.45), ads, at(0, 4.4, 0.12)); put(slabG(6.1, 2.55, 0.06), white, at(0, 4.4, 0.05)); for (const e of [-2.3, 2.3]) put(slabG(0.14, 5.6, 0.14), steel, at(e, 2.8, -0.1)); }
  // il rotolo non finito, accanto alla prima via: sotto il prato c'è il quartiere di sempre
  const lay = along(city.plan, 60, 14)[1]; if (lay) { const base = at(lay.x, 0, lay.z, 0, lay.yaw), put = (g, m, mx, ...o) => still(g, m, base.clone().multiply(mx), ...o); put(slabG(4.6, 0.03, 2), turf, at(2.3, 0.02, 4.4), false); const roll = new THREE.CylinderGeometry(0.3, 0.3, 2, 24); roll.rotateX(PI / 2); put(roll, turf, at(0, 0.3, 4.4)); for (const e of [-1, 1]) put(new THREE.TorusGeometry(0.14, 0.12, 6, 20), back, at(0, 0.3, 4.4 + e * 0.9)); }
}
