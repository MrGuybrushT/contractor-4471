import { CAREFUL, CLUMSY, autopilot, type Style } from './autopilot.ts';
import {
  HARPOON,
  WINCHES,
  createCable,
  endsOf,
  gearInSight,
  snagged,
  stepCable,
  type Cable,
} from './cable.ts';
import {
  CENTER_HEIGHT,
  bump,
  createCar,
  forwardSpeed,
  stepCar,
  toModel,
  toWorld,
  uprightness,
  wear,
  type CarInput,
  type CarState,
} from './car.ts';
import {
  PLACE,
  WOBBLY,
  dress,
  gearName,
  gearSpec,
  loosen,
  placePoint,
  placeRadius,
  working,
} from './gear.ts';
import {
  groundHeight,
  roadCenter,
  roadOffset,
  roadSlope,
  type EncounterKind,
  type Leg,
} from './leg.ts';
import { MODELS, MODEL_IDS, type ModelId, type Point } from './models.ts';
import { createRandom } from './noise.ts';
import { PART, PARTS, createPart, emptySlot, faultLevel, type Fit, type Part } from './parts.ts';
import type { Bazaar, Career, ClientId } from './trade.ts';
import { partValue } from './value.ts';
import { freeBoot, slotOf, type Item } from './workshop.ts';

/**
 * Chi si incontra per strada. I predoni inseguono e strappano accessori con l'arpione, e chi guida
 * può fare lo stesso a loro. Ci sono anche un autostoppista, un relitto sorvegliato e un rivale. Un
 * incontro alla volta: finito uno, si prepara il successivo. Tutto si decide qui; il client disegna.
 */
export type RaidPhase =
  /** Al suo posto, finché non arriva qualcuno. */
  | 'waiting'
  | 'chase'
  /** Un rivale corre allo stesso bazar. */
  | 'race'
  /** Auto ferma, equipaggio in fuga a piedi, bottino a terra. */
  | 'beaten'
  /** Se ne vanno, di solito con qualcosa che non era loro. */
  | 'leaving'
  | 'gone';

export type HikerAnswer = 'ride' | 'rivets' | 'refuse';
/** Che cosa si rivela l'autostoppista. */
export type HikerTruth = 'bait' | 'thief' | 'payer' | 'giver' | 'nobody';

export interface HikerTalk {
  player: number;
  turn: number;
  options: HikerAnswer[];
}

export type LootKind = 'rivetti' | 'benzina' | 'cassa';
export interface Loot {
  kind: LootKind;
  amount: number;
  x: number;
  y: number;
  z: number;
}

/** Un rivetto sparato: chi, da dove, dove è finito. */
export interface Shot {
  id: number;
  mine: boolean;
  from: Point;
  to: Point;
  hit: boolean;
}

export type ChaseReason = 'spotted' | 'took' | 'bait' | 'shot';

/** `mine`: l'ha fatto chi guida. `part` può essere un gruppo o un accessorio. */
export type RaidEvent =
  | { type: 'chase'; why: ChaseReason }
  | { type: 'struck'; part: number; broken: boolean }
  /** Colpito chi spara: si ripara dietro la lamiera e perde il cappello. */
  | { type: 'ducked' }
  | { type: 'wounded'; part: number }
  /** Un accessorio ha parato il colpo. */
  | { type: 'shielded'; part: number; broken: boolean }
  | { type: 'rammed'; force: number }
  | { type: 'noAmmo' }
  | { type: 'beaten'; part: number }
  | { type: 'escaped' }
  /** Hanno preso abbastanza. */
  | { type: 'sated' }
  | { type: 'robbed'; credits: number; rivets: number; part: number }
  | { type: 'looted'; kind: LootKind; amount: number }
  /** Stanno mirando con l'arpione a un accessorio di chi guida. */
  | { type: 'aiming'; part: number }
  | { type: 'hooked'; mine: boolean; part: number }
  | { type: 'missed'; mine: boolean }
  | { type: 'snapped' }
  /** Il loro cavo tagliato, dai colpi o da un palo. */
  | { type: 'cut'; pole: boolean }
  | { type: 'torn'; mine: boolean; part: number; stowed: boolean }
  | { type: 'rival' }
  | { type: 'outsold'; client: ClientId }
  | { type: 'outran' }
  | { type: 'hiker'; truth: HikerTruth; part: number; credits: number };

/** Un pezzo strappato che risale lungo il cavo. */
export interface Reel {
  mine: boolean;
  part: number;
  state: Part;
  seconds: number;
}

export interface Raid {
  kind: EncounterKind;
  /** Quale incontro della tratta. */
  index: number;
  phase: RaidPhase;
  car: CarState;
  /** Quanto pretendono in contanti da chi si ferma. */
  fee: number;
  talk: HikerTalk | null;
  /** Il rivale se l'è presa: da qui in poi usa l'arpione anche lui. */
  hostile: boolean;
  /** Pezzi che c'erano accanto al relitto sorvegliato. */
  trove: number;
  /** Accessori che i predoni hanno strappato. */
  haul: { part: number; state: Part }[];
  /** Cavo di chi guida, cavo degli altri, e pezzi in viaggio. */
  hook: Cable | null;
  grapple: Cable | null;
  reels: Reel[];
  /** Tasto dell'arpione già giù. Secondi prima di poterlo rilanciare, per entrambi. */
  hookHeld: boolean;
  hookReload: number;
  grappleReload: number;
  /** Posto preso di mira dal loro arpione, -1 nessuno, e secondi al lancio. */
  aimed: number;
  aimSeconds: number;
  /** Morale dei predoni: a zero si arrendono. */
  nerve: number;
  /** Secondi: nella fase, di mira migliore, con la testa bassa, prima del prossimo colpo. */
  seconds: number;
  alert: number;
  duck: number;
  reload: number;
  /** Secondi con la preda lontana, ferma accanto, e di auto bloccata. */
  far: number;
  close: number;
  stuck: number;
  /** Secondi prima che la rivettatrice di chi guida sia di nuovo carica. */
  trigger: number;
  dry: boolean;
  loot: Loot[];
  shots: Shot[];
  events: { id: number; event: RaidEvent }[];
  nextId: number;
  random: number;
  seed: number;
  trip: number;
}

