import { describe, expect, it } from 'vitest';
import { createRandom } from '../sim/noise.ts';
import { CLIENT_SPOTS, DEALER, OFFICE } from '../sim/bazaar.ts';
import { isGear } from '../sim/gear.ts';
import { groundHeight, yardZ } from '../sim/leg.ts';
import { MODELS, MODEL_IDS } from '../sim/models.ts';
import { PART, PARTS, createPart } from '../sim/parts.ts';
import { carValue, partValue } from '../sim/value.ts';
import {
  CLIENTS,
  DEBT,
  choose,
  createBazaar,
  debtOf,
  openBazaar,
  pay,
  startTalk,
  type Answer,
  type ClientId,
  type Option,
} from '../sim/trade.ts';
import {
  TICK_RATE,
  act,
  addPlayer,
  createWorld,
  heldBy,
  reply,
  siteOf,
  step,
} from '../sim/world.ts';

/** Auto sana, già al bazar, con un cliente scelto. */
function market(id: ClientId, seed = 5) {
  const world = createWorld(seed);
  const player = addPlayer(world)!;
  const { car, career } = world;
  car.parts = PARTS.map(() => ({ ...createPart(0.9, 0), known: true }));
  world.arrived = true;
  world.bazaar.clients[0]!.id = id;
  openBazaar(world.bazaar, career);
  const { bazaar } = world;
  const talk = () => startTalk(bazaar, career, car, player.id, 'client', 0);
  const find = (match: Partial<Option>) =>
    bazaar.talk?.options.findIndex((o) =>
      Object.entries(match).every(([key, value]) => o[key as keyof Option] === value),
    ) ?? -1;
  /** Risponde sempre allo stesso modo finché non si parla di soldi. */
  const answerAll = (answer: Answer) => {
    talk();
    while (bazaar.talk && find({ type: 'answer' }) >= 0) {
      const choice = find({ type: 'answer', answer });
      choose(bazaar, career, car, choice >= 0 ? choice : 0);
    }
    return bazaar.clients[0]!.offer;
  };
  return { world, player, car, career, bazaar, talk, find, answerAll };
}

describe('trattativa', () => {
  it('chiede dei tre pezzi che gli interessano e poi fa un’offerta', () => {
    const { bazaar, talk, find, car, career } = market('dentista');
    talk();
    const asked: string[] = [];
    while (find({ type: 'answer' }) >= 0) {
      asked.push(PARTS[bazaar.talk!.part]!);
      choose(bazaar, career, car, 0);
    }
    expect(asked).toEqual(CLIENTS.dentista.wants);
    expect(bazaar.clients[0]!.offer).toBeGreaterThan(500);
  });

  it('un difetto dichiarato abbassa il prezzo e alza la reputazione, una bugia il contrario', () => {
    const wreck = (answer: Answer) => {
      const outcome = { offers: 0, reputation: 0 };
      for (let seed = 1; seed <= 40; seed++) {
        const m = market('sposi', seed);
        m.car.parts[PART.motore]!.flaw = true;
        outcome.offers += m.answerAll(answer);
        choose(m.bazaar, m.career, m.car, m.find({ type: 'accept' }));
        const next = createBazaar(seed + 1, m.career);
        openBazaar(next, m.career);
        outcome.reputation += m.career.reputation;
      }
      return outcome;
    };
    const [honest, lie] = [wreck('honest'), wreck('lie')];
    expect(lie.offers).toBeGreaterThan(honest.offers);
    expect(honest.reputation).toBeGreaterThan(0);
    expect(lie.reputation).toBeLessThan(0);
  });

  it('chi ha fiuto scopre più bugie di chi non ne ha', () => {
    const caught = (id: ClientId) => {
      let count = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const m = market(id, seed);
        for (const part of m.car.parts) part.flaw = true;
        m.answerAll('lie');
        count += m.bazaar.clients[0]!.lies;
      }
      return count;
    };
    expect(caught('antiquario')).toBeGreaterThan(3 * caught('sposi'));
  });

  it('ogni cliente ha i suoi gusti', () => {
    const offer = (id: ClientId, change: (m: ReturnType<typeof market>) => void) => {
      const m = market(id);
      change(m);
      return m.answerAll('honest');
    };
    const washing = (m: ReturnType<typeof market>) => (m.car.parts[PART.motore]!.fit = 2);
    expect(offer('lavandaia', washing)).toBeGreaterThan(offer('lavandaia', () => {}));
    expect(offer('antiquario', washing)).toBeLessThan(offer('antiquario', () => {}));
    const ruined = (m: ReturnType<typeof market>) => (m.car.parts[PART.freni]!.health = 0.1);
    expect(offer('assicuratore', ruined)).toBeGreaterThan(offer('assicuratore', () => {}));
  });

  it('a forza di rilanciare il cliente se ne va', () => {
    const m = market('contrabbandiere');
    m.answerAll('honest');
    for (let i = 0; i < 40 && m.bazaar.talk; i++)
      choose(m.bazaar, m.career, m.car, m.find({ type: 'haggle' }));
    expect(m.bazaar.clients[0]!.gone).toBe(true);
    expect(m.bazaar.sold).toBeNull();
    // Resta sempre chi compra a peso.
    startTalk(m.bazaar, m.career, m.car, 0, 'dealer', 0);
    choose(m.bazaar, m.career, m.car, m.find({ type: 'melt' }));
    expect(m.career.credits).toBeGreaterThan(200);
  });
});

