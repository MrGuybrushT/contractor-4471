// @ts-nocheck: i nodi TSL di three.js cambiano tipo a ogni passaggio e le definizioni non li seguono.
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import type { Look } from './look';
import type { Bite, Building } from '../sim/city';

export interface TexSet { d: THREE.Texture; n: THREE.Texture; r: THREE.Texture }
export type Mats = ReturnType<typeof createMaterials>;

/** Rumore precalcolato: una lettura di texture al posto di decine di operazioni per pixel. */
function noiseTexture() {
  const N = 96, C = 12, perm = new Uint8Array(512);
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p0 = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p0[i], p0[j]] = [p0[j], p0[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p0[i & 255];
  const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
  const per = (x, y, z, P) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = fade(a), v = fade(b), w = fade(c);
    const g = (i, j, k) => grad(perm[perm[perm[(X + i) % P] + ((Y + j) % P)] + ((Z + k) % P)], a - i, b - j, c - k);
    return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w);
  };
  const d = new Uint8Array(N * N * N * 2), k = C / N, byte = (v) => Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
  let i = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = per(x * k, y * k, z * k, C);
    d[i++] = byte(a + 0.5 * per(x * k * 2, y * k * 2, z * k * 2, C * 2) + 0.25 * per(x * k * 4, y * k * 4, z * k * 4, C * 4)); d[i++] = byte(a);
  }
  const t = new THREE.Data3DTexture(d, N, N, N);
  Object.assign(t, { format: THREE.RGFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true });
  return { t, C };
}

/** Distanza dal crollo più vicino, 1 sul bordo. Una griglia per tutto il quartiere. */
function biteTexture(bites: Bite[], area: { x: number; z: number; w: number; d: number }) {
  const N = [Math.ceil(area.w / 1.1), 18, Math.ceil(area.d / 1.1)], H = 20, d = new Uint16Array(N[0] * N[1] * N[2]).fill(THREE.DataUtils.toHalfFloat(6));
  const at = (i, n, o, l) => o + ((i + 0.5) / n) * l, idx = (v, n, o, l) => Math.max(0, Math.min(n - 1, Math.round(((v - o) / l) * n - 0.5))), best = new Float32Array(d.length).fill(6);
  for (const b of bites) for (let z = idx(b.z - b.rz * 3, N[2], area.z, area.d); z <= idx(b.z + b.rz * 3, N[2], area.z, area.d); z++) for (let y = 0; y < N[1]; y++) for (let x = idx(b.x - b.rx * 3, N[0], area.x, area.w); x <= idx(b.x + b.rx * 3, N[0], area.x, area.w); x++) {
    const f = Math.hypot((at(x, N[0], area.x, area.w) - b.x) / b.rx, (at(y, N[1], -2, H) - b.y) / b.ry, (at(z, N[2], area.z, area.d) - b.z) / b.rz), i = x + N[0] * (y + N[1] * z);
    if (f < best[i]) { best[i] = f; d[i] = THREE.DataUtils.toHalfFloat(f); }
  }
  const t = new THREE.Data3DTexture(d, ...N);
  Object.assign(t, { format: THREE.RedFormat, type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 2, needsUpdate: true });
  return T.texture3D(t, T.positionWorld.sub(T.vec3(area.x, -2, area.z)).div(T.vec3(area.w, H, area.d))).r;
}