/** Tutto ciò che un passo può toccare. */
export interface Scene {
  raid: Raid;
  car: CarState;
  leg: Leg;
  career: Career;
  items: Item[];
  bazaar: Bazaar;
  /** Chi guida, null se l'auto è vuota. */
  driver: number | null;
}

export interface Trigger {
  fire: boolean;
  /** Arpione: basta premere, il resto lo fa il verricello. */
  hook: boolean;
  yaw: number;
  pitch: number;
}

const FEE = { base: 110, perTrip: 20, most: 260 } as const;
/** Distanza a cui chi aspetta comincia a esistere. */
const WAKE_DISTANCE = 190;
/** I predoni si mettono in strada quando la preda li ha ancora davanti: così li vede arrivare. */
const AMBUSH_DISTANCE = 100;
/** I proprietari del relitto stanno poco più avanti, e dormono. */
const OWNERS_AHEAD = 27;
const TROVE_REACH = 6;
const HIKER_REACH = 13;
const BAIT_BEHIND = 48;
const RIVAL_AHEAD = 42;
/** Oltre questa distanza un incontro finito lascia il posto al successivo. */
const FORGET_DISTANCE = 170;
/** Secondi di vantaggio alla preda. */
const HEAD_START: Record<ChaseReason, number> = { spotted: 0.8, took: 5, bait: 0, shot: 1.5 };
/** Vicino al bazar non si insegue nessuno: ci sono testimoni. */
const SANCTUARY = 250;
/** Qui il rivale è arrivato. */
const FINISH = 75;
const LOST_DISTANCE = 150;
const LOST_SECONDS = 5;
/** Metri di vantaggio che i predoni tengono sulla preda. */
const STAY_AHEAD = 8;
/** Spinta in più dei predoni, in m/s²: un inseguitore che resta indietro non è un inseguimento. */
const HUSTLE = 9;
const TOP_SPEED = 33;
const ROB_DISTANCE = 15;
const ROB_SECONDS = 4;
const STUCK_SECONDS = 5;
const LEAVE_SECONDS = 22;
/** Dopo questi secondi d'inseguimento finisce il turno. Senza niente da strappare, prima. */
const SHIFT = { rich: 75, poor: 40 } as const;
/** Pezzi strappati che bastano ai predoni. */
const ENOUGH = 2;
/** Elemosina per chi non ha niente da farsi rubare. */
const ALMS = 4;
/** Distanza a cui i predoni sparano, e quanto fanno male. */
const GUN = { range: 34, reload: 2.1, damage: 0.12 } as const;
/** Il loro arpione: gittata, secondi di mira, tra un lancio e l'altro, e precisione. */
const GRAPPLE = { range: 15, aim: 1.4, reload: 6.5, skill: 0.72 } as const;
/** Colpi per tagliare il loro cavo. */
const CABLE_NICKS = 3;
const REEL_SECONDS = 1.1;
/** La rivettatrice di chi guida, e la mitragliatrice da tetto. */
export const RIVETER = { range: 60, reload: 0.26, spread: 0.007, bite: 1 } as const;
export const REPEATER = { range: 60, reload: 0.095, spread: 0.02, bite: 0.5 } as const;
/** Da dove spara chi guida: sopra il tetto, con il braccio fuori. */
export const MUZZLE: Point = [-0.1, 1.5, -0.34];
/** Un rivetto su un accessorio: quanto lo allenta e quanto lo rovina. */
const LOOSEN = { grip: 0.27, health: 0.05 } as const;

/** Dove sta in piedi chi spara, per ogni auto. */
export const GUNNER: Record<ModelId, Point> = {
  vedova: [-1.05, 0.72, 0.1],
  cavalletta: [-0.62, 0.62, 0.42],
  mulo: [-2.15, 0.6, 0],
};
const GUNNER_HEIGHT = 1.35;

/** Danno di un colpo a segno: salute tolta e morale perso. */
const HARM: readonly (readonly [health: number, nerve: number])[] = [
  [0.19, 0.08], // motore
  [0.36, 0.07], // radiatore
  [0.27, 0.08], // serbatoio
  [0.32, 0.07], // batteria
  [0.25, 0.05], // cambio
  [0.25, 0.05], // sterzo
  [0.25, 0.05], // freni
  [0.2, 0.05], // sospensioni
  [0.17, 0.08], // ruote
  [0.07, 0.05], // carrozzeria
];
const GUNNER_NERVE = 0.14;
/** Senza uno di questi l'auto dei predoni è un soprammobile. */
const VITAL = [PART.motore, PART.serbatoio, PART.batteria, PART.ruote];
/** Quanto spesso i predoni colpiscono ciascun gruppo. */
const AIMED: readonly number[] = [1, 1.4, 1.6, 1, 0.5, 0.5, 0.6, 1, 2.2, 3];
/** Pezzi che restano a terra, al massimo. */
const MAX_PARTS = 4;

type Setup = Pick<Raid, 'seed' | 'trip' | 'index' | 'events' | 'shots' | 'nextId'>;

export const createRaid = (leg: Leg, seed: number, trip: number): Raid =>
  prepare(leg, { seed, trip, index: 0, events: [], shots: [], nextId: 1 });

/** Prepara l'incontro numero `index`. Se non ce ne sono più, la strada è libera. */
function prepare(leg: Leg, setup: Setup): Raid {
  const { seed, trip, index } = setup;
  const random = createRandom(53 + 7 * index + (Math.abs(seed) % 2147483000));
  for (let i = 0; i < 5; i++) random();
  const model = MODEL_IDS[Math.floor(random(0, MODEL_IDS.length))]!;
  const car = createCar(leg, 1 + Math.floor(random(0, 2e9)), trip, model);
  // Auto di servizio: tutto funziona, niente è bello.
  car.parts = PARTS.map(() => {
    const draw = random();
    const fit: Fit = draw < 0.25 ? 0 : draw < 0.75 ? 1 : 2;
    return { ...createPart(random(0.55, 0.85), fit), known: true };
  });
  car.strain = 0.05;
  car.fuel = random(0.5, 0.8);
  const encounter = leg.encounters[index];
  const kind = encounter?.kind ?? 'ambush';
  // Chi ruba accessori ne ha di belli. Chi li vende, di più.
  dress(car, kind === 'rival' ? 4 : 2 + Math.floor(random(0, 2.4)), random, 0.25);
  if (encounter) {
    const ahead = kind === 'guarded' ? OWNERS_AHEAD : 0;
    park(car, leg, encounter.z - ahead, encounter.side * 6.2);
  }
  return {
    ...setup,
    kind,
    phase: encounter ? 'waiting' : 'gone',
    car,
    fee: Math.min(FEE.most, FEE.base + FEE.perTrip * trip),
    talk: null,
    hostile: false,
    trove: -1,
    haul: [],
    hook: null,
    grapple: null,
    reels: [],
    hookHeld: false,
    hookReload: 0,
    grappleReload: 3,
    aimed: -1,
    aimSeconds: 0,
    nerve: 1,
    seconds: 0,
    alert: 0,
    duck: 0,
    reload: 1.5,
    far: 0,
    close: 0,
    stuck: 0,
    trigger: 0,
    dry: false,
    loot: [],
    random: 1 + Math.floor(random(0, 2147483000)),
  };
}

