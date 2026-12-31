// @ts-nocheck: vedi materials.ts
import { listed } from '../sim/ward';
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCK_X, CURB, DEPTH, FLOOR, NX, NZ, PITCH_X, PITCH_Z, ROAD, WALK, WALL, type City, type Face } from '../sim/city';
import { rng } from '../sim/math';
import { along } from '../sim/plan';
import { carve } from './carve';
import { tint } from './fuse';
import { createPaving, createYard, pierced } from './planView';
import type { World } from '../sim/world';
import type { Assets } from './assets';
import type { Mats } from './materials';
import { dress } from './dress';
import { lookOf } from './look';
import { palaceFaces, palaceShell, createPalace } from './palace';
import { createStation, PAVED } from './station';
import { NearInstances, steady } from './near';
import { BILLBOARD, DRUM, HOTEL, SHOPS, signTexture } from './signs';

const { PI, sin, cos, hypot, max } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const NEAR = 44;

/** Celle dell'atlante di facciate precotte, nell'ordine in cui sono state fotografate. */
const CELLS = ['apt:window_centered_large_01', 'apt:window_centered_double_01', 'apt:window_centered_small_01', 'apt:door_centered_large_01', 'apt:door_centered_small_01', 'fac:window_centered_large_01', 'fac:window_centered_large_02', 'fac:window_centered_double_01', 'fac:window_centered_double_02', 'fac:window_tall_large_01', 'fac:door_recessed_large_01'];

/** Il verde di due immagini della stessa misura, in una texture a due canali. */
function pair(p: THREE.Texture, q: THREE.Texture): THREE.DataTexture {
  const { width: w, height: h } = p.image, read = (t) => { const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); g.translate(0, h); g.scale(1, -1); g.drawImage(t.image, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }, a = read(p), b = read(q), d = new Uint8Array(w * h * 2);
  for (let i = 0; i < w * h; i++) { d[i * 2] = a[i * 4 + 1]; d[i * 2 + 1] = b[i * 4 + 1]; }
  return Object.assign(new THREE.DataTexture(d, w, h, THREE.RGFormat, THREE.UnsignedByteType), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, unpackAlignment: 1, needsUpdate: true });
}

