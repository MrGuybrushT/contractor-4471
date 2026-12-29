import { CLIENT_SPOTS, DEALER, OFFICE } from './bazaar.ts';
import type { CarState } from './car.ts';
import { drawGear, gearName, gearSpec, type GearName } from './gear.ts';
import { MODELS, MODEL_IDS, type ModelId } from './models.ts';
import { createRandom } from './noise.ts';
import { PART, PARTS, createPart, output, type Fit, type Part, type PartName } from './parts.ts';
import { FIT_VALUE, FLAW_VALUE, PART_PRICE, partValue } from './value.ts';
import type { Person } from './workshop.ts';

/** Ciò che il commerciante si porta da un bazar all'altro, oltre ai rivetti. */
export interface Career {
  credits: number;
  /** Capitale ancora da restituire e interessi maturati. */
  principal: number;
  interest: number;
  /** Da -100 a 100. */
  reputation: number;
  deals: number;
  /** Conseguenze già decise, che si vengono a sapere al bazar successivo. */
  pending: News[];
}

/** Notizie sull'ultimo cliente: che cosa gli è successo e con quale pezzo. */
export interface News {
  kind: 'lie' | 'silence' | 'praise' | 'fake';
  client: ClientId;
  /** Per `fake` è l'indice dell'accessorio. */
  part: number;
  reputation: number;
}

export const DEBT = {
  principal: 10_000,
  rate: 0.05,
  limit: 20_000,
  loan: 1_000,
  tow: 800,
} as const;
export const RIVET_PACK = { rivets: 12, price: 100 } as const;
/** Rivetti che un catorcio nuovo si porta sempre in dote. */
export const MIN_RIVETS = 20;
export const PAYMENTS = [100, 500, 1_000] as const;
/** Quello che il rigattiere paga a peso, rispetto al valore. */
const SCRAP_SHARE = 0.3;
/** Quanto il cliente gonfia il valore di ciò che cerca e sconta quello del resto. */
const WANTED = 1.6;
const UNWANTED = 0.8;
const FANCIED = 1.6;
const UNFANCIED = 0.85;
/** Ricambi sul banco del rigattiere. */
const SHELF = 3;

export type ClientId =
  | 'becchino'
  | 'dentista'
  | 'suocera'
  | 'contrabbandiere'
  | 'sposi'
  | 'predicatore'
  | 'lavandaia'
  | 'antiquario'
  | 'capraio'
  | 'assicuratore'
  | 'cuoca'
  | 'marinaio';

export interface Taste {
  /** I tre gruppi che gli interessano. */
  wants: readonly [PartName, PartName, PartName];
  /** L'accessorio per cui perde la testa. */
  fancies: GearName;
  /** Fiuto per le bugie, da 0 a 1. */
  nose: number;
  purse: number;
  /** Quante contrarietà sopporta prima di andarsene. */
  patience: number;
  /** Versioni che paga più del nuovo. */
  likes?: Partial<Record<PartName, Fit>>;
  /** Vuole un'auto che si rompa: per lui i guasti sono pregi. */
  backwards?: boolean;
}

