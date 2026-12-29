import {
  groundAt,
  groundHeight,
  groundNormal,
  keepInside,
  obstaclesNear,
  roadCenter,
  roadSlope,
  yardZ,
  type Leg,
  type Obstacle,
} from './leg.ts';
import { PLACE, emptyGear, loosen, massOf, working, type Gear } from './gear.ts';
import { MODELS, type ModelId } from './models.ts';
import { createRandom } from './noise.ts';
import {
  FAULT_LEVELS,
  FIT_WEAR,
  PART,
  PARTS,
  createPart,
  faultLevel,
  isImprovised,
  output,
  type Fit,
  type Part,
} from './parts.ts';

/**
 * Fisica dell'auto: un corpo rigido su quattro molle, sopra un terreno descritto da una funzione.
 * Lo stato è un oggetto semplice e il passo non usa né orologio né casualità esterna: il client può
 * ripetere gli stessi passi per anticipare il server.
 */
export const DT = 1 / 60;
const SUBSTEPS = 4;
const H = DT / SUBSTEPS;
const GRAVITY = 9.81;

/** Massa per cui sono tarate molle, freni e soglie d'urto: le altre auto vanno in proporzione. */
const REFERENCE_MASS = 1100;
/** Altezza del baricentro rispetto alla base del modello. */
export const CENTER_HEIGHT = 0.5;
export const WHEEL_RADIUS = 0.335;
const FREE_LENGTH = 0.4;
const REST_COMPRESSION = 0.15;
const ATTACH_Y = WHEEL_RADIUS - CENTER_HEIGHT + FREE_LENGTH - REST_COMPRESSION;
const SPRING = (REFERENCE_MASS * GRAVITY) / 4 / REST_COMPRESSION;
const DAMPER = 2300;
const BUMP_STOP = 0.3;

const MAX_STEER = 0.58;
const BRAKE_FORCE = 2900;

const REPAIR_SECONDS = 2.5;
export const REPAIR_RIVETS = 5;
/** Senza rivetti si va di fil di ferro: gratis, lento e brutto. Ma non si resta mai a piedi. */
const WIRE_SECONDS = 7;
const WIRE_HEALTH = 0.4;
const WIRE_FUEL = 0.15;
/** Avanzamento fermo che segnala rivetti finiti. */
const NO_RIVETS = 0.001;
export const START_RIVETS = 40;

/** Quanto si consuma la batteria a ogni giro di motorino d'avviamento. */
const CRANK_WEAR = 0.01;
/** Oltre questa velocità, in m/s, il motore riparte trascinato dalle ruote. */
const BUMP_START_SPEED = 3.5;
/** Quanto danno fanno gli strapazzi: il primo viaggio perdona, dal quinto in poi si fa sul serio. */
const STRAIN = { first: 0.28, step: 0.035, most: 0.42 } as const;
export const strainOf = (trip: number): number =>
  Math.min(STRAIN.most, STRAIN.first + STRAIN.step * (trip - 1));
/** Temperatura a cui il motore avvisa, molto prima di rovinarsi. */
export const HOT = 0.85;

/** Punti della carrozzeria che possono toccare terra: sotto, fianchi, tetto. */
const HULLS = Object.fromEntries(
  Object.entries(MODELS).map(([id, { hull }]) => [
    id,
    [
      [hull.front, -0.12, -0.7],
      [hull.front, -0.12, 0.7],
      [hull.rear, -0.1, -0.7],
      [hull.rear, -0.1, 0.7],
      [0, -0.24, 0],
      [0.55, hull.roof, -0.55],
      [0.55, hull.roof, 0.55],
      [-1, hull.roof, -0.55],
      [-1, hull.roof, 0.55],
    ],
  ]),
) as unknown as Record<ModelId, readonly (readonly [number, number, number])[]>;

/** Raggio dei cerchi d'ingombro. */
const HULL_RADIUS = 0.82;

export interface CarInput {
  /** Destra (+) e sinistra (-). */
  steer: number;
  /** Acceleratore (+), freno e retromarcia (-). */
  drive: number;
  handbrake: boolean;
  repair: boolean;
  /** Chiave premuta: spegne o avvia. */
  ignition: boolean;
}

export interface WheelState {
  compression: number;
  /** Rotazione accumulata e velocità, per il disegno. */
  angle: number;
  speed: number;
  contact: boolean;
  /** Quanto striscia: 0 aderisce, 1 o più slitta. */
  slip: number;
}

export type CarEvent =
  | { type: 'fault'; part: number; level: 1 | 2 | 3 }
  | { type: 'hit'; force: number }
  | { type: 'landing'; force: number }
  | { type: 'puncture'; wheel: number }
  | { type: 'wheelLost'; wheel: number }
  | { type: 'backfire' }
  | { type: 'stall' }
  | { type: 'gearSlip' }
  | { type: 'repaired'; part: number }
  | { type: 'refuel' }
  /** Ripieghi senza rivetti: un pezzo legato col fil di ferro, il fondo delle taniche. */
  | { type: 'wired'; part: number }
  | { type: 'dregs' }
  | { type: 'siphoned' }
  /** Il motore scotta: c'è ancora tempo per fermarsi. */
  | { type: 'hot' }
  | { type: 'righted' }
  /** Un pezzo improvvisato si ricorda che cos'era. */
  | { type: 'quirk'; part: number }
  | { type: 'mounted'; part: number }
  | { type: 'unmounted'; part: number }
  | { type: 'inspected'; part: number }
  | { type: 'noRivets' }
  | { type: 'empty' }
  | { type: 'cranking' }
  | { type: 'started'; bump: boolean }
  | { type: 'bootFull' }
  | { type: 'noStart' }
  | { type: 'engineOff' }
  | { type: 'benchRepaired'; part: number }
  | { type: 'scrapped'; part: number; rivets: number }
  | { type: 'stored'; part: number }
  /** Un accessorio si è rivelato di cartone, o di buona volontà. */
  | { type: 'exposed'; part: number };

