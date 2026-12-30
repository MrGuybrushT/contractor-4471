// Il colpo del prologo deve riuscire comunque si guidi. Uso: npx vite-node tools/prova-prologo.ts
import { IDLE, type Controls } from '../src/sim/car';
import { chaseControls, createNav, sees } from '../src/sim/nav';
import { begin, NOWHERE } from '../src/sim/prologue';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

const D = 1 / 120; type Way = (w: World, i: number) => Controls;
const drive = (top: number, to = (_: World): { x: number; z: number } => NOWHERE): Way => { let nav: ReturnType<typeof createNav> | null = null; return (w) => { nav ??= createNav(w); nav.top = top; return chaseControls(w, nav, w.car, { ...w.car.body, ...to(w), vx: 0, vz: 0 }, false, D); }; };
const tour = (k: number) => { let n = k; return (w: World) => { const l = w.city.plan!.nodes, p = () => { const [x, z] = l[(n * 7 + 1) % l.length]!; return { x, z }; }; if (Math.hypot(p().x - w.car.body.x, p().z - w.car.body.z) < 12) n++; return p(); }; };
const cases: [string, Way][] = [
  ['fermo', () => ({ ...IDLE, handbrake: true })], ['retromarcia', () => ({ ...IDLE, brake: 0.7 })], ['retro sterzando', (_, i) => ({ ...IDLE, brake: 0.8, steer: Math.sin(i / 300) })], ['a tavoletta dritto', () => ({ ...IDLE, gas: 1 })], ['in tondo', () => ({ ...IDLE, gas: 0.6, steer: 1 })], ['a caso', (_, i) => ({ steer: Math.sin(i / 90) * Math.cos(i / 47), gas: Math.sin(i / 400) > -0.5 ? 1 : 0, brake: Math.sin(i / 400) > -0.5 ? 0 : 1, handbrake: i % 900 > 830 })],
  ['piano', drive(6)], ['normale', drive(14)], ['veloce', drive(28)], ['frena quando arrivano', (() => { const d = drive(20); return (w: World, i: number) => (w.raid.phase === 'attesa' ? d(w, i) : { ...IDLE, brake: w.car.speed > 0.6 ? 1 : 0, handbrake: true }); })()], ...[1, 2, 3, 4, 5, 6].map((k): [string, Way] => [`giro ${k}`, drive(10 + k * 3, tour(k))]),
];
let bad = 0;
for (const [name, way] of cases) {
  const w = createWorld(7); begin(w); const at: Record<string, number> = {}; let was = w.raid.phase, gone = '', dark = 0, view = 0, pass = 0, ahead = '', hit = 0, i = 0;
  for (; i < 150 * 120 && (w.raid.phase !== 'finita' || w.job.crank); i++) {
    const before = { x: w.mark.body.x, z: w.mark.body.z };
    stepWorld(w, way(w, i), { counter: 0.75 }, D); for (const e of w.events) if (e.kind === 'crash' && w.raid.phase !== 'attesa' && Math.hypot(e.x - w.mark.body.x, e.z - w.mark.body.z) < 3 && Math.hypot(e.x - w.car.body.x, e.z - w.car.body.z) < 3) hit = Math.max(hit, e.speed); w.events.length = w.notices.length = 0;
    if (w.job.crank) dark += D; if (w.raid.phase !== was) { was = w.raid.phase; at[was] = w.time; if (was === 'finita') { const me = w.car.body; gone = `spariti a ${Math.hypot(before.x - me.x, before.z - me.z).toFixed(0)} m${sees(w, before.x, before.z, me.x, me.z) ? ' IN VISTA' : ''}`; } } const b = w.car.body, m = w.mark.body, dx = m.x - b.x, dz = m.z - b.z, l = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw), t = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw), far = Math.hypot(l, t);
    // la portiera si legge se l'auto è davanti agli occhi, vicina e di sbieco
    if ((was === 'teso' || was === 'fuga') && l > 1.5 && Math.abs(Math.atan2(t, l)) < 0.85 && far < 14 && sees(w, b.x, b.z, m.x, m.z)) view += D; if (was === 'teso' && l > 0 && l < 7.5) pass += D;
    if (was === 'fuga' && !ahead) { const h = w.job.hole!, x = h.x - b.x, z = h.z - b.z; ahead = `buco a ${Math.hypot(x, z).toFixed(0)} m, ${Math.round((Math.atan2(x * Math.sin(b.yaw) + z * Math.cos(b.yaw), x * Math.cos(b.yaw) - z * Math.sin(b.yaw)) * 180) / Math.PI)}°`; } if (w.car.speed < 0.3 && name.startsWith('giro') && i % 1200 === 1199) rescue(w);
  }
  const ok = !!w.job.hole && w.raid.phase === 'finita' && !w.job.crank && !gone.includes('VISTA'); if (!ok) bad++; console.log(`${ok ? 'sì' : 'NO'}  ${name.padEnd(22)} arrivo ${at.dietro?.toFixed(0)} gancio +${(at.gancio! - at.dietro!).toFixed(1)} strappo +${(at.fuga! - at.gancio!).toFixed(1)} via +${(at.finita! - at.fuga!).toFixed(1)}  ${gone}, motore spento ${dark.toFixed(0)} s, in vista ${view.toFixed(1)} s, sorpasso ${pass.toFixed(1)} s, urto ${hit.toFixed(1)}  ${ahead}`);
}
console.log(bad ? `FALLITI ${bad}` : 'riesce sempre'); process.exit(bad ? 1 : 0);
