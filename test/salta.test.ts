import { expect, it } from 'vitest';
import { begin } from '../src/sim/prologue';
import { IDLE } from '../src/sim/car';
import { parse, restore, type Save } from '../src/sim/save';
import { after, skip } from '../src/sim/skip';
import { DEBT, toll } from '../src/sim/trade';
import { createWorld, stepWorld, type World } from '../src/sim/world';

const open = (s: Save): World => { const t = parse(JSON.stringify(s)); if (typeof t === 'string') throw new Error(t); const w = createWorld(t.seed); restore(w, t); return w; };
const run = (w: World, s: number): void => { for (let i = 0; i < s * 120; i++) stepWorld(w, { ...IDLE, handbrake: true }, { counter: 0.75 }); };

it('dal prologo si salta in tutti i quartieri, con un’auto che va, e si torna al primo', () => {
  let w = createWorld(7); begin(w); run(w, 2); const seen: number[] = [];
  for (let i = 0; i < 6; i++) {
    const to = after(w.job.city); w = open(skip(w)); run(w, 3); const b = w.car.body; seen.push(w.job.city);
    expect([w.job.city, w.car === w.heap, w.job.runs, w.job.prologue, w.job.phase, w.job.debt]).toEqual([to, true, true, false, 'calma', DEBT]);
    expect(Number.isFinite(b.x) && b.x > -40 && w.job.cash > 0 && w.job.account > 0).toBe(true);
    const x = b.x, z = b.z; for (let k = 0; k < 240; k++) stepWorld(w, { ...IDLE, gas: 1 }, { counter: 0.75 }); expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThan(3);
  }
  expect(seen).toEqual([1, 2, 3, 4, 0, 1]);
});

it('il salto non regala il varco e non cancella i soldi già guadagnati', () => {
  const w = createWorld(7); w.job.cash = 123456; const n = open(skip(w)); expect(n.job.cash).toBe(123456); expect(n.job.open).toBe(false); expect(toll(n.job)).toBeGreaterThan(0);
});
