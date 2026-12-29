import { describe, expect, it } from 'vitest';
import { bump, toWorld } from '../sim/car.ts';
import { WINCHES, snagged, stepCable, createCable } from '../sim/cable.ts';
import { PLACE, gearIndex, placePoint, type GearName, type Place } from '../sim/gear.ts';
import {
  createLeg,
  groundHeight,
  obstaclesNear,
  roadCenter,
  roadOffset,
  roadSlope,
  type EncounterKind,
} from '../sim/leg.ts';
import { MODELS, MODEL_IDS } from '../sim/models.ts';
import { PART, PARTS, createPart } from '../sim/parts.ts';
import { MUZZLE, createRaid, trace, type HikerTruth, type RaidEvent } from '../sim/raid.ts';
import { slotOf } from '../sim/workshop.ts';
import {
  TICK_RATE,
  act,
  addPlayer,
  createWorld,
  idleInput,
  queueInput,
  reply,
  step,
  type PlayerInput,
  type World,
} from '../sim/world.ts';

/** Un'auto intera, con qualcuno al volante, ferma a `ahead` metri dal primo incontro. */
function approach(ahead: number, seed = 5, kind: EncounterKind = 'ambush') {
  const world = createWorld(seed);
  world.leg.encounters[0]!.kind = kind;
  world.raid = createRaid(world.leg, seed, 1);
  const player = addPlayer(world)!;
  world.driver = player.id;
  world.car.parts = PARTS.map(() => createPart(1, 0));
  world.car.engineOn = true;
  place(world, world.car, ahead, -1);
  let seq = 0;
  const run = (seconds: number, input: Partial<PlayerInput> = {}) => {
    for (let i = 0; i < seconds * TICK_RATE; i++) {
      queueInput(player, { ...idleInput(), ...input, seq: ++seq });
      step(world);
    }
  };
  return { world, player, run };
}

function place({ leg }: World, car: World['car'], ahead: number, side: number): void {
  const z = leg.encounters[0]!.z + ahead;
  const x = roadCenter(leg, z) + side;
  const yaw = Math.PI / 2 + Math.atan(roadSlope(leg, z));
  car.position = [x, groundHeight(leg, x, z) + 0.6, z];
  car.rotation = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
  car.velocity = [0, 0, 0];
  car.spin = [0, 0, 0];
}

/** Monta un accessorio su un'auto. */
function fit(car: World['car'], place: Place, name: GearName, fake = false): void {
  const state = { ...createPart(0.9, 0, fake), known: true };
  car.extras[PLACE[place]] = { part: gearIndex(name), state, grip: 1 };
}
const told = <T extends RaidEvent['type']>(world: World, type: T) =>
  world.raid.events
    .map(({ event }) => event)
    .filter((event): event is Extract<RaidEvent, { type: T }> => event.type === type);

/** Direzione dal tetto dell'auto di chi guida a un gruppo di quella dei predoni. */
function aimAt({ car, raid }: World, part: number): Partial<PlayerInput> {
  const from = toWorld(car, MUZZLE);
  const { points } = slotOf(raid.car.model, part, 0);
  const visible = points
    .map((point) => toWorld(raid.car, point))
    .map((p) => p.map((v, i) => v - from[i]!) as [number, number, number])
    .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]!;
  const [x, y, z] = visible;
  return { fire: true, aimYaw: Math.atan2(-x, -z), aimPitch: Math.atan2(y, Math.hypot(x, z)) };
}

/** Inseguimento già cominciato, auto affiancate e predoni che non sparano. */
function duel(seed = 5) {
  const scene = approach(-60, seed);
  const { world } = scene;
  place(world, world.raid.car, -60, 3.4);
  world.raid.phase = 'chase';
  world.raid.reload = world.raid.grappleReload = 1e6;
  world.car.extras.fill(null);
  world.raid.car.extras.fill(null);
  world.car.rivets = 40;
  return scene;
}

/** Predoni già battuti, bottino a terra. */
function victory(seed = 5) {
  const scene = duel(seed);
  scene.world.raid.nerve = 0;
  scene.run(3);
  expect(scene.world.raid.phase).toBe('beaten');
  return scene;
}

