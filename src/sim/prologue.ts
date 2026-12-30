import { ignite, stall } from './job';
import { send } from './phone';
import { PLANS } from './plan';
import { createRaid, stepRaid } from './raid';
import type { World } from './world';

/** Da quando la cassa si stacca a quando la strada smette di esserci, in secondi. */
export const FALL = 0.75;
/** Raggio e profondità del buco, in metri: si sente, non si resta dentro. */
export const HOLE = 1.6; const DEEP = 0.24;
/** Secondi dopo i quali il motore si arrende e riparte da solo. */
const MERCY = 18;
/** Chi telefona subito dopo, come se sapesse già tutto. */
export const CALLER = 'Attilio, al telefono';
/** Dove andrebbero consegnate le scorie. La via non è su nessuna mappa: nessuno lo fa notare. */
export const NOWHERE = { street: 'via dei Giardini 12', x: PLANS[7]!.goal![0], z: PLANS[7]!.goal![1] } as const;

/** Primo giorno, e ultimo: si parte con le scorie sul tetto. Solo per una partita nuova nel primo quartiere. */
export function begin(w: World): void {
  const j = w.job; j.prologue = true; w.raid = createRaid(); j.offers = []; j.mail = []; j.post = [];
  send(w, 'Mezzavita Consegne', `Collaboratore 4471, hai una cassa di scorie sul tetto. Va in ${NOWHERE.street}, la P sulla mappa. Non aprirla. Non annusarla.`, 1);
  send(w, 'Mezzavita Consegne', 'Le cinghie le abbiamo strette noi. Se cade qualcosa è colpa tua.', 11);
}

export function stepPrologue(w: World, dt: number): void {
  const j = w.job, b = w.car.body;
  j.driven += Math.hypot(b.vx, b.vz) * dt;
  const h = stepRaid(w, dt, FALL, NOWHERE);
  // chi non riesce, o non ci prova, riparte lo stesso: il prologo non si pianta su un pedale
  if (j.crank?.stall !== undefined) { j.crank.stall += dt; if (w.raid.phase === 'finita' && j.crank.stall > MERCY) ignite(w); }
  if (j.drop >= 0) { j.drop += dt; if (j.drop >= FALL) { j.drop = -1; stall(w); w.notices.push({ kind: 'crollo', text: '' }); } return; }
  if (!j.prologue || !h) return;
  j.prologue = false; j.drop = 0; j.hole = { x: Math.round(h.x * 100) / 100, z: Math.round(h.z * 100) / 100 };
  send(w, 'Mezzavita Consegne', 'Il sensore segna zero casse e una strada in meno. Molto bene. Cioè, molto male.', 2.5);
  send(w, 'Mezzavita Risorse Umane', 'Collaboratore 4417, il tuo contratto è finito per fissaggio negligente del carico. Trovati un altro mezzo e valuta il licenziamento da una a cinque stelle.', 7);
  send(w, 'Mezzavita Risorse Umane', 'Errata corrige: il licenziato è il 4471. Il 4417 ci ha ringraziato lo stesso.', 20);
  send(w, CALLER, 'Ho sentito del buco. Ti serve un’auto: ce n’è una di nessuno, la R. Batteria e carburatore ce li ho io, la A. Novantacinque l’uno.', 28);
  send(w, 'Mezzavita Flotta', 'Il fuoristrada ti resta per il preavviso. Non affezionarti.', 40);
  send(w, 'Mezzavita Reclami', 'Gentile NOME_COLLABORATORE, il modulo per i reclami è fuori servizio dal giorno dell’apocalisse. Per segnalarlo, usa il modulo.', 54);
}

/** Quanto scende la strada in un punto, per colpa del giocatore. */
export function sink(j: World['job'], x: number, z: number): number {
  const h = j.hole; if (!h || j.drop >= 0) return 0; const d = Math.hypot(x - h.x, z - h.z) / HOLE; return d >= 1 ? 0 : DEEP * (1 - d * d) ** 2;
}
/** Vero finché non ha telefonato nessuno: fino ad allora non c'è niente da fare, solo da leggere. */
export const jobless = (j: World['job']): boolean => j.post.some((m) => m.from === CALLER);
