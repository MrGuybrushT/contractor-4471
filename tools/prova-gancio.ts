// Prova del gancio senza occhi: insegue un corriere, lancia, strappa frenando o scartando, raccoglie e scappa (o lascia lì il pacco).
// Uso: npx vite-node tools/prova-gancio.ts [frena|scarta|segue|molla] [quartiere] [prove]
import { seedOf } from '../src/sim/city';
import { fire, ripe } from '../src/sim/claw';
import { crossroad } from '../src/sim/missions';
import { chaseControls, createNav } from '../src/sim/nav';
import { tryClaw } from '../src/sim/tryout';
import { createWorld, stepWorld } from '../src/sim/world';

const HOW = process.argv[2] ?? 'frena', CITY = Number(process.argv[3] ?? 2), N = Number(process.argv[4] ?? 12), D = 1 / 120, out: Record<string, number> = {}, mean = (l: number[]) => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : '-'), reach: number[] = [], rip: number[] = [], run: number[] = [];
for (let n = 0; n < N; n++) {
  const w = createWorld(seedOf(CITY)); w.job.city = CITY; tryClaw(w); w.job.claw!.mode = 'libero'; w.time = n * 17.3; const c = w.job.claw!, nav = createNav(w); nav.top = 19; let t = 0, last = 0, end = '', way: { x: number; z: number } | null = null; const b = w.hero.body, m = w.mark.body;
  for (; t < 90 && !end; t += D) {
    const d = Math.hypot(m.x - b.x, m.z - b.z), was = c.phase; let k = chaseControls(w, nav, w.car, m, false, D);
    if (was === 'attesa') k = { steer: 0, gas: 0, brake: 0, handbrake: true }; if (was === 'canna' && ripe(w) && d < 13) { fire(w); reach.push(t - last); last = t; }
    if (was === 'teso' && c.t > 0.5) { if (HOW === 'frena') k = { ...k, gas: 0, brake: 1 }; if (HOW === 'scarta') k = { ...k, steer: Math.sin(c.t * 2.5), gas: 0.6 }; }
    if (was === 'terra') { nav.top = 9; k = HOW === 'molla' ? k : chaseControls(w, nav, w.car, { ...b, x: c.crate.x, z: c.crate.z, vx: 0, vz: 0 }, false, D); }
    if (was === 'bordo' || (was === 'terra' && HOW === 'molla')) { nav.top = 23; if (!way || Math.hypot(way.x - b.x, way.z - b.z) < 12) way = crossroad(w, m, 60, t * 3 + n); k = chaseControls(w, nav, w.car, { ...b, ...way, vx: 0, vz: 0 }, false, D); }
    stepWorld(w, k, { counter: 0.75 }); for (const e of w.notices) { if (/mollato|spigolo/.test(e.text)) { out.perso = (out.perso ?? 0) + 1; last = t; } if (e.kind === 'strappo') { rip.push(t - last); last = t; } if (e.kind === 'seminato') { end = 'rubato'; run.push(t - last); } if (e.kind === 'crollo') end = 'buco'; if (/ripreso/.test(e.text)) end = 'ripreso'; }
    w.notices.length = w.events.length = 0;
  }
  if (!end && c.phase === 'terra') console.log('terra', n, c.crate, 'auto', b.x.toFixed(1), b.z.toFixed(1), 'strada', w.city.roads!(c.crate.x, c.crate.z, 1e9)!.d.toFixed(1), 'suolo', w.ground(c.crate.x, c.crate.z), 'v', w.car.speed.toFixed(1), 'vicini', w.loose.filter((o) => Math.hypot(o.x - c.crate.x, o.z - c.crate.z) < 4).length, 'corriere', m.x.toFixed(1), m.z.toFixed(1));
  end ||= `fermo in ${c.phase}`; out[end] = (out[end] ?? 0) + 1;
}
console.log(HOW, 'quartiere', CITY, out, 'per agganciare', mean(reach), 's, per strappare', mean(rip), 's (max', Math.max(0, ...rip).toFixed(1), '), per seminare', mean(run));
