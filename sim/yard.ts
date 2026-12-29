import type { Circle } from './bazaar.ts';

/**
 * Pianta dell'officina, attorno all'auto. Coordinate rispetto al centro: X come nel mondo, Z
 * positiva dietro l'auto, che ha il muso verso -Z.
 */
export const BENCHES = [
  { x: -4.3, z: 0.1, length: 3.6 },
  { x: 4.3, z: 0.5, length: 3.6 },
] as const;
export const BENCH_HEIGHT = 0.82;
export const BENCH_DEPTH = 0.75;
/** Morsa sul banco di sinistra: qui si ripara e si smantella. */
export const VISE = { x: -4.12, z: 0.1 };
/** Pali della tettoia. */
export const POSTS = [
  { x: -3.3, z: -2.9 },
  { x: 3.3, z: -2.9 },
  { x: -3.3, z: 3.3 },
  { x: 3.3, z: 3.3 },
] as const;
export const DRUM = { x: -5.4, z: -4 };
export const SCRAP = { x: 5.9, z: 4.6 };
/** Dove ci si ritrova arrivando: dietro l'auto, dal lato di chi guida. */
export const ENTRANCE = { x: -2.1, z: 3.5 };

const alongBench = (count: number) =>
  BENCHES.flatMap(({ x, z, length }) =>
    Array.from({ length: count }, (_, i) => ({
      x,
      z: z + ((i + 0.5) / count - 0.5) * length,
    })),
  );

/** Posti sui banchi, per i pezzi piccoli, e per terra, per quelli grossi. */
export const BENCH_SPOTS = alongBench(4);
export const GROUND_SPOTS = [
  { x: -3.6, z: 5.3 },
  { x: -1.8, z: 5.6 },
  { x: 0, z: 5.5 },
  { x: 1.8, z: 5.6 },
  { x: 3.6, z: 5.3 },
  { x: -2.7, z: -4.4 },
  { x: 2.8, z: -4.5 },
  { x: 4.6, z: -3.2 },
];

/** Posti tenuti per gli accessori. */
export const EXTRA_SPOTS = [
  { x: -5, z: 3.6 },
  { x: 4.4, z: 3.5 },
] as const;

export const YARD_OBSTACLES: readonly Circle[] = [
  ...alongBench(6).map((p) => ({ ...p, r: 0.34 })),
  ...POSTS.map((p) => ({ ...p, r: 0.1 })),
  { ...DRUM, r: 0.5 },
  { ...SCRAP, r: 0.9 },
];
