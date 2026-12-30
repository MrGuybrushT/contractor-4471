import { describe, expect, it } from 'vitest';
import { box, contact } from '../src/sim/body';
import { IDLE } from '../src/sim/car';
import { createCity, ROAD, seedOf } from '../src/sim/city';
import { crossing, travel } from '../src/sim/exit';
import { choose, nearby, refit, swap } from '../src/sim/job';
import { along } from '../src/sim/plan';
import { begin } from '../src/sim/prologue';
import { parse, restore, save, type Save } from '../src/sim/save';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

/** I quartieri con una pianta vera, contando da zero, e il file da cui nascono. */
const REAL = [[0, 'navigli'], [1, 'isola'], [2, 'bovisa'], [3, 'monumentale'], [4, 'milano2']] as const, clone = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T;
const load = (s: unknown): World => { const r = parse(JSON.stringify(s)); if (typeof r === 'string') throw new Error(r); const w = createWorld(r.seed); restore(w, r); return w; };
/** Lo stesso salvataggio, com'era prima che il quartiere avesse una pianta vera. */
const old = (w: World): Save => { const s = clone(save(w)); delete s.pianta; s.heap = [124, 99.6, 1.2]; s.loose = [[0, 3, 3, 1]]; s.lamps = [[0, 1]]; (s.job as { hole: unknown }).hole = { x: 60, z: 50 }; return s; };
const free = (w: World) => { const b = w.car.body; expect(w.city.roads!(b.x, b.z)!.d).toBeLessThan(ROAD); for (const s of w.city.statics) expect(contact(b, s)).toBeNull(); };

it('solo questi hanno una pianta', () => { expect([0, 1, 2, 3, 4].filter((n) => createCity(seedOf(n)).plan)).toEqual(REAL.map(([n]) => n)); });

