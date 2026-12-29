import { emit, engineRunning, toModel, toWorld, type CarState } from './car.ts';
import {
  GEAR_RIVETS,
  drawGear,
  gearIndex,
  isGear,
  placePoint,
  placeRadius,
  placesOf,
  type GearName,
} from './gear.ts';
import { groundHeight, yardZ, type Leg } from './leg.ts';
import { MODELS, shiftOf, type ModelId, type Point } from './models.ts';
import { createRandom } from './noise.ts';
import { partValue } from './value.ts';
import type { Loot } from './raid.ts';
import {
  FIT_RIVETS,
  PART,
  PARTS,
  createPart,
  emptySlot,
  faultLevel,
  type Fit,
  type Part,
} from './parts.ts';
import {
  BENCHES,
  BENCH_DEPTH,
  BENCH_HEIGHT,
  BENCH_SPOTS,
  EXTRA_SPOTS,
  GROUND_SPOTS,
  VISE,
} from './yard.ts';

/** Un pezzo fuori dall'auto: per terra, su un banco o in mano a qualcuno. */
export interface Item {
  id: number;
  /** Indice in `PARTS`, o di un accessorio: vedi `gear.ts`. */
  part: number;
  state: Part;
  /** Punto d'appoggio. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Chi lo tiene, -1 nessuno. */
  holder: number;
  /** Posto nel bagagliaio, -1 se è fuori. */
  boot: number;
}

export type Bench = 'yard' | 'boot';
/** Con chi si può parlare al bazar. */
export type Role = 'client' | 'dealer' | 'office';

export type Target =
  | { type: 'item'; item: Item }
  | { type: 'slot'; part: number }
  /** Un accessorio montato, o il posto di quello che si ha in mano. */
  | { type: 'gear'; place: number }
  | { type: 'seat' }
  | { type: 'boot' }
  | { type: 'wreck'; index: number }
  | { type: 'bench'; bench: Bench }
  /** Bottino dei predoni, in ordine di elenco. */
  | { type: 'loot'; index: number }
  | { type: 'person'; role: Role; index: number };

/** Qualcuno con cui parlare: dove tiene la testa e chi è. */
export interface Person {
  x: number;
  y: number;
  z: number;
  role: Role;
  index: number;
}

