import { GARAGE, PARKING } from './bazaar.ts';
import {
  CENTER_HEIGHT,
  createCar,
  emit,
  forwardSpeed,
  stepCar,
  type CarInput,
  type CarState,
} from './car.ts';
import {
  createLeg,
  groundHeight,
  keepInside,
  obstaclesNear,
  roadCenter,
  yardZ,
  type Leg,
} from './leg.ts';
import { isGear } from './gear.ts';
import { MODELS, type ModelId } from './models.ts';
import { PARTS, emptySlot, type Part } from './parts.ts';
import {
  answerHiker,
  createRaid,
  dismiss,
  pickUp,
  present,
  stepRaid,
  type Raid,
  type Scene,
} from './raid.ts';
import {
  DEBT,
  MIN_RIVETS,
  charge,
  choose,
  createBazaar,
  createCareer,
  openBazaar,
  peopleOf,
  startTalk,
  takeLoan,
  type Bazaar,
  type Career,
  type Site,
} from './trade.ts';
import {
  BENCH_WORK,
  INSPECT_SECONDS,
  MOUNT_SECONDS,
  SCRAP_SECONDS,
  SIPHON_SECONDS,
  STOW_DISTANCE,
  UNMOUNT_SECONDS,
  aim,
  benchRepair,
  createYard,
  freeBoot,
  inHoseReach,
  mount,
  mountCost,
  mountGear,
  putDown,
  repairable,
  scrap,
  siphon,
  unmount,
  unmountGear,
  type Item,
  type Target,
} from './workshop.ts';
import { ENTRANCE } from './yard.ts';

export const TICK_RATE = 60;
export const MAX_PLAYERS = 8;

const EYE_HEIGHT = 1.62;
const BODY_RADIUS = 0.28;
const WALK_SPEED = 2.6;
const RUN_SPEED = 5.5;
const FLY_SPEED = 6;
const FLY_FAST_SPEED = 16;
const ACCELERATION = 14;
const MAX_ALTITUDE = 40;
const SKY_CHANGE_SECONDS = 8;
/** Comandi in attesa: pochi, altrimenti il ritardo si accumula. */
const MAX_QUEUE = 12;
const BOARDING_DISTANCE = 3.2;
/** Allontanandosi così tanto la conversazione finisce. */
const TALK_DISTANCE = 4.5;
const CAR_RADIUS = 0.85;
/** Ciò che sta entro questa distanza dal bazar resta lì quando si cambia auto. */
const BAZAAR_REACH = 45;
/** Dove finisce ciò che non sta nel bagagliaio nuovo: fuori dal garage, verso il bazar. */
const OVERFLOW = { x: -6.3, z: 0.4, gap: 0.8 };

export interface PlayerInput {
  /** Numero progressivo: torna al client per misurare il ritardo. */
  seq: number;
  /** Destra (+) e sinistra (-). */
  strafe: number;
  /** Avanti (+) e indietro (-). */
  forward: number;
  /** Su (+) e giù (-), solo in volo. */
  rise: number;
  yaw: number;
  pitch: number;
  run: boolean;
  fly: boolean;
  handbrake: boolean;
  repair: boolean;
  /** A piedi, tenuti premuti: lavorare su ciò che si guarda, esaminarlo. */
  use: boolean;
  inspect: boolean;
  /** Alla guida la chiave del motore; a piedi, tenuto premuto al banco, smantella. */
  switch: boolean;
  /** Alla guida: rivettatrice, e direzione della mira nel mondo. */
  fire: boolean;
  /** Alla guida: arpione. Premuto lancia, tenuto tira. */
  hook: boolean;
  aimYaw: number;
  aimPitch: number;
}

export type Action = 'use' | 'stow' | 'tow';

export interface Player {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Ultimo comando applicato e comandi ancora da applicare. */
  input: PlayerInput;
  queue: PlayerInput[];
  work: Work;
  /** Ultimo posto del bagagliaio da cui si è pescato: il prossimo sarà un altro. */
  drawer: number;
}

