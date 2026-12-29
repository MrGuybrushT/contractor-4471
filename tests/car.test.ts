import { describe, expect, it } from 'vitest';
import { createYard, mount } from '../sim/workshop.ts';
import { CLUMSY, autopilot } from '../sim/autopilot.ts';
import { PARKING } from '../sim/bazaar.ts';
import {
  START_RIVETS,
  createCar,
  forwardSpeed,
  startChance,
  stepCar,
  uprightness,
  wear,
  type CarInput,
  type CarState,
} from '../sim/car.ts';
import { createLeg, groundHeight, obstaclesNear, roadOffset } from '../sim/leg.ts';
import { MODELS, MODEL_IDS, type ModelId } from '../sim/models.ts';
import { PART, PARTS, createPart, emptySlot, type PartName } from '../sim/parts.ts';

/** Quante tratte provare: poche a ogni commit, 1.000 con `LEGS=1000`. */
const LEGS = Number(process.env.LEGS ?? 12);
const FIRST = Number(process.env.FIRST_LEG ?? 1);
const LIMIT_SECONDS = 900;

const idle: CarInput = { steer: 0, drive: 0, handbrake: false, repair: false, ignition: false };

function healthy(car: CarState): CarState {
  for (const part of car.parts) Object.assign(part, createPart(1, 0));
  return car;
}

function setup(seed = 3) {
  const leg = createLeg(seed);
  const car = healthy(createCar(leg, seed));
  car.engineOn = true;
  const run = (seconds: number, input: Partial<CarInput> = {}) => {
    for (let i = 0; i < seconds * 60; i++) stepCar(car, { ...idle, ...input }, leg);
  };
  return { leg, car, run };
}

function travel(seed: number, fix: (car: CarState) => CarState = (car) => car) {
  const leg = createLeg(seed);
  const car = fix(createCar(leg, seed));
  for (let tick = 0; tick < LIMIT_SECONDS * 60; tick++) {
    stepCar(car, autopilot(car, leg), leg);
    if (!car.position.every(Number.isFinite)) throw new Error(`Tratta ${seed}: stato non valido`);
    const [x, , z] = car.position as [number, number, number];
    const parked = Math.hypot(x - PARKING.x, z - PARKING.z) < PARKING.r;
    if (parked && Math.abs(forwardSpeed(car)) < 0.5) return tick / 60;
  }
  return null;
}

const last = (car: CarState) => car.events.map(({ event }) => event.type);

describe('tratte', () => {
  it(`sono tutte percorribili con un'auto sana (${LEGS} dal seme ${FIRST})`, () => {
    const blocked: number[] = [];
    for (let seed = FIRST; seed < FIRST + LEGS; seed++)
      if (travel(seed, healthy) === null) blocked.push(seed);
    expect(blocked).toEqual([]);
  }, 600_000);

  it.each(MODEL_IDS)(
    'si finiscono anche guidando male una %s con pezzi a caso',
    (model) => {
      for (let seed = 1; seed <= 3; seed++) {
        const leg = createLeg(seed);
        const car = createCar(leg, seed, 1, model);
        createYard(leg, car, seed).forEach((item) => {
          if (car.parts[item.part]?.missing) mount(car, item);
        });
        let ticks = 0;
        while (Math.hypot(car.position[0]! - PARKING.x, car.position[2]! - PARKING.z) > PARKING.r) {
          stepCar(car, autopilot(car, leg, CLUMSY), leg);
          expect(++ticks, `tratta ${seed}`).toBeLessThan(15 * 60 * 60);
        }
      }
    },
    60_000,
  );

  it('dipendono solo dal seme', () => {
    const [a, b] = [createLeg(42), createLeg(42)];
    expect(a).toEqual(b);
    expect(createLeg(43).waves).not.toEqual(a.waves);
  });

  it('lasciano sempre un passaggio di almeno 2,4 metri tra ostacolo e banchina', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const leg = createLeg(seed);
      for (let z = 60; z < leg.length; z += 16)
        obstaclesNear(leg, z, (o) => {
          const offset = Math.abs(roadOffset(leg, o.x, o.z));
          if (o.kind !== 'solid' && offset < 5) expect(offset - o.r + 5.5).toBeGreaterThan(2.4);
        });
    }
  });
});

