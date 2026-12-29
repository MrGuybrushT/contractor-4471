import { BAZAAR_OBSTACLES, GARAGE, type Circle } from './bazaar.ts';
import { YARD_OBSTACLES } from './yard.ts';
import { createRandom, noise2, randomAt, smoothstep } from './noise.ts';

/**
 * Una tratta: dalla partenza a z = `length` fino al bazar nell'origine, viaggiando verso -Z.
 * Tutto dipende dal seme, quindi client e server la ricostruiscono uguale.
 */
export const SECTION_LENGTH = 160;
export const ROAD_HALF_WIDTH = 3.5;
/** Limiti del mondo: distanza dalla strada, spazio dietro il bazar e dietro la partenza. */
export const VALLEY_HALF_WIDTH = 130;
const BEHIND_BAZAAR = 44;
const BEHIND_START = 70;
const YARD_GAP = 12;
const BUCKET = 16;
const POTHOLE_CELL = 5;
const POLE_GAP = 42;
/** A che punto della tratta stanno i relitti da spogliare, e quanto dal centro della strada. */
const SALVAGE_SHARES = [0.76, 0.5, 0.26];
export const SALVAGE_OFFSET = 8.8;

export type SectionKind =
  'asfalto' | 'ondulato' | 'buche' | 'sabbia' | 'dossi' | 'pietraia' | 'relitti';

/** `scene` è una scenetta a bordo strada, `solid` un ingombro del bazar, `salvage` un relitto da spogliare. */
export type ObstacleKind = 'rock' | 'wreck' | 'pole' | 'scene' | 'salvage' | 'solid';

export interface Obstacle {
  kind: ObstacleKind;
  x: number;
  z: number;
  /** Raggio e altezza dal terreno. */
  r: number;
  h: number;
  yaw: number;
}

/**
 * Chi si incontra per strada: predoni che aspettano, un autostoppista con dei complici, un relitto
 * ricco con dei proprietari, un commerciante che va allo stesso bazar.
 */
export type EncounterKind = 'ambush' | 'hiker' | 'guarded' | 'rival';
export interface Encounter {
  kind: EncounterKind;
  x: number;
  z: number;
  /** Da che parte della strada: +1 destra del mondo (+X). */
  side: number;
}

export interface Leg {
  seed: number;
  length: number;
  sections: SectionKind[];
  waves: { amplitude: number; k: number; phase: number }[];
  /** Relitti da spogliare: lungo la strada, con i pezzi dalla parte della carreggiata. */
  salvage: { x: number; z: number; side: number; guarded: boolean }[];
  /** Pezzi persi da chi è passato prima, sul ciglio. */
  finds: { x: number; z: number }[];
  /** Incontri, nell'ordine in cui capitano. A volte nessuno. */
  encounters: Encounter[];
  /** Centro del bazar da cui si parte. Null nella prima tratta, che comincia in mezzo al niente. */
  departure: { x: number; z: number } | null;
  /** Centri delle officine: quella di partenza e quella accanto al bazar d'arrivo. */
  garages: readonly { x: number; z: number }[];
  /** Ostacoli raggruppati per fasce di `BUCKET` metri lungo la strada. */
  buckets: Map<number, Obstacle[]>;
}

export interface Ground {
  /** Aderenza massima e resistenza al rotolamento. */
  grip: number;
  drag: number;
  /** 1 su asfalto scoperto, 0 su sabbia. */
  asphalt: number;
}

const SPECIAL: SectionKind[] = ['ondulato', 'buche', 'sabbia', 'dossi', 'pietraia', 'relitti'];

