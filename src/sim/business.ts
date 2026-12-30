import { placeOf, seedOf, town, type Business } from './city';
import { best, fit, owns } from './den';
import type { Choice, Job, Talk } from './job';
import { EXTRA_LIST, EXTRAS, GEAR_LIST, PARTS, TOP_GRADE, type Extra, type Gear } from './parts';
import { money, rate, washFull, washPrice } from './trade';
import type { World } from './world';

type Where = { city: number };
/** Che cosa si può comprare qui, o niente. */
export const business = (j: Where): Business | null => { const p = placeOf(seedOf(j.city)); return p === 'presto' ? null : p; };
export const NAMES: Record<Business, { name: string; the: string; letter: string; colour: string }> = {
  lavaggio: { name: 'Autolavaggio', the: 'l’autolavaggio', letter: 'L', colour: '#7fd6b0' },
  pizzo: { name: 'Pony Pizzo', the: 'Pony Pizzo', letter: 'Z', colour: '#f08a6a' },
  ricambi: { name: 'Ricambi «recuperati»', the: 'i Ricambi «recuperati»', letter: 'R', colour: '#c9a27a' },
};

/** Quota di Pony Pizzo su ogni cassa svuotata. */
export const SHARE = 0.2;
/** Incasso di un minuto nel primo quartiere: altrove si moltiplica per il costo della vita. Una cassa si riempie in otto minuti. */
export const FLOW = 100;
/** Secondi tra un pezzo messo da parte e il successivo: il conto riparte solo quando il precedente è stato ritirato. */
export const SPARE = 600;
/** Quanto vale, nel primo quartiere, un pezzo che non serve. */
const RARE = 300;

type Till = Pick<Job, 'wash' | 'till' | 'spare' | 'city'>;
function earn(q: Till, dt: number): void {
  if (!q.wash) return; q.till = Math.min(washFull(q), q.till + (FLOW * rate(q) * dt) / 60);
  if (business(q) === 'ricambi') q.spare = Math.min(SPARE, q.spare + dt);
}
const others = (w: World): Till[] => Object.values(w.elsewhere).map((l) => l.job);
/** Pony Pizzo è di chi l'ha comprato, dovunque si trovi adesso. */
export const pony = (w: World): boolean => [w.job, ...others(w)].some((q) => q.wash && business(q) === 'pizzo');

/** Le attività lavorano mentre si gioca, anche negli altri quartieri. Dove non si è, a cassa piena passa Pony Pizzo: la cassa di qui resta a chi c'è. */
export function stepBusiness(w: World, dt: number): void {
  const j = w.job; earn(j, dt); const far = others(w); if (!far.length) return; const picks = j.phase !== 'fuga' && pony(w);
  for (const q of far) {
    earn(q, dt); if (!picks || !q.wash || q.till < washFull(q)) continue;
    const n = Math.round(q.till * (1 - SHARE)); q.till = 0; j.account += n; w.notices.push({ kind: 'soldi', text: `Pony Pizzo è passato da ${town(q.city)}: +${money(n)} sul conto.` });
  }
}

/** Il pezzo messo da parte: il migliore di quello che manca. A chi ha già tutto tocca una rarità da rivendere. */
export type Find = { gear: Gear } | { extra: Extra } | { junk: string };
const JUNK = ['Un volante che gira ancora da solo', 'Un’autoradio con dentro la canzone preferita di qualcuno', 'Un sedile regolato per uno molto alto', 'Un airbag già usato, con l’impronta', 'Un navigatore che chiede dove sia finito Aldo'] as const;
export function found(j: Job): Find | null {
  if (business(j) !== 'ricambi' || !j.wash || j.spare < SPARE) return null;
  const gear = GEAR_LIST.filter((g) => best(j, g) < TOP_GRADE).sort((a, b) => best(j, a) - best(j, b))[0]; if (gear) return { gear };
  const extra = EXTRA_LIST.find((e) => !owns(j, e)); return extra ? { extra } : { junk: JUNK[j.finds % JUNK.length]! };
}
export const nameOf = (f: Find): string => ('gear' in f ? `${PARTS[f.gear].what} ${PARTS[f.gear].names[TOP_GRADE]}` : 'extra' in f ? EXTRAS[f.extra].what : f.junk);
export const resale = (j: Where): number => RARE * rate(j);
/** Ritira il pezzo da parte. Vero se l'auto è cambiata. */
export function take(w: World, how: 'monta' | 'vendi'): boolean {
  const j = w.job, f = found(j); if (!f || (how === 'monta' && ('junk' in f || w.car !== w.heap))) return false; j.spare = 0; j.finds++;
  if (how === 'vendi') { const n = resale(j); j.cash += n; w.notices.push({ kind: 'soldi', text: `Rivenduto a chi non fa domande. +${money(n)}.` }); return false; }
  if ('gear' in f) fit(j, f.gear, TOP_GRADE); if ('extra' in f) j.extras[f.extra] = true;
  w.notices.push({ kind: 'argano', text: `Montato: ${nameOf(f)}. Era tiepido.` }); return true;
}