/** Lavoro in corso, tenendo premuto un tasto. */
export interface Work {
  kind: 'none' | 'mount' | 'unmount' | 'inspect' | 'repair' | 'scrap' | 'siphon';
  /** Pezzo dell'auto (indice) o oggetto (identificatore). */
  on: number;
  progress: number;
  /** Ogni lavoro vuole la sua pressione: finito uno, il tasto va rilasciato. */
  armed: boolean;
  /** Il tasto risulta premuto anche nei comandi, che arrivano dopo l'azione. */
  pressed: boolean;
  /** Tasto del banco ancora giù dopo un lavoro finito. */
  spent: boolean;
}

export interface World {
  tick: number;
  /** 0 = giorno, 1 = notte. */
  night: number;
  nightTarget: 0 | 1;
  players: Map<number, Player>;
  leg: Leg;
  /** Quante tratte si sono iniziate, compresa questa. */
  trip: number;
  car: CarState;
  /** Pezzi sparsi per l'officina. */
  items: Item[];
  /** Relitti già svuotati della benzina. */
  drained: number[];
  /** Chi è al volante. */
  driver: number | null;
  /** Secondi dalla partenza e stato d'arrivo. */
  elapsed: number;
  arrived: boolean;
  career: Career;
  /** Il bazar in fondo a questa tratta. */
  bazaar: Bazaar;
  /** Quello da cui si è partiti, finché non si arriva all'altro. */
  departure: Bazaar | null;
  raid: Raid;
}

export interface PlayerState {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  /** Oggetto in mano, 0 nessuno, e avanzamento del lavoro in corso. */
  held: number;
  work: Work['kind'];
  progress: number;
}

export interface Snapshot {
  tick: number;
  night: number;
  players: PlayerState[];
  /** Il client ricostruisce la tratta dal seme. */
  seed: number;
  trip: number;
  driver: number | null;
  elapsed: number;
  arrived: boolean;
  /** Stato completo e non arrotondato: il client lo usa per anticipare i passi successivi. */
  car: CarState;
  items: Item[];
  drained: number[];
  career: Career;
  bazaar: Bazaar;
  departure: Bazaar | null;
  raid: Raid;
}

export const idleInput = (): PlayerInput => ({
  seq: 0,
  strafe: 0,
  forward: 0,
  rise: 0,
  yaw: 0,
  pitch: 0,
  run: false,
  fly: false,
  handbrake: false,
  repair: false,
  use: false,
  inspect: false,
  switch: false,
  fire: false,
  hook: false,
  aimYaw: 0,
  aimPitch: 0,
});

export const carInput = (input: PlayerInput): CarInput => ({
  steer: input.strafe,
  drive: input.forward,
  handbrake: input.handbrake,
  repair: input.repair,
  ignition: input.switch,
});

export function createWorld(seed: number): World {
  const leg = createLeg(seed);
  const car = createCar(leg, seed);
  const career = createCareer();
  return {
    tick: 0,
    night: 0,
    nightTarget: 0,
    players: new Map(),
    leg,
    trip: 1,
    car,
    items: createYard(leg, car, seed),
    drained: [],
    driver: null,
    elapsed: 0,
    arrived: false,
    career,
    bazaar: createBazaar(seed, career),
    departure: null,
    raid: createRaid(leg, seed, 1),
  };
}

/** Il bazar in cui si può parlare con qualcuno: quello d'arrivo o quello appena lasciato. */
export function siteOf(
  { arrived, bazaar, departure }: Pick<Snapshot, 'arrived' | 'bazaar' | 'departure'>,
  leg: Leg,
): Site | null {
  if (arrived) return { bazaar, x: 0, y: 0, z: 0 };
  if (!departure || !leg.departure) return null;
  const { x, z } = leg.departure;
  return { bazaar: departure, x, y: groundHeight(leg, x, z), z };
}

