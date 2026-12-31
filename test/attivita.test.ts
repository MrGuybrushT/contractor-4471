import { describe, expect, it } from 'vitest';
import { business, found, ledger, offer, pony, SHARE, SPARE } from '../src/sim/business';
import { IDLE } from '../src/sim/car';
import { CITIES, seedOf } from '../src/sim/city';
import { travel } from '../src/sim/exit';
import { choose, nearby, type Act } from '../src/sim/job';
import { parse, restore, save, type Save } from '../src/sim/save';
import { accept, close, washFull, washPrice } from '../src/sim/trade';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const help = { counter: 0.75 }, STILL = { ...IDLE, handbrake: true };
const wait = (w: World, s: number) => { for (let i = 0; i < s * 120; i++) stepWorld(w, STILL, help); };
const at = (w: World) => Object.assign(w.car.body, { x: w.city.wash.x, z: w.city.wash.z, vx: 0, vz: 0 });
const go = (w: World, to: number): World => { const n = createWorld(seedOf(to)), s = parse(JSON.stringify(travel(w, to))); if (typeof s === 'string') throw new Error(s); restore(n, s); return n; };
/** Una partita già sul rottame, nel quartiere chiesto, con i soldi per tutto. */
const rich = (city: number): World => { let w = createWorld(7); w.car = w.heap; Object.assign(w.job, { runs: true, boom: true, account: 1e6, cash: 0, debt: 5000 }); w.job.mounted = { batteria: true, carburatore: true }; for (let i = 1; i <= city; i++) w = go(w, i); return w; };
const buy = (w: World) => { at(w); expect(nearby(w)).toBe('lavaggio'); choose(w, 'lavaggio'); expect(w.job.wash).toBe(true); };
const can = (w: World, act: Act) => offer(w).choices.some((c) => c.act === act && !c.no);