/** Mette un'auto lungo la strada, rivolta verso il bazar. */
function park(car: CarState, leg: Leg, z: number, offset: number, speed = 0): void {
  const slope = roadSlope(leg, z);
  const x = roadCenter(leg, z) + offset * Math.sqrt(1 + slope * slope);
  const yaw = Math.PI / 2 + Math.atan(slope);
  car.position = [x, groundHeight(leg, x, z) + CENTER_HEIGHT + 0.05, z];
  car.rotation = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
  car.velocity = [Math.cos(yaw) * speed, 0, -Math.sin(yaw) * speed];
  car.spin = [0, 0, 0];
  car.engineOn = speed > 0;
}

const tidy = (amount: number) => Math.round(amount / 10) * 10;

function roll(raid: Raid): number {
  raid.random = (raid.random * 16807) % 2147483647;
  return raid.random / 2147483647;
}

function tell(raid: Raid, event: RaidEvent): void {
  raid.events.push({ id: raid.nextId++, event });
  if (raid.events.length > 10) raid.events.shift();
}

function enter(raid: Raid, phase: RaidPhase): void {
  raid.phase = phase;
  raid.seconds = raid.far = raid.close = raid.stuck = 0;
  raid.talk = raid.hook = raid.grapple = null;
  raid.aimed = -1;
}

/** Autostoppista e rivale, finché aspettano, non hanno un'auto da mostrare. */
export const present = ({ phase, kind }: Raid): boolean =>
  phase !== 'gone' && (phase !== 'waiting' || kind === 'ambush' || kind === 'guarded');
/** C'è qualcuno a cui sparare o da arpionare. */
export const armed = (raid: Raid): boolean =>
  present(raid) && raid.phase !== 'beaten' && raid.phase !== 'gone';

/** L'autostoppista è sul ciglio. */
export const hitching = ({ phase, kind }: Raid): boolean => phase === 'waiting' && kind === 'hiker';

/** La tratta finisce: davanti ai testimoni si dileguano tutti. */
export function dismiss(raid: Raid, career: Career): void {
  if (raid.phase === 'race') {
    career.reputation = Math.min(100, career.reputation + 3);
    tell(raid, { type: 'outran' });
  }
  if (raid.phase !== 'beaten') enter(raid, 'gone');
  raid.talk = null;
}

const gapBetween = (a: CarState, b: CarState) =>
  Math.hypot(a.position[0]! - b.position[0]!, a.position[2]! - b.position[2]!);

/** Un passo di chi si incontra, dopo quello dell'auto. */
export function stepRaid(scene: Scene, trigger: Trigger | null, dt: number): void {
  const { raid, car, leg } = scene;
  reel(scene, dt);
  const gap = gapBetween(raid.car, car);
  const over = raid.phase === 'gone' || (raid.phase === 'beaten' && gap > FORGET_DISTANCE);
  if (over && !raid.reels.length && raid.index + 1 < leg.encounters.length) {
    const { seed, trip, index, events, shots, nextId } = raid;
    Object.assign(raid, prepare(leg, { seed, trip, index: index + 1, events, shots, nextId }));
    return;
  }
  if (raid.phase === 'gone') return;
  for (const key of ['alert', 'duck', 'trigger', 'hookReload', 'grappleReload'] as const)
    raid[key] = Math.max(0, raid[key] - dt);
  if (raid.phase === 'waiting') {
    // Lontano dallo sguardo non si simula niente.
    if (Math.abs(leg.encounters[raid.index]!.z - car.position[2]!) > WAKE_DISTANCE) return;
    lurk(scene);
  }
  raid.seconds += dt;
  if (!present(raid)) return;
  if (trigger) {
    shoot(scene, trigger);
    grab(scene, trigger, dt);
  } else raid.hook = null;
  if (raid.phase === 'chase') chase(scene, gap, dt);
  if (raid.phase === 'race') race(scene, gap, dt);
  if (raid.phase === 'chase' || (raid.phase === 'race' && raid.hostile)) snatch(scene, gap, dt);
  if (!present(raid)) return;
  stepCar(raid.car, steering(scene, gap), leg);
  if (raid.phase === 'chase' && raid.seconds > 0) hustle(scene, dt);
  if (raid.phase !== 'leaving') {
    const force = bump(car, raid.car);
    if (force > 0.12) {
      tell(raid, { type: 'rammed', force });
      if (raid.phase === 'chase') raid.nerve -= 0.1 * force;
      else if (force > 0.3) provoke(raid);
    }
  }
  if (raid.phase === 'beaten' && !raid.loot.length) surrender(scene);
  if (raid.phase === 'leaving' && (raid.seconds > LEAVE_SECONDS || gap > LOST_DISTANCE))
    enter(raid, 'gone');
}

