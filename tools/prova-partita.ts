// Gioca una partita intera senza occhi, dal licenziamento al varco: serve a scoprire dove ci si può piantare.
// Uso: npx vite-node tools/prova-partita.ts [bravura 0-1] [seme] [soloconsegne]
import { chaseControls, createNav } from '../src/sim/nav';
import { seedOf } from '../src/sim/city';
import { choose, leaveCrank, nearby, ready, stepCrank, talk, target, type Act } from '../src/sim/job';
import { crossing, travel } from '../src/sim/exit';
import { restore } from '../src/sim/save';
import { GEAR_LIST } from '../src/sim/parts';
import { openShop } from '../src/sim/shop';
import { RESERVE } from '../src/sim/fuel';
import { begin, NOWHERE } from '../src/sim/prologue';
import { accept, homePrice, money, stars, toll, washFull, washPrice } from '../src/sim/trade';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

const D = 1 / 120, SKILL = Number(process.argv[2] ?? 1), BUSINESS = process.argv[4] !== 'soloconsegne'; let dice = Number(process.argv[3] ?? 1); const r = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
let w: World = createWorld(7), nav = createNav(w), stuck = 0, rescues = 0, hist = { x: 0, z: 0, t: 0 }, tally: Record<string, number> = {}; const log = (t: string) => console.log(`${(w.time / 60).toFixed(1).padStart(5)} min  ${money(w.job.cash).padStart(8)}  ${stars(w.job.rep)}★  ${t}`);
const step = (c: { steer: number; gas: number; brake: number; handbrake: boolean }) => { stepWorld(w, c, { counter: 0.75 }, D); for (const n of w.notices) { if (['fuga', 'preso', 'seminato', 'boom', 'acceso'].includes(n.kind) && n.text) log(n.text); tally[n.kind] = (tally[n.kind] ?? 0) + 1; } w.events.length = w.notices.length = 0; };
let slow = 0, held = { steer: 0, gas: 0, brake: 0, handbrake: false };
/** Guida verso un punto; il maldestro reagisce tardi, sbaglia sterzo e va a sbattere. */
function go(p: { x: number; z: number }, near: number, limit = 150): boolean {
  const from = w.time; nav.top = 12 + 14 * SKILL; let n = 0;
  while (w.time - from < limit) {
    const b = w.car.body, d = Math.hypot(p.x - b.x, p.z - b.z); if (d < near && w.car.speed < 2) return true;
    if (n++ % Math.round(1 + 30 * (1 - SKILL)) === 0) { nav.top = Math.min(12 + 14 * SKILL, 3 + d * 0.8); held = chaseControls(w, nav, w.car, { ...b, ...p, vx: 0, vz: 0 }, false, D * Math.round(1 + 30 * (1 - SKILL))); if (r() > 0.75 + 0.25 * SKILL) held.steer = r() * 2 - 1; if (d < near) held = { steer: 0, gas: 0, brake: w.car.speed > 1 ? 1 : 0, handbrake: true }; }
    step(held); if (w.time - hist.t > 9) { if (Math.hypot(b.x - hist.x, b.z - hist.z) < 3 && d > near) { rescue(w); rescues++; } hist = { x: b.x, z: b.z, t: w.time }; }
  }
  stuck++; return false;
}
const still = (s: number) => { for (let t = 0; t < s; t += D) step({ steer: 0, gas: 0, brake: 0, handbrake: true }); };
/** Entra in un negozio come farebbe un giocatore arrivato lì davanti. */
function shop(s: World['job']['shop'], acts: Act[]): void { if (!go(s.bay, 7)) { rescue(w); return; } Object.assign(w.car.body, { ...s.bay, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; if (!nearby(w)) { stuck++; return; } openShop(w, s, s === w.job.shop ? 90 : 0); still(1); for (const a of acts) { choose(w, a); still(5); } if (w.job.serve) choose(w, 'via'); still(0.5); rescue(w); }
function escape(): void { const { chaser } = w; let n = 0; const pts = [[0, 0], [247, 199], [0, 199], [247, 0], [124, 100], [62, 149], [185, 50]]; while (w.job.phase === 'fuga' && n++ < 60) { const [x, z] = pts.map((p) => [p, Math.hypot(p[0]! - chaser.body.x, p[1]! - chaser.body.z) + r() * 90] as const).sort((a, b) => b[1] - a[1])[0]![0]; const t = w.time; nav.top = 14 + 16 * SKILL; while (w.job.phase === 'fuga' && w.time - t < 7) { held = chaseControls(w, nav, w.car, { ...w.car.body, x: x!, z: z!, vx: 0, vz: 0 }, false, D); step(held); } } }
function steal(): void { if (!go(w.chaser.body, 6)) return; if (nearby(w) !== 'attilio') return; const l = talk(w, 'attilio'); if (l.choices.some((c) => c.act === 'ruba')) { choose(w, 'ruba'); escape(); } }
function parcel(): void { const j = w.job; if (!j.contract) { accept(w, Math.min(j.offers.length - 1, Math.floor(r() * 3))); } for (const act of ['carica', 'contanti'] as const) { if (act === 'contanti' && j.contract?.kind) tally[j.contract.kind] = (tally[j.contract.kind] ?? 0) + 1; if (!j.contract || !go(target(j)!, 6)) { return; } if (nearby(w) === 'sosta') choose(w, act === 'contanti' && j.contract?.kind === 'fidato' ? 'conto' : act); if (j.phase === 'fuga') escape(); } }

let fills = 0; log('inizio'); begin(w); while (w.job.prologue && w.time < 300) go(NOWHERE, 4, 8); still(35); log(`buco a ${w.job.hole!.x.toFixed(0)},${w.job.hole!.z.toFixed(0)} dopo ${w.job.driven.toFixed(0)} m`); let tries = 0; while (!w.job.have.batteria && !w.job.mounted.batteria && tries++ < 40) { steal(); still(5); while (w.job.phase !== 'calma' && w.time < 7000) still(5); } log(`batteria dopo ${tries} tentativi`);
while (!w.job.have.carburatore && w.time < 9000) { if (w.job.cash < 90) parcel(); else shop(w.job.shop, ['compra']); still(3); } log('carburatore');
while (!w.job.runs && w.time < 9000) { if (!go(w.heap.body, 6)) continue; choose(w, 'monta'); choose(w, 'avvia'); for (let i = 0; i < 6000 && w.job.crank; i++) stepCrank(w, w.job.crank.window > 0 && r() < 0.02 ? 1 : 0, D); if (w.job.crank) leaveCrank(w); }
while (!w.job.boom && w.time < 9000) go({ x: 62, z: 100 }, 6); log(`debito ${money(w.job.debt)}`);
for (let day = 0; w.time < 4 * 3600 && !w.job.open; day++) {
  const j = w.job; if (j.phase === 'fuga') escape();
  if (j.phase === 'calma' && j.cash > 250 && (j.grades.motore < 2 || j.grades.gomme < 2)) { shop(j.garage, [j.grades.motore <= j.grades.gomme ? 'motore' : 'gomme']); }
  if (j.dents > 60 && j.cash > 40) shop(j.garage, ['ripara']);
  if (j.fuel.heap < RESERVE && j.phase === 'calma') { const was = j.fuel.heap; shop(j.shop, [j.cash >= 20 ? 'pieno' : 'pienoconto']); if (j.fuel.heap > was) { log(`benzina dal ${(was * 100).toFixed(0)}% al ${(j.fuel.heap * 100).toFixed(0)}%, ${(j.driven / 1000).toFixed(1)} km`); fills++; } }
  if (BUSINESS && !j.wash && j.done > 3 && j.cash + j.account >= washPrice(j) * 1.12) { shop(j.bank, ['versa']); if (go(w.city.wash, 3)) { choose(w, 'lavaggio'); if (j.wash) log('autolavaggio comprato'); } rescue(w); }
  if (BUSINESS && j.wash && !j.home && j.cash > homePrice(j) * 1.15) { shop(j.bank, ['versa']); if (go({ x: w.city.home.x, z: w.city.home.z - 3 }, 3)) { choose(w, 'casa'); if (j.home) log('garage comprato'); } rescue(w); }
  if (j.wash && j.till > washFull(j) * 0.7) { if (go(w.city.wash, 3) && nearby(w) === 'lavaggio') choose(w, 'incassa'); }
  if (day % 5 === 4 && ready(j) && j.phase === 'calma' && j.heists < 4) { if (j.cash > 100) { if (j.home) { if (go({ x: w.city.home.x, z: w.city.home.z + 3 }, 3) && nearby(w) === 'casa') choose(w, 'nascondi'); } else shop(j.bank, ['versa']); } steal(); }
  if (j.cash + j.account + j.stash >= toll(j)) { if (j.stash && go({ x: w.city.home.x, z: w.city.home.z + 3 }, 3) && nearby(w) === 'casa') choose(w, 'riprendi'); if (j.account) shop(j.bank, ['tutto']); }
  if (j.cash >= toll(j)) { log('verso il varco'); if (go({ x: w.city.exit.x - 5, z: w.city.exit.z }, 5) && nearby(w) === 'guardia') choose(w, 'corrompi'); continue; }
  parcel(); if (day % 12 === 0) log(`conto ${money(j.account)} divano ${money(j.stash)} presi ${j.caught}, consegne ${j.done}, pezzi ${GEAR_LIST.map((g) => j.grades[g]).join('')}, ammaccature ${j.dents.toFixed(0)}, giri a vuoto ${stuck}, recuperi ${rescues}`);
}
log(`${w.job.done} consegne`); log(w.job.open ? 'cancello aperto' : 'NON È USCITO'); if (w.job.open) { const from = w.time; while (crossing(w) === null && w.time - from < 90) step({ ...chaseControls(w, nav, w.car, { ...w.car.body, x: w.city.exit.x + 40, z: w.city.exit.z, vx: 0, vz: 0 }, false, D) , gas: 0.6, steer: Math.max(-1, Math.min(1, (w.city.exit.z - w.car.body.z) * 0.12 + Math.sin(w.car.body.yaw) * 1.5)) }); log(crossing(w) !== null ? 'fuori' : `non passa: ${w.car.body.x.toFixed(0)},${w.car.body.z.toFixed(0)}`); const s = travel(w, 1), z = createWorld(seedOf(1)); restore(z, s); console.log('secondo quartiere:', z.city.name, money(z.job.cash), 'conto', z.job.account, 'debito', z.job.debt, 'stelle', stars(z.job.rep), JSON.stringify(z.job.grades)); const back = travel(z, 0), y = createWorld(seedOf(0)); restore(y, back); console.log('ritorno:', y.city.name, money(y.job.cash), 'stelle', stars(y.job.rep), 'varco aperto', y.job.open, 'altrove', Object.keys(y.elsewhere).join()); }
console.log(`bravura ${SKILL}: giri a vuoto ${stuck}, recuperi ${rescues}, pieni ${fills}`, JSON.stringify(tally));