const here = (world: World): Site | null => siteOf(world, world.leg);

/** Restituisce null se non c'è più posto. */
export function addPlayer(world: World): Player | null {
  let id = 0;
  while (world.players.has(id)) id++;
  if (id >= MAX_PLAYERS) return null;
  const player: Player = {
    id,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    input: idleInput(),
    queue: [],
    work: noWork(),
    drawer: -1,
  };
  world.players.set(id, player);
  if (atYard(world)) placeAtEntrance(world, player);
  else placeBesideCar(world, player);
  return player;
}

export function removePlayer(world: World, id: number): void {
  const player = world.players.get(id);
  if (player) letGo(world, player);
  world.players.delete(id);
  if (world.driver === id) world.driver = null;
  const bazaar = here(world)?.bazaar;
  if (bazaar?.talk?.player === id) bazaar.talk = null;
  if (world.raid.talk?.player === id) world.raid.talk = null;
}

export function queueInput(player: Player, input: PlayerInput): void {
  player.queue.push(input);
  if (player.queue.length > MAX_QUEUE) player.queue.splice(0, player.queue.length - MAX_QUEUE);
}

function placeBesideCar(world: World, player: Player): void {
  const { position, rotation } = world.car;
  const [qx, qy, qz, qw] = rotation as [number, number, number, number];
  // Lato guida: -Z dell'auto. I passeggeri di troppo si mettono in fila.
  const side = -1.7 - 0.8 * player.id;
  player.x = position[0]! + side * 2 * (qx * qz + qy * qw);
  player.z = position[2]! + side * (1 - 2 * (qx * qx + qy * qy));
  player.y = groundHeight(world.leg, player.x, player.z) + EYE_HEIGHT;
  player.vx = player.vy = player.vz = 0;
}

const noWork = (): Work => ({
  kind: 'none',
  on: 0,
  progress: 0,
  armed: false,
  pressed: false,
  spent: false,
});
/** Nessun lavoro, ma si ricorda quali tasti sono ancora giù. */
const keepKeys = ({ armed, pressed, spent }: Work): Work => ({
  ...noWork(),
  armed,
  pressed,
  spent,
});

/** L'auto è ancora in officina. */
function atYard({ car, leg }: World): boolean {
  return Math.abs(car.position[2]! - yardZ(leg)) < 8;
}

function placeAtEntrance(world: World, player: Player): void {
  const { leg } = world;
  const z = yardZ(leg) + ENTRANCE.z;
  player.x = roadCenter(leg, z) + ENTRANCE.x - 0.7 * player.id;
  player.z = z;
  player.y = groundHeight(leg, player.x, z) + EYE_HEIGHT;
  player.vx = player.vy = player.vz = 0;
}

export const heldBy = (items: Item[], id: number): Item | null =>
  items.find((item) => item.holder === id) ?? null;

const gazeOf = ({ x, y, z, input }: Player) => ({ x, y, z, yaw: input.yaw, pitch: input.pitch });

/** Che cosa sta guardando una persona a piedi. */
function targetOf(world: World, player: Player, held: Item | null): Target | null {
  const { car, leg, items } = world;
  const site = here(world);
  return aim(gazeOf(player), car, leg, items, held, site ? peopleOf(site) : [], world.raid.loot);
}

/** Posa ciò che si ha in mano, un passo più avanti. */
function letGo(world: World, player: Player): void {
  const held = heldBy(world.items, player.id);
  if (!held) return;
  const { yaw } = player.input;
  const [x, z] = [player.x - Math.sin(yaw) * 1.1, player.z - Math.cos(yaw) * 1.1];
  held.yaw = yaw;
  putDown(world.leg, world.car, held, x, z);
}

