import type { CarState } from '../../sim/car.ts';
import { isGear } from '../../sim/gear.ts';
import { PARTS, emptySlot } from '../../sim/parts.ts';
import { bestPlace } from '../../sim/workshop.ts';
import { partValue } from '../../sim/value.ts';
import {
  DEBT,
  RIVET_PACK,
  debtOf,
  type Bazaar,
  type Career,
  type News,
  type Option,
  type Spare,
  type Talk,
} from '../../sim/trade.ts';
import { FLAWS, GEAR_TEXT, MODEL_TEXT, condition, nameOf, partName, pick } from './lines.ts';
import {
  CLIENT_TEXT,
  CONSEQUENCES,
  FAKE_NEWS,
  DEALER,
  HAGGLERS,
  OFFERS,
  OFFICE,
  PRAISES,
  QUESTIONS,
  REACTIONS,
} from './tradeLines.ts';

/** Una conversazione pronta da mostrare. */
export interface Dialogue {
  /** Cambia quando cambia la battuta: finché è uguale il testo non si sceglie di nuovo. */
  key: string;
  turn: number;
  speaker: string;
  text: string;
  options: string[];
  /** Pazienza rimasta e iniziale, solo per i clienti. */
  patience: number | null;
}

export const money = (amount: number) => amount.toLocaleString('it-IT');

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function dialogueKey(talk: Talk): string {
  return `${talk.role} ${talk.index} ${talk.turn} ${talk.part}`;
}

const spareName = ({ part, state }: Spare) => nameOf(part, state);

/** Ciò che se ne va con l'auto: va detto prima, non dopo. */
function belongings(car: CarState): string {
  const count = car.extras.filter((gear) => gear).length;
  if (!count) return 'pezzi montati compresi';
  return `pezzi montati e ${count === 1 ? 'un accessorio compresi' : `${count} accessori compresi`}`;
}

/** Differenza di valore rispetto a ciò che c'è già sull'auto. */
export function compare(gain: number): string {
  if (gain === 0) return 'come quello montato';
  return `${money(Math.abs(gain))} ${gain > 0 ? 'in più' : 'in meno'} di quello montato`;
}

export function describe(talk: Talk, bazaar: Bazaar, career: Career, car: CarState): Dialogue {
  return {
    key: dialogueKey(talk),
    turn: talk.turn,
    ...speech(talk, bazaar, career),
    options: talk.options.map((option) => label(option, talk, bazaar, car)),
  };
}

function speech(
  talk: Talk,
  bazaar: Bazaar,
  career: Career,
): Pick<Dialogue, 'speaker' | 'text' | 'patience'> {
  if (talk.role === 'dealer') {
    const { sold } = bazaar;
    const poor = sold && talk.options.some((option) => option.type === 'loan');
    const text = talk.shelf
      ? talk.options.length > 1
        ? DEALER.shelf
        : DEALER.tooDear
      : bazaar.bought
        ? DEALER.bought
        : !sold
          ? DEALER.buying
          : poor
            ? DEALER.broke
            : DEALER.selling;
    return { speaker: DEALER.name, text, patience: null };
  }
  if (talk.role === 'office') {
    const debt = debtOf(career);
    const balance = `Debito: ${money(debt)} crediti, di cui ${money(career.interest)} di interessi. In tasca: ${money(career.credits)}.`;
    const text =
      debt <= 0
        ? OFFICE.free
        : talk.turn
          ? `${pick(OFFICE.paid)} ${balance}`
          : `${career.credits > 0 ? OFFICE.greeting : OFFICE.penniless} ${balance}`;
    return { speaker: OFFICE.name, text, patience: null };
  }
  const client = bazaar.clients[talk.index]!;
  const { name, greeting } = CLIENT_TEXT[client.id];
  if (bazaar.bought) {
    const spare = bazaar.spares.find(({ seller }) => seller === talk.index)!;
    const offer = `${spareName(spare)}, ${money(spare.price)} crediti.`;
    return { speaker: name, text: pick(HAGGLERS).replace('%', offer), patience: null };
  }
  const opening = talk.reaction === 'greets' ? greeting : pick(REACTIONS[talk.reaction]);
  const next =
    talk.part >= 0
      ? pick(QUESTIONS[PARTS[talk.part]!])
      : pick(OFFERS).replace('%', money(client.offer));
  return { speaker: name, text: `${opening} ${next}`, patience: client.patience };
}

