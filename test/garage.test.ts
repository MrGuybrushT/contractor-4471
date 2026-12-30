import { describe, expect, it } from 'vitest';
import { seedOf } from '../src/sim/city';
import { hidden, bench, DECOR, improve, next, vault, WORK_LIST } from '../src/sim/den';
import { travel } from '../src/sim/exit';
import { boss, SPARES, wares } from '../src/sim/fence';
import { choose, mend, nearby, PRICE, refit, swap, tag, talk } from '../src/sim/job';
import { EXTRA_LIST, EXTRAS, GEAR_LIST, PARTS } from '../src/sim/parts';
import { parse, restore, save, type Save } from '../src/sim/save';
import { homePrice, setHome, toll, washPrice } from '../src/sim/trade';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const D = 1 / 120, IDLE = { steer: 0, gas: 0, brake: 0, handbrake: true }, help = { counter: 0.75 };
const wait = (w: World, s: number): void => { for (let t = 0; t < s; t += D) stepWorld(w, IDLE, help); };
const owner = (city = 0): World => { const w = createWorld(seedOf(city)), j = w.job; j.city = city; j.mounted.batteria = j.mounted.carburatore = j.runs = j.boom = true; swap(w); refit(w); Object.assign(w.hero.body, { x: -300, z: -300 }); setHome(w, true); Object.assign(w.car.body, { x: w.city.home.x, z: w.city.home.z + 4.8, yaw: -Math.PI / 2, vx: 0, vz: 0 }); return w; };
const again = (w: World): World => { const s = parse(JSON.stringify(save(w))); if (typeof s === 'string') throw new Error(s); const z = createWorld(w.seed); restore(z, s); return z; };

describe('contanti in garage', () => {
  it('in ogni quartiere la cassaforte tiene almeno il varco e qualunque cosa si compri in contanti', () => {
    for (const city of [0, 1, 2, 3, 4]) {
      const j = owner().job; j.city = city; j.den.cassaforte = true; j.dents = 100;
      const goods = [...SPARES, ...boss(j).goods, boss(j).always].map((g) => tag(j, g)); for (let h = 0; h < 6; h++) { j.heists = h; goods.push(tag(j, wares(j))); }
      const cash = [toll(j), PRICE, mend(j), ...GEAR_LIST.flatMap((g) => [...PARTS[g].price]), ...EXTRA_LIST.map((e) => EXTRAS[e].price), ...goods];
      expect(vault(j)).toBeGreaterThanOrEqual(Math.max(...cash)); j.den.cassaforte = false; expect(vault(j)).toBe(toll(j) / 2);
      // quello che si paga dal conto non passa dal garage, ma non deve comunque superarlo
      j.den.cassaforte = true; expect(vault(j)).toBeGreaterThan(Math.max(homePrice(j), washPrice(j), ...WORK_LIST.map((k) => next(j, k)?.price ?? 0)));
    }
    const j = owner().job; expect(vault(j)).toBe(2500); j.den.cassaforte = true; expect(vault(j)).toBe(7500); j.city = 1; expect(vault(j)).toBe(60000);
  });
  it('chi aveva già di più non perde niente: non ne entrano altri', () => {
    const w = owner(); w.job.stash = 9000; w.job.cash = 400; const old = JSON.parse(JSON.stringify(save(w))) as { job: Record<string, unknown> }; delete old.job.den; delete old.job.shelf;
    const s = parse(JSON.stringify(old)); expect(typeof s).toBe('object'); const z = createWorld(7); restore(z, s as Save); expect(z.job.stash).toBe(9000); expect(talk(z, 'casa').choices[0]!.no).toMatch(/pieno/); choose(z, 'nascondi'); expect([z.job.cash, z.job.stash]).toEqual([400, 9000]); choose(z, 'riprendi'); expect(z.job.cash).toBe(9400);
  });
});

describe('migliorie', () => {
  it('una alla volta, dal conto, restano nel quartiere e nel salvataggio', () => {
    const w = owner(), j = w.job; j.account = 1000; improve(w, 'saracinesca'); expect(j.den.saracinesca).toBe(false); choose(w, 'lavoro-cassaforte'); expect([j.den.cassaforte, j.account]).toEqual([true, 100]); choose(w, 'lavoro-cassaforte'); expect(j.account).toBe(100);
    j.account = 9999; for (let i = 0; i < 5; i++) choose(w, 'lavoro-arredo'); expect(j.den.arredo).toBe(DECOR.length); expect(j.account).toBe(9999 - 2600); expect(again(w).job.den).toEqual(j.den);
    const z = createWorld(seedOf(1)); restore(z, travel(w, 1)); expect(z.job.den).toEqual({ saracinesca: false, ponte: false, cassaforte: false, arredo: 1 });
    const s = JSON.parse(JSON.stringify(save(w))); s.job.den.arredo = 9; expect(parse(JSON.stringify(s))).toMatch(/rovinato/); s.job.den.arredo = 1; s.job.shelf.gomme = [7]; expect(parse(JSON.stringify(s))).toMatch(/rovinato/);
  });
  it('ponte: i pezzi smontati restano sullo scaffale e si rimontano senza ricomprarli', () => {
    const w = owner(), j = w.job; j.grades.motore = 2; j.extras.rollbar = true; refit(w); j.account = 5000; choose(w, 'gira-motore'); expect(j.grades.motore).toBe(2); choose(w, 'lavoro-ponte'); expect(j.shelf.motore).toEqual([0]);
    j.cash = 2000; j.serve = null; choose(w, 'gira-motore'); expect([j.grades.motore, j.shelf.motore]).toEqual([0, [2]]); choose(w, 'gira-motore'); expect([j.grades.motore, j.shelf.motore]).toEqual([2, [0]]);
    const heavy = w.heap.spec.mass; choose(w, 'gira-rollbar'); expect([j.extras.rollbar, j.shelf.extras]).toEqual([false, ['rollbar']]); expect(w.heap.spec.mass).toBeLessThan(heavy); const z = again(w); expect(z.job.shelf).toEqual(j.shelf); expect(bench(z.job).some((c) => c.act === 'gira-rollbar')).toBe(true); choose(z, 'gira-rollbar'); expect([z.job.extras.rollbar, z.job.shelf.extras]).toEqual([true, []]);
  });
});

