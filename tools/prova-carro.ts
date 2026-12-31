// Guida il carro funebre del Cavaliere con un pilota automatico: piano, piano solo quando guardano, sempre a tavoletta.
// Uso: npx vite-node tools/prova-carro.ts [volte] [notte 0-1]
import { hearsing } from '../src/sim/carro';
import { seedOf } from '../src/sim/city';
import { choose, nearby, refit, swap } from '../src/sim/job';
import { chaseControls, createNav } from '../src/sim/nav';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

const D = 1 / 120, TIMES = Number(process.argv[2] ?? 4), NIGHT = Number(process.argv[3] ?? 0); let dice = 77; const r = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
function play(style: 'piano' | 'furbo' | 'tavoletta', n: number): string {
  const w: World = createWorld(seedOf(3)), j = w.job, nav = createNav(w); w.time = n * 3.7;
  Object.assign(j, { city: 3, runs: true, boom: true, prologue: false, escapes: 1, done: 5, told: ['strada', 'p-statuto'], cash: 0, rep: 50, grades: { motore: 3, gomme: 3, ammortizzatori: 3, freni: 0 } }); j.post.length = 0; if (NIGHT) j.sun = 1400; swap(w); refit(w); w.hero.body.x = w.hero.body.z = -400; w.loose = w.loose.filter((b) => b.x > -300);
  const c = w.chaser.body; Object.assign(w.car.body, { x: c.x + 3.4 * Math.sin(c.yaw), z: c.z + 3.4 * Math.cos(c.yaw), yaw: c.yaw, vx: 0, vz: 0 }); const step = (q: Parameters<typeof stepWorld>[1]) => { stepWorld(w, q, { counter: 0.75 }, D); for (const o of w.notices) if (['fuga', 'preso', 'seminato'].includes(o.kind)) log.push(`${(w.time - from).toFixed(0)}s ${o.kind}`); w.notices.length = w.events.length = 0; }, log: string[] = [], from = w.time;
  step({ steer: 0, gas: 0, brake: 0, handbrake: true }); if (nearby(w) !== 'attilio') return `lontano dal Cavaliere: ${nearby(w)}`; choose(w, 'carro'); if (!hearsing(w)) return 'il Cavaliere non presta il carro';
  let worst = 1, met = 0, saves = 0, hist = { x: 0, z: 0, t: 0 }; while (j.contract && w.time - from < 600) {
    const b = w.car.body, t = j.contract.tour!, q = t.length ? j.stops[t[0]!]! : w.chaser.body, d = Math.hypot(q.x - b.x, q.z - b.z);
    if (j.phase === 'fuga') { const s = w.time, pts = [[0, 0], [w.city.size.x, w.city.size.z], [0, w.city.size.z], [w.city.size.x, 0]].map((p) => [p, Math.hypot(p[0]! - w.chaser.body.x, p[1]! - w.chaser.body.z) + r() * 90] as const).sort((p, z) => z[1] - p[1])[0]![0]; nav.top = 26; while (j.phase === 'fuga' && w.time - s < 7) step(chaseControls(w, nav, w.car, { ...w.car.body, x: pts[0]!, z: pts[1]!, vx: 0, vz: 0 }, false, D)); continue; }
    if (d < 6 && w.car.speed < 2) { const at = nearby(w); if (at === 'sosta') { choose(w, 'scarica'); continue; } if (!t.length && at === 'attilio') { choose(w, 'rendi'); break; } }
    const eye = Math.hypot(w.mark.body.x - b.x, w.mark.body.z - b.z) < 60; nav.top = Math.min(style === 'tavoletta' || (style === 'furbo' && !eye) ? 24 : 11.5, 2.5 + d * 0.8);
    const k = chaseControls(w, nav, w.car, { ...b, x: q.x, z: q.z, vx: 0, vz: 0 }, false, D); step(d < 5 ? { steer: 0, gas: 0, brake: 1, handbrake: false } : k); worst = Math.min(worst, w.mission.cover.left); if (w.mission.cover.seen) met += D;
    if (w.time - hist.t > 9) { if (Math.hypot(b.x - hist.x, b.z - hist.z) < 3) { rescue(w); saves++; } hist = { x: b.x, z: b.z, t: w.time }; }
  }
  return `${style.padEnd(9)} ${(w.time - from).toFixed(0).padStart(4)} s  incasso ${j.cash}  copertura minima ${worst.toFixed(2)}  osservato ${met.toFixed(0)} s  recuperi ${saves}  ${j.contract ? 'NON FINITO ' : ''}${log.join(', ')}`;
}
for (const s of ['piano', 'furbo', 'tavoletta'] as const) for (let n = 0; n < TIMES; n++) console.log(play(s, n));
