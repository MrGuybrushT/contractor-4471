import { box, contact, movable, type Body } from './body';
import { SEDAN, type Car, type Controls } from './car';
import { PITCH_X, PITCH_Z, ROAD, WALL, BLOCK_X, BLOCK_Z, town } from './city';
import { chaseControls, createNav, freeSpot, sees, type Nav } from './nav';
import { closeShop, driveIn, parked, stepShop, workshop, type Serve, type Shop } from './shop';
import { boss, FENCES, GRIEF, hunter, NEED, spares, wares, type Goods } from './fence';
import { stepPrologue } from './prologue';
import { bribe } from './exit';
import { borrowed, bring, BLOWS, change, cleared, dirge, giveBack, takenBack, disputed, HOOKED, dispose, hijack, ordinary, organs, parcel, settle, share, stow, tip } from './missions';
import { buyHome, buyWash, collect, hide, homePrice, INVOICE } from './trade';
import { business, offer, recover, take } from './business';
import { createPact, sign, torn, type Pact } from './patto';
import { along } from './plan';
import { createCover, freight, hearsing, LOADS, stepCover } from './carro';
import { donor, fillPrice, level as fuelLevel, nuclear, refuel, siphon, starve, starveHero, stepFuel, type Tank } from './fuel';
import { bench, best, createDen, createDoor, createShelf, fit, improve, inside, owns, room, SIEGE, stepDoor, threshold, vault, works, wrench, type Den, type Door, type Shelf, type Work } from './den';
import { stepStory } from './story';
import { gripPrice, HUNT, type Claw } from './claw';
import { ALWAYS_DAY, dark, glare, isNight, sleep, stepClock } from './clock';
import { createLurk, stepLurk, type Lurk } from './lurk';
import { admitted, cost, createWard, elsewhere, keep, kerb, lodge, price as asking, restoreHulk, sellHulk, stepWard, type Ward } from './ward';
import { BIG, bounty, charred, createMule, graft, hookable, PART_LIST, renew, revamp, revive, ruin, unhook, unloading, type Mule, type Bulk, type Tow } from './tow';
import { DOSE, DOSES, EXTRA_LIST, EXTRAS, FOUND, GEAR_LIST, LAUGH, UNIQUE, breathe, heapSpec, PARTS, shield, type Breath, TOP_GRADE, type Extra, type Extras, type Gear, type Grades } from './parts';
import { send, stepPhone, WELCOME, type Mail } from './phone';
import { FORK } from './patto';
import { ADDRESSES, circle, close, createTrade, DEBT, HOT, knock, late, toll, deliver, deposit, fence, money, net, note, pay, pickUp, RATE, refresh, sellParcel, short, stepTrade, withdraw, worth, type Contract, type Stop, type Trade, rate } from './trade';
import type { World } from './world';

/** Il giro del quartiere: un pezzo si ruba, l'altro si paga, poi si rimette in moto il rottame e si lavora per andarsene. */
export type Part = 'batteria' | 'carburatore';
export type Spot = 'ines' | 'attilio' | 'rottame' | 'auto' | 'banca' | 'sosta' | 'officina' | 'carcassa' | 'guardia' | 'casa' | 'lavaggio' | 'debitore' | 'preda' | 'tubo' | 'resti' | 'gancio' | 'ricovero' | 'accettazione';
export interface Notice { kind: 'avviso' | 'preso' | 'seminato' | 'fuga' | 'pezzo' | 'colpo' | 'vuoto' | 'ingolfato' | 'acceso' | 'vetro' | 'citofono' | 'soldi' | 'argano' | 'tonfo' | 'riavvio' | 'messaggio' | 'boom' | 'crollo' | 'squillo' | 'salvato' | 'scoppio' | 'sparo' | 'gancio' | 'strappo' | 'sonno' | 'voce' | 'risata' | 'campana'; text: string }
export interface Crank { /** Solo nel prologo: secondi da quando lo scoppio ha spento il motore. */ stall?: number; hits: number; beat: number; window: number; gas: boolean; time: number; /** Giri del motore che ci prova, per il suono. */ rev: number }
export interface Job extends Trade {
  /** Chi spedisce e chi riceve, e lo sportello di Mezzavita. */
  stops: Stop[]; bank: Shop; garage: Shop;
  /** Quartieri lasciati alle spalle. */ city: number;
  /** Il fuoristrada è saltato in aria; da quanti secondi, se è appena successo. */ boom: boolean; blast: number;
  /** Pezzi, carrozzeria e ammaccature (0-100) del rottame. */ grades: Grades; extras: Extras; dents: number;
  /** Pressione del turbo e temperatura del motore. */ breath: Breath; /** Protossido rimasto nella bombola, da 0 a 1; secondi di risata in corso; secondi prima che la campanella dei freni da tram possa risuonare. */ gas: number; giggle: number; bell: number;
  /** Prima corsa, con le scorie sul tetto; strada fatta in tutto (m), caduta in corso (secondi, o -1) e buco rimasto. */ prologue: boolean; driven: number; drop: number; hole: { x: number; z: number } | null;
  /** Furti riusciti a chi comanda in questo quartiere. */ heists: number;
  /** Carcasse da cui si può smontare qualcosa, e quelle già svuotate. */ hulks: Body[]; stripped: number[]; /** Il fuoristrada da recuperare, e quello che sta trainando: il traino non si salva. */ mule: Mule; tow: Tow | null; /** Carcasse rimesse in vendita, e quelle che tornano. */ ward: Ward; /** Quartiere in cui si trova l'auto che non si usa. */ kennel: number; /** Gancio da tetto comprato dagli Sbrega e montato sul fuoristrada. */ grip: boolean; /** Con chi si è fatto il patto su Mezzavita, e quanto costa. */ pact: Pact; /** Meta scelta sul telefono: la sua lettera, o niente. */ pin: string; /** Prova del gancio: c'è solo mentre la si prova. */ claw: Claw | null; /** Chi insegue è un cliente truffato, non chi comanda nel quartiere. */ client: boolean;
  /** Ora del giorno, in secondi dalle 7, vedi `clock.ts`; fari accesi; chi aspetta fuori dal garage. */ sun: number; lights: boolean; lurk: Lurk; /** Chi insegue ha passato la notte ad aspettare: è in piedi da ore, e si vede. */ weary: boolean;
  /** Benzina, da 0 a 1, e relitti già svuotati. */ fuel: Tank; dry: number[];
  /** Episodi della storia già raccontati. */ told: string[];
  /** La guardia è stata pagata. */ open: boolean;
  /** Secondi per cui chi insegue vede le stelle, dopo un colpo di paraurti. */ daze: number; /** Chi è venuto a cercarti ti ha trovato. */ met: boolean;
  /** Contanti. Non lasciano traccia, e si perdono. */
  cash: number; have: Record<Part, boolean>; mounted: Record<Part, boolean>; runs: boolean;
  places: { ines: { x: number; z: number; yaw: number }; attilio: { x: number; z: number; yaw: number }; heap: { x: number; z: number; yaw: number } };
  /** Refurtiva a bordo durante la fuga. */
  loot: Goods | null;
  phase: 'calma' | 'fuga' | 'rientro'; clock: number; lost: number; pinned: number; seen: boolean;
  escapes: number; caught: number; best: number;
  /** Dove l'inseguitore ha visto l'auto l'ultima volta: è lì che va, non dove sei davvero. */
  last: { x: number; z: number; vx: number; vz: number };
  crank: Crank | null; nav: Nav;
  /** Il negozio di Ines e il servizio in corso, se c'è. */
  shop: Shop; serve: Serve | null;
  /** Migliorie del garage, pezzi sullo scaffale, saracinesca e pagina aperta parlando col garage. */ den: Den; shelf: Shelf; door: Door; desk: '' | 'lavori' | 'ponte';
  /** Per quanti secondi ancora l'auto brilla, dopo l'autolavaggio. */ shine: { hero: number; heap: number };
  /** Messaggi arrivati, dal più recente, e in viaggio. */
  mail: Mail[]; post: Mail[]; bumps: { hero: number; heap: number };
}
export type Act = 'ricarica' | 'carro' | 'scarica' | 'rendi' | 'socio' | 'patto' | 'recupera' | 'rientra' | 'dormi' | 'rinnova' | 'argano' | 'mulo' | `mulo-${Bulk}` | 'innesta' | 'resuscita' | 'ricovera' | 'scambio' | 'sana' | 'trucco' | 'sgancia' | 'pieno' | 'pienoconto' | 'succhia' | `gira-${Gear | Extra}` | `lavoro-${Work}` | 'lavori' | 'ponte' | 'chiudi' | 'riscuoti' | 'mancia' | 'grazia' | 'furto' | 'cedi' | 'organi' | 'tieni' | 'cambia' | 'doppio' | 'doppioconto' | 'casa' | 'lavaggio' | 'montararo' | 'vendiraro' | 'nascondi' | 'riprendi' | 'segna' | 'incassa' | 'paga2' | 'ruba2' | 'pezzo' | Gear | Extra | 'ripara' | 'meccanica' | 'carrozzeria' | 'indietro' | 'smonta' | 'corrompi' | 'compra' | 'spegni' | 'offri' | 'ruba' | 'paga' | 'monta' | 'avvia' | 'via' | 'carica' | 'contanti' | 'conto' | 'vendi' | 'versa' | 'preleva' | 'varco' | 'tutto' | 'rata' | 'salda';
export interface Choice { act: Act; label: string; no?: string }
export interface Talk { spot: Spot; who: string; text: string; choices: Choice[] }

export { SIEGE };
export const PRICE = 90, OFFER = 60, DEAL = 75;
export const LOST_AFTER = 3.5, PINNED_AFTER = 3;
/** Per quanto chi insegue segue ancora la scia, dopo averti perso di vista. Quella verde del reattore dura di più. */
export const patience = (w: World): number => LOST_AFTER * (nuclear(w) ? 1.5 : 1);
const BEATS = 3, WINDOW = 0.9;
/** Attilio spende sull'auto dopo ogni furto riuscito. L'ultimo gradino è il tetto: la fuga deve restare vincibile anche col fuoristrada. */
export interface Tune { /** Vantaggio alla partenza, s. */ head: number; /** Velocità di crociera, m/s. */ top: number; /** Gas quando è addosso e a media distanza. */ close: number; mid: number; /** Per quanto intuisce dove sei andato, s. */ hunch: number; /** Quota della potenza piena: cresce con l'auto di chi scappa. */ power: number }
export const TUNES: readonly Tune[] = [
  { head: 2.8, top: 23, close: 0.6, mid: 0.8, hunch: 1.1, power: 1 },
  { head: 2.6, top: 24, close: 0.62, mid: 0.84, hunch: 1.2, power: 0.45 },
  { head: 2.2, top: 27, close: 0.7, mid: 0.94, hunch: 1.5, power: 0.75 },
  { head: 1.9, top: 29, close: 0.75, mid: 1, hunch: 1.7, power: 0.9 },
  { head: 1.8, top: 30, close: 0.8, mid: 1, hunch: 1.8, power: 1 },
  { head: 1.7, top: 31, close: 0.85, mid: 1, hunch: 1.9, power: 1.1 },
];
/** Dal secondo quartiere chi insegue spende quanto te: ogni miglioria oltre il necessario gli costa il sonno, e un pezzo nuovo. Attilio no: ha già venduto il frigo. */
const FEAR = 4;
export const fear = (j: Job): number => (j.city ? Math.max(0, Math.min(FEAR, j.grades.motore + j.grades.gomme + (j.extras.turbo ? 1 : 0) - NEED[level(j)]!)) : 0);
export function rivalTune(j: Job, step = level(j)): Tune { const t = TUNES[step]!, e = fear(j); return e ? { head: t.head - 0.1 * e, top: t.top + 0.7 * e, close: Math.min(0.92, t.close + 0.025 * e), mid: Math.min(1, t.mid + 0.02 * e), hunch: t.hunch + 0.05 * e, power: t.power + 0.07 * e } : t; }
export const level = (j: Job): number => (j.city || j.runs ? Math.min(boss(j).from + j.heists + (j.city ? 0 : 1), boss(j).to) : 0);
/** Il cliente truffato non è del mestiere: ha ragione, che di solito non basta. */
const irate = (j: Job): Tune => ({ head: 2.6, top: 22 + Math.min(j.city, 3), close: 0.55, mid: 0.78, hunch: 0.9, power: 0.45 + 0.1 * Math.min(j.city, 3) });
/** Il rottame è abbastanza preparato per provarci? Il fuoristrada non fa testo: serve solo per il primo furto. */
export const ready = (j: Job): boolean => j.grades.motore + j.grades.gomme + (j.extras.turbo ? 1 : 0) >= NEED[level(j)]!;

