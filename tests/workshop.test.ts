import { describe, expect, it } from 'vitest';
import { autopilot } from '../sim/autopilot.ts';
import { PARKING } from '../sim/bazaar.ts';
import { firstMissing, forwardSpeed, stepCar, toWorld, uprightness } from '../sim/car.ts';
import { MODELS } from '../sim/models.ts';
import { FIT_RIVETS, PART, PARTS, createPart } from '../sim/parts.ts';
import {
  TICK_RATE,
  act,
  addPlayer,
  createWorld,
  heldBy,
  idleInput,
  step,
  type PlayerInput,
} from '../sim/world.ts';
import { groundHeight, roadOffset, yardZ } from '../sim/leg.ts';
import {
  aim,
  freeBoot,
  itemPlace,
  itemSize,
  mount,
  scrap,
  scrapValue,
  slotOf,
  type Item,
} from '../sim/workshop.ts';
import { BENCH_HEIGHT, VISE } from '../sim/yard.ts';

const WRECKS = Number(process.env.WRECKS ?? 12);
const FIRST = Number(process.env.FIRST_WRECK ?? 1);

function visit(seed = 5) {
  const world = createWorld(seed);
  const player = addPlayer(world)!;
  /** Fermo dov'è, per qualche secondo. */
  const run = (seconds: number, input: Partial<PlayerInput> = {}) => {
    const { x, y, z } = player;
    player.input = { ...player.input, use: false, inspect: false, ...input };
    for (let i = 0; i < seconds * TICK_RATE; i++) {
      Object.assign(player, { x, y, z });
      step(world);
    }
  };
  /** Si mette a un metro e mezzo dal punto, da fuori dell'auto, e lo guarda. */
  const lookAt = ([x, y, z]: readonly [number, number, number]) => {
    const side = Math.sign(x - world.car.position[0]!) || -1;
    Object.assign(player, { x: x + side * 1.4, z, y: y + 0.6, vx: 0, vz: 0 });
    player.input = { ...idleInput(), yaw: (side * Math.PI) / 2, pitch: Math.atan2(-0.6, 1.4) };
  };
  const lookAtItem = (item: Item) => lookAt([item.x, item.y + itemSize(item.part)[0], item.z]);
  const lookAtSlot = (part: number, fit: 0 | 1 | 2 = 0) =>
    lookAt(toWorld(world.car, slotOf('vedova', part, fit).points[0]!));
  /** Una pressione del tasto, tenuta per qualche secondo senza muoversi. */
  const press = (seconds: number) => {
    act(world, player, 'use');
    // L'azione scavalca i comandi già in viaggio, che non sanno ancora del tasto.
    run(2 / TICK_RATE);
    run(seconds, { use: true });
    run(1 / TICK_RATE);
  };
  return { world, player, run, lookAt, lookAtItem, lookAtSlot, press };
}