export function offer(w: World): Talk {
  const j = w.job, spot = 'lavaggio' as const, k = business(j)!, n = washPrice(j), bye: Choice = { act: 'via', label: 'Lascia stare' }, who = { lavaggio: 'Autolavaggio radioattivo', pizzo: 'Pony Pizzo, il pizzo a domicilio', ricambi: 'Ricambi «recuperati»' }[k];
  if (!j.wash) {
    const text = { lavaggio: `La vedova vende. L’acqua brilla, i clienti anche. ${money(n)} dal conto, perché lei è onesta.`, pizzo: `Forno spento dal giorno dell’apertura, bilanci in ordine. Svuota le casse che hai negli altri quartieri, tiene il ${SHARE * 100}% e versa il resto sul conto.`, ricambi: 'Tutta roba recuperata. Da dove, dipende da chi lo chiede. Ogni tanto il magazziniere mette da parte un pezzo buono per il padrone.' }[k];
    return { spot, who, text, choices: [{ act: 'lavaggio', label: `Compra ${NAMES[k].the}, ${money(n)} dal conto`, ...(j.account < n ? { no: `Sul conto hai ${money(j.account)}` } : {}) }, bye] };
  }
  const full = j.till >= washFull(j), sums = `In cassa ci sono ${money(Math.floor(j.till))}. Ce ne stanno ${money(washFull(j))}, poi basta.`, f = found(j), away = others(w).filter((q) => q.wash).length;
  const text = k === 'lavaggio' ? (full ? 'La cassa è piena: finché non passi, i clienti escono sporchi e gratis.' : sums)
    : k === 'pizzo' ? `${sums} ${away ? `I ragazzi passano anche ${away > 1 ? `dalle altre ${away} attività` : 'dall’altra attività'}, quando la cassa è piena.` : 'Altrove non hai niente da riscuotere. I ragazzi giocano a carte.'}`
    : `${sums} ${f ? 'E c’è un pezzo da parte. Non chieda di chi era: potrebbe essere ancora caldo.' : 'Da parte non c’è niente. Di notte si lavora meglio.'}`;
  return { spot, who, text, choices: [{ act: 'incassa', label: `Ritira ${money(Math.floor(j.till))} in contanti`, ...(j.till >= 1 ? {} : { no: 'Ancora niente' }) }, ...(f ? [...('junk' in f ? [] : [{ act: 'montararo' as const, label: `Monta: ${nameOf(f)}, gratis`, ...(w.car === w.heap ? {} : { no: 'Sulla tua auto, non su questa' }) }]), { act: 'vendiraro' as const, label: `Rivendi: ${nameOf(f)}, ${money(resale(j))}` }] : []), bye] };
}
/** Una riga per il telefono. */
export const ledger = (w: World): string[] => {
  const j = w.job, k = business(j), l: string[] = []; if (j.wash && k) l.push(`${NAMES[k].name} ${money(Math.floor(j.till / 10) * 10)} su ${money(washFull(j))}`); if (found(j)) l.push('Un pezzo da parte, ancora caldo');
  const n = others(w).filter((q) => q.wash).length; if (n) l.push(pony(w) ? `Altrove riscuote Pony Pizzo, al ${SHARE * 100}%` : 'Altrove le casse aspettano te'); return l;
};