/** Chi aspetta decide se muoversi. */
function lurk(scene: Scene): void {
  const { raid, car, leg, items, driver } = scene;
  const spot = leg.encounters[raid.index]!;
  const ahead = car.position[2]! - spot.z;
  const gap = Math.hypot(car.position[0]! - spot.x, ahead);
  switch (raid.kind) {
    case 'ambush':
      if (ahead < AMBUSH_DISTANCE) pursue(scene, 'spotted');
      return;
    case 'guarded': {
      const left = items.filter(
        ({ holder, boot, x, z }) =>
          holder < 0 && boot < 0 && Math.hypot(x - spot.x, z - spot.z) < TROVE_REACH,
      ).length;
      if (raid.trove < 0) raid.trove = left;
      if (left < raid.trove) pursue(scene, 'took');
      else if (ahead < -LOST_DISTANCE + 20) enter(raid, 'gone');
      return;
    }
    case 'rival': {
      const pace = Math.max(9, -car.velocity[2]!);
      park(raid.car, leg, car.position[2]! - RIVAL_AHEAD, 1.7, pace);
      enter(raid, 'race');
      tell(raid, { type: 'rival' });
      return;
    }
    case 'hiker': {
      if (ahead < -25) {
        enter(raid, 'gone');
        return;
      }
      const stopped = Math.hypot(...car.velocity) < 0.7;
      if (driver === null || gap > HIKER_REACH) raid.talk = null;
      else if (stopped && !raid.talk)
        raid.talk = { player: driver, turn: 0, options: ['ride', 'rivets', 'refuse'] };
    }
  }
}

/** Secondi prima del loro primo lancio, al primo viaggio. */
const FIRST_GRACE = 10;

const HIKER_RIVETS = 6;
/** Quanto spesso l'autostoppista è chi dice di essere, per ogni risposta. */
const HIKER_ODDS: Record<HikerAnswer, readonly (readonly [HikerTruth, number])[]> = {
  ride: [
    ['bait', 0.38],
    ['thief', 0.2],
    ['payer', 0.24],
    ['giver', 0.18],
  ],
  rivets: [
    ['giver', 0.62],
    ['bait', 0.2],
    ['nobody', 0.18],
  ],
  refuse: [
    ['bait', 0.35],
    ['nobody', 0.65],
  ],
};

/** Risposta all'autostoppista. */
export function answerHiker(scene: Scene, choice: number): void {
  const { raid, car, career, items } = scene;
  const answer = raid.talk?.options[choice];
  if (!answer) return;
  let left = roll(raid);
  let truth = HIKER_ODDS[answer].find(([, share]) => (left -= share) < 0)?.[0] ?? 'nobody';
  if (answer === 'rivets') {
    if (car.rivets < HIKER_RIVETS) truth = 'nobody';
    else car.rivets -= HIKER_RIVETS;
  }
  const event = { type: 'hiker' as const, truth, part: -1, credits: 0 };
  if (truth === 'thief') {
    const stolen = bestStored(items);
    if (stolen) {
      event.part = stolen.part;
      items.splice(items.indexOf(stolen), 1);
    } else event.truth = 'nobody';
  }
  if (truth === 'payer') {
    event.credits = tidy(60 + 110 * roll(raid));
    career.credits += event.credits;
  }
  if (truth === 'giver') {
    const { extras } = raid.car;
    const best = extras
      .flatMap((g) => (g ? [g] : []))
      .sort((a, b) => partValue(b.state, b.part) - partValue(a.state, a.part))[0]!;
    event.part = best.part;
    collect(scene, best, car);
  }
  tell(raid, event);
  if (truth === 'bait') pursue(scene, 'bait');
  else enter(raid, 'gone');
}

function pursue({ raid, car, leg }: Scene, why: ChaseReason): void {
  enter(raid, 'chase');
  if (why === 'bait') {
    const z = Math.min(leg.length - 30, car.position[2]! + BAIT_BEHIND);
    park(raid.car, leg, z, 0, 14);
  }
  // Il vantaggio si conta alla rovescia.
  raid.seconds = -HEAD_START[why];
  raid.car.engineOn = true;
  raid.car.heat = 0.2;
  // Al primo viaggio si presentano con calma: c'è tempo per capire come funziona l'arpione.
  if (raid.trip === 1) raid.grappleReload = FIRST_GRACE;
  // Una mitragliatrice sul tetto fa riflettere, e da lontano il cartone non si riconosce.
  const gun = car.extras[PLACE.tetto];
  if (gun && gearName(gun.part) === 'mitragliatrice') raid.nerve -= 0.18;
  tell(raid, { type: 'chase', why });
}

/** Chi viene colpito smette di farsi i fatti propri. */
function provoke(raid: Raid): void {
  if (raid.phase === 'race') raid.hostile = true;
  // Predoni ancora fermi: tanto vale cominciare.
  else if (raid.phase === 'waiting') {
    enter(raid, 'chase');
    raid.seconds = -HEAD_START.shot;
    raid.car.engineOn = true;
    tell(raid, { type: 'chase', why: 'shot' });
  }
}

const PARKED: CarInput = {
  steer: 0,
  drive: 0,
  handbrake: true,
  repair: false,
  ignition: false,
};

function steering({ raid, car, leg }: Scene, gap: number): CarInput {
  const { phase } = raid;
  if (phase === 'leaving') return autopilot(raid.car, leg, { ...CLUMSY, blind: 0, stubborn: true });
  if (phase === 'beaten')
    return { ...PARKED, drive: forwardSpeed(raid.car) > 1 ? -0.7 : 0, handbrake: false };
  if (phase === 'waiting') return PARKED;
  const pace = -car.velocity[2]!;
  const behind = raid.car.position[2]! - car.position[2]!;
  if (phase === 'race') return racing(raid, leg, behind);
  // Ci si mette di fianco alla preda, dal lato dove c'è più strada.
  const mine = roadOffset(leg, car.position[0]!, car.position[2]!);
  const theirs = roadOffset(leg, raid.car.position[0]!, raid.car.position[2]!);
  const side = Math.abs(mine) > 1.2 ? -Math.sign(mine) : theirs > mine ? 1 : -1;
  const width = raid.grapple ? 5 : 3.3;
  const lane = gap < 45 ? Math.max(-6.5, Math.min(6.5, mine + side * width)) : 0;
  // Ci si mette davanti, un po' di lato: da dietro non li vedrebbe nessuno.
  const speed = chasePace(raid, pace, behind);
  const style: Style = { pace: 1.75, sight: 30, blind: 0.12, sway: 0.05, lane, speed };
  const input = autopilot(raid.car, leg, { ...style, stubborn: true });
  if (raid.seconds < 0) return { ...input, drive: Math.min(input.drive, 0.1) };
  if (raid.grapple && raid.grapple.tension > 0.8) return { ...input, drive: 0 };
  return input;
}

