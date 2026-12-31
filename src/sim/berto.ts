import { dark } from './clock';
import type { World } from './world';

/** Berto, l'auto a noleggio che fa conversazione. È gentile con tutti, anche con chi la sta rubando: glielo ha chiesto il contratto. */
const LINES = {
  furto: ['Ciao, sono Berto! Vedo che non hai le chiavi. Nessun problema: capita al 40% dei clienti.', 'Bentornato a bordo! Non ti ho mai visto. Buon furto, e buon viaggio.', 'Sono Berto. Per rubarmi premi l’acceleratore. Ottimo, vedo che sai già.'],
  fuga: ['Il cliente ci segue. Vuole aggiungere un guidatore?', 'Bella giornata per essere inseguiti. Di dove sei?', 'A sinistra puoi ammirare quello che stiamo per colpire.', 'L’auto dietro è nervosa. Metto un po’ di musica? Non ho la radio. Canto io.', 'Consiglio di svoltare. Qualunque direzione, davvero.', 'Lo sai che questo modello ha fino a due airbag? Ne ha zero. Fino a.'],
  botta: ['Quello è un graffio. Lo aggiungo a quelli che c’erano già.', 'Ahi. Educatamente: ahi.', 'La franchigia ti saluta.', 'Era la mia portiera preferita.'],
  corsa: ['A questa velocità non sono assicurato. Neanche a quella di prima.', 'Che emozione! Di solito mi noleggiano per i traslochi.'],
  buio: ['Fari spenti? Fidati di me: non vedo niente neanch’io.', 'Viaggiamo al buio. Romantico. Di solito poi c’è un muro.'],
  fermo: ['Siamo fermi. Se questa è la destinazione, ha bisogno di una rinfrescata.', 'Il tassametro non c’è. Lo faccio con la bocca: tic, tic, tic.'],
  seminato: ['Non ci segue più. Un po’ mi dispiace: era l’unico che parlava con me.', 'Seminato. Lascio io la recensione: cinque stelle, guida criminale.'],
  arrivo: ['Siamo quasi a casa. Fai finta di niente: entro io per primo.', 'Ecco l’ufficio. Se chiedono dei graffi, c’erano già.'],
  chiacchiera: ['Un cliente una volta mi ha detto grazie. Poi mi ha ridipinto.', 'Hai figli? Io ho avuto un carrello.', 'Se vuoi piangere, i tappetini sono lavabili.', 'Nel vano portaoggetti c’è un guanto. Uno. Non chiedo mai.', 'Prima facevo l’ascensore. Qui si vede più mondo.', 'Mezzavita voleva assumermi. Hanno detto che parlo troppo per avere un debito.'],
} as const;
type Cue = keyof typeof LINES;
/** Secondi dall'ultima frase, dall'ultima corsa a vuoto e da fermi; quanto era intera; che cosa ha già detto. */
export interface Chat { gap: number; still: number; care: number; chased: boolean; home: boolean; n: Partial<Record<Cue, number>>; next: Cue | null }
export const createChat = (): Chat => ({ gap: -2.5, still: 0, care: 100, chased: false, home: false, n: {}, next: 'furto' });
/** Tra una frase e l'altra c'è il tempo di leggerla, e di pentirsi. */
const PAUSE = 6.5, SMALLTALK = 15;

export function stepBerto(w: World, chat: Chat, dt: number): void {
  const c = w.job.contract!, chased = w.job.phase === 'fuga', care = c.care ?? 100, { speed, body: b } = w.car; chat.gap += dt; chat.still = speed < 1 ? chat.still + dt : 0;
  const want = (k: Cue): void => { chat.next ??= k; };
  if (care < chat.care - 5) { chat.care = care; if (chat.next !== 'furto') chat.next = 'botta'; }
  if (chat.chased && !chased) chat.next = 'seminato'; chat.chased = chased;
  if (!chased && !chat.home && Math.hypot(b.x - w.city.wash.x, b.z - w.city.wash.z) < 38) { chat.home = true; want('arrivo'); }
  if (chat.gap > PAUSE && !chat.next) { if (chat.still > 5) { chat.still = -20; want('fermo'); } else if (dark(w.job) > 0.6 && !w.job.lights && !chat.n.buio) want('buio'); else if (speed > 27 && (chat.n.corsa ?? 0) < 2) want('corsa'); }
  if (chat.gap > (chased ? PAUSE + 2 : SMALLTALK)) want(chased ? 'fuga' : 'chiacchiera');
  if (!chat.next || chat.gap < (chat.next === 'furto' ? 0 : chat.next === 'botta' ? 4 : PAUSE)) return;
  const k = chat.next, l = LINES[k], i = chat.n[k] ?? Math.floor(w.time) % l.length; chat.n[k] = i + 1; chat.gap = 0; chat.next = null; w.notices.push({ kind: 'voce', text: `Berto: ${l[i % l.length]!}` });
}