/** Pressione del tasto a piedi: prendere, posare, salire. Montare e smontare chiedono più tempo. */
function use(world: World, player: Player): void {
  const { car, items } = world;
  const held = heldBy(items, player.id);
  const target = targetOf(world, player, held);
  player.work = { ...noWork(), armed: true };
  if (target?.type === 'person') {
    startTalk(here(world)!.bazaar, world.career, car, player.id, target.role, target.index);
    player.work.armed = false;
    return;
  }
  if (target?.type === 'loot') {
    pickUp(sceneOf(world), target.index);
    player.work.armed = false;
    return;
  }
  // L'auto venduta non è più affare nostro. Il bagagliaio sì.
  if (
    world.bazaar.sold &&
    (target?.type === 'slot' || target?.type === 'gear' || target?.type === 'seat')
  )
    return;
  if (target?.type === 'slot' || target?.type === 'gear' || (!held && target?.type === 'wreck'))
    return;
  if (held && target?.type === 'boot') {
    held.boot = freeBoot(car, items);
    held.holder = -1;
    player.work.armed = false;
    emit(car, { type: 'stored', part: held.part });
  } else if (held) letGo(world, player);
  else if (target?.type === 'item') {
    target.item.holder = player.id;
    target.item.boot = -1;
    player.work.armed = false;
  } else if (world.driver === null && !world.bazaar.sold) {
    const [x, , z] = car.position as [number, number, number];
    const [dx, dz] = [x - player.x, z - player.z];
    const distance = Math.hypot(dx, dz);
    const { yaw } = player.input;
    const facing = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(0.1, distance);
    if (target || (distance < BOARDING_DISTANCE && facing > 0.5)) world.driver = player.id;
  }
}

/** Fa avanzare il lavoro finché si tiene premuto e si guarda la stessa cosa. */
function doWork(world: World, player: Player, dt: number): void {
  const { car, items } = world;
  const { input, work } = player;
  if (input.use) work.pressed = true;
  else if (work.pressed) work.armed = work.pressed = false;
  const held = heldBy(items, player.id);
  // Dopo un lavoro finito il tasto va rilasciato: un banco non deve mangiarsi tutto.
  if (!input.repair && !input.switch) work.spent = false;
  const atBench = !!held && !work.spent && (input.repair || input.switch);
  const idle = !input.inspect && !atBench && !(input.use && work.armed);
  if (idle) {
    if (work.kind !== 'none') player.work = keepKeys(work);
    return;
  }
  const target = targetOf(world, player, held);
  let kind: Work['kind'] = 'none';
  let on = 0;
  let seconds = 1;
  const item = held ?? (target?.type === 'item' ? target.item : null);
  // I pezzi montati si contano in negativo, per non confonderli con gli oggetti: prima i gruppi,
  // poi i posti degli accessori.
  const fixed =
    target?.type === 'slot'
      ? target.part
      : target?.type === 'gear'
        ? PARTS.length + target.place
        : -1;
  const seen = item?.state ?? (fixed >= 0 ? fixedAt(car, fixed).state : null);
  if (input.inspect && seen && !seen.known) {
    kind = 'inspect';
    on = item ? item.id : -1 - fixed;
    seconds = INSPECT_SECONDS;
  } else if (atBench) {
    if (target?.type === 'bench') {
      const { bench } = target;
      if (input.switch) [kind, seconds] = ['scrap', SCRAP_SECONDS];
      else if (repairable(held, bench)) [kind, seconds] = ['repair', BENCH_WORK[bench].seconds];
      on = held.id;
    }
  } else if (input.use && fixed >= 0 && !world.bazaar.sold) {
    kind = held ? 'mount' : 'unmount';
    on = fixed;
    seconds = held ? MOUNT_SECONDS[held.state.fit] : UNMOUNT_SECONDS;
  } else if (input.use && target?.type === 'wreck' && !held) {
    if (!world.drained.includes(target.index) && inHoseReach(world.leg, car, target.index))
      [kind, on, seconds] = ['siphon', target.index, SIPHON_SECONDS];
  }
  if (kind === 'none') {
    player.work = keepKeys(work);
    return;
  }
  const bench = target?.type === 'bench' ? target.bench : 'boot';
  const cost =
    kind === 'mount' ? mountCost(held!) : kind === 'repair' ? BENCH_WORK[bench].rivets : 0;
  if (car.rivets < cost) {
    emit(car, { type: 'noRivets' });
    player.work = { ...noWork(), spent: true };
    return;
  }
  const progress = work.kind === kind && work.on === on ? work.progress + dt / seconds : 0;
  player.work = { ...keepKeys(work), kind, on, progress };
  if (progress < 1) return;
  player.work = { ...noWork(), spent: atBench };
  if (kind === 'inspect') {
    const { part, state } = on < 0 ? fixedAt(car, -1 - on) : items.find(({ id }) => id === on)!;
    state.known = true;
    emit(car, { type: 'inspected', part });
  } else if (kind === 'mount') {
    const { part } = held!;
    const before = isGear(part) ? null : mount(car, held!);
    const old = isGear(part)
      ? mountGear(car, held!, on - PARTS.length)
      : before && { part, state: before };
    // Il pezzo vecchio resta in mano al posto di quello nuovo.
    if (old) Object.assign(held!, old);
    else items.splice(items.indexOf(held!), 1);
  } else if (kind === 'siphon') {
    world.drained.push(on);
    siphon(car);
  } else if (kind === 'repair') benchRepair(car, held!, bench);
  else if (kind === 'scrap') scrap(car, items, held!, bench);
  else {
    const id = nextId(items);
    const removed =
      on < PARTS.length
        ? { part: on, state: unmount(car, on) }
        : unmountGear(car, on - PARTS.length);
    items.push({ ...lying, id, ...removed, holder: player.id });
  }
}