/** A che velocità vogliono andare: davanti alla preda, o via da lei se sono loro a tirare. */
function chasePace({ hook, grapple, car }: Raid, pace: number, behind: number): number {
  const catchUp = grapple ? 7 : 0.7 * (behind + STAY_AHEAD);
  // Con un cavo addosso si accorgono tardi che chi sta dietro frena.
  const least = hook ? 0.75 * forwardSpeed(car) : 0;
  return Math.max(least, Math.min(TOP_SPEED, pace + Math.max(-10, Math.min(16, catchUp))));
}

/** Il motore non basta sempre a tenere il passo. Il resto lo mette la motivazione. */
function hustle({ raid, car }: Scene, dt: number): void {
  if (uprightness(raid.car) < 0.7) return;
  const behind = raid.car.position[2]! - car.position[2]!;
  const missing = chasePace(raid, -car.velocity[2]!, behind) - forwardSpeed(raid.car);
  // Col cavo addosso provano a restare incollati, perché non tiri. Non sono dei campioni.
  const most = raid.hook ? HUSTLE / 3 : HUSTLE;
  const push = Math.max(-most, Math.min(most, 2 * missing)) * dt;
  const [nose, tail] = [toWorld(raid.car, [1, 0, 0]), toWorld(raid.car, [0, 0, 0])];
  raid.car.velocity[0]! += push * (nose[0] - tail[0]);
  raid.car.velocity[2]! += push * (nose[2] - tail[2]);
}

/** Il rivale guida bene, ma aspetta un po' chi resta indietro: vincere da soli non dà gusto. */
function racing(raid: Raid, leg: Leg, behind: number): CarInput {
  const pace = raid.hook ? 1.6 : behind > 25 ? 1.45 : behind < -110 ? 0.85 : 1.15;
  const lane = raid.hook ? 5 : 1.6;
  const input = autopilot(raid.car, leg, { ...CAREFUL, pace, lane, stubborn: true });
  if (raid.grapple && !raid.hook)
    return { ...input, drive: raid.grapple.tension < 0.8 ? -0.6 : 0.4 };
  return input;
}

function race(scene: Scene, gap: number, dt: number): void {
  const { raid, bazaar } = scene;
  if (ditched(raid, gap, dt)) return;
  if (raid.car.position[2]! > FINISH) return;
  // Chi arriva prima si prende un cliente.
  const waiting = bazaar.clients.filter((client) => !client.gone);
  const lost = waiting[Math.floor(roll(raid) * waiting.length)];
  if (lost && waiting.length > 1) {
    lost.gone = true;
    tell(raid, { type: 'outsold', client: lost.id });
  }
  enter(raid, 'gone');
}

/** Auto rotta, equipaggio scoraggiato o ruote per aria: finisce qui. */
function ditched(raid: Raid, gap: number, dt: number): boolean {
  const { parts } = raid.car;
  const broken = VITAL.find((part) => parts[part]!.health <= 0) ?? -1;
  const still = Math.hypot(...raid.car.velocity) < 0.8;
  const lonely = still && gap > 22 && raid.seconds > 6;
  raid.stuck = lonely || uprightness(raid.car) < 0.3 ? raid.stuck + dt : 0;
  const stranded = raid.stuck > STUCK_SECONDS && gap < LOST_DISTANCE;
  if (raid.nerve > 0 && broken < 0 && !stranded) return false;
  enter(raid, 'beaten');
  raid.car.engineOn = false;
  tell(raid, { type: 'beaten', part: broken });
  return true;
}

const hasGear = (car: CarState) => car.extras.some((gear) => gear);

function chase(scene: Scene, gap: number, dt: number): void {
  const { raid, car } = scene;
  if (ditched(raid, gap, dt)) return;
  raid.far = gap > LOST_DISTANCE ? raid.far + dt : 0;
  const shift = hasGear(car) || raid.haul.length ? SHIFT.rich : SHIFT.poor;
  if (raid.haul.length >= ENOUGH && !raid.hook) {
    enter(raid, 'leaving');
    tell(raid, { type: 'sated' });
    return;
  }
  if (raid.far > LOST_SECONDS || raid.seconds > shift || car.position[2]! < SANCTUARY) {
    enter(raid, 'leaving');
    tell(raid, { type: 'escaped' });
    return;
  }
  // Chi si ferma accanto a loro senza difendersi viene riscosso. Col cavo in tiro, si sta difendendo.
  const caught =
    !raid.hook && gap < ROB_DISTANCE && Math.hypot(...car.velocity) < 1.2 && raid.seconds > 0;
  if (!caught) raid.close = 0;
  else if (raid.duck <= 0) raid.close += dt;
  if (raid.close > ROB_SECONDS) {
    rob(scene);
    return;
  }
  raid.reload -= dt;
  const busy = raid.duck > 0 || raid.grapple || raid.aimed >= 0;
  if (raid.reload > 0 || gap > GUN.range || busy || raid.seconds < 0) return;
  raid.reload = GUN.reload * (0.7 + 0.6 * roll(raid));
  const chance = (raid.alert > 0 ? 0.75 : 0.5) * (1 - gap / 60);
  const hit = roll(raid) < chance;
  const [gx, gy, gz] = GUNNER[raid.car.model];
  const from = toWorld(raid.car, [gx + 0.4, gy + 1.15, gz]) as Point;
  const part = hit ? drawPart(raid) : -1;
  const aimed = hit ? spotOf(car.model, part, raid) : ([0.5, 2.1, 1.6 - 3.2 * roll(raid)] as Point);
  fly(raid, { mine: false, from, to: toWorld(car, aimed) as Point, hit });
  if (hit) endure(raid, car, part, from);
}