export interface CarState {
  model: ModelId;
  position: number[];
  rotation: number[];
  velocity: number[];
  spin: number[];
  steer: number;
  gear: number;
  rpm: number;
  throttle: number;
  wheels: WheelState[];
  parts: Part[];
  /** Accessori montati, uno per posto di `PLACES`. */
  extras: (Gear | null)[];
  heat: number;
  /** Ha già avvisato che scotta. */
  hot: boolean;
  /** Quanto si rovina a parità di botte. */
  strain: number;
  fuel: number;
  rivets: number;
  repair: number;
  /** Motore acceso per volontà di chi guida, anche se in quel momento singhiozza. */
  engineOn: boolean;
  /** Secondi di avviamento rimasti. */
  cranking: number;
  /** Chiave già premuta e pedale ancora giù dopo lo spegnimento: non devono riaccendere. */
  key: boolean;
  coasting: boolean;
  /** Pezzi nel bagagliaio. */
  load: number;
  /** Secondi rimasti di motore spento e di marcia saltata. */
  stalled: number;
  neutral: number;
  misfire: number;
  /** Secondi rimasti di centrifuga, di àncora che ara e di volante che gira a vuoto. */
  surge: number;
  anchor: number;
  loose: number;
  /** Indice della ruota forata o persa, -1 se nessuna. */
  flat: number;
  lost: number;
  /** Da che parte tira lo sterzo consumato. */
  pull: number;
  random: number;
  events: { id: number; event: CarEvent }[];
  nextEvent: number;
}

export function createCar(leg: Leg, seed: number, trip = 1, model: ModelId = 'vedova'): CarState {
  const random = createRandom(7 + (Math.abs(seed) % 2147483000));
  for (let i = 0; i < 5; i++) random();
  const parts: Part[] = PARTS.map(() => {
    const roll = random();
    const fit: Fit = roll < 0.35 ? 0 : roll < 0.7 ? 1 : 2;
    return createPart(random(0.6, 0.98), fit, random() < 0.25);
  });
  // Ogni catorcio ha due pezzi agli sgoccioli. Non si dichiarano: si scoprono.
  for (let i = 0; i < 2; i++)
    parts[Math.floor(random(0, PARTS.length))]!.health = random(0.3, 0.52);

  const z = yardZ(leg);
  const x = roadCenter(leg, z);
  // La strada va verso -Z: il muso (+X) si gira di 90 gradi, più la pendenza della curva.
  const yaw = Math.PI / 2 + Math.atan(roadSlope(leg, z));
  return {
    model,
    position: [x, groundHeight(leg, x, z) + CENTER_HEIGHT + 0.05, z],
    rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)],
    velocity: [0, 0, 0],
    spin: [0, 0, 0],
    steer: 0,
    gear: 1,
    rpm: 0.15,
    throttle: 0,
    wheels: MODELS[model].wheels.map(() => ({
      compression: REST_COMPRESSION,
      angle: 0,
      speed: 0,
      contact: true,
      slip: 0,
    })),
    parts,
    extras: emptyGear(),
    heat: 0.2,
    hot: false,
    strain: strainOf(trip),
    fuel: random(0.7, 1),
    rivets: START_RIVETS,
    repair: 0,
    engineOn: false,
    cranking: 0,
    key: false,
    coasting: false,
    load: 0,
    stalled: 0,
    neutral: 0,
    misfire: 0,
    surge: 0,
    anchor: 0,
    loose: 0,
    flat: -1,
    lost: -1,
    pull: random() < 0.5 ? -1 : 1,
    random: 1 + Math.floor(random(0, 2147483000)),
    events: [],
    nextEvent: 1,
  };
}

function roll(car: CarState): number {
  car.random = (car.random * 16807) % 2147483647;
  return car.random / 2147483647;
}

export function emit(car: CarState, event: CarEvent): void {
  car.events.push({ id: car.nextEvent++, event });
  if (car.events.length > 10) car.events.shift();
}

export function wear(car: CarState, index: number, amount: number): void {
  const part = car.parts[index]!;
  if (part.health <= 0 || amount <= 0) return;
  const before = faultLevel(part.health);
  const flawed = part.flaw && (index === PART.ruote || index === PART.carrozzeria) ? 2 : 1;
  const rate = part.patched ? Math.max(FIT_WEAR[part.fit], FIT_WEAR[2]) : FIT_WEAR[part.fit];
  part.health = Math.max(0, part.health - amount * car.strain * rate * flawed);
  const after = faultLevel(part.health);
  if (after === before || after === 0) return;
  part.known = true;
  emit(car, { type: 'fault', part: index, level: after });
  if (index === PART.ruote) {
    if (after >= 2 && car.flat < 0) {
      car.flat = Math.floor(roll(car) * 4);
      emit(car, { type: 'puncture', wheel: car.flat });
    }
    if (after === 3 && car.lost < 0) {
      car.lost = car.flat;
      emit(car, { type: 'wheelLost', wheel: car.lost });
    }
  }
}

/** Matrice di rotazione 3x3 per righe: le colonne sono avanti, alto, destra. */
const M = new Float64Array(9);
function updateMatrix(q: number[]): void {
  const [x, y, z, w] = q as [number, number, number, number];
  M[0] = 1 - 2 * (y * y + z * z);
  M[1] = 2 * (x * y - z * w);
  M[2] = 2 * (x * z + y * w);
  M[3] = 2 * (x * y + z * w);
  M[4] = 1 - 2 * (x * x + z * z);
  M[5] = 2 * (y * z - x * w);
  M[6] = 2 * (x * z - y * w);
  M[7] = 2 * (y * z + x * w);
  M[8] = 1 - 2 * (x * x + y * y);
}

const force = new Float64Array(3);
const torque = new Float64Array(3);
const normal = [0, 1, 0];

