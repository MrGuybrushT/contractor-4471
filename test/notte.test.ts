import { describe, expect, it } from 'vitest';
import { IDLE } from '../src/sim/car';
import { seedOf } from '../src/sim/city';
import { CYCLE, dark, DAY, glare, isNight, late, time } from '../src/sim/clock';
import { travel } from '../src/sim/exit';
import { refuel } from '../src/sim/fuel';
import { choose, refit, swap, talk, target } from '../src/sim/job';
import { AFTER, disputed, plain } from '../src/sim/missions';
import { parse, restore, save } from '../src/sim/save';
import { accept, homePrice, refresh, setHome } from '../src/sim/trade';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const STILL = { ...IDLE, handbrake: true }, help = { counter: 0.75 }, wait = (w: World, s: number): void => { for (let i = 0; i < s * 120; i++) stepWorld(w, STILL, help); };
const ready = (city = 0, sun = -1): World => { const w = createWorld(seedOf(city)), j = w.job; Object.assign(j, { city, runs: true, boom: true, prologue: false, escapes: 1, done: 5, cash: 0, sun }); j.mounted.batteria = j.mounted.carburatore = true; j.post.length = 0; swap(w); refit(w); Object.assign(w.hero.body, { x: -400, z: -400 }); return w; };
const indoors = (w: World): World => { setHome(w, true); Object.assign(w.car.body, { x: w.city.home.x, z: w.city.home.z + 4.8, yaw: -Math.PI / 2, vx: 0, vz: 0 }); return w; };

describe('orologio', () => {
  it('non parte finché non ci si può permettere un garage, e da lì la notte è lontana almeno otto minuti', () => {
    const w = ready(), j = w.job; j.account = homePrice(j) - 1; wait(w, 1); expect([j.sun, time(j), dark(j)]).toEqual([-1, '', 0]);
    j.account = homePrice(j); wait(w, 1); expect(j.sun).toBeGreaterThan(0); expect(DAY - j.sun).toBeGreaterThan(480); expect(time(j)).toBe('14:00'); expect(j.told).toContain('orologio');
  });
  it('fa buio e chiaro a poco a poco, senza scatti, e avvisa in rosso prima', () => {
    const w = ready(0, 0), j = w.job; let was = dark(j), dusk = 0; for (let t = 0; t <= CYCLE; t++) { j.sun = t % CYCLE; const d = dark(j); expect(Math.abs(d - was), `al secondo ${t}`).toBeLessThan(0.02); was = d; if (late(j)) dusk++; }
    expect(dusk).toBe(150); j.sun = DAY / 2; expect(dark(j)).toBe(0); j.sun = DAY + 300; expect(dark(j)).toBe(1); j.sun = DAY; expect(time(j)).toBe('19:00'); j.sun = CYCLE - 1; expect(time(j)).toBe('06:55');
  });
  it('viaggia con chi cambia quartiere, resta nel salvataggio, e un’ora impossibile non si carica', () => {
    const w = ready(0, 1400), s = parse(JSON.stringify(save(w))); if (typeof s === 'string') throw new Error(s); const z = createWorld(w.seed); restore(z, s); expect(z.job.sun).toBe(1400);
    const y = createWorld(seedOf(1)); restore(y, travel(w, 1)); expect(y.job.sun).toBe(1400);
    for (const bad of [CYCLE, -2, 'sera', null]) { const q = JSON.parse(JSON.stringify(save(w))); q.job.sun = bad; expect(parse(JSON.stringify(q))).toMatch(/rovinato/); }
  });
});

