import { describe, expect, it } from 'vitest';
import { IDLE } from '../src/sim/car';
import { seedOf } from '../src/sim/city';
import { choose, nearby, refit, talk } from '../src/sim/job';
import { change } from '../src/sim/missions';
import { begin } from '../src/sim/prologue';
import { parse, restore, save } from '../src/sim/save';
import { openShop } from '../src/sim/shop';
import { bounty, handOver, hook, hookable, ruin, unhook } from '../src/sim/tow';
import { note, short, toll } from '../src/sim/trade';
import { tryTow } from '../src/sim/tryout';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

const go = (w: World, c: Partial<typeof IDLE>, s: number, each?: () => void) => { for (let i = 0; i < s * 120; i++) { stepWorld(w, { ...IDLE, ...c }, { counter: 0.75 }); each?.(); } };
/** Alla guida del fuoristrada recuperato, in un campo vuoto, con una carcassa dietro. */
const field = (city = 0) => { const w = createWorld(seedOf(city)); w.job.city = city; tryTow(w); const h = w.city.wrecks[0]!; Object.assign(w.hero.body, { x: 2000, z: 0, yaw: 0, vx: 0, vz: 0, r: 0 }); Object.assign(h, { x: 1993, z: 0.8, yaw: 0.4, vx: 0, vz: 0, r: 0 }); return { w, h, b: w.hero.body }; };

