import type { CarState } from './car.ts';
import type { ModelId, Point } from './models.ts';
import { MODELS } from './models.ts';
import { PART, PARTS, createPart, type Part } from './parts.ts';

/**
 * Gli accessori: ciò che si può avvitare a un'auto senza che serva a farla partire. Alzano il prezzo,
 * pesano, qualche volta funzionano. Sono anche l'unica cosa che si può strappare in corsa.
 *
 * Un accessorio è un `Part` come gli altri: `flaw` vuol dire che è finto. Il suo indice continua
 * quello dei dieci gruppi, così un oggetto in mano è sempre un indice e uno stato.
 */
export const PLACES = ['cofano', 'davanti', 'dietro', 'sinistra', 'destra', 'tetto'] as const;
export type Place = (typeof PLACES)[number];
export const PLACE = Object.fromEntries(PLACES.map((name, i) => [name, i])) as Record<
  Place,
  number
>;

export interface GearSpec {
  places: readonly Place[];
  /** Valore da nuovo, in crediti, e peso in chili. */
  price: number;
  mass: number;
  /** Quanto spesso si trova, rispetto agli altri. */
  common: number;
  /** Probabilità che sia una scenografia. */
  fake: number;
  /** Salute persa per ogni colpo parato, 0 se non para niente. */
  shield: number;
}

const DOORS = ['sinistra', 'destra'] as const;

export const GEAR_SPECS = {
  cofano: { places: ['cofano'], price: 90, mass: 22, common: 10, fake: 0, shield: 0.17 },
  presa: { places: ['cofano'], price: 190, mass: 30, common: 4, fake: 0.4, shield: 0.17 },
  paraurti: {
    places: ['davanti', 'dietro'],
    price: 70,
    mass: 24,
    common: 11,
    fake: 0,
    shield: 0.15,
  },
  rostro: { places: ['davanti'], price: 210, mass: 60, common: 3, fake: 0.35, shield: 0.06 },
  portiera: { places: DOORS, price: 80, mass: 30, common: 13, fake: 0, shield: 0.2 },
  blindata: { places: DOORS, price: 230, mass: 78, common: 3, fake: 0.35, shield: 0.06 },
  mitragliatrice: { places: ['tetto'], price: 420, mass: 50, common: 2.4, fake: 0.5, shield: 0 },
  sirena: { places: ['tetto'], price: 120, mass: 8, common: 4, fake: 0, shield: 0 },
  palla: { places: ['tetto'], price: 150, mass: 6, common: 3, fake: 0, shield: 0 },
  bara: { places: ['tetto'], price: 270, mass: 58, common: 2, fake: 0, shield: 0 },
} as const satisfies Record<string, GearSpec>;

export type GearName = keyof typeof GEAR_SPECS;
export const GEAR_NAMES = Object.keys(GEAR_SPECS) as GearName[];

/** Indice di un accessorio, in fila dopo i dieci gruppi. */
export const gearIndex = (name: GearName): number => PARTS.length + GEAR_NAMES.indexOf(name);
export const isGear = (index: number): boolean => index >= PARTS.length;
export const gearName = (index: number): GearName => GEAR_NAMES[index - PARTS.length]!;
export const gearSpec = (index: number): GearSpec => GEAR_SPECS[gearName(index)];

/** Un accessorio montato. */
export interface Gear {
  part: number;
  state: Part;
  /** Quanto è saldo: 1 appena avvitato, 0 si stacca. */
  grip: number;
}

/** Sotto questa presa si vede ballare. */
export const WOBBLY = 0.6;
/** Rivetti per montarne uno. */
export const GEAR_RIVETS = 2;
/** I colpi allentano fino a qui: per portarlo via bisogna tirare. */
export const HANGING = 0.12;