describe('saracinesca', () => {
  const chase = (back: number, good: boolean) => { const w = owner(), j = w.job, { home } = w.city; j.den.saracinesca = good; j.cash = 300; j.escapes = 1; const at = { ...w.car.body }; Object.assign(w.car.body, { x: j.places.attilio.x, z: j.places.attilio.z + 5 }); choose(w, 'ruba'); Object.assign(w.car.body, at); Object.assign(w.chaser.body, { x: home.x - back, z: home.z - 7.5, yaw: 0, vx: 15, vz: 0 }); j.clock = 5; return w; };
  it('con un buon vantaggio chi insegue resta fuori a bussare, e poi se ne va', () => { const w = chase(50, true); wait(w, 2); expect(w.job.door.shut).toBe(1); wait(w, 20); expect([w.job.escapes, w.job.caught]).toEqual([2, 0]); expect(w.chaser.body.z).toBeLessThan(w.city.home.z + 0.5); wait(w, 25); expect(w.job.door.shut).toBe(1); expect(nearby(w)).toBe('casa'); expect(hidden(w)).toBe(true);
    for (let i = 0; i < 240; i++) stepWorld(w, { ...IDLE, brake: 1 }, { counter: 0.75 }); expect(w.job.door.shut).toBe(0); expect(w.city.home.door.top).toBe(-1); });
  it('le frasi da fuori arrivano solo dopo la botta contro la serranda, in ogni quartiere', () => {
    for (const city of [0, 1, 2, 3, 4]) {
      const w = owner(city), j = w.job, { home } = w.city; j.den.saracinesca = true; j.cash = 300; const at = { ...w.car.body }; Object.assign(w.car.body, { x: j.places.attilio.x, z: j.places.attilio.z + 5 }); choose(w, 'ruba'); Object.assign(w.car.body, at);
      Object.assign(w.chaser.body, { x: home.x - 50, z: home.z - 7.5, yaw: 0, vx: 8, vz: 0 }); j.clock = 5; let near = 99, said = 0; w.notices.length = 0;
      for (let t = 0; t < 40 && j.phase === 'fuga'; t += D) { stepWorld(w, IDLE, help); near = Math.min(near, Math.hypot(w.chaser.body.x - home.x, w.chaser.body.z - home.z)); if (w.notices.some((n) => /Si vede la luce|Con le mani|il pane/.test(n.text))) { said++; expect(near, w.city.name).toBeLessThan(3.6); } w.notices.length = 0; }
      expect([said, j.caught, j.phase], w.city.name).toEqual([3, 0, 'rientro']);
    }
  });
  it('da calmi si chiude alle spalle di chi si ferma, con qualunque serranda, e si riapre con un pedale', () => {
    const w = owner(); expect(w.job.den.saracinesca).toBe(false); wait(w, 0.3); expect(w.job.door.shut).toBe(0); wait(w, 2); expect(w.job.door.shut).toBe(1); expect(hidden(w)).toBe(true); expect(w.job.told).toContain('serranda');
    for (let i = 0; i < 20; i++) stepWorld(w, { ...IDLE, gas: 1 }, { counter: 0.75 }); expect(hidden(w)).toBe(false); expect(w.job.door.shut).toBeLessThan(1);
  });
  it('con chi insegue alle calcagna non chiude, e il garage è una trappola', () => { const w = chase(12, true); wait(w, 25); expect([w.job.escapes, w.job.caught]).toEqual([1, 1]); });
  it('senza la miglioria non chiude mai', () => { const w = chase(50, false); wait(w, 40); expect([w.job.escapes, w.job.caught]).toEqual([1, 1]); });
});

it('autolavaggio: si esce fosforescenti per un minuto, e nient’altro cambia', () => { const w = owner(), { wash } = w.city; Object.assign(w.car.body, { x: wash.x, z: wash.z }); wait(w, 0.1); expect(w.job.shine.heap).toBeGreaterThan(59); Object.assign(w.car.body, { x: w.city.home.x, z: w.city.home.z + 4.8 }); wait(w, 61); expect(w.job.shine).toEqual({ hero: 0, heap: 0 }); });

it('nel garage aperto chi insegue si ferma sulla soglia e prende, da qualunque parte arrivi e in ogni quartiere', () => {
  for (const city of [0, 1, 2, 3, 4]) for (const back of [25, 30]) {
    const w = owner(city), j = w.job, { home } = w.city; j.cash = 300; const at = { ...w.car.body }; Object.assign(w.car.body, { x: j.places.attilio.x, z: j.places.attilio.z + 5 }); choose(w, 'ruba'); Object.assign(w.car.body, at);
    Object.assign(w.chaser.body, { x: home.x - back, z: home.z - 7.5, yaw: 0, vx: 15, vz: 0 }); j.clock = 5; wait(w, 25); expect(j.caught, `${w.city.name}, da ${back} metri`).toBe(1);
  }
});
