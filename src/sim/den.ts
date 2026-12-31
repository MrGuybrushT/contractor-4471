import type { Choice, Job, Notice } from './job';
import { createNav } from './nav';
import { EXTRA_LIST, EXTRAS, GEAR_LIST, PARTS, type Extra, type Gear } from './parts';
import { money, rate, toll } from './trade';
import type { World } from './world';

/** Il garage che cresce: una miglioria alla volta, tutte dal conto e tutte visibili. Restano nel quartiere in cui si sono pagate. */
export type Work = 'saracinesca' | 'ponte' | 'cassaforte' | 'arredo';
export interface Den { saracinesca: boolean; ponte: boolean; cassaforte: boolean; /** Da 0, un materasso per terra, a 3, il neon. */ arredo: number }
/** Pezzi smontati, sullo scaffale di questo garage. */
export type Shelf = Record<Gear, number[]> & { extras: Extra[] };
/** Saracinesca durante una fuga. `shut` va da 0, aperta, a 1; `siege` vale -1 finché non è chiusa, 0 finché chi insegue non ci è arrivato contro, poi conta i secondi da allora. */
export interface Door { shut: number; siege: number; /** Secondi passati ad aspettare che arrivi. */ wait: number; knocks: number; /** Secondi in cui resta incastrata aperta. */ jam: number; /** Secondi da fermi, lì dentro e senza toccare i pedali: dopo mezzo secondo la serranda scende. */ rest: number }
export const createDen = (): Den => ({ saracinesca: false, ponte: false, cassaforte: false, arredo: 0 });
export const createShelf = (): Shelf => ({ motore: [], gomme: [], ammortizzatori: [], freni: [], extras: [] });
export const createDoor = (): Door => ({ shut: 0, siege: -1, wait: 0, knocks: 0, jam: 0, rest: 0 });

export const DECOR = [
  { what: 'Un divano vero', gain: 'non serve a niente, ma ha i braccioli', price: 300, done: 'Il divano è entrato. Delle scale non chiedere.' },
  { what: 'Le luci', gain: 'così si vede in che stato è il resto', price: 800, done: 'Luce. Forse era meglio prima.' },
  { what: 'Il neon «4471»', gain: 'non serve a niente, e si vede dalla strada', price: 1500, done: 'Il tuo numero, al neon. Prima lo leggevano solo i creditori.' },
] as const;
const WORKS: Record<Exclude<Work, 'arredo'>, { what: string; gain: string; price: number; done: string }> = {
  cassaforte: { what: 'Cassaforte del Cavaliere', gain: 'ci sta il triplo dei contanti', price: 900, done: 'Consegnata a spalla, da quattro uomini in nero. Che cosa c’era dentro non l’hanno detto.' },
  ponte: { what: 'Ponte sollevatore', gain: 'i pezzi si montano e si smontano a casa', price: 1200, done: 'Il ponte regge. Intorno, attrezzi per ogni rimpianto.' },
  saracinesca: { what: 'Saracinesca blindata', gain: 'se entri con un buon vantaggio, chi insegue resta fuori', price: 1800, done: 'Blindata. Chiude in poco più di un secondo: chi ti segue deve essere più indietro di così.' },
};
export const WORK_LIST = ['cassaforte', 'ponte', 'saracinesca', 'arredo'] as const;
/** La prossima miglioria di quel tipo, o niente se è già tutto fatto. */
export function next(j: Job, k: Work): { what: string; gain: string; price: number; done: string } | null {
  const w = k === 'arredo' ? DECOR[j.den.arredo] : j.den[k] ? null : WORKS[k]; return w ? { ...w, price: w.price * rate(j) } : null;
}
/** Quanti contanti tiene il garage: metà del varco nel barattolo, una volta e mezza in cassaforte. Vale solo per ciò che si lascia lì. */
export const vault = (j: Job): number => toll(j) * (j.den.cassaforte ? 1.5 : 0.5);
/** Chi ne aveva già di più non perde niente: semplicemente non ne entrano altri. */
export const room = (j: Job): number => Math.max(0, vault(j) - j.stash);