export const CLIENTS: Record<ClientId, Taste> = {
  becchino: {
    fancies: 'bara',
    wants: ['sospensioni', 'carrozzeria', 'freni'],
    nose: 0.35,
    purse: 1.05,
    patience: 3,
  },
  dentista: {
    fancies: 'sirena',
    wants: ['sterzo', 'freni', 'batteria'],
    nose: 0.8,
    purse: 1.25,
    patience: 2,
  },
  suocera: {
    fancies: 'portiera',
    wants: ['carrozzeria', 'sospensioni', 'ruote'],
    nose: 0.9,
    purse: 1,
    patience: 4,
  },
  contrabbandiere: {
    fancies: 'blindata',
    wants: ['motore', 'serbatoio', 'ruote'],
    nose: 0.5,
    purse: 1.2,
    patience: 2,
  },
  sposi: {
    fancies: 'palla',
    wants: ['motore', 'cambio', 'batteria'],
    nose: 0.15,
    purse: 0.85,
    patience: 4,
  },
  predicatore: {
    fancies: 'sirena',
    wants: ['batteria', 'carrozzeria', 'radiatore'],
    nose: 0.3,
    purse: 0.9,
    patience: 5,
  },
  lavandaia: {
    fancies: 'presa',
    wants: ['motore', 'radiatore', 'serbatoio'],
    nose: 0.55,
    purse: 1,
    patience: 3,
    likes: { motore: 2, radiatore: 2 },
  },
  antiquario: {
    fancies: 'cofano',
    wants: ['motore', 'sterzo', 'carrozzeria'],
    nose: 0.95,
    purse: 1.35,
    patience: 2,
    likes: { motore: 0, sterzo: 0, carrozzeria: 0 },
  },
  capraio: {
    fancies: 'rostro',
    wants: ['sospensioni', 'ruote', 'serbatoio'],
    nose: 0.4,
    purse: 0.9,
    patience: 3,
  },
  assicuratore: {
    fancies: 'paraurti',
    wants: ['freni', 'sterzo', 'sospensioni'],
    nose: 0.6,
    purse: 1.3,
    patience: 3,
    backwards: true,
  },
  cuoca: {
    fancies: 'palla',
    wants: ['cambio', 'sterzo', 'batteria'],
    nose: 0.5,
    purse: 1,
    patience: 3,
    likes: { cambio: 2, sterzo: 2, batteria: 2 },
  },
  marinaio: {
    fancies: 'mitragliatrice',
    wants: ['freni', 'sterzo', 'carrozzeria'],
    nose: 0.3,
    purse: 1.05,
    patience: 4,
    likes: { freni: 2, sterzo: 1, carrozzeria: 2 },
  },
};

/** Come si risponde a una domanda. */
export type Answer = 'honest' | 'silent' | 'lie';
/** Come l'ha presa il cliente. */
export type Reaction =
  'greets' | 'believes' | 'appreciates' | 'notices' | 'caught' | 'raises' | 'refuses' | 'leaves';

/** Che cosa sa il commerciante del pezzo di cui si parla. */
export type Truth = 'good' | 'worn' | 'flawed' | 'unknown';

export interface Client {
  id: ClientId;
  /** Se ne è andato, con o senza auto. */
  gone: boolean;
  patience: number;
  trust: number;
  /** Quanto crede che valga ogni gruppo, da 0 a 1. Null se non se n'è ancora parlato. */
  believes: (number | null)[];
  /** Com'era ogni pezzo quando ne ha chiesto: se cambia, ne chiede di nuovo. */
  saw: string[];
  offer: number;
  /** Valore dell'auto al momento dell'offerta. */
  appraisal: number;
  /** Bugie e silenzi che per ora hanno funzionato. */
  hidden: { part: number; answer: 'silent' | 'lie' }[];
  declared: number;
  lies: number;
}

export type Option =
  | { type: 'answer'; answer: Answer }
  | { type: 'accept' }
  | { type: 'haggle' }
  | { type: 'pay'; amount: number }
  | { type: 'rivets' }
  | { type: 'wreck'; index: number }
  | { type: 'loan' }
  /** Guardare i ricambi, comprarne uno. */
  | { type: 'shelf' }
  | { type: 'spare'; index: number }
  | { type: 'melt'; amount: number }
  | { type: 'leave' };

/** Conversazione in corso: una alla volta, come le disgrazie. */
export interface Talk {
  player: number;
  role: Person['role'];
  index: number;
  /** Pezzo di cui chiede il cliente, -1 quando si parla di soldi. */
  part: number;
  truth: Truth;
  reaction: Reaction;
  /** Quante volte si è scelto: distingue due battute uguali di fila. */
  turn: number;
  /** Il rigattiere sta mostrando i ricambi. */
  shelf: boolean;
  options: Option[];
}

export interface Wreck {
  model: ModelId;
  missing: number;
  price: number;
}

/** Un ricambio in vendita. */
export interface Spare {
  /** Posto del cliente che lo vende, -1 se è del rigattiere. */
  seller: number;
  part: number;
  state: Part;
  price: number;
  sold: boolean;
}