/** `rx, ry, rz`: punto di applicazione rispetto al baricentro. */
function applyForce(fx: number, fy: number, fz: number, rx: number, ry: number, rz: number): void {
  force[0]! += fx;
  force[1]! += fy;
  force[2]! += fz;
  torque[0]! += ry * fz - rz * fy;
  torque[1]! += rz * fx - rx * fz;
  torque[2]! += rx * fy - ry * fx;
}

export const forwardSpeed = (car: CarState): number => {
  updateMatrix(car.rotation);
  return car.velocity[0]! * M[0]! + car.velocity[1]! * M[3]! + car.velocity[2]! * M[6]!;
};

/** Altezza dell'asse verticale dell'auto: 1 dritta, -1 capovolta. */
export const uprightness = (car: CarState): number => {
  updateMatrix(car.rotation);
  return M[4]!;
};

/** Dal modello dell'auto, con l'origine alla base, al mondo. */
export function toWorld(
  car: CarState,
  [x, y, z]: readonly [number, number, number],
): [number, number, number] {
  updateMatrix(car.rotation);
  const h = y - CENTER_HEIGHT;
  return [0, 3, 6].map(
    (row, i) => car.position[i]! + M[row]! * x + M[row + 1]! * h + M[row + 2]! * z,
  ) as [number, number, number];
}

/** Il contrario di `toWorld`. */
export function toModel(
  car: CarState,
  point: readonly [number, number, number],
): [number, number, number] {
  updateMatrix(car.rotation);
  const [x, y, z] = point.map((v, i) => v - car.position[i]!) as [number, number, number];
  return [0, 1, 2].map(
    (column) =>
      M[column]! * x + M[column + 3]! * y + M[column + 6]! * z + (column === 1 ? CENTER_HEIGHT : 0),
  ) as [number, number, number];
}

export const engineRunning = (car: CarState): boolean =>
  car.engineOn && car.stalled <= 0 && canRun(car);

/** C'è tutto ciò che serve perché il motore giri. */
const canRun = (car: CarState): boolean =>
  car.fuel > 0 &&
  car.parts[PART.motore]!.health > 0 &&
  !car.parts[PART.batteria]!.missing &&
  !car.parts[PART.serbatoio]!.missing;

/** Pezzi senza i quali non ci si muove o non si sterza. */
export const ESSENTIAL = [
  PART.ruote,
  PART.motore,
  PART.batteria,
  PART.serbatoio,
  PART.cambio,
  PART.sterzo,
];

/** Il primo pezzo indispensabile che manca, -1 se l'auto può partire. */
export const firstMissing = (car: CarState): number =>
  ESSENTIAL.find((part) => car.parts[part]!.missing) ?? -1;

/** Un pezzo improvvisato fa di testa sua: si annota e il giocatore impara di che si tratta. */
function quirk(car: CarState, part: number): void {
  car.parts[part]!.known = true;
  emit(car, { type: 'quirk', part });
}

export function stepCar(car: CarState, input: CarInput, leg: Leg): void {
  const speed = forwardSpeed(car);
  stepIgnition(car, input, speed);
  const power = stepMechanics(car, input, speed);
  stepSteering(car, input, speed);
  stepRepair(car, input, leg);
  for (let i = 0; i < SUBSTEPS; i++) substep(car, input, leg, power);
  collide(car, leg);
  if (keepInside(leg, car.position)) {
    car.velocity[0] = 0;
    car.velocity[2] = 0;
  }
}

/**
 * Probabilità che un tentativo di avviamento riesca. Non è mai zero: insistendo si riparte sempre,
 * ma nel frattempo la batteria si consuma e la notte arriva.
 */
export function startChance(car: CarState): number {
  const battery = car.parts[PART.batteria]!;
  const engine = output(car.parts[PART.motore]!);
  const spark = Math.min(1, 0.3 + 1.1 * battery.health) * (battery.flaw ? 0.7 : 1);
  const heat = car.heat > 1 ? 0.35 : car.heat > 0.85 ? 0.7 : 1;
  return Math.max(0.12, spark * Math.min(1, 0.5 + 0.9 * engine) * heat);
}

/** Chiave, motorino d'avviamento e partenza a spinta. */
function stepIgnition(car: CarState, input: CarInput, speed: number): void {
  const pressed = input.ignition && !car.key;
  car.key = input.ignition;
  if (input.drive === 0) car.coasting = false;
  if (!canRun(car)) {
    car.engineOn = false;
    car.cranking = 0;
    return;
  }
  if (car.engineOn) {
    if (!pressed) return;
    car.engineOn = false;
    car.coasting = true;
    emit(car, { type: 'engineOff' });
    return;
  }
  // Freno e retromarcia sono lo stesso pedale: in corsa si sta frenando.
  const pedal = !car.coasting && (input.drive > 0 || (input.drive < 0 && speed < 1));
  if (pedal && speed > BUMP_START_SPEED && !car.parts[PART.cambio]!.missing) {
    car.engineOn = true;
    car.cranking = 0;
    emit(car, { type: 'started', bump: true });
    return;
  }
  if (car.cranking > 0) {
    car.cranking -= DT;
    if (car.cranking > 0) return;
    car.cranking = 0;
    if (roll(car) < startChance(car)) {
      car.engineOn = true;
      emit(car, { type: 'started', bump: false });
    } else {
      // Per riprovare bisogna rilasciare e ripremere.
      car.coasting = true;
      emit(car, { type: 'noStart' });
    }
  } else if (pressed || pedal) {
    car.cranking = 0.45 + 0.9 * (1 - car.parts[PART.batteria]!.health);
    wear(car, PART.batteria, CRANK_WEAR);
    emit(car, { type: 'cranking' });
  }
}

