// Fughe verso il proprio garage: la saracinesca buona deve aiutare chi ha già un vantaggio, non vincere da sola.
// Uso: npx vite-node tools/prova-porta.ts [furti già riusciti] [motore+gomme+turbo] [saracinesca: 1 o 0] [secondi di giro prima di puntare al garage]
import { chaseControls, createNav } from '../src/sim/nav';
import { NX, NZ, PITCH_X, PITCH_Z, seedOf } from '../src/sim/city';
import { inside } from '../src/sim/den';
import { choose, refit, swap } from '../src/sim/job';
import { setHome } from '../src/sim/trade';
import { createWorld, stepWorld } from '../src/sim/world';

const D = 1 / 120, H = Number(process.argv[2] ?? 1), CAR = process.argv[3] ?? '110', GOOD = process.argv[4] !== '0', LOOP = Number(process.argv[5] ?? 0), out: string[] = [], gaps: string[] = []; let all = 0, shutAll = 0, n0 = 0;
for (const [name, gas, react, top] of [['distratto', 0.8, 25, 22], ['medio', 0.95, 10, 26], ['bravo', 1, 1, 30]] as const) {
  let door = 0, lost = 0, caught = 0, none = 0; const N = 12;
  for (let k = 0; k < N; k++) {
    const w = createWorld(seedOf(0)), j = w.job, a = j.places.attilio, { home } = w.city; j.heists = H - 1; j.runs = j.boom = true; j.mounted.batteria = j.mounted.carburatore = true; const [m, g, t] = [...CAR].map(Number); j.grades.motore = m!; j.grades.gomme = g!; j.extras.turbo = !!t; swap(w); refit(w); Object.assign(w.hero.body, { x: -300, z: -300 }); setHome(w, true); j.den.saracinesca = GOOD;
    Object.assign(w.car.body, { x: a.x, z: a.z + 5, yaw: k % 2 ? 0 : Math.PI }); choose(w, 'ruba'); const nav = createNav(w); let i = k * 7 + 3, c = { steer: 0, gas: 0, brake: 0, handbrake: false }, n = 0, time = 0, shut = false, gap = -1;
    for (; time < 90 && j.phase === 'fuga'; time += D) {
      const b = w.car.body, go = time > LOOP + k * 0.7, near = Math.hypot(b.x - home.x, b.z - home.z), node = go ? (near > 11 && b.z < home.z - 1 ? { x: home.x, z: home.z - 8.5 } : { x: home.x, z: home.z + 5.2 }) : { x: ((i * 13) % (NX + 1)) * PITCH_X, z: ((i * 7) % (NZ + 1)) * PITCH_Z }; if (!go && Math.hypot(node.x - b.x, node.z - b.z) < 14) i++;
      if (n++ % react === 0) { nav.top = go && near < 26 ? (near < 11 ? 7.5 : 13) : top; const q = chaseControls(w, nav, w.car, { ...w.chaser.body, ...node, vx: 0, vz: 0 }, false, D * react); c = { ...q, gas: q.gas * gas }; if (inside(w)) c = { steer: 0, gas: 0, brake: w.car.speed > 0.6 ? 1 : 0, handbrake: true }; }
      stepWorld(w, c, { counter: 0.75 }); w.events.length = w.notices.length = 0; shut ||= j.door.siege >= 0; if (gap < 0 && inside(w)) gap = Math.hypot(w.chaser.body.x - home.x, w.chaser.body.z - home.z);
    }
    if (gap >= 0) gaps.push(`${gap.toFixed(0)}${shut ? '✓' : ''}`);
    if (shut) door++; else if (j.escapes) lost++; else if (j.caught) caught++; else none++;
  }
  all += N; shutAll += door; n0 += lost; out.push(`${name}: porta ${door}, seminato per strada ${lost}, preso ${caught}, nessun esito ${none}`);
}
console.log(`furti ${H} auto ${CAR} saracinesca ${GOOD ? 'sì' : 'no'} giro ${LOOP}s: salvati ${shutAll + n0}/${all} (porta ${shutAll}) |`, out.join(' · '), '| vantaggio in metri all’ingresso, ✓ se la porta chiude:', gaps.sort((a, b) => parseInt(a) - parseInt(b)).join(' '));
