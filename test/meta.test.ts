import { describe, expect, it } from 'vitest';
import { seedOf } from '../src/sim/city';
import { progress } from '../src/sim/progress';
import { choose, createGuide, duty, heading, picks } from '../src/sim/route';
import { accept, refresh } from '../src/sim/trade';
import { travel } from '../src/sim/exit';
import { restore } from '../src/sim/save';
import { begin } from '../src/sim/prologue';
import { createWorld } from '../src/sim/world';

/** Una partita avviata nel quartiere `n`, col rottame sull'ingresso. */
function ready(n: number) {
  const w = createWorld(seedOf(n)), j = w.job; Object.assign(j, { city: n, boom: true, runs: true }); w.car = w.heap; const e = w.city.entry ?? w.city.start; Object.assign(w.heap.body, { x: e.x + 26, z: e.z }); j.debt = 500000; return w;
}
describe('la destinazione', () => {
  it.each([0, 1, 2, 3, 4])('quartiere %i: ogni meta si raggiunge per strada, e in poco tempo', (n) => {
    const w = ready(n), g = createGuide(w); let worst = 0;
    const goals = [...picks(w), ...w.job.stops.map((s) => ({ x: s.x, z: s.z, letter: 'P', name: s.name, moving: false }))]; expect(goals.length).toBeGreaterThan(10);
    for (const h of picks(w)) {
      w.job.pin = h.letter; const t = performance.now(); g.update(); worst = Math.max(worst, performance.now() - t);
      const p = g.path, last = p[p.length - 2]!; expect(g.to?.letter).toBe(h.letter); expect(Math.hypot(last[0] - h.x, last[1] - h.z), h.name).toBeLessThan(9);
      for (let i = 1; i < p.length - 1; i++) expect(Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]), h.name).toBeLessThan(12);
      if (w.city.roads) { const off = p.filter(([x, z]) => (w.city.roads!(x, z)?.d ?? 99) > 7).length; expect(off / p.length, `${h.name} fuori strada`).toBeLessThan(0.35); }
    }
    w.job.pin = ''; for (const s of w.job.stops) { refresh(w); w.job.contract = { ...w.job.offers[0]!, from: w.job.stops.indexOf(s), stage: 'ritiro', left: 0, hits: 0 }; g.update(); const last = g.path[g.path.length - 2]!; expect(Math.hypot(last[0] - s.x, last[1] - s.z), s.name).toBeLessThan(9); }
    expect(worst).toBeLessThan(80);
  });
  it('la decide il lavoro; a mani vuote chi guida, e arrivati si spegne', () => {
    const w = ready(0), j = w.job, g = createGuide(w); expect(heading(w)).toBeNull(); choose(w, 1); expect(heading(w)!.letter).toBe('I'); choose(w, -1); expect(j.pin).toBe(''); choose(w, -1); expect(j.pin).toBe('U');
    refresh(w); accept(w, 0); expect(duty(w)!.letter).toBe('P'); g.update(); expect(g.to!.letter).toBe('P'); expect(g.left).toBeGreaterThan(0);
    j.contract = null; j.phase = 'fuga'; expect(heading(w)).toBeNull(); j.phase = 'calma'; j.pin = 'B'; Object.assign(w.car.body, { x: j.bank.bay.x, z: j.bank.bay.z }); g.update(); expect([j.pin, g.to]).toEqual(['', null]);
  });
  it('carcassa al gancio: si va da Bielle; rapina: al garage, o dagli Sbrega se non ce n’è uno', () => {
    const w = ready(2), j = w.job; refresh(w); j.contract = { ...j.offers[0]!, kind: 'blindato', stage: 'consegna', left: 0, hits: 1 }; expect(duty(w)!.letter).toBe('S'); j.home = true; expect(duty(w)!.letter).toBe('G');
    j.contract = null; j.tow = { body: w.city.wrecks[0]! } as never; expect(duty(w)!.letter).toBe('O');
  });
});
describe('la batteria del telefono', () => {
  it('parte dal 3%, sale coi traguardi, non cala mai cambiando quartiere e non finisce senza il finale', () => {
    const n = createWorld(seedOf(0)); begin(n); expect(progress(n)).toBe(3); const w = ready(0), j = w.job; expect(progress(w)).toBe(8);
    j.home = j.wash = j.open = true; expect(progress(w)).toBe(20); j.debt /= 2; expect(progress(w)).toBe(28); const z = createWorld(seedOf(1)); restore(z, travel(w, 1)); expect(progress(z)).toBe(28);
    const y = createWorld(seedOf(0)); restore(y, travel(z, 0)); expect(progress(y)).toBe(28);
    j.debt = 0; j.grip = j.mule.fatto = true; w.elsewhere = Object.fromEntries([1, 2, 3].map((c) => [c, { job: { city: c, home: true, wash: true, open: true } }])) as never; expect(progress(w)).toBe(80);
  });
});