describe('incontri', () => {
  it('stanno a bordo strada, senza massi, lontano da partenza e arrivo', () => {
    const met = new Map<number, number>();
    const kinds = new Set<EncounterKind>();
    for (let seed = 1; seed <= 150; seed++) {
      const leg = createLeg(seed, seed % 2 === 0);
      if (seed % 2) expect(leg.encounters.map(({ kind }) => kind)).toEqual(['ambush']);
      else met.set(leg.encounters.length, 1 + (met.get(leg.encounters.length) ?? 0));
      for (const { kind, x, z } of leg.encounters) {
        kinds.add(kind);
        expect(Math.abs(roadOffset(leg, x, z))).toBeGreaterThan(4.5);
        expect(z).toBeGreaterThan(600);
        expect(z).toBeLessThan(leg.length - 600);
        for (const list of leg.buckets.values())
          for (const o of list)
            if (o.kind === 'rock' && Math.abs(o.z - z) < 20)
              expect(Math.abs(roadOffset(leg, o.x, o.z))).toBeGreaterThan(12);
      }
    }
    // Dal secondo viaggio la strada cambia: due incontri, uno, a volte nessuno.
    expect([...met.keys()].sort()).toEqual([0, 1, 2]);
    expect(kinds.size).toBe(4);
  });

  it('i predoni partono quando gli si passa accanto', () => {
    const { world, run } = approach(130);
    run(0.2);
    expect(world.raid.phase).toBe('waiting');
    place(world, world.car, 5, -1);
    run(0.1);
    expect(world.raid.phase).toBe('chase');
    expect(told(world, 'chase')[0]?.why).toBe('spotted');
  });

  it('chi spoglia il relitto sorvegliato sveglia i proprietari, chi passa no', () => {
    const { world, run } = approach(5, 5, 'guarded');
    const { x, z } = world.leg.encounters[0]!;
    Object.assign(world.items[0]!, { x, z, holder: -1, boot: -1 });
    run(0.2);
    expect(world.raid.phase).toBe('waiting');
    world.items[0]!.boot = 0;
    run(0.1);
    expect(told(world, 'chase')[0]?.why).toBe('took');
  });

  it('l’autostoppista parla solo a chi si ferma, e ogni risposta finisce in qualche modo', () => {
    const truths = new Set<HikerTruth>();
    for (let seed = 1; seed <= 40; seed++) {
      const { world, player, run } = approach(0, seed, 'hiker');
      run(1);
      const { talk } = world.raid;
      expect(talk?.options, `seme ${seed}`).toEqual(['ride', 'rivets', 'refuse']);
      const choice = seed % 3;
      const { rivets } = world.car;
      reply(world, player, choice, talk!.turn);
      const { truth } = told(world, 'hiker')[0]!;
      truths.add(truth);
      expect(world.raid.phase === 'chase').toBe(truth === 'bait');
      if (choice === 1) expect(world.car.rivets).toBeLessThan(rivets);
      reply(world, player, choice, talk!.turn);
      expect(told(world, 'hiker')).toHaveLength(1);
    }
    expect(truths.size).toBeGreaterThanOrEqual(4);
  });

  it('il rivale che arriva primo si porta via un cliente, il secondo no', () => {
    const { world, run } = approach(100, 5, 'rival');
    run(0.1);
    expect(world.raid.phase).toBe('race');
    const waiting = () => world.bazaar.clients.filter(({ gone }) => !gone).length;
    const before = waiting();
    world.raid.car.position[2] = 60;
    run(0.1);
    expect(waiting()).toBe(before - 1);
    expect(told(world, 'outsold')).toHaveLength(1);
  });

  it('finito un incontro si prepara il successivo', () => {
    const { world, run } = approach(5);
    const [first] = world.leg.encounters;
    world.leg.encounters.push({ ...first!, kind: 'hiker', z: first!.z - 900 });
    world.raid.phase = 'gone';
    run(0.1);
    expect(world.raid).toMatchObject({ index: 1, kind: 'hiker', phase: 'waiting' });
  });
});

