import { DEBT } from './trade';
import type { World } from './world';

/** A che punto è il gioco, da 3 a 100: è la batteria del telefono. È un telefono di Mezzavita, e si carica solo rovinandola. */
const FULL = 100, FLAT = 3;
/** Quanto carica ogni traguardo. L'ultimo è comprare Mezzavita, e porta al cento per cento: finché il finale non c'è, ci si ferma prima. */
const HEAP = 5, GARAGE = 2, BUSINESS = 2, GATE = 8, MULE = 4, HOOK = 4, DEBTLESS = 16, QUARTERS = 4;
/** Quello che manca, cioè 20, lo vale l'acquisto. */
export const BUYOUT = FULL - FLAT - HEAP - (GARAGE + BUSINESS + GATE) * QUARTERS - MULE - HOOK - DEBTLESS;

export function progress(w: World): number {
  const j = w.job, all = [j, ...Object.values(w.elsewhere).map((l) => l.job)].filter((q) => q.city < QUARTERS);
  const quarters = all.reduce((s, q) => s + (q.home ? GARAGE : 0) + (q.wash ? BUSINESS : 0) + (q.open ? GATE : 0), 0);
  const debt = j.boom ? DEBTLESS * Math.max(0, Math.min(1, 1 - j.debt / DEBT)) : 0; // prima dello scoppio non si deve niente a nessuno, e non è merito tuo
  return Math.min(FULL, Math.floor(FLAT + (j.runs ? HEAP : 0) + quarters + (j.mule.fatto && !j.mule.rotto ? MULE : 0) + (j.grip ? HOOK : 0) + debt));
}
