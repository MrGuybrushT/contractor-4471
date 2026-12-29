/** I 10 gruppi dell'auto. L'indice è anche la posizione in `CarState.parts`. */
export const PARTS = [
  'motore',
  'radiatore',
  'serbatoio',
  'batteria',
  'cambio',
  'sterzo',
  'freni',
  'sospensioni',
  'ruote',
  'carrozzeria',
] as const;

export type PartName = (typeof PARTS)[number];

export const PART = Object.fromEntries(PARTS.map((name, i) => [name, i])) as Record<
  PartName,
  number
>;

/** Originale, adattato o improvvisato: cambia la resa e la velocità con cui si consuma. */
export type Fit = 0 | 1 | 2;
export const FIT_WEAR = [0.8, 1.05, 1.4] as const;
export const FIT_LIMIT = [1, 0.92, 0.8] as const;
/** Rivetti per montarlo: ciò che non nasce per quell'auto va convinto. */
export const FIT_RIVETS = [0, 2, 4] as const;

export interface Part {
  /** 1 = nuovo, 0 = rotto. */
  health: number;
  fit: Fit;
  /** Difetto nascosto: agisce sempre, si conosce solo guardando bene o guidando. */
  flaw: boolean;
  /** Il giocatore sa in che stato è. */
  known: boolean;
  /** Riparato con i rivetti: regge meno e si consuma prima. */
  patched: boolean;
  /** Al suo posto non c'è niente. */
  missing: boolean;
}

export const createPart = (health: number, fit: Fit, flaw = false): Part => ({
  health,
  fit,
  flaw,
  known: false,
  patched: false,
  missing: false,
});

export const emptySlot = (): Part => ({ ...createPart(0, 0), known: true, missing: true });

/** Montato e improvvisato: si comporta secondo la sua vita precedente. */
export const isImprovised = (part: Part) => part.fit === 2 && !part.missing && part.health > 0;

/** Soglie sotto cui un guasto si fa sentire: sintomo, grave, rotto. */
export const FAULT_LEVELS = [0.5, 0.25, 0.001] as const;

export function faultLevel(health: number): 0 | 1 | 2 | 3 {
  if (health <= FAULT_LEVELS[2]) return 3;
  if (health < FAULT_LEVELS[1]) return 2;
  if (health < FAULT_LEVELS[0]) return 1;
  return 0;
}

/** Resa di un gruppo: un pezzo improvvisato non arriva mai al 100%. */
export const output = (part: Part) =>
  part.health * Math.min(FIT_LIMIT[part.fit], part.patched ? 0.8 : 1);