describe('valore', () => {
  it('i freni di una bicicletta valgono meno di quelli veri, un difetto si vede solo guardando', () => {
    const value = (fit: 0 | 1 | 2, extra = {}) =>
      partValue({ ...createPart(0.9, fit), known: true, ...extra }, PART.freni);
    expect(value(0)).toBeGreaterThan(1.5 * value(1));
    expect(value(1)).toBeGreaterThan(1.5 * value(2));
    expect(value(0, { flaw: true })).toBeLessThan(0.7 * value(0));
    const hidden = { known: false, flaw: true };
    expect(value(0, hidden)).toBe(value(0, { known: false }));
  });

  it('un pezzo che vale di più alza ogni offerta, e il cliente se ne accorge anche a trattativa aperta', () => {
    for (const id of ['becchino', 'dentista', 'sposi', 'capraio'] as const) {
      const m = market(id);
      const other = PARTS.findIndex((name) => !CLIENTS[id].wants.includes(name));
      for (const part of [PART[CLIENTS[id].wants[0]], other]) {
        m.car.parts[part] = { ...createPart(0.9, 2), known: true };
        const [poor, value] = [m.answerAll('honest'), carValue(m.car)];
        m.bazaar.talk = null;
        m.car.parts[part] = { ...createPart(0.9, 0), known: true };
        expect(carValue(m.car)).toBeGreaterThan(value);
        expect(m.answerAll('honest')).toBeGreaterThan(poor);
        m.bazaar.talk = null;
      }
    }
  });
});

describe('debito', () => {
  it('gli interessi maturano sul capitale e si fermano al tetto', () => {
    const { career } = createWorld(5);
    for (let i = 0; i < 40; i++) openBazaar(createBazaar(i, career), career);
    expect(debtOf(career)).toBe(DEBT.limit);
    expect(career.principal).toBe(DEBT.principal);
  });

  it('un pagamento copre prima gli interessi e non va mai oltre il dovuto', () => {
    const { career } = createWorld(5);
    Object.assign(career, { credits: 800, interest: 500 });
    pay(career, 800);
    expect(career).toMatchObject({ credits: 0, interest: 0, principal: 9_700 });
    career.credits = 50_000;
    pay(career, 50_000);
    expect(career).toMatchObject({ credits: 40_300, principal: 0 });
  });
});

