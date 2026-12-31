import { hot } from './claw';
import { jobless } from './prologue';
import { createDoor, pave, room } from './den';
import type { Job } from './job';
import { isNight } from './clock';
import { AFTER, begun, bruise, cleared, dirge, dress, guest, loaded, nightly, ordinary, parcel, plain, share, special, type Kind } from './missions';
import { dividend } from './patto';
import { business, jobDone, SPARE, stepBusiness } from './business';
import { TOUGH } from './parts';
import { send } from './phone';
import type { World } from './world';

/** Consegne, debito, conto e reputazione: di che cosa si vive e a chi si deve. */
export interface Stop { name: string; /** "dal Notaio", "al Notaio": in italiano non si improvvisa. */ from: string; to: string; x: number; z: number; yaw: number; sign: number }
export interface Offer { from: number; to: number; cargo: string; pay: number; /** Secondi concessi dal ritiro, 0 se non c'è fretta. */ limit: number; /** Lavoro di Mezzavita: paga poco, ma non chiede referenze. */ house: boolean; /** Lavoro speciale, vedi `missions.ts`. */ kind?: Kind; /** Preso di notte: paga la metà in più. */ night?: boolean }
export interface Contract extends Offer { stage: 'ritiro' | 'consegna' | 'caccia'; left: number; hits: number; /** Quanto è rimasto intero, credibile o dignitoso, da 0 a 100. */ care?: number; /** Chi ha offerto il doppio. */ bid?: { to: number; pay: number }; /** Giro col carro funebre: indirizzi che mancano, in ordine. */ tour?: number[]; /** Il ladro di bare si è già fatto vivo. */ stung?: boolean }
export interface Trade {
  account: number; debt: number; /** Da 0 a 100. */ rep: number; offers: Offer[]; contract: Contract | null;
  /** Giri di lavori proposti finora: da qui escono i prossimi. */ round: number; done: number;
  /** Garage comprato e contanti lasciati lì; attività del quartiere comprata, quale dipende da `business.ts`, e incasso da ritirare. */ home: boolean; stash: number; wash: boolean; till: number;
  /** Secondi dall'ultimo pezzo messo da parte e pezzi già ritirati. */ spare: number; finds: number; /** Regole con cui si tengono i conti: serve a riconoscere le partite vecchie. */ books: number;
  /** Fuoristrada rubato: non c'è, in garage, o in giro al posto del rottame. */ ride: 'no' | 'casa' | 'fuori'; /** Contratti chiusi in questo quartiere e ultimo lavoro speciale fatto: non torna subito. */ deals: number; latest: string;
}

