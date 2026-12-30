// Controlla che ogni quartiere sia giocabile: luoghi liberi, raggiungibili in auto, varco chiuso finché non si paga. Uso: npx vite-node tools/prova-luoghi.ts
import { box, contact } from '../src/sim/body';
import { CITIES, NX, NZ, PITCH_X, PITCH_Z, WALL } from '../src/sim/city';
import { createWorld } from '../src/sim/world';

for (const seed of CITIES) {
  const w = createWorld(seed), j = w.job, x0 = -WALL, z0 = -WALL, nx = Math.ceil(w.city.size.x + 2 * WALL + 60), nz = Math.ceil(w.city.size.z + 2 * WALL), at = (x: number, z: number) => Math.round(z - z0) * nx + Math.round(x - x0);
  const grid = new Uint8Array(nx * nz), solid = [...w.city.statics, ...w.loose.filter((o) => o !== w.hero.body)];
  for (let k = 0; k < grid.length; k++) { const me = box(x0 + (k % nx), z0 + Math.floor(k / nx), 1.1, 1.1); if (solid.some((s) => Math.abs(s.x - me.x) < 40 + s.hl && contact(me, s))) grid[k] = 1; }
  const seen = new Uint8Array(grid.length), q = [at(w.city.start.x, w.city.start.z)]; seen[q[0]!] = 1;
  while (q.length) { const c = q.pop()!, i = c % nx; for (const [d, ok] of [[1, i < nx - 1], [-1, i > 0], [nx, true], [-nx, true]] as const) { const k = c + d; if (ok && k >= 0 && k < grid.length && !seen[k] && !grid[k]) { seen[k] = 1; q.push(k); } } }
  const near = (p: { x: number; z: number }, r: number) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) <= r && seen[at(p.x + a, p.z + b)]) return true; return false; }, bad: string[] = [];
  const say = (n: string, p: { x: number; z: number }, r: number) => { if (!near(p, r)) bad.push(`${n} (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`); };
  say('Ines', j.shop.bay, 1); say('banca', j.bank.bay, 1); say('officina', j.garage.bay, 1); say('garage', { x: w.city.home.x, z: w.city.home.z - 2.5 }, 2); say('autolavaggio', w.city.wash, 1); say('ricettatore', j.places.attilio, 5); say('rottame', w.heap.body, 5); say('guardia', { x: w.city.exit.x - 5, z: w.city.exit.z }, 2);
  j.stops.forEach((s) => say(s.name, s, 5)); j.hulks.forEach((h, i) => say(`carcassa ${i}`, h, 4)); if (w.city.plan) w.city.plan.nodes.forEach(([x, z], i) => say(`incrocio ${i}`, { x, z }, 4)); else for (let i = 0; i <= NX; i++) for (let k = 0; k <= NZ; k++) say(`incrocio ${i},${k}`, { x: i * PITCH_X, z: k * PITCH_Z }, 4);
  if (near({ x: w.city.exit.x + 20, z: w.city.exit.z }, 3)) bad.push('il varco chiuso si attraversa'); for (const s of w.city.statics) if (s !== w.city.exit.gate && s.top > 1 && contact(box(w.city.exit.x + 10, w.city.exit.z, 22, 5), s)) bad.push(`ostacolo oltre il varco (${s.x.toFixed(0)}, ${s.z.toFixed(0)})`);
  console.log(seed, w.city.name, '| start', JSON.stringify(w.city.start), '| rottame', w.heap.body.x.toFixed(0), w.heap.body.z.toFixed(0), '| ricettatore', j.places.attilio.x.toFixed(0), j.places.attilio.z.toFixed(0), '| officina', j.garage.bay.x.toFixed(0), j.garage.bay.z.toFixed(0), '| carcasse', j.hulks.length, '|', bad.length ? `PROBLEMI: ${bad.join('; ')}` : 'tutto raggiungibile');
}
