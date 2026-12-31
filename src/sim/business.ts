import { placeOf, seedOf, town, type Business } from './city';
import { best, fit, owns } from './den';
import type { Choice, Job, Talk } from './job';
import { EXTRA_LIST, EXTRAS, GEAR_LIST, PARTS, TOP_GRADE, UNIQUE, type Extra, type Gear } from './parts';
import { begun, share } from './missions';
import { hot } from './claw';
import { quote } from './patto';
import { send } from './phone';
import { money, rate, washFull, washPrice, yield_ } from './trade';
import type { World } from './world';

type Where = { city: number };
/** Che cosa si può comprare qui, o niente. */
export const business = (j: Where): Business | null => placeOf(seedOf(j.city));
export const NAMES: Record<Business, { name: string; the: string; letter: string; colour: string }> = {
  lavaggio: { name: 'Autolavaggio', the: 'l’autolavaggio', letter: 'L', colour: '#7fd6b0' },
  pizzo: { name: 'Pony Pizzo', the: 'Pony Pizzo', letter: 'Z', colour: '#f08a6a' },
  ricambi: { name: 'Ricambi «recuperati»', the: 'i Ricambi «recuperati»', letter: 'R', colour: '#c9a27a' },
  noleggio: { name: 'Autonoleggio', the: 'l’autonoleggio', letter: 'N', colour: '#e8c04a' },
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
  if (!q.wash) return; q.till = Math.min(washFull(q), q.till + (FLOW * rate(q) * yield_(q) * dt) / 60);
  if (business(q) === 'ricambi' || business(q) === 'noleggio') q.spare = Math.min(SPARE, q.spare + dt);
}
const others = (w: World): Till[] => Object.values(w.elsewhere).map((l) => l.job);
/** Pony Pizzo è di chi l'ha comprato, dovunque si trovi adesso. */
export const pony = (w: World): boolean => [w.job, ...others(w)].some((q) => q.wash && business(q) === 'pizzo');

/** Il quartiere più lontano già raggiunto: quello di cui si sta ancora mettendo insieme il varco. */
const frontier = (w: World): number => Math.max(w.job.city, ...others(w).map((q) => q.city));
function pick(w: World, q: Till): void {
  const n = Math.floor(q.till * (1 - SHARE)); if (n < 1) return; q.till = 0; w.job.account += n; w.notices.push({ kind: 'soldi', text: `Pony Pizzo è passato da ${town(q.city)}: +${money(n)} sul conto.` });
}
/** Le attività lavorano mentre si gioca, anche negli altri quartieri. Nei quartieri superati Pony Pizzo passa a cassa piena, ovunque ci si trovi. */
export function stepBusiness(w: World, dt: number): void {
  const all = [w.job, ...others(w)], last = frontier(w), was = strayed(w.job); for (const q of all) earn(q, dt); if (!was && strayed(w.job)) send(w, 'Autonoleggio', w.job.told.includes('m-rientro') ? 'Un altro cliente si è affezionato. L’auto è fuori, tu passa dalla N quando ti pare.' : 'Un cliente non ha riportato Berto, la nostra auto migliore. Cioè, l’altra. Passa dalla N quando ti pare: Berto non ha fretta, ha compagnia.', 2);
  for (const q of all) if (q.wash && q.city < last && q.till >= washFull(q) && w.job.phase !== 'fuga' && pony(w)) pick(w, q);
}
/** Un'auto a noleggio che non è tornata: finché non la si va a prendere, le altre aspettano. */
export const strayed = (j: Till): boolean => business(j) === 'noleggio' && j.wash && j.spare >= SPARE;
/** Quanto vale riportarla, tra riscatto, penale e graffi. */
export const ransom = (j: Where): number => 250 * rate(j);
/** Si va a riprenderla: un lavoro come gli altri, ma il committente è chi guida. */
export function recover(w: World): void {
  const j = w.job; if (!strayed(j) || j.contract || hot(w) || j.phase === 'fuga' || w.car !== w.heap || j.tow) return; const b = w.car.body, l = j.stops.map((s, i) => [Math.hypot(s.x - b.x, s.z - b.z), i] as const).sort((p, q) => q[0] - p[0]);
  j.contract = { from: l[Math.floor(w.time) % 3]![1], to: 0, cargo: 'un’auto tua, in teoria', pay: ransom(j), limit: 0, house: false, kind: 'rientro', stage: 'caccia', left: 0, hits: 0 }; j.offers = []; begun(w); w.notices.push({ kind: 'pezzo', text: 'Berto è la D sulla mappa.' });
}
/** Nel quartiere più avanzato i soldi contano davvero: lì Pony Pizzo passa solo dopo un lavoro, così chi sta fermo non incassa. */
export function jobDone(w: World): void { if (!pony(w)) return; const last = frontier(w); for (const q of [w.job, ...others(w)]) if (q.wash && q.city === last) pick(w, q); }