export function createCityView(scene: THREE.Scene, world: World, A: Assets, M: Mats, layers: { reflection: unknown }) {
  const { city, ground } = world, { plan, size: { x: SIZE_X, z: SIZE_Z } } = city, r = rng(99), rnd = (a, b) => a + r() * (b - a), pick = (l) => l[Math.floor(r() * l.length)];
  const L = lookOf(city.look), st = city.station, paved = (x, z) => st && x > st.x + PAVED[0] && x < st.x + PAVED[1] && z > st.z + PAVED[2] && z < st.z + PAVED[3];
  const wp = T.positionWorld, night = { emissive: [], lamps: [] };

  // ---------- pezzi fermi: si accumulano per materiale e isolato, poi si fondono
  const batch = new Map();
  const still = (g: THREE.BufferGeometry, m: THREE.Material, mx: THREE.Matrix4, cast = true, small = false) => {
    const c = m.userData.carve; if (c) { const { edge, full, cast: s } = carve((g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(mx), city.bites, c.k); if (edge) lay(edge, m, mx, false, small); if (full) lay(full, c.full, mx, false, small); if (s) lay(s, shade, mx, true, false); }
    else lay((g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(mx), m, mx, cast, small);
  };
  const shade = M.flat(0, 1, 0, { side: THREE.DoubleSide });
  const lay = (g: THREE.BufferGeometry, m: THREE.Material, mx: THREE.Matrix4, cast: boolean, small: boolean) => {
    const p = V(0, 0, 0).applyMatrix4(mx), zone = `${Math.round(p.x / PITCH_X)},${Math.round(p.z / PITCH_Z)}`, k = [m.uuid, zone, cast, small, Object.keys(g.attributes).sort()].join();
    if (!batch.has(k)) batch.set(k, { m, cast, small, l: [] });
    batch.get(k).l.push(g);
  };
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), Q(rx, ry, rz), typeof s === 'number' ? V(s, s, s) : s);
  /** Parallelepipedo con texture in scala reale. */
  const slabG = (w, h, d, k = 0.5, ox = 0, oy = 0) => { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const X = p.getX(i) + ox, Y = p.getY(i) + oy, Z = p.getZ(i); if (Math.abs(n.getX(i)) > 0.5) u.setXY(i, Z * k, Y * k); else if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, X * k, Z * k); else u.setXY(i, X * k, Y * k); } return g; };

  // ---------- strada: asfalto bagnato, fango e segnaletica, ricavati dalla griglia delle vie
  const P = wp.xz, off = T.vec2(PITCH_X, PITCH_Z), dl = T.abs(P.sub(off.mul(T.round(P.div(off))))), paving = plan ? createPaving(city) : null, lat = paving ? paving.lat(P) : T.min(dl.x, dl.y), far = T.max(dl.x, dl.y), lon = T.select(dl.y.lessThan(dl.x), P.x, P.y);
  const asph = M.tex.asphalt_02, road = M.tex.road_damaged_clean, mud = M.tex.mud_cracked_dry_riverbed_002, pav = M.tex.concrete_pavement_02;
  const f1 = M.fbm(T.vec3(P.mul(0.16), 3.37)).mul(0.5).add(0.5), f2 = M.fbm(T.vec3(P.mul(0.9).add(7.3), 5.1)).mul(0.5).add(0.5);
  // la strada sta a 16 texture, il massimo garantito da WebGPU: una in più e non si disegna affatto. Le due ruvidità viaggiano insieme
  const rough = pair(asph.r, road.r);
  const uvA = P.mul(0.33), uvR = P.mul(0.17), uvM = P.mul(0.22), wear = L.clean ? T.float(0) : T.smoothstep(0.46, 0.6, f1.mul(0.7).add(f2.mul(0.3)));
  const base0 = T.mix(T.texture(asph.d, uvA).rgb, T.texture(road.d, uvR).rgb, wear), hgt = T.luminance(base0), crown = lat.div(ROAD).min(1);
  const sed = L.clean ? T.float(0) : T.smoothstep(0.5, 0.7, f1.mul(0.55).add(f2.mul(0.3)).add(crown.pow(3).mul(0.26)).sub(0.03));
  const pud = L.clean ? T.float(0) : T.smoothstep(0.56, 0.64, f1.mul(0.55).add(f2.mul(0.35)).add(crown.pow(2).mul(0.14)).sub(hgt.mul(0.16)).add(0.03 + L.wet));
  const base = T.mix(base0.mul(T.vec3(...L.road)), T.texture(mud.d, uvM).rgb.mul(T.vec3(...L.mud)), sed);
  const cross = T.step(ROAD + 0.6, far), stripe = T.step(ROAD + 4.6, far);
  const mark = paving ? paving.mark(P).mul(T.smoothstep(0.48, 0.66, f2.add(hgt.mul(0.6)).sub(0.16))).mul(sed.oneMinus()) : T.max(T.max(T.step(0.5, T.fract(lon.div(6))).mul(T.step(lat, 0.075)).mul(stripe), T.step(T.abs(lat.sub(ROAD - 0.45)), 0.06).mul(cross)), T.step(0.5, T.fract(lat.div(1.1).add(0.25))).mul(cross).mul(T.step(far, ROAD + 3.8)).mul(T.step(lat, ROAD - 0.7))).mul(T.smoothstep(0.48, 0.66, f2.add(hgt.mul(0.6)).sub(0.16))).mul(sed.oneMinus());
  const dry = T.mix(base, T.vec3(0.62, 0.6, 0.54), mark.mul(L.clean ? 1.3 : 0.8));
  const gm = new THREE.MeshPhysicalNodeMaterial();
  gm.colorNode = dry.mul(T.mix(T.mix(1, 0.6, sed.mul(0.6).oneMinus()), 0.3, pud));
  const nA = T.mix(T.texture(asph.n, uvA).rgb, T.mix(T.texture(road.n, uvR).rgb, T.texture(mud.n, uvM).rgb, sed), T.max(wear, sed)), calm = T.vec3(0.5, 0.5, 1);
  gm.normalNode = T.normalMap(T.mix(nA, calm, pud.mul(0.985)), T.vec2(0.8));
  gm.roughnessNode = T.mix(T.mix(T.mix(T.texture(rough, uvA).r, T.texture(rough, uvR).g, wear), 0.36, sed.mul(0.8).oneMinus().mul(0.75)), 0.04, pud);
  const reflection = T.reflector({ resolutionScale: 0.5, generateMipmaps: true, bounces: false });
  reflection.target.rotateX(-PI / 2); scene.add(reflection.target); layers.reflection = reflection;
  const film = T.max(pud, sed.oneMinus().mul(0.55).mul(T.smoothstep(0.62, 0.3, hgt))), ndv = T.saturate(T.dot(T.normalize(T.cameraPosition.sub(wp)), T.vec3(0, 1, 0))), fres = T.float(1).sub(ndv).pow(5).mul(0.97).add(0.025);
  reflection.uvNode = reflection.uvNode.add(T.mix(nA, calm, pud).xy.sub(0.5).mul(T.vec2(0.05, 0.16)).div(T.max(T.distance(T.cameraPosition, wp).mul(0.12), 1)));
  const refl = reflection.level ? reflection.level(T.mix(3.2, 0, T.smoothstep(0.2, 0.9, pud))) : reflection;
  gm.emissiveNode = refl.rgb.mul(fres).mul(film).mul(T.mix(0.62, 1, pud)); gm.specularIntensityNode = T.float(1).sub(film.mul(0.92));
  const gg = city.canals.length ? pierced(SIZE_X + 160, SIZE_Z + 40, SIZE_X / 2, SIZE_Z / 2, city.canals) : new THREE.PlaneGeometry(SIZE_X + 160, SIZE_Z + 40); gg.rotateX(-PI / 2); const road0 = new THREE.Mesh(gg, gm); road0.position.set(SIZE_X / 2, 0, SIZE_Z / 2); road0.receiveShadow = true; road0.userData.mirror = true; scene.add(road0);

  // ---------- marciapiedi e cortili
  const pave = (yard: boolean) => { const m = M.std(pav), w = T.smoothstep(0.42, 0.62, f1.mul(0.5).add(f2.mul(0.5))), inside = yard ? T.smoothstep(WALL - 0.3, WALL + 0.6, lat.add(f2.sub(0.5).mul(0.8))) : T.float(0);
    const stone = T.texture(pav.d, P.mul(0.4)).rgb.mul(T.vec3(...L.pave)), dirt = L.clean ? T.mix(T.vec3(0.05, 0.36, 0.045), T.vec3(0.1, 0.52, 0.07), T.step(0.5, T.fract(P.x.div(2.4)))).mul(f2.mul(0.5).add(0.72)) : T.texture(mud.d, uvM).rgb.mul(T.vec3(...L.mud)), k = L.clean ? inside : T.max(w.mul(0.75), inside);
    m.colorNode = T.mix(stone, dirt, k); m.normalNode = T.normalMap(T.mix(T.texture(pav.n, P.mul(0.4)).rgb, L.clean ? T.vec3(0.5, 0.5, 1) : T.texture(mud.n, uvM).rgb, k), T.vec2(0.9)); m.roughnessNode = T.mix(T.texture(pav.r, P.mul(0.4)).g, 0.95, k); m.aoMap = null; m.roughnessMap = null; return m; };
  const paveA = pave(false), paveB = pave(true), plane = (x0, z0, x1, z1, m) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-PI / 2); const q = new THREE.Mesh(g, m); q.position.set((x0 + x1) / 2, CURB, (z0 + z1) / 2); q.receiveShadow = true; scene.add(q); };
  const curbG = slabG(1.47, 0.17, 0.24), curb = (x0, z0, x1, z1) => { const n = Math.round(hypot(x1 - x0, z1 - z0) / 1.5), a = -Math.atan2(z1 - z0, x1 - x0), whole = slabG(hypot(x1 - x0, z1 - z0), 0.16, 0.06); still(whole, M.concrete, at((x0 + x1) / 2, 0.066, (z0 + z1) / 2, 0, a), false); for (let i = 0; i < n; i++) if (r() > 0.2) { const t = (i + 0.5) / n; still(curbG, M.concrete, at(x0 + (x1 - x0) * t, 0.075 + rnd(-0.012, 0.012), z0 + (z1 - z0) * t, rnd(-0.08, 0.08), a + rnd(-0.06, 0.06), rnd(-0.05, 0.05)), false); } };
  for (const l of city.lots) { const [a, b, c, d] = [l.x0 - WALK - 0.2, l.z0 - WALK - 0.2, l.x1 + WALK + 0.2, l.z1 + WALK + 0.2]; plane(a, b, c, d, l.kind === 'piazza' ? paveA : paveB); curb(a, b, c, b); curb(c, b, c, d); curb(c, d, a, d); curb(a, d, a, b); }
  if (paving) for (const s of paving.slabs()) { const q = new THREE.Mesh(s.g, s.yard ? paveB : paveA); q.position.y = CURB; q.receiveShadow = true; scene.add(q); for (const e of s.edges) e.forEach(([x, z], i) => { const [a, b] = e[(i + 1) % e.length]; if (paving.kerb(x, z, a, b)) curb(x, z, a, b); }); }
  else { const o = ROAD, w = WALL + 1; plane(-w, -w, SIZE_X + w, -o, paveA); plane(-w, SIZE_Z + o, SIZE_X + w, SIZE_Z + w, paveA); const Z = city.exit.z, side = (x0, x1, x, gap) => { for (const [a, b] of gap ? [[-o, Z - o], [Z + o, SIZE_Z + o]] : [[-o, SIZE_Z + o]]) { plane(x0, a, x1, b, paveA); if (x > 0) curb(x, a, x, b); else curb(x, b, x, a); } }; side(-w, -o, -o, !!city.entry); side(SIZE_X + o, SIZE_X + w, SIZE_X + o, true); curb(-o, -o, SIZE_X + o, -o); curb(SIZE_X + o, SIZE_Z + o, -o, SIZE_Z + o); }

  // canali asciutti: banchina, sponde e fondo
  if (paving) for (const s of paving.canals()) { for (const [g, m] of [[s.quay, paveA], [s.bed, paveB]]) { const q = new THREE.Mesh(g, m); q.receiveShadow = true; scene.add(q); } for (const e of s.edges) e.forEach(([x, z], i) => curb(x, z, ...e[(i + 1) % e.length])); }

  // la strada oltre i varchi
  for (const [p, s] of [[city.exit, 1], [city.entry, -1]]) if (p) for (const e of [-1, 1]) { if (plan) continue; const a = s > 0 ? SIZE_X + WALL + 1 : -WALL - 1, b = p.x + s * 53, z0 = p.z + e * ROAD, z1 = p.z + e * 8.5; plane(Math.min(a, b), Math.min(z0, z1), Math.max(a, b), Math.max(z0, z1), paveA); curb(a, z0, b, z0); }

  // ---------- facciate: moduli veri vicino, fotografie degli stessi moduli lontano
  const near = new NearInstances(NEAR), clutter = new NearInstances(36), kits = { apt: {}, fac: {} }, mats = new Map();
  for (const [src, dst] of [[A.models.modular_urban_apartments_facade, kits.apt], [A.models.modular_factory_facade, kits.fac]]) for (const o of src.children) { const c = o.clone(); c.position.set(0, 0, 0); c.updateMatrixWorld(true); const l = []; c.traverse((q) => { if (q.isMesh) { if (!mats.has(q.material)) mats.set(q.material, [M.facade(q.material, false), M.facade(q.material, true)]); l.push({ g: q.geometry, m: mats.get(q.material), w: q.matrixWorld.clone() }); } }); dst[o.name] = l; }
  const bitten = (x, y, z, k) => city.bites.some((b) => ((x - b.x) / b.rx) ** 2 + ((y - b.y) / b.ry) ** 2 + ((z - b.z) / b.rz) ** 2 < k * k);
  const far0 = [];
  const local = (f: Face, lx, y, lz) => V(f.x + cos(f.dir) * lx + sin(f.dir) * lz, y, f.z - sin(f.dir) * lx + cos(f.dir) * lz);
  const palace = city.palace ? palaceFaces(city.palace) : [];
  for (const f of [...city.faces, ...palace]) {
    const q = rng(f.seed), choose = (l) => l[Math.floor(q() * l.length)], style = f.kit === 'apt' ? choose(['_large_01', '_double_01', '_small_01']) : choose(['_large_0', '_double_0']);
    const put = (n, b, y, solidOnly = false) => {
      const c = local(f, b * 3 + 1.5, y + 1.5, 0), o = kits[f.kit][n]; if (!o || bitten(c.x, c.y, c.z, 0.55)) return;
      const cut = bitten(c.x, c.y, c.z, 1.9); if (cut && solidOnly) return;
      const p = local(f, b * 3 + 3, y, 0), mx = at(p.x, p.y, p.z, 0, f.dir); for (const s of o) near.add(s.g, s.m[cut ? 0 : 1], mx.clone().multiply(s.w), c.x, c.z, /crown|cornice/.test(n));
    };
    for (let k = 0; k < f.floors; k++) for (let b = 0; b < f.bays; b++) {
      if (k === 0 && f.holes?.includes(b)) continue;
      const y = k * FLOOR, c = local(f, b * 3 + 1.5, y + 1.5, 0); let n;
      if (k === 0 && b === f.garage) { put('wall_door_garage_door_01', b + 1, 0); put('door_garage_door_01', b + 1, 0); for (const e of [0, 1]) far0.push([local(f, (b + e) * 3 + 1.5, 1.5, 0), f, 10, 0]); b++; continue; }
      if (k === 0) n = f.kit === 'apt' ? (q() < 0.35 && !f.plain ? choose(['door_centered_small_01', 'door_centered_large_01']) : 'window_centered' + choose(['_large_01', '_small_01'])) : q() < 0.35 && !f.plain ? 'door_recessed_large_01' : 'window_tall_large_01';
      else n = f.kit === 'apt' ? 'window_centered' + (q() < 0.12 ? '_small_01' : style) : 'window_centered' + style + Math.min(2, k);
      const gone = !L.clean && !f.plain && q() < 0.2 && k > 0;
      if (!f.plain) {
        put('wall_' + n, b, y); if (!gone) put(n, b, y); if (k === 0 && /window/.test(n)) put(f.kit === 'apt' ? 'base_standard_01' : 'base_standard_standard_01', b, 0); if (k === 1 && f.kit === 'apt') put('dado_standard_standard_01', b, y);
        if ((k === 0 && !f.holes) || (f.kit === 'apt' && k === f.floors - 1)) put(f.kit === 'apt' ? 'cornice_standard_standard_01' : 'cornice01_standard_standard_01', b, y + 2.85);
        if (k === f.floors - 1) put('crown_standard_standard_01', b, y + 3);
      }
      far0.push([c, f, max(0, CELLS.indexOf(f.kit + ':' + n)), f.plain ? 1 : 0]);
    }
  }
  const nearC = T.uniform(new THREE.Vector2(1e6, 1e6));
  { const g = new THREE.PlaneGeometry(3, 3), n = far0.length, a = new Float32Array(n * 4), I = new THREE.InstancedMesh(g, null, n), m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88 });
    // le fiancate cieche hanno il muro vero alla stessa quota: la fotografia sta 8 cm più in fuori, o le due superfici si contendono i pixel
    far0.forEach(([c, f, cell, keep], i) => { const o = keep ? 0.08 : 0; I.setMatrixAt(i, at(c.x + sin(f.dir) * o, c.y, c.z + cos(f.dir) * o, 0, f.dir)); a.set([c.x, c.z, cell, keep], i * 4); }); g.setAttribute('modulo', new THREE.InstancedBufferAttribute(a, 4));
    const q = T.attribute('modulo', 'vec4'), cell = q.z, uv = T.varying(T.vec2(T.mod(cell, 4).add(T.uv().x), T.float(3).sub(T.floor(cell.div(4))).add(T.uv().y)).div(4));
    m.positionNode = T.select(T.distance(q.xy, nearC).lessThan(NEAR).and(q.w.lessThan(0.5)), T.vec3(0, -60, 0), T.positionLocal);
    m.colorNode = M.patina(T.texture(A.facade.d, uv).rgb); m.normalNode = T.normalMap(T.texture(A.facade.n, uv)); M.crumble(m); I.material = m; I.frustumCulled = false; I.receiveShadow = true; scene.add(I); }

  // ---------- volumi: ciechi se il palazzo è intero, con solai e muri veri se è crollato
  const rebars = [], dark = M.flat(0x0b0a08, 1); if (city.palace) palaceShell(city.palace, M, still, at, slabG);
  for (const b of city.buildings) {
    const h = b.floors * FLOOR, yaw = b.yaw ?? 0, into = (x, z) => [cos(yaw) * (x - b.x) - sin(yaw) * (z - b.z), sin(yaw) * (x - b.x) + cos(yaw) * (z - b.z)], mine = city.faces.filter((f) => { const p = local(f, 1.5, 0, -0.5), [l, t] = into(p.x, p.z); return Math.abs(l) < b.hx && Math.abs(t) < b.hz && Math.abs(sin((f.dir - yaw) * 2)) < 0.01; });
    // dove ci sono moduli veri il muro cieco arretra: alla stessa quota sfarfallerebbero
    const has = (dir) => (mine.some((f) => Math.abs(sin((f.dir - dir) / 2)) < 0.01 && !f.plain) ? 0.62 : 0.02);
    if (!b.ruined) {
      const [s, n, e, w] = [has(yaw), has(yaw + PI), has(yaw + PI / 2), has(yaw - PI / 2)], lx = (w - e) / 2, lz = (n - s) / 2;
      still(slabG(b.hx * 2 - w - e, h, b.hz * 2 - n - s, 0.3), M.shell, at(b.x + cos(yaw) * lx + sin(yaw) * lz, h / 2, b.z - sin(yaw) * lx + cos(yaw) * lz, 0, yaw));
      for (const f of mine) if (!f.plain) { const p = local(f, f.bays * 1.5, h / 2, -0.56); still(new THREE.PlaneGeometry(f.bays * 3 - 0.1, h - 0.1), dark, at(p.x, p.y, p.z, 0, f.dir), false); }
      still(slabG(b.hx * 2 - 0.1, 0.25, b.hz * 2 - 0.1, 0.35), M.concrete, at(b.x, h + 0.02, b.z, 0, yaw)); continue;
    }
    const main = mine.filter((f) => !f.plain && (b.hz * 2 === DEPTH ? Math.abs(sin(f.dir - yaw)) < 0.1 : true)).sort((p, q) => q.bays - p.bays)[0] ?? mine[0], W = main.bays * 3, put = (g, m, lx, y, lz, cast = true) => { const p = local(main, lx, y, -lz); still(g, m, at(p.x, p.y, p.z, 0, main.dir), cast); };
    const l = has(main.dir - PI / 2), e = has(main.dir + PI / 2), back = has(main.dir + PI), mid = (l + W - e) / 2, len = W - l - e;
    for (const x of [l + 0.12, W - e - 0.12]) put(slabG(0.24, h, DEPTH - 0.1 - back, 0.3), M.wall, x, h / 2, (DEPTH - back) / 2);
    { const g = new THREE.PlaneGeometry(len - 0.3, h), p = g.attributes.position, q = new Float32Array(p.count * 2), u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + mid, Y = p.getY(i) + h / 2; q.set([X / 3, Y / 3], i * 2); u.setXY(i, X * 0.35, Y * 0.35); } g.setAttribute('vano', new THREE.BufferAttribute(q, 2)); put(g, M.brick, mid, h / 2, 0.34); }
    put(slabG(len - 0.3, h - 0.1, 0.18, 0.3), M.wall, mid, h / 2, DEPTH - back - 0.1);
    for (let k = 2; k < main.bays; k += 2) put(slabG(0.16, h - 0.2, DEPTH - 0.6, 0.3), M.wall, k * 3, h / 2, DEPTH / 2);
    for (let k = 1; k <= b.floors; k++) { put(slabG(len - 0.2, 0.24, DEPTH - 0.2 - back, 0.35), M.slab, mid, k * FLOOR - 0.1, (DEPTH - back) / 2);
      for (const bt of city.bites) { const y = k * FLOOR - 0.1, t = 1 - ((y - bt.y) / bt.ry) ** 2; if (t < 0.05 || Math.abs(into(bt.x, bt.z)[0]) > b.hx || Math.abs(into(bt.x, bt.z)[1]) > b.hz + 0.5) continue; const lx = (bt.x - main.x) * cos(main.dir) - (bt.z - main.z) * sin(main.dir), rx = max(bt.rx * Math.abs(cos(main.dir)), bt.rz * Math.abs(sin(main.dir))); for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const x = lx + e * rx * Math.sqrt(t) * 0.92, l = -e * rnd(0.5, 1.5), z = -(0.4 + i * 0.6); if (x < 0.4 || x > W - 0.4) continue; rebars.push([local(main, x, y, z), local(main, x + l * 0.6, y + rnd(-0.15, 0.05), z + rnd(-0.1, 0.1)), local(main, x + l, y - rnd(0.05, 0.9), z + rnd(-0.3, 0.3))]); } } }
  }

  // ---------- macerie: cumuli, blocchi spezzati, mattoni e ferri
  const chunkG = [0, 1, 2].map((k) => { const g = new THREE.BoxGeometry(1, 1, 1, 5, 3, 5), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = (sin(x * 23 + k * 9 + y * 7) + sin(z * 31 - k * 5 + y * 11)) * 0.5, f = max(Math.abs(x), Math.abs(z)) > 0.45 ? 0.86 + q * 0.16 : 1; p.setXYZ(i, x * f, y * (1 + q * 0.1), z * f); u.setXY(i, u.getX(i) * 0.7, u.getY(i) * 0.7); } g.computeVertexNormals(); return g; });
  const brickG = new THREE.BoxGeometry(0.24, 0.065, 0.115), brickM = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }); brickM.colorNode = T.mix(T.color(0x7a3a22), T.color(0x8d7a5c), T.hash(T.instanceIndex).mul(0.8));
  const spill = (x, z, rx, rz, h, n, bricks) => {
    const y = (px, pz) => { const d = ((px - x) / rx) ** 2 + ((pz - z) / rz) ** 2; return max(ground(px, pz), d < 1 ? (1 - d) ** 1.3 * h : 0); };
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), k = r() ** 0.7 * 0.95, px = x + cos(a) * k * rx, pz = z + sin(a) * k * rz, s = 0.25 + r() ** 3 * 1.5, q = Q(rnd(-0.7, 0.7), rnd(0, 6), rnd(-0.7, 0.7)), S = V(s * rnd(0.8, 1.4), s * 0.34 + 0.05, s), c = V(px, y(px, pz) + s * 0.08, pz); clutter.add(chunkG[i % 3], i % 3 === 1 ? M.concrete : M.plaster, new THREE.Matrix4().compose(c, q, S), px, pz, true);
      if (s > 0.8) for (let j = 0; j < 4; j++) { const p0 = V(S.x * 0.4, rnd(-0.05, 0.05), (j / 3 - 0.5) * S.z * 0.8).applyQuaternion(q).add(c), d = V(1, rnd(-0.2, 0.6), rnd(-0.4, 0.4)).applyQuaternion(q); rebars.push([p0, p0.clone().addScaledVector(d, rnd(0.2, 0.5)), p0.clone().addScaledVector(d, rnd(0.5, 0.9)).add(V(0, rnd(-0.3, 0.2), rnd(-0.2, 0.2)))]); } }
    for (let i = 0; i < bricks; i++) { const a = rnd(0, 6.28), k = r() ** 0.6 * 1.25, px = x + cos(a) * k * rx, pz = z + sin(a) * k * rz; clutter.add(brickG, brickM, at(px, y(px, pz) + 0.03, pz, rnd(-0.8, 0.8), rnd(0, 6), rnd(-0.8, 0.8)), px, pz, false, true); }
  };
  for (const h of city.heaps) {
    const g = new THREE.PlaneGeometry(2, 2, 32, 32); g.rotateX(-PI / 2); const p = g.attributes.position, u = g.attributes.uv, k = h.seed;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), d = hypot(a, b), n = sin(a * 7 + k) * cos(b * 6.3 - k) * 0.12 + sin(a * 17 + b * 13 + k) * 0.06 + sin(a * 41 - b * 37) * 0.03; p.setXYZ(i, a * h.rx, max(0, 1 - d * d) ** 1.3 * (1 + n * 1.8) * h.h - (d > 0.96 ? 0.3 : 0), b * h.rz); u.setXY(i, a * h.rx * 0.33, b * h.rz * 0.33); }
    g.computeVertexNormals(); still(g, M.rubble, at(h.x, 0, h.z)); spill(h.x, h.z, h.rx, h.rz, h.h, 22, 110);
  }
  const rust = M.flat(0x3a1c0f, 0.9, 0.3); if (plan) createYard(city, M, still, at, slabG, rust); { const zones = new Map(); for (const p of rebars) { const k = `${Math.round(p[0].x / PITCH_X)},${Math.round(p[0].z / PITCH_Z)}`; zones.has(k) || zones.set(k, []); zones.get(k).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 4, 0.014, 3)); } for (const l of zones.values()) { const m = new THREE.Mesh(mergeGeometries(l), rust); m.layers.set(1); m.castShadow = true; scene.add(m); } }

  // ---------- lampioni, erbacce, alberi secchi, baracche di lamiera
  const put = (model, mx, x, z, cast, small, set = clutter) => { model.updateMatrixWorld(true); model.traverse((o) => { if (o.isMesh) set.add(o.geometry, o.material, mx.clone().multiply(o.matrixWorld), x, z, cast, small); }); };
  const weeds = A.models.weed_plant_02.children.map((o) => { const c = o.clone(); c.position.set(0, 0, 0); c.traverse((q) => { if (q.isMesh) Object.assign(q.material, { alphaTest: 0.45, transparent: false, side: THREE.DoubleSide, depthWrite: true }).color.set(0xb08a4a); }); return c; });
  if (plan) { const l = along(plan, 3, 9); for (let i = 0; i < 1900; i++) { const o = pick(l), d = (r() < 0.5 ? 1 : -1) * (r() < 0.5 ? rnd(ROAD - 0.1, ROAD + 0.1) : rnd(ROAD + 1.6, ROAD + WALK)), q = rnd(-1.5, 1.5), x = o.x + cos(o.yaw) * q + sin(o.yaw) * d, z = o.z - sin(o.yaw) * q + cos(o.yaw) * d; put(pick(weeds), at(x, ground(x, z), z, 0, rnd(0, 6), 0, rnd(1.4, 3)), x, z, false, true); } }
  else for (let i = 0; i < 1500; i++) { const ax = r() < 0.55, s = r() < 0.5 ? 1 : -1, d = r() < 0.5 ? rnd(ROAD - 0.1, ROAD + 0.1) : rnd(ROAD + 1.6, ROAD + WALK), x = ax ? rnd(0, SIZE_X) : Math.floor(rnd(0, NX + 1)) * PITCH_X + s * d, z = ax ? Math.floor(rnd(0, NZ + 1)) * PITCH_Z + s * d : rnd(0, SIZE_Z); put(pick(weeds), at(x, ground(x, z), z, 0, rnd(0, 6), 0, rnd(1.4, 3)), x, z, false, true); }
  for (const l of city.lots) for (let i = 0; i < 2; i++) { const x = rnd(l.x0 + 11, l.x1 - 11), z = rnd(l.z0 + 11, l.z1 - 11); if (world.near(x, z).some((o) => hypot(o.x - x, o.z - z) < o.hl + 1.5) || ground(x, z) > 0.3 || paved(x, z)) continue; put(A.models.dead_quiver_trunk, at(x, 0.1, z, rnd(-0.1, 0.1), rnd(0, 6), rnd(-0.1, 0.1), rnd(1.2, 1.7)), x, z, true, false, near); world.city.statics.length; }
  for (const f of city.faces) { if (f.plain || f.bays < 4 || r() < 0.72) continue; const n = 3 + Math.floor(r() * 3), s0 = rnd(0.6, f.bays * 3 - n * 1.05 - 0.6); for (let i = 0; i < n; i++) { const w = local(f, s0 + i * 1.05, 0, 0.75), t = local(f, s0 + i * 1.05, 0, 0.35); still(slabG(1.02, rnd(2, 2.4), 0.035, 0.8), M.iron, at(w.x, 1.3 + rnd(-0.1, 0.1), w.z, rnd(-0.05, 0.05), f.dir + rnd(-0.06, 0.06), rnd(-0.05, 0.05))); still(slabG(1.1, 1.1, 0.035, 0.8), M.iron, at(t.x, 2.5, t.z, 1.3, f.dir + rnd(-0.06, 0.06), rnd(-0.05, 0.05))); } }

  // ---------- insegne e cavi
  const frame = M.flat(0x2a2622, 0.7, 0.5), shopM = SHOPS.map((d) => { const t = signTexture(6.6, 1.05, d), m = new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }); return m; });
  const solo = (w, h, draw) => { const t = signTexture(w, h, draw); return new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }); }, hotel = solo(1, 3.4, HOTEL), bill = solo(8.4, 3.4, BILLBOARD);
  night.emissive.push([hotel, 2.6], [bill, 0.5], ...shopM.filter((_, i) => i % 3 === 1).map((m) => [m, 1]));
  const board = (w, h, p, dir, m, z = 0) => { const g = new THREE.PlaneGeometry(w, h), q = p.clone().add(V(sin(dir), 0, cos(dir)).multiplyScalar(0.115 + z)); still(g, m, at(q.x, q.y, q.z, 0, dir), false); still(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.15), frame, at(p.x + sin(dir) * z, p.y, p.z + cos(dir) * z, 0, dir)); };
  let si = 0; for (const f of city.faces) { if (L.clean) break; if (f.plain || f.bays < 3 || f.floors < 2) continue; const c = local(f, f.bays * 1.5, 3.5, 0.2), hit = bitten(c.x, c.y, c.z, 1.25), n = si++; if (n % 2 === 0 && !hit) { const k = Math.floor(n / 2) % SHOPS.length; board(6.6, 1.05, c, f.dir, shopM[k]); if (k % 3 === 1) night.lamps.push([c.x + sin(f.dir) * 1.6, 3, c.z + cos(f.dir) * 1.6, 0xffc27a, 26, 11]); } else if (n % 7 === 3 && !hit) { const p = local(f, 2.4, 5.4, 0.85); for (const e of [0, PI]) board(1, 3.4, p, f.dir + PI / 2 + e, hotel); const q = local(f, 2.4, 5, 2); night.lamps.push([q.x, 5, q.z, 0xff4a22, 40, 14]); } else if (n % 9 === 5) { const p = local(f, f.bays * 1.5, f.floors * 3 + 2.6, -1.5); board(8.4, 3.4, p, f.dir + 0.25, bill); for (const e of [-3, 3]) { const q = local(f, f.bays * 1.5 + e, f.floors * 3 + 0.6, -1.7); still(new THREE.CylinderGeometry(0.05, 0.05, 3), frame, at(q.x, q.y, q.z)); } } }
  const wire = new THREE.MeshStandardNodeMaterial({ color: 0x0b0b0b, roughness: 0.7 }), rope = (a, b, s) => { const c = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(V(0, -s, 0)), b); still(new THREE.TubeGeometry(c, 16, 0.014, 4), wire, new THREE.Matrix4(), false); return c; };
  const bulbs = []; if (plan) along(plan, 27, 12).forEach((o, k) => { const e = (s) => V(o.x + sin(o.yaw) * WALL * s + rnd(-2, 2), rnd(5.4, 6.4), o.z + cos(o.yaw) * WALL * s), c = rope(e(-1), e(1), rnd(0.6, 1.2)); if (k % 2) for (let n = 1; n < 15; n++) bulbs.push(c.getPoint(n / 15)); }); else for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) for (let k = 0; k < 2; k++) { const x = i * PITCH_X + WALL + rnd(4, BLOCK_X - 4), z = j * PITCH_Z, c = rope(V(x, rnd(5.4, 6.4), z - WALL), V(x + rnd(-4, 4), rnd(5.4, 6.4), z + WALL), rnd(0.6, 1.2)); if (k) for (let n = 1; n < 15; n++) bulbs.push(c.getPoint(n / 15)); }
  const bulbM = new THREE.MeshStandardNodeMaterial({ color: 0xffe2b0, roughness: 0.2, emissive: 0xffa94d, emissiveIntensity: 0 }), bulbG = new THREE.SphereGeometry(0.042, 8, 6); night.emissive.push([bulbM, 14]); for (const p of bulbs) clutter.add(bulbG, bulbM, at(p.x, p.y - 0.06, p.z), p.x, p.z);
  const lit = new THREE.MeshStandardNodeMaterial({ color: 0xfff0d8, emissive: 0xffb469, emissiveIntensity: 0 }); night.emissive.push([lit, 26]);
  for (const l of city.lamps) if (l.lit) night.lamps.push([l.x, 4.9, l.z, 0xffb066, 95, 24]);
  // la lampadina del garage: di notte, a serranda chiusa, è l'unica luce
  night.lamps.push([city.home.x - 0.4, 2.7, city.home.z + 1.9, 0xffa860, 11, 5]);

  // ---------- piazza: fontana asciutta
  { const { x, z } = city.fountain, tub = new THREE.LatheGeometry([[0, 0.3], [3.6, 0.3], [3.7, 0.95], [4.2, 0.95], [4.25, 0.1], [4.5, 0]].map((p) => new THREE.Vector2(...p)), 48), col = new THREE.LatheGeometry([[0.75, 0.3], [0.5, 0.7], [0.4, 2.2], [0.6, 2.4], [1.7, 2.75], [1.75, 2.9], [0, 2.7]].map((p) => new THREE.Vector2(...p)), 32); const m = M.concrete.clone(); m.side = THREE.DoubleSide; m.colorNode = M.concrete.colorNode; still(tub, m, at(x, CURB, z)); still(col, m, at(x, CURB, z, 0.05, 0, 0.09)); }

  // ---------- oltre i tetti: grattacieli sventrati e torri di raffreddamento. Il crollo cambia per colonne, non in altezza: niente pezzi sospesi
  { const sky = M.flat(L.far, 0.95), q = T.attribute('quota', 'float'); sky.side = THREE.DoubleSide; const c = T.fract(wp.y.div(3.6)), k = T.fract(wp.x.add(wp.z).div(3.1)); sky.maskNode = q.add(M.fbm(T.vec3(T.floor(wp.x.div(2.6)), 0, T.floor(wp.z.div(2.6))).mul(0.22)).mul(0.55)).lessThan(0.8).and(c.lessThan(0.42).or(k.lessThan(0.3)).or(M.prl(wp.mul(0.3)).greaterThan(0.05)));
    const g = []; for (let i = 0; i < 46; i++) { const a = rnd(0, 6.28), d = rnd(plan ? 95 : 60, 170), x = SIZE_X / 2 + cos(a) * (SIZE_X / 2 + d), z = SIZE_Z / 2 + sin(a) * (SIZE_Z / 2 + d), h = rnd(18, 62), w = rnd(8, 18); if (cos(a) > 0.86 && Math.abs(sin(a) + 0.2) < 0.22) continue; const b = new THREE.BoxGeometry(w, h, w), p = b.attributes.position, t = new Float32Array(p.count); for (let j = 0; j < p.count; j++) t[j] = p.getY(j) / h + 0.5; b.setAttribute('quota', new THREE.BufferAttribute(t, 1)); g.push(b.toNonIndexed().applyMatrix4(at(x, h / 2, z, 0, rnd(0, 1), 0))); } if (!L.clean) scene.add(new THREE.Mesh(mergeGeometries(g), sky));
    const cool = (x, z, H, R, cut, side) => { const pt = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pt.push(new THREE.Vector2(R * Math.sqrt(0.36 + 0.64 * ((t - 0.74) / 0.74) ** 2), t * H)); } const m = M.flat(0x6a5d49, 0.95), n = M.fbm(wp.mul(T.vec3(0.05, 0.012, 0.05))), L = T.positionLocal; m.side = THREE.DoubleSide; m.colorNode = T.mix(T.color(city.look === 4 ? 0x5a4a6e : 0x7a6a52), T.color(city.look === 4 ? 0x1c1626 : 0x2a221a), T.smoothstep(0.45, 0.8, M.fbm(T.vec3(wp.x.mul(0.3), wp.y.mul(0.02), wp.z.mul(0.3))).mul(0.5).add(0.5))); const hole = T.length(T.vec2(L.z.sub(side * R * 0.15), L.y.sub(H * 0.86)).div(T.vec2(R * 0.5, H * 0.5))).add(n.mul(0.8)); m.maskNode = L.y.div(H).add(n.mul(0.45)).lessThan(cut).and(hole.greaterThan(0.8).or(L.x.greaterThan(0))); const o = new THREE.Mesh(new THREE.LatheGeometry(pt, 72), m); o.position.set(x, 0, z); scene.add(o); };
    cool(SIZE_X + 105, 70, 96, 36, 1.1, -1); cool(SIZE_X + 130, -10, 96, 36, 0.62, 1); cool(-110, SIZE_Z * 0.7, 88, 34, 0.9, 1); }

  { const kit = { scene, world, M, still, at, slabG, local, V, rust, night }; if (city.palace) createPalace(city.palace, kit); if (st) createStation(kit); dress(kit); }

  // le tinte unite si dipingono nei vertici: decine di materiali diventano uno
  for (const [k, b] of [...batch]) { const m = tint(b.l, b.m); if (m === b.m) continue; batch.delete(k); const j = ['tinta', k.split(',').slice(1, 5)].join(), e = batch.get(j); if (e) e.l.push(...b.l); else batch.set(j, { ...b, m }); }

  // quello che in tutto il quartiere fa pochi triangoli diventa un disegno solo: scartarlo a isolati costerebbe più che disegnarlo
  { const whole = new Map(); for (const [k, b] of batch) { const id = [b.m.uuid, b.cast, b.small, Object.keys(b.l[0].attributes).sort()].join(), e = whole.get(id) ?? { tris: 0, keys: [] }; e.tris += b.l.reduce((n, g) => n + g.attributes.position.count / 3, 0); e.keys.push(k); whole.set(id, e); }
    // chi ne fa un po' di più si taglia a zone di due isolati per due invece che a isolati singoli
    const wide = []; for (const e of whole.values()) if (e.tris < 24000) wide.push(e.keys); else if (e.tris < 130000) { const z = new Map(); for (const k of e.keys) { const [, i, j] = k.split(','), id = `${Math.floor(i / 2)},${Math.floor(j / 2)}`; z.has(id) || z.set(id, []); z.get(id).push(k); } wide.push(...z.values()); }
    for (const keys of wide) if (keys.length > 1) { const first = batch.get(keys[0]); for (const k of keys.slice(1)) { first.l.push(...batch.get(k).l); batch.delete(k); } } }
  for (const b of batch.values()) { const g = mergeGeometries(b.l), m = new THREE.Mesh(g, b.m); m.castShadow = b.cast; m.receiveShadow = true; if (b.small) m.layers.set(1); if (b.m === shade) m.layers.set(2); scene.add(m); }
  batch.clear(); const rimX = plan ? 24 : 8; near.build(scene, [-rimX, -rimX], [SIZE_X + rimX, SIZE_Z + rimX]); clutter.build(scene, [-rimX, -rimX], [SIZE_X + rimX, SIZE_Z + rimX]);

  // ---------- oggetti che si muovono
  const loose = createLoose(scene, world, A, M, lit);
  return { reflection, night, loose, update(cam: THREE.Vector3) { const a = near.update(cam.x, cam.z), b = clutter.update(cam.x, cam.z); if (a) nearC.value.copy(near.centre); return a || b; } };
}