export function createLeg(seed: number, fromBazaar = false): Leg {
  const random = createRandom(1 + (Math.abs(seed) % 2147483000));
  for (let i = 0; i < 5; i++) random();
  const count = 22 + Math.floor(random(0, 6));
  const length = count * SECTION_LENGTH;

  // Si pesca da un mazzo: ogni tipo compare prima che uno si ripeta.
  const sections: SectionKind[] = [];
  let deck: SectionKind[] = [];
  for (let i = 0; i < count; i++) {
    const nearEnds = i < 1 || i >= count - 1;
    if (nearEnds || (i % 3 === 0 && random() < 0.7)) sections.push('asfalto');
    else {
      if (!deck.length) deck = [...SPECIAL];
      sections.push(deck.splice(Math.floor(random(0, deck.length)), 1)[0]!);
    }
  }
  const wave = (amplitude: number, wavelength: number) => ({
    amplitude: amplitude * random(0.7, 1.15),
    k: (2 * Math.PI) / (wavelength * random(0.85, 1.2)),
    phase: random(0, 2 * Math.PI),
  });
  const leg: Leg = {
    seed,
    length,
    sections,
    waves: [wave(85, 900), wave(20, 270), wave(3.5, 95)],
    salvage: [],
    finds: [],
    encounters: [],
    departure: fromBazaar ? { x: -GARAGE.x, z: length - YARD_GAP - GARAGE.z } : null,
    garages: [{ x: 0, z: length - YARD_GAP }, GARAGE],
    buckets: new Map(),
  };
  placeObstacles(leg, random);
  placeEncounters(leg, fromBazaar);
  placeFinds(leg);
  return leg;
}

/** La strada si raddrizza verso il bazar e verso la partenza. */
function bend(leg: Leg, z: number): number {
  return smoothstep(z, 30, 240) * (1 - smoothstep(z, leg.length - 220, leg.length - 34));
}

export function roadCenter(leg: Leg, z: number): number {
  let x = 0;
  for (const w of leg.waves) x += w.amplitude * Math.sin(z * w.k + w.phase);
  return x * bend(leg, z);
}

/** Pendenza dx/dz della strada. */
export function roadSlope(leg: Leg, z: number): number {
  return roadCenter(leg, z + 0.5) - roadCenter(leg, z - 0.5);
}

/** Distanza con segno dal centro della strada: positiva verso +X. */
export function roadOffset(leg: Leg, x: number, z: number): number {
  const slope = roadSlope(leg, z);
  return (x - roadCenter(leg, z)) / Math.sqrt(1 + slope * slope);
}

/** Riporta dentro il mondo un punto [x, y, z]. Restituisce true se era uscito. */
export function keepInside(leg: Leg, point: number[]): boolean {
  const [x, , z] = point as [number, number, number];
  const inZ = Math.min(leg.length + BEHIND_START, Math.max(-BEHIND_BAZAAR, z));
  const center = roadCenter(leg, inZ);
  const reach = VALLEY_HALF_WIDTH;
  const inX = Math.min(center + reach, Math.max(center - reach, x));
  if (inX === x && inZ === z) return false;
  point[0] = inX;
  point[2] = inZ;
  return true;
}

export function sectionAt(leg: Leg, z: number): SectionKind {
  return leg.sections[Math.floor(z / SECTION_LENGTH)] ?? 'asfalto';
}

/** Quanto è presente la sezione: 0 ai bordi, 1 al centro, così i passaggi non fanno gradini. */
function sectionWeight(z: number): number {
  const t = z - Math.floor(z / SECTION_LENGTH) * SECTION_LENGTH;
  return smoothstep(t, 4, 24) * (1 - smoothstep(t, SECTION_LENGTH - 24, SECTION_LENGTH - 4));
}

/** Centro dell'officina, sulla strada alla partenza. */
export const yardZ = (leg: Leg) => leg.length - YARD_GAP;

const hills = ({ seed }: Leg, z: number) =>
  (noise2(z / 170, 0.5, seed) - 0.5) * 20 + (noise2(z / 62, 9.5, seed) - 0.5) * 4.5;