export function createJob(w: World): Job {
  const lot = (i: number, j: number): [number, number] => [i * PITCH_X + WALL, j * PITCH_Z + WALL];
  if (w.city.plan) return placed(w);
  const by = (k: string): [number, number] => { const l = w.city.lots.find((q) => q.kind === k)!; return [l.x0, l.z0]; }, [px, pz] = by('piazza'), [dx, dz] = by('deposito'), [mx, mz] = ((l) => [l.x0, l.z0])(w.city.lots.filter((q) => q.kind === 'macerie').sort((a, b) => a.x0 - b.x0 || b.z0 - a.z0)[0]!) as [number, number];
  // Ines nel gabbiotto dell'area di servizio, accanto all'attività; Attilio davanti al deposito; il rottame tra le macerie
  const ines = { x: px + 24.5, z: pz + 7.1, yaw: 0 }, stall = box(ines.x, ines.z, 1.5, 1.1, 0, 2.7); w.city.statics.push(stall); w.add(stall);
  const attilio = freeSpot(w, dx + BLOCK_X / 2 + 2.51, dz + BLOCK_Z - 3.18, Math.PI, 2.1, 0.9), heap = freeSpot(w, mx + 27, mz + BLOCK_Z - 6, 0.5 + Math.PI, 2.1, 0.9);
  park(w, w.chaser, attilio); park(w, w.heap, heap);
  // la banca e gli indirizzi si aggiungono dopo: chi c'era già non si sposta
  const [bx, bz] = lot(3, 1), booth = freeBooth(w, bx + 34, bz), desk = box(booth.x, booth.z, 1, 0.8, 0, 2.4); w.city.statics.push(desk); w.add(desk);
  const stops = ADDRESSES.map(({ lot: [i, k], dx, ...a }): Stop => { const [x, z] = lot(i, k), p = freeStop(w, x + dx, z - 1.25, [ines, booth]), post = box(p.x, p.z, 0.4, 0.2, 0, 1.5); w.city.statics.push(post); w.add(post); return { ...a, ...p }; });
  const hulks = w.city.wrecks.filter((o) => w.city.lots.some((l) => o.x > l.x0 + 9 && o.x < l.x1 - 9 && o.z > l.z0 + 9 && o.z < l.z1 - 9)).sort((a, b) => a.x + a.z - b.x - b.z).slice(0, FOUND.length);
  return blank(w, { ines, attilio, heap }, booth, stops, hulks);
}
/** Con una pianta vera i posti sono già decisi: si controlla solo che siano liberi. */
function placed(w: World): Job {
  const p = w.city.plan!, put = (b: Body) => { w.city.statics.push(b); w.add(b); return b; }, ines = { x: p.sites.ines[0], z: w.city.station ? w.city.station.z + 7.1 : p.sites.ines[1] + 3, yaw: 0 }, booth = { x: p.sites.banca[0], z: p.sites.banca[1] + 3, yaw: 0 }; put(box(ines.x, ines.z, 1.5, 1.1, 0, 2.7)); put(box(booth.x, booth.z, 1, 0.8, 0, 2.4));
  const stops = p.stops.map(([x, z, yaw], i): Stop => { const { lot: _, dx: __, ...a } = ADDRESSES[i]!; put(box(x, z, 0.4, 0.2, yaw, 1.5)); return { ...a, x, z, yaw }; });
  const attilio = freeSpot(w, ...p.boss, Math.PI, 2.1, 0.9), heap = freeSpot(w, ...p.heap, 0.5, 2.1, 0.9); park(w, w.chaser, attilio); park(w, w.heap, heap);
  return blank(w, { ines, attilio, heap }, booth, stops, [...w.city.hulks].sort((a, b) => a.x + a.z - b.x - b.z).filter((_, i, l) => i % Math.max(1, Math.floor(l.length / FOUND.length)) === 0).slice(0, FOUND.length));
}
/** Una partita ancora da giocare. */
function blank(w: World, { ines, attilio, heap }: Job['places'], booth: { x: number; z: number }, stops: Stop[], hulks: Body[]): Job {
  const { garage } = w.city; return {
    ...createTrade(), garage: workshop(garage), hulks, stripped: [], mule: createMule(), tow: null, ward: createWard(), kennel: 0, grip: false, pact: createPact(), pin: '', claw: null, client: false, sun: ALWAYS_DAY, lights: true, lurk: createLurk(), weary: false, fuel: { hero: 1, heap: 1 }, gas: 0, giggle: 0, bell: 0, dry: [], city: 0, boom: false, blast: -1, grades: { motore: 0, gomme: 0, ammortizzatori: 0, freni: 0 }, extras: { turbo: false, rollbar: false, grate: false, davanti: false, dietro: false, gas: false, reattore: false }, dents: 0, breath: { boost: 0, heat: 0, boiled: false }, heists: 0, told: [], open: false, prologue: false, driven: 0, drop: -1, hole: null, daze: 0, met: false, stops, bank: driveIn(booth), cash: 100, have: { batteria: false, carburatore: false }, mounted: { batteria: false, carburatore: false }, runs: false,
    places: { ines, attilio, heap }, loot: null, phase: 'calma', clock: 0, lost: 0, pinned: 0, seen: true, escapes: 0, caught: 0, best: 0, last: { x: 0, z: 0, vx: 0, vz: 0 }, crank: null, nav: createNav(w), shop: driveIn(ines), serve: null, mail: [], post: WELCOME(0, w.city.name, 0).map(([from, text, at]) => ({ from, text, at })), bumps: { hero: 0, heap: 0 }, den: createDen(), shelf: createShelf(), door: createDoor(), desk: '', shine: { hero: 0, heap: 0 },
  };
}

/** Davanti a questi ingressi si passa con l'auto: niente cassette, niente cartelli. `desks` sono gli sportelli su strada. */
export function blocks(w: World, p: { x: number; z: number }, desks: { x: number; z: number }[]): boolean {
  const { wash, home, garage, exit, station } = w.city, at = (o: { x: number; z: number }, half: number, z0: number, z1: number) => Math.abs(p.x - o.x) < half && p.z > o.z + z0 && p.z < o.z + z1;
  if (station && p.x > station.x + 5 && p.x < station.x + 44 && p.z > station.z - 4 && p.z < station.z + 14) return true;
  return at(wash, 6, -15, 13) || at(home, 5, -13, 10) || at(garage, 5, -13, 10) || at(exit, 12, -7, 7) || desks.some((d) => at(d, 5.5, -7, 2));
}
/** La cassetta di un indirizzo: resta sul suo lato di strada, il più vicino possibile a dove dovrebbe stare. */
function freeStop(w: World, x: number, z: number, desks: { x: number; z: number }[]): { x: number; z: number; yaw: number } {
  for (let k = 0; k < 40; k++) { const p = freeSpot(w, x + (k % 2 ? -1 : 1) * Math.ceil(k / 2), z, 0, 0.4, 0.2); if (!blocks(w, p, desks) && (!k || Math.abs(p.z - z) < 1.5)) return p; }
  return freeSpot(w, x, z, 0, 0.4, 0.2);
}

/** Lo sportello della banca: arretrato se l'isolato è aperto, altrimenti contro la facciata, sul marciapiede. Mai in carreggiata, e con la corsia sgombra anche per arrivarci. */
function freeBooth(w: World, x: number, z: number): { x: number; z: number; yaw: number } {
  const off = (v: number, pitch: number) => Math.abs(v - pitch * Math.round(v / pitch));
  for (let k = 0; k < 90; k++) for (const back of [3, -1.05]) {
    const p = { x: x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, z: z + back, yaw: 0 }, desk = box(p.x, p.z, 1.1, 0.95, 0, 2.4), lane = box(p.x, p.z - 2.9, 5, 1.2, 0, 2), way = box(p.x, p.z - 3.4, 8.5, 2.2, 0, 2);
    if (off(p.x, PITCH_X) < WALL + 6 || off(p.z, PITCH_Z) < ROAD + 1) continue;
    if ([desk, lane].some((q) => w.near(q.x, q.z).some((o) => contact(q, o))) || [desk, way].some((q) => w.loose.some((o) => contact(q, o)))) continue;
    if (w.city.lamps.some((l) => Math.abs(l.x - p.x) < 2.4 && Math.abs(l.z - p.z) < 3) || w.props.some((o) => Math.abs(o.x - p.x) < 1.05 && Math.abs(o.z - p.z) < 1)) continue;
    if ([-4, -2, 0, 2, 4].every((i) => w.ground(lane.x + i, lane.z) < 0.2) && w.ground(p.x, p.z) < 0.2) return p;
  }
  return freeSpot(w, x, z + 3, 0, 1, 0.8);
}

/** Un'auto ferma è un oggetto pesante come i relitti: si può urtare e spostare. */
function park(w: World, car: Car, at: { x: number; z: number; yaw: number }): void {
  Object.assign(car.body, { x: at.x, z: at.z, yaw: at.yaw, vx: 0, vz: 0, r: 0, top: 1.4 }); Object.assign(car, { y: w.ground(at.x, at.z), vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, steer: 0, speed: 0, load: 0, rpm: 0, slip: [0, 0] });
  if (!w.loose.includes(car.body)) w.loose.push(movable(car.body, car.spec.mass));
}
function wake(w: World, car: Car): void { const i = w.loose.indexOf(car.body); if (i >= 0) w.loose.splice(i, 1); car.body.top = 1.8; car.body.invInertia = 1 / (car.spec.mass * 1.75); car.y = w.ground(car.body.x, car.body.z); }