/** Oggetti da travolgere, barriere e relitti: un disegno per tipo, posizioni dalla simulazione. */
function createLoose(scene, world: World, A: Assets, M: Mats, lit: THREE.Material) {
  const parts = [], mx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = V(1, 1, 1);
  const add = (g, m, count, fix, cast = true) => { const I = steady(new THREE.InstancedMesh(g, m, count)); I.castShadow = cast; I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return { I, fix }; };
  const centred = (model, size, turn = 0) => { model.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(model), c = b.getCenter(V(0, 0, 0)), s = b.getSize(V(0, 0, 0)), k = size / (turn ? s.z : s.y), l = []; model.traverse((o) => { if (o.isMesh) l.push([o.geometry, o.material, new THREE.Matrix4().makeRotationX(turn).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).multiply(o.matrixWorld)]); }); return l; };
  const can = new THREE.Group(); for (const n of ['metal_trash_can', 'metal_trash_can_handle_left', 'metal_trash_can_handle_right', 'metal_trash_can_lid']) { const o = A.models.metal_trash_can.getObjectByName(n); if (o) { const c = o.clone(); c.position.x -= 0.5; if (/lid/.test(n)) c.position.set(0, 0.88, 0); can.add(c); } }
  const drumT = signTexture(1.9, 0.88, DRUM, 420), drumM = new THREE.MeshStandardNodeMaterial({ map: drumT, roughness: 0.55, metalness: 0.2 }), drumG = new THREE.LatheGeometry([[0, 0.43], [0.27, 0.43], [0.285, 0.45], [0.295, 0.45], [0.295, 0.16], [0.31, 0.15], [0.31, 0.13], [0.295, 0.12], [0.295, -0.12], [0.31, -0.13], [0.31, -0.15], [0.295, -0.16], [0.295, -0.45], [0.285, -0.45], [0.27, -0.43], [0, -0.43]].reverse().map((v) => new THREE.Vector2(...v)), 28); { const u = drumG.attributes.uv, y = drumG.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), y.getY(i) / 0.9 + 0.5); }
  const coneG = new THREE.LatheGeometry([[0.2, -0.25], [0.2, -0.22], [0.13, -0.21], [0.03, 0.25], [0, 0.25]].map((v) => new THREE.Vector2(...v)), 16), coneM = M.flat(0xb8421a, 0.7); coneM.colorNode = T.mix(T.color(0xb8421a), T.color(0xc9c0a8), T.step(0.03, T.positionGeometry.y).mul(T.step(T.positionGeometry.y, 0.12)));
  const id = new THREE.Matrix4(), models = { drum: [[drumG, drumM, id]], cone: [[coneG, coneM, id]], trash: centred(A.models.trashbag, 0.62), tyre: centred(A.models.old_tyre, 0.24, PI / 2), box: centred(A.models.cardboard_box_01, 0.45), crate: centred(A.models.wooden_crate_02, 0.5), chair: centred(A.models.plastic_monobloc_chair_01, 0.85), can: centred(can, 0.92) };
  for (const [kind, l] of Object.entries(models)) { const mine = world.props.filter((o) => o.kind === kind); if (mine.length) parts.push({ mine, sets: l.map(([g, m, f]) => add(g, m, mine.length, f)) }); }
  const bar = centred(A.models.concrete_road_barrier_02, 0.95), bars = bar.map(([g, m, f]) => add(g, m, max(1, world.city.barriers.length), f));

  // carcasse: la berlina, accartocciata e senza i pezzi che la rendono riconoscibile
  const wreckOf = (tint, t) => {
    const out = []; A.wreck.updateMatrixWorld(true); const by = new Map();
    A.wreck.traverse((o) => { if (!o.isMesh || /Caliper|Suspension|Inner|Misc|Spoiler|Hood|Bumper_Front|Headl|Blinkers/i.test(o.name)) return; const wheel = /Wheel/.test(o.name); if (wheel ? (t ? /FR|RL/ : /FL/).test(o.name) : t && /Bumper_rear|Trunk|Tail|Brakel|Reverse|Rear_Glass/i.test(o.name)) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld), p = g.attributes.position; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      if (!wheel) { for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = sin(x * 5.1 + z * 3.3 + t * 2) * cos(z * 4.7 - y * 3.9 + t), m = sin(x * 13 - z * 11 + y * 9 + t * 5), f = max(0, x - 0.9), b = max(0, -x - 1.35), up = max(0, y - 0.85); x -= f * f * (0.34 + 0.16 * n) - b * b * 0.22; y += f * (0.1 * n - 0.13) + n * 0.022 + m * 0.008 - up * (t ? 0.42 : 0.2) * (1 + 0.5 * n) + b * 0.1 * n; z += n * 0.035 + m * 0.01 + (t ? 0.1 : -0.07) * up; p.setXYZ(i, x, y, z); } g.computeVertexNormals(); }
      const k = o.material; by.has(k) || by.set(k, []); by.get(k).push(g); });
    for (const [m, l] of by) out.push([mergeGeometries(l), dirty(M, m, kindOf(m), kindOf(m) === 'body' ? tint : null, 0.85)]); return out;
  };
  const tints = [T.vec3(0.34, 0.28, 0.19), T.vec3(0.23, 0.07, 0.04)], wrecks = tints.map((c, t) => { const mine = world.city.wrecks.filter((_, i) => i % 2 === t); return { mine, sets: wreckOf(c, t).map(([g, m]) => add(g, m, max(1, mine.length), id, !m.transparent)) }; });
  const post = []; A.models.street_lamp_01.updateMatrixWorld(true); A.models.street_lamp_01.traverse((o) => { if (o.isMesh) post.push([o.geometry, o.material, new THREE.Matrix4().makeScale(1.28, 1.28, 1.28).multiply(o.matrixWorld)]); });
  const lampSet = (on) => { const mine = world.city.lamps.filter((l) => l.lit === on); return { mine, lamp: true, sets: [...post, ...(on ? [[new THREE.SphereGeometry(0.085, 10, 8), lit, new THREE.Matrix4().makeTranslation(0, 4.45, 0)]] : [])].map(([g, m, f]) => add(g, m, max(1, mine.length), f)) }; }, axis = V(0, 0, 0), tilt = new THREE.Quaternion();
  // solo ciò che sta attorno alla camera: il resto del quartiere non costa niente
  const REACH = 62 ** 2, groups = [lampSet(true), lampSet(false), ...parts.map((g) => ({ ...g, body: false, lift: 0 })), ...wrecks.map((g) => ({ ...g, body: true, lift: 0 })), { mine: world.city.barriers, sets: bars, body: true, lift: 0.47 }], tmp = new THREE.Matrix4(); let cx = 1e9, cz = 1e9;
  return (cam, all = false) => {
    const moved = all || hypot(cam.x - cx, cam.z - cz) > 6; if (moved) { cx = cam.x; cz = cam.z; }
    for (const g of groups) {
      if (!moved && !g.live) { g.live = g.mine.some((o) => (g.lamp ? o.fall > 0 && o.fall < 1.5 : g.body ? o.vx || o.vz || o.r || o.x !== o.drawn || listed(world, o) !== !!o.away : o.awake)); if (!g.live) continue; }
      let n = 0; g.live = false;
      for (const o of g.mine) {
        if (g.body) { o.drawn = o.x; if ((o.away = listed(world, o))) continue; }
        if ((o.x - cx) ** 2 + (o.z - cz) ** 2 > REACH) continue;
        if (g.lamp) { q.copy(Q(o.lean, o.yaw, 0)); if (o.fall) { q.premultiply(tilt.setFromAxisAngle(axis.set(-sin(o.dir), 0, -cos(o.dir)), o.fall)); if (o.fall < 1.5) g.live = true; } mx.compose(p.set(o.x, CURB, o.z), q, one); }
        else if (g.body) { const ax = cos(o.yaw), az = -sin(o.yaw), f = world.ground(o.x + ax, o.z + az), b = world.ground(o.x - ax, o.z - az); mx.compose(p.set(o.x, (f + b) / 2 + g.lift, o.z), Q(0, o.yaw, Math.atan2(f - b, 2)), one); if (o.vx || o.vz || o.r) g.live = true; }
        else { mx.compose(p.set(o.x, o.y, o.z), q.set(...o.q), one); if (o.awake) g.live = true; }
        for (const s of g.sets) s.I.setMatrixAt(n, s.fix === id ? mx : tmp.multiplyMatrices(mx, s.fix)); n++;
      }
      for (const s of g.sets) { s.I.count = n; s.I.visible = n > 0; s.I.instanceMatrix.needsUpdate = true; }
    }
  };
}