export function groundHeight(leg: Leg, x: number, z: number): number {
  const offset = roadOffset(leg, x, z);
  const far = Math.abs(offset);
  const { seed } = leg;
  // Le colline seguono la strada: lungo l'asse X cambiano poco vicino alla carreggiata.
  const open = smoothstep(Math.hypot(x, z), 30, 95);
  // Officina e bazar stanno in piano: due colline farebbero rotolare via i pezzi.
  const yard = 1 - smoothstep(Math.abs(z - yardZ(leg)), 13, 48);
  const wild = smoothstep(far, 4.5, 24) * (1 - yard * (1 - smoothstep(far, 30, 46)));
  let height = hills(leg, z) * open;
  if (yard > 0) height += (hills(leg, yardZ(leg)) - height) * yard;
  if (wild > 0) {
    const ridge = 1 - Math.abs(noise2(x / 46, z / 46, seed + 1) * 2 - 1);
    const dunes = ridge * ridge * 5.5 + noise2(x / 13, z / 13, seed + 2) * 1.1 - 1.4;
    height += wild * dunes * smoothstep(Math.hypot(x, z), 27, 52);
    height +=
      17 * smoothstep(far, 58, 135) * (0.5 + noise2(z / 90, offset > 0 ? 20.5 : 30.5, seed));
  }
  // Dietro il bazar e dietro la partenza il terreno sale: non c'è altro da vedere.
  const end = Math.max(0, -z - 30, z - leg.length - 40) / 40;
  height += Math.min(1.6, end) ** 2 * 7;
  if (far < 9) height += roadDetail(leg, z, offset) * (1 - smoothstep(far, 4, 9));
  return height;
}

/** Profondità della buca in quel punto, 0 se non c'è. */
export function potholeDepth(leg: Leg, z: number, offset: number): number {
  if (sectionAt(leg, z) !== 'buche') return 0;
  const cell = Math.floor(z / POTHOLE_CELL);
  const x = (randomAt(cell, 1, leg.seed) - 0.5) * 5.4;
  const y = (cell + 0.3 + 0.4 * randomAt(cell, 2, leg.seed)) * POTHOLE_CELL;
  const r = 0.65 + 0.7 * randomAt(cell, 3, leg.seed);
  const d = Math.hypot(offset - x, z - y) / r;
  return d < 1 ? sectionWeight(z) * 0.17 * (1 - d * d) : 0;
}

function roadDetail(leg: Leg, z: number, offset: number): number {
  const weight = sectionWeight(z);
  // Il piazzale del bazar è piano.
  let height =
    smoothstep(z, 14, 40) * 0.05 * (noise2(offset / 1.7 + 50, z / 2.6, leg.seed + 3) - 0.5);
  switch (sectionAt(leg, z)) {
    case 'ondulato':
      height += weight * 0.035 * Math.sin((z * 2 * Math.PI) / 2.4);
      break;
    case 'buche':
      height -= potholeDepth(leg, z, offset);
      break;
    case 'sabbia':
      height += weight * (0.16 * noise2(offset / 3, z / 5, leg.seed + 4) + 0.05);
      break;
    case 'dossi': {
      const t = (z % 40) / 40;
      height += weight * 1.15 * Math.max(0, Math.sin(t * Math.PI * 2)) ** 1.5;
      break;
    }
  }
  return height;
}

/** Normale del terreno. */
export function groundNormal(leg: Leg, x: number, z: number, out: number[]): number {
  const e = 0.18;
  const h = groundHeight(leg, x, z);
  const dx = (groundHeight(leg, x + e, z) - h) / e;
  const dz = (groundHeight(leg, x, z + e) - h) / e;
  const scale = 1 / Math.sqrt(1 + dx * dx + dz * dz);
  out[0] = -dx * scale;
  out[1] = scale;
  out[2] = -dz * scale;
  return h;
}

export function asphaltAt(leg: Leg, z: number, offset: number): number {
  const edge = ROAD_HALF_WIDTH + 0.7 * (noise2(z / 3, offset > 0 ? 3.5 : 7.5, leg.seed + 5) - 0.5);
  let cover = 1 - smoothstep(Math.abs(offset), edge - 0.25, edge + 0.25);
  if (sectionAt(leg, z) === 'sabbia') cover *= 1 - sectionWeight(z);
  // Presso il bazar l'asfalto finisce, come tutto il resto.
  return cover * smoothstep(z, 22, 34);
}

