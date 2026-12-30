import { describe, expect, it } from 'vitest';
import { box, contact } from '../src/sim/body';
import { IDLE } from '../src/sim/car';
import { createCity, ROAD, seedOf } from '../src/sim/city';
import { crossing, travel } from '../src/sim/exit';
import { refit, swap } from '../src/sim/job';
import { along } from '../src/sim/plan';
import { parse, restore, save, type Save } from '../src/sim/save';
import { createWorld, rescue, stepWorld, type World } from '../src/sim/world';

const BOVISA = 2, seed = seedOf(BOVISA), clone = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T;
/** Una partita nel terzo quartiere, col rottame. */
const there = (): World => { const w = createWorld(seed), j = w.job; Object.assign(j, { city: BOVISA, runs: true, boom: true, prologue: false, escapes: 3, cash: 31000, account: 90000, stash: 1200, home: true, wash: true, spare: 1, rep: 80 }); swap(w); Object.assign(w.hero.body, { x: -400, z: -400 }); refit(w); return w; };
const load = (s: unknown): World => { const r = parse(JSON.stringify(s)); if (typeof r === 'string') throw new Error(r); const w = createWorld(r.seed); restore(w, r); return w; };
/** Lo stesso salvataggio, com'era prima che il quartiere avesse una pianta vera. */
const old = (w: World): Save => { const s = clone(save(w)); delete s.pianta; s.heap = [124, 99.6, 1.2]; s.loose = [[0, 3, 3, 1]]; s.lamps = [[0, 1]]; (s.job as { hole: unknown }).hole = { x: 60, z: 50 }; return s; };
const free = (w: World) => { const b = w.car.body; expect(w.city.roads!(b.x, b.z)!.d).toBeLessThan(ROAD); for (const s of w.city.statics) expect(contact(b, s)).toBeNull(); };

describe('quartiere da una pianta vera', () => {
  const c = createCity(seed), p = c.plan!;
  it('solo il terzo ha una pianta, ed è sempre la stessa', () => {
    expect([0, 1, 2, 3, 4].map((n) => !!createCity(seedOf(n)).plan)).toEqual([false, false, true, false, false]); expect(clone(createCity(seed).buildings)).toEqual(clone(c.buildings));
  });
  it('nessun palazzo, muro o gasometro sta in carreggiata, e ogni strada si percorre in auto', () => {
    for (const o of along(p, 3, 0)) { const me = box(o.x, o.z, 2.2, 1.6, o.yaw); for (const s of c.statics) if (s !== c.exit.gate && s.top > 1) expect(contact(me, s), `${o.street.name} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBeNull(); }
  });
  it('dichiara la fonte dei dati, come chiede la licenza', async () => {
    const raw = await import('../src/data/quartieri/bovisa.json'); expect(raw.fonte).toMatch(/OpenStreetMap contributors.*ODbL/);
  });
  it('si esce solo dai varchi', () => {
    const w = there(); w.job.open = true; const at = (x: number, z: number) => { Object.assign(w.car.body, { x, z }); return crossing(w); };
    expect(at(c.exit.x + 25, c.exit.z)).toBe(3); expect(at(c.entry!.x - 25, c.entry!.z)).toBe(1); expect(at(c.exit.x + 25, 60)).toBeNull(); expect(at(c.entry!.x - 25, 40)).toBeNull();
    w.job.open = false; expect(at(c.exit.x + 25, c.exit.z)).toBeNull();
  });
  it('chi resta incastrato torna su una strada libera, da qualunque punto', () => {
    for (const [x, z] of [[68.9, 49.4], [100, 68], [170, 120], [250, 110], [-30, 20], [310, 60]] as const) { const w = there(); Object.assign(w.car.body, { x, z }); rescue(w); free(w); }
  });
});

describe('partite salvate sulla mappa di prima', () => {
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
    const a = there(); a.job.open = true; const s = clone(travel(a, 3)); Object.assign(s.elsewhere['2']!, { pianta: undefined, heap: [124, 99.6, 1], hero: [-400, -400, 0] });
    const w = load(s), back = load(travel(w, 2)); expect(back.city.plan).not.toBeNull(); expect([back.job.home, back.job.wash, back.job.rep, back.job.stash]).toEqual([true, true, 80, 1200]); free(back);
  });
});
