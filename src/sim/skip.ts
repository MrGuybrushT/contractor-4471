// TEMPORANEO, solo per le prove: da togliere prima dei tester. Cerca "salta" in menu.ts e main.ts, poi elimina questo file e test/salta.test.ts.
import { CITIES } from './city';
import { travel } from './exit';
import type { Save } from './save';
import { DEBT, homePrice, washPrice } from './trade';
import { createRaid } from './raid';
import type { World } from './world';

/** Il quartiere dove porta il salto. Dopo l'ultimo si ricomincia dal primo. */
export const after = (city: number): number => (city + 1) % CITIES.length;
/** Passa al quartiere successivo senza guadagnarselo. Chi salta a metà del prologo o di una fuga le dà per finite: auto che va, debito firmato, qualche soldo. */
export function skip(w: World): Save {
  const j = w.job, to = after(j.city), there = { ...j, city: to }, pocket = Math.ceil(((homePrice(there) + washPrice(there)) * 1.5) / 100) * 100;
  if (!j.boom) j.debt += DEBT;
  Object.assign(j, { prologue: false, drop: -1, boom: true, blast: -1, runs: true, have: { batteria: false, carburatore: false }, mounted: { batteria: true, carburatore: true }, phase: 'calma', loot: null, contract: null, crank: null, serve: null, post: [] });
  for (const g of ['motore', 'gomme', 'ammortizzatori'] as const) j.grades[g] = Math.max(j.grades[g], 2);
  j.cash = Math.max(j.cash, pocket); j.account = Math.max(j.account, pocket); j.fuel.heap = 1; w.raid = createRaid(); w.car = w.heap;
  // il fuoristrada è saltato in aria, anche se nessuno l'ha visto
  if (!j.city) Object.assign(w.hero.body, { x: -400, z: -400, vx: 0, vz: 0, r: 0 });
  return travel(w, to);
}