describe('arpione', () => {
  /** Guarda un accessorio dell'altra auto. */
  const sight = ({ car, raid }: World, name: Place): Partial<PlayerInput> => {
    const from = toWorld(car, MUZZLE);
    const to = toWorld(raid.car, placePoint(raid.car, PLACE[name]));
    const [x, y, z] = to.map((v, i) => v - from[i]!) as [number, number, number];
    return { hook: true, aimYaw: Math.atan2(-x, -z), aimPitch: Math.atan2(y, Math.hypot(x, z)) };
  };

  it('aggancia un accessorio, lo strappa e lo porta nel bagagliaio', () => {
    const { world, run } = duel();
    fit(world.raid.car, 'sinistra', 'portiera');
    world.raid.car.extras[PLACE.sinistra]!.grip = 0.15;
    run(0.05, sight(world, 'sinistra'));
    expect(told(world, 'hooked')).toMatchObject([{ mine: true, part: gearIndex('portiera') }]);
    run(4);
    expect(told(world, 'torn')).toMatchObject([{ mine: true, stowed: true }]);
    expect(world.raid.car.extras[PLACE.sinistra]).toBeNull();
    const taken = world.items.filter(({ part }) => part === gearIndex('portiera'));
    expect(taken.filter(({ boot }) => boot >= 0)).toHaveLength(1);
  });

  it('a bagagliaio pieno il pezzo resta sulla strada', () => {
    const { world, run } = duel();
    world.items.slice(0, 4).forEach((item, i) => (item.boot = i));
    fit(world.raid.car, 'sinistra', 'portiera');
    world.raid.car.extras[PLACE.sinistra]!.grip = 0.15;
    run(0.05, sight(world, 'sinistra'));
    run(5);
    expect(told(world, 'torn')).toMatchObject([{ mine: true, stowed: false }]);
  });

  it('senza accessori non aggancia niente: i dieci gruppi non si strappano', () => {
    const { world, run } = duel();
    run(0.05, sight(world, 'sinistra'));
    expect(told(world, 'missed')).toHaveLength(1);
    expect(world.raid.hook).toBeNull();
    expect(world.raid.car.parts.every(({ missing }) => !missing)).toBe(true);
  });

  it('senza mirare prende il pezzo che vale di più, e basta una pressione', () => {
    const { world, run } = duel();
    fit(world.raid.car, 'sinistra', 'portiera');
    fit(world.raid.car, 'cofano', 'presa');
    run(0.05, { hook: true, aimYaw: Math.PI, aimPitch: 1 });
    run(0.1);
    expect(world.raid.hook?.place).toBe(PLACE.cofano);
  });

  it('chi si allontana strappa molto prima di chi resta incollato', () => {
    const { world } = duel();
    const { car, raid } = world;
    fit(raid.car, 'sinistra', 'blindata');
    const pull = (away: number, winch: 'mine' | 'theirs') => {
      // Restare incollati vuol dire lasciare il cavo molle.
      const glued = away === 0;
      raid.car.extras[PLACE.sinistra]!.grip = 1;
      const cable = createCable(car, raid.car, PLACE.sinistra);
      for (let i = 1; i <= 1500; i++) {
        if (glued) cable.rest = 30;
        raid.car.velocity = [away, 0, 0];
        raid.car.position[0]! += away / 60;
        car.velocity = [0, 0, 0];
        const fate = stepCable(car, raid.car, cable, WINCHES[winch], 1 / 60);
        if (fate !== 'holds') return { fate, seconds: i / 60 };
      }
      return { fate: 'holds', seconds: Infinity };
    };
    const glued = pull(0, 'mine');
    const away = pull(4, 'mine');
    expect([glued.fate, away.fate]).toEqual(['torn', 'torn']);
    expect(away.seconds).toBeLessThan(glued.seconds / 4);
    // Il loro è in comodato, e a tirare forte si spezza.
    expect(pull(4, 'theirs').fate).toBe('snapped');
  });

  it('il cavo tira le due auto con la stessa forza, e la leggera si sposta di più', () => {
    const { world } = duel();
    const { car, raid } = world;
    fit(raid.car, 'sinistra', 'blindata');
    car.model = 'cavalletta';
    raid.car.model = 'mulo';
    raid.car.position[0]! += 6;
    const cable = createCable(car, raid.car, PLACE.sinistra);
    for (let i = 0; i < 40; i++) stepCable(car, raid.car, cable, WINCHES.mine, 1 / 60);
    const [mine, theirs] = [car, raid.car].map(({ velocity }) => Math.hypot(...velocity));
    expect(mine).toBeGreaterThan(theirs! * 1.3);
  });

  it('un palo o un rivetto tagliano il loro cavo', () => {
    const { world, run } = duel();
    const { car, raid, leg } = world;
    fit(car, 'destra', 'blindata');
    raid.grapple = createCable(raid.car, car, PLACE.destra);
    // Non serve mirare: tre colpi bastano, ovunque si guardi.
    run(0.1, { fire: true, aimYaw: Math.PI });
    expect(raid.grapple).not.toBeNull();
    run(0.6, { fire: true, aimYaw: Math.PI });
    expect(told(world, 'cut')).toMatchObject([{ pole: false }]);
    let pole: { x: number; z: number } | null = null;
    obstaclesNear(leg, 900, (o) => {
      if (o.kind === 'pole') pole ??= o;
    });
    const { x: px, z: pz } = pole!;
    expect(snagged(leg, [[px - 3, 1, pz] as const, [px + 3, 1, pz] as const] as never)).toBe(true);
    expect(snagged(leg, [[px - 3, 1, pz] as const, [px - 1, 1, pz] as const] as never)).toBe(false);
  });

  it('i predoni strappano accessori e mai i gruppi, poi se ne vanno contenti', () => {
    const { world, run } = duel();
    const { car, raid } = world;
    fit(car, 'destra', 'portiera');
    fit(car, 'cofano', 'cofano');
    fit(car, 'dietro', 'paraurti');
    raid.grappleReload = 0;
    for (let i = 0; i < 90 && raid.phase === 'chase'; i++) {
      raid.close = 0;
      run(1);
    }
    expect(told(world, 'torn').some(({ mine }) => !mine)).toBe(true);
    expect(car.extras.filter(Boolean).length).toBeLessThan(3);
    expect(car.parts.every(({ missing }) => !missing)).toBe(true);
  });
});