/** Che cosa dice, o fa, chi sceglie quella risposta. */
function label(option: Option, talk: Talk, bazaar: Bazaar, car: CarState): string {
  switch (option.type) {
    case 'answer': {
      if (option.answer === 'silent') return 'Cambiare discorso.';
      if (option.answer === 'lie') return 'Mentire: “Praticamente nuovo.”';
      const part = car.parts[talk.part]!;
      const name = PARTS[talk.part]!;
      const what = partName(name, part.fit);
      if (talk.truth === 'unknown') return `“${what}. Non ci ho guardato dentro.”`;
      if (talk.truth === 'flawed') return `La verità: “${FLAWS[name]}”`;
      if (talk.truth === 'worn') return `La verità: “${what}: ${lower(condition(part.health))}.”`;
      return `“${what}. È a posto, e per una volta è vero.”`;
    }
    case 'accept':
      return `Vendere l’auto per ${money(bazaar.clients[talk.index]!.offer)} crediti, ${belongings(car)}`;
    case 'haggle':
      return 'Chiedere di più';
    case 'pay':
      return `Versare ${money(option.amount)} crediti`;
    case 'rivets':
      return `Comprare ${RIVET_PACK.rivets} rivetti per ${RIVET_PACK.price} crediti`;
    case 'wreck': {
      const { model, missing, price } = bazaar.wrecks[option.index]!;
      const { name, trait } = MODEL_TEXT[model];
      return `${name}, ${trait}. Mancano ${missing} pezzi: ${money(price)} crediti`;
    }
    case 'shelf':
      return 'Guardare i ricambi';
    case 'spare': {
      const spare = bazaar.spares[option.index]!;
      const { part, state, price } = spare;
      const mounted = isGear(part)
        ? (car.extras[bestPlace(car, part)]?.state ?? emptySlot())
        : car.parts[part]!;
      const value = partValue(state, part);
      const against = mounted.missing
        ? 'quel posto è vuoto'
        : compare(value - partValue(mounted, part));
      const worth = state.known ? `vale ${money(value)}` : `varrebbe ${money(value)}, se è sano`;
      return `${spareName(spare)} per ${money(price)} crediti (${worth}, ${against})`;
    }
    case 'loan':
      return `Farsi prestare una Vedova con 5 pezzi in meno (${money(DEBT.loan)} crediti in più di debito)`;
    case 'melt':
      return `Vendere tutto a peso per ${money(option.amount)} crediti, ${belongings(car)}`;
    case 'leave':
      return talk.role === 'client' ? 'Ci penso.' : 'Andarsene';
  }
}

/** Una riga su com'è finita all'ultimo cliente. */
export function tellNews({ kind, client, part, reputation }: News): string {
  const { name } = CLIENT_TEXT[client];
  const change = `Reputazione ${reputation > 0 ? '+' : '−'}${Math.abs(reputation)}.`;
  if (kind === 'fake') return `${name}: ${pick(FAKE_NEWS).replace('%', fakeName(part))}. ${change}`;
  if (kind === 'praise') return `${name}: ${pick(PRAISES)}. ${change}`;
  return `${name}: ${CONSEQUENCES[PARTS[part]!]}. ${change}`;
}

const fakeName = (part: number) =>
  Object.values(GEAR_TEXT)[part - PARTS.length]!.name.toLowerCase();

export function fame(reputation: number): string {
  if (reputation <= -50) return 'Ricercato dai clienti';
  if (reputation <= -15) return 'Sconsigliato';
  if (reputation < 15) return 'Sconosciuto, per ora';
  if (reputation < 50) return 'Quasi raccomandabile';
  return 'Onesto, si mormora';
}