export interface Bazaar {
  clients: Client[];
  wrecks: Wreck[];
  spares: Spare[];
  /** Si è già comprato il rottame per ripartire. */
  bought: boolean;
  /** Notizie dall'ultimo affare, da raccontare all'arrivo. */
  news: News[];
  talk: Talk | null;
  sold: { price: number; client: ClientId | null } | null;
  /** Ci si è arrivati col carro attrezzi. */
  towed: boolean;
  /** Interessi maturati arrivando. */
  charged: number;
  random: number;
}

export const createCareer = (): Career => ({
  credits: 0,
  principal: DEBT.principal,
  interest: 0,
  reputation: 0,
  deals: 0,
  pending: [],
});

export const debtOf = ({ principal, interest }: Career) => principal + interest;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function roll(bazaar: Bazaar): number {
  bazaar.random = (bazaar.random * 16807) % 2147483647;
  return bazaar.random / 2147483647;
}

type Random = (min?: number, max?: number) => number;

const tens = (v: number) => 10 * Math.round(v / 10);

/** Un rottame per modello. Quanti pezzi manchino a ciascuno cambia ogni volta. */
function createWrecks(random: Random): Wreck[] {
  const grades = [
    { missing: 7, price: () => random(60, 120) },
    { missing: 5, price: () => random(220, 310) },
    { missing: 3, price: () => random(480, 620) },
  ];
  return MODEL_IDS.map((model) => {
    const [{ missing, price }] = grades.splice(Math.floor(random(0, grades.length)), 1) as [
      (typeof grades)[number],
    ];
    return { model, missing, price: tens(price() * MODELS[model].markup) };
  });
}

/**
 * I ricambi del rigattiere sono sani, già esaminati e cari. Quelli dei clienti costano meno e
 * nessuno dice in che stato sono: per una volta il cliente è chi compra.
 */
function createSpares(clients: readonly Client[], random: Random): Spare[] {
  const parts = PARTS.map((_, i) => i);
  const dealer = Array.from({ length: SHELF }, (): Spare => {
    const [part] = parts.splice(Math.floor(random(0, parts.length)), 1) as [number];
    const roll = random();
    const state = createPart(random(0.72, 0.95), roll < 0.6 ? 0 : roll < 0.88 ? 1 : 2);
    state.known = true;
    const price = Math.max(30, tens(partValue(state, part) * 1.1 + 10));
    return { seller: -1, part, state, price, sold: false };
  });
  const others = clients.map((_, seller): Spare => {
    // I clienti si disfano volentieri di ciò che hanno staccato a qualcun altro.
    if (random() < 0.4) {
      const { part, state } = drawGear(random, 0.3);
      const price = Math.max(20, tens(partValue(state, part) * random(0.5, 0.75)));
      return { seller, part, state, price, sold: false };
    }
    const [part] = parts.splice(Math.floor(random(0, parts.length)), 1) as [number];
    const fit = Math.floor(random(0, 3)) as Fit;
    const state = createPart(random(0.35, 0.95), fit, fit < 2 && random() < 0.3);
    const price = Math.max(20, tens(partValue(state, part) * random(0.6, 0.85)));
    return { seller, part, state, price, sold: false };
  });
  return [...dealer, ...others];
}

/** Chi ci sarà al prossimo bazar: lo si sa già in officina, così si può costruire su misura. */
export function createBazaar(seed: number, career: Career, avoid: ClientId[] = []): Bazaar {
  const random = createRandom(97 + (Math.abs(seed) % 2147483000));
  for (let i = 0; i < 5; i++) random();
  const pool = (Object.keys(CLIENTS) as ClientId[]).filter((id) => !avoid.includes(id));
  const clients = CLIENT_SPOTS.map((): Client => {
    const [id] = pool.splice(Math.floor(random(0, pool.length)), 1) as [ClientId];
    return {
      id,
      gone: false,
      patience: CLIENTS[id].patience,
      trust: 0,
      believes: PARTS.map(() => null),
      saw: PARTS.map(() => ''),
      offer: 0,
      appraisal: 0,
      hidden: [],
      declared: 0,
      lies: 0,
    };
  });
  return {
    clients,
    wrecks: createWrecks(random),
    spares: createSpares(clients, random),
    bought: false,
    news: career.pending,
    talk: null,
    sold: null,
    towed: false,
    charged: 0,
    random: 1 + Math.floor(random(0, 2147483000)),
  };
}