describe('guida', () => {
  it('sta ferma quando non si tocca niente', () => {
    const { car, run } = setup();
    run(1);
    const [x, , z] = car.position as [number, number, number];
    run(5);
    expect(Math.hypot(car.position[0]! - x, car.position[2]! - z)).toBeLessThan(0.15);
    expect(uprightness(car)).toBeGreaterThan(0.95);
  });

  it('accelera, frena e fa retromarcia', () => {
    const { car, run } = setup();
    run(4, { drive: 1 });
    expect(forwardSpeed(car)).toBeGreaterThan(12);
    run(2.5, { drive: -1 });
    expect(forwardSpeed(car)).toBeLessThan(1);
    run(2, { drive: -1 });
    expect(forwardSpeed(car)).toBeLessThan(-1.5);
    expect(car.gear).toBe(-1);
  });

  it('gira dalla parte giusta', () => {
    for (const steer of [-1, 1]) {
      const { leg, car, run } = setup();
      const before = roadOffset(leg, car.position[0]!, car.position[2]!);
      run(1.5, { drive: 0.8, steer });
      // Si viaggia verso -Z: la destra è +X.
      const moved = roadOffset(leg, car.position[0]!, car.position[2]!) - before;
      expect(Math.sign(moved)).toBe(steer);
    }
  });

  it('dà lo stesso risultato ripetendo gli stessi comandi da una copia', () => {
    const { leg, car, run } = setup();
    run(3, { drive: 1, steer: 0.1 });
    const copy: CarState = JSON.parse(JSON.stringify(car));
    for (let i = 0; i < 600; i++) {
      const input = { ...idle, drive: 1, steer: Math.sin(i / 40) };
      stepCar(car, input, leg);
      stepCar(copy, input, leg);
    }
    expect(copy).toEqual(car);
  });

  it('capovolta si raddrizza tenendo premuto ripara', () => {
    const { leg, car, run } = setup();
    car.rotation = [1, 0, 0, 0];
    car.position[1] = groundHeight(leg, car.position[0]!, car.position[2]!) + 1;
    run(3);
    expect(uprightness(car)).toBeLessThan(0);
    run(4, { repair: true });
    expect(uprightness(car)).toBeGreaterThan(0.9);
    expect(last(car)).toContain('righted');
  });
});

describe('guasti', () => {
  const broken = (name: PartName, health = 0) => {
    const world = setup();
    world.car.parts[PART[name]]!.health = health;
    return world;
  };

  it('avvisa una volta per soglia', () => {
    const { car } = setup();
    for (let i = 0; i < 100; i++) wear(car, PART.freni, 0.08);
    const levels = car.events.flatMap(({ event }) => (event.type === 'fault' ? event.level : []));
    expect(levels).toEqual([1, 2, 3]);
  });

  it('ogni gruppo rotto cambia la guida', () => {
    const speed = (world: ReturnType<typeof setup>) => {
      world.run(5, { drive: 1 });
      return forwardSpeed(world.car);
    };
    const normal = speed(setup());
    expect(speed(broken('motore'))).toBeLessThan(1);
    expect(speed(broken('cambio'))).toBeLessThan(normal);

    const braking = (world: ReturnType<typeof setup>) => {
      world.run(4, { drive: 1 });
      const from = forwardSpeed(world.car);
      world.run(1, { drive: -1 });
      return from - forwardSpeed(world.car);
    };
    expect(braking(broken('freni'))).toBeLessThan(braking(setup()) * 0.6);

    const drift = broken('sterzo');
    drift.run(3, { drive: 1 });
    expect(Math.abs(drift.car.spin[1]!)).toBeGreaterThan(0.01);

    const hot = broken('radiatore');
    const cool = setup();
    for (const world of [hot, cool]) world.run(40, { drive: 0.6, handbrake: true });
    expect(hot.car.heat).toBeGreaterThan(cool.car.heat + 0.2);

    const leaking = broken('serbatoio');
    const start = leaking.car.fuel;
    leaking.run(20);
    expect(start - leaking.car.fuel).toBeGreaterThan(0.04);

    const dead = broken('batteria', 0.01);
    dead.run(20, { drive: 0.2 });
    expect(last(dead.car)).toContain('stall');

    const soft = broken('sospensioni');
    const firm = setup();
    for (const world of [soft, firm]) world.run(4);
    const travelOf = (car: CarState) => car.wheels.reduce((sum, w) => sum + w.compression / 4, 0);
    expect(travelOf(soft.car)).toBeGreaterThan(travelOf(firm.car) + 0.03);

    const { car } = setup();
    wear(car, PART.ruote, 8);
    expect(car.lost).toBe(car.flat);
    expect(car.lost).toBeGreaterThanOrEqual(0);
  });

  it('si rattoppa da fermi, il gruppo peggiore per primo, finché ci sono rivetti', () => {
    const { car, run } = broken('freni', 0.1);
    car.parts[PART.sterzo]!.health = 0.3;
    run(2.7, { repair: true });
    expect(car.parts[PART.freni]).toMatchObject({
      health: 0.55,
      fit: 0,
      patched: true,
      known: true,
    });
    expect(car.rivets).toBeLessThan(START_RIVETS);
    car.rivets = 0;
    run(6, { repair: true });
    expect(car.parts[PART.sterzo]!.health).toBeCloseTo(0.3, 2);
    expect(last(car)).toContain('noRivets');
  });

  it('senza rivetti e col motore fuso si riparte col fil di ferro', () => {
    const { car, run } = broken('motore');
    car.rivets = 0;
    run(1);
    expect(car.engineOn).toBe(false);
    run(8, { repair: true });
    expect(car.parts[PART.motore]!.health).toBeGreaterThan(0.25);
    expect(last(car)).toContain('wired');
    run(1);
    for (let i = 0; i < 40 && !car.engineOn; i++) {
      run(2, { drive: 1 });
      if (!car.engineOn) run(0.2);
    }
    expect(car.engineOn).toBe(true);
  });

  it('senza rivetti e senza benzina si recupera il fondo della tanica', () => {
    const { car, run } = setup();
    car.rivets = car.fuel = 0;
    run(8, { repair: true });
    expect(car.fuel).toBeGreaterThan(0.1);
    expect(last(car)).toContain('dregs');
  });

  it('il motore avvisa prima di fondere, e spento si raffredda in fretta', () => {
    const { car, run } = broken('radiatore');
    while (!car.hot) run(1, { drive: 1, handbrake: true });
    expect(car.parts[PART.motore]!.health).toBeGreaterThan(0.95);
    expect(last(car)).toContain('hot');
    car.engineOn = false;
    run(20);
    expect(car.heat).toBeLessThan(0.5);
  });

  it('ogni ripiego improvvisato si comporta come ciò che era', () => {
    const quirks = (name: PartName, play: (world: ReturnType<typeof setup>) => void) => {
      const world = setup();
      world.car.parts[PART[name]]!.fit = 2;
      play(world);
      return world.car.events.some(
        ({ event }) => event.type === 'quirk' && event.part === PART[name],
      );
    };
    expect(quirks('freni', (w) => (w.run(4, { drive: 1 }), w.run(0.5, { drive: -1 })))).toBe(true);
    expect(quirks('motore', (w) => w.run(60, { drive: 1, handbrake: true }))).toBe(true);
    expect(quirks('radiatore', (w) => w.run(120, { drive: 0.2, handbrake: true }))).toBe(true);
  });

  it('i catorci partono malconci ma in grado di partire', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const car = createCar(createLeg(seed), seed);
      expect(car.parts).toHaveLength(PARTS.length);
      expect(Math.min(...car.parts.map((p) => p.health))).toBeGreaterThan(0.29);
      expect(Math.min(...car.parts.map((p) => p.health))).toBeLessThan(0.53);
    }
  });
});