describe('officina', () => {
  it('ha sempre un pezzo sano per ogni posto vuoto', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { car, items } = createWorld(seed);
      const missing = car.parts.flatMap((part, i) => (part.missing ? [i] : []));
      expect(missing).toHaveLength(5);
      for (const part of missing)
        expect(
          items.some((i) => i.part === part && i.state.health > 0.6 && !i.state.flaw),
          `seme ${seed}: ${PARTS[part]}`,
        ).toBe(true);
    }
  });

  it('non lancia l’auto in aria quando ritrova le ruote', () => {
    const { world, run } = visit();
    const { car } = world;
    car.parts[PART.ruote] = { ...createPart(0, 0), missing: true };
    run(3);
    const low = car.position[1]!;
    const wheels = { part: PART.ruote, state: createPart(0.9, 0), id: 99 } as Item;
    mount(car, wheels);
    let top = 0;
    for (let i = 0; i < 180; i++) {
      step(world);
      top = Math.max(top, car.position[1]!);
    }
    expect(car.position[1]! - low).toBeGreaterThan(0.1);
    expect(top - low).toBeLessThan(0.45);
    expect(uprightness(car)).toBeGreaterThan(0.98);
  });

  it('si prende un pezzo, lo si monta tenendo premuto, si paga in rivetti', () => {
    const { world, player, lookAtItem, lookAtSlot, press } = visit();
    const { car, items } = world;
    const item = items.find((i) => car.parts[i.part]!.missing && i.state.fit > 0)!;
    lookAtItem(item);
    press(0.1);
    expect(heldBy(items, player.id)).toBe(item);
    const { rivets } = car;
    lookAtSlot(item.part, item.state.fit);
    press(0.3);
    expect(car.parts[item.part]!.missing).toBe(true);
    press(2);
    expect(car.parts[item.part]).toMatchObject({ missing: false, fit: item.state.fit });
    expect(car.rivets).toBe(rivets - FIT_RIVETS[item.state.fit]);
    expect(items).not.toContain(item);
    expect(heldBy(items, player.id)).toBeNull();
  });

  it('smonta un pezzo e lo posa raggiungibile, anche mirando sotto l’auto', () => {
    const { world, player, lookAtSlot, press } = visit();
    const part = world.car.parts.findIndex((p) => !p.missing);
    lookAtSlot(part, world.car.parts[part]!.fit);
    press(2);
    expect(world.car.parts[part]!.missing).toBe(true);
    const held = heldBy(world.items, player.id)!;
    expect(held.part).toBe(part);
    const [x, , z] = world.car.position as [number, number, number];
    Object.assign(player, { x: x - 1.2, z });
    player.input = { ...idleInput(), yaw: -Math.PI / 2, pitch: 1.4 };
    act(world, player, 'use');
    expect(held.holder).toBe(-1);
    expect(Math.abs(held.x - x)).toBeGreaterThan(1.2);
  });

  it('montando su un posto occupato si resta col pezzo vecchio in mano', () => {
    const { world, player, lookAtSlot, press } = visit();
    const { car, items } = world;
    const old = createPart(0.4, 0);
    car.parts[PART.batteria] = old;
    items[0] = { ...items[0]!, part: PART.batteria, state: createPart(0.9, 1), holder: player.id };
    lookAtSlot(PART.batteria);
    press(4);
    expect(car.parts[PART.batteria]!.health).toBeCloseTo(0.9, 2);
    expect(heldBy(items, player.id)!.state).toBe(old);
  });

  it('esaminando si scoprono stato e difetti', () => {
    const { world, player, lookAtItem, run } = visit();
    const [item] = world.items as [Item];
    lookAtItem(item);
    const { x, y, z, input } = player;
    expect(aim({ x, y, z, ...input }, world.car, world.leg, world.items, null)).toMatchObject({
      item,
    });
    run(0.5, { inspect: true });
    expect(item.state.known).toBe(false);
    run(1, { inspect: true });
    expect(item.state.known).toBe(true);
  });

  /** Un pezzo già in mano, davanti al banco dell'officina o a quello del bagagliaio. */
  const atBench = (bench: 'yard' | 'boot', part: Item['part'], state: Item['state']) => {
    const place = visit();
    const { world, player, lookAt } = place;
    const item = { ...world.items[0]!, part, state, holder: player.id };
    world.items[0] = item;
    const { car, leg } = world;
    if (bench === 'boot') lookAt(toWorld(car, MODELS.vedova.bench));
    else {
      const z = yardZ(leg) + VISE.z;
      const y = groundHeight(leg, VISE.x, z) + BENCH_HEIGHT;
      Object.assign(player, { x: VISE.x + 1.2, z, y: y + 0.7 });
      player.input = { ...idleInput(), yaw: Math.PI / 2, pitch: -0.5 };
    }
    return { ...place, item };
  };

  it('al banco si ripara il pezzo in mano: in officina meglio che nel bagagliaio', () => {
    const results = (['yard', 'boot'] as const).map((bench) => {
      const state = { ...createPart(0.2, 1, true), known: true };
      const { world, item, run } = atBench(bench, PART.radiatore, state);
      const { rivets } = world.car;
      run(4, { repair: true });
      return { ...item.state, spent: rivets - world.car.rivets };
    });
    expect(results[0]).toMatchObject({ health: 0.9, flaw: false, spent: 4 });
    expect(results[1]).toMatchObject({ health: 0.75, flaw: true, spent: 5 });
  });

  it('si smantella in rivetti anche a bagagliaio pieno', () => {
    const { world, item, run } = atBench('boot', PART.freni, createPart(0.9, 0));
    [1, 2, 3, 4].forEach((i) => (world.items[i]!.boot = i - 1));
    expect(freeBoot(world.car, world.items)).toBe(-1);
    const { rivets } = world.car;
    run(5, { switch: true });
    expect(world.car.rivets).toBe(rivets + scrapValue(item.state, 'boot'));
    expect(world.items).not.toContain(item);
  });

  it('un pezzo nel bagagliaio viaggia con l’auto e si riprende', () => {
    const { world, player, lookAt } = visit();
    const { car, items } = world;
    const item = items[0]!;
    item.holder = player.id;
    lookAt(toWorld(car, [-0.86, 0.95, 0]));
    act(world, player, 'use');
    expect(item).toMatchObject({ holder: -1, boot: 0 });
    car.position[2]! -= 500;
    const [, , z] = itemPlace(item, car);
    expect(z).toBeCloseTo(car.position[2]! + 0.86, 0);
  });

  it('lungo la strada ci sono pezzi da spogliare, raggiungibili', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { leg, items } = createWorld(seed);
      const found = items.filter(({ z }) => z < yardZ(leg) - 60);
      expect(found.length).toBeGreaterThanOrEqual(leg.salvage.length + leg.finds.length);
      for (const { x, z } of found) {
        const offset = Math.abs(roadOffset(leg, x, z));
        expect(offset).toBeGreaterThan(4.4);
        expect(offset).toBeLessThan(9);
      }
    }
  });

  it('chi se ne va lascia cadere quello che aveva in mano', () => {
    const { world, player } = visit();
    world.items[0]!.holder = player.id;
    act(world, player, 'use');
    expect(world.items[0]!.holder).toBe(-1);
  });

  it(`un’auto montata coi pezzi in cortile arriva al bazar (${WRECKS} dal seme ${FIRST})`, () => {
    let arrived = 0;
    for (let seed = FIRST; seed < FIRST + WRECKS; seed++) {
      const { car, items, leg } = createWorld(seed);
      for (const [index, part] of car.parts.entries()) {
        const value = (p: { health: number; flaw: boolean }) => p.health - (p.flaw ? 0.2 : 0);
        const best = items
          .filter((i) => i.part === index)
          .sort((a, b) => value(b.state) - value(a.state))[0];
        if (best && value(best.state) > value(part)) mount(car, best);
      }
      // Quattro avanzi diventano rivetti, come farebbe chiunque prima di partire.
      for (const spare of items.filter(({ z }) => z > leg.length - 40).slice(0, 4))
        scrap(car, items, spare, 'yard');
      expect(firstMissing(car)).toBe(-1);
      for (let tick = 0; tick < 900 * TICK_RATE; tick++) {
        stepCar(car, autopilot(car, leg), leg);
        const [x, , z] = car.position as [number, number, number];
        if (
          Math.hypot(x - PARKING.x, z - PARKING.z) < PARKING.r &&
          Math.abs(forwardSpeed(car)) < 0.5
        ) {
          arrived++;
          break;
        }
      }
    }
    expect(arrived / WRECKS).toBeGreaterThan(0.9);
  }, 600_000);
});