/** Un colpo arriva sull'auto di chi guida: prima trova gli accessori, poi il resto. */
function endure(raid: Raid, car: CarState, part: number, from: Point): void {
  const [x, , z] = toModel(car, from);
  const beside = Math.abs(z) > Math.abs(x) * 0.5;
  const place = beside
    ? z < 0
      ? PLACE.sinistra
      : PLACE.destra
    : x < 0
      ? PLACE.dietro
      : PLACE.cofano;
  const gear = car.extras[place];
  loosen(car, place, 0.16);
  if (gear && part !== PART.ruote) {
    const { shield } = gearSpec(gear.part);
    if (shield && !gear.state.flaw) {
      gear.state.health = Math.max(0, gear.state.health - shield);
      const broken = gear.state.health <= 0;
      if (broken) car.extras[place] = null;
      tell(raid, { type: 'shielded', part: gear.part, broken });
      return;
    }
    // Il cartone non para. In compenso adesso si sa che era cartone.
    if (gear.state.flaw && !gear.state.known) {
      gear.state.known = true;
      car.events.push({ id: car.nextEvent++, event: { type: 'exposed', part: gear.part } });
    }
  }
  // Se non c'è il pezzo mirato si prende la lamiera.
  const target = car.parts[part]!.missing ? PART.carrozzeria : part;
  wear(car, target, GUN.damage);
  tell(raid, { type: 'wounded', part: target });
}

function spotOf(model: ModelId, part: number, raid: Raid): Point {
  const { points } = slotOf(model, part, 0);
  return points[Math.floor(roll(raid) * points.length)]!;
}

/** Il gruppo preso di mira. Chi spara alle gomme si vede restituire il favore. */
function drawPart(raid: Raid): number {
  const weight = (part: number) => AIMED[part]! * (raid.alert > 0 && part === PART.ruote ? 3 : 1);
  let left = roll(raid) * AIMED.reduce((sum, _, part) => sum + weight(part), 0);
  return AIMED.findIndex((_, part) => (left -= weight(part)) < 0);
}

function fly(raid: Raid, shot: Omit<Shot, 'id'>): void {
  raid.shots.push({ ...shot, id: raid.nextId++ });
  if (raid.shots.length > 8) raid.shots.shift();
}

const directionOf = (yaw: number, pitch: number): Point => [
  -Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
  -Math.cos(yaw) * Math.cos(pitch),
];

/** Chi guida spara dove guarda. Ogni colpo è un rivetto in meno per le riparazioni. */
function shoot(scene: Scene, { fire, yaw, pitch }: Trigger): void {
  const { raid, car } = scene;
  if (!fire) raid.dry = false;
  if (!fire || raid.trigger > 0 || !armed(raid)) return;
  if (car.rivets < 1) {
    if (!raid.dry) tell(raid, { type: 'noAmmo' });
    raid.dry = true;
    return;
  }
  const gun = working(car, 'mitragliatrice') ? REPEATER : RIVETER;
  car.rivets--;
  raid.trigger = gun.reload;
  const from = toWorld(car, MUZZLE) as Point;
  // Con il loro cavo addosso si spara a quello: è vicino, teso, e non serve prendere la mira.
  if (raid.grapple) {
    const [a, b] = endsOf(raid.car, car, raid.grapple.place);
    const to = a.map((v, i) => b[i]! + 0.35 * (v - b[i]!)) as unknown as Point;
    fly(raid, { mine: true, from, to, hit: true });
    raid.grapple.nicks += gun.bite;
    if (raid.grapple.nicks < CABLE_NICKS) return;
    raid.grapple = null;
    raid.grappleReload = GRAPPLE.reload;
    tell(raid, { type: 'cut', pole: false });
    return;
  }
  const direction = directionOf(yaw + spread(raid, gun.spread), pitch + spread(raid, gun.spread));
  const { along, part, place } = trace(raid.car, from, direction, raid.duck <= 0);
  const reach = Math.min(along, floorAt(scene.leg, from, direction));
  const hit = reach === along && along < gun.range;
  const to = from.map((v, i) => v + direction[i]! * reach) as unknown as Point;
  fly(raid, { mine: true, from, to, hit });
  if (!hit) return;
  provoke(raid);
  if (place >= 0) {
    const { state, part: index } = raid.car.extras[place]!;
    loosen(raid.car, place, LOOSEN.grip * gun.bite);
    state.health = Math.max(0.1, state.health - LOOSEN.health * gun.bite);
    raid.nerve -= 0.02 * gun.bite;
    tell(raid, { type: 'struck', part: index, broken: false });
  } else if (part < 0) {
    raid.duck = 2.6;
    raid.aimed = -1;
    raid.nerve -= GUNNER_NERVE * gun.bite;
    tell(raid, { type: 'ducked' });
  } else damage(raid, part, gun.bite);
}

const spread = (raid: Raid, width: number) => (roll(raid) - 0.5) * 2 * width;

/** Dove il colpo incontra la sabbia, al massimo della gittata. */
function floorAt(leg: Leg, from: Point, direction: Point): number {
  for (let t = 1; t < RIVETER.range; t += 1) {
    const [x, y, z] = from.map((v, i) => v + direction[i]! * t) as unknown as Point;
    if (y < groundHeight(leg, x, z)) return t;
  }
  return RIVETER.range;
}

function damage(raid: Raid, part: number, bite: number): void {
  const state = raid.car.parts[part]!;
  const [health, nerve] = HARM[part]!;
  const before = faultLevel(state.health);
  state.health = Math.max(0, state.health - health * bite);
  raid.nerve -= nerve * bite;
  if (part === PART.radiatore) raid.car.heat += 0.25 * bite;
  if (part === PART.serbatoio) raid.car.fuel = Math.max(0.05, raid.car.fuel - 0.12 * bite);
  if (part === PART.ruote) {
    raid.alert = 7;
    if (raid.car.flat < 0) raid.car.flat = 2 + Math.floor(2 * roll(raid));
    if (state.health <= 0) raid.car.lost = raid.car.flat;
  }
  const after = faultLevel(state.health);
  tell(raid, { type: 'struck', part, broken: after === 3 && before < 3 });
}

/**
 * L'accessorio che l'arpione prenderebbe adesso, -1 se non ce n'è a tiro: quello sotto il mirino,
 * altrimenti quello che vale di più. Chi guida ha già le mani occupate.
 */
export function prize({ car, raid }: Pick<Scene, 'car' | 'raid'>, yaw: number, pitch: number) {
  const from = toWorld(car, MUZZLE) as Point;
  const aimed = gearInSight(raid.car, from, directionOf(yaw, pitch));
  if (aimed >= 0) return aimed;
  let [best, most] = [-1, -1];
  raid.car.extras.forEach((gear, place) => {
    if (!gear) return;
    const spot = toWorld(raid.car, placePoint(raid.car, place));
    if (Math.hypot(...spot.map((v, i) => v - from[i]!)) > HARPOON.range) return;
    const value = partValue(gear.state, gear.part);
    if (value > most) [best, most] = [place, value];
  });
  return best;
}

