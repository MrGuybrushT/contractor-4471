import { hidden, inside } from './den';
import { isNight } from './clock';
import { boss } from './fence';
import type { World } from './world';

/** Di notte qualcuno aspetta fuori dal garage. Non può entrare: fuma, e prima o poi se ne va. Si vede solo dal monitor. */
export interface Lurk { /** Secondi passati al chiuso. */ shut: number; /** Quanto resta ancora, zero se non c'è nessuno. */ left: number; /** Per stanotte ha già deciso se venire. */ done: boolean }
export const createLurk = (): Lurk => ({ shut: 0, left: 0, done: false });
const ARRIVES = 4, STAYS = 38, MORE = 24, ODDS = 0.5;
const dice = (n: number): number => { const s = Math.sin(n * 57.31 + 2.7) * 43758.5453; return s - Math.floor(s); };
/** `come` lo mette in strada, `chase` lo sveglia, `leave` lo manda a casa. */
export function stepLurk(w: World, dt: number, { come, chase, leave }: { come: () => boolean; chase: () => void; leave: () => void }): void {
  const j = w.job, l = j.lurk, night = isNight(j); if (!night) l.done = false;
  if (l.left > 0) {
    if (j.phase !== 'calma') { l.left = 0; return; }
    if (!inside(w)) { l.left = 0; chase(); return; }
    if ((l.left -= dt) <= 0 || !night) { l.left = 0; w.notices.push({ kind: 'avviso', text: `${boss(j).name}: finite le sigarette. Via libera.` }); leave(); }
    return;
  }
  l.shut = night && !l.done && hidden(w) && j.phase === 'calma' && j.boom && j.runs ? l.shut + dt : 0; if (l.shut < ARRIVES) return;
  // la prima volta viene di sicuro, poi una notte sì e una no
  l.done = true; const first = !j.told.includes('appostato'); if ((!first && dice(w.time) > ODDS) || !come()) return;
  if (first) j.told.push('appostato'); l.left = STAYS + MORE * dice(w.time + 1);
  w.notices.push({ kind: 'avviso', text: first ? `Guarda il monitor: ${boss(j).name} aspetta fuori, e fuma. Qui non entra. Quando finisce le sigarette se ne va.` : `${boss(j).name} aspetta fuori, e fuma.` });
}