/** Quanto vuole la guardia di ogni quartiere, in contanti. Oltre il secondo le cifre sono provvisorie: si tarano giocando. */
export const TOLLS = [5000, 40000, 300000, 2000000, 2000000] as const;
/** Quanto rende e quanto costa la vita, quartiere per quartiere, rispetto al primo. */
const RATES = [1, 6, 45, 300, 300] as const;
const of = <T>(l: readonly T[], j: { city: number }): T => l[Math.min(j.city, l.length - 1)]!;
export const toll = (j: Job): number => of(TOLLS, j);
export const rate = (j: { city: number }): number => of(RATES, j);
/** Il debito nasce quando salta in aria il fuoristrada. Non si estingue lavorando: è fatto apposta. */
export const DEBT = 500000, FEE = 5, CUT = 0.1, RATE = 100;
export const INVOICE = 'Fattura 4471. Veicolo $4.000. Buco nella strada $96.000. Scorie disperse $150.000. Danno d’immagine $249.999. Questo messaggio $1. Totale $500.000.';
/** Garage e attività: roba onesta, si paga dal conto. L'incasso si accumula fino al tetto e aspetta, senza scadenze. */
const HOME = 500, WASH = 800, FULL = 800;
export const homePrice = (j: Job): number => HOME * rate(j);
/** Il noleggio rende più di tutte, e costa di conseguenza: metà dell'incasso sono graffi. */
export const yield_ = (j: { city: number }): number => (business(j) === 'noleggio' ? 1.5 : 1);
export const washPrice = (j: { city: number }): number => WASH * rate(j) * yield_(j);
export const washFull = (j: { city: number }): number => FULL * rate(j) * yield_(j);
/** `sign` è l'insegna in `render/signs.ts`. La posizione è l'isolato più i metri dal suo spigolo. */
export const ADDRESSES: { name: string; from: string; to: string; lot: [number, number]; dx: number; sign: number }[] = [
  { name: 'Pompe Funebri', from: 'dalle Pompe Funebri', to: 'alle Pompe Funebri', lot: [0, 0], dx: 38, sign: 3 },
  { name: 'Dentista', from: 'dal Dentista', to: 'al Dentista', lot: [3, 0], dx: 7, sign: 2 },
  { name: 'Erboristeria', from: 'dall’Erboristeria', to: 'all’Erboristeria', lot: [0, 1], dx: 7, sign: 7 },
  { name: 'Notaio', from: 'dal Notaio', to: 'al Notaio', lot: [3, 2], dx: 36, sign: 8 },
  { name: 'Trattoria', from: 'dalla Trattoria', to: 'alla Trattoria', lot: [1, 3], dx: 8, sign: 9 },
  { name: 'Scuola Guida', from: 'dalla Scuola Guida', to: 'alla Scuola Guida', lot: [2, 2], dx: 7, sign: 5 },
];
const CARGO: readonly (readonly [string, string, string])[] = [
  ['un’urna, piena a metà', 'fiori quasi freschi', 'un cliente impaziente, in scatola'],
  ['un molare per ruota posteriore', 'anestetico, forse', 'una dentiera con camera d’aria'],
  ['una tisana che ticchetta', 'camomilla luminosa', 'ortiche da compagnia'],
  ['un testamento ancora tiepido', 'un’eredità di debiti', 'firme sfuse'],
  ['una lasagna, da non piegare', 'brodo di provenienza riservata', 'il conto di un altro'],
  ['una patente scritta a matita', 'un freno di scorta', 'le scuse di un istruttore'],
];