/** L'arpione di chi guida: una pressione, e il verricello tira finché il pezzo si stacca. */
function grab(scene: Scene, { hook, yaw, pitch }: Trigger, dt: number): void {
  const { raid, car, career } = scene;
  const pressed = hook && !raid.hookHeld;
  raid.hookHeld = hook;
  if (!armed(raid)) {
    raid.hook = null;
    return;
  }
  if (!raid.hook) {
    // Un cavo per volta: col loro addosso, prima ci si libera.
    if (!pressed || raid.hookReload > 0 || raid.grapple) return;
    raid.hookReload = HARPOON.retry;
    const place = prize(scene, yaw, pitch);
    if (place < 0) {
      tell(raid, { type: 'missed', mine: true });
      return;
    }
    raid.aimed = -1;
    raid.hook = createCable(car, raid.car, place);
    tell(raid, { type: 'hooked', mine: true, part: raid.car.extras[place]!.part });
    provoke(raid);
    return;
  }
  const { place } = raid.hook;
  const gear = raid.car.extras[place]!;
  const fate = stepCable(car, raid.car, raid.hook, WINCHES.mine, dt);
  if (fate === 'holds') return;
  if (fate === 'torn') {
    raid.car.extras[place] = null;
    // Senza più niente addosso non hanno motivo di restare.
    raid.nerve = hasGear(raid.car) ? raid.nerve - 0.22 : 0;
    // Un collega derubato lo racconta in giro.
    if (raid.phase === 'race') career.reputation = Math.max(-100, career.reputation - 2);
    raid.reels.push({ mine: true, part: gear.part, state: gear.state, seconds: REEL_SECONDS });
  }
  raid.hook = null;
  raid.hookReload = HARPOON.reload;
}

/** L'arpione degli altri. Prima di lanciare mirano, e si sente. */
function snatch(scene: Scene, gap: number, dt: number): void {
  const { raid, car, leg } = scene;
  if (raid.grapple) {
    const { place } = raid.grapple;
    const gear = car.extras[place];
    const { tension } = raid.grapple;
    const fate = stepCable(raid.car, car, raid.grapple, WINCHES.theirs, dt, tension < 0.95);
    if (fate === 'holds') {
      if (!snagged(leg, endsOf(raid.car, car, place))) return;
      tell(raid, { type: 'cut', pole: true });
    } else if (fate === 'snapped') tell(raid, { type: 'snapped' });
    else if (fate === 'torn' && gear) {
      car.extras[place] = null;
      raid.reels.push({ mine: false, part: gear.part, state: gear.state, seconds: REEL_SECONDS });
    }
    raid.grapple = null;
    raid.grappleReload = GRAPPLE.reload;
    return;
  }
  if (raid.hook) return;
  if (raid.aimed >= 0) {
    raid.aimSeconds -= dt;
    const gear = car.extras[raid.aimed];
    if (!gear || gap > GRAPPLE.range + 5) raid.aimed = -1;
    if (raid.aimSeconds > 0 || raid.aimed < 0 || !gear) return;
    if (roll(raid) < GRAPPLE.skill) {
      raid.grapple = createCable(raid.car, car, raid.aimed);
      tell(raid, { type: 'hooked', mine: false, part: gear.part });
    } else {
      raid.grappleReload = GRAPPLE.reload * 0.6;
      tell(raid, { type: 'missed', mine: false });
    }
    raid.aimed = -1;
    return;
  }
  if (raid.grappleReload > 0 || gap > GRAPPLE.range || raid.duck > 0 || raid.seconds < 1) return;
  const place = coveted(car, raid.car);
  if (place < 0) return;
  raid.aimed = place;
  raid.aimSeconds = GRAPPLE.aim;
  tell(raid, { type: 'aiming', part: car.extras[place]!.part });
}

/** L'accessorio che fa più gola tra quelli a vista: conta il prezzo, e quanto già balla. */
function coveted(car: CarState, thief: CarState): number {
  const [, , z] = toModel(car, thief.position as [number, number, number]);
  let [best, score] = [-1, 0];
  car.extras.forEach((gear, place) => {
    if (!gear || (place === PLACE.sinistra && z > 1) || (place === PLACE.destra && z < -1)) return;
    const value = partValue(gear.state, gear.part) * (gear.grip < WOBBLY ? 1.6 : 1);
    if (value > score) [best, score] = [place, value];
  });
  return best;
}

/** I pezzi strappati risalgono il cavo e arrivano a chi ha tirato. */
function reel(scene: Scene, dt: number): void {
  const { raid } = scene;
  for (const piece of [...raid.reels]) {
    piece.seconds -= dt;
    if (piece.seconds > 0) continue;
    raid.reels.splice(raid.reels.indexOf(piece), 1);
    const { part, state } = piece;
    const stowed = piece.mine ? collect(scene, { part, state }, raid.car) : true;
    if (!piece.mine) raid.haul.push({ part, state });
    tell(raid, { type: 'torn', mine: piece.mine, part, stowed });
  }
}

/** Nel bagagliaio se c'è posto, altrimenti in mezzo alla strada, vicino a `from`. */
function collect(
  { raid, car, items, leg }: Scene,
  { part, state }: { part: number; state: Part },
  from: CarState,
): boolean {
  const boot = freeBoot(car, items);
  const [x, , z] = toWorld(from, [-2.6, 0, from === car ? 2 : 0]);
  const id = 1 + Math.max(0, ...items.map((item) => item.id));
  const place = { x, y: groundHeight(leg, x, z), z, yaw: 6 * roll(raid) };
  items.push({ id, part, state, ...place, holder: -1, boot });
  return boot >= 0;
}

/**
 * Che cosa colpisce un raggio sull'auto: il gruppo (indice), chi spara (-1) o la lamiera. Se in
 * mezzo c'è un accessorio, `place` dice quale. Prima i bersagli piccoli, poi la scatola.
 */