/** Il pezzo messo da parte: il migliore di quello che manca. A chi ha già tutto tocca una rarità da rivendere. */
export type Find = { gear: Gear } | { extra: Extra } | { junk: string };
const JUNK = ['Un volante che gira ancora da solo', 'Un’autoradio con dentro la canzone preferita di qualcuno', 'Un sedile regolato per uno molto alto', 'Un airbag già usato, con l’impronta', 'Un navigatore che chiede dove sia finito Aldo'] as const;
export function found(j: Job): Find | null {
  if (business(j) !== 'ricambi' || !j.wash || j.spare < SPARE) return null;
  if (best(j, 'freni') < TOP_GRADE) return { gear: 'freni' }; // quelli da tram non li vende nessuno: arrivano solo da qui
  const one = UNIQUE.find((e) => !owns(j, e)); if (one) return { extra: one };
  const gear = GEAR_LIST.filter((g) => best(j, g) < TOP_GRADE).sort((a, b) => best(j, a) - best(j, b))[0]; if (gear) return { gear };
  const extra = EXTRA_LIST.find((e) => !owns(j, e)); return extra ? { extra } : { junk: JUNK[j.finds % JUNK.length]! };
}
export const nameOf = (f: Find): string => ('gear' in f ? `${PARTS[f.gear].what} ${PARTS[f.gear].names[TOP_GRADE]}` : 'extra' in f ? EXTRAS[f.extra].what : f.junk);
export const resale = (j: Where): number => RARE * rate(j);
/** Ritira il pezzo da parte. Vero se l'auto è cambiata. */
export function take(w: World, how: 'monta' | 'vendi'): boolean {
  const j = w.job, f = found(j); if (!f || (how === 'monta' && ('junk' in f || w.car !== w.heap))) return false; j.spare = 0; j.finds++;
  if (how === 'vendi') { const n = resale(j); j.cash += n; w.notices.push({ kind: 'soldi', text: `Rivenduto a chi non fa domande. +${money(n)}.` }); return false; }
  if ('gear' in f) fit(j, f.gear, TOP_GRADE); if ('extra' in f) { j.extras[f.extra] = true; if (f.extra === 'gas') j.gas = 1; }
  w.notices.push({ kind: 'argano', text: `Montato: ${nameOf(f)}. ${'extra' in f && f.extra === 'gas' ? 'Quattro dosi: ridi e vai.' : 'extra' in f && f.extra === 'reattore' ? 'Era caldo. È ancora caldo.' : 'Era tiepido.'}` }); return true;
}