describe('notte', () => {
  it('i lavori brutti pagano la metà in più, e quello tranquillo c’è sempre a prezzo normale', () => {
    for (const city of [0, 1, 2]) for (let k = 0; k < 6; k++) {
      const w = ready(city, DAY + 100), j = w.job; j.round = k; refresh(w); const calm = j.offers.filter((o) => !o.kind), bad = j.offers.filter((o) => o.kind); expect([calm.length > 0, bad.length > 0]).toEqual([true, true]); expect(calm.every((o) => !o.night)).toBe(true); expect(bad.every((o) => o.night)).toBe(true);
      for (const o of bad) expect(plain(o)).toBeCloseTo(plain({ ...o, night: undefined, pay: o.pay / AFTER }), 5);
    }
  });
  it('al cambio di luce si rinnovano le offerte, non il lavoro già accettato', () => {
    const w = ready(0, DAY - 1), j = w.job; refresh(w); const day = JSON.stringify(j.offers); wait(w, 2); expect(isNight(j)).toBe(true); expect(JSON.stringify(j.offers)).not.toBe(day); expect(j.offers.some((o) => o.night)).toBe(true);
    const z = ready(0, DAY - 1); refresh(z); accept(z, 0); const mine = { ...z.job.contract! }; wait(z, 2); expect(z.job.contract).toMatchObject({ from: mine.from, to: mine.to, pay: mine.pay });
  });
  it('col niente in tasca parte un inseguimento, e chi si fa prendere perde il pacco ma non i soldi', () => {
    const w = ready(0, DAY + 200), j = w.job; for (let i = 0; i < 20 && !j.offers.some((o) => o.kind === 'sporco'); i++) refresh(w); const i = j.offers.findIndex((o) => o.kind === 'sporco'); expect(i).toBeGreaterThanOrEqual(0); expect(disputed(j.offers[i]!)).toBe(true); expect(disputed({ ...j.offers[i]!, night: undefined })).toBe(false);
    accept(w, i); const t = target(j)!; Object.assign(w.car.body, { x: t.x, z: t.z - 4.5, yaw: 0, vx: 0, vz: 0 }); w.car.speed = 0; j.cash = 300; choose(w, 'carica'); expect(j.phase).toBe('fuga'); for (let s = 0; s < 60 && !j.caught; s++) wait(w, 1); expect([j.caught, j.cash, j.contract]).toEqual([1, 300, null]);
  });
  it('a fari spenti si è visti molto meno, di giorno non cambia niente, e l’autolavaggio tradisce', () => {
    const w = ready(0, DAY + 300), j = w.job; expect(glare(w)).toBe(1); j.lights = false; expect(glare(w)).toBeLessThan(0.5); j.shine.heap = 40; expect(glare(w)).toBeGreaterThan(1); j.sun = 600; expect(glare(w)).toBe(1); j.sun = CYCLE - 0.5; wait(w, 1); expect([isNight(j), j.lights]).toEqual([false, true]);
  });
  it('la pompa è chiusa', () => { const w = ready(0, DAY + 10), j = w.job; j.cash = 9999; j.fuel.heap = 0.2; refuel(w, 'cash'); expect(j.cash).toBe(9999); j.sun = 500; refuel(w, 'cash'); expect(j.cash).toBeLessThan(9999); });
});

describe('garage di notte', () => {
  it('dormire porta al mattino, e di giorno alla sera; le attività non incassano dormendo', () => {
    const w = indoors(ready(0, DAY + 200)), j = w.job; wait(w, 1); const till = j.till, cash = j.cash; expect(talk(w, 'casa').choices.some((c) => c.act === 'dormi' && /domattina/.test(c.label))).toBe(true); choose(w, 'dormi'); expect([isNight(j), dark(j) < 1, j.till, j.cash]).toEqual([false, true, till, cash]);
    j.serve = null; choose(w, 'dormi'); expect(isNight(j)).toBe(true); expect(j.phase).toBe('calma');
  });
  it('chi aspetta fuori fuma, non entra e se ne va da solo', () => {
    for (const city of [0, 1, 2, 3, 4]) {
      const w = indoors(ready(city, DAY + 100)), j = w.job; wait(w, 7); expect(j.lurk.left, w.city.name).toBeGreaterThan(30); expect(w.city.home.z - w.chaser.body.z, w.city.name).toBeGreaterThan(2); wait(w, 64); expect([j.lurk.left, j.caught], w.city.name).toEqual([0, 0]);
    }
  });
  it('uscendo butta la sigaretta e insegue; dormendo se ne va', () => {
    const w = indoors(ready(0, DAY + 100)), j = w.job; wait(w, 7); Object.assign(w.car.body, { z: w.city.home.z - 6 }); wait(w, 0.2); expect([j.phase, j.weary, j.lurk.left]).toEqual(['fuga', true, 0]);
    const z = indoors(ready(0, DAY + 100)); wait(z, 7); choose(z, 'dormi'); wait(z, 1); expect([z.job.lurk.left, z.job.phase]).toEqual([0, 'calma']);
  });
});