const say = (w: World, kind: Notice['kind'], text: string): void => { w.notices.push({ kind, text }); };
/** Rimette in pari l'auto con i pezzi montati e le botte prese. */
/** Spinta del momento: turbo in pressione, V6 bollente. */
export function throttle(w: World, gas: number, dt: number): void { const j = w.job; stepFuel(w, gas, dt); starveHero(w); if (w.car === w.heap && !j.crank) { const was = j.breath.boiled, k = breathe(j.breath, j.grades, j.extras, gas, w.heap.rpm, dt); const s = heapSpec(j.grades, j.extras, j.dents), up = j.giggle > 0; w.heap.spec.power = starve(w, s.power * k * (up ? LAUGH.power : 1)); w.heap.spec.pull = s.pull * (up ? LAUGH.pull : 1); if (j.breath.boiled && !was) say(w, 'vuoto', 'Il V6 bolle. Un attimo senza gas e si riprende.'); } }
/** Una bombola piena, dalla Dottoressa: nel primo quartiere costa quanto un terzo di consegna. */
export const dose = (j: Job): number => 40 * rate(j);
/** Una dose di protossido. Vero se è servita a qualcosa. */
export function laugh(w: World): boolean {
  const j = w.job; if (w.car !== w.heap || !j.extras.gas || j.crank || j.serve || !j.runs) return false;
  if (j.giggle > 0) return true; if (j.gas < 0.5 / DOSES) { say(w, 'vuoto', 'Bombola vuota. La ricarica la Dottoressa Bielle, che di cavalli ne capiva.'); return true; }
  j.gas = Math.max(0, j.gas - 1 / DOSES); j.giggle = DOSE; say(w, 'risata', ''); return true;
}
/** Quello che i pezzi unici fanno ai comandi: la risata scuote lo sterzo, i freni da tram suonano a chi sta davanti. */
export function twitch(w: World, c: Controls, dt: number): Controls {
  const j = w.job; j.giggle = Math.max(0, j.giggle - dt); j.bell = Math.max(0, j.bell - dt); if (w.car !== w.heap) return c;
  if (c.brake > 0.6 && !j.bell && j.grades.freni === TOP_GRADE && w.car.speed > 9 && w.car.body.vx * Math.cos(w.car.body.yaw) - w.car.body.vz * Math.sin(w.car.body.yaw) > 0) { j.bell = 6; say(w, 'campana', ''); }
  return j.giggle > 0 ? { ...c, steer: Math.max(-1, Math.min(1, c.steer * LAUGH.sharp + LAUGH.twitch * (Math.sin(w.time * 23) + 0.6 * Math.sin(w.time * 37)))) } : c;
}
export function refit(w: World): void {
  const { heap: c, job: j } = w, m = (c.spec = heapSpec(j.grades, j.extras, j.dents)).mass, b = c.body; b.invMass = 1 / m; b.invInertia = w.car === c ? 1 / (m * 1.75) : 3 / (m * (b.hl * b.hl + b.hw * b.hw));
}
/** Un urto dell'auto che si guida, col punto d'impatto lungo l'asse: ammacca, e il pacco se ne accorge. */
export function jolt(w: World, v: number, along: number): void {
  const j = w.job, heap = w.car === w.heap, k = heap ? v * shield(j.extras, along > 1.5 ? 1 : along < -1.5 ? -1 : 0) : v; if (k <= 3) return;
  j.bumps[heap ? 'heap' : 'hero']++; knock(w, k); if (heap) { j.dents = Math.min(100, j.dents + (k - 2) * 0.9); refit(w); }
}
/** Chi insegue si è preso un paraurti cattivo: per un attimo ha altro a cui pensare. */
export function ram(w: World, v: number, along: number): void {
  const { extras: x } = w.job; if (w.car !== w.heap || v < 3 || w.job.daze > 0 || !(along > 1.5 ? x.davanti : along < -1.5 && x.dietro)) return;
  const c = w.chaser.body; c.vx *= 0.4; c.vz *= 0.4; w.job.daze = 1.6; say(w, 'colpo', `${hunter(w.job).name.replace('Karma', 'Il cliente')} ha conosciuto il tuo paraurti.`);
}
/** Fine del preavviso: Mezzavita si riprende il fuoristrada, nel senso che nessuno lo avrà più. */
function blow(w: World): void {
  const j = w.job, h = w.hero.body; j.boom = true; j.blast = 0; j.debt += DEBT; h.top = 1.3;
  for (const o of w.loose) if (o !== h) { const dx = o.x - h.x, dz = o.z - h.z, d = Math.max(2.5, Math.hypot(dx, dz)); if (d < 12) { const k = (55 / d) * Math.min(1, 900 * o.invMass); o.vx += (dx / d) * k * 0.5; o.vz += (dz / d) * k * 0.5; o.r += Math.sin(dx * 9) * 2; } }
  for (const p of w.props) { const dx = p.x - h.x, dz = p.z - h.z, d = Math.max(1.5, Math.hypot(dx, dz)); if (d < 14) { p.vx += (dx / d) * (40 / d); p.vz += (dz / d) * (40 / d); p.vy += 30 / d; p.wx += dz; p.wz -= dx; p.awake = true; p.still = 0; } }
  say(w, 'boom', 'Il preavviso è finito.');
  send(w, 'Mezzavita', 'Benvenuto nella gig economy: finora eri solo disoccupato, ora sei anche insolvente.', 4);
  send(w, 'Mezzavita Fatturazione', INVOICE, 13);
}
const away = (w: World, p: { x: number; z: number }): number => Math.hypot(p.x - w.car.body.x, p.z - w.car.body.z);

/** Dove deve andare chi ha un lavoro in corso. */
export function target(j: Job): Stop | null { const c = j.contract; return !c || c.stage === 'caccia' || (c.stage === 'consegna' && (borrowed(c.kind) || c.kind === 'blindato') && !c.tour?.length) ? null : j.stops[c.stage === 'ritiro' ? c.from : c.to]!; }
/** L'altro indirizzo, quello di chi paga il doppio. */
export function rival(j: Job): Stop | null { const b = j.contract?.bid; return b ? j.stops[b.to]! : null; }
/** L'auto cercata dal lavoro in corso, la D sulla mappa. */
export function wanted(w: World): Body | null { const c = w.job.contract; return c?.stage !== 'caccia' ? (!(c?.kind && !HOOKED(c.kind)) && w.job.claw && w.mark.body.x > -300 ? w.mark.body : null) : (borrowed(c.kind) ? w.hero : w.mark).body; }

/** Chi o che cosa c'è a portata di finestrino. Bisogna essere quasi fermi. */
export function nearby(w: World): Spot | null {
  const j = w.job, { exit } = w.city, hulk = w.car === w.heap ? j.hulks.findIndex((h, i) => !j.stripped.includes(i) && away(w, h) < 5.5) : -1;
  if (w.car.speed > 2.5 || j.prologue || j.drop >= 0 || j.phase === 'fuga' || j.crank || j.serve) return null;
  const l: [Spot, number][] = [['ricovero', unloading(w) ? -1 : 99], ['gancio', hookable(w) ? 1 : 99], ['accettazione', j.mule.fatto && !j.tow && admitted(w) ? 2 : 99], ['resti', ruin(w) && w.car === w.heap && j.home && j.told.includes('fattura') ? away(w, w.hero.body) : 99], ['ines', parked(w, j.shop) === 'dentro' ? 0 : 99], ['banca', parked(w, j.bank) === 'dentro' ? 0 : 99], ['sosta', Math.min(target(j) ? away(w, target(j)!) : 99, rival(j) ? away(w, rival(j)!) : 99)], ['debitore', j.contract?.kind === 'credito' && j.contract.hits >= BLOWS ? away(w, w.mark.body) : 99], ['preda', borrowed(j.contract?.kind) && j.contract?.stage === 'caccia' && w.car === w.heap ? away(w, w.hero.body) : 99], ['officina', parked(w, j.garage) === 'dentro' ? 0 : 99], ['guardia', j.open ? 99 : away(w, { x: exit.x - 4.5, z: exit.z })], ['tubo', donor(w) < 0 ? 99 : 6.5], ['carcassa', hulk < 0 ? 99 : away(w, j.hulks[hulk]!)], ['rottame', j.runs ? 99 : away(w, w.heap.body)], ['auto', j.runs && !j.boom ? away(w, w.hero.body) + 1 : 99], ['casa', j.home ? (away(w, { x: w.city.home.x, z: w.city.home.z + 4.4 }) < 3 ? 0 : 99) : away(w, { x: w.city.home.x, z: w.city.home.z - 2.5 })], ['lavaggio', business(j) && away(w, w.city.wash) < 4 ? 0 : 99], ['attilio', j.phase === 'calma' ? away(w, w.chaser.body) : 99]];
  const [s, d] = l.sort((a, b) => a[1] - b[1])[0]!; return d < 7 ? s : null;
}

/** Prezzo di chi vende roba rubata: un decimo in più dell'officina, un quinto in meno per chi ha la fama giusta, cioè pessima. */
export const tag = (j: Job, g: Goods): number => Math.round((g.value * (circle(j) === 'basso' ? 0.8 : 1.1)) / 5) * 5;
export const mend = (j: Job): number => (j.dents < 1 ? 0 : Math.max(5, Math.round((j.dents * 1.2) / 5) * 5));
/** Gomme e ammortizzatori migliori arrivano dal secondo quartiere, o da chi li ha rubati prima. */
export const cap = (j: Job, g: Gear): number => (g === 'motore' ? TOP_GRADE : g === 'freni' ? 2 : Math.min(TOP_GRADE, 2 + j.city));
const scrap = (f: { gear: Gear; grade: number }): number => Math.round((PARTS[f.gear].price[f.grade]! * 0.4) / 5) * 5;

/** Si sta guidando l'auto ordinata da qualcun altro. */
const stolen = (w: World): boolean => w.car === w.hero && w.job.contract?.kind === 'ordine' && w.job.contract.stage === 'consegna';