/** Ciò che è montato in un posto: un gruppo o, dopo il decimo, un accessorio. */
function fixedAt(car: CarState, index: number): { part: number; state: Part } {
  if (index < PARTS.length) return { part: index, state: car.parts[index]! };
  return car.extras[index - PARTS.length] ?? { part: index, state: emptySlot() };
}

export function act(world: World, player: Player, action: Action): void {
  if (action === 'tow') {
    tow(world);
    return;
  }
  if (action === 'stow') {
    if (world.driver !== player.id) stow(world, player);
    return;
  }
  if (world.driver === player.id) {
    world.driver = null;
    placeBesideCar(world, player);
  } else use(world, player);
}

/**
 * Un tasto solo per il bagagliaio, da qualunque punto vicino all'auto: con un pezzo in mano o sotto
 * gli occhi lo carica, a mani vuote tira fuori il prossimo.
 */
function stow(world: World, player: Player): void {
  const { car, items } = world;
  const [x, , z] = car.position as [number, number, number];
  if (Math.hypot(player.x - x, player.z - z) > STOW_DISTANCE) return;
  const held = heldBy(items, player.id);
  const target = held ? null : targetOf(world, player, null);
  const loose = held ?? (target?.type === 'item' && target.item.boot < 0 ? target.item : null);
  player.work = noWork();
  if (!loose) {
    const { length } = MODELS[car.model].boot;
    const next = (slot: number) => (slot - player.drawer - 1 + 2 * length) % length;
    const [stored] = items
      .filter((item) => item.boot >= 0)
      .sort((a, b) => next(a.boot) - next(b.boot));
    if (!stored) return;
    player.drawer = stored.boot;
    Object.assign(stored, { holder: player.id, boot: -1 });
    return;
  }
  const slot = freeBoot(car, items);
  if (slot < 0) {
    emit(car, { type: 'bootFull' });
    return;
  }
  Object.assign(loose, { holder: -1, boot: slot });
  emit(car, { type: 'stored', part: loose.part });
}

