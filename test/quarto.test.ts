import { describe, expect, it } from 'vitest';
import { createBerto } from './aiuti';
import { found, SPARE, strayed } from '../src/sim/business';
import { IDLE, SEDAN } from '../src/sim/car';
import { freight, HEARSE, hearsing } from '../src/sim/carro';
import { seedOf } from '../src/sim/city';
import { choose, refit, swap, talk } from '../src/sim/job';
import { meter, set } from '../src/sim/missions';
import { heapSpec } from '../src/sim/parts';
import { ASKED, DENT, dividend, HEADS, LEAST, QUOTA, sign, strike, torn } from '../src/sim/patto';
import { parse, restore, save } from '../src/sim/save';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const go = (w: World, c: Partial<typeof IDLE>, s: number) => { for (let i = 0; i < s * 120; i++) stepWorld(w, { ...IDLE, ...c }, { counter: 0.75 }); };
/** Nel quarto quartiere, col rottame, accanto al Cavaliere. */
function fourth(): World {
  const w = createWorld(seedOf(3)), j = w.job; Object.assign(j, { city: 3, runs: true, boom: true, prologue: false, escapes: 1, done: 5, cash: 0 }); j.told.push('strada'); j.post.length = 0; swap(w); refit(w); Object.assign(w.hero.body, { x: -400, z: -400 }); w.loose = w.loose.filter((b) => b.x > -300);
  const c = w.chaser.body; Object.assign(w.car.body, { x: c.x + 3.4 * Math.sin(c.yaw), z: c.z + 3.4 * Math.cos(c.yaw), yaw: c.yaw, vx: 0, vz: 0 }); go(w, { handbrake: true }, 0.2); j.contract = null; return w;
}
const move = (w: World, p: { x: number; z: number }) => { Object.assign(w.car.body, { x: p.x, z: p.z, vx: 0, vz: 0, r: 0 }); w.car.speed = 0; };
/** Un controllo a pochi metri, su strada libera, e il carro alla velocità chiesta. */
function watched(speed: number, s: number): World {
  const w = fourth(); choose(w, 'carro'); const p = w.city.roads!(150, 120, 1e9)!, k = Math.cos(p.yaw), q = -Math.sin(p.yaw);
  for (let i = 0; i < s * 120 && w.job.phase === 'calma'; i++) { move(w, p); Object.assign(w.car.body, { yaw: p.yaw, vx: k * speed, vz: q * speed }); set(w, w.mark, p.x + k * 14, p.z + q * 14, p.yaw); stepWorld(w, IDLE, { counter: 0.75 }); } return w;
}