/** Motore, cambio, calore, carburante e batteria. Restituisce la forza alle ruote motrici. */
function stepMechanics(car: CarState, input: CarInput, speed: number): number {
  const { parts } = car;
  const { gears, power, maxForce, thirst, burden } = MODELS[car.model];
  const engine = output(parts[PART.motore]!);
  const gearbox = parts[PART.cambio]!.health;
  const radiator = output(parts[PART.radiatore]!);
  const battery = parts[PART.batteria]!.health;
  const tank = parts[PART.serbatoio]!.health;
  const fast = Math.abs(speed);

  car.stalled = Math.max(0, car.stalled - DT);
  car.neutral = Math.max(0, car.neutral - DT);
  car.misfire = Math.max(0, car.misfire - DT);
  car.surge = Math.max(0, car.surge - DT);
  car.anchor = Math.max(0, car.anchor - DT);
  car.loose = Math.max(0, car.loose - DT);
  const running = engineRunning(car);

  // Frenare da fermi significa retromarcia.
  const reversing = input.drive < 0 && speed < 1;
  const braking = input.drive < 0 && !reversing;
  const target = running && !braking ? Math.abs(input.drive) : 0;
  car.throttle += (target - car.throttle) * 0.18;

  const topGear = gearbox < 0.2 ? 2 : gears.length;
  if (reversing) car.gear = -1;
  else {
    if (car.gear < 1) car.gear = 1;
    if (car.gear < topGear && fast > gears[car.gear - 1]!) {
      car.gear++;
      // Un cambio consumato ogni tanto non trova la marcia.
      const doubt = Math.max(
        gearbox < 0.5 ? 0.75 - gearbox : 0,
        parts[PART.cambio]!.flaw ? 0.35 : 0,
      );
      const ladle = isImprovised(parts[PART.cambio]!) && roll(car) < 0.14;
      if (ladle) quirk(car, PART.cambio);
      if (ladle || (doubt > 0 && roll(car) < doubt)) {
        car.neutral = 0.5 + 0.9 * roll(car);
        emit(car, { type: 'gearSlip' });
      }
    }
    if (car.gear > 1 && fast < gears[car.gear - 2]! * 0.82) car.gear--;
    if (car.gear > topGear) car.gear = topGear;
  }
  const top = car.gear < 0 ? 7 : gears[car.gear - 1]!;
  const engaged = car.neutral <= 0;
  const targetRpm = !running
    ? 0
    : engaged
      ? 0.18 + 0.82 * Math.min(1.1, fast / top)
      : 0.2 + 0.85 * car.throttle;
  car.rpm += (targetRpm - car.rpm) * 0.16;

  if (running && engine < 0.42 && car.throttle > 0.3 && car.misfire <= 0) {
    if (roll(car) < (0.42 - engine) * 0.09) {
      car.misfire = 0.12 + 0.25 * roll(car);
      emit(car, { type: 'backfire' });
    }
  }
  const oxide = parts[PART.batteria]!.flaw ? 0.00035 : 0;
  if (running && roll(car) < Math.max(0, 0.25 - battery) * 0.012 + oxide) {
    car.stalled = 1.2 + 1.4 * roll(car);
    emit(car, { type: 'stall' });
  }

  // La lavatrice, sotto sforzo, ogni tanto passa alla centrifuga.
  if (running && isImprovised(parts[PART.motore]!) && car.throttle > 0.6 && car.surge <= 0) {
    if (roll(car) < 0.0009) {
      car.surge = 2.6;
      quirk(car, PART.motore);
    }
  }
  // Il termosifone fa bolle d'aria: andrebbe spurgato.
  if (running && isImprovised(parts[PART.radiatore]!) && roll(car) < 0.00018) {
    car.heat += 0.16;
    quirk(car, PART.radiatore);
  }

  // Calore: il radiatore lo smaltisce, la corsa aiuta.
  const clogged = (parts[PART.radiatore]!.flaw ? 0.6 : 1) * (working(car, 'presa') ? 1.35 : 1);
  // Spento si raffredda in fretta: fermarsi deve convenire.
  const cooling = 0.08 * (0.12 + radiator * clogged) * (0.4 + fast / 22) + (running ? 0 : 0.03);
  const burning = parts[PART.motore]!.flaw ? 1.35 : 1;
  car.heat += ((running ? (0.005 + 0.03 * car.throttle) * burning : 0) - cooling * car.heat) * DT;
  car.heat = Math.min(1.4, car.heat);
  if (car.heat > HOT && running && !car.hot) emit(car, { type: 'hot' });
  car.hot = car.heat > HOT || (car.hot && car.heat > HOT - 0.15);
  if (car.heat > 1) wear(car, PART.motore, (car.heat - 1) * 0.06 * DT);

  // A motore spento il rubinetto è chiuso.
  const leak = car.engineOn
    ? Math.max(0, 0.5 - tank) * 0.004 + (parts[PART.serbatoio]!.flaw ? 0.0006 : 0)
    : 0;
  const fuel = car.fuel;
  car.fuel = Math.max(
    0,
    fuel - ((running ? thirst * (0.0007 + 0.0018 * car.throttle) : 0) + leak) * DT,
  );
  if (fuel > 0 && car.fuel === 0) emit(car, { type: 'empty' });

  if (running) {
    wear(car, PART.motore, 0.00022 * car.throttle * DT * 2);
    wear(car, PART.cambio, 0.0003 * car.throttle * DT * 2);
    wear(car, PART.batteria, 0.00035 * DT * 2);
    wear(car, PART.radiatore, 0.0003 * (0.4 + car.heat) * DT * 2);
  }
  if (!running || !engaged || car.misfire > 0 || parts[PART.cambio]!.missing) return 0;
  const limp = (car.heat > 1 ? 0.6 : 1) * (car.surge > 0 ? 1.7 : 1) * (1 - burden * car.load);
  const available = Math.min(maxForce, (power * (0.3 + 0.7 * engine)) / Math.max(4, fast)) * limp;
  if (car.gear < 0) return speed < -7 ? 0 : -0.55 * available * car.throttle;
  // Oltre il regime massimo dell'ultima marcia disponibile il motore non spinge più.
  return fast > top * 1.12 ? 0 : available * car.throttle;
}

