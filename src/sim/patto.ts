import type { Job } from './job';
import { send } from './phone';
import { along } from './plan';
import { money } from './trade';
import type { World } from './world';

/** Il bivio del quarto quartiere: saldato il debito si diventa soci di Mezzavita, oppure ci si mette d'accordo con chi vuole comprarla. Si sceglie una volta sola. */
export interface Pact { side: 'no' | 'riposo' | 'socio'; /** Quanto costa Mezzavita adesso. */ price: number; /** Corrieri rovinati da socio. */ ruined: number }
/** Quartiere in cui si sceglie, contando da zero. */
export const FORK = 3;
/** Prezzo di partenza e quello sotto cui non scende; quota da socio per ogni corriere, e corrieri per ogni lavoro concluso. */
export const ASKED = 10_000_000, LEAST = 7_000_000, QUOTA = 50_000, HEADS = 3;
/** Di quanto cala il prezzo per ogni cassaforte e per ogni corriere rimasto senza carico. */
export const DENT = { cassaforte: 100_000, corriere: 40_000 } as const;
export const createPact = (): Pact => ({ side: 'no', price: ASKED, ruined: 0 });
/** Le due offerte sono sul tavolo. */
export const torn = (j: Job): boolean => j.pact.side === 'no' && j.city >= FORK && !j.debt && j.told.includes('p-offerta');
export const PUPIL = 'Il 4472, al telefono';

export function sign(w: World, side: 'riposo' | 'socio'): void {
  const j = w.job; if (!torn(j)) return; j.pact.side = side;
  if (side === 'socio') {
    if (!j.contract) j.offers = []; w.notices.push({ kind: 'soldi', text: 'Socio di Mezzavita. La penna te la addebitano.' });
    send(w, 'Mezzavita Soci', `Benvenuto tra noi, Collaboratore 4471. A ogni lavoro che concludi, ${HEADS} colleghi perdono il carico: ${money(QUOTA)} a testa sul tuo conto. I blindati non si toccano più: adesso sono anche tuoi.`, 4);
  } else {
    w.notices.push({ kind: 'pezzo', text: 'Affare fatto. La sua mano era fredda, il resto anche.' });
    send(w, 'Cavalier Riposo', `Carissimo, siamo d’accordo: io metto la pazienza, tu il nome. Ogni cassaforte tolta a Mezzavita ne abbassa il prezzo di ${money(DENT.cassaforte)}, ogni corriere senza carico di ${money(DENT.corriere)}. Sotto i ${money(LEAST)} non scende: i muri sono buoni.`, 4);
    send(w, PUPIL, 'Il Cavaliere mi ha assunto. Porto un carro, vado piano, nessuno si lamenta. Se tocchi un blindato, una delle due scorte la fermo io. Ho dei conti aperti con chi porta via le cose.', 30);
  }
}
/** Un colpo a Mezzavita: vale come sconto solo per chi ha un patto. */
export function strike(w: World, what: keyof typeof DENT, n = 1): void {
  const p = w.job.pact; if (p.side !== 'riposo' || p.price <= LEAST) return; p.price = Math.max(LEAST, p.price - DENT[what] * n);
  send(w, 'Cavalier Riposo', p.price <= LEAST ? `Sono commosso, e per mestiere non mi capita. ${money(LEAST)}: più giù di così ci sono solo i miei clienti.` : `Mezzavita oggi vale ${money(p.price)}. Sta peggiorando, e io di queste cose me ne intendo.`, 12);
}

const CALLS = [
  'Mi hanno ripreso, per recuperare il debito. Un’altra cassa, un altro buco. Adesso devo un milione. A te come va?',
  'Era il mio primo giorno. La cassa è caduta da sola. Dicono che fissarla era compito mio.',
  'Chiamo per il buco. Il mio, dico. Mi hanno dato questo numero per i reclami.',
  'Ho legato tutto due volte. Ho anche le foto. Mi hanno risposto che le foto si pagano a parte.',
  'Mia figlia ha visto il cratere al telegiornale. Mi ha riconosciuto dal parcheggio.',
  'Ma tu non eri uno di noi?',
] as const;
const dice = (n: number): number => { const s = Math.sin(n * 71.7 + 3.3) * 43758.5453; return s - Math.floor(s); };
/** Lavoro concluso da socio: soldi subito, un buco nuovo e qualcuno che telefona. Solo da queste parti in poi: nei quartieri vecchi non è rimasto nessuno da rovinare. */
export function dividend(w: World): void {
  const j = w.job, p = j.pact; if (p.side !== 'socio' || j.city < FORK) return; const n = Math.floor(p.ruined / HEADS), who = 4472 + (n ? 1 + ((n * 7) % 90) : 0); p.ruined += HEADS; j.account += QUOTA * HEADS;
  w.notices.push({ kind: 'soldi', text: `${HEADS} colleghi in meno: +${money(QUOTA * HEADS)} sul conto.` }); send(w, `Collaboratore ${who}`, CALLS[n ? 1 + ((n - 1) % (CALLS.length - 1)) : 0]!, 10);
  const { city: c, car: { body: b } } = w; if (!c.plan) return; const busy = [c.garage, c.home, c.wash, c.exit, ...(c.entry ? [c.entry] : []), j.shop.bay, j.bank.bay, j.places.attilio, w.desk, w.stand, ...j.stops, w.hero.body, w.heap.body], far = (a: { x: number; z: number }, q: { x: number; z: number }): number => Math.hypot(a.x - q.x, a.z - q.z);
  const l = along(c.plan, 7, 12).filter((q) => far(q, b) > 60 && !busy.some((o) => far(o, q) < 16)), q = l[Math.floor(dice(p.ruined + w.time) * l.length)]; if (q) j.hole = { x: Math.round(q.x * 100) / 100, z: Math.round(q.z * 100) / 100 };
}
/** Una riga per la pagina della banca. */
export const quote = (j: Job): string[] => (j.city >= FORK && (j.told.includes('p-statuto') || j.pact.side !== 'no') ? [`Mezzavita costa ${money(j.pact.price)}`] : []);
export const sound = (p: unknown): boolean => { const q = p as Pact | null; return !!q && ['no', 'riposo', 'socio'].includes(q.side) && Number.isFinite(q.price) && q.price >= LEAST && q.price <= ASKED && Number.isInteger(q.ruined) && q.ruined >= 0 && q.ruined < 1e6; };
