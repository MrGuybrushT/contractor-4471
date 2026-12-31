import { describe, expect, it } from 'vitest';
import { found } from '../src/sim/business';
import { IDLE } from '../src/sim/car';
import { seedOf } from '../src/sim/city';
import { glare, DAY } from '../src/sim/clock';
import { level, rads, refuel } from '../src/sim/fuel';
import { choose, laugh, LOST_AFTER, patience, refit, swap, talk, twitch } from '../src/sim/job';
import { build } from '../src/sim/phone';
import { DOSE, DOSES, LAUGH } from '../src/sim/parts';
import { parse, save } from '../src/sim/save';
import { createWorld, stepWorld, type World } from '../src/sim/world';
import { bubble, styleOf, towed } from '../src/ui/cluster';

const go = (w: World, c: Partial<typeof IDLE>, s: number) => { for (let i = 0; i < s * 120; i++) stepWorld(w, { ...IDLE, ...c }, { counter: 0.75 }); };
/** Rottame nel terzo quartiere, in mezzo a una strada libera. */
function third(x: Partial<World['job']['extras']> = {}): World {
  const w = createWorld(seedOf(2)), j = w.job; Object.assign(j, { city: 2, runs: true, boom: true, prologue: false, escapes: 1, done: 5, cash: 5000 }); j.told.push('strada'); j.post.length = 0; swap(w); Object.assign(j.extras, x); j.gas = x.gas ? 1 : 0; j.grades.motore = 3; refit(w);
  const p = w.city.roads!(150, 120, 1e9)!; Object.assign(w.car.body, { x: p.x, z: p.z, yaw: p.yaw, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; return w;
}
describe('protossido', () => {
  it('quattro dosi, tre secondi ciascuna, e la spinta si sente', () => {
    const run = (on: boolean) => { const w = third({ gas: true }); if (on) laugh(w); go(w, { gas: 1 }, 2.5); return w.car.speed; }; expect(run(true)).toBeGreaterThan(run(false) * 1.08);
    const w = third({ gas: true }), base = w.heap.spec.power; for (let i = 0; i < DOSES; i++) { expect(laugh(w)).toBe(true); go(w, {}, DOSE + 0.1); } expect(w.job.gas).toBeCloseTo(0); laugh(w); expect(w.job.giggle).toBe(0); expect(w.heap.spec.power).toBeCloseTo(base);
  });
  it('una dose alla volta, solo sul rottame e solo se c’è', () => { const w = third({ gas: true }); laugh(w); laugh(w); expect(w.job.gas).toBe(1 - 1 / DOSES); expect(laugh(third())).toBe(false); const h = third({ gas: true }); swap(h); expect(laugh(h)).toBe(false); });
  it('innervosisce lo sterzo e non esce dai limiti', () => { const w = third({ gas: true }), c = { ...IDLE, steer: 1 }; expect(twitch(w, c, 0.01)).toBe(c); laugh(w); const s = Array.from({ length: 60 }, () => { w.time += 0.01; return twitch(w, IDLE, 0.01).steer; }); expect(Math.max(...s)).toBeGreaterThan(0.05); expect(Math.min(...s)).toBeLessThan(-0.05); expect(Math.max(...s)).toBeLessThan(2 * LAUGH.twitch); expect(twitch(w, c, 0.01).steer).toBeLessThanOrEqual(1); });
});
describe('reattore a scorie', () => {
  it('non beve e non si rifornisce', () => { const w = third({ reattore: true }), f = (w.job.fuel.heap = 0.5); go(w, { gas: 1 }, 3); expect(w.job.fuel.heap).toBe(f); expect(level(w)).toBe(1); refuel(w, 'cash'); expect(w.job.cash).toBe(5000); w.job.fuel.heap = 0; expect(level(w)).toBe(1); });
  it('si vede di notte anche a fari spenti, e la scia dura di più', () => { const w = third({ reattore: true }), n = third(); for (const q of [w, n]) { q.job.sun = DAY + 200; q.job.lights = false; } expect(glare(w)).toBeGreaterThan(1); expect(glare(n)).toBeLessThan(1); expect(patience(w)).toBeGreaterThan(LOST_AFTER); expect(patience(n)).toBe(LOST_AFTER); });
  it('ticchetta di più se l’auto è ammaccata', () => { const w = third({ reattore: true }), a = rads(w); w.job.dents = 90; expect(rads(w)).toBeGreaterThan(a + 0.3); expect(rads(third())).toBe(0); });
});
describe('campanella dei freni da tram', () => {
  it('suona frenando forte, una volta ogni tanto, e solo con quelli', () => { const rings = (freni: number) => { const w = third(), b = w.car.body; w.job.grades.freni = freni; refit(w); Object.assign(b, { vx: Math.cos(b.yaw) * 20, vz: -Math.sin(b.yaw) * 20 }); w.car.speed = 20; go(w, { brake: 1 }, 1); return w.notices.filter((n) => n.kind === 'campana').length; }; expect(rings(3)).toBe(1); expect(rings(2)).toBe(0); });
});
describe('pezzi unici, vendita e salvataggio', () => {
  it('da Bielle non si comprano: si ricarica solo la bombola', () => { const w = third(); choose(w, 'gas'); choose(w, 'reattore'); expect(w.job.extras.gas || w.job.extras.reattore).toBe(false); expect(build(w)!.next).not.toMatch(/\$0/); expect(build(w)!.extras).toHaveLength(5); w.job.extras.gas = true; expect(build(w)!.extras).toHaveLength(6); void talk; void found; });
  it('una partita senza i campi nuovi si apre ancora', () => { const s = JSON.parse(JSON.stringify(save(third()))); delete s.job.gas; delete s.job.extras.gas; delete s.job.extras.reattore; const r = parse(JSON.stringify(s)); if (typeof r === 'string') throw new Error(r); expect(r.job.extras.reattore).toBe(false); expect(r.job.gas).toBe(0); });
});
describe('un cruscotto per mezzo', () => {
  it('ognuno il suo, e le auto degli altri restano di serie', () => { const w = third(); expect(styleOf(w)).toBe('rottame'); swap(w); expect(styleOf(w)).toBe('camion'); w.job.contract = { from: 0, to: 0, cargo: '', pay: 1, limit: 0, house: false, kind: 'rientro', stage: 'consegna', left: 0, hits: 0 }; expect(styleOf(w)).toBe('serie'); w.job.contract.kind = 'carro'; expect(styleOf(w)).toBe('carro'); });
  it('la livella va verso l’interno della curva; il traino pesa quanto la carcassa', () => { const w = third(); w.car.speed = 15; w.car.body.r = 0.4; expect(bubble(w)).toBeLessThan(0); w.car.body.r = 0; expect(bubble(w)).toBeCloseTo(0); expect(towed(w)).toBe(0); w.job.tow = { body: { ...w.job.hulks[0]!, invMass: 1 / 1050 }, end: 1, slack: 0, from: { x: 0, z: 0 } }; expect(towed(w)).toBe(1050); });
});
