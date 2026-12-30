import { describe, expect, it } from 'vitest';
import { IDLE } from '../src/sim/car';
import { leaveCrank, stepCrank } from '../src/sim/job';
import { begin } from '../src/sim/prologue';
import { createWorld, stepWorld, type World } from '../src/sim/world';

/** Dal primo metro al motore che riparte. `skill` decide quando si dà gas durante l'avviamento. */
const play = (skill: (w: World) => number) => {
  const w = createWorld(7); begin(w); let off = 0, early = false, moved = 0;
  for (let i = 0; i < 120 * 120; i++) {
    const c = w.job.crank; stepCrank(w, c ? skill(w) : 0, 1 / 120); stepWorld(w, { ...IDLE, gas: 0.5 }, { counter: 0.75 }); w.events.length = w.notices.length = 0;
    if (c) { off += 1 / 120; if (off > 6) moved = Math.max(moved, w.car.speed); if (!w.job.crank) { early = w.raid.phase !== 'finita'; break; } }
  }
  return { w, off, early, moved };
};
describe('lo scoppio del prologo', () => {
  it('spegne il motore e chi è bravo riparte, ma mai prima che siano spariti', () => {
    const { w, off, early, moved } = play(({ job: { crank: c } }) => (c!.window > 0 && c!.window < 0.6 ? 1 : 0)); expect(w.job.hole).not.toBeNull(); expect(w.job.crank).toBeNull(); expect(early).toBe(false); expect(off).toBeGreaterThan(4); expect(off).toBeLessThan(18); expect(moved).toBeLessThan(0.5);
    const x = w.car.body.x, z = w.car.body.z; for (let i = 0; i < 240; i++) stepWorld(w, { ...IDLE, gas: 1 }, { counter: 0.75 }); expect(Math.hypot(w.car.body.x - x, w.car.body.z - z)).toBeGreaterThan(3); expect(w.job.runs).toBe(false);
  });
  it('non si pianta se si sbaglia sempre, o se non si tocca niente, e non si può scendere', () => {
    for (const skill of [() => 1, () => 0, (w: World) => (Math.sin(w.time * 40) > 0 ? 1 : 0)]) { const { w, early } = play(skill); expect(w.job.crank).toBeNull(); expect(early).toBe(false); expect(w.car).toBe(w.hero); }
    const w = createWorld(7); begin(w); for (let i = 0; i < 60 * 120 && !w.job.crank; i++) stepWorld(w, { ...IDLE, gas: 0.5 }, { counter: 0.75 }); leaveCrank(w); expect(w.job.crank).not.toBeNull(); expect(w.car).toBe(w.hero);
  });
});