export function groundAt(leg: Leg, x: number, z: number): Ground {
  const offset = roadOffset(leg, x, z);
  const asphalt = asphaltAt(leg, z, offset);
  const deep = sectionAt(leg, z) === 'sabbia' && Math.abs(offset) < 9 ? sectionWeight(z) : 0;
  return {
    grip: 0.68 + 0.27 * asphalt - 0.08 * deep,
    drag: 0.05 - 0.035 * asphalt + 0.05 * deep,
    asphalt,
  };
}

export function obstaclesNear(leg: Leg, z: number, visit: (o: Obstacle) => void): void {
  const bucket = Math.floor(z / BUCKET);
  for (let b = bucket - 1; b <= bucket + 1; b++) leg.buckets.get(b)?.forEach(visit);
}

/** Niente massi dove ci si deve fermare. */
function clear(leg: Leg, z: number, reach: number): void {
  for (const [key, list] of leg.buckets)
    leg.buckets.set(
      key,
      list.filter(
        (o) =>
          (o.kind !== 'rock' && o.kind !== 'scene') ||
          Math.abs(o.z - z) > reach + o.r ||
          Math.abs(roadOffset(leg, o.x, o.z)) > 13 + o.r,
      ),
    );
}

const ENCOUNTERS: readonly (readonly [EncounterKind | null, number])[] = [
  ['ambush', 0.38],
  ['guarded', 0.2],
  ['hiker', 0.2],
  ['rival', 0.14],
  [null, 0.08],
];

/** Il punto tra due pali più vicino a quella quota, su strada liscia se si può. */
function calmSpot(leg: Leg, share: number): number {
  const near = Math.round((leg.length * share - 84) / POLE_GAP);
  const suits = (pole: number, smooth: boolean) => {
    const z = 84 + (pole + 0.5) * POLE_GAP;
    const kinds = [sectionAt(leg, z - 18), sectionAt(leg, z + 18)];
    const calm = (kind: SectionKind) => kind === 'asfalto' || (!smooth && kind === 'ondulato');
    return kinds.every(calm) && leg.salvage.every((spot) => Math.abs(spot.z - z) > 90);
  };
  const steps = Array.from({ length: 25 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2));
  const step =
    steps.find((s) => suits(near + s, true)) ?? steps.find((s) => suits(near + s, false)) ?? 0;
  return 84 + (near + step + 0.5) * POLE_GAP;
}

/** Fino a due incontri diversi per tratta. La prima volta uno solo, e tardi: prima si impara. */
function placeEncounters(leg: Leg, fromBazaar: boolean): void {
  const random = createRandom(91 + (Math.abs(leg.seed) % 2147483000));
  for (let i = 0; i < 5; i++) random();
  const met = new Set<EncounterKind>();
  const draw = (): EncounterKind | null => {
    let left = random();
    return ENCOUNTERS.find(([, share]) => (left -= share) < 0)?.[0] ?? null;
  };
  for (const share of fromBazaar ? [0.7, 0.38] : [0.42]) {
    const kind = fromBazaar ? draw() : 'ambush';
    if (!kind || met.has(kind)) continue;
    met.add(kind);
    const z = calmSpot(leg, share);
    const side = random() < 0.5 ? -1 : 1;
    const width = Math.sqrt(1 + roadSlope(leg, z) ** 2);
    clear(leg, z, 22);
    const offset = kind === 'hiker' ? 4.9 : kind === 'guarded' ? SALVAGE_OFFSET : 6.2;
    leg.encounters.push({ kind, x: roadCenter(leg, z) + side * offset * width, z, side });
    if (kind === 'guarded') addSalvage(leg, z, side, true, random(0, 6));
  }
}

const FINDS = 5;

/** Pezzi singoli sul ciglio, dove un'auto si può fermare senza ammucchiarsi. */
function placeFinds(leg: Leg): void {
  const random = createRandom(67 + (Math.abs(leg.seed) % 2147483000));
  for (let i = 0; i < 5; i++) random();
  for (let i = 0; i < FINDS; i++) {
    const z = Math.round(leg.length * (0.14 + (0.74 * (i + random(0.1, 0.9))) / FINDS));
    const busy = [...leg.salvage, ...leg.encounters].some((spot) => Math.abs(spot.z - z) < 40);
    const side = random() < 0.5 ? -1 : 1;
    if (busy) continue;
    clear(leg, z, 5);
    const width = Math.sqrt(1 + roadSlope(leg, z) ** 2);
    leg.finds.push({ x: roadCenter(leg, z) + side * random(4.6, 5.6) * width, z });
  }
}