/** All'arrivo maturano gli interessi e si fanno sentire i clienti precedenti. */
export function openBazaar(bazaar: Bazaar, career: Career): void {
  bazaar.charged = Math.min(
    Math.round(career.principal * DEBT.rate),
    Math.max(0, DEBT.limit - debtOf(career)),
  );
  career.interest += bazaar.charged;
  for (const { reputation } of bazaar.news)
    career.reputation = clamp(career.reputation + reputation, -100, 100);
  career.pending = [];
  // Con una pessima fama il cliente più sveglio non si presenta nemmeno.
  if (career.reputation <= -50) {
    const nose = (client: Client) => CLIENTS[client.id].nose;
    bazaar.clients.reduce((a, b) => (nose(b) > nose(a) ? b : a)).gone = true;
  }
  for (const client of bazaar.clients) client.trust = clamp(0.5 + career.reputation / 200, 0, 1);
}

/** Un bazar e il punto del mondo in cui sta il suo centro. */
export interface Site {
  bazaar: Bazaar;
  x: number;
  y: number;
  z: number;
}

export function peopleOf({ bazaar, x, y, z }: Site): Person[] {
  const clients = bazaar.clients.flatMap(({ gone }, index) =>
    gone ? [] : [{ ...CLIENT_SPOTS[index]!, y: 1.35, role: 'client' as const, index }],
  );
  const people: Person[] = [
    ...clients,
    { ...DEALER, y: 1.35, role: 'dealer', index: 0 },
    { ...OFFICE, y: 1.25, role: 'office', index: 0 },
  ];
  return people.map((person) => ({
    ...person,
    x: person.x + x,
    y: person.y + y,
    z: person.z + z,
  }));
}

/** Quanto vale davvero un gruppo per quel cliente. Può superare 1 se è proprio ciò che cercava. */
export function worth(part: Part, name: PartName, taste: Taste): number {
  if (part.missing) return taste.backwards ? 0.6 : 0;
  const quality = output(part) * (part.flaw ? FLAW_VALUE : 1);
  if (taste.backwards && taste.wants.includes(name)) return 1.15 - quality;
  const liked = taste.likes?.[name] === part.fit;
  return quality * (liked ? 1.45 : FIT_VALUE[part.fit]);
}

export function truthOf(part: Part): Truth {
  if (!part.known) return 'unknown';
  if (part.flaw) return 'flawed';
  return part.health < 0.5 ? 'worn' : 'good';
}

/** Gravità di ciò che non va, anche se il commerciante non lo sa. */
function trouble({ health, flaw }: Part): number {
  const wear = health < 0.25 ? 1 : health < 0.5 ? 0.7 : 0;
  return Math.max(wear, flaw ? 0.5 : 0);
}

/** Come lo stesso pezzo sembrerebbe a quel cliente se fosse nuovo e sano. */
const atBest = (part: Part, name: PartName, taste: Taste): number =>
  taste.backwards && taste.wants.includes(name)
    ? 1
    : worth({ ...part, health: 1, flaw: false, patched: false }, name, taste);

/** Quanto vale l'auto per quel cliente, prima di borsa e fiducia. */
function appraise(client: Client, car: CarState): number {
  const taste = CLIENTS[client.id];
  let value = MODELS[car.model].value;
  PARTS.forEach((name, i) => {
    const part = car.parts[i]!;
    const weight = taste.wants.includes(name) ? WANTED : UNWANTED;
    // Ciò che non ha chiesto lo valuta a occhio: vede il pezzo e com'è messo, non i difetti.
    const glance = part.missing ? 0 : worth({ ...part, flaw: false }, name, taste);
    value += PART_PRICE[name] * weight * (client.believes[i] ?? glance);
  });
  // Gli accessori li paga per quel che sembrano: è il loro unico scopo.
  for (const gear of car.extras)
    if (gear)
      value +=
        partValue(gear.state, gear.part) *
        (gearName(gear.part) === taste.fancies ? FANCIED : UNFANCIED);
  return value;
}