/** Sguardo di una persona: posizione degli occhi e direzione. */
export interface Gaze {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

const REACH = 2.7;
export const INSPECT_SECONDS = 1.1;
export const UNMOUNT_SECONDS = 0.7;
export const MOUNT_SECONDS = [0.7, 1.1, 1.5] as const;

/**
 * Che cosa sa fare ogni banco. Quello dell'officina rimette a nuovo e toglie i difetti; quello nel
 * bagagliaio fa quel che può, ma arriva dove l'officina non c'è.
 */
export const BENCH_WORK = {
  yard: { health: 0.9, rivets: 4, seconds: 2, curesFlaw: true, base: 2, yield: 4 },
  boot: { health: 0.75, rivets: 5, seconds: 2.6, curesFlaw: false, base: 1, yield: 3 },
} as const;
export const SCRAP_SECONDS = 1.6;
const PERSON_REACH = 3.6;

export const MISSING_AT_START = 5;
const YARD_ITEMS = 14;
/** Pezzi in più, oltre ai necessari, nelle officine dopo la prima. */
const LEAN_EXTRAS = 2;
/** Quanto si alza l'auto quando ritrova le ruote. */
const WHEEL_LIFT = 0.225;

interface Slot {
  points: readonly Point[];
  r: number;
}

/** Dove sta ogni gruppo sulla Vedova e quanto è largo il bersaglio. Le ruote dipendono dall'auto. */
const SLOTS: readonly Slot[] = [
  { points: [[1.27, 0.85, 0]], r: 0.34 },
  { points: [[2.02, 0.72, 0]], r: 0.32 },
  { points: [[-1.62, 1.12, 0]], r: 0.36 },
  { points: [[1.68, 0.8, 0.4]], r: 0.2 },
  { points: [[0.16, 0.86, 0]], r: 0.22 },
  { points: [[0.37, 1, -0.34]], r: 0.24 },
  { points: [[0.86, 0.86, -0.34]], r: 0.2 },
  {
    points: [
      [1.02, 0.88, 0.44],
      [1.62, 0.88, -0.44],
    ],
    r: 0.2,
  },
  { points: [], r: 0.36 },
  { points: [[-0.35, 1.45, 0]], r: 0.5 },
];
/** L'àncora si appende dietro: davanti la si investirebbe. */
const ANCHOR_SLOT = { points: [[-2.28, 0.55, 0] as Point], r: 0.36 };

const BOOT_SIZE: readonly [number, number] = [0.24, 0.23];
/** Bersaglio del bagagliaio: il centro dei suoi posti, un po' più in alto. */
const bootTarget = (id: ModelId): Slot => {
  const { boot } = MODELS[id];
  const middle = (axis: 0 | 2) => boot.reduce((sum, p) => sum + p[axis], 0) / boot.length;
  return { points: [[middle(0), boot[0]![1] + 0.35, middle(2)]], r: boot.length > 4 ? 0.62 : 0.42 };
};
/** Da quanto vicino si carica il bagagliaio senza doverci camminare attorno. */
export const STOW_DISTANCE = 12;
/** Lunghezza del tubo per travasare la benzina da un relitto. */
export const HOSE = 14;
export const SIPHON_SECONDS = 2;
const SIPHON_FUEL = 0.35;
const SEATS = { points: [-0.8, 0.8].map((z): Point => [-0.15, 1, z]), r: 0.4 };

const slots = new Map<string, Slot>();

/** Dove va un pezzo su quell'auto. */
export function slotOf(id: ModelId, part: number, fit: Fit): Slot {
  const key = `${id} ${part} ${fit}`;
  let slot = slots.get(key);
  if (slot) return slot;
  if (part === PART.ruote)
    slot = {
      r: SLOTS[part]!.r,
      points: MODELS[id].wheels.map(({ x, z }): Point => [x, 0.335, z * 1.1]),
    };
  else {
    const [dx, dy, dz] = shiftOf(id, part, fit);
    const { points, r } = part === PART.freni && fit === 2 ? ANCHOR_SLOT : SLOTS[part]!;
    slot = { r, points: points.map(([x, y, z]): Point => [x + dx, y + dy, z + dz]) };
  }
  slots.set(key, slot);
  return slot;
}

/** Pezzi che non stanno su un banco. */
const BULKY = new Set<number>([
  PART.motore,
  PART.serbatoio,
  PART.sospensioni,
  PART.ruote,
  PART.carrozzeria,
]);
/** Altezza del centro e raggio di un pezzo appoggiato. */
export const itemSize = (part: number): readonly [number, number] =>
  isGear(part) || BULKY.has(part) ? [0.32, 0.46] : [0.14, 0.24];

/**
 * Smonta una parte dell'auto e sparge pezzi per l'officina. Per ogni posto vuoto c'è almeno un
 * pezzo che regge fino al bazar: si può sempre partire, resta da capire con che faccia. La prima
 * officina è ben fornita; nelle altre (`lean`) c'è quel minimo e poco più, il resto è per strada.
 */
export function createYard(
  leg: Leg,
  car: CarState,
  seed: number,
  missingAtStart = MISSING_AT_START,
  lean = false,
): Item[] {
  const random = createRandom(31 + (Math.abs(seed) % 2147483000));
  for (let i = 0; i < 5; i++) random();
  const deal = <T>(list: T[]) => list.splice(Math.floor(random(0, list.length)), 1)[0]!;

  // Almeno uno tra ruote e motore manca sempre: un'auto deve sembrare da costruire.
  const missing = [random() < 0.5 ? PART.ruote : PART.motore];
  const others = PARTS.map((_, i) => i).filter((i) => i !== missing[0]);
  while (missing.length < missingAtStart) missing.push(deal(others));
  for (const part of missing) car.parts[part] = emptySlot();

  const wanted: { part: number; sound: boolean }[] = missing.map((part) => ({ part, sound: true }));
  const spare = [...missing, ...others];
  const most = lean ? missing.length + LEAN_EXTRAS : YARD_ITEMS;
  while (wanted.length < most && spare.length) wanted.push({ part: deal(spare), sound: false });

  const spots = { bench: [...BENCH_SPOTS], ground: [...GROUND_SPOTS] };
  const items: Item[] = [];
  for (const { part, sound } of wanted) {
    const bulky = BULKY.has(part);
    const list = bulky ? spots.ground : spots.bench;
    // Finiti i posti, il pezzo di troppo non si presenta. Quelli necessari vengono prima.
    if (!list.length) continue;
    const spot = deal(list);
    const z = yardZ(leg) + spot.z;
    const roll = random();
    const [genuine, adapted] = lean ? [0.08, 0.5] : [0.34, 0.67];
    const fit: Fit = roll < genuine ? 0 : roll < adapted ? 1 : 2;
    const health = !sound
      ? random([0.2, 0.4, 0.6][fit], [0.98, 0.95, 1][fit])
      : lean
        ? random(0.54, 0.68)
        : random(0.62, 0.9);
    const flaw = !sound && fit < 2 && random() < 0.4;
    items.push({
      id: items.length + 1,
      part,
      state: createPart(health, fit, flaw),
      x: spot.x,
      y: groundHeight(leg, spot.x, z) + (bulky ? 0 : BENCH_HEIGHT),
      z,
      yaw: random(-0.5, 0.5) + (bulky ? random(0, 6) : spot.x > 0 ? -Math.PI / 2 : Math.PI / 2),
      holder: -1,
      boot: -1,
    });
  }
  // Due accessori onesti per capire a che cosa servono. Il resto della collezione è per strada.
  const extras = lean ? [drawGear(random)] : (['portiera', 'paraurti'] as const).map(plain);
  for (const [i, { part, state }] of extras.entries()) {
    const spot = EXTRA_SPOTS[i]!;
    items.push(lay(leg, items, { part, state }, spot.x, yardZ(leg) + spot.z, random(0, 6)));
  }
  scatterSalvage(leg, items, random);
  return items;
}

/** Un accessorio qualunque, in ordine. */
const plain = (name: GearName) => ({
  part: gearIndex(name),
  state: { ...createPart(0.75, 0), known: true },
});

const lay = (
  leg: Leg,
  items: Item[],
  { part, state }: { part: number; state: Part },
  x: number,
  z: number,
  yaw: number,
): Item => ({
  id: 1 + Math.max(0, ...items.map((item) => item.id)),
  part,
  state,
  x,
  y: groundHeight(leg, x, z),
  z,
  yaw,
  holder: -1,
  boot: -1,
});

/**
 * Ciò che si trova per strada: un mucchio accanto a ogni relitto, dalla parte della carreggiata, e
 * qualche pezzo perso da chi è passato prima. Più accessori che pezzi, e mai due mucchi uguali.
 */
function scatterSalvage(leg: Leg, items: Item[], random: (a?: number, b?: number) => number) {
  const drop = (find: { part: number; state: Part }, x: number, z: number) =>
    items.push(lay(leg, items, find, x, z, random(0, 6)));
  const part = () => {
    const roll = random();
    const fit: Fit = roll < 0.45 ? 0 : roll < 0.75 ? 1 : 2;
    const state = createPart(random(0.25, 0.95), fit, fit < 2 && random() < 0.35);
    return { part: Math.floor(random(0, PARTS.length)), state };
  };
  for (const { x, z, side, guarded } of leg.salvage) {
    const count = guarded ? 3 : 1 + Math.floor(random(0, 3));
    for (let i = 0; i < count; i++) {
      const along = (i - (count - 1) / 2) * 1.7;
      const find = random() < (guarded ? 0.8 : 0.55) ? drawGear(random, guarded ? 0.9 : 0) : part();
      drop(find, x - side * random(2, 2.7), z + along + random(-0.25, 0.25));
    }
  }
  for (const { x, z } of leg.finds) drop(random() < 0.75 ? drawGear(random, 0.15) : part(), x, z);
}

/** Dove si trova un pezzo: quelli nel bagagliaio viaggiano con l'auto. */
export function itemPlace(item: Item, car: CarState): [number, number, number] {
  return item.boot < 0
    ? [item.x, item.y, item.z]
    : toWorld(car, MODELS[car.model].boot[item.boot]!);
}

/** Primo posto libero nel bagagliaio, -1 se è pieno. */
export const freeBoot = (car: CarState, items: Item[]): number =>
  MODELS[car.model].boot.findIndex((_, slot) => !items.some((item) => item.boot === slot));

/** Che cosa si sta guardando, se è a portata di mano. `held` restringe la scelta al suo posto. */
export function aim(
  gaze: Gaze,
  car: CarState,
  leg: Leg,
  items: Item[],
  held: Item | null,
  people: readonly Person[] = [],
  loot: readonly Loot[] = [],
): Target | null {
  const cos = Math.cos(gaze.pitch);
  const dx = -Math.sin(gaze.yaw) * cos;
  const dy = Math.sin(gaze.pitch);
  const dz = -Math.cos(gaze.yaw) * cos;
  let best: Target | null = null;
  let score = 1;
  const consider = (x: number, y: number, z: number, r: number, target: Target, reach = REACH) => {
    const [px, py, pz] = [x - gaze.x, y - gaze.y, z - gaze.z];
    const along = px * dx + py * dy + pz * dz;
    if (along < 0.1 || along > reach) return;
    const off = Math.hypot(px - along * dx, py - along * dy, pz - along * dz) / r;
    if (off >= 1) return;
    const value = off * 0.6 + (along / reach) * 0.4;
    if (value < score) [best, score] = [target, value];
  };
  const onCar = (points: readonly Point[], r: number, target: Target) => {
    for (const point of points) {
      const [x, y, z] = toWorld(car, point);
      consider(x, y, z, r, target);
    }
  };
  if (held) {
    // Con un pezzo in mano si mira solo al suo posto, e con generosità.
    if (isGear(held.part))
      for (const place of placesOf(held.part)) {
        const point = placePoint(car, place);
        onCar([point], placeRadius(place) + 0.25, { type: 'gear', place });
      }
    else {
      const { points, r } = slotOf(car.model, held.part, held.state.fit);
      onCar(points, r + 0.25, { type: 'slot', part: held.part });
    }
    onCar([MODELS[car.model].bench], 0.48, { type: 'bench', bench: 'boot' });
    if (freeBoot(car, items) >= 0) {
      const boot = bootTarget(car.model);
      onCar(boot.points, boot.r, { type: 'boot' });
    }
    for (const garage of leg.garages) {
      const [x, z] = [garage.x + VISE.x, garage.z + VISE.z];
      const top = groundHeight(leg, x, z) + BENCH_HEIGHT + 0.12;
      consider(x, top, z, 0.5, { type: 'bench', bench: 'yard' });
    }
    return best;
  }
  for (const { x, y, z, role, index } of people)
    consider(x, y, z, 0.5, { type: 'person', role, index }, PERSON_REACH);
  loot.forEach(({ x, y, z, amount }, index) => {
    if (amount > 0) consider(x, y + 0.2, z, 0.42, { type: 'loot', index });
  });
  for (const item of items) {
    if (item.holder >= 0) continue;
    const [height, r] = item.boot < 0 ? itemSize(item.part) : BOOT_SIZE;
    const [x, y, z] = itemPlace(item, car);
    consider(x, y + height, z, r, { type: 'item', item });
  }
  car.parts.forEach((part, i) => {
    if (part.missing) return;
    const { points, r } = slotOf(car.model, i, part.fit);
    onCar(points, r, { type: 'slot', part: i });
  });
  car.extras.forEach((gear, place) => {
    if (gear) onCar([placePoint(car, place)], placeRadius(place), { type: 'gear', place });
  });
  leg.salvage.forEach(({ x, z }, index) =>
    consider(x, groundHeight(leg, x, z) + 0.75, z, 1.1, { type: 'wreck', index }, PERSON_REACH),
  );
  onCar(SEATS.points, SEATS.r, { type: 'seat' });
  return best;
}

/** Mette il pezzo sull'auto. Restituisce quello che c'era prima, se c'era. */
export function mount(car: CarState, item: Item): Part | null {
  const before = car.parts[item.part]!;
  car.rivets -= FIT_RIVETS[item.state.fit];
  car.parts[item.part] = item.state;
  if (item.part === PART.ruote) {
    if (before.missing) car.position[1]! += WHEEL_LIFT;
    const level = faultLevel(item.state.health);
    car.flat = level >= 2 ? item.id % 4 : -1;
    car.lost = level === 3 ? car.flat : -1;
  }
  if (item.part === PART.radiatore) car.heat = Math.min(car.heat, 0.4);
  emit(car, { type: 'mounted', part: item.part });
  return before.missing ? null : before;
}

export function unmount(car: CarState, part: number): Part {
  const removed = car.parts[part]!;
  car.parts[part] = emptySlot();
  if (part === PART.ruote) car.flat = car.lost = -1;
  if (car.engineOn && !engineRunning(car)) car.engineOn = false;
  emit(car, { type: 'unmounted', part });
  return removed;
}

/** Avvita un accessorio in quel posto. Restituisce quello che c'era prima, se c'era. */
export function mountGear(
  car: CarState,
  item: Item,
  place: number,
): { part: number; state: Part } | null {
  const before = car.extras[place]!;
  car.rivets -= GEAR_RIVETS;
  car.extras[place] = { part: item.part, state: item.state, grip: 1 };
  emit(car, { type: 'mounted', part: item.part });
  return before && { part: before.part, state: before.state };
}

export function unmountGear(car: CarState, place: number): { part: number; state: Part } {
  const { part, state } = car.extras[place]!;
  car.extras[place] = null;
  emit(car, { type: 'unmounted', part });
  return { part, state };
}

/** Dove andrebbe un accessorio: un posto libero o, se non c'è, quello del meno prezioso. */
export function bestPlace(car: CarState, part: number): number {
  if (!isGear(part)) return -1;
  const worth = (place: number) => {
    const gear = car.extras[place];
    return gear ? 1 + partValue(gear.state, gear.part) : 0;
  };
  return placesOf(part).reduce((a, b) => (worth(b) < worth(a) ? b : a));
}

/** Rivetti per mettere al suo posto ciò che si ha in mano. */
export const mountCost = ({ part, state }: Item): number =>
  isGear(part) ? GEAR_RIVETS : FIT_RIVETS[state.fit];

/** Appoggia un pezzo per terra, mai sotto l'auto: di lì non lo si ripesca più. */
export function putDown(leg: Leg, car: CarState, item: Item, x: number, z: number): void {
  const [mx, , mz] = toModel(car, [x, 0, z]);
  if (Math.abs(mx) < 3.3 && Math.abs(mz) < 1.25) {
    const [wx, , wz] = toWorld(car, [mx, 0, mz < 0 ? -1.25 : 1.25]);
    [x, z] = [wx, wz];
  }
  const onBench = leg.garages.some((garage) =>
    BENCHES.some(
      (bench) =>
        Math.abs(x - garage.x - bench.x) < BENCH_DEPTH / 2 + 0.1 &&
        Math.abs(z - garage.z - bench.z) < bench.length / 2,
    ),
  );
  const y = groundHeight(leg, x, z) + (onBench ? BENCH_HEIGHT : 0);
  Object.assign(item, { x, z, y, holder: -1, boot: -1 });
}

/** Il tubo arriva dal relitto all'auto? */
export const inHoseReach = (leg: Leg, car: CarState, index: number): boolean => {
  const { x, z } = leg.salvage[index]!;
  return Math.hypot(car.position[0]! - x, car.position[2]! - z) < HOSE;
};

/** Travasa nell'auto la benzina di un relitto. */
export function siphon(car: CarState): void {
  car.fuel = Math.min(1, car.fuel + SIPHON_FUEL);
  emit(car, { type: 'siphoned' });
}

/** Ha senso ripararlo su quel banco? */
export const repairable = ({ part, state: { health, flaw, known } }: Item, bench: Bench): boolean =>
  health < BENCH_WORK[bench].health - 0.05 ||
  // Una mitragliatrice di cartone non si ripara: si vende.
  (BENCH_WORK[bench].curesFlaw && flaw && known && !isGear(part));

/** Ripara il pezzo in mano. Costa meno di un rattoppo in viaggio, ma bisogna smontarlo. */
export function benchRepair(car: CarState, item: Item, bench: Bench): void {
  const { health, rivets, curesFlaw } = BENCH_WORK[bench];
  const { state } = item;
  car.rivets -= rivets;
  state.health = Math.max(state.health, health);
  state.patched = false;
  state.known = true;
  if (curesFlaw && !isGear(item.part)) state.flaw = false;
  emit(car, { type: 'benchRepaired', part: item.part });
}

/** Rivetti che si ricavano da un pezzo. Un originale ne ha di più, e li ha tutti uguali. */
export const scrapValue = ({ health, fit }: Part, bench: Bench): number =>
  Math.round(BENCH_WORK[bench].base + BENCH_WORK[bench].yield * health) + (fit === 0 ? 1 : 0);

export function scrap(car: CarState, items: Item[], item: Item, bench: Bench): void {
  const rivets = scrapValue(item.state, bench);
  car.rivets += rivets;
  items.splice(items.indexOf(item), 1);
  emit(car, { type: 'scrapped', part: item.part, rivets });
}