export function createTrade(): Trade { return { account: 0, debt: 0, rep: 50, offers: [], contract: null, round: 0, done: 0, home: false, stash: 0, wash: false, till: 0, spare: 0, finds: 0, books: 1, ride: 'no', deals: 0, latest: '' }; }
export const money = (n: number): string => `$${String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.')}`;
/** Stelle da corriere, a mezzi punti: venti punti di reputazione fanno una stella. */
export const stars = (rep: number): number => (rep > 0 ? Math.max(0.5, Math.round(rep / 10) / 2) : 0.5);
export const TITLES = ['Pericolo pubblico', 'Persona informata sui fatti', 'Incensurato sospetto', 'Quasi affidabile', 'Cittadino modello'] as const;
export const standing = (rep: number): string => TITLES[Math.min(4, Math.max(0, Math.round(stars(rep) + 0.01) - 1))]!;
/** Tanto alza un lavoro onesto, tanto abbassa uno disonesto: mezza stella una consegna, una intera un contratto. Andare male non è essere disonesti: chi sbaglia perde i soldi, non le stelle. */
export const FAME = 10;
const DEALS: readonly (Kind | undefined)[] = ['credito', 'funebre', 'estinto', 'corteo', 'ordine', 'sabota', 'blindato'];
export function esteem(j: Job, sign: 1 | -1, kind?: Kind): void { j.rep = Math.max(0, Math.min(100, j.rep + sign * FAME * (DEALS.includes(kind) ? 2 : 1))); }
/** Le stelle aprono porte, non danno multe: da quattro in su i clienti onesti, da una in giù quelli che pagano in contanti. In mezzo, il lavoro di tutti. */
export const HIGH = 4, LOW = 1;
export const circle = (j: Job): 'alto' | 'basso' | 'mezzo' => (stars(j.rep) >= HIGH ? 'alto' : stars(j.rep) <= LOW ? 'basso' : 'mezzo');
/** Che cosa cambia agli estremi della scala: mancia di chi si fida, prezzo della benzina da Ines, sovrapprezzo su refurtiva e pacchi venduti. */
export const TIP = 0.15, PUMP = { alto: 0.8, mezzo: 1, basso: 1.25 } as const, HOT = 1.3;
/** Mezze stelle che un'offerta sposta, col segno. Zero se decide chi guida, a lavoro fatto. */
export const stake = (o: Offer): number => (o.kind === 'credito' || o.kind === 'rientro' || o.kind === 'carro' ? 0 : o.kind === 'funebre' || o.kind === 'ordine' || o.kind === 'sabota' || o.kind === 'blindato' ? -2 : o.kind === 'sporco' ? -1 : dirge(o.kind) ? 2 : 1);
const GATES = { alto: 'clienti fidati, mance e pieno scontato', basso: 'lavori sporchi, ma la benzina costa di più' } as const;
/** Che cosa succede alla reputazione accettando: lo si legge prima, non dopo. */
export function stakes(j: Job, o: Offer): string {
  const n = stake(o); if (!n) return 'Una stella in più o in meno: decidi tu, davanti al debitore';
  const was = circle(j), now = circle({ ...j, rep: Math.max(0, Math.min(100, j.rep + n * FAME)) }), size = `${Math.abs(n) > 1 ? 'Una stella' : 'Mezza stella'} in ${n > 0 ? 'più' : 'meno'}`;
  return was === now ? (was === 'mezzo' ? size : `${size}. Resti in fascia ${was === 'alto' ? 'alta' : 'bassa'}`) : now !== 'mezzo' ? `${size}. Apre ${GATES[now]}` : `${size}. Perdi ${was === 'alto' ? GATES.alto : 'i lavori sporchi, e la benzina torna normale'}`;
}
/** Chi scrive quando si entra in una fascia o se ne esce. La voce gentile delle Pompe Funebri non si presenta: per quello c'è tempo. */
function moved(w: World, was: ReturnType<typeof circle>): void {
  const j = w.job, now = circle(j); if (now === was) return; const say = (from: string, text: string): void => send(w, from, text, 9);
  if (now === 'alto') say('Mezzavita Valutazioni', `Quattro stelle. Da adesso i clienti chiedono di te e lasciano il ${TIP * 100}% di mancia, e Ines ti fa il 20% di sconto sul pieno. Non affezionarti: è a noleggio.`);
  else if (now === 'basso') say(j.city ? 'Pompe Funebri Rapide' : 'Una voce gentile', `Carissimo 4471, una stella! Finalmente un professionista. Lavori sporchi in contanti, e tutto quello che non è tuo vale il 30% in più. La benzina invece costa il 25% in più: Ines ha una morale.`);
  else if (was === 'alto') say('Mezzavita Valutazioni', 'Sotto le quattro stelle: niente mance, niente sconto. I clienti fidati si fidano di un altro.');
  else say(j.city ? 'Pompe Funebri Rapide' : 'Una voce gentile', 'Carissimo, più di una stella? Capita a tutti un momento di onestà. Ines torna al prezzo normale, noi aspettiamo che ti passi.');
}
/** La riga sotto le offerte: dove portano le stelle, in su e in giù. */
export function doors(j: Job): string {
  return circle(j) === 'alto' ? `Clienti fidati, mance del ${TIP * 100}%, pieno scontato` : circle(j) === 'basso' ? `${j.city ? 'Pompe Funebri' : 'Lavori sporchi'}, refurtiva +30%, benzina +25%` : j.city ? `Da ${HIGH} stelle paga doppia, da ${LOW} in giù Pompe Funebri` : `Da ${HIGH} stelle clienti che pagano doppio, da ${LOW} in giù lavori sporchi`;
}
export const late = (c: Contract): boolean => c.limit > 0 && c.left <= 0;