function makeOffer(client: Client, car: CarState): void {
  client.appraisal = appraise(client, car);
  const generosity = CLIENTS[client.id].purse * (0.65 + 0.5 * client.trust);
  client.offer = Math.max(50, tens(client.appraisal * generosity));
}

const lookOf = ({ fit, health, missing, flaw }: Part) =>
  missing ? 'manca' : `${fit} ${health.toFixed(1)} ${flaw}`;

/** Chi torna con l'auto cambiata trova un cliente che se n'è accorto. */
function lookAgain(client: Client, car: CarState): void {
  car.parts.forEach((part, i) => {
    if (client.believes[i] === null || client.saw[i] === lookOf(part)) return;
    client.believes[i] = null;
    client.hidden = client.hidden.filter((secret) => secret.part !== i);
  });
}

/** L'offerta segue l'auto, senza dimenticare i rilanci già ottenuti. */
function updateOffer(client: Client, car: CarState): void {
  if (!client.offer) return makeOffer(client, car);
  const value = appraise(client, car);
  if (value === client.appraisal) return;
  client.offer = Math.max(50, tens((client.offer * value) / client.appraisal));
  client.appraisal = value;
}

/** Prossimo gruppo di cui il cliente vuole sapere, -1 se ha sentito abbastanza. */
const nextTopic = (client: Client, car: CarState): number =>
  CLIENTS[client.id].wants
    .map((name) => PART[name])
    .find((part) => client.believes[part] === null && !car.parts[part]!.missing) ?? -1;

/** Ciò che vende quella persona e non è ancora stato comprato. */
export const sparesOf = (bazaar: Bazaar, seller: number): Spare[] =>
  bazaar.spares.filter((spare) => spare.seller === seller && !spare.sold);

/**
 * Venduta l'auto, i clienti non trattano più: ce n'era una sola. Chi ha già comprato il rottame per
 * ripartire può però comprare da loro un ricambio.
 */
export function startTalk(
  bazaar: Bazaar,
  career: Career,
  car: CarState,
  player: number,
  role: Person['role'],
  index: number,
): void {
  if (role === 'client' && bazaar.sold && !(bazaar.bought && sparesOf(bazaar, index).length))
    return;
  bazaar.talk = {
    player,
    role,
    index,
    part: -1,
    truth: 'good',
    reaction: 'greets',
    turn: 0,
    shelf: false,
    options: [],
  };
  if (role === 'client' && !bazaar.sold) lookAgain(bazaar.clients[index]!, car);
  refresh(bazaar, career, car);
}

/** Ricalcola di che cosa si sta parlando e che cosa si può rispondere. */
function refresh(bazaar: Bazaar, career: Career, car: CarState): void {
  const { talk, sold } = bazaar;
  if (!talk) return;
  const options: Option[] = [];
  const offerSpares = (seller: number) =>
    bazaar.spares.forEach((spare, index) => {
      if (spare.seller === seller && !spare.sold && spare.price <= career.credits)
        options.push({ type: 'spare', index });
    });
  if (talk.role === 'client' && bazaar.bought) offerSpares(talk.index);
  else if (talk.role === 'client') {
    const client = bazaar.clients[talk.index]!;
    talk.part = nextTopic(client, car);
    if (talk.part >= 0) {
      talk.truth = truthOf(car.parts[talk.part]!);
      options.push({ type: 'answer', answer: 'honest' });
      if (talk.truth !== 'good') options.push({ type: 'answer', answer: 'silent' });
      options.push({ type: 'answer', answer: 'lie' });
    } else {
      updateOffer(client, car);
      options.push({ type: 'accept' }, { type: 'haggle' });
    }
  } else if (talk.shelf) offerSpares(-1);
  else if (talk.role === 'dealer') {
    // Il rottame appena comprato da qui se ne va guidando: nessuno lo ricompra.
    if (sold && !bazaar.bought) {
      bazaar.wrecks.forEach(({ price }, index) => {
        if (price <= career.credits) options.push({ type: 'wreck', index });
      });
      if (options.length === 0) options.push({ type: 'loan' });
    }
    if (!sold) options.push({ type: 'melt', amount: meltValue(car) });
    if (career.credits >= RIVET_PACK.price) options.push({ type: 'rivets' });
    if (sparesOf(bazaar, -1).length) options.push({ type: 'shelf' });
  } else {
    const most = Math.min(career.credits, debtOf(career));
    for (const amount of PAYMENTS) if (amount < most) options.push({ type: 'pay', amount });
    if (most > 0) options.push({ type: 'pay', amount: most });
  }
  options.push({ type: 'leave' });
  talk.options = options;
}