describe('freni del rottame', () => {
  const g = { motore: 3, gomme: 0, ammortizzatori: 0, freni: 0 }, x = { turbo: false, rollbar: false, grate: false, davanti: false, dietro: false, gas: false, reattore: false };
  it('di serie la guida non cambia; ogni gradino frena di più', () => { const b = [0, 1, 2, 3].map((freni) => heapSpec({ ...g, freni }, x, 0).brake); expect(b[0]).toBe(SEDAN.brake); expect(b).toEqual([...b].sort((p, q) => p - q)); expect(new Set(b).size).toBe(4); });
  it('col V8 lo spazio di frenata si accorcia davvero', () => {
    const stop = (freni: number) => { const w = fourth(), p = w.city.roads!(150, 120, 1e9)!; w.job.grades = { ...g, freni }; refit(w); move(w, p); Object.assign(w.car.body, { yaw: p.yaw, vx: Math.cos(p.yaw) * 24, vz: -Math.sin(p.yaw) * 24 }); let d = 0; for (let i = 0; i < 1200; i++) { stepWorld(w, { ...IDLE, brake: 1 }, { counter: 0.75 }); if (w.car.speed < 1) break; d += w.car.speed / 120; } return d; };
    const l = [0, 2, 3].map(stop); expect(l[1]).toBeLessThan(l[0]! * 0.85); expect(l[2]).toBeLessThan(l[1]!);
  });
});
describe('carro funebre', () => {
  it('tre carichi, si consegna, si restituisce e si riparte col rottame', () => {
    const w = fourth(), j = w.job; expect(talk(w, 'attilio').choices[0]!.act).toBe('carro'); choose(w, 'carro'); expect(hearsing(w)).toBe(true); go(w, {}, 0.1); expect(w.hero.spec.mass).toBe(HEARSE.mass); const tour = [...j.contract!.tour!]; expect(new Set(tour).size).toBe(3);
    const r = parse(JSON.stringify(save(w))); if (typeof r === 'string') throw new Error(r); const z = createWorld(seedOf(3)); restore(z, r); expect(hearsing(z)).toBe(true); expect(z.job.contract!.tour).toEqual(tour);
    for (const i of tour) { move(w, j.stops[i]!); go(w, { handbrake: true }, 0.1); choose(w, 'scarica'); } expect(j.cash).toBe(3 * freight(j)); expect(j.contract!.tour).toEqual([]); const c = w.chaser.body; move(w, { x: c.x + 3.4 * Math.sin(c.yaw), z: c.z + 3.4 * Math.cos(c.yaw) }); go(w, { handbrake: true }, 0.1); choose(w, 'rendi'); expect(j.contract).toBeNull(); expect(w.car).toBe(w.heap); expect(j.cash).toBe(3 * freight(j)); go(w, {}, 0.1); expect(w.hero.spec.mass).not.toBe(HEARSE.mass);
  });
  it('sotto i 45 lo guardano e basta; correndo la copertura salta', () => { expect(watched(11.5, 8).job.phase).toBe('calma'); const w = watched(22, 8); expect(w.job.phase).toBe('fuga'); expect(w.car).toBe(w.hero); });
  it('la barra dice la verità, di giorno e di notte', () => { const w = watched(11.5, 0.1); expect(meter(w)).toMatchObject({ text: 'Ti guardano', bad: false }); w.job.sun = 1350; expect(meter(w)!.text).toMatch(/Di notte/); expect(meter(w)!.bad).toBe(true); });
});
describe('patto', () => {
  const torn_ = () => { const w = fourth(); w.job.debt = 0; w.job.told.push('p-offerta'); return w; };
  it('si sceglie una volta sola, e solo senza debiti', () => { const w = torn_(); w.job.debt = 1; expect(torn(w.job)).toBe(false); w.job.debt = 0; expect(torn(w.job)).toBe(true); sign(w, 'riposo'); sign(w, 'socio'); expect(w.job.pact.side).toBe('riposo'); });
  it('col Cavaliere il prezzo scende, fino a un certo punto', () => { const w = torn_(); strike(w, 'cassaforte'); expect(w.job.pact.price).toBe(ASKED); sign(w, 'riposo'); strike(w, 'cassaforte', 2); expect(w.job.pact.price).toBe(ASKED - 2 * DENT.cassaforte); strike(w, 'corriere', 500); expect(w.job.pact.price).toBe(LEAST); });
  it('da socio ogni lavoro rende, scava un buco e fa squillare il telefono', () => { const w = torn_(), j = w.job; dividend(w); expect(j.account).toBe(0); sign(w, 'socio'); const had = j.account, old = j.hole; dividend(w); expect(j.account - had).toBe(QUOTA * HEADS); expect(j.hole).not.toEqual(old); strike(w, 'cassaforte'); expect(j.pact.price).toBe(ASKED); const r = parse(JSON.stringify(save(w))); if (typeof r === 'string') throw new Error(r); expect(r.job.pact).toEqual(j.pact); });
});
describe('autonoleggio', () => {
  it('ogni tanto un cliente si tiene Berto: si va a riprenderlo, e parla', () => { const w = createBerto(fourth()), j = w.job; expect(strayed(j)).toBe(true); expect(found(j)).toBeNull(); expect(j.spare).toBeGreaterThanOrEqual(SPARE); choose(w, 'recupera'); expect(j.contract?.kind).toBe('rientro'); move(w, { x: w.hero.body.x + 3, z: w.hero.body.z }); go(w, { handbrake: true }, 0.2); choose(w, 'furto'); expect(w.car).toBe(w.hero); const said: string[] = []; for (let i = 0; i < 20 * 120; i++) { stepWorld(w, { ...IDLE, handbrake: true }, { counter: 0.75 }); for (const n of w.notices) if (n.kind === 'voce') said.push(n.text); w.notices.length = 0; } expect(said.length).toBeGreaterThan(1); expect(said.length).toBeLessThan(6); });
});