export function offer(w: World): Talk {
  const j = w.job, spot = 'lavaggio' as const, k = business(j)!, n = washPrice(j), bye: Choice = { act: 'via', label: 'Lascia stare' }, who = { lavaggio: 'Autolavaggio radioattivo', pizzo: 'Pony Pizzo, il pizzo a domicilio', ricambi: 'Ricambi «recuperati»', noleggio: 'Autonoleggio, il graffio c’è già' }[k];
  if (!j.wash) {
    const text = { lavaggio: `La vedova vende. L’acqua brilla, i clienti anche. ${money(n)} dal conto, perché lei è onesta.`, pizzo: `Forno spento dal giorno dell’apertura, bilanci in ordine. Svuota le casse al posto tuo, tiene il ${SHARE * 100}% e versa il resto sul conto. Nei quartieri vecchi va da solo, nell’ultimo solo quando chiudi un lavoro.`, ricambi: 'Tutta roba recuperata. Da dove, dipende da chi lo chiede. Ogni tanto il magazziniere mette da parte un pezzo buono per il padrone.', noleggio: 'I clienti riportano l’auto, noi troviamo un graffio che c’era già. Rende più di tutto il resto. Ogni tanto uno non la riporta: se ti va, la vai a riprendere.' }[k];
    return { spot, who, text, choices: [{ act: 'lavaggio', label: `Compra ${NAMES[k].the}, ${money(n)} dal conto`, ...(j.account < n ? { no: `Sul conto hai ${money(j.account)}` } : {}) }, bye] };
  }
  if (j.contract?.kind === 'rientro' && j.contract.stage === 'consegna' && w.car === w.hero) { const c = j.contract; return { spot, who, text: share(c) > 0.85 ? 'Berto è intero. Ci tocca inventare un graffio, come ai vecchi tempi.' : 'Berto dice che ha passato una bellissima giornata. Il paraurti dice altro.', choices: [{ act: 'rientra', label: `Restituisci Berto, ${money(Math.round((c.pay * share(c)) / 5) * 5)}` }, bye] }; }
  const full = j.till >= washFull(j), sums = `In cassa ci sono ${money(Math.floor(j.till))}. Ce ne stanno ${money(washFull(j))}, poi basta.`, f = found(j), away = others(w).filter((q) => q.wash).length;
  const text = k === 'lavaggio' ? (full ? 'La cassa è piena: finché non passi, i clienti escono sporchi e gratis.' : sums)
    : k === 'pizzo' ? `${sums} I ragazzi ${away ? 'girano da soli nei quartieri vecchi. Nell’ultimo' : 'giocano a carte: qui'} si muovono solo quando chiudi un lavoro.`
    : k === 'noleggio' ? `${sums} ${strayed(j) ? 'E Berto non è tornato. Il cliente non risponde, Berto sì.' : 'Le auto sono tutte fuori, i graffi tutti dentro.'}`
    : `${sums} ${f ? 'E c’è un pezzo da parte. Non chiedere di chi era: potrebbe essere ancora caldo.' : 'Da parte non c’è niente. Di notte si lavora meglio.'}`;
  return { spot, who, text, choices: [{ act: 'incassa', label: `Ritira ${money(Math.floor(j.till))} in contanti`, ...(j.till >= 1 ? {} : { no: 'Ancora niente' }) }, ...(strayed(j) ? [{ act: 'recupera' as const, label: `Vai a riprendere Berto, ${money(ransom(j))}`, ...(j.contract ? { no: 'Prima finisci il lavoro' } : w.car !== w.heap ? { no: 'Vieni col rottame: al ritorno guidi lui' } : {}) }] : []), ...(f ? [...('junk' in f ? [] : [{ act: 'montararo' as const, label: `Monta: ${nameOf(f)}, gratis${'extra' in f && UNIQUE.includes(f.extra) ? `. ${EXTRAS[f.extra].gain}` : ''}`, ...(w.car === w.heap ? {} : { no: 'Sulla tua auto, non su questa' }) }]), { act: 'vendiraro' as const, label: `Rivendi: ${nameOf(f)}, ${money(resale(j))}` }] : []), bye] };
}
/** Una riga per il telefono. */
export const ledger = (w: World): string[] => {
  const j = w.job, k = business(j), l: string[] = []; if (j.wash && k) l.push(`${NAMES[k].name} ${money(Math.floor(j.till / 10) * 10)} su ${money(washFull(j))}`); if (found(j)) l.push('Un pezzo da parte, ancora caldo'); if (strayed(j)) l.push('Berto non è tornato: la N');
  if (pony(w)) l.push(`Riscuote Pony Pizzo, al ${SHARE * 100}%`); else if (others(w).some((q) => q.wash)) l.push('Altrove le casse aspettano te'); return [...l, ...quote(j)];
};
