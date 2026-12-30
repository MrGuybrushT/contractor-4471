// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { BANK, CANAL, CURB, QUAY, ROAD, type City } from '../sim/city';
import { rng } from '../sim/math';

/** Bordo attorno al quartiere coperto dalle texture, caselle al metro per le distanze e pixel al metro per la segnaletica. */
const EDGE = 70, CELLS = 2, INK = 6, REACH = 12;

/** Strade di una pianta vera: niente griglia da calcolare per pixel, quindi una texture con distanza dall'asse e segnaletica. */
export function createPaving(city: City) {
  const { plan, roads } = city, w = city.size.x + 2 * EDGE, h = city.size.z + 2 * EDGE, uv = (P) => P.add(EDGE).div(T.vec2(w, h));
  const nx = Math.ceil(w * CELLS), nz = Math.ceil(h * CELLS), d = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) d[j * nx + i] = Math.min(REACH, roads(((i + 0.5) / nx) * w - EDGE, ((j + 0.5) / nz) * h - EDGE)?.d ?? REACH);

  const W = Math.round(w * INK), H = Math.round(h * INK), sheet = () => { const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true }); g.scale(W / w, H / h); g.translate(EDGE, EDGE); g.lineJoin = 'round'; return g; }, a = sheet(), b = sheet();
  const trace = (g, l) => { g.beginPath(); l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); }, all = (g, k) => { g.lineWidth = k * 2; for (const s of plan.streets) { trace(g, s.points); g.stroke(); } };
  // bordi: la carreggiata intera, meno la stessa un filo più stretta. Agli incroci si aprono da soli
  b.strokeStyle = '#fff'; all(b, ROAD - 0.39); b.globalCompositeOperation = 'destination-out'; all(b, ROAD - 0.51);
  a.strokeStyle = '#fff'; a.lineWidth = 0.16; a.setLineDash([3, 3]); for (const s of plan.streets) { trace(a, s.points); a.stroke(); } a.setLineDash([]);
  const ends = plan.streets.flatMap((s) => [[s.points[0], s.points[1]], [s.points.at(-1), s.points.at(-2)]]), busy = plan.nodes.filter(([x, z]) => ends.filter(([p]) => Math.hypot(p[0] - x, p[1] - z) < 1).length > 2);
  a.globalCompositeOperation = 'destination-out'; for (const [x, z] of busy) { a.beginPath(); a.arc(x, z, ROAD + 5, 0, 7); a.fill(); } a.globalCompositeOperation = 'source-over'; a.fillStyle = '#fff';
  // strisce pedonali: ci tenevano, una volta
  for (const [p, q] of ends) { if (!busy.some(([x, z]) => Math.hypot(p[0] - x, p[1] - z) < 1)) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; if (l < ROAD + 5) continue; for (let k = -4; k <= 4; k++) { a.save(); a.translate(p[0] + ux * (ROAD + 2.4) - uz * k * 1.1, p[1] + uz * (ROAD + 2.4) + ux * k * 1.1); a.rotate(Math.atan2(uz, ux)); a.fillRect(-1.3, -0.27, 2.6, 0.54); a.restore(); } }
  a.setTransform(1, 0, 0, 1, 0, 0); a.drawImage(b.canvas, 0, 0); const src = a.getImageData(0, 0, W, H).data, ink = new Uint8Array(W * H * 2);
  // una texture sola, distanza nel primo canale e segnaletica nel secondo: WebGPU ne ammette 16 per materiale, e la strada le usa tutte
  for (let j = 0, k = 0; j < H; j++) { const v = Math.max(0, Math.min(nz - 1.001, ((j + 0.5) / H) * nz - 0.5)), z0 = v | 0, fz = v - z0; for (let i = 0; i < W; i++, k++) { const u = Math.max(0, Math.min(nx - 1.001, ((i + 0.5) / W) * nx - 0.5)), x0 = u | 0, fx = u - x0, q = z0 * nx + x0; ink[k * 2] = (((d[q] * (1 - fx) + d[q + 1] * fx) * (1 - fz) + (d[q + nx] * (1 - fx) + d[q + nx + 1] * fx) * fz) / REACH) * 255 + 0.5; ink[k * 2 + 1] = src[k * 4 + 3]; } }
  const map = new THREE.DataTexture(ink, W, H, THREE.RGFormat, THREE.UnsignedByteType); Object.assign(map, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, unpackAlignment: 1, needsUpdate: true });

  const flat = (edge, holes = []) => { const s = new THREE.Shape(edge.map(([x, z]) => new THREE.Vector2(x, -z))); for (const h0 of holes) s.holes.push(new THREE.Path(h0.map(([x, z]) => new THREE.Vector2(x, -z)))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; };
  return {
    lat: (P) => T.texture(map, uv(P)).r.mul(REACH), mark: (P) => T.texture(map, uv(P)).g,
    slabs: () => [...plan.blocks.filter((q) => q.kind !== 'canale').map((q) => ({ g: flat(q.edge), edges: [q.edge], yard: q.kind !== 'isola' })), ...plan.outside.map((q) => ({ g: flat(q.edge, q.holes), edges: [q.edge, ...q.holes], yard: false }))],
    canals: () => city.canals.map((l) => ({ edges: [l], quay: channel(l, [0, QUAY]), bed: channel(l, Array.from({ length: 9 }, (_, i) => QUAY + (BANK * i) / 8), true) })),
    /** Il cordolo c'è solo dove il marciapiede confina con la strada. */
    kerb: (x0, z0, x1, z1) => Math.hypot(x1 - x0, z1 - z0) > 0.05 && Math.abs((roads((x0 + x1) / 2, (z0 + z1) / 2)?.d ?? 99) - ROAD) < 0.6,
  };
}