export function trace(
  car: CarState,
  from: Point,
  direction: Point,
  gunner: boolean,
): { along: number; part: number; place: number } {
  const a = toModel(car, from);
  const b = toModel(car, from.map((v, i) => v + direction[i]!) as unknown as Point);
  const d = b.map((v, i) => v - a[i]!) as unknown as Point;
  let best = { along: Infinity, part: -1, place: -1 };
  let score = 1;
  const consider = ([x, y, z]: Point, r: number, part: number, place = -1) => {
    const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
    const along = px * d[0] + py * d[1] + pz * d[2];
    if (along < 0.5) return;
    const off = Math.hypot(px - along * d[0], py - along * d[1], pz - along * d[2]) / r;
    if (off < score) [best, score] = [{ along, part, place }, off];
  };
  const [gx, gy, gz] = GUNNER[car.model];
  if (gunner) consider([gx, gy + GUNNER_HEIGHT * 0.7, gz], 0.42, -1);
  car.extras.forEach((gear, place) => {
    if (!gear) return;
    // Una portiera si colpisce dal suo lato, non attraverso l'auto.
    const [, , z] = placePoint(car, place);
    if (z * a[2] < 0) return;
    consider(placePoint(car, place), placeRadius(place) * 1.15, gear.part, place);
  });
  car.parts.forEach(({ missing }, part) => {
    if (missing || part === PART.carrozzeria) return;
    // Bersagli un po' generosi: si guida e si spara insieme.
    const { points, r } = slotOf(car.model, part, 0);
    for (const point of points) consider(point, r * 1.25, part);
  });
  if (best.along < Infinity) return best;
  const { front, rear } = MODELS[car.model].hull;
  const along = boxHit(a, d, [rear, 0.2, -0.95], [front, 1.5, 0.95]);
  return { along, part: PART.carrozzeria, place: -1 };
}

/** Distanza a cui un raggio entra in una scatola allineata agli assi. */
function boxHit(from: Point, direction: Point, low: Point, high: Point): number {
  let [near, far] = [0, Infinity];
  for (let i = 0; i < 3; i++) {
    const inv = 1 / (direction[i]! || 1e-9);
    const [p, q] = [(low[i]! - from[i]!) * inv, (high[i]! - from[i]!) * inv];
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
  }
  return near <= far ? near : Infinity;
}

const bestStored = (items: Item[]): Item | undefined =>
  items
    .filter((item) => item.boot >= 0)
    .sort((a, b) => partValue(b.state, b.part) - partValue(a.state, a.part))[0];

/** Riscossione coatta: l'accessorio migliore, o i crediti, o il bagagliaio, o metà dei rivetti. */
function rob({ raid, car, career, items }: Scene): void {
  const event = { type: 'robbed' as const, credits: 0, rivets: 0, part: -1 };
  const place = coveted(car, raid.car);
  const gear = car.extras[place];
  const stored = bestStored(items);
  if (gear) {
    event.part = gear.part;
    raid.haul.push(gear);
    car.extras[place] = null;
  } else if (career.credits >= raid.fee / 2) {
    event.credits = Math.min(raid.fee, career.credits);
    career.credits -= event.credits;
  } else if (stored) {
    event.part = stored.part;
    items.splice(items.indexOf(stored), 1);
  } else {
    // A chi non ha niente lasciano la mancia: hanno anche loro un cuore, da qualche parte.
    event.rivets = car.rivets > 7 ? Math.floor((car.rivets - 6) / 2) : -ALMS;
    car.rivets -= event.rivets;
  }
  enter(raid, 'leaving');
  tell(raid, event);
}

/** Ferma l'auto, ciò che è rimasto intero finisce sulla sabbia. Anche ciò che era nostro. */
function surrender({ raid, leg, items }: Scene): void {
  const { car } = raid;
  if (Math.hypot(...car.velocity) > 0.8 && raid.seconds < 6) return;
  const spots = [-1, 1].flatMap((side) =>
    [1.7, 0.6, -0.5, -1.6].flatMap((x) => [2, 3.3].map((out) => ({ x, z: side * out }))),
  );
  const place = (): { x: number; y: number; z: number } => {
    const [spot] = spots.splice(Math.floor(roll(raid) * spots.length), 1);
    const [x, , z] = toWorld(car, [spot!.x, 0, spot!.z + 0.3 * roll(raid)]);
    return { x, y: groundHeight(leg, x, z), z };
  };
  const drop = (part: number, state: Part) => {
    const id = 1 + Math.max(0, ...items.map((item) => item.id));
    const yaw = 6 * roll(raid);
    items.push({ id, part, state: { ...state }, yaw, holder: -1, boot: -1, ...place() });
  };
  const tank = car.parts[PART.serbatoio]!;
  const cash = tidy(50 + 90 * roll(raid));
  raid.loot.push({ kind: 'cassa', amount: cash, ...place() });
  raid.loot.push({ kind: 'rivetti', amount: 14 + Math.floor(11 * roll(raid)), ...place() });
  if (tank.health > 0)
    raid.loot.push({ kind: 'benzina', amount: Math.max(0.15, car.fuel / 2), ...place() });
  for (const { part, state } of raid.haul) drop(part, state);
  raid.haul = [];
  car.extras.forEach((gear, i) => {
    if (gear) drop(gear.part, gear.state);
    car.extras[i] = null;
  });
  car.parts
    .map((state, part) => ({ part, state, value: partValue(state, part) }))
    .filter(({ state }) => !state.missing && state.health > 0.05)
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_PARTS)
    .forEach(({ part, state }) => {
      drop(part, state);
      car.parts[part] = emptySlot();
    });
  car.flat = car.lost = -1;
}

/** Raccoglie una cosa da terra. La benzina vuole l'auto vicina. */
export function pickUp({ raid, car, career }: Scene, index: number): void {
  const loot = raid.loot[index];
  if (!loot || loot.amount <= 0) return;
  const { kind, amount } = loot;
  if (kind === 'benzina') {
    if (!fuelInReach(car, loot)) return;
    car.fuel = Math.min(1, car.fuel + amount);
  } else if (kind === 'rivetti') car.rivets += amount;
  else career.credits += amount;
  loot.amount = 0;
  tell(raid, { type: 'looted', kind, amount });
}

const JERRYCAN_REACH = 16;
export const fuelInReach = (car: CarState, { x, z }: Loot): boolean =>
  Math.hypot(car.position[0]! - x, car.position[2]! - z) < JERRYCAN_REACH;
