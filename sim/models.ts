import { PART, type Fit } from './parts.ts';

/** Le tre auto che si possono comprare. */
export const MODEL_IDS = ['vedova', 'cavalletta', 'mulo'] as const;
export type ModelId = (typeof MODEL_IDS)[number];

export type Point = readonly [number, number, number];

export interface Model {
  mass: number;
  /** Inerzia lungo gli assi dell'auto: rollio (X), imbardata (Y), beccheggio (Z). */
  inertia: Point;
  power: number;
  maxForce: number;
  /** Velocità a cui si cambia marcia, in m/s. L'ultima è anche la massima. */
  gears: readonly [number, number, number, number];
  /** Aderenza delle ruote davanti e dietro. Più dietro che davanti: l'auto non si gira da sola. */
  grip: readonly [number, number];
  /** Resistenza dell'aria. */
  drag: number;
  /** Consumo rispetto alla Vedova. */
  thirst: number;
  /** Potenza tolta da ogni pezzo nel bagagliaio. */
  burden: number;
  /** Centro delle ruote a riposo rispetto al baricentro: +X avanti, +Z destra. */
  wheels: readonly { x: number; z: number }[];
  /** Estremi della carrozzeria e altezza del tetto, rispetto al baricentro. */
  hull: { front: number; rear: number; roof: number };
  /** Cerchi d'ingombro lungo l'asse. */
  circles: readonly number[];
  /** Posti del bagagliaio, nelle coordinate del modello. */
  boot: readonly Point[];
  /** Morsa e attrezzi, dentro il loro vano chiuso. */
  bench: Point;
  /** Spostamento dei pezzi rispetto a dove stanno sulla Vedova. */
  shift: Partial<Record<number, Point>>;
  /** Spostamento dell'àncora, che si appende sempre in coda. */
  anchor: number;
  /** Valore del telaio nudo e rincaro del rigattiere. */
  value: number;
  markup: number;
}

/** Coppie simmetriche di posti, dal davanti alla coda. */
const rows = (xs: readonly number[], zs: readonly number[], y: number): Point[] =>
  xs.flatMap((x) => zs.map((z): Point => [x, y, z]));

const axles = (front: number, rear: number, z: number) => [
  { x: front, z: -z },
  { x: front, z },
  { x: rear, z: -z },
  { x: rear, z },
];

export const MODELS: Record<ModelId, Model> = {
  /** Equilibrata: non eccelle in niente, nemmeno nel rompersi. */
  vedova: {
    mass: 1100,
    inertia: [430, 1550, 1450],
    power: 46000,
    maxForce: 5600,
    gears: [7.5, 14.5, 23, 36],
    grip: [1, 1],
    drag: 0.9,
    thirst: 1,
    burden: 0.03,
    wheels: axles(1.3, -1.27, 0.7),
    hull: { front: 2.15, rear: -2.1, roof: 0.9 },
    circles: [1.3, 0, -1.3],
    boot: rows([-0.68, -1.14], [-0.33, 0.33], 0.6),
    bench: [-1.715, 0.66, 0.335],
    // Il motore sta basso: davanti agli occhi serve la strada.
    shift: { [PART.motore]: [0, -0.12, 0] },
    anchor: 0,
    value: 450,
    markup: 1,
  },
  /** Sportiva: motore dietro, coraggio davanti, bagagliaio da qualche parte. */
  cavalletta: {
    mass: 760,
    inertia: [330, 960, 880],
    power: 58000,
    maxForce: 4700,
    gears: [10, 20, 32, 50],
    grip: [1.05, 1.35],
    drag: 0.42,
    thirst: 1.15,
    burden: 0.05,
    wheels: axles(1.3, -1.27, 0.8),
    hull: { front: 2.1, rear: -2.15, roof: 0.9 },
    circles: [1.25, 0, -1.3],
    boot: [[-0.74, 0.62, 0]],
    bench: [-2, 0.62, 0],
    shift: {
      [PART.motore]: [-2.72, 0, 0],
      [PART.serbatoio]: [2.82, -0.45, 0.2],
      [PART.batteria]: [0, -0.08, 0],
    },
    anchor: 0,
    value: 620,
    markup: 1.25,
  },
  /** Da carico: porta tutto, beve di più. */
  mulo: {
    mass: 1550,
    inertia: [620, 2950, 2800],
    power: 55000,
    maxForce: 7600,
    gears: [6, 11.5, 18, 26],
    grip: [1, 1.08],
    drag: 1.15,
    thirst: 1.9,
    burden: 0.012,
    wheels: axles(1.3, -1.95, 0.74),
    hull: { front: 2.2, rear: -3.05, roof: 0.95 },
    circles: [1.35, 0, -1.2, -2.25],
    boot: rows([-2.04, -2.42, -2.8], [-0.46, 0, 0.46], 0.7),
    bench: [-1.62, 0.78, 0.4],
    shift: { [PART.motore]: [0, -0.12, 0], [PART.serbatoio]: [0, -0.32, -0.14] },
    anchor: -0.84,
    value: 560,
    markup: 1.1,
  },
};

const NOWHERE: Point = [0, 0, 0];

/** Di quanto va spostato un pezzo, disegnato per la Vedova, per stare su quest'auto. */
export const shiftOf = (id: ModelId, part: number, fit: Fit): Point =>
  part === PART.freni && fit === 2
    ? [MODELS[id].anchor, 0, 0]
    : (MODELS[id].shift[part] ?? NOWHERE);