function add(leg: Leg, o: Obstacle): void {
  const b = Math.floor(o.z / BUCKET);
  const bucket = leg.buckets.get(b);
  if (bucket) bucket.push(o);
  else leg.buckets.set(b, [o]);
}

/** Un relitto da spogliare, sul bordo della strada. */
function addSalvage(leg: Leg, z: number, side: number, guarded: boolean, yaw: number): void {
  const x = roadCenter(leg, z) + side * SALVAGE_OFFSET * Math.sqrt(1 + roadSlope(leg, z) ** 2);
  add(leg, { kind: 'salvage', x, z, r: 1.15, h: 1.3, yaw });
  leg.salvage.push({ x, z, side, guarded });
}

function placeObstacles(leg: Leg, random: (min?: number, max?: number) => number): void {
  const HEIGHTS = { rock: 0, wreck: 1.3, scene: 1.2, pole: 6 };
  const place = (kind: keyof typeof HEIGHTS, z: number, offset: number, size: number) => {
    const slope = roadSlope(leg, z);
    add(leg, {
      kind,
      x: roadCenter(leg, z) + offset * Math.sqrt(1 + slope * slope),
      z,
      r: size,
      h: HEIGHTS[kind] || size * 1.05,
      yaw: random(0, 2 * Math.PI),
    });
  };
  const furnish = (at: { x: number; z: number }, list: readonly Circle[]) => {
    for (const { x, z, r } of list)
      add(leg, { kind: 'solid', x: at.x + x, z: at.z + z, r, h: 1.8, yaw: 0 });
  };
  furnish({ x: 0, z: 0 }, BAZAAR_OBSTACLES);
  if (leg.departure) furnish(leg.departure, BAZAAR_OBSTACLES);
  for (const garage of leg.garages) furnish(garage, YARD_OBSTACLES);

  leg.sections.forEach((kind, i) => {
    const start = i * SECTION_LENGTH;
    if (kind === 'pietraia' || kind === 'relitti') {
      // Un ostacolo per volta e mai oltre il centro: resta sempre mezza carreggiata e la banchina.
      let side = random() < 0.5 ? -1 : 1;
      for (let t = 26; t < SECTION_LENGTH - 20; t += random(19, 27)) {
        const wreck = kind === 'relitti';
        place(
          wreck ? 'wreck' : 'rock',
          start + t,
          side * random(1.5, 2.6),
          wreck ? 1.15 : random(0.5, 0.95),
        );
        if (random() < 0.75) side = -side;
      }
    }
    for (let n = 0; n < 15; n++) {
      const offset = (random() < 0.5 ? -1 : 1) * (8.5 + random() ** 1.5 * 85);
      const z = start + random(0, SECTION_LENGTH);
      const size = 0.5 + random() ** 2.5 * 4.5;
      // I massi grossi stanno lontani dalla carreggiata.
      if (z > 60 && z < leg.length - 45) place('rock', z, offset + Math.sign(offset) * size, size);
    }
    if (i > 0 && i % 2 === 0) place('scene', start + random(30, 130), random(9, 13), 1.3);
  });
  for (let z = 84; z < leg.length - 30; z += POLE_GAP) place('pole', z, -7.4, 0.13);
  // Tra due pali, per non parcheggiarci contro.
  for (const share of SALVAGE_SHARES) {
    const pole = Math.round((leg.length * (share + random(-0.06, 0.06)) - 84) / POLE_GAP);
    const z = 84 + (pole + 0.5) * POLE_GAP;
    const side = random() < 0.5 ? -1 : 1;
    clear(leg, z, 9);
    addSalvage(leg, z, side, false, random(0, 2 * Math.PI));
  }
}