/** Si apre il bazar in fondo alla tratta. Quello di partenza ormai è lontano. */
function arrive(world: World): void {
  world.arrived = true;
  world.departure = null;
  dismiss(world.raid, world.career);
  openBazaar(world.bazaar, world.career);
}

/** Il carro attrezzi dell'Ufficio porta al bazar qualunque cosa. Costa, ma arriva sempre. */
function tow(world: World): void {
  const { car, leg, career, bazaar } = world;
  if (world.arrived) return;
  charge(career, DEBT.tow);
  const { x, z } = PARKING;
  const yaw = Math.PI / 2;
  Object.assign(car, {
    position: [x, groundHeight(leg, x, z) + CENTER_HEIGHT + 0.1, z],
    rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)],
    velocity: [0, 0, 0],
    spin: [0, 0, 0],
    engineOn: false,
    cranking: 0,
    repair: 0,
  });
  world.driver = null;
  for (const player of world.players.values()) {
    player.queue.length = 0;
    player.work = noWork();
    placeBesideCar(world, player);
  }
  bazaar.towed = true;
  arrive(world);
}

/**
 * Sceglie una risposta nella conversazione in corso. `turn` è la battuta a cui si risponde: un tasto
 * premuto due volte non deve rispondere anche a quella dopo.
 */
export function reply(world: World, player: Player, option: number, turn: number): void {
  const { career, car, items, raid } = world;
  if (raid.talk?.player === player.id && raid.talk.turn === turn) {
    answerHiker(sceneOf(world), option);
    return;
  }
  const bazaar = here(world)?.bazaar;
  if (!bazaar || bazaar.talk?.player !== player.id || bazaar.talk.turn !== turn) return;
  const outcome = choose(bazaar, career, car, option);
  if (outcome?.type === 'sold') car.engineOn = false;
  if (outcome?.type === 'spare') {
    const { part, state } = outcome.spare;
    const item: Item = { ...lying, id: nextId(items), part, state, holder: player.id };
    // Mani già piene: il ricambio si posa ai piedi di chi l'ha comprato.
    if (heldBy(items, player.id)) putDown(world.leg, car, item, player.x, player.z);
    items.push(item);
  }
  if (outcome?.type !== 'wreck') return;
  if (outcome.loan) takeLoan(career);
  startLeg(world, outcome);
}

const lying = { x: 0, y: 0, z: 0, yaw: 0, holder: -1, boot: -1 };
const nextId = (items: Item[]) => 1 + Math.max(0, ...items.map((item) => item.id));

/**
 * Altra tratta e altro rottame: il seme nuovo discende dal vecchio. La tratta comincia dal bazar in
 * cui ci si trova: persone e pezzi lì attorno restano dove sono, e il rottame aspetta nel garage.
 */
function startLeg(world: World, wreck: { model: ModelId; missing: number }): void {
  const seed = (world.leg.seed * 48271 + 11) % 2147483647;
  const leg = createLeg(seed, true);
  const before = world.leg;
  const { x: dx, z: dz } = leg.departure!;
  const nearby = ({ x, z }: { x: number; z: number }) => Math.hypot(x, z) < BAZAAR_REACH;
  const kept = world.items.filter((item) => item.boot >= 0 || item.holder >= 0 || nearby(item));
  world.leg = leg;
  const { rivets } = world.car;
  const met = world.bazaar.clients.map(({ id }) => id);
  world.trip++;
  world.car = createCar(leg, seed, world.trip, wreck.model);
  world.car.rivets = Math.max(MIN_RIVETS, rivets);
  world.items = createYard(leg, world.car, seed, wreck.missing, true);
  let left = 0;
  for (const item of kept) {
    if (item.boot >= MODELS[wreck.model].boot.length) {
      const x = GARAGE.x + dx + OVERFLOW.x;
      const z = GARAGE.z + dz + OVERFLOW.z + OVERFLOW.gap * left++;
      Object.assign(item, { x, z, y: groundHeight(leg, x, z), boot: -1 });
    } else if (item.boot < 0) {
      // L'altezza sopra il terreno resta: un pezzo sul banco sta sul banco.
      const [x, z] = [item.x + dx, item.z + dz];
      const raised = Math.max(0, item.y - groundHeight(before, item.x, item.z));
      Object.assign(item, { x, z, y: groundHeight(leg, x, z) + (raised > 0.4 ? raised : 0) });
    }
    item.id = nextId(world.items);
    world.items.push(item);
  }
  world.departure = world.bazaar;
  world.departure.talk = null;
  // Mai gli stessi clienti due volte di fila.
  world.bazaar = createBazaar(seed, world.career, met);
  world.raid = createRaid(leg, seed, world.trip);
  world.drained = [];
  world.elapsed = 0;
  world.arrived = false;
  world.driver = null;
  for (const player of world.players.values()) {
    player.queue.length = 0;
    player.work = noWork();
    if (nearby(player)) {
      player.x += dx;
      player.z += dz;
      player.y = groundHeight(leg, player.x, player.z) + EYE_HEIGHT;
    } else placeAtEntrance(world, player);
  }
}

