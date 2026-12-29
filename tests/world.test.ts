import { describe, expect, it } from 'vitest';
import { PARKING } from '../sim/bazaar.ts';
import { createPart } from '../sim/parts.ts';
import { VALLEY_HALF_WIDTH, groundHeight, roadCenter } from '../sim/leg.ts';
import type { Item } from '../sim/workshop.ts';
import {
  MAX_PLAYERS,
  TICK_RATE,
  act,
  addPlayer,
  createWorld,
  heldBy,
  idleInput,
  queueInput,
  removePlayer,
  step,
  toggleSky,
  type PlayerInput,
} from '../sim/world.ts';

const run = (world: ReturnType<typeof createWorld>, seconds: number) => {
  for (let i = 0; i < seconds * TICK_RATE; i++) step(world);
};
/** Fa salire qualcuno senza passare dalla porta. */
function driving() {
  const world = createWorld(5);
  const player = addPlayer(world)!;
  world.driver = player.id;
  for (const part of world.car.parts) Object.assign(part, createPart(1, 0));
  world.car.engineOn = true;
  return { world, player };
}
const hold = (input: Partial<PlayerInput>) => ({ ...idleInput(), ...input });

/** Un mondo con qualcuno già a piedi, lontano dagli ostacoli. */
function walking(x: number, z: number) {
  const world = createWorld(5);
  const player = addPlayer(world)!;
  Object.assign(player, { x, z });
  return { world, player };
}

describe('mondo', () => {
  it('assegna posti distinti, li riusa e rifiuta chi è di troppo', () => {
    const world = createWorld(5);
    const players = Array.from({ length: MAX_PLAYERS }, () => addPlayer(world)!);
    expect(new Set(players.map((p) => p.id)).size).toBe(MAX_PLAYERS);
    expect(addPlayer(world)).toBeNull();
    removePlayer(world, 3);
    expect(addPlayer(world)?.id).toBe(3);
  });

  it('avanza verso dove si guarda, senza correre di più in diagonale', () => {
    const speeds = [0, 1].map((strafe) => {
      const { world, player } = walking(20, 20);
      // yaw = PI guarda verso +Z, lontano dal bazar.
      player.input = hold({ forward: 1, strafe, yaw: Math.PI });
      run(world, 1);
      expect(player.z).toBeGreaterThan(21);
      return Math.hypot(player.vx, player.vz);
    });
    expect(speeds[1]).toBeCloseTo(speeds[0]!, 3);
  });

  it('non lascia attraversare il catorcio a piedi, ma in volo sì', () => {
    const world = createWorld(5);
    const player = addPlayer(world)!;
    const [x, , z] = world.car.position as [number, number, number];
    for (const fly of [false, true]) {
      Object.assign(player, { x, z: z + 6 });
      player.input = hold({ forward: 1, fly });
      let nearest = Infinity;
      for (let i = 0; i < 4 * TICK_RATE; i++) {
        step(world);
        nearest = Math.min(nearest, Math.hypot(player.x - x, player.z - z));
      }
      if (fly) expect(nearest).toBeLessThan(0.3);
      else expect(nearest).toBeGreaterThan(0.85);
    }
  });

  it('tiene tutti dentro il mondo e sopra il terreno', () => {
    const { world, player } = walking(0, 200);
    player.input = hold({ forward: 1, rise: -1, fly: true, run: true, yaw: 1.3, pitch: -1 });
    run(world, 25);
    player.input = { ...player.input, pitch: 0 };
    run(world, 25);
    const center = roadCenter(world.leg, player.z);
    expect(Math.abs(player.x - center)).toBeLessThanOrEqual(VALLEY_HALF_WIDTH + 1e-6);
    expect(player.y).toBeGreaterThan(groundHeight(world.leg, player.x, player.z));
  });

  it('passa dal giorno alla notte e torna indietro', () => {
    const world = createWorld(5);
    toggleSky(world);
    run(world, 4);
    expect(world.night).toBeCloseTo(0.5, 2);
    run(world, 5);
    expect(world.night).toBe(1);
    toggleSky(world);
    run(world, 9);
    expect(world.night).toBe(0);
  });
});

