import type { Job } from './job';
import { send } from './phone';
import { homePrice, net } from './trade';
import type { World } from './world';

/** Il giro del sole, in secondi di gioco: venti minuti di giorno, dalle 7 alle 19, e dieci di notte. `sun` vale -1 finché l'orologio non è partito. */
export const DAY = 1200, NIGHT = 600, CYCLE = DAY + NIGHT;
/** Da quando l'orologio diventa rosso: mancano due minuti e mezzo al buio. */
const LATE = DAY - 150;
/** La prima volta si parte dalle 14: otto minuti abbondanti per comprarsi un tetto. */
const START = 700;
/** Dove ci si sveglia: a giorno appena fatto, o a buio appena fatto. */
const MORNING = 20, EVENING = DAY + 60;
export const ALWAYS_DAY = -1;

export const isNight = (j: Job): boolean => j.sun >= DAY;
export const late = (j: Job): boolean => j.sun >= LATE && j.sun < DAY;
const ease = (v: number): number => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
/** Quanto è buio, da 0 a 1: il tramonto dura due minuti e mezzo, l'alba poco più di due. */
export function dark(j: Job): number { const t = j.sun; return t < 0 ? 0 : t < MORNING * 3 ? 1 - ease((t + 80) / 140) : t < 1500 ? ease((t - (DAY - 90)) / 150) : 1 - ease((t - (CYCLE - 80)) / 140); }
/** L'ora sul telefono, a scatti di cinque minuti. Vuota finché l'orologio non è partito. */
export function time(j: Job): string { if (j.sun < 0) return ''; const h = isNight(j) ? 19 + (j.sun - DAY) / 50 : 7 + j.sun / 100, m = Math.floor((h % 24) * 12) * 5; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }

/** Da quanto lontano si viene visti, rispetto al giorno. A fari spenti molto meno; con addosso l'acqua dell'autolavaggio, o col reattore, spegnerli non serve. */
const DIM = 0.43, GLOW = 1.25;
export function glare(w: World): number { const j = w.job; return dark(j) < 0.5 ? 1 : (w.car === w.heap && j.extras.reattore) || j.shine[w.car === w.hero ? 'hero' : 'heap'] > 8 ? GLOW : j.lights ? 1 : DIM; }

const once = (j: Job, id: string): boolean => !j.told.includes(id) && !!j.told.push(id);
/** I lavori sul telefono cambiano con la luce, ma quello accettato resta. */
const turn = (j: Job): void => { if (!j.contract) j.offers = []; };
export function stepClock(w: World, dt: number): void {
  const j = w.job;
  if (j.sun < 0) {
    // la prima notte aspetta: arriva solo quando ci si può permettere un garage
    if (!j.boom || !j.runs || (!j.home && !j.city && j.account + net(j.cash) < homePrice(j))) return;
    j.sun = START; if (once(j, 'orologio')) send(w, 'Mezzavita Risorse Umane', 'Gentile Collaboratore 4471, da oggi esiste anche la notte. Trovi l’ora accanto alla batteria: quando diventa rossa sta per fare buio. Chi ha un garage ci dorme. Chi non lo ha, lavora.', 2); return;
  }
  const was = j.sun; j.sun = (was + dt) % CYCLE;
  if (was < LATE && j.sun >= LATE && once(j, 'tramonto')) send(w, 'Ines', 'Krrr. Tra poco è buio, e la pompa chiude fino alle 7. Pieno adesso, o tubo e relitti dopo. Io ti ho avvisato, krrr, gratis.', 0);
  if (was < DAY && j.sun >= DAY) {
    turn(j); w.notices.push({ kind: 'avviso', text: 'È notte.' }); if (once(j, 'notte')) send(w, 'Una voce gentile', 'Buonasera, carissimo. Di notte i lavori sono peggiori e pagano la metà in più: li trovi nel telefono. A fari spenti ti vedono molto meno. Anche i muri, ma quelli non inseguono.', 3);
  }
  if (j.sun < was) { turn(j); j.lights = true; w.notices.push({ kind: 'avviso', text: 'È giorno. Ha smesso di nascondere le cose.' }); }
}
/** Dormire salta al prossimo cambio di luce. Le attività non incassano: di notte le spazzole dormono con te. */
export function sleep(w: World): void { const j = w.job; if (j.sun < 0) return; j.sun = isNight(j) ? MORNING : EVENING; j.lights = true; turn(j); once(j, 'tramonto'); }