function stepSteering(car: CarState, input: CarInput, speed: number): void {
  const part = car.parts[PART.sterzo]!;
  const { health } = part;
  const fast = Math.abs(speed);
  if (part.missing) {
    car.steer *= 0.95;
    return;
  }
  // Il coperchio della pentola ogni tanto gira a vuoto, di solito in curva.
  if (isImprovised(part) && car.loose <= 0 && fast > 7 && input.steer !== 0)
    if (roll(car) < 0.0004) {
      car.loose = 0.45;
      quirk(car, PART.sterzo);
    }
  if (car.loose > 0) return;
  const limit = MAX_STEER / (1 + (fast / 12.5) ** 2);
  const rate = (1.1 + 2.6 * health) * DT;
  const wanted = -input.steer * limit;
  const centering = Math.abs(wanted) < Math.abs(car.steer) ? 1.6 : 1;
  car.steer += Math.min(rate * centering, Math.max(-rate * centering, wanted - car.steer));
}

function stepRepair(car: CarState, input: CarInput, leg: Leg): void {
  const still = Math.hypot(...(car.velocity as [number, number, number])) < 0.7;
  if (!input.repair || !still) {
    car.repair = 0;
    return;
  }
  const before = car.repair;
  const paying = car.rivets >= REPAIR_RIVETS;
  car.repair += DT / (paying || uprightness(car) < 0.5 ? REPAIR_SECONDS : WIRE_SECONDS);
  if (uprightness(car) < 0.5) {
    if (car.repair >= 1) setUpright(car, leg);
    return;
  }
  const worst = worstPart(car);
  const dry = car.fuel <= 0.05;
  if (worst < 0 && !dry) {
    car.repair = 0;
    return;
  }
  if (!paying && !dry && car.parts[worst]!.health >= FAULT_LEVELS[1]) {
    // Si avvisa una volta per pressione del tasto.
    if (before !== NO_RIVETS) emit(car, { type: 'noRivets' });
    car.repair = NO_RIVETS;
    return;
  }
  if (car.repair < 1) return;
  car.repair = 0;
  if (paying) car.rivets -= REPAIR_RIVETS;
  if (dry) {
    car.fuel += paying ? 0.3 : WIRE_FUEL;
    emit(car, { type: paying ? 'refuel' : 'dregs' });
    return;
  }
  const part = car.parts[worst]!;
  part.health = paying ? Math.min(0.75, part.health + 0.45) : Math.max(part.health, WIRE_HEALTH);
  // Rattoppato non significa originale.
  part.patched = true;
  part.known = true;
  if (worst === PART.ruote) car.flat = car.lost = -1;
  if (worst === PART.radiatore) car.heat = Math.min(car.heat, 0.5);
  emit(car, { type: paying ? 'repaired' : 'wired', part: worst });
}

/** Il gruppo messo peggio tra quelli che danno sintomi, -1 se non ce ne sono. */
export function worstPart(car: CarState): number {
  let worst = -1;
  let health: number = 0.5;
  car.parts.forEach((part, i) => {
    if (!part.missing && part.health < health) {
      health = part.health;
      worst = i;
    }
  });
  return worst;
}

function setUpright(car: CarState, leg: Leg): void {
  updateMatrix(car.rotation);
  const yaw = Math.atan2(-M[6]!, M[0]!);
  car.rotation = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
  const [x, , z] = car.position as [number, number, number];
  car.position[1] = groundHeight(leg, x, z) + CENTER_HEIGHT + 0.3;
  car.velocity = [0, 0, 0];
  car.spin = [0, 0, 0];
  car.repair = 0;
  emit(car, { type: 'righted' });
}

