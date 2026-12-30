// Gioca il secondo quartiere fino alla guardia, con tutti i contratti: serve a tarare le paghe.
// Uso: npx vite-node tools/prova-secondo.ts [bravura 0-1] [seme] [onesto|disonesto|misto]
import { chaseControls, createNav } from '../src/sim/nav';
import { seedOf } from '../src/sim/city';
import { choose, nearby, refit, swap, target, wanted } from '../src/sim/job';
import { BLOWS, KEEP, MARCH } from '../src/sim/missions';
import { accept, money, sellParcel, stars, toll, fence } from '../src/sim/trade';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

const D = 1 / 120, SKILL = Number(process.argv[2] ?? 1), WAY = process.argv[4] ?? 'onesto'; let dice = Number(process.argv[3] ?? 1) * 7919; const r = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
const w: World = createWorld(seedOf(1)), j = w.job, nav = createNav(w), LAG = Math.round(1 + 30 * (1 - SKILL)), tally: Record<string, number[]> = {}; let hist = { x: 0, z: 0, t: 0 }, rescues = 0;
Object.assign(j, { city: 1, runs: true, boom: true, debt: 500000, cash: 100, escapes: 3, grades: { motore: 2, gomme: 2, ammortizzatori: 1 } }); swap(w); refit(w); w.hero.body.x = w.hero.body.z = -400; w.loose = w.loose.filter((b) => b.x > -300); Object.assign(w.car.body, { x: 62, z: 99 });
let hold = { steer: 0, gas: 0, brake: 0, handbrake: false }, n = 0;
const step = (p: { x: number; z: number }, near: number, top: number, soft: boolean, ram = false) => { const o = w.car.body, d = Math.hypot(p.x - o.x, p.z - o.z); if (n++ % LAG === 0) { nav.top = ram ? top : Math.min(top, 3 + d * 0.8); hold = chaseControls(w, nav, w.car, { ...o, vx: 0, vz: 0, ...p }, ram, D * LAG); if (soft) hold.brake = Math.min(hold.brake, 0.35); if (r() > 0.75 + 0.25 * SKILL) hold.steer = r() * 2 - 1; if (d < near && !ram) hold = { steer: 0, gas: 0, brake: soft ? 0.35 : 1, handbrake: !soft }; } stepWorld(w, hold, { counter: 0.75 }, D); w.events.length = w.notices.length = 0; if (w.time - hist.t > 9) { if (Math.hypot(o.x - hist.x, o.z - hist.z) < 3 && d > near) { rescue(w); rescues++; } hist = { x: o.x, z: o.z, t: w.time }; } };
const go = (at: () => { x: number; z: number } | null, top: number, soft = false, limit = 200): boolean => { const s = w.time; while (w.time - s < limit) { const p = at(); if (!p) return false; if (Math.hypot(p.x - w.car.body.x, p.z - w.car.body.z) < 6 && w.car.speed < 2) return true; step(p, 6, top, soft); } return false; };
const flee = () => { let k = 0; while (j.phase === 'fuga' && k++ < 80) { const p = [[0, 0], [247, 199], [0, 199], [247, 0], [124, 100], [62, 149], [185, 50]].map((q) => [q, Math.hypot(q[0]! - w.chaser.body.x, q[1]! - w.chaser.body.z) + r() * 90] as const).sort((a, b) => b[1] - a[1])[0]![0], s = w.time; while (j.phase === 'fuga' && w.time - s < 7) step({ x: p[0]!, z: p[1]! }, 6, 14 + 16 * SKILL, false); } };
const clean = 12 + 14 * SKILL; let last = 0;
while (w.time < 3 * 3600 && j.cash + j.account < toll(j)) {
  if (j.phase === 'fuga') flee(); for (let i = 0; i < 60; i++) step(w.car.body, 6, 5, false); if (!j.offers.length && !j.contract) continue; if (j.dents > 60) { j.cash -= 70; j.dents = 0; refit(w); }
  const best = j.offers.map((o, i) => [o.pay * (0.6 + r() * 0.8), i] as const).sort((a, b) => b[0] - a[0])[0]!, t0 = w.time, had = j.cash + j.account; if (!j.contract && !accept(w, best[1])) continue; const c = j.contract!, kind = c.kind ?? 'comune', bad = WAY === 'disonesto' || (WAY === 'misto' && r() < 0.5);
  if (c.stage === 'ritiro' && go(() => target(j), clean) && nearby(w) === 'sosta') choose(w, 'carica'); if (j.phase === 'fuga') flee();
  if (c.kind === 'credito' || c.kind === 'funebre') { const s = w.time; while (j.contract === c && c.stage === 'caccia' && w.time - s < 240 && !(c.kind === 'credito' && c.hits >= BLOWS)) step(w.mark.body, 0, 27, false, true); if (c.kind === 'credito') { if (go(() => (j.contract === c ? w.mark.body : null), 15) && nearby(w) === 'debitore') choose(w, bad ? 'mancia' : 'riscuoti'); } else if (j.contract === c && c.stage === 'consegna' && go(() => target(j), clean) && nearby(w) === 'sosta') choose(w, 'contanti'); }
  else if (c.kind === 'ordine') { if (go(() => wanted(w), clean) && nearby(w) === 'preda') { choose(w, 'furto'); if (go(() => (j.contract === c ? j.places.attilio : null), Math.max(KEEP + 5, clean)) && nearby(w) === 'attilio') choose(w, 'cedi'); } }
  else if (j.contract === c && c.stage === 'consegna') { if (bad && ['comune', 'fidato', 'doppio', 'conteso', 'fragile'].includes(kind) && fence(c) > c.pay * 0.9) { if (go(() => j.shop.bay, clean)) sellParcel(w); } else if (go(() => target(j), c.kind === 'estinto' ? MARCH - 1.5 : c.kind === 'fragile' ? 10 : clean, c.kind === 'estinto' || c.kind === 'fragile') && nearby(w) === 'sosta') choose(w, c.kind === 'fidato' ? 'conto' : 'contanti'); }
  if (j.contract === c) { j.contract = null; j.offers = []; w.mark.body.x = w.tail.body.x = -400; if (w.car === w.heap) w.hero.body.x = -400; kindFail(kind); } const got = j.cash + j.account - had; (tally[kind] ??= [0, 0, 0])[0]!++; tally[kind]![1]! += got; tally[kind]![2]! += w.time - t0;
  if (w.time - last > 1200) { last = w.time; console.log(`${(w.time / 60).toFixed(0)} min  ${money(j.cash + j.account)}  ${stars(j.rep)}★  presi ${j.caught}`); }
}
function kindFail(k: string): void { (tally[`${k} ABBANDONATO`] ??= [0, 0, 0])[0]!++; }
console.log(`${WAY} bravura ${SKILL}: ${(w.time / 60).toFixed(0)} min, ${money(j.cash + j.account)}, ${stars(j.rep)}★, ${j.done} lavori, recuperi ${rescues}`); for (const [k, [a, b, c]] of Object.entries(tally)) console.log(`  ${k.padEnd(22)} ${a}x  medio ${money(b! / a!)}  ${(c! / a!).toFixed(0)} s  ${c ? money((b! / c!) * 60) : '-'}/min`);