/** Marmo lucido, bianco o nero, con le vene. */
const quarried = new WeakMap();
/** Un solo marmo chiaro e uno scuro per scena: ogni materiale in più è una chiamata di disegno per isolato. */
export function marble(M, dark = false) { const done = quarried.get(M) ?? {}; quarried.set(M, done); if (done[dark]) return done[dark]; const m = done[dark] = M.flat(0xffffff, 0.22, 0), wp = T.positionWorld, v = T.abs(M.fbm(wp.mul(1.1).add(M.prl(wp.mul(1.6)).mul(0.7)))), a = T.smoothstep(0.055, 0, v); m.colorNode = dark ? T.mix(T.vec3(0.035, 0.03, 0.045), T.vec3(0.4, 0.36, 0.45), a.mul(0.6)) : T.mix(T.vec3(0.86, 0.83, 0.88), T.vec3(0.3, 0.27, 0.36), a.mul(0.75)); return m; }
/** Un poligono convesso ristretto di `e` metri. */
function shrink(l, e) {
  const n = l.length, c = l.reduce(([a, b], [x, z]) => [a + x / n, b + z / n], [0, 0]), side = l.map(([x, z], i) => { const [a, b] = l[(i + 1) % n], d = Math.hypot(a - x, b - z); let nx = -(b - z) / d, nz = (a - x) / d; if ((c[0] - x) * nx + (c[1] - z) * nz < 0) { nx = -nx; nz = -nz; } return { x: x + nx * e, z: z + nz * e, u: (a - x) / d, v: (b - z) / d }; });
  return l.map((_, i) => { const p = side[(i + n - 1) % n], q = side[i], k = p.u * q.v - p.v * q.u; if (Math.abs(k) < 1e-3) return [q.x, q.z]; const t = ((q.x - p.x) * q.v - (q.z - p.z) * q.u) / k; return [p.x + p.u * t, p.z + p.v * t]; });
}
/** Superficie del canale fra un anello e l'altro, alle quote di `createGround`. Con `fill` si chiude il fondo. */
function channel(l, steps, fill = false) {
  const p = [], uv = [], high = (e) => { const t = Math.max(0, Math.min(1, (e - QUAY) / BANK)); return CURB - CANAL * t * t * (3 - 2 * t); }, rings = steps.map((e) => shrink(l, e).map(([x, z]) => [x, high(e), z]));
  const tri = (a, b, c) => { const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0; for (const v of up ? [a, b, c] : [a, c, b]) { p.push(...v); uv.push(v[0], -v[2]); } };
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < l.length; i++) { const j = (i + 1) % l.length, [a, b, c, d] = [rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]]; tri(a, b, c); tri(a, c, d); }
  if (fill) { const r = rings.at(-1); for (let i = 1; i < r.length - 1; i++) tri(r[0], r[i], r[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** La strada è un piano solo: dove passa un canale va bucata. */
export function pierced(w, h, cx, cz, canals) {
  const s = new THREE.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => new THREE.Vector2(x, y))); for (const l of canals) s.holes.push(new THREE.Path(shrink(l, 0.7).map(([x, z]) => new THREE.Vector2(x - cx, cz - z)))); return new THREE.ShapeGeometry(s);
}

/** Quello che in un quartiere a scacchiera non c'è: muri di confine, gasometri, binari, vagoni, tombe e laghi. */
export function createYard(city: City, M, still, at, slabG, rust): void {
  const { plan } = city, { sin, cos, PI } = Math, wood = M.flat(0x2a2119, 0.95), steel = M.flat(0x5a4a3c, 0.55, 0.7);
  for (const w of city.walls) still(slabG(w.hl * 2, w.top, 0.4, 0.3), M.concrete, at(w.x, w.top / 2, w.z, 0, w.yaw));
  for (const l of plan.rails) for (let i = 1; i < l.length; i++) {
    const [ax, az] = l[i - 1], [bx, bz] = l[i], d = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2; if (d < 0.5) continue;
    for (const s of [-0.72, 0.72]) still(slabG(d + 0.05, 0.1, 0.08), steel, at(mx + sin(yaw) * s, CURB + 0.06, mz + cos(yaw) * s, 0, yaw), false);
    for (let k = 0.6; k < d; k += 1.3) still(slabG(0.24, 0.08, 2.3), wood, at(ax + ((bx - ax) * k) / d, CURB + 0.01, az + ((bz - az) * k) / d, 0, yaw), false);
  }
  for (const w of city.wagons) {
    const P = (l, t) => [w.x + cos(w.yaw) * l + sin(w.yaw) * t, w.z - sin(w.yaw) * l + cos(w.yaw) * t], put = (a, b, c, m, l, y, t) => { const [x, z] = P(l, t); still(slabG(a, b, c, 0.4), m, at(x, y, z, 0, w.yaw)); };
    put(12.4, 2.5, 2.8, M.iron, 0, 2.35, 0); put(12.5, 0.12, 3, M.iron, 0, 3.66, 0); put(12.2, 0.3, 2.2, rust, 0, 0.95, 0); for (const l of [-6, -3, 3, 6]) for (const t of [-1.43, 1.43]) put(0.12, 2.5, 0.08, rust, l, 2.35, t); for (const t of [-1.44, 1.44]) put(2.2, 2.1, 0.06, rust, 0, 2.2, t);
    for (const l of [-4.6, -3, 3, 4.6]) for (const t of [-0.72, 0.72]) { const [x, z] = P(l, t); still(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 14), rust, at(x, 0.62, z, PI / 2, w.yaw)); }
  }
  // tombe: due file schiena contro schiena, tutte un po' diverse e nessuna dritta
  if (plan.graves.length) {
    const r = rng(4471), rnd = (a, b) => a + r() * (b - a), stones = city.look === 4 ? [marble(M), marble(M), marble(M, true)] : [0x9a968f, 0x85817c, 0xaaa49a].map((c) => M.flat(c, 0.55)), kerb = M.flat(0x6d6963, 0.9);
    const post = slabG(0.16, 1.25, 0.14, 0.5), arm = slabG(0.7, 0.16, 0.14, 0.5);
    for (const [x, z, yaw, hl] of plan.graves) {
      const put = (g, m, l, y, t, tilt = 0) => still(g, m, at(x + cos(yaw) * l + sin(yaw) * t, y, z - sin(yaw) * l + cos(yaw) * t, 0, yaw, tilt));
      put(slabG(hl * 2, 0.12, 1.9, 0.5), kerb, 0, CURB + 0.03, 0);
      for (let l = -hl + 0.65; l < hl; l += 1.3) { if (r() < 0.12) continue; const m = stones[Math.floor(r() * 3)], h = rnd(0.62, 0.95), tilt = r() < 0.2 ? rnd(-0.22, 0.22) : rnd(-0.03, 0.03), k = r();
        if (k < 0.25) { put(post, m, l, CURB + 0.66, 0, tilt); put(arm, m, l, CURB + 0.92, 0, tilt); } else { put(slabG(0.78, h, 0.14, 0.5), m, l, CURB + 0.08 + h / 2, 0, tilt); }
        for (const s of [-0.62, 0.62]) if (r() < 0.8) put(slabG(0.68, 0.14, 0.62, 0.5), m, l, CURB + 0.14, s); }
    }
  }
  // laghi: una sponda di cemento e un velo d'acqua ferma
  if (plan.lakes.length) {
    const water = M.flat(0x1f4a4c, 0.06, 0), edge = city.look === 5 ? M.flat(0xf4f2ea, 0.35) : M.flat(0x8f8a80, 0.85); if (city.look === 5) water.color.set(0x1a8fb8);
    for (const l of plan.lakes) {
      const g = new THREE.ShapeGeometry(new THREE.Shape(l.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-PI / 2); still(g, water, at(0, CURB + 0.3, 0), false);
      l.forEach(([x, z], i) => { const [a, b] = l[(i + 1) % l.length], d = Math.hypot(a - x, b - z); still(slabG(d + 0.4, 0.62, 0.56, 0.5), edge, at((x + a) / 2, 0.31, (z + b) / 2, 0, Math.atan2(-(b - z), a - x))); });
    }
  }
  // gasometri: la campana è scesa del tutto, la gabbia è rimasta su
  for (const [x, z, R] of plan.tanks) {
    const H = 17, n = 14; still(new THREE.CylinderGeometry(R - 0.5, R - 0.5, 5.2, 40, 1), M.iron, at(x, 2.7, z)); still(new THREE.CylinderGeometry(0.4, R - 0.5, 0.9, 40, 1), M.iron, at(x, 5.7, z));
    for (let k = 0; k < n; k++) { const a = (k / n) * 2 * PI, b = ((k + 1) / n) * 2 * PI, q = R - 0.12, px = x + cos(a) * q, pz = z + sin(a) * q; still(new THREE.CylinderGeometry(0.1, 0.16, H, 6), rust, at(px, H / 2, pz));
      const ex = x + cos(b) * q, ez = z + sin(b) * q, len = Math.hypot(ex - px, ez - pz), yaw = Math.atan2(-(ez - pz), ex - px); for (const y of [5.6, 11, 16.7]) still(new THREE.BoxGeometry(len, 0.24, 0.14), rust, at((px + ex) / 2, y, (pz + ez) / 2, 0, yaw)); for (const [y, e] of [[8.3, k % 2 ? 1 : -1], [13.85, k % 2 ? -1 : 1]]) still(new THREE.BoxGeometry(Math.hypot(len, 5.4), 0.07, 0.07), rust, at((px + ex) / 2, y, (pz + ez) / 2, 0, yaw, e * Math.atan2(5.4, len))); }
  }
}