function substep(car: CarState, input: CarInput, leg: Leg, power: number): void {
  const p = car.position as [number, number, number];
  const v = car.velocity as [number, number, number];
  const w = car.spin as [number, number, number];
  const { parts } = car;
  const { mass: bare, inertia, drag: air, wheels, grip: tyres } = MODELS[car.model];
  const mass = massOf(car);
  const extra = mass / bare;
  const heft = mass / REFERENCE_MASS;
  updateMatrix(car.rotation);
  const [fx, ux, rx, fy, uy, ry, fz, uz, rz] = M as unknown as number[] as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  force.fill(0);
  torque.fill(0);
  force[1] = -mass * GRAVITY;
  const drag = air * Math.hypot(v[0], v[1], v[2]);
  force[0]! -= drag * v[0];
  force[2]! -= drag * v[2];

  const forward = v[0] * fx + v[1] * fy + v[2] * fz;
  const suspension = output(parts[PART.sospensioni]!);
  const damping =
    (parts[PART.sospensioni]!.flaw ? 0.55 : 1) * (isImprovised(parts[PART.sospensioni]!) ? 0.7 : 1);
  const brakes = output(parts[PART.freni]!) * (parts[PART.freni]!.flaw ? 0.6 : 1);
  const steering = parts[PART.sterzo]!.health * (parts[PART.sterzo]!.flaw ? 0.6 : 1);
  let braking = input.drive < 0 && forward > 1 ? -input.drive : 0;
  // L'àncora frena bene, ma quando si rilascia il pedale ci mette un po' a tornare su.
  if (isImprovised(parts[PART.freni]!)) {
    if (braking > 0.3 && forward > 6) {
      if (car.anchor <= 0) quirk(car, PART.freni);
      car.anchor = 0.8;
    }
    if (car.anchor > 0 && forward > 1) braking = Math.max(braking, 0.75);
  }
  const noWheels = parts[PART.ruote]!.missing;
  const tables = isImprovised(parts[PART.ruote]!) ? 0.88 : 1;

  for (let i = 0; i < 4; i++) {
    const wheel = car.wheels[i]!;
    const place = wheels[i]!;
    const lost = noWheels || car.lost === i;
    const flat = car.flat === i;
    const radius = lost ? 0.12 : flat ? WHEEL_RADIUS - 0.07 : WHEEL_RADIUS;
    // Attacco della sospensione, rispetto al baricentro.
    const ax = place.x * fx + ATTACH_Y * ux + place.z * rx;
    const ay = place.x * fy + ATTACH_Y * uy + place.z * ry;
    const az = place.x * fz + ATTACH_Y * uz + place.z * rz;
    // Si guarda il terreno sotto il centro della ruota, non sotto l'attacco.
    const wx = p[0] + ax - ux * 0.3;
    const wz = p[2] + az - uz * 0.3;
    const height = groundNormal(leg, wx, wz, normal);
    const [nx, ny, nz] = normal as [number, number, number];
    const along = ux * nx + uy * ny + uz * nz;
    const before = wheel.compression;
    let compression = 0;
    if (along > 0.35) {
      const above = (p[0] + ax - wx) * nx + (p[1] + ay - height) * ny + (p[2] + az - wz) * nz;
      compression = Math.min(0.55, FREE_LENGTH + radius - above / along);
    }
    wheel.contact = compression > 0;
    wheel.compression = Math.max(0, compression);
    if (!wheel.contact) {
      wheel.slip = 0;
      const spinning = i >= 2 && power !== 0 ? Math.sign(power) * 30 * car.throttle : wheel.speed;
      wheel.speed += (spinning - wheel.speed) * 0.02;
      wheel.angle += wheel.speed * H;
      continue;
    }

    // Punto di contatto e sua velocità.
    const cx = ax - ux * (FREE_LENGTH + radius - compression);
    const cy = ay - uy * (FREE_LENGTH + radius - compression);
    const cz = az - uz * (FREE_LENGTH + radius - compression);
    const vx = v[0] + w[1] * cz - w[2] * cy;
    const vy = v[1] + w[2] * cx - w[0] * cz;
    const vz = v[2] + w[0] * cy - w[1] * cx;
    const closing = -(vx * nx + vy * ny + vz * nz);

    let load = SPRING * (0.72 + 0.28 * suspension) * compression;
    load += DAMPER * (0.25 + 0.75 * suspension * damping) * closing;
    if (compression > BUMP_STOP) load += 130000 * (compression - BUMP_STOP);
    load = Math.min(45000, Math.max(0, load));
    // Le soglie d'usura valgono per il peso di riferimento.
    stress(car, i, load, Math.abs(compression - before) / H);
    load *= heft;
    applyForce(nx * load, ny * load, nz * load, cx, cy, cz);

    // Direzioni della ruota sul piano del terreno.
    let angle = 0;
    if (i < 2) {
      const play = (1 - steering) ** 2;
      const wobble = Math.sin((p[0] + p[2]) * 1.7) * 0.05;
      angle = car.steer + play * (car.pull * 0.035 + wobble) * Math.min(1, Math.abs(forward) / 6);
    }
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let dx = fx * cos - rx * sin;
    let dy = fy * cos - ry * sin;
    let dz = fz * cos - rz * sin;
    const off = dx * nx + dy * ny + dz * nz;
    dx -= off * nx;
    dy -= off * ny;
    dz -= off * nz;
    const inv = 1 / Math.max(1e-6, Math.hypot(dx, dy, dz));
    dx *= inv;
    dy *= inv;
    dz *= inv;
    const sx = dy * nz - dz * ny;
    const sy = dz * nx - dx * nz;
    const sz = dx * ny - dy * nx;
    const along2 = vx * dx + vy * dy + vz * dz;
    const across = vx * sx + vy * sy + vz * sz;

    const ground = groundAt(leg, p[0] + cx, p[2] + cz);
    const grip = ground.grip * tyres[i < 2 ? 0 : 1] * tables * (lost ? 0.45 : flat ? 0.65 : 1);
    const limit = grip * load;
    const fast = Math.max(2, Math.abs(along2));
    // Deriva: la forza cresce fino a circa 8 gradi, poi la gomma cede un po'.
    const lateral = across / (0.15 * fast);
    const locked = input.handbrake && i >= 2;
    let side = -limit * curve(lateral) * (locked ? 0.45 : 1);
    let push = -ground.drag * (lost ? 5 : flat ? 2.4 : 1) * load * Math.tanh(along2);
    if (i >= 2) push += power / 2;
    if (braking) {
      const uneven = 1 + (1 - brakes) * 0.6 * (i % 2 ? car.pull : -car.pull);
      const bias = i < 2 ? 1.25 : 0.75;
      push -=
        Math.tanh(along2) * braking * BRAKE_FORCE * heft * (0.12 + 0.88 * brakes) * bias * uneven;
    }
    if (locked) push -= Math.tanh(along2 * 2) * limit * 0.85;
    // Da ferma senza gas, l'auto non scivola giù dalle colline.
    if (input.drive === 0 && Math.abs(forward) < 0.8) push -= limit * curve(along2 / 0.25) * 0.6;

    const total = Math.hypot(side, push);
    if (total > limit) {
      side *= limit / total;
      push *= limit / total;
    }
    wheel.slip = Math.max(Math.abs(lateral) - 0.9, total / Math.max(1, limit) - 1, 0);
    const spinning = i >= 2 && Math.abs(power / 2) > limit;
    wheel.speed = locked ? 0 : spinning ? along2 / radius + Math.sign(power) * 14 : along2 / radius;
    wheel.angle += wheel.speed * H;

    // La spinta laterale agisce un po' più in alto del suolo: l'auto piega ma non si ribalta subito.
    const lift = 0.55 * -(cx * ux + cy * uy + cz * uz);
    applyForce(
      side * sx + push * dx,
      side * sy + push * dy,
      side * sz + push * dz,
      cx + ux * lift,
      cy + uy * lift,
      cz + uz * lift,
    );
  }

  for (const [hx, hy, hz] of HULLS[car.model]) {
    const cx = hx * fx + hy * ux + hz * rx;
    const cy = hx * fy + hy * uy + hz * ry;
    const cz = hx * fz + hy * uz + hz * rz;
    if (cy > 0.35 && uy > 0.5) continue;
    const depth = groundHeight(leg, p[0] + cx, p[2] + cz) - (p[1] + cy);
    if (depth <= 0) continue;
    const vx = v[0] + w[1] * cz - w[2] * cy;
    const vy = v[1] + w[2] * cx - w[0] * cz;
    const vz = v[2] + w[0] * cy - w[1] * cx;
    const load = heft * Math.min(60000, Math.max(0, 70000 * depth - 3500 * vy));
    const slide = Math.hypot(vx, vz);
    const friction = (0.5 * load) / Math.max(0.5, slide);
    applyForce(-vx * friction, load, -vz * friction, cx, cy, cz);
    if (vy < -2.5) {
      wear(car, PART.carrozzeria, (-vy - 2.5) * 0.004);
      if (hy < -0.2) wear(car, PART.serbatoio, (-vy - 2.5) * 0.005);
    }
  }

  // Integrazione: prima le velocità, poi le posizioni.
  for (let a = 0; a < 3; a++) {
    v[a]! += (force[a]! / mass) * H;
    p[a]! += v[a]! * H;
  }
  const tx = torque[0]! * fx + torque[1]! * fy + torque[2]! * fz;
  const ty = torque[0]! * ux + torque[1]! * uy + torque[2]! * uz;
  const tz = torque[0]! * rx + torque[1]! * ry + torque[2]! * rz;
  const ix = (tx / inertia[0] / extra) * H;
  const iy = (ty / inertia[1] / extra) * H;
  const iz = (tz / inertia[2] / extra) * H;
  const calm = 1 - 0.7 * H;
  w[0] = (w[0] + ix * fx + iy * ux + iz * rx) * calm;
  w[1] = (w[1] + ix * fy + iy * uy + iz * ry) * calm;
  w[2] = (w[2] + ix * fz + iy * uz + iz * rz) * calm;
  rotate(car.rotation, w, H);
}