describe.each(REAL)('quartiere %i, da una pianta vera: %s', (CITY, file) => {
  const seed = seedOf(CITY), /** Dal quarto non c'è ancora un'attività: chi ne risulta padrone viene rimborsato. */ OWNED = CITY < 3;
  /** Una partita nel quartiere, col rottame. */
const there = (): World => { const w = createWorld(seed), j = w.job; Object.assign(j, { city: CITY, runs: true, boom: true, prologue: false, escapes: 3, cash: 31000, account: 90000, stash: 1200, home: true, wash: OWNED, spare: 1, rep: 80 }); swap(w); Object.assign(w.hero.body, { x: -400, z: -400 }); refit(w); return w; };
  const c = createCity(seed), p = c.plan!;
  it('è sempre la stessa', () => {
    expect(clone(createCity(seed).buildings)).toEqual(clone(c.buildings));
  });
  it('nessun palazzo, muro o gasometro sta in carreggiata, e ogni strada si percorre in auto', () => {
    for (const o of along(p, 3, 0)) { const me = box(o.x, o.z, 2.2, 1.6, o.yaw); for (const s of c.statics) if (s !== c.exit.gate && s.top > 1) expect(contact(me, s), `${o.street.name} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBeNull(); }
  });
  it('dichiara la fonte dei dati, come chiede la licenza', async () => {
    const raw = await import(`../src/data/quartieri/${file}.json`); expect(raw.fonte).toMatch(/OpenStreetMap contributors.*ODbL/);
  });
  it('si esce solo dai varchi', () => {
    const w = there(); w.job.open = true; const at = (x: number, z: number) => { Object.assign(w.car.body, { x, z }); return crossing(w); };
    expect(at(c.exit.x + 25, c.exit.z)).toBe(CITY + 1); if (CITY) { expect(at(c.entry!.x - 25, c.entry!.z)).toBe(CITY - 1); expect(at(c.entry!.x - 25, 40)).toBeNull(); } else { expect(c.entry).toBeNull(); expect(at(-25, c.start.z)).toBeNull(); } expect(at(c.exit.x + 25, 60)).toBeNull();
    w.job.open = false; expect(at(c.exit.x + 25, c.exit.z)).toBeNull();
  });
  it('chi resta incastrato torna su una strada libera, da qualunque punto', () => {
    for (const [x, z] of [...p.houses.filter((_, i) => i % 9 === 0).map((h) => [h[0], h[1]] as const), p.boss, p.heap, [-30, 20], [310, 60]] as const) { const w = there(); Object.assign(w.car.body, { x, z }); rescue(w); free(w); }
  });

  // partite salvate sulla mappa di prima
  it('tengono soldi, garage, attività e stelle; l’auto si ritrova all’ingresso', () => {
    const a = there(), b = load(old(a)), pick = ({ cash, account, stash, home, wash, spare, rep, grades, debt }: World['job']) => ({ cash, account, stash, home, wash, spare, rep, grades, debt });
    expect(pick(b.job)).toEqual(pick(a.job)); expect(b.job.hole).toBeNull(); expect(b.car).toBe(b.heap); free(b); expect(b.hero.body.x).toBeLessThan(-300); expect(b.job.post.filter((m) => /Urbanistica/.test(m.from))).toHaveLength(1);
    for (let i = 0; i < 240; i++) stepWorld(b, { ...IDLE, gas: 1 }, { counter: 0.75 }); expect(b.car.speed).toBeGreaterThan(3);
  });
  it('alla guida di un’auto rubata, le due auto non finiscono una sull’altra', () => {
    const a = there(); a.car = a.hero; a.job.ride = 'casa'; Object.assign(a.hero.body, { x: 60, z: 99 }); const b = load(old(a)); expect(b.car).toBe(b.hero); free(b); expect(contact(b.hero.body, b.heap.body)).toBeNull();
  });
  it('si convertono una volta sola: riaperte, l’auto resta dov’era', () => {
    const b = load(old(there())), spot = b.city.start; Object.assign(b.car.body, { x: spot.x + 20, z: spot.z }); const d = load(save(b)); expect(d.car.body.x).toBeCloseTo(b.car.body.x, 1); expect(d.job.post).toEqual(b.job.post);
  });
  it('funzionano anche se si era già passati al quartiere dopo', () => {
    const a = there(); a.job.open = true; const s = clone(travel(a, CITY + 1)); Object.assign(s.elsewhere[String(CITY)]!, { pianta: undefined, heap: [124, 99.6, 1], hero: [-400, -400, 0] });
    const w = load(s), back = load(travel(w, CITY)); expect(back.city.plan).not.toBeNull(); expect([back.job.home, back.job.wash, back.job.rep, back.job.stash]).toEqual([true, OWNED, 80, 1200]); free(back);
  });
});

describe('primo quartiere, partite salvate sulla griglia di prima', () => {
  it('chi non ha ancora rimesso in moto il rottame lo ritrova al suo posto, e può farlo partire', () => {
    const a = createWorld(7); a.job.prologue = false; a.job.have.batteria = a.job.have.carburatore = true; const b = load(old(a)), { heap } = b.job.places;
    expect(b.car).toBe(b.hero); free(b); expect(Math.hypot(b.heap.body.x - heap.x, b.heap.body.z - heap.z)).toBeLessThan(0.01);
    Object.assign(b.car.body, { x: heap.x, z: heap.z - 4.5, vx: 0, vz: 0 }); expect(nearby(b)).toBe('rottame'); choose(b, 'monta'); choose(b, 'avvia'); expect(b.car).toBe(b.heap);
  });
  it('chi era a metà del prologo riparte dalla partenza, con la consegna da fare', () => {
    const a = createWorld(7); begin(a); const b = load(old(a)); expect(b.job.prologue).toBe(true); free(b); expect(Math.hypot(b.car.body.x - b.city.start.x, b.car.body.z - b.city.start.z)).toBeLessThan(10);
  });
});
