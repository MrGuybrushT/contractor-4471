import { describe, expect, it } from 'vitest';
import { IDLE } from '../src/sim/car';
import { seedOf } from '../src/sim/city';
import { fire, gripPrice, guardDrive, haul, hot, ripe, SAFES } from '../src/sim/claw';
import { boss } from '../src/sim/fence';
import { choose, talk } from '../src/sim/job';
import { dress, set, type Kind } from '../src/sim/missions';
import { goal } from '../src/sim/phone';
import { canSave, parse, restore, save } from '../src/sim/save';
import { accept, money, rate, refresh } from '../src/sim/trade';
import { tryClaw, tryTow } from '../src/sim/tryout';
import { AGAIN } from '../src/sim/ward';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const go = (w: World, c: Partial<typeof IDLE>, s: number) => { for (let i = 0; i < s * 120; i++) stepWorld(w, { ...IDLE, ...c }, { counter: 0.75 }); };
/** Sul fuoristrada nel terzo quartiere, dietro alla preda, su una strada libera. */
function chase(kind: Kind) {
  const w = createWorld(seedOf(2)), j = w.job; j.city = 2; tryClaw(w); j.cash = 0; j.told.push('s-fattura', 's-indirizzo'); j.offers = [dress(w, { from: 1, to: 3, cargo: 'x', pay: 100, limit: 50, house: false }, kind)]; expect(accept(w, 0)).toBe(true); go(w, { handbrake: true }, 2.2); const c = j.claw!; expect(c.phase).toBe('canna'); expect(c.mode).toBe(kind);
  const p = w.city.roads!(150, 120, 1e9)!, k = Math.cos(p.yaw), s = Math.sin(p.yaw), b = w.hero.body, m = w.mark.body; w.loose = w.loose.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) > 60);
  const phase = () => c.phase as string, line = () => { set(w, w.mark, p.x + k * 10, p.z - s * 10, p.yaw); Object.assign(b, { x: p.x, z: p.z, yaw: p.yaw, vx: k * 11, vz: -s * 11, r: 0 }); Object.assign(m, { vx: k * 11, vz: -s * 11 }); };
  /** Aggancia e tira finché non cede. */
  const tear = () => { line(); c.phase = 'canna'; expect(ripe(w)).toBe(true); fire(w); go(w, { gas: 0.4 }, 0.4); for (let i = 0; i < 10 && phase() === 'teso'; i++) go(w, { brake: 1 }, 0.5); expect(phase()).toBe('terra'); c.t = 1; };
  const grab = () => { Object.assign(b, { x: c.crate.x, z: c.crate.z, vx: 0, vz: 0 }); w.hero.speed = 0; go(w, {}, 0.02); };
  return { w, j, c, b, tear, grab };
}
describe('gancio', () => {
  it('lo vendono gli Sbrega, solo a chi ha un fuoristrada suo, e viaggia con la partita', () => {
    const w = createWorld(seedOf(2)), j = w.job; j.city = 2; tryTow(w); const pick = () => talk(w, 'attilio').choices.find((q) => q.act === 'argano'); j.cash = 0; expect(pick()!.no).toMatch(/Contanti/); j.cash = gripPrice(w); expect(pick()!.no).toBeUndefined(); choose(w, 'argano'); expect(j.grip).toBe(true); expect(j.cash).toBe(0); expect(pick()).toBeUndefined();
    expect(j.offers.some((o) => o.kind === 'blindato')).toBe(true); const r = parse(JSON.stringify(save(w))); if (typeof r === 'string') throw new Error(r); const z = createWorld(seedOf(2)); restore(z, r); expect(z.job.grip).toBe(true);
  });
  it('senza gancio, o prima del terzo quartiere, quei lavori non arrivano', () => { for (const city of [0, 1, 2]) { const w = createWorld(seedOf(city)), j = w.job; j.city = city; tryTow(w); j.deals = 5; if (city < 2) j.grip = true; for (let i = 0; i < 15; i++) { refresh(w); expect(j.offers.some((o) => o.kind === 'blindato' || o.kind === 'sabota')).toBe(false); } } });
});
describe('sabotaggio', () => {
  it('si paga il buco, non il pacco, e l’auto del corriere torna fra le carcasse', () => {
    const { w, j, b, tear } = chase('sabota'), pay = j.contract!.pay, rep = j.rep; j.ward.gone = [[0, 3]]; tear(); b.x += 2000; go(w, {}, 0.1); w.job.claw!.t = 3; go(w, {}, 0.1); expect(j.contract).toBeNull(); expect(j.cash).toBe(pay); expect(j.rep).toBe(rep - 20); expect(j.hole).not.toBeNull(); expect(j.ward.gone[0]![1]).toBeGreaterThan(AGAIN - 20);
  });
  it('raccoglierlo fa saltare il lavoro, ma il pacco resta', () => { const { w, j, c, tear, grab } = chase('sabota'); tear(); grab(); expect(j.contract).toBeNull(); expect(c.phase).toBe('bordo'); expect(canSave(w)).toBe(false); });
});
describe('rapina', () => {
  it('la scorta segue il blindato e si sveglia al primo aggancio', () => { const { w, c, tear } = chase('blindato'); expect(w.guards.every((g) => g.body.x > -300)).toBe(true); expect(c.alert).toBe(-1); expect(guardDrive(w, 0, 0.01)).not.toBeNull(); tear(); expect(c.alert).toBeGreaterThan(0); expect(hot(w)).toBe(true); expect(accept(w, 0)).toBe(false); });
  it('ogni cassaforte pesa, più di tre non ce ne sono', () => {
    const { w, j, c, tear, grab } = chase('blindato'), m0 = w.hero.spec.mass, p0 = w.hero.spec.power; for (let n = 1; n <= SAFES; n++) { tear(); for (const g of w.guards) g.body.x = 900; grab(); for (const g of c.guards) Object.assign(g, { hidden: -99, out: false }); c.alert = 1; go(w, {}, 0.05); expect(haul(w)).toBe(n); expect(w.hero.spec.mass).toBe(m0 + 220 * n); } expect(w.hero.spec.power).toBeLessThan(p0 * 0.6); expect(ripe(w)).toBe(false); expect(goal(j)).toContain('3 su 3');
  });
  it('seminate le due scorte si incassa: tutto in garage, il settanta per cento dagli Sbrega', () => {
    for (const home of [true, false]) {
      const { w, j, b, tear, grab } = chase('blindato'), each = j.contract!.pay, rep = j.rep; tear(); for (const g of w.guards) g.body.x = 900; grab(); b.x += 3000; go(w, {}, 5); expect(j.contract!.stage).toBe('consegna'); expect(hot(w)).toBe(false); expect(canSave(w)).toBe(true); j.home = home; expect(goal(j)).toContain(home ? 'garage' : boss(j).name);
      const at = home ? { x: w.city.home.x, z: w.city.home.z + 4.4 } : { x: w.chaser.body.x + 4, z: w.chaser.body.z }; Object.assign(b, at, { vx: 0, vz: 0 }); w.hero.speed = 0; go(w, { handbrake: true }, 0.05); expect(j.contract).toBeNull(); expect(money(j.cash)).toBe(money(each * (home ? 1 : 0.7))); expect(j.rep).toBe(rep - 20); go(w, { handbrake: true }, 0.05); expect(haul(w)).toBe(0); expect(w.hero.spec.mass).toBe(1500);
    }
  });
  it('fermarsi con la scorta addosso costa le casseforti, non i contanti', () => { const { w, j, b, tear, grab } = chase('blindato'); tear(); grab(); j.cash = 777; for (let i = 0; i < 40 && j.contract; i++) { w.guards.forEach((g, k) => set(w, g, b.x + (k ? -5 : 5), b.z, 0)); Object.assign(b, { vx: 0, vz: 0 }); go(w, { handbrake: true }, 0.1); } expect(j.contract).toBeNull(); expect(j.cash).toBe(777); });
  it('vale quanto promette la cifra sul telefono', () => { const { j } = chase('blindato'); expect(j.contract!.pay).toBe(400 * rate(j)); });
});
