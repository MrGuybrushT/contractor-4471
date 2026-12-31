// Fughe simulate con piloti di bravura diversa: serve a tarare chi insegue.
// Con CLIENTE=1 insegue il cliente di un'auto solo truccata, invece di chi è stato derubato.
// Con NOTTE=accesi|spenti|lavata si scappa di notte: fari accesi, fari spenti, o con l'acqua dell'autolavaggio addosso.
// Con AGGUATO=1 si esce dal garage con qualcuno che aspetta fuori.
// Con REATTORE=1 il rottame lascia la scia verde; FRENI=0..3 sceglie il grado dei freni.
// Uso: npx vite-node tools/prova-fuga.ts [furti già riusciti] [motore+gomme+turbo, es. 110, o "fuoristrada"] [quartiere]
import { chaseControls, createNav } from '../src/sim/nav';
import { NX, NZ, PITCH_X, PITCH_Z, seedOf } from '../src/sim/city';
import { choose, level, lurkAt, nearby, ready, refit, swap } from '../src/sim/job';
import { setHome } from '../src/sim/trade';
import { createWorld, stepWorld } from '../src/sim/world';

const D = 1 / 120, HEISTS = Number(process.argv[2] ?? 0), CAR = process.argv[3] ?? 'fuoristrada', CITY = Number(process.argv[4] ?? 0), row: string[] = []; let all = 0, ok = '';
for (const [name, gas, react, top] of [['nonno', 0.55, 40, 16], ['distratto', 0.8, 25, 22], ['medio', 0.95, 10, 26], ['bravo', 1, 1, 30], ['lesto', 1, 1, 40]] as const) {
  let won = 0, hold = 0, time = 0; const N = Number(process.env.N ?? 12);
  for (let k = 0; k < N; k++) {
    const w = createWorld(seedOf(CITY)), j = w.job, a = j.places.attilio; j.city = CITY; j.heists = CITY || !HEISTS ? HEISTS : HEISTS - 1; if (HEISTS) j.runs = true;
    if (CAR !== 'fuoristrada') { j.runs = j.boom = true; j.mounted.batteria = j.mounted.carburatore = true; const [m, g, t] = [...CAR].map(Number); j.grades.motore = m!; j.grades.gomme = g!; j.extras.turbo = !!t; j.extras.reattore = !!process.env.REATTORE; if (process.env.FRENI) j.grades.freni = Number(process.env.FRENI); swap(w); refit(w); Object.assign(w.hero.body, { x: -300, z: -300 }); }
    Object.assign(w.car.body, { x: a.x, z: a.z + 5, yaw: k % 2 ? 0 : Math.PI }); if (!process.env.CLIENTE && nearby(w) !== 'attilio') { ok = 'NON VICINO'; continue; }
    ok = `gradino ${level(j)}, ${ready(j) ? 'pronto' : 'non pronto'}`; if (process.env.CLIENTE) { if (CAR === 'fuoristrada') { j.mule.fatto = true; j.boom = true; j.runs = true; w.heap.body.x = -300; } j.ward.curses = [[0, 0]]; j.contract = null; const p = w.city.plan!.nodes[(k * 5 + 2) % w.city.plan!.nodes.length]!; Object.assign(w.car.body, { x: p[0], z: p[1] }); for (let q = 0; q < 240 && j.phase !== 'fuga'; q++) stepWorld(w, { steer: 0, gas: 0, brake: 0, handbrake: false }, { counter: 0.75 }); ok = j.client ? 'cliente truffato' : 'CLIENTE ASSENTE'; } else choose(w, 'ruba'); if (process.env.NOTTE) { j.sun = 1300; j.lights = process.env.NOTTE !== 'spenti'; if (process.env.NOTTE === 'lavata') j.shine.heap = j.shine.hero = 60; }
    if (process.env.AGGUATO) { const h = w.city.home; j.phase = 'calma'; j.sun = 1300; j.boom = j.runs = true; setHome(w, true); j.told.push('appostato'); if (w.loose.includes(w.car.body)) w.loose.splice(w.loose.indexOf(w.car.body), 1); Object.assign(w.car.body, { x: h.x, z: h.z + 5, yaw: Math.PI / 2, vx: 0, vz: 0 }); if (!lurkAt(w)) { ok = 'NESSUN POSTO'; continue; } j.lurk = { shut: 0, left: 60, done: true }; for (let q = 0; q < 600 && j.phase === 'calma'; q++) stepWorld(w, { steer: 0, gas: 0.5, brake: 0, handbrake: false }, { counter: 0.75 }); ok = `agguato: ${j.phase}`; }
    const nav = createNav(w); nav.top = top; let i = k * 7 + 3, n = 0; const node = () => ({ ...w.chaser.body, ...(w.city.plan ? (([x, z]) => ({ x, z }))(w.city.plan.nodes[(i * 7) % w.city.plan.nodes.length]!) : { x: ((i * 13) % (NX + 1)) * PITCH_X, z: ((i * 7) % (NZ + 1)) * PITCH_Z }), vx: 0, vz: 0 });
    let c = { steer: 0, gas: 0, brake: 0, handbrake: false }, t = 0;
    for (; t < Number(process.env.SECONDI ?? 100) && j.phase === 'fuga'; t += D) {
      const g = node(); if (Math.hypot(g.x - w.car.body.x, g.z - w.car.body.z) < 14 || (n > 0 && t % 9 < D)) i++;
      if (n++ % react === 0) { const q = chaseControls(w, nav, w.car, g, false, D * react); c = { ...q, gas: q.gas * gas }; }
      stepWorld(w, c, { counter: 0.75 }); w.events.length = w.notices.length = 0; if (Math.hypot(w.chaser.body.x - w.car.body.x, w.chaser.body.z - w.car.body.z) < 15) hold += D;
    }
    if (j.escapes) { won++; time += t; }
  }
  all += won; row.push(`${name} ${won}/${N} ${won ? (time / won).toFixed(0) : '-'}s, addosso ${(hold / N).toFixed(0)}s`);
}
console.log(`${process.env.NOTTE ?? 'giorno'}: furti ${HEISTS} auto ${CAR} quartiere ${CITY} (${ok}): ${all} |`, row.join(' · '));