const dice = (n: number): number => { const s = Math.sin(n * 91.73 + 4.1) * 43758.5453; return s - Math.floor(s); };
/** Tre lavori sul telefono, mai due uguali: uno tranquillo di Mezzavita, che non manca a nessuno, uno storto o speciale, uno che dipende dalle stelle. */
export function refresh(w: World): void {
  const j = w.job, n = j.stops.length; j.offers = []; j.round++; const night = isNight(j), [odd, met] = night ? nightly(w) : [special(w), guest(w)];
  [undefined, odd, met].forEach((kind, k) => {
    const house = !k, s = j.round * 7 + k * 31; let from = Math.floor(dice(s) * n); while (j.offers.some((o) => o.from === from)) from = (from + 1) % n;
    const to = (from + 1 + Math.floor(dice(s + 1) * (n - 1))) % n, a = j.stops[from]!, b = j.stops[to]!, far = Math.abs(a.x - b.x) + Math.abs(a.z - b.z), base = (45 + far * 0.4) * (house ? 0.6 : 1);
    const o = dress(w, { from, to, house, cargo: house ? 'scorie, ma etichettate bene' : CARGO[from]![Math.floor(dice(s + 2) * 3)]!, pay: Math.round(base / 5) * 5 * rate(j), limit: Math.round(22 + far / 6.5) }, kind); j.offers.push(night && kind ? { ...o, night, pay: Math.round((o.pay * AFTER) / 5) * 5 } : o);
  });
}

export function accept(w: World, i: number): boolean {
  const j = w.job, o = j.offers[i]; if (!o || j.contract || j.phase === 'fuga' || hot(w)) return false;
  j.contract = { ...o, stage: 'ritiro', left: o.limit, hits: 0 }; j.offers = []; begun(w); w.notices.push({ kind: 'pezzo', text: j.contract.stage === 'caccia' ? 'La D sulla mappa.' : `Ritira ${j.stops[o.from]!.from}.` }); return true;
}
/** Prima del ritiro si può rinunciare: costa solo un po' di faccia. */
export function giveUp(w: World): void { const j = w.job; if (!j.contract || j.contract.stage === 'consegna' || hot(w)) return; j.contract = null; cleared(w); refresh(w); }

/** Quanto vale il pacco adesso: il ritardo dimezza, ogni botta toglie un decimo fino a metà. */
export function worth(c: Contract): number { return Math.max(5, Math.round((c.pay * (late(c) ? 0.5 : 1) * share(c) * (ordinary(c) ? Math.max(0.5, 1 - c.hits * 0.1) : 1)) / 5) * 5); }
/** Ines paga un pacco quanto vale un pacco: dei sovrapprezzi altrui non sa che farsene. */
export const fence = (c: Contract, k = 1): number => Math.round((plain(c) * 1.8 * k) / 5) * 5;
export const net = (v: number): number => Math.round(v * (1 - CUT));

