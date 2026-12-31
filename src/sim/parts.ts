import { SEDAN, type CarSpec } from './car';

/** Pezzi del rottame: quattro impianti con quattro gradini di qualità, più la carrozzeria. Zero è come lo si trova, tre è la berlina che vola. */
export type Gear = 'motore' | 'gomme' | 'ammortizzatori' | 'freni';
export type Grades = Record<Gear, number>;
export const GEAR_LIST = ['motore', 'gomme', 'ammortizzatori', 'freni'] as const;
export const TOP_GRADE = 3;
export const PARTS: Record<Gear, { what: string; names: readonly string[]; price: readonly number[]; gain: string; gains?: readonly string[] }> = {
  motore: { what: 'Motore', names: ['originale, purtroppo', 'raddrizzato', 'V6 da ambulanza', 'V8 da carro funebre'], price: [0, 180, 520, 1100], gain: 'più spinta', gains: ['', 'più spinta', 'molta più spinta, ma scalda', 'velocità massima, ma pesa'] },
  gomme: { what: 'Gomme', names: ['quadrate', 'spaiate', 'quasi nuove', 'morbide'], price: [0, 120, 320, 700], gain: 'tiene di più' },
  ammortizzatori: { what: 'Ammortizzatori', names: ['ricordi', 'usati', 'rinforzati', 'da ambulanza'], price: [0, 90, 220, 480], gain: 'il pacco soffre meno' },
  freni: { what: 'Freni', names: ['a preghiera', 'di un’altra marca', 'da autobus', 'da tram'], price: [0, 150, 380, 900], gain: 'si ferma prima' },
};

/** Carrozzeria: si vede, serve e pesa. */
export type Extra = 'turbo' | 'rollbar' | 'grate' | 'davanti' | 'dietro' | 'gas' | 'reattore';
export type Extras = Record<Extra, boolean>;
export const EXTRA_LIST = ['turbo', 'rollbar', 'grate', 'davanti', 'dietro', 'gas', 'reattore'] as const;
/** Pezzi unici: nessuno li vende, li mettono da parte solo i Ricambi. */
export const UNIQUE: readonly Extra[] = ['gas', 'reattore'];
export const EXTRAS: Record<Extra, { what: string; price: number; mass: number; gain: string }> = {
  turbo: { what: 'Turbo da macchina per espresso', price: 680, mass: 15, gain: 'allungo, con calma' },
  rollbar: { what: 'Rollbar', price: 380, mass: 45, gain: 'un quarto dei danni in meno, ovunque' },
  grate: { what: 'Grate ai finestrini', price: 160, mass: 25, gain: 'fiancate più dure, e chi ti prende sfila meno contanti' },
  davanti: { what: 'Paraurti cattivo davanti', price: 220, mass: 35, gain: 'metà danni di muso, il doppio agli altri' },
  dietro: { what: 'Paraurti cattivo dietro', price: 180, mass: 30, gain: 'metà danni in coda, il doppio agli altri' },
  gas: { what: 'Protossido del dentista', price: 0, mass: 20, gain: 'quattro risate di scatto, sterzo nervoso' },
  reattore: { what: 'Reattore a scorie', price: 0, mass: 120, gain: 'mai più benzina, ma la scia verde aiuta chi ti segue' },
};

/** Il V8 pesa: più veloce in fondo al viale, più lento a convincersi in curva. */
const POWER = [62_000, 105_000, 175_000, 232_000], PULL = [7_400, 8_700, 10_300, SEDAN.pull], BLOCK = [0, 0, 20, 90], FRONT = [13.4, 14.6, 15.8, SEDAN.gripFront], REAR = [12.6, 13.7, 14.7, SEDAN.gripRear], STOP = [SEDAN.brake, 17_500, 21_000, 26_000];
/** Le ammaccature tolgono al massimo un quinto della potenza: un rottame a pezzi va piano, ma va. */
export function heapSpec(g: Grades, x: Extras, dents: number): CarSpec {
  const tired = 1 - (0.2 * dents) / 100;
  return { ...SEDAN, mass: SEDAN.mass + BLOCK[g.motore]! + EXTRA_LIST.reduce((m, e) => m + (x[e] ? EXTRAS[e].mass : 0), 0), power: POWER[g.motore]! * tired, pull: PULL[g.motore]! * tired, gripFront: FRONT[g.gomme]! - (g.motore === 3 ? 0.6 : 0), gripRear: REAR[g.gomme]!, brake: STOP[g.freni]! };
}
/** Turbo e temperatura, un passo alla volta. `boost` e `heat` vanno da 0 a 1. */
export interface Breath { boost: number; heat: number; /** Surriscaldato: si torna a spingere solo da freddi. */ boiled: boolean }
export const TURBO = 0.25;
export function breathe(b: Breath, g: Grades, x: Extras, gas: number, rpm: number, dt: number): number {
  // la macchina per espresso va in pressione con calma, e si sgonfia appena si molla
  const want = x.turbo ? gas * Math.min(1, rpm / 3600) : 0; b.boost += (want - b.boost) * (1 - Math.exp(-(want > b.boost ? 1.1 : 4) * dt));
  // il V6 è nato per corse brevi: una quarantina di secondi a fondo, poi vuole respirare
  b.heat = g.motore === 2 ? Math.max(0, Math.min(1, b.heat + (gas > 0.6 ? 0.026 : -0.09) * dt)) : 0; if (b.heat >= 1) b.boiled = true; if (b.heat < 0.55) b.boiled = false;
  return (1 + TURBO * b.boost) * (b.boiled ? 0.7 : 1);
}
/** Protossido: quante dosi in una bombola, quanto dura ciascuna, quanto spinge e quanto innervosisce lo sterzo. */
export const DOSES = 4, DOSE = 3, LAUGH = { power: 1.5, pull: 1.25, twitch: 0.09, sharp: 1.25 };
/** Velocità d'urto oltre la quale il carico se ne accorge. */
export const TOUGH = [3, 3.8, 4.8, 6] as const;
/** Quanto di un urto arriva davvero, secondo il lato: 1 muso, -1 coda, 0 fiancate. */
export function shield(x: Extras, side: number): number { return (x.rollbar ? 0.75 : 1) * (side > 0 ? (x.davanti ? 0.5 : 1) : side < 0 ? (x.dietro ? 0.5 : 1) : x.grate ? 0.7 : 1); }
/** Che cosa resta di buono sulle carcasse dei cortili, dalla più vicina alla partenza. */
export const FOUND: readonly { gear: Gear; grade: number }[] = [{ gear: 'gomme', grade: 1 }, { gear: 'ammortizzatori', grade: 1 }, { gear: 'ammortizzatori', grade: 2 }];
