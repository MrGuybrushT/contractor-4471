import { describe, expect, it } from 'vitest';
import { contact } from '../src/sim/body';
import { IDLE } from '../src/sim/car';
import { choose, stepCrank } from '../src/sim/job';
import { canSave, parse, restore, save } from '../src/sim/save';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const help = { counter: 0.75 }, clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const drive = (w: World, n: number) => { for (let i = 0; i < n; i++) stepWorld(w, { steer: Math.sin(i / 90) * 0.5, gas: 0.9, brake: 0, handbrake: false }, help); };
/** Una partita vissuta: roba travolta, rottame avviato, soldi, messaggi. */
const lived = () => {
  const w = createWorld(7); drive(w, 120 * 25); w.job.have.batteria = w.job.have.carburatore = true; choose(w, 'monta'); choose(w, 'avvia'); w.job.crank = null; w.job.runs = true;
  Object.assign(w.job, { cash: 235, escapes: 2, best: 11.5 }); w.job.bumps.hero = 9; w.city.lamps[3]!.fall = 1.5; w.city.lamps[3]!.dir = 1; drive(w, 120 * 6); for (let i = 0; i < 400; i++) stepWorld(w, { ...IDLE, handbrake: true }, help); return w;
};

describe('salvataggi', () => {
  it('una partita vissuta torna uguale, e salvarla di nuovo dà lo stesso file', () => {
    const w = lived(), s = clone(save(w)), z = createWorld(7), read = parse(JSON.stringify(s)); if (typeof read === 'string') throw new Error(read);
    expect(s.props.length).toBeGreaterThan(0); restore(z, read);
    expect(z.car).toBe(z.heap); expect(z.job.cash).toBe(235); expect(z.job.runs).toBe(true); expect(z.job.mail.length).toBe(w.job.mail.length); expect(z.city.lamps[3]!.fall).toBe(1.5);
    expect(clone(save(z))).toEqual(s);
    // e si guida: quella ferma pesa, quella nostra no
    expect(z.loose).toContain(z.hero.body); expect(z.loose).not.toContain(z.heap.body); const { x, z: y } = z.car.body; for (let i = 0; i < 240; i++) stepWorld(z, { ...IDLE, brake: 1 }, help); expect(Math.hypot(z.car.body.x - x, z.car.body.z - y)).toBeGreaterThan(1);
  });
  it('se dove si era parcheggiato ora c\'è un muro, l\'auto si sposta accanto', () => {
    const w = createWorld(7), k = w.city.station!, s = clone(save(w)); s.hero = [k.x + 21.3, k.z + 8.95, 0]; restore(w, s);
    for (const t of w.city.statics) if (t.top > 0) expect(contact(w.hero.body, t)?.depth ?? 0).toBeLessThan(0.26); expect(Math.hypot(w.hero.body.x - k.x - 21.3, w.hero.body.z - k.z - 8.95)).toBeLessThan(12);
  });
  it('la partita nuova è identica a un mondo appena creato', () => {
    const w = lived(); restore(w, null); const o = createWorld(7);
    expect(save(w)).toEqual(save(o)); expect(w.loose.length).toBe(o.loose.length); expect(w.car).toBe(w.hero);
    drive(w, 1200); drive(o, 1200); expect(w.car.body.x).toBeCloseTo(o.car.body.x, 6); expect(w.car.body.z).toBeCloseTo(o.car.body.z, 6);
  });
  it('non si salva a metà di una fuga o di un avviamento', () => {
    const w = createWorld(7); expect(canSave(w)).toBe(true); choose(w, 'ruba'); expect(canSave(w)).toBe(false);
    const c = createWorld(7); choose(c, 'avvia'); stepCrank(c, 0, 0.01); expect(canSave(c)).toBe(false);
  });
  it('un file rovinato, estraneo o più recente viene rifiutato con un motivo', () => {
    const s = clone(save(createWorld(7))), bad = (f: (x: Record<string, any>) => void) => { const c = clone(s) as Record<string, any>; f(c); return parse(JSON.stringify(c)); };
    for (const t of ['', '{', 'null', '[]', '{"format":1}', '42']) expect(typeof parse(t)).toBe('string');
    expect(bad((c) => { c.format = 99; })).toMatch(/recente/);
    for (const f of [(c: any) => { c.job.cash = 'tanti'; }, (c: any) => { c.hero = [1, 2]; }, (c: any) => { c.heap[0] = null; }, (c: any) => { c.lamps = [[9999, 0]]; }, (c: any) => { c.props = [[0, 1, 2, 3, [1]], 5]; }, (c: any) => { c.job.mail = [{ from: 1 }]; }, (c: any) => { c.driving = 'monopattino'; }]) expect(bad(f)).toMatch(/rovinato/);
  });
  it('un campo che non esisteva ancora prende il valore di una partita nuova', () => {
    const s = clone(save(createWorld(7))) as Record<string, any>; delete s.job.caught; const r = parse(JSON.stringify(s)); expect(typeof r).toBe('object'); if (typeof r === 'object') expect(r.job.caught).toBe(0);
  });
});
