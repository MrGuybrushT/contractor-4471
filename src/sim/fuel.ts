import { borrowed } from './missions';
import type { Car } from './car';
import { isNight } from './clock';
import { laden } from './claw';
import type { Job } from './job';
import { toLocal } from './body';
import { send } from './phone';
import { circle, money, PUMP, rate } from './trade';
import type { World } from './world';

/** Benzina: si consuma guidando, si compra da Ines, si succhia dai relitti. Restare in un quartiere costa, ma non lascia mai a piedi. */
export interface Tank { hero: number; heap: number }
/** Sotto questa soglia si accende la spia. È anche quanto resta a ogni cambio di quartiere: basta per un lavoro e per arrivare da Ines. */
export const RESERVE = 0.2;
/** Quanto si succhia da un relitto, e fin dove conviene farlo: oltre la riserva si paga. */
export const SIP = 0.1, REACH = 5;
/** Prezzo di un pieno nel primo quartiere: mezza consegna. */
const FULL = 55;
/** Secondi di un pieno a fondo gas, a giri alti, col motore di serie. In un giro normale ne dura il doppio. */
const FLAT = 560, IDLE = 0.12, THIRST = [1, 1.12, 1.3, 1.9] as const, TURBO = 0.6;
/** A secco si procede a tosse: abbastanza per arrivare, non per divertirsi. */
const DRY = 11_000;

export const which = (w: World): keyof Tank => (w.car === w.hero ? 'hero' : 'heap');
/** Il rottame col reattore non beve più: in cambio, brilla. */
export const nuclear = (w: World): boolean => w.car === w.heap && w.job.extras.reattore;
export const level = (w: World): number => (nuclear(w) ? 1 : w.job.fuel[which(w)]);
/** Nel primo quartiere il fuoristrada è aziendale, e la benzina la mette Mezzavita. È l'unica cosa. */
const paid = (w: World): boolean => w.car === w.heap ? w.job.runs : w.job.city > 0 || w.job.mule.fatto;
const tankful = (j: Job): number => FULL * rate(j) * PUMP[circle(j)];
/** Quanto manca al pieno, al prezzo che Ines fa a gente così: la reputazione arriva fino alla pompa. */
export const fillPrice = (j: Job, fuel: number): number => Math.ceil(tankful(j) * (1 - fuel));

/** Consumo di un passo, da 0 a 1 di serbatoio. */
/** Quanto beve in più il fuoristrada con una carcassa attaccata dietro. */
export const HAUL = 1.35;
export function burn(j: Job, car: Car, gas: number, heap: boolean, dt: number): number {
  const work = IDLE + (1 - IDLE) * gas * Math.min(1, car.rpm / 5200), thirst = heap ? THIRST[j.grades.motore]! * (1 + (j.extras.turbo ? TURBO * j.breath.boost : 0)) : 1.15 * (j.tow ? HAUL : 1);
  return (work * thirst * dt) / FLAT;
}
export function stepFuel(w: World, gas: number, dt: number): void {
  const j = w.job, k = which(w), was = j.fuel[k];
  if (!paid(w) || nuclear(w) || j.prologue || j.crank || j.serve?.off) return;
  const now = (j.fuel[k] = Math.max(0, was - burn(j, w.car, gas, k === 'heap', dt)));
  if (was >= RESERVE && now < RESERVE) send(w, 'Mezzavita Mobilità', isNight(j) ? 'La tua auto è in riserva, e la pompa riapre alle 7. Restano i relitti e un tubo: hanno sempre orario continuato.' : 'La tua auto è in riserva. Ti siamo vicini. Il distributore no: la I sulla mappa.', 1);
  if (was > 0 && !now) send(w, 'Mezzavita Mobilità', 'Serbatoio vuoto. Il veicolo prosegue per abitudine. Da Ines si paga, dai relitti si aspira.', 0);
}
/** Potenza che resta. A metà di una fuga il serbatoio vuoto aspetta: lì si perde per come si guida, non per una spia. */
export function starve(w: World, power: number): number {
  if (level(w) > 0 || w.job.phase === 'fuga' || !paid(w)) return power;
  return Math.min(power, DRY * (Math.sin(w.time * 9) + Math.sin(w.time * 23) > -0.5 ? 1 : 0.1));
}
/** Potenza del fuoristrada appena resuscitato: sui sessanta all'ora, in discesa e con fiducia. */
const CHARRED = 17_000;
export function starveHero(w: World): void { const p = starve(w, w.job.mule.rotto && !borrowed(w.job.contract?.kind) ? CHARRED : laden(w).power); if (w.hero.spec.power !== p) w.hero.spec = { ...w.hero.spec, power: p }; }

/** Il pieno, o quanto ne viene con i soldi che ci sono. Contanti o conto: Ines non fa differenza, la banca sì, ma non sulla benzina. */
export function refuel(w: World, from: 'cash' | 'account'): void {
  if (isNight(w.job) || nuclear(w)) return; const j = w.job, k = which(w), all = fillPrice(j, j.fuel[k]), n = Math.min(all, Math.floor(j[from])); if (n <= 0) return;
  j[from] -= n; j.fuel[k] = n === all ? 1 : Math.min(1, j.fuel[k] + n / tankful(j));
  w.notices.push({ kind: 'soldi', text: n === all ? `Pieno. Meno ${money(n)}.` : `Meno ${money(n)}, quello che c’era. La lancetta apprezza il gesto.` });
}
/** Il relitto a portata di tubo, se serve e se dentro c'è ancora qualcosa. */
export function donor(w: World): number {
  if (!paid(w) || level(w) >= RESERVE) return -1; const b = w.car.body; let best = -1, d = REACH;
  w.city.wrecks.forEach((o, i) => { if (w.job.dry.includes(i)) return; const [x, z] = toLocal(o, b.x, b.z), gap = Math.hypot(Math.max(0, Math.abs(x) - o.hl), Math.max(0, Math.abs(z) - o.hw)); if (gap < d - 1.6) { d = gap + 1.6; best = i; } }); return best;
}
export function siphon(w: World): void {
  const i = donor(w), j = w.job; if (i < 0) return; j.dry.push(i); j.fuel[which(w)] += SIP;
  w.notices.push({ kind: 'tonfo', text: 'Mezzo secchio, col tubo. Sa di benzina e di qualcuno.' });
}
export const boiling = (j: Job): boolean => j.breath.boiled || j.breath.heat > 0.85;
/** Quanto ticchetta il reattore, da 0 a 1: di suo poco, di più sotto sforzo, molto di più se l'auto è ammaccata. */
export const rads = (w: World): number => (nuclear(w) ? Math.min(1, 0.12 + 0.38 * w.car.load + 0.5 * (w.job.dents / 100)) : 0);
