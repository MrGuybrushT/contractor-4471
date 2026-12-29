/** Disposizione del bazar, che sta nell'origine: la usano sia la simulazione sia la grafica. */
export const STALLS = [
  { x: -4.35, z: -3.1, yaw: 0.42 },
  { x: 0.75, z: -6.2, yaw: 0.02 },
  { x: 5.1, z: -3.6, yaw: -0.42 },
] as const;

export const TYRE_STACK = { x: -4.3, z: 0.55 };
/** Dove si ferma l'auto da vendere. */
export const PARKING = { x: 0.4, z: 9, r: 6 };

/** Garage accanto al bazar, rispetto al centro: ha la stessa pianta dell'officina. */
export const GARAGE = { x: 17, z: 3 };

/** Posti dei clienti, girati verso l'auto. */
export const CLIENT_SPOTS = [
  { x: 2.62, z: 2.6, yaw: -2.0 },
  { x: 5.4, z: 4.9, yaw: -2.75 },
  { x: -4.7, z: 4.6, yaw: -0.45 },
] as const;
/** Chi vende catorci, e lo sportello dell'Ufficio Recupero Crediti. */
export const DEALER = { x: -1.45, z: 2.35 };
export const OFFICE = { x: -7.1, z: 2.2, yaw: -0.35 };

export interface Circle {
  x: number;
  z: number;
  r: number;
}

/** Cerchi allineati lungo l'asse X locale di un oggetto ruotato di `yaw`. */
function row(at: { x: number; z: number; yaw: number }, offsets: number[], r: number, dz = 0) {
  const cos = Math.cos(at.yaw);
  const sin = Math.sin(at.yaw);
  return offsets.map((o) => ({ x: at.x + o * cos + dz * sin, z: at.z - o * sin + dz * cos, r }));
}

export const BAZAAR_OBSTACLES: readonly Circle[] = [
  ...STALLS.flatMap((s) => row(s, [-1.1, -0.35, 0.35, 1.1], 0.5, 0.3)),
  { ...TYRE_STACK, r: 0.4 },
  { x: -2.95, z: 1.45, r: 0.5 },
  { x: 3.0, z: -1.9, r: 0.2 },
  { ...DEALER, r: 0.3 },
  { x: OFFICE.x, z: OFFICE.z, r: 0.5 },
  { x: OFFICE.x + 0.1, z: OFFICE.z + 1.75, r: 0.4 },
  { x: -0.55, z: 1.25, r: 0.25 },
  ...CLIENT_SPOTS.map(({ x, z }) => ({ x, z, r: 0.33 })),
];