describe('fuoristrada recuperato', () => {
  it('si compra a pezzi da Bielle, si monta dov’è esploso e si parte senza rottame', () => {
    const w = createWorld(seedOf(0)), j = w.job; Object.assign(j, { runs: true, boom: true, prologue: false, home: true, cash: 850, done: 5 }); Object.assign(w.hero.body, { x: 62, z: 99 }); w.car = w.heap; refit(w); expect(ruin(w)).toBe(true);
    openShop(w, j.garage, 0); j.serve!.slide = 1; choose(w, 'mulo'); for (const p of ['motore', 'ruote', 'impianto'] as const) { j.serve!.step = 'parla'; choose(w, `mulo-${p}`); } expect([j.cash, j.mule.motore, j.mule.ruote, j.mule.impianto]).toEqual([0, 1, 1, 1]); j.serve = null;
    Object.assign(w.heap.body, { x: 66, z: 99, vx: 0, vz: 0 }); w.heap.speed = 0; w.chaser.body.x = -300; expect(nearby(w)).toBe('resti'); expect(talk(w, 'resti').choices[0]!.act).toBe('innesta'); choose(w, 'innesta'); expect(talk(w, 'resti').choices[0]!.act).toBe('resuscita'); choose(w, 'resuscita');
    expect(w.car).toBe(w.hero); expect(ruin(w)).toBe(false); expect(w.heap.body.x).toBeLessThan(-300); const x = w.hero.body.x, z = w.hero.body.z; go(w, { gas: 1 }, 1.5); expect(Math.hypot(w.hero.body.x - x, w.hero.body.z - z)).toBeGreaterThan(3);
    // si salva, si ricarica, si cambia auto in garage e si ritorna
    const s = parse(JSON.stringify(save(w))); if (typeof s === 'string') throw new Error(s); const n = createWorld(seedOf(0)); restore(n, s); expect(n.car).toBe(n.hero); expect(n.job.mule.fatto).toBe(true); expect(ruin(n)).toBe(false); expect(n.heap.body.x).toBeLessThan(-300);
    change(n); expect(n.car).toBe(n.heap); expect(n.hero.body.x).toBeLessThan(-300); const t = parse(JSON.stringify(save(n))); if (typeof t === 'string') throw new Error(t); restore(w, t); expect(w.car).toBe(w.heap); expect(ruin(w)).toBe(false); change(w); expect(w.car).toBe(w.hero);
  });
  it('la voce di prova funziona anche dal prologo e in ogni quartiere', () => {
    for (let c = 0; c < 5; c++) { const w = createWorld(seedOf(c)); w.job.city = c; if (!c) begin(w); tryTow(w); expect(w.car).toBe(w.hero); expect(w.job.prologue).toBe(false); go(w, { gas: 1 }, 1); expect(w.car.speed).toBeGreaterThan(2); expect(typeof parse(JSON.stringify(save(w)))).toBe('object'); }
  });
});
describe('traino', () => {
  it('la berlina non ha il gancio, il fuoristrada sì, e serve arrivarci di coda', () => {
    const { w, b } = field(); expect(hookable(w)).not.toBeNull(); b.yaw = Math.PI; expect(hookable(w)).toBeNull(); b.yaw = 0; w.car = w.heap; expect(hookable(w)).toBeNull();
  });
  it('segue senza staccarsi, pesa in accelerazione e si può mollare in corsa', () => {
    const { w, h, b } = field(), alone = field(); hook(w); go(w, { gas: 1 }, 5); go(alone.w, { gas: 1 }, 5); expect(w.job.tow).not.toBeNull(); expect(w.car.speed).toBeLessThan(alone.w.car.speed * 0.8); expect(w.car.speed).toBeGreaterThan(12);
    let far = 0; for (const c of [{ gas: 0.7, steer: 1 }, { gas: 0.7, steer: -1 }, { gas: 1, handbrake: true, steer: 1 }, { brake: 1 }, { gas: 1 }]) go(w, c, 1.6, () => { far = Math.max(far, Math.hypot(b.x - h.x, b.z - h.z)); }); expect(w.job.tow).not.toBeNull(); expect(far).toBeLessThan(6.2); expect(far).toBeGreaterThan(4);
    unhook(w); go(w, { gas: 1 }, 3); expect(Math.hypot(b.x - h.x, b.z - h.z)).toBeGreaterThan(20); expect(Math.hypot(h.vx, h.vz)).toBeLessThan(0.5);
  });
  it('il carro attrezzi e un caricamento sganciano, e niente impazzisce', () => {
    const { w } = field(); hook(w); rescue(w); expect(w.job.tow).toBeNull(); const q = field(); hook(q.w); const s = parse(JSON.stringify(save(q.w))); if (typeof s === 'string') throw new Error(s); restore(q.w, s); expect(q.w.job.tow).toBeNull();
  });
  it('Bielle paga la distanza dal punto di aggancio, meno se è vuota, e una volta sola', () => {
    const pay = (dist: number, stripped: boolean) => { const { w } = field(), j = w.job, h = j.hulks[0]!, { x, z } = j.garage.bay; if (stripped) j.stripped.push(0); j.tow = { body: h, end: 1, slack: 0, from: { x: x + dist, z } }; Object.assign(w.hero.body, { x, z: z - 8, vx: 0, vz: 0 }); w.car.speed = 0; const n = bounty(w), had = j.cash; handOver(w); expect(j.cash - had).toBe(n); expect(h.x).toBeLessThan(-300); expect(j.stripped).toEqual([0]); handOver(w); expect(j.cash - had).toBe(n); return n; };
    expect(pay(150, false)).toBe(170); expect(pay(20, false)).toBeLessThan(80); expect(pay(150, true)).toBe(100);
  });
});
describe('sportello', () => {
  it('il taglio cresce col quartiere e un tasto preleva giusto quello che manca per la guardia', () => {
    for (const [city, n] of [[0, 100], [1, 500], [2, 1000], [3, 5000], [4, 10000]] as const) {
      const w = createWorld(seedOf(city)), j = w.job; Object.assign(j, { city, runs: true, boom: true, prologue: false, cash: 300, account: toll({ ...j, city }) }); w.car = w.heap; expect(note(j)).toBe(n); openShop(w, j.bank, 0);
      const pick = () => talk(w, 'banca').choices.find((c) => c.act === 'varco'); expect(pick()!.no).toBeUndefined(); choose(w, 'varco'); expect(j.cash).toBe(toll(j)); expect(j.account).toBe(300); expect(pick()).toBeUndefined();
      j.cash = 0; expect(short(j)).toBe(toll(j)); expect(pick()!.no).toMatch(/Mancano/); choose(w, 'varco'); expect(j.cash).toBe(0); j.account = 1e6; choose(w, 'preleva'); expect(j.cash).toBe(n); j.open = true; expect(pick()).toBeUndefined();
    }
  });
});