export function talk(w: World, spot: Spot): Talk {
  const j = w.job, bye: Choice = { act: 'via', label: 'Lascia stare' };
  if (spot === 'debitore') {
    const c = j.contract!, v = tip(c);
    return { spot, who: 'Il debitore, dal finestrino', text: `Portavo una cassa sul tetto. È caduta. Adesso devo ${money(DEBT)} e un buco. Sai com’è? No, scusa, che domanda.`, choices: [{ act: 'riscuoti', label: `Riscuoti per Mezzavita: ${money(c.pay)} sul conto` }, { act: 'mancia', label: `Accetta la mancia: ${money(v)} in contanti, una stella in meno` }, { act: 'grazia', label: 'Lascialo andare. Niente soldi, una stella in più' }] };
  }
  if (spot === 'preda' && j.contract?.kind === 'rientro') return { spot, who: 'Berto, auto a noleggio', text: 'Ciao! Il cliente è dal barbiere, torna tra poco. Le chiavi le ha lui, ma io parto anche se me lo chiedi per favore.', choices: [{ act: 'furto', label: 'Riprenditi Berto' }, bye] };
  if (spot === 'preda') return { spot, who: 'Un fuoristrada di Mezzavita', text: 'Chiavi nel quadro, cinghie nuove, e sul tetto il segno di una cassa. Identico al tuo, prima.', choices: [{ act: 'furto', label: 'Ruba il fuoristrada' }, bye] };
  if (spot === 'sosta' && j.contract?.kind === 'carro') return { spot, who: target(j)!.name, text: 'Condoglianze. Dov’è il nostro? Ah, quello senza maniglie. Grazie, e complimenti per il passo.', choices: [{ act: 'scarica', label: `Scarica, ${money(freight(j))} in contanti` }, bye] };
  if (spot === 'sosta' && rival(j) && away(w, rival(j)!) < away(w, target(j)!)) { const v = j.contract!.bid!.pay; return { spot, who: rival(j)!.name, text: 'Che combinazione: ha sbagliato indirizzo proprio qui.', choices: [{ act: 'doppio', label: `${money(v)} in contanti, mezza stella in meno` }, { act: 'doppioconto', label: `${money(net(v))} sul conto, mezza stella in meno` }, bye] }; }
  if (spot === 'sosta') {
    const c = j.contract!, s = target(j)!, v = worth(c);
    // chi è fidato paga sul conto, chi non esiste paga in contanti
    const purse = (k: Contract): Choice[] => [...(k.kind === 'fidato' ? [] : [{ act: 'contanti' as const, label: `${money(v)} in contanti` }]), ...(k.kind === 'funebre' || k.kind === 'sporco' ? [] : [{ act: 'conto' as const, label: `${money(net(v))} sul conto, il 10% va a Mezzavita` }])];
    if (c.stage === 'ritiro' && ['fragile', 'conteso', 'estinto', 'corteo'].includes(c.kind ?? '')) {
      const dead = dirge(c.kind), no = dead && w.car !== w.heap ? { no: 'Sul fuoristrada rubato no: è un funerale serio' } : {};
      const text = dead ? `Va portato ${j.stops[c.to]!.to}, sul tetto, con i parenti dietro. Piano: non ha fretta nessuno, lui meno di tutti.${c.kind === 'corteo' ? ' Le maniglie sono d’ottone, e la concorrenza lo sa.' : ''}${j.grades.motore === 3 ? ' Un V8 da carro funebre! Finalmente un professionista: il 30% in più.' : ''}` : c.kind === 'conteso' ? `Da portare ${j.stops[c.to]!.to}. ${boss(j).name} dice che è roba sua, e sta già scaldando il motore.` : `Da portare ${j.stops[c.to]!.to}. Nessuna fretta. Anzi: per l’amor di Dio, nessuna fretta.`;
      return { spot, who: s.name, text, choices: [{ act: 'carica', label: `Carica ${c.cargo}, vale ${money(c.pay)}`, ...no }, bye] };
    }
    if (c.stage === 'consegna' && !ordinary(c)) return { spot, who: s.name, text: c.kind === 'funebre' ? 'Condoglianze. Cioè, complimenti. Ecco il compenso, al netto dei dubbi del perito.' : share(c) > 0.7 ? 'Intero. Non sappiamo che cosa dire, non era previsto.' : dirge(c.kind) ? 'È arrivato. Non tutti, ma lui sì.' : 'Ne è arrivata una parte. Paghiamo quella.', choices: [...purse(c), bye] };
    if (c.stage === 'ritiro') return { spot, who: s.name, text: `C’è ${c.cargo}, da portare ${j.stops[c.to]!.to}. ${c.limit} secondi, poi la paga si dimezza. Le botte si pagano a parte.`, choices: [{ act: 'carica', label: `Carica, vale ${money(c.pay)}` }, bye] };
    return { spot, who: s.name, text: late(c) ? 'Tardi. Ma che cos’è il tempo, dopo la fine del mondo? Metà paga, ecco che cos’è.' : c.hits ? 'In orario. Il contenuto invece ha avuto una giornata difficile.' : 'In orario e intero. Non farci l’abitudine: qui la gente si commuove.', choices: [...purse(c), bye] };
  }
  if (spot === 'banca') {
    const no = (t: boolean, why: string) => (t ? { no: why } : {}), some = Math.min(RATE, j.debt || RATE), free = 'Nessun debito. Strano.';
    return { spot, who: 'Mezzavita Banca, sportello automatico', text: torn(j) ? `Nessun debito. Conto ${money(j.account)}. Il contratto da socio è già compilato: manca una firma, e un po’ di memoria corta.` : `Debito ${money(j.debt)}. Conto ${money(j.account)}.${j.debt > RATE * 365 ? ` Con una rata al giorno ti salutiamo tra ${Math.ceil(j.debt / RATE / 365)} anni. Noi abbiamo tempo.` : ''}`, choices: [
      ...(torn(j) ? [{ act: 'socio' as const, label: 'Firma: socio di Mezzavita. Non si torna indietro' }] : []), { act: 'versa', label: j.cash ? `Versa ${money(j.cash)}: sul conto ne arrivano ${money(net(j.cash))}` : 'Versa sul conto', ...no(!j.cash, 'Tasche vuote') }, { act: 'preleva', label: `Preleva ${money(Math.min(note(j), j.account || note(j)))}`, ...no(!j.account, 'Conto vuoto') }, ...(short(j) ? [{ act: 'varco' as const, label: `Preleva per la guardia del varco, ${money(short(j))}`, ...no(j.account < short(j), `Mancano ${money(short(j) - j.account)}`) }] : []), ...(j.account > note(j) ? [{ act: 'tutto' as const, label: `Preleva tutto, ${money(j.account)}` }] : []),
      { act: 'rata', label: `Paga ${money(some)} di debito, per educazione`, ...no(!j.debt || j.cash < some, j.debt ? 'Contanti insufficienti' : free) }, ...(j.debt && j.cash >= j.debt ? [{ act: 'salda' as const, label: `Estingui il debito, ${money(j.debt)}` }] : []), { act: 'via', label: 'Riparti' }] };
  }
  if (spot === 'casa') {
    const n = homePrice(j), pay = j.account < n ? { no: `Sul conto hai ${money(j.account)}` } : {};
    if (!j.home) return { spot, who: 'Un cartello', text: `Vendesi causa decesso. Garage, un solo proprietario, non lo reclama. ${money(n)}, solo dal conto: è una cosa seria.`, choices: [{ act: 'casa', label: `Compra il garage, ${money(n)} dal conto`, ...pay }, bye] };
    const back: Choice = { act: 'chiudi', label: 'Indietro' }, bed = ['Sul materasso ci si dorme, volendo.', 'Il divano ha tre posti. Uno è occupato da una macchia.', 'Con la luce accesa sembra quasi abitato.', 'Il neon ronza. È la cosa più viva della via.'][j.den.arredo]!;
    if (j.desk === 'lavori') return { spot, who: 'Lavori in casa', text: 'Si paga dal conto, una miglioria alla volta. L’impresa è seria: ha già chiuso due volte.', choices: [...works(j), back] };
    if (j.desk === 'ponte') return { spot, who: 'Il ponte', text: 'Quello che smonti resta sullo scaffale, in questo garage. In viaggio non segue nessuno.', choices: [...bench(j), back] };
    const n0 = Math.min(j.cash, room(j)), full = j.cash && !n0;
    return { spot, who: 'Casa, più o meno', text: `${bed} ${j.den.cassaforte ? 'In cassaforte' : 'Nel barattolo del caffè'}: ${money(j.stash)}, ce ne stanno ${money(vault(j))}.`, choices: [{ act: 'nascondi', label: `Nascondi ${money(full ? j.cash : n0)}`, ...(!j.cash ? { no: 'Tasche vuote' } : full ? { no: j.den.cassaforte ? 'La cassaforte è piena' : 'Il barattolo è pieno: serve una cassaforte' } : {}) }, { act: 'riprendi', label: `Riprendi ${money(j.stash)}`, ...(j.stash ? {} : { no: 'Solo il fondo' }) }, ...(j.sun < 0 ? [{ act: 'segna' as const, label: 'Dormi: a questo momento si potrà tornare' }] : [{ act: 'dormi' as const, label: isNight(j) ? 'Dormi fino a domattina, e segna il momento' : 'Dormi fino a stasera, e segna il momento', ...(j.contract?.stage === 'consegna' ? { no: 'Prima finisci il lavoro' } : {}) }, { act: 'segna' as const, label: 'Segna il momento, senza dormire' }]), { act: 'lavori', label: 'Lavori in casa' }, ...(j.den.ponte && w.car === w.heap ? [{ act: 'ponte' as const, label: 'Ponte: monta e smonta' }] : []), ...(stolen(w) ? [{ act: 'tieni' as const, label: 'Tieni il fuoristrada rubato', ...(j.ride === 'no' ? {} : { no: 'Ne hai già uno sotto il telo' }) }] : j.ride !== 'no' && (!j.contract || (HOOKED(j.contract.kind) && j.contract.stage === 'caccia')) ? [{ act: 'cambia' as const, label: j.ride === 'casa' ? 'Prendi il fuoristrada' : 'Torna al rottame' }] : []), { act: 'via', label: 'Riparti' }] };
  }
  if (spot === 'lavaggio') return offer(w);
  if (spot === 'ines') {
    const tank = fuelLevel(w), full = fillPrice(j, tank), pump = (act: 'pieno' | 'pienoconto', have: number, how: string): Choice => ({ act, label: have >= full || have < 1 ? `Pieno ${how}, ${money(full)}` : `Benzina ${how}, per ${money(Math.floor(have))}`, ...(nuclear(w) ? { no: 'Il tuo va a scorie' } : isNight(j) ? { no: 'La pompa riapre alle 7' } : tank > 0.98 ? { no: 'È già pieno' } : have < 1 ? { no: 'Non c’è niente' } : {}) });
    const gas: Choice[] = w.car === w.heap || j.city ? [pump('pieno', j.cash, 'in contanti'), pump('pienoconto', j.account, 'dal conto')] : [];
    const hot: Choice[] = j.contract?.stage === 'consegna' && parcel(j.contract) ? [{ act: 'vendi', label: `Vendi il pacco non tuo, ${money(fence(j.contract, circle(j) === 'basso' ? HOT : 1))}, mezza stella in meno` }] : [];
    const s = j.serve, off = s?.off ?? false, price = s?.price ?? PRICE, go: Choice = { act: 'via', label: off ? 'Riaccendi e riparti' : 'Riparti' }, who = 'Ines, al citofono', stop: Choice = { act: 'spegni', label: 'Spegni il motore' };
    if (j.runs || j.have.carburatore || j.mounted.carburatore) return { spot, who, text: hot.length ? 'Krrr. Quel pacco ha l’aria di non avere un padrone. Io ho l’aria di non fare domande.' : tank > 0.98 ? 'Pieno. Torna quando krrr sei più vuoto. E se hai un pacco che non sai di chi sia, io non te lo chiedo.' : 'Benzina. Buona, se non la guardi krrr controluce. Il prezzo sale con il quartiere, la qualità no.' + { alto: ' Per te il 20% in meno: sei affidabile. Krrr, che noia.', mezzo: '', basso: ' Per te il 25% in più: ho letto krrr le recensioni.' }[circle(j)], choices: [...gas, ...hot, go] };
    const buy: Choice = { act: 'compra', label: `Metti $${price} nel cassetto`, ...(j.cash < price ? { no: 'Non hai abbastanza soldi' } : {}) };
    if (!off) return { spot, who, text: `Krrr… carburatore, ${price} dollari. Col motore acceso non si discute: chi ha fretta krrr di solito ruba.`, choices: [buy, ...hot, stop, go] };
    return s!.dealt
      ? { spot, who, text: `${price}. E smetti di krrr respirare sul vetro.`, choices: [buy, ...hot, go] }
      : { spot, who, text: `Oh. Uno che spegne. ${price}, ma krrr si può parlare.`, choices: [buy, ...hot, { act: 'offri', label: `Offri $${OFFER}` }, go] };
  }
  if (spot === 'attilio') {
    const f = boss(j), g = wares(j), who = `${f.name}, ${f.role}`;
    if (stolen(w)) { const c = j.contract!, v = Math.round((c.pay * share(c)) / 5) * 5; return { spot, who, text: share(c) > 0.85 ? 'Intero. Mi commuovo, e non mi succede dal furto precedente.' : 'Avevo detto intero. Questo è un riassunto.', choices: [{ act: 'cedi', label: `Consegna il fuoristrada, ${money(v)}, una stella in meno` }, bye] }; }
    if (g.part) return { spot, who, text: spares(j).length > 1 ? 'Batteria e carburatore, novantacinque l’uno. Non faccio sconti, non faccio domande e, se mi volto, non faccio in tempo.' : `Ti manca ${g.name}. Novantacinque. Io intanto guardo di là, ma poco.`, choices: [...spares(j).map((p, i): Choice => ({ act: i ? 'paga2' : 'paga', label: `Compra ${p.name}, ${money(p.value)}`, ...(j.cash < p.value ? { no: 'Contanti insufficienti' } : {}) })), ...spares(j).map((p, i): Choice => ({ act: i ? 'ruba2' : 'ruba', label: `Ruba ${p.name} e scappa` })), bye] };
    const grip: Choice[] = j.city >= HUNT && w.city.plan && !j.grip ? [{ act: 'argano', label: `Compra il gancio da tetto, ${money(gripPrice(w))}`, ...(!j.mule.fatto ? { no: 'Serve un fuoristrada tuo' } : j.mule.rotto ? { no: 'Il fuoristrada va prima riparato da Bielle' } : j.cash < gripPrice(w) ? { no: 'Contanti insufficienti' } : {}) }] : [];
    const loan: Choice[] = f === FENCES[FORK] && w.car === w.heap && w.city.plan ? [{ act: 'carro', label: `Prendi il carro funebre: tre carichi, ${money(freight(j) * LOADS)}`, ...(j.contract ? { no: 'Prima finisci il lavoro' } : {}) }] : [];
    if (hearsing(w)) return { spot, who, text: j.contract!.tour!.length ? 'Di già? Dentro c’è ancora qualcuno. O qualcosa.' : 'Senza un graffio. O con uno, ma portato con dignità. La tua auto ti aspetta.', choices: [{ act: 'rendi', label: j.contract!.tour!.length ? 'Restituisci il carro, e rinuncia al resto' : 'Restituisci il carro' }, bye] };
    const deal: Choice[] = f === FENCES[FORK] && torn(j) ? [{ act: 'patto', label: 'Stringi la mano al Cavaliere. Non si torna indietro' }] : [];
    if (deal.length) return { spot, who, text: 'Lo statuto vieta l’acquisto ai concorrenti e ai debitori. Io sono il primo caso, tu non sei più il secondo. Rapiniamo Mezzavita finché costa meno, poi firmi tu e ci penso io. Nessuno si farà male, carissimo: al massimo, tardi.', choices: [...deal, ...grip, ...(w.car === w.heap ? [{ act: 'ruba' as const, label: `Ruba ${g.name}, vale ${money(g.value)}` }] : []), { act: 'via', label: 'Ci pensi' }] };
    if (w.car === w.hero) return { spot, who, choices: [...grip, bye], text: grip.length ? 'Bel mezzo. Ti ci vediamo un gancio, sul rollbar: ti affianchi, un tasto, e quello che era loro è per strada. Usato poco. Sempre di notte.' : j.mule.fatto ? 'Con quel coso mi arrivi domani. Se vuoi rubarmi qualcosa, porta rispetto: porta la berlina.' : 'Con quel fuoristrada ti riconosce anche un cieco. Se vuoi rubarmi altro, torna con qualcosa di tuo.' };
    const ok = ready(j), text = ok ? (f.remarks[Math.min(j.heists, f.remarks.length - 1)] || 'Ancora tu?') : f.snub ?? `Con quel catorcio? Ti prendo a piedi. Ti servono motore e gomme, poi ne riparliamo.`;
    const buy: Choice[] = g.gear ? [{ act: 'paga', label: `Compra ${g.name}, ${money(tag(j, g))}`, ...(best(j, g.gear) >= g.grade! ? { no: 'Hai già di meglio' } : j.cash < tag(j, g) ? { no: 'Contanti insufficienti' } : {}) }] : [];
    return { spot, who, text, choices: [...loan, ...buy, ...grip, { act: 'ruba', label: `Ruba ${g.name}, vale ${money(g.value)}${ok ? '' : '. Auto troppo lenta' }` }, bye] };
  }
  if (spot === 'officina') {
    const who = 'Dottoressa Bielle, ex veterinaria', go: Choice = { act: 'via', label: 'Esci' }, back: Choice = { act: 'indietro', label: 'Altro' }, dear = (n: number) => (j.cash < n ? { no: 'Contanti insufficienti' } : {});
    if (stolen(w)) return { spot, who, text: 'Oh, un donatore. Non ha i documenti, vero? Meglio: i documenti piangono.', choices: [{ act: 'organi', label: `Donazione degli organi, ${money(organs(j.contract!))}: qui le ammaccature non contano` }, go] };
    if (w.car === w.hero) return { spot, who, text: j.mule.rotto ? 'Quello lì dentro non entra: ho il parquet. In accettazione, qui davanti, e tieni un secchio.' : j.mule.fatto ? 'Lui è già morto una volta: non ho altro da insegnargli. Carcasse e cambi d’auto: in accettazione, qui davanti.' : 'Questo paziente è di Mezzavita, e ticchetta. Non lo tocco. Torna con un’auto tua, anche brutta.', choices: [go] };
    const page = j.serve?.page ?? 'menu', extra = (e: Extra): Choice => ({ act: e, label: `${EXTRAS[e].what}, ${money(EXTRAS[e].price)}: ${EXTRAS[e].gain}`, ...(j.extras[e] ? { no: 'Già montato' } : owns(j, e) ? { no: 'Ce l’hai già, sullo scaffale' } : dear(EXTRAS[e].price)) });
    if (page === 'meccanica') return { spot, who, text: 'Trapianti e protesi. Il donatore non era un’auto, ma l’organo è compatibile. Quasi.', choices: [...GEAR_LIST.map((g): Choice => { const p = PARTS[g], n = j.grades[g] + 1; return n > cap(j, g) ? { act: g, label: `${p.what}: ${p.names[j.grades[g]]}`, no: n > TOP_GRADE ? 'Non esiste di meglio' : g === 'freni' ? 'Quelli da tram non si vendono: si recuperano, nel terzo quartiere' : 'Di meglio, in questo quartiere, non arriva' } : j.shelf[g].includes(n) ? { act: g, label: `${p.what} ${p.names[n]}`, no: 'Ce l’hai già, sullo scaffale' } : { act: g, label: `${p.what} ${p.names[n]}, ${money(p.price[n]!)}: ${p.gains?.[n] ?? p.gain}`, ...dear(p.price[n]!) }; }), extra('turbo'), back] };
    if (page === 'carrozzeria') return { spot, who, text: 'Sembra chirurgia estetica. Non lo è. Va bene, un po’ lo è.', choices: [...EXTRA_LIST.filter((e) => e !== 'turbo' && !UNIQUE.includes(e)).map(extra), back] };
    if (page === 'mulo') return { spot, who, text: 'Ustioni sul cento per cento. Ma il telaio respira. Pezzi grossi, e li monti tu, là dov’è.', choices: [...PART_LIST.map((p): Choice => ({ act: `mulo-${p}`, label: `${BIG[p].what}, ${money(BIG[p].price)}: ${BIG[p].note}`, ...(j.mule[p] ? { no: 'Preso' } : dear(BIG[p].price)) })), back] };
    const fix = mend(j);
    return { spot, who, text: j.serve?.worked ? 'L’intervento è riuscito. Il paziente scalcia.' : j.dents > 60 ? 'Dimmi che chi hai investito sta peggio. Bene. Cominciamo.' : 'Tienilo fermo. L’ultimo mordeva. Che cosa facciamo a questa povera bestia?', choices: [{ act: 'meccanica', label: 'Motore, gomme, freni, ammortizzatori, turbo' }, { act: 'carrozzeria', label: 'Rollbar, grate, paraurti' }, ...(ruin(w) && j.home ? [{ act: 'mulo' as const, label: 'Pezzi per il fuoristrada esploso' }] : []), { act: 'ripara', label: fix ? `Raddrizza la carrozzeria, ${money(fix)}` : 'Raddrizza la carrozzeria', ...(fix ? dear(Math.min(5, fix)) : { no: 'È già dritta, per i suoi standard' }) }, ...(j.extras.gas ? [{ act: 'ricarica' as const, label: `Ricarica il protossido, ${money(dose(j))}`, ...(j.gas >= 1 ? { no: 'La bombola è piena' } : dear(dose(j))) }] : []), go] };
  }
  if (spot === 'accettazione') {
    if (charred(w)) { const n = revamp(w); return { spot, who: 'Dottoressa Bielle, accettazione', text: 'Fuma. Non è un modo di dire. Lo spengo, lo raddrizzo e dietro ci metto un gancio, così la prossima volta ne porti un altro.', choices: [{ act: 'rinnova', label: `Rimettilo a posto, ${money(n)}`, ...(j.cash < n && j.account < n ? { no: 'Non bastano né contanti né conto' } : {}) }, bye] }; }
    const n = keep(w), what = w.car === w.heap ? 'il fuoristrada' : 'il rottame';
    const away = elsewhere(w), text = `${away ? `${w.car === w.heap ? 'Il fuoristrada' : 'Il rottame'} è rimasto a ${town(j.kennel)}. Lo porto qui in ambulanza: costa doppio, ma una volta sola.` : `${w.car === w.heap ? 'Il fuoristrada' : 'Il rottame'} è qui in degenza. Ha chiesto di te, a modo suo.`} ${j.home ? 'Nel tuo garage il cambio è gratis: io lo dico, poi vedi tu.' : 'Con un garage tuo sarebbe gratis.'}`;
    return { spot, who: 'Dottoressa Bielle, accettazione', text, choices: [{ act: 'scambio', label: `${away ? 'Fatti portare' : 'Prendi'} ${what}, ${money(n)}`, ...(j.contract && !HOOKED(j.contract.kind) ? { no: 'Prima finisci il lavoro' } : j.cash < n && j.account < n ? { no: 'Non bastano né contanti né conto' } : {}) }, bye] };
  }
  if (spot === 'ricovero') {
    const busy = j.ward.stall, v = asking(w), fix = (how: 'sana' | 'trucco', label: string, star: string): Choice => ({ act: how, label: `${label}, ${money(cost(w, how))}: si vende a ${money(v)}, mezza stella ${star}`, ...(busy ? { no: 'C’è già un’auto col cartello' } : j.cash < cost(w, how) ? { no: 'Contanti insufficienti' } : {}) });
    return { spot, who: 'Dottoressa Bielle, dalla porta', text: busy ? 'Un cartello solo, un’auto alla volta. Questa me la prendo io, se vuoi.' : 'La riparo sul serio, o le faccio solo la faccia? Da fuori non si distingue. Da dentro sì, ma dopo.', choices: [{ act: 'ricovera', label: `Lasciala a Bielle, ${money(bounty(w))}` }, fix('sana', 'Riparala tutta', 'in più'), fix('trucco', 'Solo stucco e vernice', 'in meno'), { act: 'sgancia', label: 'Sgancia e basta' }, bye] };
  }
  if (spot === 'resti') {
    const m = j.mule, lack = PART_LIST.filter((p) => !m[p]), ready = PART_LIST.filter((p) => m[p] === 1);
    return { spot, who: 'Quello che resta del fuoristrada', text: lack.length ? `In fattura c’è: veicolo, $4.000. Quindi è tuo. Mancano ${lack.map((p) => BIG[p].what.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1')}: li ha Bielle, la O.` : ready.length ? 'I pezzi ci sono. Manca solo la vergogna.' : 'Tutto montato. Il tetto è l’unica cosa che non si salva.', choices: [...(ready.length ? [{ act: 'innesta' as const, label: `Monta ${ready.length > 1 ? 'i pezzi' : 'il pezzo'}` }] : []), ...(!lack.length && !ready.length ? [{ act: 'resuscita' as const, label: 'Sega via il tetto e metti in moto' }] : []), bye] };
  }
  if (spot === 'guardia') {
    const who = 'La guardia del varco', t = toll(j);
    if (w.car === w.hero) return { spot, who, text: j.mule.fatto ? 'Quello risulta esploso. Io un’esplosione non la faccio passare. Torna con la berlina.' : 'Mezzo aziendale. Se esce, suona. Se suona, mi sveglio. Torna con un’auto tua.', choices: [bye] };
    return { spot, who, text: `Ho la tua foto. ${j.debt ? `${money(j.debt)} di debito, come tutti` : 'Nessun debito: la incornicio'}. Per non aver visto nessuno, ${money(t)}. Contanti: i bonifici si ricordano le facce.`, choices: [{ act: 'corrompi', label: `Dai ${money(t)} alla guardia`, ...(j.cash < t ? { no: `In tasca hai ${money(j.cash)}${j.account ? `, sul conto ${money(j.account)}` : ''}` } : {}) }, bye] };
  }
  if (spot === 'tubo') return { spot, who: 'Un relitto', text: 'Nel serbatoio qualcosa balla ancora. Hai un tubo, e pochi principi.', choices: [{ act: 'succhia', label: 'Succhia la benzina, gratis' }, bye] };
  if (spot === 'carcassa') {
    const f = FOUND[j.hulks.findIndex((h, i) => !j.stripped.includes(i) && away(w, h) < 5.5)] ?? FOUND[0]!, p = PARTS[f.gear], has = best(j, f.gear) >= f.grade, junk = scrap(f);
    return { spot, who: 'Una carcassa', text: `${p.what} ${p.names[f.grade]}: ancora buono. Il proprietario è d’accordo, o comunque non si muove.`, choices: [{ act: 'smonta', label: has ? `Smonta e rivendi, ${money(junk)}` : `Smonta e monta: ${p.gain}` }, bye] };
  }
  if (spot === 'auto') return { spot, who: 'Il fuoristrada', text: 'Ticchetta. E non è la cassa. Forse è il caso di allontanarsi.', choices: [bye] };
  const miss = (['batteria', 'carburatore'] as const).filter((p) => !j.mounted[p]), can = miss.filter((p) => j.have[p]);
  if (!miss.length) return { spot, who: 'Il rottame', text: 'I pezzi ci sono tutti. Ora bisogna convincerlo.', choices: [{ act: 'avvia', label: 'Prova a metterlo in moto' }, bye] };
  return { spot, who: 'Il rottame', text: `Quasi intero. Manca ${miss.map((p) => (p === 'batteria' ? 'la batteria' : 'il carburatore')).join(' e ')}. Il proprietario non farà obiezioni.`, choices: can.length ? [{ act: 'monta', label: `Monta ${can.map((p) => (p === 'batteria' ? 'la batteria' : 'il carburatore')).join(' e ')}` }, bye] : [bye] };
}