describe('al volante', () => {
  it('avanza di un passo per comando e si ferma se il browser tace', () => {
    const { world, player } = driving();
    const start = world.car.position[2]!;
    for (let i = 0; i < 120; i++) {
      queueInput(player, hold({ seq: i + 1, forward: 1 }));
      step(world);
    }
    expect(player.input.seq).toBe(120);
    expect(world.elapsed).toBeCloseTo(2, 5);
    const reached = world.car.position[2]!;
    expect(reached).toBeLessThan(start - 5);
    run(world, 1);
    expect(world.car.position[2]).toBe(reached);
  });

  it('scende accanto all’auto, risale solo da vicino', () => {
    const { world, player } = driving();
    act(world, player, 'use');
    expect(world.driver).toBeNull();
    // Verso l'auto, che sta a destra di chi è appena sceso.
    player.input = hold({ yaw: -Math.PI / 2, pitch: -0.4 });
    player.x += 10;
    act(world, player, 'use');
    expect(world.driver).toBeNull();
    player.x -= 10;
    act(world, player, 'use');
    expect(world.driver).toBe(player.id);
  });

  it('arriva fermandosi nel piazzale, e solo allora si può vendere', () => {
    const { world, player } = driving();
    expect(world.arrived).toBe(false);
    const y = groundHeight(world.leg, PARKING.x, PARKING.z) + 0.55;
    world.car.position = [PARKING.x, y, PARKING.z];
    queueInput(player, hold({ seq: 1, handbrake: true }));
    step(world);
    expect(world.arrived).toBe(true);
    expect(world.career.interest).toBe(500);
  });

  it('il carro attrezzi porta al bazar anche un’auto a pezzi, a debito', () => {
    const { world, player } = driving();
    const { seed } = world.leg;
    for (const part of world.car.parts) part.health = 0;
    act(world, player, 'tow');
    expect(world.leg.seed).toBe(seed);
    expect(world).toMatchObject({ arrived: true, driver: null, bazaar: { towed: true } });
    // Traino e interessi, una volta sola.
    act(world, player, 'tow');
    expect(world.career.interest).toBe(1300);
  });

  it('un tasto solo carica il bagagliaio e lo svuota a turno', () => {
    const { world, player } = driving();
    act(world, player, 'use');
    const [a, b] = world.items as [Item, Item];
    for (const item of [a, b]) {
      item.holder = player.id;
      act(world, player, 'stow');
    }
    expect([a.boot, b.boot]).toEqual([0, 1]);
    // Si guarda lontano dai pezzi sparsi.
    player.input = hold({ pitch: 1.4 });
    act(world, player, 'stow');
    expect(heldBy(world.items, player.id)).toBe(a);
    act(world, player, 'stow');
    act(world, player, 'stow');
    expect(heldBy(world.items, player.id)).toBe(b);
  });

  it('la benzina di un relitto si travasa una volta sola, con l’auto vicina', () => {
    const { world, player } = driving();
    act(world, player, 'use');
    world.items = [];
    world.car.fuel = 0;
    const { x, z, side } = world.leg.salvage[0]!;
    const y = groundHeight(world.leg, x, z);
    Object.assign(player, { x: x - side * 2, z, y: y + 1.62 });
    const siphon = () => {
      player.input = hold({ yaw: (side * -Math.PI) / 2, pitch: -0.4 });
      act(world, player, 'use');
      for (let i = 0; i < 150; i++) {
        queueInput(player, { ...player.input, use: true });
        step(world);
      }
      queueInput(player, player.input);
      player.input = hold({ yaw: (side * -Math.PI) / 2, pitch: -0.4 });
      step(world);
    };
    siphon();
    expect(world.car.fuel).toBe(0);
    world.car.position = [x - side * 8, y + 0.6, z];
    siphon();
    const { fuel } = world.car;
    expect(fuel).toBeGreaterThan(0.3);
    siphon();
    expect(world.car.fuel).toBe(fuel);
  });
});