export function pickUp(w: World): void { const c = w.job.contract; if (c?.stage !== 'ritiro') return; c.stage = 'consegna'; c.left = c.limit; w.notices.push({ kind: 'tonfo', text: `A bordo: ${c.cargo}.${c.limit ? ` ${c.limit} secondi.` : ''}` }); loaded(w); }
export function deliver(w: World, how: 'contanti' | 'conto', second = false): void {
  const j = w.job, c = j.contract; if (c?.stage !== 'consegna') return; const bid = second ? c.bid : undefined, v = bid ? bid.pay : worth(c), clean = !late(c) && !c.hits && (c.care ?? 100) > 60, sign = bid || c.kind === 'funebre' || c.kind === 'sporco' ? -1 : 1, extra = sign > 0 && clean && circle(j) === 'alto' ? Math.max(1, Math.round((v * TIP) / 5)) * 5 : 0, got = (how === 'contanti' ? v : net(v)) + extra;
  if (how === 'contanti') j.cash += got; else j.account += got;
  close(w, sign);
  w.notices.push({ kind: 'soldi', text: `Consegnato. +${money(got)}${how === 'conto' ? ' sul conto' : ''}${extra ? `, con ${money(extra)} di mancia` : ''}.` });
  if (bid) { send(w, j.stops[c.to]!.name, 'Il mio pacco è arrivato a un altro. Le stelle invece le ho consegnate io, a chi di dovere: mezza in meno.', 5); return; }
  if (c.bid) { send(w, j.stops[c.to]!.name, 'So che ti hanno offerto il doppio. Non lo dimentico. Non pago di più, ma non lo dimentico.', 4); return; }
  if (c.kind === 'funebre' || dirge(c.kind)) { send(w, c.kind === 'funebre' ? 'Pompe Funebri Rapide' : 'I parenti', c.kind === 'funebre' ? ((c.care ?? 0) > 70 ? 'Il perito ha scritto: distrazione. Ha anche pianto. Lavorare con te è un privilegio, carissimo.' : 'Non è un rimprovero, carissimo, ma il perito ha contato i segni del tuo paraurti. Abbiamo dovuto assumere il perito.') : c.kind === 'corteo' && c.stung ? 'La vedova dice che un funerale così vivace non lo vedeva dal matrimonio.' : (c.care ?? 0) > 70 ? 'Una cerimonia sobria. Il defunto avrebbe approvato, ma non era tipo da dirlo.' : 'Lo zio ha il collare, la zia ha l’avvocato. Il defunto sta come prima.', 5); return; }
  if (!clean) send(w, j.stops[c.to]!.name, !late(c) ? 'Arrivato in orario. A pezzi, ma in orario.' : 'Era urgente ieri. Oggi è un soprammobile.', 4);
}
/** Le stelle si muovono anche fuori dai lavori del telefono: mezza alla volta. */
export function repute(w: World, sign: 1 | -1): void { const was = circle(w.job); esteem(w.job, sign); moved(w, was); }
/** Lavoro concluso: le stelle si muovono, il telefono ne propone altri. Zero se nessuno ha di che recensire. */
export function close(w: World, sign: 1 | 0 | -1): void { const j = w.job, c = j.contract!, was = circle(j); j.done++; if (sign) { esteem(j, sign, c.kind); moved(w, was); } if (DEALS.includes(c.kind)) j.deals++; j.latest = c.kind ?? ''; j.contract = null; cleared(w); refresh(w); jobDone(w); dividend(w); }
/** Fregare chi spedisce: rende quasi il doppio, e si viene a sapere. */
export function sellParcel(w: World): void {
  const j = w.job, c = j.contract; if (c?.stage !== 'consegna' || !parcel(c)) return; const v = fence(c, circle(j) === 'basso' ? HOT : 1); j.cash += v; j.done--; close(w, -1);
  w.notices.push({ kind: 'soldi', text: `Pacco venduto. +${money(v)}. La voce gira già.` }); send(w, c.house ? 'Mezzavita Reclami' : j.stops[c.from]!.name, c.house ? 'Il pacco era nostro. Anche tu, in un certo senso.' : 'Il pacco non è mai arrivato. La tua fama invece sì.', 5);
}

/** Paga il debito. Dal telefono si usa il conto e si paga la commissione; allo sportello si usano i contanti, senza. */
export function pay(w: World, from: 'cash' | 'account', most: number): number {
  const j = w.job, fee = from === 'account' ? FEE : 0, v = Math.min(most, j.debt, Math.max(0, j[from] - fee)); if (v <= 0) return 0;
  j[from] -= v + fee; j.debt -= v; if (!j.debt) send(w, 'Mezzavita Banca', 'Pratica 4471 chiusa. Debito estinto. Ci mancherà. Ti alleghiamo un preventivo per il prossimo.', 5); w.notices.push({ kind: 'soldi', text: j.debt ? `Pagati ${money(v)}. Ne restano ${money(j.debt)}.` : 'Debito estinto. Il silenzio è assordante.' }); return v;
}
export function deposit(w: World): void { const j = w.job; if (!j.cash) return; const v = net(j.cash); j.account += v; j.cash = 0; w.notices.push({ kind: 'soldi', text: `Versati. Sul conto arrivano ${money(v)}, puliti.` }); }
/** Taglio del prelievo: cresce con i prezzi del quartiere, o per il varco ci vorrebbe un anno di sportello. */
const NOTES = [100, 500, 1_000, 5_000, 10_000] as const;
export const note = (j: Job): number => NOTES[Math.min(j.city, NOTES.length - 1)]!;
/** Quanto manca in tasca per pagare la guardia. Zero se il varco è già aperto o i contanti bastano. */
export const short = (j: Job): number => (j.open ? 0 : Math.max(0, toll(j) - j.cash));
export function withdraw(w: World, most: number): void { const j = w.job, n = Math.min(most, j.account); if (n <= 0) return; j.account -= n; j.cash += n; w.notices.push({ kind: 'soldi', text: `Prelevati ${money(n)}.` }); }

