import { forwardSpeed, uprightness, worstPart, type CarInput, type CarState } from './car.ts';
import { PARKING } from './bazaar.ts';
import { obstaclesNear, roadCenter, roadOffset, roadSlope, sectionAt, type Leg } from './leg.ts';

const SPEED = {
  asfalto: 23,
  ondulato: 17,
  buche: 12,
  sabbia: 18,
  dossi: 13,
  pietraia: 11,
  relitti: 11,
} as const;

/** Come guida chi prova le tratte. */
export interface Style {
  /** Moltiplica la velocità giusta per ogni fondo. */
  pace: number;
  /** A quanti metri si accorge di un ostacolo. */
  sight: number;
  /** Quota di ostacoli che non vede proprio. */
  blind: number;
  /** Quanto ondeggia con lo sterzo, da 0 a 1. */
  sway: number;
  /** Corsia da tenere, in metri dal centro della strada, e velocità voluta al posto di quella giusta. */
  lane?: number;
  speed?: number;
  /** Non si ferma a riparare niente. */
  stubborn?: boolean;
}

export const CAREFUL: Style = { pace: 1, sight: 34, blind: 0, sway: 0 };
/** Una persona alle prime armi: corre troppo, sterza tardi e ogni tanto guarda il panorama. */
export const CLUMSY: Style = { pace: 1.45, sight: 22, blind: 0.3, sway: 0.18 };

/** Pilota per le prove automatiche: segue la strada, evita gli ostacoli, si rattoppa. */
export function autopilot(car: CarState, leg: Leg, style: Style = CAREFUL): CarInput {
  const [x, , z] = car.position as [number, number, number];
  const speed = forwardSpeed(car);
  const idle: CarInput = {
    steer: 0,
    drive: 0,
    handbrake: false,
    repair: false,
    ignition: false,
  };
  // Un tentativo di avviamento andato male: si rilascia il pedale e si riprova.
  if (!car.engineOn && car.coasting) return idle;
  const worst = worstPart(car);
  const broken = worst >= 0 && car.parts[worst]!.health < 0.25;
  if (!style.stubborn && (uprightness(car) < 0.5 || broken || car.fuel <= 0)) {
    if (Math.abs(speed) < 0.6) return { ...idle, repair: true };
    return { ...idle, drive: speed > 1 ? -1 : 0 };
  }
  if (Math.hypot(x - PARKING.x, z - PARKING.z) < PARKING.r - 2) {
    return { ...idle, drive: speed > 1 ? -1 : 0, handbrake: true };
  }

  const ahead = 6 + Math.max(0, speed) * 0.75;
  let offset = style.lane ?? 0;
  let nearest = Infinity;
  for (let d = 0; d <= 48; d += 16)
    obstaclesNear(leg, z - d, (o) => {
      const distance = z - o.z;
      const lateral = roadOffset(leg, o.x, o.z);
      if (o.kind === 'solid' || distance < -2.5 || distance > style.sight || distance > nearest)
        return;
      if (Math.abs(lateral) > 5) return;
      if (Math.abs(Math.sin(o.x * 12.9 + o.z * 78.2)) < style.blind) return;
      nearest = distance;
      offset = lateral > 0 ? lateral - o.r - 1.9 : lateral + o.r + 1.9;
    });

  // Muso contro un ostacolo: indietro finché c'è spazio per girargli attorno.
  const [lateral, room] = blocker(car, leg);
  if (room < (car.gear < 0 ? 7.5 : 3.6) && speed < 1)
    return { ...idle, drive: -1, steer: lateral > 0 ? 0.6 : -0.6 };

  const tz = Math.max(z - ahead, PARKING.z);
  const slope = roadSlope(leg, tz);
  const tx = z < 40 ? PARKING.x : roadCenter(leg, tz) + offset * Math.sqrt(1 + slope * slope);
  const [qx, qy, qz, qw] = car.rotation as [number, number, number, number];
  const fx = 1 - 2 * (qy * qy + qz * qz);
  const fz = 2 * (qx * qz - qy * qw);
  // Angolo con segno tra il muso e il punto da raggiungere: positivo a destra.
  const angle = Math.atan2(fx * (tz - z) - fz * (tx - x), fx * (tx - x) + fz * (tz - z));

  const bend = Math.abs(roadSlope(leg, z - 22) - roadSlope(leg, z)) / 22;
  let target = Math.min(SPEED[sectionAt(leg, z)], SPEED[sectionAt(leg, z - 25)]);
  target *= style.pace;
  target = Math.min(target, style.pace * Math.sqrt(4.2 / Math.max(0.004, bend)), 4 + z * 0.16);
  if (style.speed !== undefined) target = Math.min(target, style.speed);
  if (Math.abs(angle) > 0.5) target = Math.min(target, 7);
  return {
    steer: Math.max(-1, Math.min(1, angle * 3.2 + style.sway * Math.sin(z * 0.13))),
    drive: Math.max(-1, Math.min(1, (target - speed) * 0.5)),
    handbrake: false,
    repair: false,
    ignition: false,
  };
}

/** Ostacolo più vicino davanti al muso: scarto laterale e distanza dal centro dell'auto. */
function blocker(car: CarState, leg: Leg): [number, number] {
  const [x, , z] = car.position as [number, number, number];
  const [qx, qy, qz, qw] = car.rotation as [number, number, number, number];
  const fx = 1 - 2 * (qy * qy + qz * qz);
  const fz = 2 * (qx * qz - qy * qw);
  let found: [number, number] = [0, Infinity];
  obstaclesNear(leg, z, (o) => {
    const along = (o.x - x) * fx + (o.z - z) * fz;
    const across = (o.z - z) * fx - (o.x - x) * fz;
    const room = along - o.r;
    if (along > 0 && Math.abs(across) < o.r + 0.95 && room < found[1]) found = [across, room];
  });
  return found;
}
