// Fughe simulate con piloti di bravura diversa: serve a tarare chi insegue.
// Con CLIENTE=1 insegue il cliente di un'auto solo truccata, invece di chi è stato derubato.
// Uso: npx vite-node tools/prova-fuga.ts [furti già riusciti] [motore+gomme+turbo, es. 110, o "fuoristrada"] [quartiere]
import { chaseControls, createNav } from '../src/sim/nav';
import { NX, NZ, PITCH_X, PITCH_Z, seedOf } from '../src/sim/city';
import { choose, level, nearby, ready, refit, swap } from '../src/sim/job';
import { createWorld, stepWorld } from '../src/sim/world';

const D = 1 / 120, HEISTS = Number(process.argv[2] ?? 0), CAR = process.argv[3] ?? 'fuoristrada', CITY = Number(process.argv[4] ?? 0), row: string[] = []; let all = 0, ok = '';
for (const [name, gas, react, top] of [['nonno', 0.55, 40, 16], ['distratto', 0.8, 25, 22], ['medio', 0.95, 10, 26], ['bravo', 1, 1, 30], ['lesto', 1, 1, 40]] as const) {
  let won = 0, hold = 0, time = 0; const N = Number(process.env.N ?? 12);
  for (let k = 0; k < N; k++) {
    const w = createWorld(seedOf(CITY)), j = w.job, a = j.places.attilio; j.city = CITY; j.heists = CITY || !HEISTS ? HEISTS : HEISTS - 1; if (HEISTS) j.runs = true;
    if (CAR !== 'fuoristrada') { j.runs = j.boom = true; j.mounted.batteria = j.mounted.carburatore = true; const [m, g, t] = [...CAR].map(Number); j.grades.motore = m!; j.grades.gomme = g!; j.extras.turbo = !!t; swap(w); refit(w); Object.assign(w.hero.body, { x: -300, z: -300 }); }
    Object.assign(w.car.body, { x: a.x, z: a.z + 5, yaw: k % 2 ? 0 : Math.PI }); if (!process.env.CLIENTE && nearby(w) !== 'attilio') { ok = 'NON VICINO'; continue; }
    ok = `gradino ${level(j)}, ${ready(j) ? 'pronto' : 'non pronto'}`; if (process.env.CLIENTE) { if (CAR === 'fuoristrada') { j.mule.fatto = true; j.boom = true; j.runs = true; w.heap.body.x = -300; } j.ward.curses = [[0, 0]]; j.contract = null; const p = w.city.plan!.nodes[(k * 5 + 2) % w.city.plan!.nodes.length]!; Object.assign(w.car.body, { x: p[0], z: p[1] }); for (let q = 0; q < 240 && j.phase !== 'fuga'; q++) stepWorld(w, { steer: 0, gas: 0, brake: 0, handbrake: false }, { counter: 0.75 }); ok = j.client ? 'cliente truffato' : 'CLIENTE ASSENTE'; } else choose(w, 'ruba'); const nav = createNav(w); nav.top = top; let i = k * 7 + 3, n = 0; const node = () => ({ ...w.chaser.body, ...(w.city.plan ? (([x, z]) => ({ x, z }))(w.city.plan.nodes[(i * 7) % w.city.plan.nodes.length]!) : { x: ((i * 13) % (NX + 1)) * PITCH_X, z: ((i * 7) % (NZ + 1)) * PITCH_Z }), vx: 0, vz: 0 });
    let c = { steer: 0, gas: 0, brake: 0, handbrake: false }, t = 0;
    for (; t < 100 && j.phase === 'fuga'; t += D) {
      const g = node(); if (Math.hypot(g.x - w.car.body.x, g.z - w.car.body.z) < 14 || (n > 0 && t % 9 < D)) i++;
      if (n++ % react === 0) { const q = chaseControls(w, nav, w.car, g, false, D * react); c = { ...q, gas: q.gas * gas }; }
      stepWorld(w, c, { counter: 0.75 }); w.events.length = w.notices.length = 0; if (Math.hypot(w.chaser.body.x - w.car.body.x, w.chaser.body.z - w.car.body.z) < 15) hold += D;
    }
    if (j.escapes) { won++; time += t; }
  }
  all += won; row.push(`${name} ${won}/${N} ${won ? (time / won).toFixed(0) : '-'}s, addosso ${(hold / N).toFixed(0)}s`);
}
console.log(`furti ${HEISTS} auto ${CAR} quartiere ${CITY} (${ok}): ${all}/60 |`, row.join(' · '));