export function toggleSky(world: World): void {
  world.nightTarget = world.nightTarget ? 0 : 1;
}

export function step(world: World, dt = 1 / TICK_RATE): void {
  world.tick++;
  const change = dt / SKY_CHANGE_SECONDS;
  world.night = world.nightTarget
    ? Math.min(1, world.night + change)
    : Math.max(0, world.night - change);
  for (const player of world.players.values()) {
    if (player.id === world.driver) drive(world, player);
    else {
      // A piedi conta solo il comando più recente: una coda sarebbe ritardo puro.
      if (player.queue.length > 2) player.queue.splice(0, player.queue.length - 1);
      player.input = player.queue.shift() ?? player.input;
      movePlayer(world, player, dt);
      doWork(world, player, dt);
    }
  }
  world.car.load = world.items.filter((item) => item.boot >= 0).length;
  if (world.driver === null) {
    stepCar(world.car, PARKED, world.leg);
    if (world.players.size) stepRaid(sceneOf(world), null, dt);
  }
  endTalk(world);
}

/** Chi se ne va a metà frase ha finito di parlare. */
function endTalk(world: World): void {
  const { players } = world;
  const site = here(world);
  const talk = site?.bazaar.talk;
  if (!talk) return;
  const player = players.get(talk.player);
  const other = peopleOf(site).find((p) => p.role === talk.role && p.index === talk.index);
  const near =
    player && other && Math.hypot(player.x - other.x, player.z - other.z) < TALK_DISTANCE;
  if (!near) site.bazaar.talk = null;
}

const PARKED: CarInput = {
  steer: 0,
  drive: 0,
  handbrake: true,
  repair: false,
  ignition: false,
};

/**
 * L'auto avanza di un passo per ogni comando ricevuto da chi guida, non per ogni passo del server.
 * Così i passi anticipati dal client sono gli stessi, e se il browser va in pausa l'auto lo aspetta.
 */
function drive(world: World, player: Player): void {
  const { car, leg } = world;
  const steps = Math.min(player.queue.length, player.queue.length > 1 ? 2 : 1);
  for (let i = 0; i < steps; i++) {
    player.input = player.queue.shift()!;
    stepCar(car, carInput(player.input), leg);
    const { fire, hook, aimYaw, aimPitch } = player.input;
    // Anche i predoni aspettano, se il browser va in pausa.
    stepRaid(sceneOf(world), { fire, hook, yaw: aimYaw, pitch: aimPitch }, 1 / TICK_RATE);
    if (!world.arrived) world.elapsed += 1 / TICK_RATE;
  }
  const [x, y, z] = car.position as [number, number, number];
  Object.assign(player, { x, y: y + 0.75, z });
  const parked = Math.hypot(x - PARKING.x, z - PARKING.z) < PARKING.r;
  if (!parked || world.arrived || Math.abs(forwardSpeed(car)) >= 0.5) return;
  arrive(world);
}