/** Botta presa col pacco a bordo. Un pacco conteso vale sempre intero: basta non farselo portare via. Gli ammortizzatori buoni ne assorbono una parte. */
export function knock(w: World, v = Infinity): void { if (bruise(w, v)) return; const c = w.job.contract; if (c?.stage !== 'consegna' || c.kind === 'conteso' || v <= (w.car === w.heap ? TOUGH[w.job.grades.ammortizzatori]! : TOUGH[0])) return; c.hits++; if (c.hits <= 5) w.notices.push({ kind: 'avviso', text: `Il pacco ha fatto un rumore. Ora vale ${money(worth(c))}.` }); }

/** Comprare casa e attività: solo dal conto. */
export function buyHome(w: World): void { const j = w.job, n = homePrice(j); if (j.home || j.account < n) return; j.account -= n; setHome(w, true); w.notices.push({ kind: 'argano', text: 'È tuo. Il proprietario precedente non ne avrà più bisogno.' }); }
export function setHome(w: World, own: boolean): void { w.job.home = own; w.job.door = createDoor(); w.city.home.door.top = own ? -1 : 2.9; pave(w); }
export function buyWash(w: World): void { const j = w.job, n = washPrice(j), k = business(j); if (!k || j.wash || j.account < n) return; j.account -= n; j.wash = true; j.till = 0; j.spare = SPARE * 0.8; w.notices.push({ kind: 'argano', text: { lavaggio: 'Autolavaggio tuo. Le spazzole girano, il contatore anche. Quello Geiger.', pizzo: 'Pony Pizzo è tuo. Fatturato impeccabile, forni spenti.', ricambi: 'È tuo. Anche i pezzi, adesso. Prima, meglio non saperlo.', noleggio: 'Autonoleggio tuo. I graffi sono compresi nel prezzo. In quello degli altri.' }[k] }); }
export function collect(w: World): void { const j = w.job, n = Math.floor(j.till); if (n <= 0) return; j.till -= n; j.cash += n; w.notices.push({ kind: 'soldi', text: business(j) === 'noleggio' ? `Incasso ritirato: +${money(n)}. Metà sono graffi che c’erano già.` : `Incasso ritirato: +${money(n)}. Lavarsi le mani.` }); }
/** I contanti nel garage non li ruba nessuno, ma non ne entrano all'infinito. */
export function hide(w: World, back: boolean): void {
  const j = w.job, n = back ? j.stash : Math.min(j.cash, room(j)), safe = j.den.cassaforte; if (!n) return; j.stash += back ? -n : n; j.cash += back ? n : -n;
  w.notices.push({ kind: 'soldi', text: back ? `Ripresi ${money(n)}.` : `${money(n)} ${safe ? 'in cassaforte. Riposano.' : 'nel barattolo del caffè. Il caffè non c’è mai stato.'}${j.cash && !room(j) ? ` ${money(j.cash)} non ci stanno.` : ''}` });
}

export function stepTrade(w: World, dt: number): void {
  const j = w.job, c = j.contract; stepBusiness(w, dt);
  if (!c && !j.offers.length && !j.prologue && !jobless(j)) refresh(w);
  if (c?.stage === 'consegna' && c.limit) { const was = c.left; c.left -= dt; if (was > 0 && c.left <= 0) w.notices.push({ kind: 'vuoto', text: 'Fuori tempo. La paga si dimezza, la dignità pure.' }); }
}