/** Quanto offre il rigattiere per l'auto intera, a peso. */
export function meltValue(car: CarState): number {
  const total = car.parts.reduce(
    (sum, part, i) => sum + (part.missing ? 0 : PART_PRICE[PARTS[i]!] * (0.3 + 0.7 * part.health)),
    MODELS[car.model].value,
  );
  const extras = car.extras.reduce((sum, gear) => sum + (gear ? gearSpec(gear.part).price : 0), 0);
  return tens(SCRAP_SHARE * (total + extras));
}

export type Outcome =
  | { type: 'sold' }
  | { type: 'wreck'; model: ModelId; missing: number; loan: boolean }
  | { type: 'spare'; spare: Spare }
  | null;

/** Applica la scelta numero `choice`. L'esito serve a chi gestisce auto e tratte. */
export function choose(bazaar: Bazaar, career: Career, car: CarState, choice: number): Outcome {
  const { talk } = bazaar;
  const option = talk?.options[choice];
  if (!talk || !option) return null;
  talk.turn++;
  let outcome: Outcome = null;
  switch (option.type) {
    case 'answer':
      answer(bazaar, career, car, option.answer);
      break;
    case 'haggle':
      haggle(bazaar);
      break;
    case 'accept':
      sell(bazaar, career, car);
      return { type: 'sold' };
    case 'melt':
      career.credits += option.amount;
      career.deals++;
      bazaar.sold = { price: option.amount, client: null };
      outcome = { type: 'sold' };
      break;
    case 'pay':
      pay(career, option.amount);
      break;
    case 'rivets':
      career.credits -= RIVET_PACK.price;
      car.rivets += RIVET_PACK.rivets;
      break;
    case 'wreck': {
      const { model, price, missing } = bazaar.wrecks[option.index]!;
      career.credits -= price;
      bazaar.bought = true;
      return { type: 'wreck', model, missing, loan: false };
    }
    case 'loan':
      bazaar.bought = true;
      return { type: 'wreck', model: 'vedova', missing: 5, loan: true };
    case 'shelf':
      talk.shelf = true;
      break;
    case 'spare': {
      const spare = bazaar.spares[option.index]!;
      career.credits -= spare.price;
      spare.sold = true;
      // Il pezzo finisce in mano: per continuare a parlare va posato.
      bazaar.talk = null;
      return { type: 'spare', spare };
    }
    case 'leave':
      bazaar.talk = null;
      return null;
  }
  if (bazaar.clients[talk.index]?.gone && talk.role === 'client') bazaar.talk = null;
  else refresh(bazaar, career, car);
  return outcome;
}

/** L'ufficio presta un rottame a chi non ha altro. Lo mette in conto, naturalmente. */
export const takeLoan = (career: Career): void => charge(career, DEBT.loan);

/** Aggiunge una spesa agli interessi, entro il tetto. */
export function charge(career: Career, amount: number): void {
  career.interest += Math.min(amount, Math.max(0, DEBT.limit - debtOf(career)));
}

/** Prima gli interessi, poi il capitale. */
export function pay(career: Career, wanted: number): void {
  const amount = Math.min(wanted, career.credits, debtOf(career));
  const interest = Math.min(amount, career.interest);
  career.credits -= amount;
  career.interest -= interest;
  career.principal -= amount - interest;
}

function upset(client: Client, talk: Talk, patience: number, reaction: Reaction): void {
  client.patience -= patience;
  talk.reaction = reaction;
  if (client.patience > 0) return;
  client.gone = true;
  talk.reaction = 'leaves';
}