describe('spari', () => {
  it('ogni gruppo è raggiungibile da una delle due fiancate, su ogni modello', () => {
    const { world } = duel();
    for (const model of MODEL_IDS) {
      world.raid.car.model = model;
      PARTS.forEach((_, part) => {
        if (part === PART.carrozzeria) return;
        const reached = slotOf(model, part, 0).points.some((point) =>
          [-6, 6].some((side) => {
            const from = toWorld(world.raid.car, [0, 1.5, side]);
            const to = toWorld(world.raid.car, point);
            const d = to.map((v, i) => v - from[i]!);
            const n = Math.hypot(...d);
            const ray = d.map((v) => v / n) as [number, number, number];
            return trace(world.raid.car, from as never, ray, false).part === part;
          }),
        );
        expect(reached, `${model}, ${PARTS[part]}`).toBe(true);
      });
    }
  });

  it('un colpo costa un rivetto e rovina ciò che si è mirato', () => {
    const { world, run } = duel();
    const before = world.raid.car.parts.map(({ health }) => health);
    run(0.1, aimAt(world, PART.ruote));
    expect(world.car.rivets).toBe(39);
    expect(told(world, 'struck')[0]?.part).toBe(PART.ruote);
    expect(world.raid.car.parts[PART.ruote]!.health).toBeLessThan(before[PART.ruote]!);
    expect(world.raid.alert).toBeGreaterThan(0);
  });

  it('una portiera para il colpo, una finta blindata no', () => {
    for (const fake of [false, true]) {
      const { world, run } = duel();
      fit(world.car, 'destra', 'blindata', fake);
      for (let i = 0; i < 12; i++) {
        world.raid.reload = world.raid.close = 0;
        world.raid.grappleReload = 1e6;
        run(0.2);
      }
      const [parried, hurt] = [told(world, 'shielded'), told(world, 'wounded')];
      if (fake) expect(parried).toHaveLength(0);
      else expect(parried.length).toBeGreaterThan(0);
      if (fake) expect(hurt.length).toBeGreaterThan(0);
    }
  });

  it('la mitragliatrice vera mangia rivetti, quella finta spara come sempre', () => {
    const [real, fake] = [false, true].map((flaw) => {
      const { world, run } = duel();
      fit(world.car, 'tetto', 'mitragliatrice', flaw);
      run(1, aimAt(world, PART.carrozzeria));
      return 40 - world.car.rivets;
    });
    expect(real).toBeGreaterThan(2 * fake!);
  });

  it('senza rivetti non si spara', () => {
    const { world, run } = duel();
    world.car.rivets = 0;
    run(1, aimAt(world, PART.motore));
    expect(told(world, 'noAmmo')).toHaveLength(1);
    expect(world.raid.shots).toHaveLength(0);
    expect(world.car.rivets).toBe(0);
  });

  it('i predoni rispondono al fuoco, ma lasciano arrivare all’età della ragione', () => {
    const { world, run } = duel();
    world.raid.reload = 0;
    for (let i = 0; i < 20; i++) {
      world.raid.close = 0;
      run(1);
    }
    expect(told(world, 'wounded').length).toBeGreaterThan(0);
    expect(world.car.parts[PART.motore]!.health).toBeGreaterThan(0);
  });
});