export function choose(w: World, act: Choice['act']): void {
  const j = w.job, s = j.serve;
  if (act === 'organi') { closeShop(w); dispose(w, act); return; } if (act === 'cedi' || act === 'tieni') { dispose(w, act); return; } if (act === 'carro') { borrow(w); return; } if (act === 'scarica') { unload(w); return; } if (act === 'rendi') { returned(w); return; } if (act === 'recupera') { recover(w); return; } if (act === 'rientra') { giveBack(w); return; } if (act === 'patto') { sign(w, 'riposo'); return; } if (act === 'socio') sign(w, 'socio');
  if (act === 'rinnova') { renew(w); return; } if (act === 'innesta') { graft(w); return; } if (act === 'resuscita') { revive(w, () => { stow(w, w.heap); wake(w, w.hero); w.hero.rpm = 800; w.hero.gear = 1; w.car = w.hero; }); return; } if (act === 'ricovera') { sellHulk(w); return; } if (act === 'scambio') { lodge(w, () => change(w, true)); return; } if (act === 'sana' || act === 'trucco') { restoreHulk(w, act); return; } if (act === 'sgancia') { unhook(w); return; }
  if (act === 'furto') { hijack(w, () => swap(w)); if (stage(j) === 'rientro') { pursue(w, far(w, 45, 75)); say(w, 'fuga', 'Il cliente esce dal barbiere a metà taglio. Vai!'); } return; } if (act === 'cambia') { change(w); return; } if (act === 'riscuoti' || act === 'mancia' || act === 'grazia') { settle(w, act); return; }
  if (act === 'doppio' || act === 'doppioconto') { deliver(w, act === 'doppio' ? 'contanti' : 'conto', true); return; }
  if (s?.shop === j.garage) { service(w, act); if (act !== 'via') return; }
  if (act === 'compra' && s?.step === 'parla' && j.cash >= s.price && !j.have.carburatore) { s.step = 'cassetto'; s.t = 0; say(w, 'pezzo', ''); }
  if (act === 'spegni' && s) s.off = true;
  if (act === 'offri' && s?.off && !s.dealt) { s.dealt = true; s.price -= PRICE - DEAL; }
  if (act === 'carica') { pickUp(w); const c = j.contract; if (dirge(c?.kind) && c && j.grades.motore === 3) c.pay = Math.round((c.pay * 1.3) / 5) * 5; if (c && disputed(c)) { j.loot = null; hunt(w, true); say(w, 'fuga', c.kind === 'conteso' ? `${boss(j).name} vuole quel pacco. Vai!` : `Il niente che porti era di ${boss(j).name}. Vai!`); } } if (act === 'contanti' || act === 'conto') deliver(w, act); if (act === 'vendi' && s) sellParcel(w);
  if (s?.shop === j.bank) { if (act === 'versa') deposit(w); if (act === 'preleva') withdraw(w, note(j)); if (act === 'varco' && j.account >= short(j)) withdraw(w, short(j)); if (act === 'tutto') withdraw(w, Infinity); if (act === 'rata') pay(w, 'cash', RATE); if (act === 'salda') pay(w, 'cash', Infinity); }
  if (act === 'via' && s) closeShop(w);
  if (act === 'paga' || act === 'paga2') {
    const g = act === 'paga' ? wares(j) : spares(j)[1]; if (!g) return; const n = g.part ? g.value : tag(j, g); if (j.cash < n) return; j.cash -= n;
    if (g.part) { j.have[g.part] = true; say(w, 'pezzo', `Hai pagato ${g.name}. Da queste parti è quasi un gesto politico.`); } else if (g.gear) { fit(j, g.gear, Math.max(j.grades[g.gear], g.grade!)); refit(w); say(w, 'pezzo', `Montato: ${g.name}. La ricevuta è uno sguardo.`); }
  }
  if ((act === 'ruba' || act === 'ruba2') && j.phase === 'calma') { j.loot = (act === 'ruba2' && spares(j)[1]) || wares(j); hunt(w); say(w, 'fuga', `${boss(j).name} se n’è accorto. Vai!`.replace('Wanda se n’è accorto', 'Wanda se n’è accorta').replace('Sbrega se n’è accorto', 'Sbrega se ne sono accorti')); }
  if (act === 'smonta') {
    const i = j.hulks.findIndex((h, k) => !j.stripped.includes(k) && away(w, h) < 5.5), f = FOUND[i]; if (!f) return; j.stripped.push(i);
    if (best(j, f.gear) >= f.grade) { j.cash += scrap(f); say(w, 'soldi', `Rivenduto a peso. +${money(scrap(f))}.`); } else { fit(j, f.gear, f.grade); refit(w); say(w, 'pezzo', `Montato: ${PARTS[f.gear].what.toLowerCase()} ${PARTS[f.gear].names[f.grade]}.`); }
  }
  if ((act === 'pieno' || act === 'pienoconto') && s?.shop === j.shop) refuel(w, act === 'pieno' ? 'cash' : 'account'); if (act === 'succhia') siphon(w);
  if (act === 'corrompi') bribe(w);
  if (act === 'lavori' || act === 'ponte') j.desk = act; if (act === 'chiudi') j.desk = '';
  if (act.startsWith('lavoro-')) improve(w, act.slice(7) as Work); if (act.startsWith('gira-') && j.den.ponte && w.car === w.heap) { const t = wrench(j, act.slice(5) as Gear | Extra); if (t) { refit(w); w.car.vy -= 0.7; say(w, 'argano', t); } }
  if (act === 'argano' && !j.grip && j.mule.fatto && !j.mule.rotto && j.cash >= gripPrice(w)) { j.cash -= gripPrice(w); j.grip = true; refresh(w); say(w, 'argano', 'Montato sul fuoristrada. Sotto i 17 metri lancia, poi frena o scarta.'); }
  if (act === 'casa') buyHome(w); if (act === 'lavaggio') buyWash(w); if (act === 'incassa') collect(w); if (act === 'vendiraro') take(w, 'vendi'); if (act === 'montararo' && take(w, 'monta')) refit(w); if (act === 'nascondi' || act === 'riprendi') hide(w, act === 'riprendi'); if (act === 'segna') say(w, 'salvato', j.sun < 0 ? 'Dormito male, ma qui. Dal menu si può tornare a questo momento.' : 'Segnato. Dal menu si può tornare a questo momento.'); if (act === 'dormi') { if (j.lurk.left > 0) { j.lurk.left = 0; park(w, w.chaser, j.places.attilio); } sleep(w); say(w, 'sonno', ''); say(w, 'salvato', `${isNight(j) ? 'Dormito di giorno, come i professionisti' : 'Dormito male, ma qui'}. Dal menu si può tornare a questo momento.`); }
  if (act === 'monta') { for (const p of ['batteria', 'carburatore'] as const) if (j.have[p] && !j.mounted[p]) { j.mounted[p] = true; j.have[p] = false; } say(w, 'pezzo', j.mounted.batteria && j.mounted.carburatore ? 'Montato. Adesso la parte difficile.' : 'Montato. Ne manca ancora uno.'); }
  if (act === 'avvia' && !j.runs) { swap(w); j.crank = { hits: 0, beat: 1.4, window: 0, gas: true, time: 0, rev: 0 }; }
}
/** Chi comanda nel quartiere si mette in moto. */
/** Per un pacco conteso ci mette meno impegno che per la sua roba: deve potersi seminare anche con il rottame com'è. */
function hunt(w: World, lazy = false): void { const j = w.job, tune = rivalTune(j, lazy ? Math.min(level(j), 1 + Math.min(j.city, 2)) : level(j)); w.chaser.spec = { ...SEDAN, power: SEDAN.power * tune.power }; j.phase = 'fuga'; j.client = j.weary = false; j.clock = 0; j.nav.top = tune.top; j.lost = 0; j.pinned = 0; j.daze = 0; j.met = false; j.nav.next = 0; j.nav.stuck = j.nav.back = 0; wake(w, w.chaser); }
/** Chi insegue non è del mestiere, e arriva da un punto preciso. */
function pursue(w: World, at: { x: number; z: number; yaw: number }): void { const j = w.job; hunt(w, true); j.client = true; w.chaser.spec = { ...SEDAN, power: SEDAN.power * irate(j).power }; Object.assign(w.chaser.body, at); w.chaser.y = w.ground(at.x, at.z); }
const stage = (j: Job): string => (j.contract?.stage === 'consegna' ? (j.contract.kind ?? '') : '');
/** Un posto lungo la strada, a questa distanza e fuori vista se si può: chi arriva non deve spuntare dal nulla. */
function far(w: World, min: number, want: number): { x: number; z: number; yaw: number } {
  const b = w.car.body, d = (p: { x: number; z: number }) => Math.hypot(p.x - b.x, p.z - b.z), p = kerb(w, (q) => Math.abs(d(q) - want), (q) => d(q) > min && !sees(w, q.x, q.z, b.x, b.z)); if (p) return p;
  const l = w.city.plan ? along(w.city.plan, 9).filter((q) => d(q) > min).sort((q, r) => d(q) - d(r)) : []; return l.find((q) => !w.loose.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 5)) ?? { ...w.job.places.attilio };
}
/** Il Cavaliere presta il carro: tre carichi già dentro, e l'auto di chi guida resta da lui. */
function borrow(w: World): void {
  const j = w.job, b = w.car.body; if (j.contract || w.car !== w.heap || j.phase !== 'calma' || j.city < FORK) return; const d = (p: { x: number; z: number }) => Math.hypot(p.x - b.x, p.z - b.z), at = kerb(w, d, (p) => d(p) > 6 && d(p) < 40) ?? freeSpot(w, b.x + 6 * Math.cos(b.yaw), b.z - 6 * Math.sin(b.yaw), b.yaw, 2.2, 1);
  // tre indirizzi diversi, in un ordine sensato: chi guida un funerale non fa zigzag
  const left = j.stops.map((_, i) => i), tour: number[] = []; left.splice(Math.floor(w.time) % left.length, 1); let from: { x: number; z: number } = b; while (tour.length < LOADS) { const s = left.map((i) => [Math.hypot(j.stops[i]!.x - from.x, j.stops[i]!.z - from.z), i] as const).filter(([m]) => m > 25 || left.length <= LOADS).sort((p, q) => p[0] - q[0])[0]![1]; tour.push(s); left.splice(left.indexOf(s), 1); from = j.stops[s]!; }
  j.contract = { from: tour[0]!, to: tour[0]!, tour, cargo: 'tre casse, senza maniglie', pay: freight(j) * LOADS, limit: 0, house: false, kind: 'carro', stage: 'consegna', left: 0, hits: 0 }; j.offers = []; w.mission.cover = createCover(); j.fuel.hero = Math.max(j.fuel.hero, 0.5); Object.assign(w.hero.body, { x: at.x, z: at.z, yaw: at.yaw, vx: 0, vz: 0, r: 0 }); swap(w);
  say(w, 'tonfo', 'Tre carichi dentro, chiusi bene. Sotto i 45 nessuno ferma un funerale.'); if (!j.told.includes('m-carro')) { j.told.push('m-carro'); send(w, 'Cavalier Riposo', 'Carissimo, il segreto è il passo. I controlli di Mezzavita sono la E sulla mappa: se ti vedono correre, capiscono. Lontano dai loro occhi corri quanto vuoi. Di notte invece un funerale insospettisce sempre: stai alla larga.', 5); }
}
function unload(w: World): void { const j = w.job, c = j.contract; if (c?.kind !== 'carro' || !c.tour?.length) return; const v = freight(j); j.cash += v; c.tour.shift(); c.to = c.tour[0] ?? c.to; c.cargo = ['nessuno a bordo', 'una cassa, senza maniglie', 'due casse, senza maniglie'][c.tour.length]!; say(w, 'soldi', `Scaricato. +${money(v)}. ${c.tour.length ? `Dentro ne ${c.tour.length > 1 ? 'restano due' : 'resta uno'}.` : 'Il carro è vuoto: torna dal Cavaliere.'}`); }
function returned(w: World): void { const j = w.job; if (!hearsing(w)) return; const none = j.contract!.tour!.length === LOADS; bring(w); if (none) { j.contract = null; cleared(w); refresh(w); } else close(w, 0); say(w, 'pezzo', 'Di nuovo il rottame. Sembra più vivo, a confronto.'); }
/** Il corteo a rischio: verso metà strada qualcuno viene a prendersi la bara. Una volta sola. */
function raiders(w: World): void {
  const j = w.job, c = j.contract; if (c?.kind !== 'corteo' || stage(j) !== 'corteo' || c.stung || j.phase !== 'calma') return; const s = j.stops[c.from]!, t = j.stops[c.to]!;
  if (away(w, t) > 0.72 * Math.hypot(s.x - t.x, s.z - t.z)) return; c.stung = true; pursue(w, far(w, 42, 60)); say(w, 'fuga', 'La concorrenza vuole la bara. Corri, la vedova capirà!');
}
/** Chi aspettava fuori ci mette un attimo in più: deve buttare la sigaretta. */
const LIGHTER = 3;
/** Un posto in strada, inquadrato dalla telecamera ma non davanti alla serranda. Falso se non ce n'è uno libero. */
export function lurkAt(w: World): boolean {
  const { home, roads } = w.city, me = w.chaser; if (!roads) return false; const eye = { x: home.x, z: home.z - 1.2 };
  for (const dx of [10, -10, 12, -12, 8.5, -8.5, 14, -14]) {
    const r = roads(home.x + dx, home.z - 9, 14); if (!r || r.z > home.z - 4) continue; const p = freeSpot(w, r.x, r.z, r.yaw, 2.3, 1.05), a = Math.abs(p.x - eye.x), b = eye.z - p.z;
    if (Math.hypot(p.x - r.x, p.z - r.z) > 2 || a < 6 || b < 5 || a > b * 1.05 + 1 || !sees(w, eye.x, eye.z, p.x, p.z)) continue; park(w, me, { x: p.x, z: p.z, yaw: r.yaw }); return true;
  }
  return false;
}
/** Il tavolo operatorio della Dottoressa: si sceglie il reparto, si paga in contanti, si aspetta il rumore. */
function service(w: World, act: Act): void {
  const j = w.job, s = j.serve!; if (s.step !== 'parla') return;
  if (act === 'meccanica' || act === 'carrozzeria' || act === 'mulo') { s.page = act; return; } if (act === 'indietro') { s.page = 'menu'; return; }
  const work = (n: number, text: string) => { j.cash -= n; refit(w); s.step = 'lavoro'; s.t = 0; s.page = 'menu'; s.worked = true; say(w, 'soldi', text); say(w, 'argano', ''); };
  for (const p of PART_LIST) if (act === `mulo-${p}` && !j.mule[p] && j.cash >= BIG[p].price) { j.mule[p] = 1; j.cash -= BIG[p].price; if (!j.told.includes('fattura')) j.told.push('fattura'); say(w, 'soldi', `${BIG[p].what}: nel bagagliaio, o quasi. Va montato dove è esploso, la F.`); }
  if (act === 'ripara') { const n = Math.min(mend(j), j.cash); if (n > 0) { j.dents = Math.max(0, j.dents * (1 - n / mend(j))); work(n, `Raddrizzata per ${money(n)}. Si riconosce quasi il davanti.`); } }
  if (act === 'ricarica' && j.extras.gas && j.gas < 1 && j.cash >= dose(j)) { j.gas = 1; work(dose(j), 'Protossido ricaricato. Lo usava per i cavalli: ridevano anche loro.'); }
  for (const g of GEAR_LIST) if (act === g) { const n = j.grades[g] + 1, cost = PARTS[g].price[n]; if (cost !== undefined && n <= cap(j, g) && j.cash >= cost && !j.shelf[g].includes(n)) { fit(j, g, n); work(cost, `${PARTS[g].what} ${PARTS[g].names[n]}: ${PARTS[g].gains?.[n] ?? PARTS[g].gain}.`); } }
  for (const e of EXTRA_LIST) if (act === e && !UNIQUE.includes(e) && !owns(j, e) && j.cash >= EXTRAS[e].price) { j.extras[e] = true; work(EXTRAS[e].price, `${EXTRAS[e].what}: montato.`); }
}
export function swap(w: World): void {
  const from = w.car, to = from === w.hero ? w.heap : w.hero;
  const b = from.body; park(w, from, { x: b.x, z: b.z, yaw: b.yaw }); wake(w, to); to.rpm = 800; to.gear = 1; w.car = to;
}

