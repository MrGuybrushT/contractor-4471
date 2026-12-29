import type { CarState } from './car.ts';
import { gearSpec, isGear } from './gear.ts';
import { MODELS } from './models.ts';
import { FIT_LIMIT, PARTS, output, type Part, type PartName } from './parts.ts';

/** Quanto vale, in crediti, un gruppo originale e nuovo. */
export const PART_PRICE: Record<PartName, number> = {
  motore: 380,
  radiatore: 110,
  serbatoio: 110,
  batteria: 90,
  cambio: 190,
  sterzo: 110,
  freni: 130,
  sospensioni: 160,
  ruote: 180,
  carrozzeria: 240,
};
/** Originale, adattato, improvvisato: i freni di una bicicletta fermano una bicicletta. */
export const FIT_VALUE = [1, 0.66, 0.42] as const;
/** Quota di valore che resta a un pezzo difettoso. */
export const FLAW_VALUE = 0.6;
/** Di un pezzo mai esaminato si suppone uno stato medio. */
const GUESSED_HEALTH = 0.7;

/**
 * Valore di un accessorio. Un'ammaccatura fa colore: conta meno che su un gruppo vero. Che sia finto
 * non si vede, e quindi non si paga di meno.
 */
const gearValue = (part: Part, index: number): number =>
  Math.round(gearSpec(index).price * (0.4 + 0.6 * (part.known ? part.health : GUESSED_HEALTH)));

/**
 * Quanto aggiunge un pezzo al prezzo dell'auto, per un cliente senza gusti particolari. È il valore
 * apparente: finché non lo si esamina, stato e difetti non contano.
 */
export function partValue(part: Part, index: number): number {
  if (part.missing) return 0;
  if (isGear(index)) return gearValue(part, index);
  const quality = part.known
    ? output(part) * (part.flaw ? FLAW_VALUE : 1)
    : GUESSED_HEALTH * FIT_LIMIT[part.fit];
  return Math.round(PART_PRICE[PARTS[index]!] * quality * FIT_VALUE[part.fit]);
}

/** Valore apparente dell'auto intera. */
export const carValue = (car: CarState): number =>
  car.parts.reduce((sum, part, i) => sum + partValue(part, i), MODELS[car.model].value) +
  car.extras.reduce((sum, gear) => sum + (gear ? partValue(gear.state, gear.part) : 0), 0);