/** Forza laterale normalizzata: lineare, piena a 1, leggermente calante oltre. */
function curve(slip: number): number {
  const s = Math.abs(slip);
  const value = s < 1 ? s * (1.5 - 0.5 * s * s) : Math.max(0.82, 1 - 0.09 * (s - 1));
  return slip < 0 ? -value : value;
}

function rotate(q: number[], w: readonly number[], dt: number): void {
  const [x, y, z, s] = q as [number, number, number, number];
  const [wx, wy, wz] = w as [number, number, number];
  const h = dt / 2;
  q[0] = x + h * (wx * s + wy * z - wz * y);
  q[1] = y + h * (wy * s + wz * x - wx * z);
  q[2] = z + h * (wz * s + wx * y - wy * x);
  q[3] = s - h * (wx * x + wy * y + wz * z);
  const inv = 1 / Math.hypot(q[0], q[1], q[2], q[3]);
  for (let i = 0; i < 4; i++) q[i]! *= inv;
}

/** Usura da strada: vibrazioni continue e botte singole. */
function stress(car: CarState, wheel: number, load: number, rate: number): void {
  const shake = Math.min(3, rate) * H;
  wear(car, PART.sospensioni, shake * 0.0012);
  wear(car, PART.ruote, shake * 0.0009);
  wear(car, PART.batteria, shake * 0.0009);
  wear(car, PART.sterzo, wheel < 2 ? shake * 0.0014 : 0);
  wear(car, PART.serbatoio, shake * 0.0007);
  wear(car, PART.carrozzeria, shake * 0.0007);
  if (load < 14000) return;
  const blow = (load - 14000) / 1000;
  wear(car, PART.sospensioni, blow * 0.00035);
  wear(car, PART.ruote, blow * 0.0003);
  if (wheel < 2) wear(car, PART.sterzo, blow * 0.0002);
  if (load > 26000 && rate > 2.5) {
    const last = car.events.at(-1)?.event;
    if (last?.type === 'landing') return;
    emit(car, { type: 'landing', force: load / 45000 });
    shakeLoose(car);
  }
}

/** Le botte forti rovesciano le taniche e fanno rotolare i limoni. */
function shakeLoose(car: CarState): void {
  const { parts } = car;
  if (isImprovised(parts[PART.serbatoio]!) && car.fuel > 0.05) {
    car.fuel -= 0.03;
    quirk(car, PART.serbatoio);
  } else if (isImprovised(parts[PART.batteria]!) && car.stalled <= 0) {
    car.stalled = 1.1;
    quirk(car, PART.batteria);
  }
}

/** Urti contro ostacoli fissi: l'auto è una fila di cerchi. */
function collide(car: CarState, leg: Leg): void {
  const p = car.position as [number, number, number];
  obstaclesNear(leg, p[2], (o) => {
    if (Math.abs(o.x - p[0]) > o.r + 3 || Math.abs(o.z - p[2]) > o.r + 3) return;
    updateMatrix(car.rotation);
    for (const offset of MODELS[car.model].circles) hitCircle(car, leg, o, offset);
  });
}

/** Quanto si allenta un accessorio per uno strusciamento pieno. */
const SWIPE = 0.75;

/** Un urto dalla parte di `other` smolla gli accessori su quel lato. */
function shake(car: CarState, other: CarState, force: number): void {
  const [x, , z] = toModel(car, other.position as [number, number, number]);
  const beside = Math.abs(z) > 0.9 && Math.abs(x) < 3;
  const place = beside
    ? z < 0
      ? PLACE.sinistra
      : PLACE.destra
    : x > 0
      ? PLACE.davanti
      : PLACE.dietro;
  loosen(car, place, 0.12 + SWIPE * force);
  loosen(car, PLACE.tetto, 0.25 * force);
}

/**
 * Urto tra due auto, cerchio contro cerchio. Restituisce quanto è stato forte, da 0 a 1. Ciascuna si
 * rovina in proporzione al peso dell'altra. Un rostro sposta il conto su chi non ce l'ha.
 */