describe('attività', () => {
  it('una diversa per quartiere; nel quinto niente', () => {
    expect([0, 1, 2, 3, 4].map((city) => business({ city }))).toEqual(['lavaggio', 'pizzo', 'ricambi', 'noleggio', null]);
    for (const city of [4]) { const w = rich(city); at(w); expect(nearby(w)).not.toBe('lavaggio'); choose(w, 'lavaggio'); expect(w.job.wash).toBe(false); }
  });
  it('si entra e si esce dalla corsia di ogni attività', () => {
    for (const seed of CITIES) { const c = createWorld(seed).city, { x, z } = c.wash; for (let q = z - 9; q < z + 6; q += 0.5) for (const s of [-1.1, 0, 1.1]) expect(c.statics.some((b) => b.top > 0.3 && b.yaw === 0 && Math.abs(b.x - x - s) < b.hl && Math.abs(b.z - q) < b.hw), `${seed} a ${q - z}`).toBe(false); }
  });
  it('lavorano anche dove non si è; senza Pony Pizzo la cassa piena aspetta', () => {
    const a = rich(0); buy(a); const b = go(a, 1), q = b.elsewhere['0']!.job; wait(b, 60); expect(q.till).toBeCloseTo(100, -1); q.till = washFull(q) - 1; const had = b.job.account; wait(b, 5); expect([q.till, b.job.account]).toEqual([washFull(q), had]); expect(ledger(b)[0]).toMatch(/aspettano/);
  });
  it('Pony Pizzo svuota da solo i quartieri superati, ovunque ci si trovi, e tiene il 20%', () => {
    const a = rich(0); buy(a); const b = go(a, 1); buy(b); expect(pony(b)).toBe(true); const q = b.elsewhere['0']!.job, had = b.job.account; q.till = washFull(q); b.job.till = washFull(b.job); wait(b, 0.1);
    expect(b.job.account - had).toBe(800 * (1 - SHARE)); expect(q.till).toBeLessThan(1); expect(b.job.till).toBe(washFull(b.job));
    // superato anche il secondo, vale lo stesso stando nel terzo, nel secondo o nel primo
    const c = go(b, 2); wait(c, 0.1); expect(c.job.account - b.job.account).toBe(4800 * (1 - SHARE));
    for (const city of [1, 0]) { const d = go(c, city), one = city ? d.job : d.elsewhere['1']!.job, sum = d.job.account; one.till = 4800; wait(d, 0.1); expect(d.job.account - sum).toBe(4800 * (1 - SHARE)); }
    // chi arriva prima, di persona, prende tutto in contanti
    const back = go(c, 1); back.job.till = 4000; at(back); back.job.cash = 0; choose(back, 'incassa'); expect(back.job.cash).toBe(4000);
  });
  it('nel quartiere più avanzato passa solo a lavoro concluso, dovunque lo si concluda', () => {
    const a = rich(0); buy(a); const b = go(a, 1); buy(b); const c = go(b, 2); buy(c); for (const w of [c, go(c, 0)]) {
      const q = w.job.city === 2 ? w.job : w.elsewhere['2']!.job; q.till = washFull(q); const had = w.job.account; wait(w, 30); expect(q.till).toBe(washFull(q)); expect(w.job.account - had).toBeLessThan(5000);
      accept(w, 0); const sum = w.job.account; close(w, 1); expect(w.job.account - sum).toBe(36000 * (1 - SHARE)); expect(q.till).toBe(0);
    }
    const z = rich(0); buy(z); z.job.till = 800; wait(z, 0.1); accept(z, 0); close(z, 1); expect(z.job.till).toBe(800);
  });
  it('in fuga Pony Pizzo aspetta', () => { const a = rich(0); buy(a); const b = go(a, 1); buy(b); const q = b.elsewhere['0']!.job; q.till = washFull(q); b.job.phase = 'fuga'; stepWorld(b, STILL, help); expect(q.till).toBe(washFull(q)); });
  it('i ricambi mettono da parte un pezzo alla volta: si monta o si rivende', () => {
    const w = rich(2), j = w.job; buy(w); expect(found(j)).toBeNull(); wait(w, SPARE * 0.2 + 1); expect(found(j)).toEqual({ gear: 'freni' }); choose(w, 'montararo'); expect(j.grades.freni).toBe(3); j.spare = SPARE; for (const extra of ['gas', 'reattore'] as const) { expect(found(j)).toEqual({ extra }); choose(w, 'montararo'); expect(j.extras[extra]).toBe(true); j.spare = SPARE; } expect(j.gas).toBe(1); expect(found(j)).toEqual({ gear: 'motore' }); expect(can(w, 'montararo')).toBe(true); choose(w, 'montararo'); expect(j.grades.motore).toBe(3); expect(found(j)).toBeNull(); expect(can(w, 'montararo')).toBe(false);
    j.spare = SPARE; j.cash = 0; choose(w, 'vendiraro'); expect([j.cash, j.grades.gomme]).toEqual([13500, 0]);
    j.spare = SPARE; j.grades = { motore: 3, gomme: 3, ammortizzatori: 3, freni: 3 }; expect(found(j)).toEqual({ extra: 'turbo' }); choose(w, 'montararo'); expect(j.extras.turbo).toBe(true);
    j.spare = SPARE; j.extras = { turbo: true, rollbar: true, grate: true, davanti: true, dietro: true, gas: true, reattore: true }; expect(found(j)).toHaveProperty('junk'); expect(can(w, 'montararo')).toBe(false); choose(w, 'montararo'); expect(j.spare).toBe(SPARE);
    j.spare = 0; const q = go(w, 1); q.elsewhere['2']!.job.spare = SPARE - 1; wait(q, 2); expect(found(go(q, 2).job)).not.toBeNull();
  });
  it('un’auto rubata non riceve il pezzo', () => { const w = rich(2); buy(w); w.job.spare = SPARE; w.car = w.hero; at(w); expect(can(w, 'montararo')).toBe(false); choose(w, 'montararo'); expect(w.job.grades.motore + w.job.grades.freni).toBe(0); });
});

describe('partite salvate prima della 0.9.0', () => {
  const old = (city: number): Save => { let w = rich(0); buy(w); for (let i = 1; i <= city; i++) { w = go(w, i); } const s = JSON.parse(JSON.stringify(save(w))); for (const l of [s, ...Object.values<Save>(s.elsewhere)]) { l.job.wash = true; l.job.till = 50; } for (const l of [s, ...Object.values<Save>(s.elsewhere)]) for (const k of ['books', 'spare', 'finds']) delete l.job[k]; return s; };
  it('gli autolavaggi cambiano insegna e tengono la cassa', () => {
    const s = parse(JSON.stringify(old(2))) as Save; expect([s.job.wash, s.job.till, s.elsewhere['0']!.job.till, s.elsewhere['1']!.job.till]).toEqual([true, 50, 800, 4800]); expect(s.job.post.some((m) => /Ricambi/.test(m.text))).toBe(true);
    const again = parse(JSON.stringify(s)) as Save; expect(again.job.post.length).toBe(s.job.post.length); expect(again.job.account).toBe(s.job.account);
  });
  it('dove non c’è più niente si riprendono i soldi, una volta sola', () => {
    const o = old(4), s = parse(JSON.stringify(o)) as Save; expect([s.job.wash, s.elsewhere['3']!.job.wash]).toEqual([false, true]); expect(s.job.account - o.job.account).toBe(washPrice({ city: 4 }) + 50);
    expect((parse(JSON.stringify(s)) as Save).job.account).toBe(s.job.account);
  });
});