describe('giro completo', () => {
  /** Si mette davanti a qualcuno del bazar e gli parla. */
  const approach = (
    { world, player }: ReturnType<typeof market>,
    { x, z }: { x: number; z: number },
  ) => {
    const site = siteOf(world, world.leg)!;
    Object.assign(player, { x: site.x + x, z: site.z + z + 1.6, y: site.y + 1.62, vx: 0, vz: 0 });
    player.input = { ...player.input, yaw: 0, pitch: -0.17 };
    act(world, player, 'use');
  };

  const say = ({ world, player }: ReturnType<typeof market>, option: number) =>
    reply(world, player, option, siteOf(world, world.leg)!.bazaar.talk!.turn);

  /** Vende l'auto a peso e compra il rottame di quel modello. */
  const swap = (m: ReturnType<typeof market>, model: (typeof MODEL_IDS)[number]) => {
    const { world } = m;
    world.career.credits = 5000;
    world.bazaar.sold = { price: 1, client: null };
    approach(m, DEALER);
    const index = world.bazaar.wrecks.findIndex((wreck) => wreck.model === model);
    say(m, m.find({ type: 'wreck', index }));
  };

  it('comprato il rottame si resta allo stesso bazar, coi pezzi lasciati in giro', () => {
    const m = market('sposi');
    const { world, player } = m;
    const left = world.items[0]!;
    Object.assign(left, { x: 3, z: 7, y: 0 });
    swap(m, 'mulo');
    const { leg, car } = world;
    const site = siteOf(world, leg)!;
    expect(site.bazaar).toBe(m.bazaar);
    expect(player.x - site.x).toBeCloseTo(DEALER.x, 5);
    expect(player.z - site.z).toBeCloseTo(DEALER.z + 1.6, 5);
    expect([left.x - site.x, left.z - site.z]).toEqual([3, 7]);
    expect(car.model).toBe('mulo');
    // Il garage è lì accanto, e bazar e garage stanno in piano.
    expect(Math.hypot(player.x, player.z - yardZ(leg))).toBeLessThan(20);
    for (const { x, z } of [...CLIENT_SPOTS, DEALER, OFFICE])
      expect(groundHeight(leg, site.x + x, site.z + z)).toBeCloseTo(site.y, 1);
  });

  it('l’auto appena comprata non si vende dove la si è comprata', () => {
    const m = market('sposi');
    const { world } = m;
    swap(m, 'vedova');
    const { deals } = world.career;
    for (const spot of [...CLIENT_SPOTS, DEALER]) {
      approach(m, spot);
      const options = m.bazaar.talk?.options.map(({ type }) => type) ?? [];
      for (const type of ['answer', 'accept', 'melt', 'wreck'] as const)
        expect(options).not.toContain(type);
      m.bazaar.talk = null;
    }
    expect(world.career.deals).toBe(deals);
  });

  it('i ricambi si comprano dal rigattiere e dai clienti, e finiscono in mano', () => {
    const m = market('sposi');
    const { world, player, bazaar } = m;
    swap(m, 'vedova');
    for (const [spot, seller] of [
      [DEALER, -1],
      [CLIENT_SPOTS[1], 1],
    ] as const) {
      approach(m, spot);
      if (seller < 0) say(m, m.find({ type: 'shelf' }));
      const index = bazaar.spares.findIndex((spare) => spare.seller === seller);
      const { price, part, state } = bazaar.spares[index]!;
      const { credits } = world.career;
      say(m, m.find({ type: 'spare', index }));
      expect(world.career.credits).toBe(credits - price);
      const held = heldBy(world.items, player.id)!;
      expect(held).toMatchObject({ part, state });
      held.holder = -1;
      expect(bazaar.spares[index]!.sold).toBe(true);
    }
  });

  it('passando a un bagagliaio più piccolo i pezzi di troppo restano fuori dal garage', () => {
    const m = market('sposi');
    const { world } = m;
    const stored = world.items.slice(0, 4);
    stored.forEach((item, slot) => (item.boot = slot));
    swap(m, 'cavalletta');
    expect(stored.filter(({ boot }) => boot >= 0)).toHaveLength(MODELS.cavalletta.boot.length);
    const site = siteOf(world, world.leg)!;
    for (const item of stored) {
      expect(world.items).toContain(item);
      if (item.boot < 0) expect(Math.hypot(item.x - site.x, item.z - site.z)).toBeLessThan(15);
    }
  });

  it('la stessa auto si vende una volta sola', () => {
    const m = market('sposi');
    const { world, player } = m;
    approach(m, CLIENT_SPOTS[0]);
    while (m.find({ type: 'answer' }) >= 0) say(m, 0);
    const { turn } = world.bazaar.talk!;
    const choice = m.find({ type: 'accept' });
    // Il tasto premuto due volte non conta due volte.
    reply(world, player, choice, turn);
    reply(world, player, choice, turn);
    const { credits } = world.career;
    for (const spot of CLIENT_SPOTS) {
      approach(m, spot);
      expect(world.bazaar.talk).toBeNull();
    }
    approach(m, DEALER);
    expect(m.find({ type: 'melt' })).toBe(-1);
    expect(world.career).toMatchObject({ credits, deals: 1 });
  });

  it('una risposta alla battuta precedente si ignora', () => {
    const m = market('sposi');
    approach(m, CLIENT_SPOTS[0]);
    reply(m.world, m.player, 0, 0);
    expect(m.world.bazaar.talk!.turn).toBe(1);
    reply(m.world, m.player, 0, 0);
    expect(m.world.bazaar.talk!.turn).toBe(1);
  });

  it('ogni rottame in vendita porta a un’officina completa', () => {
    for (let seed = 1; seed <= 60; seed++)
      for (const index of [0, 1, 2]) {
        const m = market('sposi', seed);
        const { world } = m;
        world.career.credits = 5000;
        world.bazaar.sold = { price: 1, client: null };
        const { missing } = world.bazaar.wrecks[index]!;
        approach(m, DEALER);
        say(m, m.find({ type: 'wreck', index }));
        expect(world.trip).toBe(2);
        expect(world.car.model).toBe(MODEL_IDS[index]);
        expect(world.car.parts.filter((part) => part.missing)).toHaveLength(missing);
        for (const item of world.items) expect(item.part in PARTS || isGear(item.part)).toBe(true);
        world.car.parts.forEach((part, i) => {
          if (part.missing) expect(world.items.some((item) => item.part === i)).toBe(true);
        });
      }
  });

  it('comandi a caso per molti viaggi non rompono niente', () => {
    const random = createRandom(9);
    const world = createWorld(3);
    const player = addPlayer(world)!;
    for (let i = 0; i < 6000; i++) {
      const { bazaar } = siteOf(world, world.leg) ?? world;
      const spot = [...CLIENT_SPOTS, DEALER, OFFICE][Math.floor(random(0, 5))]!;
      const roll = random();
      if (roll < 0.02) act(world, player, 'tow');
      else if (roll < 0.3) act(world, player, 'stow');
      else if (roll < 0.6 && siteOf(world, world.leg))
        approach({ world, player } as ReturnType<typeof market>, spot);
      else if (bazaar.talk) reply(world, player, Math.floor(random(0, 6)), bazaar.talk.turn);
      player.input = { ...player.input, use: random() < 0.5, switch: random() < 0.2 };
      const { deals } = world.career;
      step(world, 1 / TICK_RATE);
      expect(world.career.deals - deals).toBeLessThanOrEqual(1);
      expect(world.career.deals).toBeLessThanOrEqual(world.trip);
      expect(world.career.credits).toBeGreaterThanOrEqual(0);
      expect(new Set(world.items.map(({ id }) => id)).size).toBe(world.items.length);
      for (const item of world.items) expect(item.part in PARTS || isGear(item.part)).toBe(true);
    }
    expect(world.trip).toBeGreaterThan(5);
  });

  it('si vende, si compra un altro catorcio e il bagagliaio viene con noi', () => {
    const m = market('sposi');
    const { world } = m;
    const boot = world.items[0]!;
    boot.boot = 1;
    world.car.rivets = 31;
    approach(m, CLIENT_SPOTS[0]);
    expect(world.bazaar.talk).toMatchObject({ role: 'client', index: 0 });
    while (m.find({ type: 'answer' }) >= 0) say(m, 0);
    say(m, m.find({ type: 'accept' }));
    expect(world.career.credits).toBeGreaterThan(500);
    expect(world.bazaar.sold).not.toBeNull();

    const { price, missing } = world.bazaar.wrecks[1]!;
    const { credits } = world.career;
    approach(m, DEALER);
    say(m, m.find({ type: 'wreck', index: 1 }));
    expect(world.career.credits).toBe(credits - price);
    expect(world).toMatchObject({ trip: 2, arrived: false });
    expect(world.car.rivets).toBe(31);
    expect(world.items).toContain(boot);
    expect(new Set(world.items.map(({ id }) => id)).size).toBe(world.items.length);
    expect(world.car.parts.filter((part) => part.missing)).toHaveLength(missing);
  });

  it('allontanandosi la conversazione finisce', () => {
    const m = market('sposi');
    approach(m, CLIENT_SPOTS[0]);
    m.player.x += 9;
    step(m.world, 1 / TICK_RATE);
    expect(m.world.bazaar.talk).toBeNull();
  });
});