export function bump(a: CarState, b: CarState): number {
  if (Math.abs(a.position[1]! - b.position[1]!) > 1.5) return 0;
  const [dx, dz] = [a.position[0]! - b.position[0]!, a.position[2]! - b.position[2]!];
  if (Math.hypot(dx, dz) > 7) return 0;
  let worst = 0;
  for (const i of MODELS[a.model].circles)
    for (const j of MODELS[b.model].circles) worst = Math.max(worst, knock(a, i, b, j));
  if (worst <= 1) return 0;
  const force = Math.min(1, (worst - 1) / 12);
  for (const [car, other] of [
    [a, b],
    [b, a],
  ] as const) {
    const ram = (working(other, 'rostro') ? 1.8 : 1) * (working(car, 'rostro') ? 0.5 : 1);
    const blow = (worst - 1) * Math.min(1.5, massOf(other) / massOf(car)) * ram;
    wear(car, PART.carrozzeria, blow * 0.02);
    wear(car, PART.sospensioni, blow * 0.006);
    wear(car, PART.ruote, blow * 0.006);
    if (force > 0.05) shake(car, other, Math.min(1, force * ram));
    if (force > 0.12) emit(car, { type: 'hit', force });
  }
  return force;
}

/** Separa due cerchi e scambia la quantità di moto. Restituisce la velocità d'impatto. */
function knock(a: CarState, i: number, b: CarState, j: number): number {
  const arm = (car: CarState, offset: number): [number, number] => {
    updateMatrix(car.rotation);
    return [offset * M[0]!, offset * M[6]!];
  };
  const [ax, az] = arm(a, i);
  const [bx, bz] = arm(b, j);
  const dx = a.position[0]! + ax - b.position[0]! - bx;
  const dz = a.position[2]! + az - b.position[2]! - bz;
  const d = Math.hypot(dx, dz);
  const reach = 2 * HULL_RADIUS;
  if (d >= reach || d < 1e-6) return 0;
  const [nx, nz] = [dx / d, dz / d];
  const [ma, mb] = [a, b].map((car) => {
    const { inertia, mass } = MODELS[car.model];
    return { mass: massOf(car), yaw: (inertia[1] * massOf(car)) / mass };
  }) as [{ mass: number; yaw: number }, { mass: number; yaw: number }];
  const share = mb.mass / (ma.mass + mb.mass);
  const overlap = reach - d;
  a.position[0]! += nx * overlap * share;
  a.position[2]! += nz * overlap * share;
  b.position[0]! -= nx * overlap * (1 - share);
  b.position[2]! -= nz * overlap * (1 - share);
  const vx = a.velocity[0]! + a.spin[1]! * az - (b.velocity[0]! + b.spin[1]! * bz);
  const vz = a.velocity[2]! - a.spin[1]! * ax - (b.velocity[2]! - b.spin[1]! * bx);
  const closing = vx * nx + vz * nz;
  if (closing >= 0) return 0;
  const [ta, tb] = [az * nx - ax * nz, bz * nx - bx * nz];
  const impulse =
    (-1.3 * closing) / (1 / ma.mass + 1 / mb.mass + (ta * ta) / ma.yaw + (tb * tb) / mb.yaw);
  a.velocity[0]! += (impulse * nx) / ma.mass;
  a.velocity[2]! += (impulse * nz) / ma.mass;
  a.spin[1]! += (ta * impulse) / ma.yaw;
  b.velocity[0]! -= (impulse * nx) / mb.mass;
  b.velocity[2]! -= (impulse * nz) / mb.mass;
  b.spin[1]! -= (tb * impulse) / mb.yaw;
  return -closing;
}

function hitCircle(car: CarState, leg: Leg, o: Obstacle, offset: number): void {
  const p = car.position as [number, number, number];
  const v = car.velocity as [number, number, number];
  const w = car.spin as [number, number, number];
  const { inertia } = MODELS[car.model];
  const mass = massOf(car);
  const cx = offset * M[0]!;
  const cy = offset * M[3]!;
  const cz = offset * M[6]!;
  const dx = p[0] + cx - o.x;
  const dz = p[2] + cz - o.z;
  const reach = o.r + HULL_RADIUS;
  const d = Math.hypot(dx, dz);
  if (d >= reach || d < 1e-6) return;
  // Se il fondo dell'auto passa sopra l'ostacolo non c'è urto.
  if (p[1] + cy - 0.3 > groundHeight(leg, o.x, o.z) + o.h) return;
  const nx = dx / d;
  const nz = dz / d;
  p[0] += nx * (reach - d);
  p[2] += nz * (reach - d);
  const vx = v[0] + w[1] * cz;
  const vz = v[2] - w[1] * cx;
  const closing = vx * nx + vz * nz;
  if (closing >= 0) return;
  const arm = cz * nx - cx * nz;
  const impulse = (-1.25 * closing) / (1 / mass + (arm * arm) / inertia[1]);
  v[0] += (impulse * nx) / mass;
  v[2] += (impulse * nz) / mass;
  w[1] += (arm * impulse) / inertia[1];
  const front = offset > 0;
  const place = front ? PLACE.davanti : PLACE.dietro;
  const bumper = car.extras[place];
  const strength = -closing - 1.5;
  if (strength <= 0) return;
  // Il paraurti fa il suo mestiere, finché resta attaccato.
  const blow = strength * (bumper && !bumper.state.flaw ? 0.5 : 1);
  loosen(car, place, strength * 0.05);
  emit(car, { type: 'hit', force: Math.min(1, blow / 14) });
  if (blow > 5) shakeLoose(car);
  wear(car, PART.carrozzeria, blow * 0.018);
  wear(car, PART.sospensioni, blow * 0.006);
  wear(car, PART.ruote, blow * 0.007);
  wear(car, front ? PART.radiatore : PART.serbatoio, blow * 0.02);
  if (front) wear(car, PART.sterzo, blow * 0.01);
}
