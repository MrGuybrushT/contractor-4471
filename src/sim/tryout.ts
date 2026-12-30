// TEMPORANEO, solo per le prove: da togliere prima dei tester. Cerca "prova" in menu.ts e main.ts, poi elimina questo file e il suo test.
import { createClaw } from './claw';
import { change, stow } from './missions';
import { createRaid } from './raid';
import { DEBT, setHome } from './trade';
import type { World } from './world';

/** Mette subito alla guida del fuoristrada recuperato, qui, in qualunque quartiere e anche a metà del prologo. Il rottame va in garage. */
export function tryTow(w: World): void {
  const j = w.job; if (!j.boom) j.debt += DEBT;
  Object.assign(j, { prologue: false, drop: -1, boom: true, blast: -1, runs: true, have: { batteria: false, carburatore: false }, mounted: { batteria: true, carburatore: true }, phase: 'calma', loot: null, contract: null, crank: null, serve: null, tow: null, mule: { motore: 2, ruote: 2, impianto: 2, fatto: true } });
  w.raid = createRaid(); setHome(w, true); j.fuel.hero = 1; if (w.car === w.hero && j.ride === 'fuori') return;
  if (w.car === w.hero) { const { x, z, yaw } = w.hero.body; w.car = w.heap; Object.assign(w.heap.body, { x, z, yaw }); } j.ride = 'casa'; change(w);
}
/** Il quartiere degli Sbrega, e il segno che lì si sta provando il gancio. */
export const YARD = 2, MARK = 'prova-gancio';
/** Il gancio montato e un corriere in giro, senza passare da nessuno. */
export function tryClaw(w: World): void { tryTow(w); stow(w, w.mark); if (!w.job.told.includes(MARK)) w.job.told.push(MARK); w.job.claw = createClaw(w); }
