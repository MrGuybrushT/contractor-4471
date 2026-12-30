// Partenze pronte per test e strumenti: il gioco non le usa.
import { createClaw } from '../src/sim/claw';
import { change, stow } from '../src/sim/missions';
import { createRaid } from '../src/sim/raid';
import { DEBT, refresh, setHome } from '../src/sim/trade';
import type { World } from '../src/sim/world';

/** Mette subito alla guida del fuoristrada recuperato, qui, in qualunque quartiere e anche a metà del prologo. Il rottame va in garage. */
export function tryTow(w: World): void {
  const j = w.job; if (!j.boom) j.debt += DEBT;
  Object.assign(j, { prologue: false, drop: -1, boom: true, blast: -1, runs: true, have: { batteria: false, carburatore: false }, mounted: { batteria: true, carburatore: true }, phase: 'calma', loot: null, contract: null, crank: null, serve: null, tow: null, mule: { motore: 2, ruote: 2, impianto: 2, fatto: true } });
  w.raid = createRaid(); setHome(w, true); j.fuel.hero = 1; if (w.car === w.hero && j.ride === 'fuori') return;
  if (w.car === w.hero) { const { x, z, yaw } = w.hero.body; w.car = w.heap; Object.assign(w.heap.body, { x, z, yaw }); } j.ride = 'casa'; change(w);
}
/** Il quartiere degli Sbrega. */
const YARD = 2;
/** Il gancio montato, e il blindato fra i lavori proposti. */
export function tryClaw(w: World): void { tryTow(w); stow(w, w.mark); w.job.grip = true; if (w.city.plan && w.job.city >= YARD) { w.job.claw = createClaw(w); refresh(w); } }
