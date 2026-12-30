import { describe, expect, it } from 'vitest';
import { box, contact } from '../src/sim/body';
import { IDLE, OFFROADER, SEDAN, createCar, stepCar } from '../src/sim/car';
import { choose, nearby, PRICE, talk, target } from '../src/sim/job';
import { goal } from '../src/sim/phone';
import { parse, restore, save } from '../src/sim/save';
import { openShop } from '../src/sim/shop';
import { accept, ADDRESSES, DEBT, esteem, fence, FEE, giveUp, knock, money, net, pay, worth } from '../src/sim/trade';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const help = { counter: 0.75 }, wait = (w: World, s: number) => { for (let i = 0; i < s * 120; i++) stepWorld(w, { ...IDLE, handbrake: true }, help); };
const go = (w: World) => { const t = target(w.job)!; Object.assign(w.car.body, { x: t.x, z: t.z - 4.5, yaw: 0, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; };
const work = () => { const w = createWorld(7); w.job.debt = DEBT; wait(w, 0.1); return w; };
const loaded = (i = 0) => { const w = work(); accept(w, i); go(w); choose(w, 'carica'); return w; };

describe('consegne', () => {
  it('indirizzi e banca stanno in posti liberi, davanti alla strada, e ci si arriva in auto', () => {
    const w = createWorld(7), { stops, bank } = w.job; expect(stops).toHaveLength(ADDRESSES.length);
    for (const s of stops) { const post = box(s.x, s.z, 0.4, 0.2); expect(w.near(s.x, s.z).filter((o) => contact(post, o))).toHaveLength(1); const r = w.city.roads!(s.x, s.z)!; expect(r.d, s.name).toBeLessThan(8); Object.assign(w.car.body, { x: r.x, z: r.z, yaw: r.yaw }); expect(w.near(r.x, r.z).filter((o) => contact(w.car.body, o)), s.name).toHaveLength(0); expect(w.loose.filter((o) => contact(w.car.body, o)), s.name).toHaveLength(0); }
    for (const dx of [-3, 0, 3]) { Object.assign(w.car.body, { ...bank.bay, x: bank.bay.x + dx }); expect(w.near(bank.bay.x, bank.bay.z).filter((o) => contact(w.car.body, o))).toHaveLength(0); expect(w.loose.filter((o) => contact(w.car.body, o))).toHaveLength(0); }
  });
  it('si accetta, si ritira e si consegna: contanti interi, conto meno la trattenuta', () => {
    for (const how of ['contanti', 'conto'] as const) {
      const w = work(); expect(w.job.offers).toHaveLength(3); accept(w, 0); expect(goal(w.job)).toMatch(/^Ritira/); go(w); expect(nearby(w)).toBe('sosta'); choose(w, 'carica');
      const pay0 = w.job.contract!.pay; expect(goal(w.job)).toMatch(/^Consegna/); expect(nearby(w)).not.toBe('sosta'); go(w); expect(nearby(w)).toBe('sosta'); expect(talk(w, 'sosta').choices).toHaveLength(3); choose(w, how);
      expect(w.job.cash - 100).toBe(how === 'contanti' ? pay0 : 0); expect(w.job.account).toBe(how === 'conto' ? net(pay0) : 0); expect(w.job.contract).toBeNull(); expect(w.job.offers).toHaveLength(3); expect(w.job.rep).toBe(60);
    }
  });
  it('ritardo e botte si pagano, ma mai sotto un quarto', () => {
    const w = loaded(), c = w.job.contract!, full = worth(c); knock(w); knock(w); expect(worth(c)).toBeLessThan(full); for (let i = 0; i < 20; i++) knock(w); expect(worth(c)).toBeGreaterThanOrEqual(full / 2 - 5);
    wait(w, c.limit + 1); expect(c.left).toBeLessThan(0); expect(worth(c)).toBeGreaterThanOrEqual(full / 4 - 5); expect(goal(w.job)).toMatch(/ritardo/);
  });
  it('fregare il pacco rende di più e chiude le porte; Mezzavita un lavoro lo dà sempre', () => {
    const w = loaded(), v = fence(w.job.contract!); expect(v).toBeGreaterThan(w.job.contract!.pay); expect(talk(w, 'ines').choices.some((c) => c.act === 'vendi')).toBe(true);
    choose(w, 'vendi'); expect(w.job.contract).not.toBeNull(); openShop(w, w.job.shop, PRICE); choose(w, 'vendi'); expect(w.job.cash).toBe(100 + v); expect(w.job.rep).toBe(40);
    for (let i = 0; i < 9; i++) esteem(w.job, -1); expect(w.job.rep).toBe(0); w.job.offers = []; wait(w, 0.1); expect(w.job.offers[0]!.house).toBe(true);
  });
  it('si rinuncia solo prima di caricare', () => { const w = loaded(); giveUp(w); expect(w.job.contract).not.toBeNull(); const z = work(); accept(z, 1); giveUp(z); expect(z.job.contract).toBeNull(); expect(z.job.offers.length).toBeGreaterThan(0); });
});

describe('banca', () => {
  it('allo sportello si paga in contanti, dal telefono con commissione', () => {
    const w = work(), j = w.job; Object.assign(w.car.body, { ...j.bank.bay, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; expect(nearby(w)).toBe('banca'); openShop(w, j.bank, 0);
    j.cash = 250; choose(w, 'rata'); expect([j.cash, j.debt]).toEqual([150, DEBT - 100]); choose(w, 'versa'); expect([j.cash, j.account]).toEqual([0, 135]); choose(w, 'preleva'); expect([j.cash, j.account]).toEqual([100, 35]);
    pay(w, 'account', 100); expect([j.account, j.debt]).toEqual([0, DEBT - 130]); expect(pay(w, 'account', 100)).toBe(0); expect(FEE).toBe(5);
    j.cash = 9000; expect(talk(w, 'banca').choices.some((c) => c.act === 'salda')).toBe(false); j.cash = DEBT; choose(w, 'salda'); expect(j.debt).toBe(0); expect(j.cash).toBe(130); wait(w, 6); expect(j.mail[0]!.text).toMatch(/estinto/); expect(talk(w, 'banca').choices.find((c) => c.act === 'rata')!.no).toBeTruthy();
  });
  it('debito fisso: da soli i soldi non si muovono, nemmeno dopo ore', () => {
    const w = work(), j = w.job; j.cash = 500; j.account = 400; for (let k = 1; k < 20; k++) { w.time = k * 300; wait(w, 0.1); }
    expect([j.cash, j.account, j.debt]).toEqual([500, 400, DEBT]); expect(j.mail.some((m) => /relev/.test(m.text))).toBe(false);
  });
  it('una partita salvata quando Mezzavita si serviva da sola si carica, e non perde più niente', () => {
    const w = work(); w.job.account = 320; w.job.debt = 3920; const s = JSON.parse(JSON.stringify(save(w))) as Record<string, any>; Object.assign(s.job, { levy: 600, paid: 310 }); s.time = 599;
    const r = parse(JSON.stringify(s)); if (typeof r === 'string') throw new Error(r); const z = createWorld(7); restore(z, r); wait(z, 5); expect([z.job.account, z.job.debt]).toEqual([320, 3920]); expect(save(z).job).not.toHaveProperty('levy');
  });
  it('gli importi si leggono', () => { expect([0, 90, 1000, 4000, 1234567].map(money)).toEqual(['$0', '$90', '$1.000', '$4.000', '$1.234.567']); });
  it('Attilio, dal secondo furto in poi, si prende un terzo dei contanti; il conto no', () => {
    for (const n of [0, 2]) { const w = work(), a = w.job.places.attilio; w.job.escapes = w.job.heists = n; w.job.runs = n > 0; w.job.cash = 90; w.job.account = 90; Object.assign(w.car.body, { x: a.x, z: a.z - 4.5, vx: 0, vz: 0, r: 0 }); choose(w, 'ruba'); for (let i = 0; i < 25 * 120 && !w.job.caught; i++) { w.car.speed = 0; stepWorld(w, IDLE, help); } expect(w.job.caught).toBe(1); expect(w.job.cash).toBe(n ? 60 : 90); expect(w.job.account).toBe(90); }
  });
  it('un lavoro in corso si salva e si riprende; un salvataggio senza banca parte col debito nuovo', () => {
    const w = loaded(), s = JSON.parse(JSON.stringify(save(w))) as Record<string, any>, z = createWorld(7), r = parse(JSON.stringify(s)); if (typeof r === 'string') throw new Error(r); restore(z, r); expect(z.job.contract).toEqual(w.job.contract); expect(target(z.job)!.name).toBe(target(w.job)!.name);
    const bad = structuredClone(s); bad.job.contract.to = 99; expect(parse(JSON.stringify(bad))).toMatch(/rovinato/);
    for (const k of ['account', 'debt', 'rep', 'offers', 'contract', 'round', 'done']) delete s.job[k]; const o = parse(JSON.stringify(s)); expect(typeof o === 'object' && o.job.debt).toBe(0);
  });
});

describe('auto ferma', () => {
  it('sterzando da fermi girano le ruote, non l’auto', () => {
    for (const spec of [OFFROADER, SEDAN]) for (const handbrake of [false, true]) { const c = createCar(spec, 0, 0, 0); for (let i = 0; i < 360; i++) stepCar(c, { ...IDLE, steer: 1, handbrake }, help, () => 0, 1 / 120); expect(Math.abs(c.steer)).toBeGreaterThan(0.4); expect(Math.abs(c.body.yaw)).toBeLessThan(0.002); expect(Math.hypot(c.body.x, c.body.z)).toBeLessThan(0.01); }
  });
  it('a passo d’uomo gira dalla parte giusta, avanti e in retro', () => {
    for (const [c0, sign] of [[{ gas: 0.25 }, -1], [{ brake: 0.4 }, 1]] as const) { const c = createCar(OFFROADER, 0, 0, 0); for (let i = 0; i < 60; i++) stepCar(c, { ...IDLE, ...c0, steer: 1 }, help, () => 0, 1 / 120); expect(Math.sign(c.body.yaw)).toBe(sign); }
  });
});