function movePlayer(world: World, p: Player, dt: number): void {
  const { strafe, forward, rise, yaw, pitch, run, fly } = p.input;
  // Le diagonali non devono essere più veloci.
  const scale = 1 / Math.max(1, Math.hypot(strafe, forward, fly ? rise : 0));
  const speed = fly ? (run ? FLY_FAST_SPEED : FLY_SPEED) : run ? RUN_SPEED : WALK_SPEED;
  const ahead = forward * (fly ? Math.cos(pitch) : 1);
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const blend = 1 - Math.exp(-ACCELERATION * dt);
  p.vx += ((strafe * cos - ahead * sin) * speed * scale - p.vx) * blend;
  p.vz += ((-strafe * sin - ahead * cos) * speed * scale - p.vz) * blend;
  p.x += p.vx * dt;
  p.z += p.vz * dt;

  if (!fly) pushOutOfObstacles(world, p);
  const inside = [p.x, 0, p.z];
  if (keepInside(world.leg, inside)) [p.x, , p.z] = inside as [number, number, number];

  const ground = groundHeight(world.leg, p.x, p.z);
  if (fly) {
    p.vy += ((rise + forward * Math.sin(pitch)) * speed * scale - p.vy) * blend;
    p.y = Math.min(MAX_ALTITUDE, Math.max(ground + 0.25, p.y + p.vy * dt));
  } else {
    p.vy = 0;
    // Si torna a terra in modo graduale quando si smette di volare.
    p.y += (ground + EYE_HEIGHT - p.y) * blend;
  }
}

function pushOutOfObstacles(world: World, p: Player): void {
  obstaclesNear(world.leg, p.z, (o) => pushOut(p, o.x, o.z, o.r));
  pushOutOfCar(p, world.car);
  if (present(world.raid)) pushOutOfCar(p, world.raid.car);
}

function pushOutOfCar(p: Player, { model, position, rotation }: CarState): void {
  const [qx, qy, qz, qw] = rotation as [number, number, number, number];
  const fx = 1 - 2 * (qy * qy + qz * qz);
  const fz = 2 * (qx * qz - qy * qw);
  for (const offset of MODELS[model].circles)
    pushOut(p, position[0]! + offset * fx, position[2]! + offset * fz, CAR_RADIUS);
}

const sceneOf = ({ raid, car, leg, career, items, bazaar, driver }: World): Scene => ({
  raid,
  car,
  leg,
  career,
  items,
  bazaar,
  driver,
});

function pushOut(p: Player, x: number, z: number, r: number): void {
  const dx = p.x - x;
  const dz = p.z - z;
  const min = r + BODY_RADIUS;
  const d = Math.hypot(dx, dz);
  if (d >= min) return;
  if (d < 1e-6) p.x = x + min;
  else {
    p.x = x + (dx / d) * min;
    p.z = z + (dz / d) * min;
  }
}

const round = (v: number) => Math.round(v * 1000) / 1000;

export function snapshot(world: World): Snapshot {
  return {
    tick: world.tick,
    night: round(world.night),
    players: [...world.players.values()].map((p) => ({
      id: p.id,
      x: round(p.x),
      y: round(p.y),
      z: round(p.z),
      yaw: round(p.input.yaw),
      pitch: round(p.input.pitch),
      held: heldBy(world.items, p.id)?.id ?? 0,
      work: p.work.kind,
      progress: round(p.work.progress),
    })),
    seed: world.leg.seed,
    trip: world.trip,
    driver: world.driver,
    elapsed: round(world.elapsed),
    arrived: world.arrived,
    car: world.car,
    items: world.items,
    drained: world.drained,
    career: world.career,
    bazaar: world.bazaar,
    departure: world.departure,
    raid: world.raid,
  };
}
