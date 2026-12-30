// Prova della rapina senza occhi: aggancia il blindato, prende un certo numero di casseforti, semina la scorta e porta tutto in garage.
// Uso: npx vite-node tools/prova-rapina.ts [casseforti 1-3] [prove] [quartiere] [primo seme]
import { seedOf } from '../src/sim/city';
import { fire, haul, ripe } from '../src/sim/claw';
import { crossroad } from '../src/sim/missions';
import { chaseControls, createNav } from '../src/sim/nav';
import { accept } from '../src/sim/trade';
import { tryClaw } from '../src/sim/tryout';
import { createWorld, stepWorld } from '../src/sim/world';

const WANT = Number(process.argv[2] ?? 2), N = Number(process.argv[3] ?? 6), CITY = Number(process.argv[4] ?? 2), FROM = Number(process.argv[5] ?? 0), D = 1 / 120, out: Record<string, number> = {}, hookT: number[] = [], shake: number[] = [], cash: number[] = [], mean = (l: number[]) => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(0) : '-');
for (let n = FROM; n < FROM + N; n++) {
  const w = createWorld(seedOf(CITY)), j = w.job; j.city = CITY; tryClaw(w); w.time = n * 17.3; const i = j.offers.findIndex((o) => o.kind === 'blindato'); if (i < 0 || !accept(w, i)) throw new Error('nessun blindato');
  const nav = createNav(w), b = w.hero.body, m = w.mark.body; let t = 0, end = '', way: { x: number; z: number } | null = null, first = 0, flee = 0, got = 0; const had = j.cash;
  for (; t < 260 && !end; t += D) {
    const c = j.claw, k0 = j.contract; let k = { steer: 0, gas: 0, brake: 0, handbrake: true };
    if (k0?.stage === 'consegna') { nav.top = 16; const h = w.city.home, to = { ...b, x: h.x, z: h.z + 4.4, vx: 0, vz: 0 }, d = Math.hypot(to.x - b.x, to.z - b.z); nav.top = d < 25 ? 6.5 : 18; k = d < 2.2 ? { steer: 0, gas: 0, brake: 1, handbrake: w.car.speed < 2 } : chaseControls(w, nav, w.car, to, false, D); }
    else if (c && c.mode === 'blindato' && c.phase !== 'attesa') {
      if (c.alert >= 0 && !first) first = t; const run = haul(w) >= WANT || (c.pinned > 0.2 && haul(w) > 0); if (run && !flee) { flee = t; got = haul(w); }
      if (flee) { nav.top = 23; if (!way || Math.hypot(way.x - b.x, way.z - b.z) < 12) { const g = w.guards.filter((_, q) => !c.guards[q]!.out).map((q) => q.body); way = [0, 1, 2, 3].map((q) => crossroad(w, b, 50, t * 3 + n + q * 5)).sort((p, q) => Math.min(...g.map((o) => Math.hypot(o.x - q.x, o.z - q.z)), 999) - Math.min(...g.map((o) => Math.hypot(o.x - p.x, o.z - p.z)), 999))[0]!; } k = chaseControls(w, nav, w.car, { ...b, ...way, vx: 0, vz: 0 }, false, D); }
      else if (c.phase === 'terra') { nav.top = 9; k = chaseControls(w, nav, w.car, { ...b, x: c.crate.x, z: c.crate.z, vx: 0, vz: 0 }, false, D); }
      else { nav.top = 19; k = chaseControls(w, nav, w.car, m, false, D); if (ripe(w) && Math.hypot(m.x - b.x, m.z - b.z) < 13) fire(w); if (c.phase === 'teso' && c.t > 0.5) k = { ...k, gas: 0, brake: 1 }; }
    }
    stepWorld(w, k, { counter: 0.75 }); for (const e of w.notices) { if (e.kind === 'seminato' && flee) shake.push(t - flee); if (e.kind === 'preso') end = got || haul(w) ? 'preso coi soldi' : 'preso a mani vuote'; if (e.kind === 'soldi') { end = `incassato x${got}`; cash.push(j.cash - had); } } w.notices.length = w.events.length = 0;
  }
  if (first) hookT.push(first); end ||= `fermo: ${j.contract?.stage} ${j.claw?.phase} ${haul(w)} casse, allarme ${j.claw?.alert.toFixed(0)}`; out[end] = (out[end] ?? 0) + 1;
}
console.log(`${WANT} casseforti, quartiere ${CITY}`, out, 'primo aggancio', mean(hookT), 's, per seminare', mean(shake), 's, incasso', mean(cash));
