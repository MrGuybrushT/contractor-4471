import {
  HOT,
  REPAIR_RIVETS,
  firstMissing,
  uprightness,
  worstPart,
  type CarEvent,
  type CarState,
} from '../../sim/car.ts';
import { HARPOON } from '../../sim/cable.ts';
import { isGear } from '../../sim/gear.ts';
import { ROAD_HALF_WIDTH, roadOffset, type Leg } from '../../sim/leg.ts';
import { FAULT_LEVELS, PARTS, type Part } from '../../sim/parts.ts';
import { DEBT, sparesOf, type Bazaar } from '../../sim/trade.ts';
import { armed, fuelInReach, type Raid, type RaidEvent } from '../../sim/raid.ts';
import { partValue } from '../../sim/value.ts';
import type { PlayerState, Snapshot } from '../../sim/world.ts';
import {
  BENCH_WORK,
  inHoseReach,
  mountCost,
  repairable,
  scrapValue,
  type Item,
  type Target,
} from '../../sim/workshop.ts';
import type { Audio } from './audio.ts';
import { describe, dialogueKey, money, tellNews, type Dialogue } from './conversation.ts';
import type { Hud } from './hud.ts';
import {
  ARRIVALS,
  FAULTS,
  MODEL_TEXT,
  LINES,
  PART_NAMES,
  QUIRKS,
  RADIO,
  TOWED,
  WORKSHOP,
  nameOf,
  partName,
  pick,
} from './lines.ts';
import { CLIENT_TEXT, DEALER, LEFT, OFFICE, SOLD } from './tradeLines.ts';
import { HIKER, LOOTED, RAID_LINES, STOPPED } from './raidLines.ts';
import { distanceTo } from './raidPrompt.ts';
import type { View } from './view.ts';

const FIRST_RADIO = 45;
const RADIO_PAUSE = [70, 120] as const;
/** Da quanti metri si vede che cosa c'è per terra. */
const SPOTTING = 120;
/** Le battute di poco conto non si ripetono prima di questi secondi. */
const SMALL_TALK_PAUSE = 14;
/** Sceso dall'auto, il riepilogo dell'arrivo resta ancora un po'. */
const PANEL_SECONDS = 8;
/** Perché l'arpione non ha preso niente: serve il tempo di leggerlo. */
const MISS_MS = 2200;