function answer(bazaar: Bazaar, career: Career, car: CarState, kind: Answer): void {
  const talk = bazaar.talk!;
  const client = bazaar.clients[talk.index]!;
  const taste = CLIENTS[client.id];
  const part = car.parts[talk.part]!;
  const real = worth(part, PARTS[talk.part]!, taste);
  const best = atBest(part, PARTS[talk.part]!, taste);
  const wrong = trouble(part);
  client.saw[talk.part] = lookOf(part);
  const trusts = (change: number) => (client.trust = clamp(client.trust + change, 0, 1));
  // Chi cerca un'auto che si rompa sospetta di quelle che funzionano. Gli altri fiutano anche un
  // pezzo discreto spacciato per nuovo: esagerare non è gratis.
  const bluff = taste.backwards ? Math.max(0.2, part.health - 0.3) : wrong;

  if (kind === 'honest') {
    const unsure = talk.truth === 'unknown';
    client.believes[talk.part] = unsure ? 0.55 * best : real;
    trusts(talk.truth === 'good' || unsure ? 0.03 : 0.08);
    talk.reaction = talk.truth === 'good' || unsure ? 'believes' : 'appreciates';
    if (talk.truth === 'worn' || talk.truth === 'flawed') client.declared++;
    return;
  }
  const lie = kind === 'lie';
  const boast = lie ? 0.8 * (1 - part.health) : 0;
  const chance = taste.nose * (bluff > 0 ? (lie ? 0.35 + 0.6 * bluff : bluff * 0.8) : boast);
  if (roll(bazaar) < chance) {
    client.believes[talk.part] = real * (lie ? 0.5 : 0.75);
    trusts(lie ? -0.35 : -0.12);
    if (!lie) {
      talk.reaction = 'notices';
      return;
    }
    client.lies++;
    career.reputation = clamp(career.reputation - 4, -100, 100);
    upset(client, talk, 1, 'caught');
    return;
  }
  client.believes[talk.part] = Math.max(real, best * (lie ? 1 : 0.7));
  trusts(0.03);
  if (wrong > 0 || taste.backwards) client.hidden.push({ part: talk.part, answer: kind });
  talk.reaction = 'believes';
}

function haggle(bazaar: Bazaar): void {
  const talk = bazaar.talk!;
  const client = bazaar.clients[talk.index]!;
  const { patience } = CLIENTS[client.id];
  const chance = 0.35 + 0.4 * client.trust + 0.08 * (client.patience - 2);
  if (roll(bazaar) < chance) {
    client.offer = 10 * Math.round((client.offer * 1.1) / 10);
    // Anche quando cede, si secca un po'.
    client.trust = clamp(client.trust - 0.15 - 0.3 / patience, 0, 1);
    talk.reaction = 'raises';
  } else upset(client, talk, 1, 'refuses');
}

function sell(bazaar: Bazaar, career: Career, car: CarState): void {
  const { talk } = bazaar;
  const client = bazaar.clients[talk!.index]!;
  career.credits += client.offer;
  career.deals++;
  bazaar.sold = { price: client.offer, client: client.id };
  client.gone = true;
  bazaar.talk = null;
  career.reputation = clamp(career.reputation + 3 * client.declared, -100, 100);
  // Le conseguenze si decidono adesso e si scoprono al prossimo bazar.
  for (const { part, answer: kind } of client.hidden) {
    const lie = kind === 'lie';
    const severity = Math.max(0.4, trouble(car.parts[part]!));
    if (roll(bazaar) < (lie ? 0.55 : 0.25) + 0.3 * severity)
      career.pending.push({
        kind: lie ? 'lie' : 'silence',
        client: client.id,
        part,
        reputation: -Math.round((lie ? 14 : 5) * severity) - (lie ? 3 : 1),
      });
  }
  // Prima o poi qualcuno prova a sparare con un tubo di stufa.
  const fakes = car.extras.filter((gear) => gear?.state.flaw);
  let exposed = false;
  for (const gear of fakes) {
    if (exposed || roll(bazaar) > 0.5) continue;
    exposed = true;
    // Venderlo sapendolo è peggio che venderlo senza averci guardato.
    const reputation = gear!.state.known ? -7 : -3;
    career.pending.push({ kind: 'fake', client: client.id, part: gear!.part, reputation });
  }
  if (!client.hidden.length && !client.lies && !exposed)
    career.pending.push({ kind: 'praise', client: client.id, part: -1, reputation: 5 });
}