describe('modelli', () => {
  /** Metri fatti e benzina bevuta in 20 secondi a tavoletta sulla stessa strada, senza ostacoli. */
  const sprint = (model: ModelId) => {
    const leg = createLeg(3);
    leg.buckets.clear();
    const car = healthy(createCar(leg, 3, 1, model));
    car.engineOn = true;
    const { fuel, position } = structuredClone(car);
    for (let i = 0; i < 20 * 60; i++) stepCar(car, { ...autopilot(car, leg), drive: 1 }, leg);
    const metres = Math.hypot(car.position[0]! - position[0]!, car.position[2]! - position[2]!);
    return { metres, thirst: (fuel - car.fuel) / metres };
  };

  it('ciascuno ha il suo mestiere: la Cavalletta corre, il Mulo carica e beve', () => {
    const [vedova, cavalletta, mulo] = MODEL_IDS.map(sprint) as [Sprint, Sprint, Sprint];
    expect(cavalletta.metres).toBeGreaterThan(1.1 * vedova.metres);
    expect(mulo.metres).toBeLessThan(vedova.metres);
    expect(mulo.thirst).toBeGreaterThan(1.5 * vedova.thirst);
    const room = MODEL_IDS.map((id) => MODELS[id].boot.length);
    expect(room).toEqual([4, 1, 9]);
  });
  type Sprint = ReturnType<typeof sprint>;
});

describe('motore', () => {
  const off = () => {
    const world = setup();
    world.run(0.1, { ignition: true });
    return world;
  };

  it('si spegne con la chiave, smette di consumare e riparte premendo di nuovo', () => {
    const { car, run } = off();
    expect(car.engineOn).toBe(false);
    const { fuel, heat } = car;
    run(10);
    expect(car.fuel).toBe(fuel);
    expect(car.heat).toBeLessThan(heat);
    run(0.1, { ignition: true });
    run(1.5);
    expect(car.engineOn).toBe(true);
  });

  it('spento in corsa resta spento finché non si rilascia l’acceleratore', () => {
    const { car, run } = setup();
    run(3, { drive: 1 });
    run(0.1, { drive: 1, ignition: true });
    run(1, { drive: 1 });
    expect(car.engineOn).toBe(false);
    run(0.1);
    // In movimento riparte trascinato dalle ruote.
    run(0.1, { drive: 1 });
    expect(car.engineOn).toBe(true);
  });

  it('con batteria e motore malridotti è una scommessa, ma mai persa in partenza', () => {
    const { car, run } = off();
    expect(startChance(car)).toBe(1);
    car.parts[PART.batteria]!.health = 0.1;
    car.parts[PART.motore]!.health = 0.2;
    expect(startChance(car)).toBeLessThan(0.4);
    let tries = 0;
    while (!car.engineOn && tries < 100) {
      tries++;
      run(0.1, { ignition: true });
      run(1.6);
    }
    expect(tries).toBeGreaterThan(1);
    expect(tries).toBeLessThan(100);
  });

  it('non parte senza un pezzo indispensabile', () => {
    const { car, run } = off();
    car.parts[PART.motore] = emptySlot();
    run(3, { drive: 1 });
    expect(car.engineOn).toBe(false);
  });
});
