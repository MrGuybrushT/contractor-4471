import { toModel, toWorld, type CarState } from './car.ts';
import { massOf, placePoint, placeRadius } from './gear.ts';
import { obstaclesNear, type Leg } from './leg.ts';
import { MODELS, type ModelId, type Point } from './models.ts';

/**
 * L'arpione col verricello: un cavo tra due auto, agganciato a un accessorio. Il verricello tira da
 * solo finché il pezzo si stacca, e chi si allontana fa prima. Il resto lo fanno le masse.
 */
export interface Cable {
  /** Posto dell'accessorio agganciato, sull'auto che lo subisce. */
  place: number;
  /** Lunghezza a riposo: oltre, il cavo tira. */
  rest: number;
  /** Quanto tira rispetto a quanto regge: a 1 comincia a cedere. */
  tension: number;
  /** Secondi passati oltre il limite. */
  strain: number;
  /** Colpi che il cavo ha già preso. */
  nicks: number;
}

export type CableFate = 'holds' | 'torn' | 'snapped' | 'released';

/** Da dove parte il cavo: in alto, dietro la testa di chi guida. */
export const WINCH: Record<ModelId, Point> = {
  vedova: [-0.75, 1.42, 0],
  cavalletta: [-0.75, 1.36, 0],
  mulo: [-1.1, 1.42, 0],
};

export const HARPOON = {
  range: 28,
  /** Secondi tra un lancio e l'altro, e prima di riprovare dopo un lancio a vuoto. */
  reload: 4.5,
  retry: 0.6,
  /** Quanto si perdona chi mira guidando: raggio in più per ogni metro di distanza. */
  aid: 0.055,
} as const;

/** Newton che il cavo regge a lungo. */
const STRENGTH = 7200;
const STIFFNESS = 9000;
const DAMPING = 1500;
const SHORTEST = 2.4;
const LONGEST = 40;
/** Sotto questa tensione conta solo il verricello. */
const IDLE = 0.15;
const SNAP_SECONDS = 0.4;

/** Presa persa al secondo: comunque, e in più a cavo teso. Quello buono non si spezza mai. */
interface WinchKind {
  /** Metri al secondo che il verricello recupera da solo. */
  speed: number;
  steady: number;
  tear: number;
  snaps: boolean;
}
export const WINCHES = {
  mine: { speed: 0.7, steady: 0.05, tear: 0.5, snaps: false },
  theirs: { speed: 3.2, steady: 0, tear: 0.3, snaps: true },
} as const satisfies Record<string, WinchKind>;

export const createCable = (owner: CarState, target: CarState, place: number): Cable => ({
  place,
  rest: distance(...endsOf(owner, target, place)),
  tension: 0,
  strain: 0,
  nicks: 0,
});

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** I due capi del cavo, nel mondo. */
export function endsOf(owner: CarState, target: CarState, place: number): [Point, Point] {
  return [toWorld(owner, WINCH[owner.model]), toWorld(target, placePoint(target, place))];
}

/** Velocità orizzontale di un punto dell'auto. */
function velocityAt(car: CarState, [x, , z]: Point): [number, number] {
  const [rx, rz] = [x - car.position[0]!, z - car.position[2]!];
  return [car.velocity[0]! + car.spin[1]! * rz, car.velocity[2]! - car.spin[1]! * rx];
}

function push(car: CarState, [x, , z]: Point, jx: number, jz: number): void {
  const mass = massOf(car);
  const { mass: bare, inertia } = MODELS[car.model];
  const [rx, rz] = [x - car.position[0]!, z - car.position[2]!];
  car.velocity[0]! += jx / mass;
  car.velocity[2]! += jz / mass;
  // Il braccio pieno farebbe girare le auto come trottole: chi guida un po' compensa.
  car.spin[1]! += (0.35 * (rz * jx - rx * jz)) / ((inertia[1] * mass) / bare);
}

/** Un passo del cavo. `pulling`: il verricello tira, altrimenti lascia correre. */
export function stepCable(
  owner: CarState,
  target: CarState,
  cable: Cable,
  { speed, steady, tear, snaps }: WinchKind,
  dt: number,
  pulling = true,
): CableFate {
  const gear = target.extras[cable.place];
  if (!gear) return 'released';
  const [a, b] = endsOf(owner, target, cable.place);
  const length = distance(a, b);
  if (length > LONGEST) return 'released';
  cable.rest = pulling
    ? Math.max(SHORTEST, Math.min(cable.rest, length) - speed * dt)
    : Math.max(cable.rest, length);
  const flat = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const stretch = length - cable.rest;
  let force = 0;
  if (stretch > 0 && flat > 0.5) {
    const [nx, nz] = [(b[0] - a[0]) / flat, (b[2] - a[2]) / flat];
    const [va, vb] = [velocityAt(owner, a), velocityAt(target, b)];
    const parting = (vb[0] - va[0]) * nx + (vb[1] - va[1]) * nz;
    force = Math.max(
      0,
      Math.min((snaps ? 1.8 : 1) * STRENGTH, STIFFNESS * stretch + DAMPING * parting),
    );
    push(owner, a, force * nx * dt, force * nz * dt);
    push(target, b, -force * nx * dt, -force * nz * dt);
  }
  // Il cavo si guarda, quindi la tensione non deve tremare.
  cable.tension += (force / STRENGTH - cable.tension) * Math.min(1, 10 * dt);
  gear.grip -= (steady + tear * Math.max(0, cable.tension - IDLE)) * dt;
  if (gear.grip <= 0) return 'torn';
  cable.strain = Math.max(0, cable.strain + (cable.tension > 1 ? dt : -dt));
  return snaps && cable.strain > SNAP_SECONDS ? 'snapped' : 'holds';
}

/** L'accessorio sotto il mirino, -1 se non ce n'è uno a tiro. */
export function gearInSight(car: CarState, from: Point, direction: Point): number {
  const a = toModel(car, from);
  const b = toModel(car, from.map((v, i) => v + direction[i]!) as unknown as Point);
  const d = b.map((v, i) => v - a[i]!) as unknown as Point;
  let [best, score] = [-1, 1];
  car.extras.forEach((gear, place) => {
    if (!gear) return;
    const [px, py, pz] = placePoint(car, place).map((v, i) => v - a[i]!) as [
      number,
      number,
      number,
    ];
    const along = px * d[0] + py * d[1] + pz * d[2];
    if (along < 1 || along > HARPOON.range) return;
    const off = Math.hypot(px - along * d[0], py - along * d[1], pz - along * d[2]);
    const value = off / (placeRadius(place) + HARPOON.aid * along);
    if (value < score) [best, score] = [place, value];
  });
  return best;
}

/** Qualcosa di alto, come un palo, taglia la strada al cavo. */
export function snagged(leg: Leg, [a, b]: [Point, Point]): boolean {
  const steps = Math.max(1, Math.ceil(Math.abs(b[2] - a[2]) / 24));
  let hit = false;
  for (let i = 0; i <= steps; i++)
    obstaclesNear(leg, a[2] + ((b[2] - a[2]) * i) / steps, (o) => {
      if (o.h < 1.6) return;
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
      const t = ((o.x - a[0]) * dx + (o.z - a[2]) * dz) / Math.max(0.01, dx * dx + dz * dz);
      if (t < 0.05 || t > 0.95) return;
      if (Math.hypot(a[0] + t * dx - o.x, a[2] + t * dz - o.z) < o.r + 0.12) hit = true;
    });
  return hit;
}