export function improve(w: World, k: Work): void {
  const j = w.job, n = next(j, k); if (!n || !j.home || j.account < n.price) return; j.account -= n.price;
  if (k === 'arredo') j.den.arredo++; else j.den[k] = true;
  // chi compra il ponte ritrova i pezzi originali: nessuno li ha voluti, nemmeno gratis
  if (k === 'ponte') for (const g of GEAR_LIST) if (j.grades[g] && !j.shelf[g].includes(0)) j.shelf[g].push(0);
  if (k === 'ponte') pave(w); w.notices.push({ kind: 'argano', text: n.done });
}

/** Il migliore che si possiede, montato o sullo scaffale. */
export const best = (j: Job, g: Gear): number => Math.max(j.grades[g], ...j.shelf[g]);
export const owns = (j: Job, e: Extra): boolean => j.extras[e] || j.shelf.extras.includes(e);
/** Monta un gradino. Col ponte il pezzo che c'era finisce sullo scaffale, senza si butta. */
export function fit(j: Job, g: Gear, grade: number): void {
  const was = j.grades[g]; if (was === grade) return; const l = j.shelf[g].filter((x) => x !== grade); if (j.den.ponte && !l.includes(was)) l.push(was); j.shelf[g] = l.sort(); j.grades[g] = grade;
}
/** Il gradino che si monta con un altro giro di chiave. */
const turn = (j: Job, g: Gear): number => { const l = [...j.shelf[g], j.grades[g]].sort(); return l[(l.indexOf(j.grades[g]) + 1) % l.length]!; };
/** Voci del ponte: un impianto per riga, più la carrozzeria che si possiede. */
export function bench(j: Job): Choice[] {
  return [
    ...GEAR_LIST.map((g): Choice => { const p = PARTS[g], n = turn(j, g); return { act: `gira-${g}`, label: n === j.grades[g] ? `${p.what}: ${p.names[n]}` : `${p.what}: ${p.names[j.grades[g]]} ▸ ${p.names[n]}`, ...(n === j.grades[g] ? { no: 'Sullo scaffale non c’è altro' } : {}) }; }),
    ...EXTRA_LIST.filter((e) => owns(j, e)).map((e): Choice => ({ act: `gira-${e}`, label: `${j.extras[e] ? 'Smonta' : 'Monta'}: ${EXTRAS[e].what}, ${EXTRAS[e].mass} kg` })),
  ];
}
export function wrench(j: Job, what: Gear | Extra): string {
  if ((GEAR_LIST as readonly string[]).includes(what)) { const g = what as Gear; fit(j, g, turn(j, g)); return `${PARTS[g].what}: ${PARTS[g].names[j.grades[g]]}.`; }
  const e = what as Extra; if (!owns(j, e)) return ''; const on = !j.extras[e]; j.extras[e] = on; j.shelf.extras = on ? j.shelf.extras.filter((x) => x !== e) : [...j.shelf.extras, e]; return `${EXTRAS[e].what}: ${on ? 'su' : 'giù, sullo scaffale'}.`;
}

/** Frasi da fuori, una ogni pochi secondi. */
const KNOCKS = ['Lo so che sei lì. Si vede la luce sotto.', 'Apri. Voglio solo parlare. Con le mani.', 'Va bene. Tanto prima o poi esci a comprare il pane. Ah, già.'];
export const SHUT = 1.2, SIEGE = 10;
/** Il centro dell’auto di chi ha il paraurti sulla lamiera è a tanto così. Se in venti secondi non arriva, si è perso. */
const TOUCH = 3.6, PATIENCE = 20;
/** Metri di vantaggio che servono perché cominci a scendere. */
const LEAD = 10;
/** Dentro il garage, con tutta l'auto oltre la soglia. */
export const inside = (w: World): boolean => { const { home } = w.city, b = w.car.body; return w.job.home && Math.abs(b.x - home.x) < 2.2 && b.z > home.z + 2.7 && b.z < home.z + 8.6; };
const say = (w: World, kind: Notice['kind'], text: string): void => { w.notices.push({ kind, text }); };
/** Dove va chi insegue quando la preda è in garage: sulla soglia, a fare da tappo o a bussare col paraurti. */
export const threshold = (w: World): { x: number; z: number } => ({ x: w.city.home.x, z: w.city.home.z + (w.job.door.siege >= 0 ? -1.6 : 0.4) });

