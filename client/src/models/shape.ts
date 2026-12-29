import { fbm, smoothstep } from '../../../sim/noise.ts';
import type { ModelId } from '../../../sim/models.ts';

/**
 * Le forme delle carrozzerie, come formule: chi si appoggia alla lamiera (portiere, cofani) la segue
 * invece di appoggiarcisi contro.
 */

/** Il vano della portiera, uguale su tutte le auto: centro, mezze misure e raggio degli angoli. */
export const DOORWAY = { x: 0.12, y: 0.66, hx: 0.5, hy: 0.27, r: 0.05 } as const;
/** Il finestrino davanti, e di quanto si inclina in avanti scendendo. */
export const WINDOW = { x: 0.12, y: 1.185, hx: 0.335, hy: 0.15, r: 0.05, lean: 0.52 } as const;

export const HALF_LENGTH = 2.16;

/** Profilo della Vedova visto di lato, senza la cabina. */
export function deckHeight(x: number): number {
  const ends = Math.max(0, 1 - (Math.abs(x) / HALF_LENGTH) ** 9) ** 0.32;
  let h = 0.985;
  if (x > 0.7) h = 0.98 - 0.075 * (x - 0.7) - 0.05 * (x - 0.7) ** 2;
  if (x < -1.1) h = 0.995 + 0.06 * (x + 1.1) - 0.1 * (x + 1.1) ** 2;
  return 0.33 + (h - 0.33) * ends;
}

const halfWidth = (x: number) =>
  0.8 * (1 - (Math.abs(x) / HALF_LENGTH) ** 7) ** 0.16 * (1 - 0.035 * Math.max(0, x - 0.6));
const bottom = (x: number) => 0.3 + 0.1 * (Math.abs(x) / HALF_LENGTH) ** 6;

/** Un punto della sezione della Vedova a quella `x`, da coseno e seno dell'angolo. */
export function bodySection(x: number, c: number, s: number): [number, number, number] {
  const middle = (bottom(x) + deckHeight(x)) / 2;
  const half = (deckHeight(x) - bottom(x)) / 2;
  let y = middle + half * Math.sign(s) * Math.abs(s) ** 0.4;
  let z = halfWidth(x) * Math.sign(c) * Math.abs(c) ** 0.32;
  const t = (y - 0.62) / 0.35;
  z *= 1 - 0.055 * t * t - (t > 0 ? 0.05 * t * t : 0);
  z += Math.sign(c) * 0.016 * Math.exp(-(((y - 0.79) / 0.022) ** 2));
  const dent = fbm(x * 2.1 + 5, y * 3, z * 2 + 9, 3) - 0.47;
  z -= Math.sign(z) * 0.05 * Math.max(0, dent);
  y += 0.02 * dent;
  return [x, y, z];
}

/** Quanto sporge la fiancata destra a quel punto, su ogni auto. */
export const flank: Record<ModelId, (x: number, y: number) => number> = {
  vedova(x, y) {
    const middle = (bottom(x) + deckHeight(x)) / 2;
    const half = (deckHeight(x) - bottom(x)) / 2;
    const s = Math.min(0.999, Math.abs(y - middle) / half) ** 2.5;
    return bodySection(x, Math.sqrt(1 - s * s), Math.sign(y - middle) * s)[2];
  },
  cavalletta: () => 0.7,
  mulo: () => 0.8,
};

const roof = (x: number) => {
  const rear = smoothstep(x, -1.44, -0.88);
  const front = 1 - smoothstep(x, 0.1, 0.76);
  const h = Math.min(rear ** 0.8, front ** 0.8);
  return 0.92 + 0.565 * h + 0.02 * Math.cos((x + 0.35) * 1.3);
};

/** Un punto della sezione della cabina a quella `x`. */
export function cabinSection(x: number, c: number, s: number): [number, number, number] {
  const y = 0.9 + (roof(x) - 0.9) * s ** 0.36;
  return [x, y, 0.7 * Math.sign(c) * Math.abs(c) ** 0.4 * (1 - 0.3 * (y - 0.9))];
}

/** Quanto sporge la cabina a destra. */
export function cabinSide(x: number, y: number): number {
  const s = Math.min(1, Math.max(0, (y - 0.9) / (roof(x) - 0.9)) ** (1 / 0.36));
  return cabinSection(x, Math.sqrt(1 - s * s), s)[2];
}

/** Oltre questa `x` c'è il montante del parabrezza, e la fiancata della cabina finisce. */
export function pillarAt(y: number): number {
  let x = 0.6;
  while (x > 0 && cabinSide(x, y) < 0.6) x -= 0.005;
  return x;
}

/** Dove poggia il cofano: da dove a dove, a che altezza e quanto è largo. */
export interface Deck {
  from: number;
  to: number;
  edge: (x: number) => { y: number; half: number };
}

export const DECKS: Record<ModelId, Deck> = {
  vedova: { from: 0.83, to: 1.89, edge: (x) => ({ y: deckHeight(x) + 0.008, half: 0.57 }) },
  // Il cofano si posa sui due tubi che scendono verso il muso.
  cavalletta: {
    from: 0.8,
    to: 1.92,
    edge: (x) =>
      x < 1.4
        ? { y: 0.99 - 0.18 * (x - 0.74), half: 0.65 - 0.09 * (x - 0.74) }
        : { y: 0.871 - 0.33 * (x - 1.4), half: 0.59 - 0.2 * (x - 1.4) },
  },
  mulo: { from: 0.8, to: 2.12, edge: () => ({ y: 0.985, half: 0.68 }) },
};