describe('bottino', () => {
  it('un pezzo distrutto non si raccoglie', () => {
    for (const part of [PART.motore, PART.ruote]) {
      const { world, run } = duel();
      world.raid.car.parts[part]!.health = 0;
      const kept = new Set(world.items);
      run(3);
      expect(told(world, 'beaten')[0]?.part).toBe(part);
      const dropped = world.items.filter((item) => !kept.has(item));
      expect(dropped.length).toBeGreaterThan(0);
      expect(dropped.length).toBeLessThanOrEqual(4);
      expect(dropped.some((item) => item.part === part)).toBe(false);
      expect(new Set(world.items.map(({ id }) => id)).size).toBe(world.items.length);
    }
  });

  it('cassa, rivetti e benzina si prendono a piedi e una volta sola', () => {
    const { world, player, run } = victory();
    world.driver = null;
    world.car.fuel = 0.2;
    const { credits } = world.career;
    const { rivets } = world.car;
    for (const loot of world.raid.loot) {
      const { amount } = loot;
      Object.assign(player, { x: loot.x - 1.2, y: loot.y + 1.6, z: loot.z, vx: 0, vz: 0 });
      player.input = { ...idleInput(), yaw: -Math.PI / 2, pitch: Math.atan2(-1.4, 1.2) };
      act(world, player, 'use');
      expect(loot.amount, loot.kind).toBe(0);
      act(world, player, 'use');
      if (loot.kind === 'cassa') expect(world.career.credits).toBe(credits + amount);
      if (loot.kind === 'rivetti') expect(world.car.rivets).toBe(rivets + amount);
      if (loot.kind === 'benzina') expect(world.car.fuel).toBeCloseTo(0.2 + amount, 5);
      if (player.id === world.driver) world.driver = null;
    }
    run(1);
  });

  it('i predoni battuti restituiscono ciò che hanno strappato', () => {
    const { world, run } = duel();
    world.raid.haul = [{ part: gearIndex('bara'), state: createPart(0.7, 0) }];
    world.raid.nerve = 0;
    run(3);
    expect(world.items.some(({ part }) => part === gearIndex('bara'))).toBe(true);
  });
});

describe('riscossione', () => {
  it('chi si ferma senza difendersi paga; chi non ha niente riceve la mancia', () => {
    const rich = duel();
    rich.world.career.credits = 1000;
    rich.run(6);
    expect(told(rich.world, 'robbed')[0]!.credits).toBeGreaterThan(0);
    expect(rich.world.career.credits).toBeLessThan(1000);
    const poor = duel();
    poor.world.career.credits = 0;
    poor.world.car.rivets = 2;
    poor.run(6);
    expect(poor.world.raid.phase).toBe('leaving');
    expect(poor.world.car.rivets).toBeGreaterThan(2);
  });
});

describe('urti tra auto', () => {
  it('conservano la quantità di moto e la più leggera ha la peggio', () => {
    const { world } = duel();
    const [mine, theirs] = [world.car, world.raid.car];
    mine.model = 'mulo';
    theirs.model = 'cavalletta';
    theirs.strain = mine.strain;
    theirs.parts = PARTS.map(() => createPart(1, 0));
    theirs.position = [mine.position[0]! + 1.5, mine.position[1]!, mine.position[2]!];
    mine.velocity = [9, 0, 0];
    const [m, n] = [MODELS.mulo.mass, MODELS.cavalletta.mass];
    const before = m * 9;
    const health = theirs.parts[PART.carrozzeria]!.health;
    expect(bump(mine, theirs)).toBeGreaterThan(0.3);
    expect(m * mine.velocity[0]! + n * theirs.velocity[0]!).toBeCloseTo(before, 3);
    const lost = [
      1 - mine.parts[PART.carrozzeria]!.health,
      health - theirs.parts[PART.carrozzeria]!.health,
    ];
    expect(lost[1]).toBeGreaterThan(lost[0]!);
    expect([...mine.position, ...theirs.position, ...theirs.spin].every(Number.isFinite)).toBe(
      true,
    );
  });
});