/** Rinuncia all'avviamento: si torna sull'auto di prima, rimasta accanto. */
export function leaveCrank(w: World): void { if (w.job.crank && w.job.crank.stall === undefined) { w.job.crank = null; swap(w); } }

/** Motorino d'avviamento: il motore tossisce a intervalli irregolari, il gas va dato in quel momento. `gas` va da 0 a 1. */
export function stepCrank(w: World, gas: number, dt: number): void {
  const j = w.job, c = j.crank; if (!c) return;
  // soglie diverse per premere e lasciare: un grilletto a metà corsa non deve tremare
  const on = c.gas ? gas > 0.1 : gas > 0.25, press = on && !c.gas; c.gas = on; c.time += dt; c.rev *= Math.exp(-3.2 * dt);
  if (c.window > 0) {
    c.window -= dt;
    if (press) {
      // nel prologo l'ultimo colpo arriva solo quando i fratelli sono già spariti: si può essere bravi, non più veloci di loro
      c.window = 0; if (c.stall === undefined || c.hits < BEATS - 1 || w.raid.phase === 'finita') c.hits++; c.rev = 1800 + c.hits * 700; c.beat = beat(c); say(w, 'colpo', c.hits < BEATS ? 'Ci sta pensando…' : '');
      if (c.hits >= BEATS && c.stall !== undefined) ignite(w); else if (c.hits >= BEATS) { j.crank = null; j.runs = true; w.car.rpm = 3600; refit(w); say(w, 'acceso', 'È vivo. Puzza, trema, ma è vivo. Ed è tuo.'); send(w, 'Mezzavita Flotta', 'Vediamo che hai un’auto tua: il preavviso è finito. Allontanati dal fuoristrada. Di più.', 0.6); }
    } else if (c.window <= 0) { c.beat = beat(c); say(w, 'vuoto', on ? 'Molla il gas, poi un colpo quando tossisce.' : 'Mancato. Al prossimo colpo di tosse.'); }
    return;
  }
  if (press) { c.beat = Math.max(c.beat, 0.7); c.rev = 900; say(w, 'ingolfato', 'Troppo presto. Aspetta che tossisca.'); return; }
  if ((c.beat -= dt) <= 0) { c.window = WINDOW; c.rev = 1100; say(w, 'colpo', ''); }
}
/** Lo scoppio del prologo spegne il fuoristrada. */
export function stall(w: World): void { w.job.crank = { hits: 0, beat: 1.4, window: 0, gas: true, rev: 0, time: 0, stall: 0 }; say(w, 'avviso', 'Il botto ha spento il motore.'); }
export function ignite(w: World): void { w.job.crank = null; w.car.rpm = 2600; w.car.gear = 1; say(w, 'acceso', 'Ripartito. Loro prima di te.'); }
const beat = (c: Crank): number => { const s = Math.sin((c.time + c.hits * 3.7) * 91.7) * 43758.5; return 0.8 + 1.2 * (s - Math.floor(s)); };

