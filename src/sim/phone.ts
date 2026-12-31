import { hunter } from './fence';
import { CALLER, jobless, NOWHERE } from './prologue';
import { aim } from './missions';
import { PUPIL } from './patto';
import { owns } from './den';
import { cap, type Job } from './job';
import { type Extra, EXTRA_LIST, EXTRAS, GEAR_LIST, PARTS, TOP_GRADE, UNIQUE } from './parts';
import { money, toll } from './trade';
import { charred, muling, revamp } from './tow';
import type { World } from './world';

/** Il telefono aziendale che Mezzavita ha dimenticato di disattivare. Qui i contenuti, in `ui/phone.ts` lo schermo. */
export interface Mail { from: string; text: string; at: number }
export interface Task { text: string; done: boolean }

/** Accoda un messaggio, da consegnare dopo `wait` secondi di gioco. */
export function send(w: World, from: string, text: string, wait = 0): void { w.job.post.push({ from, text, at: w.time + wait }); }

export function stepPhone(w: World): void {
  const { post, mail } = w.job;
  for (let i = 0; i < post.length; i++) if (post[i]!.at <= w.time) { const m = post.splice(i--, 1)[0]!; mail.unshift({ ...m, at: w.time }); if (mail.length > 20) mail.pop(); w.notices.push({ kind: m.from === CALLER || m.from === PUPIL ? 'squillo' : 'messaggio', text: '' }); }
}

/** I messaggi che aprono ogni quartiere dopo il primo, che ha il suo prologo. */
export function WELCOME(city: number, name: string, debt: number): [string, string, number][] {
  if (!city) return [];
  return [
    ['Mezzavita Banca', `Benvenuto a ${name}. Il conto viene con te, e pure la fama. Qui è tutto più caro, ma si guadagna di più. Tu no, per ora.`, 3],
    debt ? ['Mezzavita Recupero', `Gentile Collaboratore, il tuo debito di ${money(debt)} viaggia con te. Lui sa guidare.`, 14] : ['Mezzavita Banca', 'Nessun debito. Ci lavoreremo insieme.', 14],
    ['Ines', 'Krrr. Sì, anche qui. È un franchising.', 27],
  ];
}

export function tasks(j: Job): Task[] {
  const b = j.have.batteria || j.mounted.batteria, c = j.have.carburatore || j.mounted.carburatore, all = j.mounted.batteria && j.mounted.carburatore;
  if (j.prologue) return [{ text: `Scorie in ${NOWHERE.street}`, done: false }]; if (jobless(j)) return [{ text: 'Disoccupato. Per ora basta così', done: false }];
  if (j.runs) return [{ text: j.open ? 'Il cancello è aperto. Vai' : `Corrompere la guardia: ${money(toll(j))} in contanti`, done: false }];
  return [
    { text: 'Batteria: ce l’ha Attilio', done: b }, { text: 'Carburatore: da Attilio o da Ines', done: c },
    { text: 'Montare i pezzi sul rottame', done: all }, { text: 'Rimettere in moto il rottame', done: j.runs },
  ];
}
export function goal(j: Job): string {
  const c = j.contract; if (j.phase === 'fuga') return `Semina ${hunter(j).the}`;
  const odd = aim({ job: j }); if (odd) return odd;
  if (c?.stage === 'ritiro') return `Ritira ${j.stops[c.from]!.from}`;
  if (c) return `Consegna ${j.stops[c.to]!.to}: ${c.left > 0 ? `${Math.ceil(c.left)} s` : 'in ritardo'}`;
  return tasks(j).find((t) => !t.done)?.text ?? '';
}