/** Un colore per palazzo, letto dalla posizione: un pixel al metro, senza sfumature tra un vicino e l'altro. */
function pastels(houses: Building[], area: { x: number; z: number; w: number; d: number }): THREE.DataTexture {
  const W = Math.ceil(area.w), H = Math.ceil(area.d), d = new Uint8Array(W * H * 4).fill(235), own = new Float32Array(W * H).fill(2.2), pal = [[244, 196, 184], [250, 226, 158], [178, 218, 200], [176, 206, 234], [240, 232, 216], [222, 190, 224], [250, 206, 150]];
  houses.forEach((b, n) => { const r = Math.hypot(b.hx, b.hz) + 3, a = b.yaw ?? 0, c = pal[(n * 3) % 7]!; for (let j = Math.max(0, Math.floor(b.z - r - area.z)); j < Math.min(H, b.z + r - area.z); j++) for (let i = Math.max(0, Math.floor(b.x - r - area.x)); i < Math.min(W, b.x + r - area.x); i++) { const x = i + 0.5 + area.x - b.x, z = j + 0.5 + area.z - b.z, l = Math.max(Math.abs(Math.cos(a) * x - Math.sin(a) * z) - b.hx, Math.abs(Math.sin(a) * x + Math.cos(a) * z) - b.hz, 0), k = j * W + i; if (l < own[k]!) { own[k] = l; d.set([...c, 255], k * 4); } } });
  const t = new THREE.DataTexture(d, W, H); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export function createMaterials(tex: Record<string, TexSet>, bites: Bite[], area: { x: number; z: number; w: number; d: number }, L: Look, houses: Building[] = []) {
  const NZ = noiseTexture(), wp = T.positionWorld, coat = L.clean ? pastels(houses, area) : null;
  const fbm = (p) => T.texture3D(NZ.t, p.div(NZ.C)).r.mul(2).sub(1), prl = (p) => T.texture3D(NZ.t, p.div(NZ.C)).g.mul(2).sub(1);
  const ragged = fbm(wp.mul(T.vec3(0.42, 0.5, 0.42))).mul(0.34).add(prl(wp.mul(4.2)).mul(0.07));
  const field = biteTexture(bites, area).add(ragged);
  const crumble = (m, k = 1) => { m.maskNode = field.greaterThan(k); m.maskShadowNode = m.maskNode; m.side = THREE.DoubleSide; return m; };
  /** Colature nere dall'alto, polvere in basso, fuliggine attorno ai crolli. */
  const patina = (col) => {
    const st = T.smoothstep(0.45, 0.85, fbm(T.vec3(wp.x.mul(1.7), wp.y.mul(0.16), wp.z.mul(1.7))).mul(0.5).add(0.5)), soot = T.smoothstep(1.75, 1, field).mul(0.62), dust = T.smoothstep(2.6, 0, wp.y.add(ragged.mul(1.4)));
    if (coat) return T.texture(coat, wp.xz.sub(T.vec2(area.x, area.z)).div(T.vec2(area.w, area.d))).rgb.mul(T.smoothstep(0.02, 0.35, T.luminance(col)).mul(0.3).add(0.68));
    if (L.marble) { const v = T.abs(fbm(wp.mul(0.55).add(T.vec3(prl(wp.mul(0.9)).mul(0.9))))), v2 = T.abs(fbm(wp.mul(1.7))), vein = T.smoothstep(0.05, 0, v).mul(0.5).add(T.smoothstep(0.04, 0, v2).mul(0.25)), l = T.smoothstep(0.02, 0.3, T.luminance(col)).mul(0.42).add(0.36); return T.mix(T.vec3(0.95, 0.92, 0.98).mul(l), T.vec3(0.2, 0.18, 0.26), vein.add(soot.mul(0.8)).add(st.mul(0.45)).min(0.85)); }
    return T.mix(T.mix(T.mix(col, T.vec3(T.luminance(col)), L.grey).mul(T.vec3(...L.tint)), T.vec3(0.035, 0.03, 0.024), st.mul(0.55).add(soot).min(0.9)), T.vec3(...L.dust), dust.mul(L.dustK));
  };
  const std = (s: TexSet, o = {}) => new THREE.MeshStandardNodeMaterial({ map: s.d, normalMap: s.n, roughnessMap: s.r, aoMap: s.r, metalness: 0, ...o });
  const flat = (c, r = 0.6, m = 0, o = {}) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: r, metalness: m, ...o });
  const concrete = std(tex.concrete_wall_008), plaster = std(tex.cracked_concrete_wall), iron = std(tex.rusty_metal_sheet, { metalness: 0.25, side: THREE.DoubleSide }), rubble = std(tex.rubble);
  for (const [m, t] of [[concrete, tex.concrete_wall_008], [plaster, tex.cracked_concrete_wall]]) m.colorNode = T.mix(T.texture(t.d, T.uv()).rgb.mul(T.vec3(...L.tint)), T.vec3(...L.dust), T.smoothstep(1.6, 0, wp.y.add(ragged)).mul(0.45));
  rubble.colorNode = T.triplanarTexture(T.texture(tex.rubble.d), null, null, T.float(0.33), T.positionWorld, T.normalWorldGeometry).rgb.mul(T.vec3(...L.tint).mul(0.88));
  // interni dei palazzi crollati, erosi un po' meno della facciata; `shell` è il volume cieco di quelli interi
  const wall = crumble(std(tex.cracked_concrete_wall), 0.88), slab = crumble(std(tex.concrete_wall_008), 0.8), brick = crumble(std(tex.broken_brick_wall), 0.95), shell = std(tex.cracked_concrete_wall);
  for (const [m, t] of [[wall, tex.cracked_concrete_wall], [slab, tex.concrete_wall_008], [brick, tex.broken_brick_wall], [shell, tex.cracked_concrete_wall]]) m.colorNode = patina(T.texture(t.d, T.uv()).rgb);
  { const a = T.fract(T.attribute('vano', 'vec2')); brick.maskNode = field.greaterThan(0.95).and(T.abs(a.x.sub(0.5)).greaterThan(0.27).or(T.abs(a.y.sub(0.55)).greaterThan(0.3))); brick.maskShadowNode = brick.maskNode; }
  // `carve` separa il bordo del crollo dal resto: il resto usa il gemello intero, che non scarta pixel
  const whole = (tx, col) => { const m = std(tx, { side: THREE.DoubleSide }); m.colorNode = col; return m; }; wall.userData.carve = { k: 0.88, full: whole(tex.cracked_concrete_wall, wall.colorNode) }; slab.userData.carve = { k: 0.8, full: whole(tex.concrete_wall_008, slab.colorNode) };
  /** Materiale dei moduli di facciata: `full` per quelli lontani dai crolli, senza scarto di pixel. */
  const facade = (m, full: boolean) => {
    const n = new THREE.MeshStandardNodeMaterial();
    for (const k of ['name', 'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'roughness', 'metalness', 'transparent', 'opacity', 'depthWrite', 'normalScale']) if (m[k] !== undefined && m[k] !== null) n[k] = m[k];
    n.color.copy(m.color);
    if (/glass/.test(m.name)) {
      const along = wp.x.add(wp.z), h = T.hash(T.floor(along.mul(1.35)).mul(37.1).add(T.floor(wp.y.mul(1.1)).mul(113.7)));
      crumble(n); n.maskNode = field.greaterThan(1.05).and(h.add(prl(wp.mul(5)).mul(0.22)).lessThan(L.clean ? 3 : 0.4)); n.maskShadowNode = n.maskNode;
      n.colorNode = T.vec3(0.1, 0.085, 0.06); n.roughnessNode = T.float(0.28).add(prl(wp.mul(3)).mul(0.2)); n.opacityNode = T.float(0.72); n.forceSinglePass = true /* lastre piatte: due passate disegnano gli stessi pixel */; if (L.clean) { n.colorNode = T.vec3(0.2, 0.33, 0.45); n.roughnessNode = T.float(0.06); n.opacityNode = T.float(0.9); }
    } else { if (full) n.side = THREE.DoubleSide; else crumble(n); if (m.map) n.colorNode = patina(T.texture(m.map, T.uv()).rgb.mul(T.vec3(m.color.r, m.color.g, m.color.b))); }
    return n;
  };
  return { fbm, prl, ragged, field, crumble, patina, std, flat, facade, concrete, plaster, iron, rubble, wall, slab, brick, shell, tex };
}