/** Il centro del vano della portiera, uguale su ogni auto. */
const DOOR = { x: 0.12, y: 0.66 };
/** Dove sta ogni accessorio e quanto è largo il bersaglio, su ogni auto. */
const PLACE_POINTS: Record<ModelId, readonly Point[]> = {
  vedova: [
    [1.34, 1, 0],
    [2.24, 0.42, 0],
    [-2.24, 0.45, 0],
    [DOOR.x, DOOR.y, -0.8],
    [DOOR.x, DOOR.y, 0.8],
    [-0.3, 1.5, 0],
  ],
  cavalletta: [
    [1.34, 0.98, 0],
    [2.3, 0.42, 0],
    [-2.26, 0.45, 0],
    [DOOR.x, DOOR.y, -0.7],
    [DOOR.x, DOOR.y, 0.7],
    [-0.3, 1.5, 0],
  ],
  mulo: [
    [1.44, 1.02, 0],
    [2.26, 0.44, 0],
    [-3.12, 0.47, 0],
    [DOOR.x, DOOR.y, -0.8],
    [DOOR.x, DOOR.y, 0.8],
    [-0.3, 1.5, 0],
  ],
};
const PLACE_RADIUS = [0.42, 0.42, 0.42, 0.34, 0.34, 0.36] as const;

/** Sul tetto ci si appoggia; sopra una tenda o un ombrellone serve un castello più alto. */
const LIFT = [0, 0.38, 0.56] as const;
const roofLift = ({ missing, fit }: Part): number => (missing ? 0 : LIFT[fit]);

/** Dove si avvita un accessorio su quel modello, col suo tetto. */
export const seatOf = (model: ModelId, place: number): Point => PLACE_POINTS[model][place]!;
/** Dove si avvita adesso, su quell'auto. */
export function placePoint(car: Pick<CarState, 'model' | 'parts'>, place: number): Point {
  const [x, y, z] = seatOf(car.model, place);
  return place === PLACE.tetto ? [x, y + roofLift(car.parts[PART.carrozzeria]!), z] : [x, y, z];
}
export const placeRadius = (place: number): number => PLACE_RADIUS[place]!;
/** Posti in cui quell'accessorio può stare. */
export const placesOf = (part: number): number[] => gearSpec(part).places.map((p) => PLACE[p]);

export const emptyGear = (): (Gear | null)[] => PLACES.map(() => null);

export const gearMass = (car: CarState): number =>
  car.extras.reduce((sum, gear) => sum + (gear ? gearSpec(gear.part).mass : 0), 0);
export const massOf = (car: CarState): number => MODELS[car.model].mass + gearMass(car);

/** L'accessorio di quel tipo, se è montato, vero e intero. */
export const working = (car: CarState, name: GearName): Gear | null =>
  car.extras.find(
    (gear) => gear && gearName(gear.part) === name && !gear.state.flaw && gear.state.health > 0,
  ) ?? null;

/** Allenta ciò che sta in quel posto, senza staccarlo. */
export function loosen(car: CarState, place: number, amount: number): void {
  const gear = car.extras[place];
  if (gear) gear.grip = Math.max(Math.min(gear.grip, HANGING), gear.grip - amount);
}

type Random = (min?: number, max?: number) => number;

/** Un accessorio a caso. `luck` schiaccia le differenze di rarità: con 1 escono tutti uguali. */
export function drawGear(random: Random, luck = 0): { part: number; state: Part } {
  const weight = (name: GearName) => GEAR_SPECS[name].common ** (1 - luck);
  let left = random() * GEAR_NAMES.reduce((sum, name) => sum + weight(name), 0);
  const name = GEAR_NAMES.find((name) => (left -= weight(name)) < 0) ?? 'portiera';
  const state = createPart(random(0.45, 0.98), 0, random() < GEAR_SPECS[name].fake);
  // Ciò che non può essere finto si capisce da solo.
  state.known = GEAR_SPECS[name].fake === 0;
  return { part: gearIndex(name), state };
}

/** Veste un'auto con accessori scelti a caso, ognuno in un posto diverso. */
export function dress(car: CarState, count: number, random: Random, luck = 0): void {
  for (let tries = 0; tries < 30 && count > 0; tries++) {
    const { part, state } = drawGear(random, luck);
    const place = placesOf(part).find((p) => !car.extras[p]);
    if (place === undefined) continue;
    car.extras[place] = { part, state, grip: random(0.75, 1) };
    count--;
  }
}