/** L'acqua dell'autolavaggio resta addosso: un minuto di bagliore. Di giorno non cambia niente, di notte ti vedono da più lontano. */
export const SHINE = 60;
function bathe(w: World, dt: number): void {
  const s = w.job.shine, k = w.car === w.hero ? 'hero' : 'heap', b = w.car.body, { wash } = w.city; s.hero = Math.max(0, s.hero - dt); s.heap = Math.max(0, s.heap - dt);
  if (Math.abs(b.x - wash.x) < 2 && Math.abs(b.z - wash.z) < 1.5 && !w.job.prologue && business(w.job) === 'lavaggio') { if (s[k] < SHINE - 15) say(w, 'pezzo', dark(w.job) > 0.5 ? 'Lavata. Per un minuto brilli, e di notte ti vedono da tre isolati. Anche a fari spenti.' : 'Lavata. Adesso brilli anche tu, per un minuto. I capelli, più a lungo.'); s[k] = SHINE; }
}

/** Un passo della fuga. Restituisce i comandi di chi insegue, o niente se sta fermo. */
export function stepJob(w: World, dt: number, pedal = false): Controls | null {
  const j = w.job, me = w.chaser, b = w.car.body;
  stepPrologue(w, dt); stepClock(w, dt); stepPhone(w); stepTrade(w, dt); stepStory(w); bathe(w, dt); stepWard(w, dt, (at) => { pursue(w, at); say(w, 'fuga', 'Il cliente ti ha ritrovato. Ha anche ragione. Vai!'); }); raiders(w); if (hearsing(w) && stepCover(w, w.mission.cover, dt)) { const { x, z, yaw } = w.mark.body; stow(w, w.mark); w.mission.cover.left = 1; pursue(w, { x, z, yaw }); say(w, 'fuga', 'Copertura saltata: nessun morto ha tanta fretta. Vai!'); } if (j.blast >= 0) j.blast = j.blast > 6 ? -1 : j.blast + dt;
  if (j.runs && !j.boom && w.car === w.heap && !j.serve && away(w, w.hero.body) > 19) blow(w);
  stepShop(w, dt, () => { j.cash -= j.serve!.price; }, () => { j.have.carburatore = true; say(w, 'tonfo', 'Hai il carburatore. Unge come un parente.'); send(w, 'Ines', 'Ricevuta: non c’è. Garanzia: neanche. Torna presto.', 6); });
  // con in tasca i soldi per la guardia si dà nell'occhio: chi è stato derubato ci prova, una volta sola
  if (j.phase === 'calma' && j.runs && !j.serve && !j.open && !j.contract?.kind && (j.heists || j.escapes) && j.cash >= toll(j) && !j.told.includes('agguato') && !charred(w) && away(w, me.body) > 30) { j.told.push('agguato'); j.loot = null; hunt(w); say(w, 'fuga', `${boss(j).name} ha saputo quanto hai in tasca. Vai!`); }
  const weary = stepDoor(w, dt, pedal); stepLurk(w, dt, { come: () => lurkAt(w), leave: () => { wake(w, me); j.phase = 'rientro'; j.client = false; j.nav.next = 0; }, chase: () => { j.loot = null; hunt(w, true); j.weary = true; me.spec = { ...SEDAN, power: SEDAN.power * irate(j).power }; j.clock = -LIGHTER; say(w, 'fuga', `${boss(j).name} butta la sigaretta. Vai!`); } }); if (j.phase === 'calma') return null;
  const tune = j.client || j.weary ? irate(j) : rivalTune(j); j.clock += dt; const d = away(w, me.body);
  if (j.phase === 'rientro') {
    const home = j.places.attilio, left = Math.hypot(home.x - me.body.x, home.z - me.body.z), t = { ...me.body, ...home, vx: 0, vz: 0 };
    // torna a casa guidando; se nessuno guarda, ci arriva e basta
    if (left < (j.client ? 14 : 3) || (j.client && d > 30 && !sees(w, me.body.x, me.body.z, b.x, b.z)) || (d > 30 && !sees(w, me.body.x, me.body.z, b.x, b.z) && away(w, home) > 25)) { park(w, me, home); j.phase = 'calma'; j.client = false; return null; }
    const c = chaseControls(w, j.nav, me, t, false, dt); return { ...c, gas: me.speed > 10 ? 0 : c.gas };
  }
  if (j.daze > 0) { j.daze -= dt; return { steer: 0, gas: 0, brake: 0.5, handbrake: false }; }
  if (j.clock < tune.head) return { steer: 0, gas: 0, brake: 0, handbrake: true };
  if (Math.floor(j.clock * 8) !== Math.floor((j.clock - dt) * 8)) j.seen = d < 75 * glare(w) * (j.weary ? 0.5 : 1) && sees(w, me.body.x, me.body.z, b.x, b.z);
  // chi viene a cercarti parte da lontano: finché non ti ha incrociato, non lo si può seminare
  if (!j.loot && !j.met && j.clock < 30) { if (d < 26 && j.seen) j.met = true; j.lost = 0; } else j.lost = j.seen || d < 16 || inside(w) ? Math.max(0, j.lost - dt * 1.5) : j.lost + dt;
  const held = j.door.siege >= 0; if (held) j.lost = 0;
  j.pinned = held ? 0 : d < 5.5 && w.car.speed < 2.5 ? j.pinned + dt : Math.max(0, j.pinned - dt * 2);
  if (j.lost >= patience(w) || weary) {
    const g = j.loot, t = weary ? j.door.knocks ? 'Ha smesso di bussare.' : 'Non ha trovato la porta.' : `Seminato in ${j.clock.toFixed(0)} secondi.`.replace('Seminato', !j.client && boss(j).name === 'Wanda' ? 'Seminata' : 'Seminato'); j.escapes++; if (!weary) j.best = j.best ? Math.min(j.best, j.clock) : j.clock; j.loot = null; j.phase = 'rientro'; j.nav.next = 0;
    if (j.client && stage(j) === 'corteo') say(w, 'seminato', `${t.replace('Seminato', 'Seminata')} La bara c’è ancora, e lui pure. La vedova vi raggiunge: adesso piano.`);
    else if (j.client && stage(j) === 'carro') say(w, 'seminato', `${t.replace('Seminato', 'Seminati')} Adesso di nuovo piano, con la faccia giusta.`);
    else if (j.client && stage(j) === 'rientro') { say(w, 'seminato', `${t} Berto torna in ufficio, la N.`); send(w, 'Il cliente, a piedi', 'Restituisco le chiavi per posta. Berto salutamelo: era l’unico che mi chiedeva com’era andata.', 6); }
    else if (j.client) { say(w, 'seminato', `${t} L’auto che gli hai venduto è ancora lì, per strada: la C sulla mappa.`); send(w, 'Il cliente, a piedi', 'Mi arrendo. Tieniti anche l’auto: tanto a guidarla si muore. Lei, intendo.', 5); }
    else if (!g) say(w, 'seminato', j.contract && disputed(j.contract) && j.contract.stage === 'consegna' ? `${t} Il pacco è ancora tuo. Cioè, di un altro.` : `${t} I soldi sono ancora tuoi, per così dire.`);
    else {
      const rant = boss(j).rants; send(w, boss(j).name, g.part ? GRIEF[g.part] : rant[Math.min(j.heists, rant.length - 1)]!, 5); if (!g.part) j.heists++;
      if (g.part) { j.have[g.part] = true; say(w, 'seminato', `${t} ${g.part === 'batteria' ? 'La batteria è tua' : 'Il carburatore è tuo'}, moralmente no.`); }
      else if (g.gear && best(j, g.gear) < g.grade!) { fit(j, g.gear, g.grade!); refit(w); say(w, 'seminato', `${t} Hai montato ${g.name} al primo semaforo. Spento, come tutti.`); }
      else { const v = g.gear ? Math.round(g.value / 10) * 5 : g.value; j.cash += v; say(w, 'seminato', `${t} Rivenduto: ${g.name}, +${money(v)}.`); }
    }
  } else if (j.pinned >= PINNED_AFTER) {
    j.caught++; const odd = j.client ? stage(j) : ''; if (odd === 'corteo' || odd === 'rientro' || odd === 'carro') { j.phase = 'rientro'; j.nav.next = 0; if (odd === 'rientro') takenBack(w); else if (odd === 'carro') { const { x, z, yaw } = b; bring(w, { x, z, yaw }); j.contract = null; cleared(w); refresh(w); say(w, 'preso', 'Preso. Aprono il carro, e dentro non c’è nessuno da piangere. Tengono i carichi, tu ti tieni il rottame.'); } else { j.contract = null; cleared(w); refresh(w); say(w, 'preso', 'Preso. Si portano via la bara, con garbo. La vedova li segue: il servizio è migliore.'); } return null; }
    const lost = !!j.contract && disputed(j.contract) && j.contract.stage === 'consegna', cut = lost ? 0 : j.escapes && j.runs ? Math.round(j.cash / (w.car === w.heap && j.extras.grate ? 6 : 3)) : 0, had = !!j.loot; j.cash -= cut; j.loot = null; j.phase = 'rientro'; j.nav.next = 0; send(w, j.client ? 'Il cliente, a piedi' : boss(j).name, j.client ? 'Rimborso parziale. L’auto te la lascio dov’è morta: seppelliscila tu.' : boss(j).caught, 4);
    if (lost) { j.contract = null; refresh(w); say(w, 'preso', `Preso. Il pacco cambia padrone, tu cambi strada.`); }
    else say(w, 'preso', `Preso. ${had ? 'Si riprende la roba' : 'Voleva i contanti'}${cut ? `${had ? ', più' : ':'} ${money(cut)} per il disturbo` : ', e ti ha chiamato per nome'}.`);
  }
  // per un attimo intuisce ancora dove sei andato, poi resta con l'ultima posizione vista
  if (j.lost < tune.hunch) Object.assign(j.last, { x: b.x, z: b.z, vx: b.vx, vz: b.vz }); else j.last.vx = j.last.vz = 0;
  // in garage non si entra in due: chi arriva fa da tappo sulla soglia, o bussa col paraurti
  // arrivato addosso tira il freno: a insistere si crederebbe incastrato, e farebbe avanti e indietro per sempre
  if (inside(w)) { if (!held && d < 5.2) return { steer: 0, gas: 0, brake: 0, handbrake: true }; const c = chaseControls(w, j.nav, me, { ...b, ...threshold(w), vx: 0, vz: 0 }, held, dt); return { ...c, gas: held && me.speed > 4 ? 0 : c.gas * tune.close }; }
  const c = chaseControls(w, j.nav, me, { ...b, ...j.last }, j.lost < tune.hunch, dt);
  // lontano accelera, addosso concede: la fuga deve restare aperta fino in fondo
  return { ...c, gas: c.gas * (d > 55 ? 1 : d < 12 ? tune.close : tune.mid) };
}
