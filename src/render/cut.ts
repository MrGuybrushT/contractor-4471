// @ts-nocheck: vedi materials.ts
import * as THREE from 'three/webgpu';

/** Sega una geometria senza indici lungo due piani: `lid` è quello che sta sopra `y` e dietro il parabrezza, o sopra `roof`; `base` tutto il resto. Il taglio passa in mezzo ai triangoli. */
export function saw(g: THREE.BufferGeometry, y: number, x: number, lean: number, roof: number): { base: THREE.BufferGeometry; lid: THREE.BufferGeometry | null } {
  const q = g.index ? g.toNonIndexed() : g, names = Object.keys(q.attributes), size = names.map((n) => q.attributes[n].itemSize), off = size.map((_, i) => size.slice(0, i).reduce((a, b) => a + b, 0)), at = off[names.indexOf('position')];
  const keep = [], gone = [], vertex = (i) => names.flatMap((n, j) => Array.from({ length: size[j] }, (_, k) => q.attributes[n].array[i * size[j] + k]));
  const fan = (l, to) => { for (let i = 2; i < l.length; i++) to.push(l[0], l[i - 1], l[i]); };
  const halve = (l, side) => { const a = [], b = []; l.forEach((v, i) => { const u = l[(i + 1) % l.length], dv = side(v), du = side(u); (dv > 0 ? a : b).push(v); if (dv > 0 !== du > 0) { const t = dv / (dv - du), m = v.map((e, k) => e + (u[k] - e) * t); a.push(m); b.push(m); } }); return [a, b]; };
  for (let i = 0; i < q.attributes.position.count; i += 3) { const [up, low] = halve([vertex(i), vertex(i + 1), vertex(i + 2)], (v) => v[at + 1] - y); fan(low, keep); if (up.length < 3) continue; const [rear, front] = halve(up, (v) => x - lean * (v[at + 1] - y) - v[at]); fan(rear, gone); const [rack, frame] = halve(front, (v) => v[at + 1] - roof); fan(rack, gone); fan(frame, keep); }
  const make = (l) => { const o = new THREE.BufferGeometry(); names.forEach((n, j) => { const d = new Float32Array(l.length * size[j]); l.forEach((v, i) => { for (let k = 0; k < size[j]; k++) d[i * size[j] + k] = v[off[j] + k]; }); o.setAttribute(n, new THREE.BufferAttribute(d, size[j])); }); return o; };
  return { base: make(keep), lid: gone.length ? make(gone) : null };
}