/** Chiusi in garage, e senza nessuna intenzione di uscire: è il momento di guardare il monitor. */
export const hidden = (w: World): boolean => inside(w) && w.job.door.shut > 0.6 && (w.job.door.siege >= 0 || w.job.door.rest > 0);
/** La saracinesca, un passo alla volta. Da calmi scende da sola alle spalle di chi si ferma, e risale appena si tocca un pedale. Vero quando chi insegue si è stancato di bussare. */
export function stepDoor(w: World, dt: number, pedal = false): boolean {
  const j = w.job, d = j.door, { home } = w.city, c = w.chaser.body, gap = Math.hypot(c.x - home.x, c.z - home.z), run = j.phase === 'fuga', was = d.shut; d.jam = Math.max(0, d.jam - dt);
  d.rest = j.home && !pedal && w.car.speed < 0.5 && inside(w) ? d.rest + dt : 0; if (!j.home || (!run && !d.shut && d.rest < 0.5)) return false;
  // chi è già sotto non resta fuori: la lamiera gli si appoggia sul cofano e risale
  if (run && j.den.saracinesca && d.siege < 0 && !d.jam && d.shut < 0.7 && inside(w) && gap < (d.shut > 0 ? 5 : LEAD)) { d.jam = 8; say(w, 'colpo', d.shut > 0 ? 'La saracinesca si è appoggiata su un cofano. Non era il tuo.' : 'Troppo vicino: la saracinesca non chiude in faccia agli ospiti.'); }
  if (run && d.shut >= 1 && d.siege < 0 && j.den.saracinesca && inside(w)) { d.siege = d.wait = d.knocks = 0; } // era già chiusa: chi arriva trova la porta
  const close = run ? j.den.saracinesca && !d.jam && inside(w) && (d.siege >= 0 || w.car.speed < 9) : d.rest > (d.shut > 0 ? 0 : 0.5);
  d.shut = Math.max(0, Math.min(1, d.shut + (close ? dt : -dt) / SHUT)); home.door.top = d.shut > 0.7 ? 2.9 : -1;
  if (!run) d.siege = -1;
  if (!run && d.shut >= 1 && was < 1) { const first = !j.told.includes('serranda'); if (first) j.told.push('serranda'); say(w, 'tonfo', first ? 'Chiuso. Fuori ci guarda la telecamera, dentro guardi tu. Un pedale, e si riapre.' : ''); }
  if (run && d.shut >= 1 && was < 1) { d.siege = d.wait = d.knocks = 0; say(w, 'tonfo', 'Chiuso. Adesso la porta deve trovarla qualcun altro.'); }
  if (d.siege >= 0) { if (d.shut < 0.7) d.siege = -1; else if (!d.siege && gap > TOUCH) { d.wait += dt; if (d.wait > PATIENCE) return run; } else if (!run || gap < 9 || d.siege > SIEGE - 4) d.siege += dt; else d.siege += dt * 0.4; }
  if (!run || d.siege < 0) return false;
  if (d.knocks < KNOCKS.length && d.siege > 1.5 + d.knocks * 3) say(w, 'tonfo', KNOCKS[d.knocks++]!);
  return d.siege >= SIEGE;
}
/** Quello che si legge sul pannello delle migliorie. */
export function works(j: Job): Choice[] { return WORK_LIST.map((k): Choice => { const n = next(j, k); return n ? { act: `lavoro-${k}`, label: `${n.what}, ${money(n.price)}: ${n.gain}`, ...(j.account < n.price ? { no: `Sul conto hai ${money(j.account)}` } : {}) } : { act: `lavoro-${k}`, label: k === 'arredo' ? 'Arredo' : WORKS[k].what, no: 'Fatto' }; }); }
/** Il varco del garage cambia la mappa di chi guida senza vedere. */
export function pave(w: World): void { for (const b of w.city.home.gear) b.top = w.job.home && w.job.den.ponte ? 1.9 : -1; w.job.nav.fixed.set(createNav(w).fixed); }
