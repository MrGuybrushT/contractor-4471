// Traina ogni carcassa del quartiere fino all'officina, senza occhi: dice se ci si arriva, in quanto tempo e quanto rende.
// Uso: npx vite-node tools/prova-traino.ts [quartiere]
import { chaseControls, createNav } from '../src/sim/nav';
import { seedOf } from '../src/sim/city';
import { sellHulk } from '../src/sim/ward';
import { bounty, hook, unloading } from '../src/sim/tow';
import { createWorld, stepWorld } from '../src/sim/world';

const CITY = Number(process.argv[2] ?? 0), D = 1 / 120, n = createWorld(seedOf(CITY)).job.hulks.length, row: string[] = []; let ok = 0;
for (let i = 0; i < n; i++) {
  const w = createWorld(seedOf(CITY)), j = w.job; Object.assign(j, { city: CITY, runs: true, boom: true, prologue: false, home: true, ride: 'fuori' }); j.mule.fatto = true; Object.assign(w.heap.body, { x: -400, z: -400 }); w.car = w.hero;
  const h = j.hulks[i]!, b = w.hero.body, nav = createNav(w); nav.top = 17; let t = 0, pay = 0, lost = 0, crash = 0;
  // ci si mette già davanti a un capo della carcassa: qui si prova il viaggio, non la manovra
  const place = (): boolean => { for (const end of [1, -1]) { const a = h.yaw + (end > 0 ? 0 : Math.PI), d = h.hl + 4.2; Object.assign(b, { x: h.x + Math.cos(a) * d, z: h.z - Math.sin(a) * d, yaw: a, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; hook(w); if (j.tow) return true; } return false; };
  if (!place()) { row.push(`${i}: non si aggancia`); continue; }
  const goal = { ...b, x: j.garage.bay.x, z: j.garage.bay.z - 8, vx: 0, vz: 0 };
  for (; t < 150 && !pay; t += D) {
    if (!j.tow && (++lost > 8 || !place())) break;
    const near = Math.hypot(goal.x - b.x, goal.z - b.z) < 9, c = near ? { steer: 0, gas: 0, brake: w.car.speed > 1 ? 1 : 0, handbrake: false } : chaseControls(w, nav, w.car, goal, false, D);
    stepWorld(w, c, { counter: 0.75 }); crash += w.events.filter((e) => e.kind === 'crash').length; w.events.length = w.notices.length = 0; if (near && unloading(w)) { pay = bounty(w); sellHulk(w); }
  }
  if (pay) ok++; row.push(`${i}: ${pay ? `${t.toFixed(0)}s $${pay}` : `perso a ${t.toFixed(0)}s`}${lost ? `, sganci ${lost}` : ''}, botte ${crash}`);
}
console.log(`quartiere ${CITY}: ${ok}/${n} |`, row.join(' · '));