const KIND = [[/Bodymat|_body/, 'body'], [/Transperent/, 'glass'], [/Glass/, 'lamp'], [/Interior/, 'inside'], [/Tire/, 'tyre'], [/./, 'under']] as const;
export const kindOf = (m: THREE.Material) => KIND.find(([re]) => re.test(m.name))![1];

/** Ruggine, polvere e vernice cotta, ancorate alla lamiera (coordinate dell'auto in metri, muso verso +x). */
export function dirty(M: Mats, m, name: string, tint, heavy: number, lamp = T.float(0), brake = null, shine = null) {
  const n = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }), PG = T.positionGeometry; n.name = name;
  const a = M.fbm(PG.mul(2.1).add(heavy * 9)).mul(0.5).add(0.5), b = M.fbm(PG.mul(9)).mul(0.5).add(0.5), low = T.smoothstep(0.95, 0.25, PG.y);
  const src = m.map ? T.texture(m.map, T.uv()) : T.vec4(1), mr = name === 'body' ? T.vec4(1, 0.3, 0, 1) : m.roughnessMap ? T.texture(m.roughnessMap, T.uv()) : T.vec4(1, 0.5, 0, 1), ru = T.texture(M.tex.rusty_metal_sheet.d, PG.xy.add(PG.zz.mul(T.vec2(0.7, 0.3))).mul(0.8)).rgb;
  if (name === 'glass') { const d = T.smoothstep(0.42, 0.8, a.mul(0.6).add(b.mul(0.4))), fr = T.float(1).sub(T.abs(T.dot(T.normalView, T.positionViewDirection))).pow(4); n.transparent = true; n.depthWrite = false; n.opacityNode = T.saturate(fr.mul(0.7).add(0.1).add(d.mul(heavy > 0.5 ? 0.55 : 0.12))); n.colorNode = T.mix(T.vec3(0.03, 0.032, 0.028), T.vec3(0.33, 0.25, 0.16), d); n.roughnessNode = d.mul(0.6).add(0.04); return n; }
  if (name === 'body') { const rust = T.smoothstep(0.66 - heavy * 0.24, 0.74 - heavy * 0.2, a.mul(0.76).add(b.mul(0.12)).add(low.mul(0.16))), dust = T.saturate(T.normalWorldGeometry.y.mul(0.4).add(low.mul(0.55)).add(a.mul(0.35)).sub(0.22)), rc = T.mix(T.vec3(0.17, 0.062, 0.022), ru.mul(T.vec3(0.75, 0.42, 0.22)), 0.45).mul(T.mix(0.6, 1.3, b)); n.colorNode = T.mix(T.mix(tint.mul(T.mix(0.88, 1.08, a)), rc, rust), T.vec3(0.36, 0.27, 0.17), dust.mul(0.62)); n.roughnessNode = T.mix(T.mix(0.37, 0.92, rust), 0.9, dust.mul(0.75)); n.metalnessNode = T.max(rust, dust).mul(0.15); n.clearcoatNode = T.max(rust, dust).oneMinus().pow(2).mul(1 - heavy).mul(0.9); n.clearcoatRoughnessNode = T.float(0.1); n.normalNode = T.bumpMap(T.mix(T.float(0), b.mul(0.004), rust));
    // acqua dell'autolavaggio: cola dall'alto e si ferma in basso
    if (shine) { const run = M.fbm(T.vec3(PG.x.mul(9), PG.y.mul(1.4), PG.z.mul(9))).mul(0.5).add(0.5); n.emissiveNode = T.vec3(0.16, 1, 0.1).mul(T.smoothstep(0.42, 0.72, run.add(low.mul(0.22))).mul(0.9).add(0.12)).mul(shine); } return n; }
  const ins = name === 'inside', L = name === 'lamp', d = ins ? T.saturate(T.normalWorldGeometry.y.mul(0.5).add(a.mul(0.4)).sub(0.28)) : T.saturate(a.mul(0.7).add(low.mul(0.35)).sub(0.18));
  n.colorNode = T.mix(src.rgb.mul(tint || 1), ins ? T.vec3(0.3, 0.23, 0.15) : T.mix(T.vec3(0.3, 0.22, 0.14), T.vec3(0.16, 0.06, 0.02), b), d.mul(L ? 0.25 : ins ? 0.35 : 0.6)); n.roughnessNode = T.mix(m.roughnessMap ? mr.g : T.float(L ? 0.12 : 0.6), 0.92, d.mul(L ? 0.3 : 0.8)); n.metalnessNode = m.roughnessMap ? mr.b.mul(d.oneMinus()) : T.float(0); if (m.normalMap) n.normalMap = m.normalMap;
  if (L && heavy < 0.5) n.emissiveNode = T.mix(T.vec3(1, 0.82, 0.55).mul(1.6), src.rgb.mul(T.vec3(1, 0.16, 0.06)).mul(3), T.step(PG.x, 0)).mul(lamp);
  // stop: si accende solo la plastica rossa dietro, non quella bianca della retromarcia
  if (L && brake) n.emissiveNode = n.emissiveNode.add(T.vec3(1, 0.09, 0.024).mul(T.smoothstep(0.12, 0.4, src.r.sub(src.b))).mul(T.step(PG.x, 0)).mul(brake)); return n;
}
