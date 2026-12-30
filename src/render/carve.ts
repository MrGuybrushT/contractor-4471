// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';
import type { Bite } from '../sim/city';

// quanto il bordo sfrangiato (rumore più passo della griglia) può scostarsi dalla distanza esatta, e il lato a cui si smette di dividere
const SLACK = 0.46, FINE = 2.4;

const shape = (p) => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));

/**
 * Taglia un pezzo di muro attorno ai crolli: butta quello che la maschera cancellerebbe tutto, separa quello che non toccherebbe
 * (`full`, senza maschera) e lascia alla maschera solo il bordo (`edge`). Il disegno non cambia: si smette di pagarlo dove non si vede.
 * `cast` è la sagoma per le ombre, sfrangiata a triangoli: la maschera nella mappa delle ombre costava più di tutto il resto.
 * `g` è già nel mondo e senza indici.
 */
export function carve(g: THREE.BufferGeometry, bites: Bite[], k: number): { edge: THREE.BufferGeometry | null; full: THREE.BufferGeometry | null; cast: THREE.BufferGeometry | null } {
  g.computeBoundingSphere(); const { center: c, radius: R } = g.boundingSphere, near = bites.filter((b) => Math.hypot((c.x - b.x) / b.rx, (c.y - b.y) / b.ry, (c.z - b.z) / b.rz) - R / Math.min(b.rx, b.ry, b.rz) < k + SLACK).map((b) => ({ ...b, m: Math.min(b.rx, b.ry, b.rz) }));
  if (!near.length) return { edge: null, full: g, cast: shape(g.attributes.position.array) };
  const names = Object.keys(g.attributes), sizes = names.map((n) => g.attributes[n].itemSize), at = names.indexOf('position'), o = sizes.slice(0, at).reduce((a, b) => a + b, 0);
  const vertex = (i) => { const v = []; names.forEach((n, j) => { for (let q = 0; q < sizes[j]; q++) v.push(g.attributes[n].array[i * sizes[j] + q]); }); return v; }, mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), gap = (a, b) => Math.hypot(a[o] - b[o], a[o + 1] - b[o + 1], a[o + 2] - b[o + 2]);
  const edge = [], full = [], cast = [], shade = (a, b, d) => { for (const v of [a, b, d]) cast.push(v[o], v[o + 1], v[o + 2]); }, cut = (a, b, d) => {
    const m = [0, 1, 2].map((i) => (a[o + i] + b[o + i] + d[o + i]) / 3), r = Math.max(...[a, b, d].map((v) => Math.hypot(v[o] - m[0], v[o + 1] - m[1], v[o + 2] - m[2]))); let lo = 9, hi = 9, near0 = 9;
    for (const t of near) { const f = Math.hypot((m[0] - t.x) / t.rx, (m[1] - t.y) / t.ry, (m[2] - t.z) / t.rz); near0 = Math.min(near0, f); lo = Math.min(lo, f - r / t.m); hi = Math.min(hi, f + r / t.m); }
    if (hi < k - SLACK) return; if (lo > k + SLACK) { shade(a, b, d); return void full.push(a, b, d); }
    const e = [gap(a, b), gap(b, d), gap(d, a)], l = Math.max(...e); if (l < FINE) { if (near0 > k) shade(a, b, d); return void edge.push(a, b, d); }
    if (l === e[0]) { const q = mid(a, b); cut(a, q, d); cut(q, b, d); } else if (l === e[1]) { const q = mid(b, d); cut(a, b, q); cut(a, q, d); } else { const q = mid(d, a); cut(a, b, q); cut(q, b, d); }
  };
  for (let i = 0; i < g.attributes.position.count; i += 3) cut(vertex(i), vertex(i + 1), vertex(i + 2));
  const make = (l) => { if (!l.length) return null; const q = new THREE.BufferGeometry(); let s = 0; names.forEach((n, j) => { const d = new Float32Array(l.length * sizes[j]); l.forEach((v, i) => { for (let w = 0; w < sizes[j]; w++) d[i * sizes[j] + w] = v[s + w]; }); q.setAttribute(n, new THREE.BufferAttribute(d, sizes[j])); s += sizes[j]; }); return q; };
  return { edge: make(edge), full: make(full), cast: cast.length ? shape(new Float32Array(cast)) : null };
}