const NUMBERS = ['zero', 'un', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette'];
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Racconta il viaggio: trasforma gli eventi della simulazione in suoni, sbuffi e battute. */
export class Journey {
  private lastEvent = 0;
  private lastRaidEvent = 0;
  private lastShot = 0;
  private nextRadio = FIRST_RADIO;
  private lastSmallTalk = -Infinity;
  private seconds = 0;
  private arrived = false;
  private nextRivet = 0;
  private radio: string[] = [];
  private wasHolding = 0;
  private incomplete = false;
  /** Benvenuto in officina, da dire quando le istruzioni si chiudono. */
  private welcome = '';
  private panelUntil = Infinity;
  private dialogue: Dialogue | null = null;
  private sold = false;
  private gone = 0;
  private credits = 0;
  private debt = 0;
  private harpooning = false;

  constructor(
    private readonly hud: Hud,
    private readonly audio: Audio,
    private readonly view: View,
  ) {}

  /** Nuova tratta: gli eventi già accaduti non si raccontano. `bought`: si riparte da un bazar. */
  reset(car: CarState, raid: Raid, bought: boolean): void {
    this.lastEvent = car.nextEvent - 1;
    this.lastRaidEvent = this.lastShot = raid.nextId - 1;
    this.arrived = this.sold = false;
    this.panelUntil = Infinity;
    this.nextRadio = this.seconds + FIRST_RADIO;
    this.hud.setPanel(null);
    this.wasHolding = 0;
    const missing = car.parts.filter((part) => part.missing).length;
    this.incomplete = missing > 0;
    const count = NUMBERS[missing] ?? `${missing}`;
    if (!missing) this.welcome = '';
    else if (bought) {
      const { article, name } = MODEL_TEXT[car.model];
      this.welcome = pick(WORKSHOP.bought).replace('%', `${article} ${name}`).replace('#', count);
    } else this.welcome = pick(WORKSHOP.welcome).replace('%', count);
  }

  /** Suoni del lavoro in officina, legati a ciò che si sta facendo. */
  work({ work, held }: PlayerState): void {
    if (!!held !== !!this.wasHolding && work === 'none') this.audio.handle();
    this.wasHolding = held;
    if (work === 'none' || work === 'inspect' || this.seconds < this.nextRivet) return;
    this.nextRivet = this.seconds + 0.3;
    this.audio.wrench();
  }

  /** Che cosa si può fare a piedi con ciò che si guarda. */
  handsPrompt(
    car: CarState,
    target: Target | null,
    held: Item | null,
    world: Snapshot,
    leg: Leg,
    /** L'auto è abbastanza vicina da caricarla. */
    near: boolean,
    /** Il bazar in cui ci si trova. */
    place: Bazaar,
  ): string {
    const stow = near ? ' · G: nel bagagliaio' : '';
    const fetch =
      near && world.items.some((item) => item.boot >= 0) ? 'G: prendere dal bagagliaio' : '';
    if (target?.type === 'person') {
      const { role, index } = target;
      if (role === 'dealer') return `${DEALER.name} · E: parlare`;
      if (role === 'office') return `${OFFICE.name} · E: parlare, si fa per dire`;
      const { name } = CLIENT_TEXT[place.clients[index]!.id];
      if (place.bought)
        return sparesOf(place, index).length
          ? `${name} · E: sentire che cos’ha da vendere`
          : `${name} · Non ha altro da vendere`;
      return place.sold
        ? `${name} · Auto già venduta. Una sola volta, per legge`
        : `${name} · E: trattare`;
    }
    if (target?.type === 'loot') {
      const loot = world.raid.loot[target.index]!;
      if (loot.kind === 'rivetti') return `E: prendere ${loot.amount} rivetti`;
      if (loot.kind === 'cassa') return 'E: aprire la cassa comune';
      return fuelInReach(car, loot)
        ? 'E: versare la tanica nel serbatoio'
        : 'Tanica di benzina. Avvicinare l’auto: pesa';
    }
    if (target?.type === 'wreck') {
      if (world.drained.includes(target.index)) return 'Serbatoio vuoto. Lo ha bevuto qualcuno';
      if (car.fuel > 0.95) return 'Il serbatoio è già pieno. Goderselo';
      return inHoseReach(leg, car, target.index)
        ? 'E premuto: travasare la benzina del relitto'
        : 'C’è della benzina. Avvicinare l’auto: il tubo è corto';
    }
    if (held) {
      const name = nameOf(held.part, held.state);
      if (target?.type === 'boot') return `E o G: mettere ${lower(name)} nel bagagliaio`;
      if (target?.type === 'bench') {
        const { bench } = target;
        const { rivets } = BENCH_WORK[bench];
        const gain = held.state.known ? scrapValue(held.state, bench) : 'qualche';
        const repair = repairable(held, bench)
          ? `R premuto: riparare (${rivets} rivetti su ${car.rivets}) · `
          : '';
        return `${repair}X premuto: smantellare (${gain} rivetti) · E: posare`;
      }
      const examine = held.state.known ? '' : '. Q premuto: esaminare';
      const fits = target?.type === 'slot' || target?.type === 'gear';
      if (!fits || world.bazaar.sold) return `E: posare ${lower(name)}${stow}${examine}`;
      const current = fixedAt(car, target);
      const cost = mountCost(held);
      const price = cost ? ` (${cost} rivetti su ${car.rivets})` : '';
      if (!current) return `E premuto: montare ${lower(name)}${price}`;
      const old = lower(nameOf(current.part, current.state));
      return `E premuto: montare al posto di ${old}${price}`;
    }
    if (target?.type === 'item' || target?.type === 'slot' || target?.type === 'gear') {
      const loose = target.type === 'item';
      if (!loose && world.bazaar.sold) return 'Venduta con l’auto. Non è più roba nostra';
      const { part, state } = loose ? target.item : fixedAt(car, target)!;
      const examine = state.known ? '' : ' · Q premuto: esaminare';
      const stored = loose && target.item.boot >= 0;
      const action = !loose ? 'E premuto: smontare' : stored ? 'E: prendere' : `E: prendere${stow}`;
      return `${nameOf(part, state)} · ${action}${examine}`;
    }
    if (world.bazaar.sold) return target ? 'Venduta. Il rigattiere ha altri catorci' : fetch;
    return [target ? 'E: salire' : '', fetch].filter(Boolean).join(' · ');
  }

  /** Aggiorna la conversazione in corso. Le battute si scelgono una volta sola. */
  talk(world: Snapshot, place: Bazaar, player: number): Dialogue | null {
    if (world.raid.talk?.player === player) return this.hiker(world.raid);
    const { talk } = place;
    if (!talk || talk.player !== player) {
      this.dialogue = null;
      return null;
    }
    const key = dialogueKey(talk);
    if (this.dialogue?.key !== key) {
      this.dialogue = describe(talk, place, world.career, world.car);
      this.hud.setPanel(null);
      if (talk.role === 'office') this.audio.radio();
      else this.audio.mumble(Math.min(12, 3 + Math.floor(this.dialogue.text.length / 14)));
    }
    return this.dialogue;
  }

  /** La conversazione al finestrino. */
  private hiker({ talk, index }: Raid): Dialogue {
    const { turn, options } = talk!;
    const key = `autostoppista ${index} ${turn}`;
    if (this.dialogue?.key !== key) {
      this.dialogue = {
        key,
        turn,
        speaker: HIKER.name,
        text: pick(HIKER.greetings),
        options: options.map((option) => HIKER.answers[option]),
        patience: null,
      };
      this.audio.mumble(8);
    }
    return this.dialogue;
  }

  /** Affari conclusi o sfumati, e soldi che cambiano mano. */
  private trade({ career, bazaar, car, items }: Snapshot): void {
    const debt = career.principal + career.interest;
    if (career.credits !== this.credits || debt < this.debt) this.audio.coins();
    this.credits = career.credits;
    this.debt = debt;
    if (bazaar.sold && !this.sold) {
      this.sold = true;
      this.hud.say(`${pick(SOLD)} ${inventory(car, items)} Il rigattiere ha altri catorci.`);
    }
    const gone = bazaar.clients.filter((client) => client.gone).length;
    if (gone > this.gone && !bazaar.sold && this.arrived) this.hud.say(pick(LEFT));
    this.gone = gone;
  }

  update(car: CarState, snapshot: Snapshot, driving: boolean, dt: number): void {
    this.seconds += dt;
    if (this.welcome && !this.hud.introVisible) {
      this.hud.say(this.welcome);
      this.welcome = '';
    }
    for (const { id, event } of car.events) {
      if (id <= this.lastEvent) continue;
      this.lastEvent = id;
      this.tell(event, car);
    }
    this.follow(snapshot.raid, car);
    if (snapshot.arrived && !this.arrived) this.arrive(car, snapshot);
    this.trade(snapshot);
    if (this.arrived && !driving)
      this.panelUntil = Math.min(this.panelUntil, this.seconds + PANEL_SECONDS);
    if (this.seconds > this.panelUntil) {
      this.panelUntil = Infinity;
      this.hud.setPanel(null);
    }
    // In officina l'ufficio non chiama: sa che non è ancora successo niente.
    if (!driving) this.nextRadio = Math.max(this.nextRadio, this.seconds + 20);
    if (driving && !this.arrived && this.seconds > this.nextRadio && !this.hud.speaking) {
      if (!this.radio.length) this.radio = [...RADIO];
      const [line] = this.radio.splice(Math.floor(Math.random() * this.radio.length), 1);
      this.audio.radio();
      this.hud.say(line, 'radio');
      this.nextRadio =
        this.seconds + RADIO_PAUSE[0] + Math.random() * (RADIO_PAUSE[1] - RADIO_PAUSE[0]);
    }
    if (car.repair > 0.02 && this.seconds > this.nextRivet) {
      this.nextRivet = this.seconds + 0.38;
      this.audio.rivet();
    }
  }

  /** Colpi ed eventi di chi si incontra. */
  private follow(raid: Raid, car: CarState): void {
    for (const shot of raid.shots) {
      if (shot.id <= this.lastShot) continue;
      this.lastShot = shot.id;
      this.audio.shot(shot.mine);
    }
    for (const { id, event } of raid.events) {
      if (id <= this.lastRaidEvent) continue;
      this.lastRaidEvent = id;
      this.raid(event, raid, car);
    }
    const distance = distanceTo(raid, car);
    const running = ['chase', 'race', 'leaving'].includes(raid.phase);
    this.audio.setRival(raid.car, running ? distance : null);
    this.audio.setStrain(Math.max(raid.hook?.tension ?? 0, raid.grapple?.tension ?? 0));
  }

  private raid(event: RaidEvent, raid: Raid, car: CarState): void {
    const { audio, hud } = this;
    const { effects } = this.view;
    const say = (lines: readonly string[], value = '') => hud.say(pick(lines).replace('%', value));
    switch (event.type) {
      case 'chase':
        audio.megaphone();
        say(RAID_LINES[event.why]);
        break;
      case 'rival':
        audio.megaphone();
        say(RAID_LINES.rival);
        break;
      case 'aiming':
        audio.megaphone();
        say(RAID_LINES.aiming, lower(nameOf(event.part)));
        break;
      case 'hooked':
        audio.harpoon(event.mine);
        say(
          event.mine ? RAID_LINES.hookedByUs : RAID_LINES.hookedByThem,
          lower(nameOf(event.part)),
        );
        break;
      case 'missed':
        audio.harpoon(event.mine);
        if (event.mine) hud.setHit(whyMissed(raid, car), MISS_MS);
        else say(RAID_LINES.missedByThem);
        break;
      case 'snapped':
        audio.snapped();
        say(RAID_LINES.snappedTheirs);
        break;
      case 'cut':
        audio.snapped();
        say(event.pole ? RAID_LINES.poleTheirs : RAID_LINES.cutTheirs);
        break;
      case 'torn':
        audio.partLost();
        say(
          !event.mine
            ? RAID_LINES.tornByThem
            : event.stowed
              ? RAID_LINES.tornByUs
              : RAID_LINES.tornOnRoad,
          nameOf(event.part),
        );
        break;
      case 'shielded':
        audio.struck(true);
        effects.impact(car, 0.06);
        if (event.broken) say(RAID_LINES.shieldBroken, nameOf(event.part));
        else hud.setHit(`Parato: ${lower(nameOf(event.part))}`);
        break;
      case 'outsold':
        say(RAID_LINES.outsold, lower(CLIENT_TEXT[event.client].name));
        break;
      case 'outran':
        say(RAID_LINES.outran);
        break;
      case 'sated':
        say(RAID_LINES.sated);
        break;
      case 'hiker': {
        if (event.truth === 'bait') break;
        if (event.truth === 'payer') audio.coins();
        const what = event.part >= 0 ? lower(nameOf(event.part)) : money(event.credits);
        say(HIKER.truths[event.truth], what);
        break;
      }
      case 'struck': {
        audio.struck(false);
        effects.impact(raid.car, 0.12);
        const name = nameOf(event.part);
        const loose = isGear(event.part) ? 'Allentata' : 'Colpito';
        hud.setHit(event.broken ? `${name}: distrutto` : `${loose}: ${lower(name)}`);
        break;
      }
      case 'ducked':
        audio.struck(false);
        hud.setHit('Colpito: il cappello');
        this.smallTalk(RAID_LINES.ducked);
        break;
      case 'wounded':
        audio.struck(true);
        effects.impact(car, 0.1);
        break;
      case 'rammed':
        audio.hit(event.force);
        break;
      case 'noAmmo':
        say(RAID_LINES.noAmmo);
        break;
      case 'beaten': {
        audio.partLost();
        const stopped = STOPPED[PARTS[event.part]!];
        const lines = raid.kind === 'rival' ? RAID_LINES.rivalBeaten : RAID_LINES.morale;
        hud.say(`${stopped ?? pick(lines)} ${RAID_LINES.loot[0]}`);
        break;
      }
      case 'escaped':
        say(RAID_LINES.escaped);
        break;
      case 'robbed':
        audio.partLost();
        if (event.credits) say(RAID_LINES.robbedCredits, money(event.credits));
        else if (event.part >= 0) say(RAID_LINES.robbedPart, lower(nameOf(event.part)));
        else if (event.rivets > 0) say(RAID_LINES.robbedRivets, `${event.rivets}`);
        else say(RAID_LINES.alms, `${-event.rivets}`);
        break;
      case 'looted':
        audio.scrapped();
        say(LOOTED[event.kind], money(event.amount));
        break;
    }
  }

  /** Il tasto dell'arpione: quando non parte niente si dice perché. Al resto pensa il server. */
  harpoon(pressed: boolean, raid: Raid, car: CarState): void {
    const fresh = pressed && !this.harpooning;
    this.harpooning = pressed;
    if (!fresh || raid.hook) return;
    if (raid.grapple) this.hud.setHit('Prima il loro cavo: clic per sparargli', MISS_MS);
    else if (nobodyAround(raid, car)) this.hud.setHit(NOBODY, MISS_MS);
    else if (raid.hookReload > 0) this.hud.setHit('Il verricello si sta riavvolgendo', MISS_MS);
  }

  /** Che cosa c'è di buono più avanti, visto dal finestrino. */
  private roadside({ items, drained }: Snapshot, car: CarState, leg: Leg): string {
    const [x, , z] = car.position as [number, number, number];
    const ahead = items.filter((item) => {
      const distance = z - item.z;
      return item.boot < 0 && item.holder < 0 && distance > 5 && distance < SPOTTING;
    });
    if (!ahead.length || z > leg.length - 60) return '';
    const nearest = ahead.reduce((a, b) => (b.z > a.z ? b : a));
    const heap = ahead.filter((item) => Math.abs(item.z - nearest.z) < 7);
    const offset = roadOffset(leg, nearest.x, nearest.z);
    // Si viaggia verso −Z: la destra di chi guida è +X.
    const side =
      Math.abs(offset) < ROAD_HALF_WIDTH - 1 ? 'in mezzo' : offset > 0 ? 'a destra' : 'a sinistra';
    const where = `${side}, tra ${10 * Math.max(1, Math.round(Math.hypot(nearest.x - x, nearest.z - z) / 10))} m`;
    const best = heap.reduce((a, b) =>
      partValue(b.state, b.part) > partValue(a.state, a.part) ? b : a,
    );
    const value = `${nameOf(best.part, best.state)}, ${money(partValue(best.state, best.part))} crediti`;
    const wreck = leg.salvage.findIndex((spot) => Math.abs(spot.z - nearest.z) < 8);
    if (wreck < 0) return `Per terra ${where}: ${value}`;
    const fuel = drained.includes(wreck) ? '' : ' e benzina';
    const owners = leg.salvage[wreck]!.guarded ? '. Troppo in ordine: avrà dei proprietari' : '';
    return `Relitto ${where}. Il meglio: ${value}${fuel}${owners}`;
  }

  /** Che cosa si può fare adesso, se vale la pena dirlo. */
  prompt(car: CarState, world: Snapshot, leg: Leg): string {
    if (car.engineOn && car.heat > HOT)
      return car.heat > 1
        ? 'Il motore sta fondendo! Fermarsi e spegnerlo con X'
        : 'Motore bollente: rallentare, o fermarsi e spegnerlo con X';
    if (Math.hypot(...car.velocity) > 0.7) return this.roadside(world, car, leg);
    const missing = firstMissing(car);
    if (missing >= 0)
      return `Così non si va da nessuna parte. Manca: ${lower(PART_NAMES[PARTS[missing]!][0])}. E: scendere`;
    const broke = car.rivets < REPAIR_RIVETS;
    const orTow = ` · T premuto: carro attrezzi (${money(DEBT.tow)} di debito)`;
    if (uprightness(car) < 0.5) return 'Tenere premuto R: raddrizzare l’auto';
    if (car.fuel <= 0.05)
      return broke
        ? `Tenere premuto R: succhiare il fondo della tanica${orTow}`
        : 'Tenere premuto R: spremere le taniche';
    const worst = worstPart(car);
    if (worst < 0) {
      if (car.cranking > 0) return '';
      return car.engineOn ? 'X: spegnere il motore · E: scendere' : 'W o X: avviare il motore';
    }
    const name = lower(partName(PARTS[worst]!, car.parts[worst]!.fit));
    if (!broke)
      return `Tenere premuto R: rattoppare ${name} (${REPAIR_RIVETS} rivetti su ${car.rivets})`;
    if (car.parts[worst]!.health < FAULT_LEVELS[1])
      return `Tenere premuto R: legare ${name} col fil di ferro, gratis e si vede${orTow}`;
    return `Servirebbero rivetti per: ${name}. Regge ancora`;
  }

  private arrive(car: CarState, snapshot: Snapshot): void {
    this.arrived = true;
    const minutes = Math.floor(snapshot.elapsed / 60);
    const seconds = Math.floor(snapshot.elapsed % 60);
    const broken = car.parts.filter((p) => p.health < 0.25).length;
    this.audio.repaired();
    this.hud.setPanel({
      title: 'Bazar',
      lines: [
        snapshot.bazaar.towed ? pick(TOWED) : pick(ARRIVALS),
        `Viaggio numero ${snapshot.trip}: ${minutes} min ${seconds} s. Rivetti avanzati: ${car.rivets}.`,
        broken
          ? `Gruppi da non mostrare al cliente: ${broken}.`
          : 'Niente di rotto in vista. Il cliente si insospettirà.',
        ...(snapshot.bazaar.towed
          ? [`Carro attrezzi dell’Ufficio: ${money(DEBT.tow)} crediti sul debito.`]
          : []),
        `L’ufficio ha aggiunto ${money(snapshot.bazaar.charged)} crediti di interessi.`,
        'Chi compra l’auto compra tutto ciò che c’è montato, accessori compresi. Il bagagliaio resta a noi.',
        ...snapshot.bazaar.news.map(tellNews),
      ],
      action: snapshot.driver === null ? 'Trovare un cliente' : 'E: scendere e trovare un cliente',
    });
  }

  private smallTalk(lines: readonly string[]): void {
    if (this.hud.speaking || this.seconds - this.lastSmallTalk < SMALL_TALK_PAUSE) return;
    this.lastSmallTalk = this.seconds;
    this.hud.say(pick(lines));
  }

  private tell(event: CarEvent, car: CarState): void {
    const { audio, hud } = this;
    const { effects, vehicle } = this.view;
    switch (event.type) {
      case 'fault':
        hud.say(FAULTS[PARTS[event.part]!][event.level - 1]!);
        if (event.level === 3 || PARTS[event.part] === 'carrozzeria') audio.partLost();
        break;
      case 'hit':
        audio.hit(event.force);
        effects.impact(car, event.force);
        if (event.force > 0.35) this.smallTalk(LINES.bigHit);
        break;
      case 'landing':
        audio.landing(event.force);
        effects.impact(car, event.force * 0.5);
        if (event.force > 0.9) this.smallTalk(LINES.landing);
        break;
      case 'puncture':
        audio.puncture();
        break;
      case 'wheelLost':
        audio.partLost();
        break;
      case 'backfire':
        audio.backfire();
        effects.burst(vehicle.root, car);
        this.smallTalk(LINES.backfire);
        break;
      case 'stall':
        audio.stall();
        this.smallTalk(LINES.stall);
        break;
      case 'gearSlip':
        audio.gearSlip();
        this.smallTalk(LINES.gearSlip);
        break;
      case 'repaired':
        audio.repaired();
        hud.say(pick(LINES.repaired));
        break;
      case 'quirk':
        this.smallTalk(QUIRKS[PARTS[event.part]!] ?? LINES.gearSlip);
        if (PARTS[event.part] === 'freni') audio.partLost();
        if (PARTS[event.part] === 'batteria') audio.stall();
        break;
      case 'mounted':
        audio.mounted();
        if (this.incomplete && car.parts.every((part) => !part.missing)) {
          this.incomplete = false;
          hud.say(pick(WORKSHOP.ready));
        }
        break;
      case 'unmounted':
        audio.unmounted();
        break;
      case 'exposed':
        hud.say(pick(LINES.exposed).replace('%', lower(nameOf(event.part))));
        break;
      case 'inspected':
      case 'stored':
        audio.handle();
        break;
      case 'cranking':
        audio.crank(car.cranking);
        break;
      case 'started':
        audio.started();
        if (event.bump) this.smallTalk(LINES.bumpStart);
        break;
      case 'noStart':
        audio.noStart();
        hud.say(pick(LINES.noStart));
        break;
      case 'engineOff':
        audio.stall();
        break;
      case 'scrapped':
        audio.scrapped();
        hud.say(pick(LINES.scrapped).replace('%', `${event.rivets}`));
        break;
      case 'wired':
        audio.repaired();
        hud.say(pick(LINES.wired));
        break;
      case 'benchRepaired':
        audio.repaired();
        hud.say(pick(LINES.benchRepaired));
        break;
      default:
        hud.say(pick(LINES[event.type]));
    }
  }
}

const NOBODY = 'Arpione: qui non c’è nessuno da alleggerire';

/** Chi è in agguato non si annuncia: finché è lontano, non c'è. */
const nobodyAround = (raid: Raid, car: CarState): boolean =>
  !armed(raid) || (raid.phase === 'waiting' && distanceTo(raid, car) > SPOTTING);

function whyMissed(raid: Raid, car: CarState): string {
  if (nobodyAround(raid, car)) return NOBODY;
  if (!raid.car.extras.some(Boolean)) return 'Non hanno più accessori. Solo rimpianti';
  const distance = distanceTo(raid, car);
  return distance > HARPOON.range
    ? `Troppo lontani: ${Math.round(distance)} m, il cavo arriva a ${HARPOON.range}`
    : 'Appena fuori tiro: avvicinarsi un po’';
}

/** Ciò che sta montato dove si guarda, null se il posto è vuoto. */
function fixedAt(
  car: CarState,
  target: Extract<Target, { type: 'slot' | 'gear' }>,
): { part: number; state: Part } | null {
  if (target.type === 'gear') return car.extras[target.place] ?? null;
  const state = car.parts[target.part]!;
  return state.missing ? null : { part: target.part, state };
}

/** Che cosa se n'è andato con l'auto e che cosa resta. */
function inventory(car: CarState, items: readonly Item[]): string {
  const extras = car.extras.filter((gear) => gear).length;
  const stored = items.filter((item) => item.boot >= 0).length;
  const gone = !extras
    ? 'I pezzi montati'
    : `I pezzi montati e ${extras === 1 ? 'l’accessorio' : `i ${extras} accessori`}`;
  const kept = !stored
    ? 'Il bagagliaio era vuoto.'
    : `Ciò che c’è nel bagagliaio (${stored}) resta a noi e passa sull’auto nuova.`;
  return `${gone} sono andati con lei. ${kept}`;
}