/** Diagnosi dell'auto che si guida. Riporta solo quello che il gioco simula davvero. */
export function diagnosis(w: World): [string, string][] {
  const { car, job: j } = w, load = j.contract?.stage === 'consegna' ? j.contract.cargo : j.prologue ? 'una cassa di scorie, legata da altri' : 'polvere';
  if (charred(w)) return [['Motore', 'da trattore, e fuma'], ['Proprietario', 'tu, purtroppo'], ['Carrozzeria', 'cottura media'], ['Gancio', 'non ancora'], ['Bielle', `lo sistema per ${money(revamp(w))}`]];
  if (muling(w)) return [['Motore', 'da trattore. Non corre, insiste'], ['Proprietario', 'tu, per $4.000'], ['Tetto', 'segato. Aria condizionata inclusa'], ['Gancio', j.tow ? 'una carcassa, poco convinta' : 'libero'], ['Serbatoio', `${Math.round(j.fuel.hero * 100)}%`]];
  if (car === w.hero && j.contract?.kind === 'carro') return [['Motore', 'silenzioso, per rispetto'], ['Proprietario', 'il Cavalier Riposo'], ['Freni', 'con calma'], ['Carico', j.contract.tour?.length ? `${j.contract.tour.length} su 3, chiusi bene` : 'nessuno. Finalmente'], ['Condizioni', 'sotto i 45, sempre']];
  if (car === w.hero && j.contract?.kind === 'rientro') return [['Nome', 'Berto'], ['Proprietario', 'tu. Lui preferisce «collega»'], ['Carattere', 'espansivo'], ['Graffi', 'c’erano già']];
  if (car === w.hero && j.city) return [['Motore', 'lo stesso di prima, ma di un altro'], ['Proprietario', 'Mezzavita. Non lo sa, o finge'], ['Stato civile', 'ufficialmente esploso'], ['Carico', load], ['Antifurto', 'conta sotto i 30 all’ora']];
  if (car === w.hero) return [['Motore', 'in ottima forma. Non è suo'], ['Proprietario', 'Mezzavita, che non dimentica'], ['Rumori', 'un ticchettio. Non è la cassa'], ['Carico', load], ['Urti', `${j.bumps.hero}. Garanzia: 0`]];
  return [...GEAR_LIST.map((g): [string, string] => [PARTS[g].what, PARTS[g].names[j.grades[g]]!]), ['Carrozzeria', j.dents < 1 ? 'brutta ma intera' : `ammaccata al ${Math.round(j.dents)}%`], ['Serbatoio', `${j.extras.reattore ? 'Scorie' : `${Math.round(j.fuel.heap * 100)}%`}. ${(j.driven / 1000).toFixed(1).replace('.', ',')} km fatti`]];
}
/** Il rottame a colpo d'occhio, anche mentre si guida altro: gradino di ogni impianto, accessori, le due righe in fondo e la prossima cosa da comprare. Vuoto finché il rottame non è l'auto del giocatore. */
export function build(w: World): { title: string; gear: { what: string; name: string; grade: number }[]; extras: { what: string; on: boolean }[]; rest: [string, string][]; next: string } | null {
  const { car, job: j } = w; if (!j.boom) return null;
  const SHORT: Record<Extra, string> = { turbo: 'Turbo', rollbar: 'Rollbar', grate: 'Grate', davanti: 'Paraurti davanti', dietro: 'Paraurti dietro', gas: 'Protossido', reattore: 'Reattore' };
  const shelf = GEAR_LIST.find((g) => j.shelf[g].some((n) => n > j.grades[g])), spare = EXTRA_LIST.find((e) => j.shelf.extras.includes(e));
  const buy = [...GEAR_LIST.filter((g) => j.grades[g] + 1 <= cap(j, g)).map((g) => ({ name: `${PARTS[g].what} ${PARTS[g].names[j.grades[g] + 1]}`, price: PARTS[g].price[j.grades[g] + 1]! })), ...EXTRA_LIST.filter((e) => !UNIQUE.includes(e) && !owns(j, e)).map((e) => ({ name: EXTRAS[e].what, price: EXTRAS[e].price }))].sort((a, b) => a.price - b.price)[0];
  const next = shelf ? `Hai di meglio sullo scaffale: ${PARTS[shelf].what.toLowerCase()} ${PARTS[shelf].names[Math.max(...j.shelf[shelf])]}` : buy ? `Prossimo: ${buy.name}, ${money(buy.price)} da Bielle` : spare ? `Sullo scaffale: ${EXTRAS[spare].what}` : GEAR_LIST.every((g) => j.grades[g] === TOP_GRADE) ? UNIQUE.some((e) => !owns(j, e)) ? 'Mancano i pezzi unici: li recupera la R, nel terzo quartiere' : 'Non le manca niente. Tranne il libretto' : GEAR_LIST.every((g) => g === 'freni' || j.grades[g] === TOP_GRADE) ? 'Mancano solo i freni da tram: li recupera la R, nel terzo quartiere' : 'Qui non arriva di meglio. Nel prossimo quartiere sì';
  const mule = muling(w), title = car === w.heap ? 'Il tuo rottame' : `Il rottame. Ora guidi ${mule ? 'il fuoristrada' : charred(w) ? 'un incendio' : 'altro'}`;
  const rest: [string, string][] = mule ? [['Gancio', j.tow ? 'una carcassa' : 'libero'], ['Benzina', `${Math.round(j.fuel.hero * 100)}% nel fuoristrada`]] : [['Carrozzeria', j.dents < 1 ? 'brutta ma intera' : `ammaccata al ${Math.round(j.dents)}%`], ['Serbatoio', `${j.extras.reattore ? 'Scorie' : `${Math.round(j.fuel.heap * 100)}%`}. ${(j.driven / 1000).toFixed(1).replace('.', ',')} km fatti`]];
  return { title, rest, gear: GEAR_LIST.map((g) => ({ what: PARTS[g].what, name: PARTS[g].names[j.grades[g]]!, grade: j.grades[g] })), extras: EXTRA_LIST.filter((e) => !UNIQUE.includes(e) || owns(j, e)).map((e) => ({ what: SHORT[e], on: j.extras[e] })), next };
}
