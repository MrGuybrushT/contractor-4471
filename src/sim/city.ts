import { box, contact, movable, round, toLocal, type Body } from './body';
import { clamp, rng, type Rng } from './math';
import { along, createRoads, PLANS, type Plan, type Roads } from './plan';

/** Misure in metri. I moduli delle facciate sono larghi e alti 3. */
export const ROAD = 5.6, WALK = 2.6, WALL = ROAD + WALK + 0.2, CURB = 0.15, FLOOR = 3, DEPTH = 9;
export const BLOCK_X = 45, BLOCK_Z = 33, NX = 4, NZ = 4;
export const PITCH_X = BLOCK_X + 2 * WALL, PITCH_Z = BLOCK_Z + 2 * WALL;
export const SIZE_X = NX * PITCH_X, SIZE_Z = NZ * PITCH_Z;

export type Kit = 'apt' | 'fac';
/** Fila di facciate: parte da (x, z) e prosegue verso `dir`; la strada è a destra di chi la percorre. */
export interface Face { x: number; z: number; dir: number; bays: number; floors: number; kit: Kit; seed: number; garage: number; plain: boolean }
export interface Building { x: number; z: number; /** Direzione del lato `hx`, zero se manca. */ yaw?: number; hx: number; hz: number; floors: number; kit: Kit; ruined: boolean }
export interface Heap { x: number; z: number; rx: number; rz: number; h: number; seed: number }
export interface Bite { x: number; y: number; z: number; rx: number; ry: number; rz: number }
export type PropKind = 'drum' | 'trash' | 'tyre' | 'box' | 'crate' | 'chair' | 'can' | 'cone';
export interface PropSpot { kind: PropKind; x: number; y: number; z: number; yaw: number; lying: boolean }
export interface Lot { kind: 'palazzi' | 'piazza' | 'macerie' | 'deposito'; x0: number; z0: number; x1: number; z1: number }

/** Lampione: `fall` è l'inclinazione presa dopo un urto, verso `dir`. */
export interface Lamp { x: number; z: number; yaw: number; lean: number; lit: boolean; fall: number; spin: number; dir: number }

export interface Spot { x: number; z: number; yaw: number }

export interface City {
  lots: Lot[]; buildings: Building[]; faces: Face[]; heaps: Heap[]; bites: Bite[];
  props: PropSpot[]; wrecks: Body[]; barriers: Body[]; lamps: Lamp[];
  statics: Body[]; start: { x: number; z: number; yaw: number };
  /** Officina in cui si entra con l'auto, aperta verso la strada a nord: centro della facciata e filo del marciapiede. */
  garage: { x: number; z: number };
  /** Garage in vendita, con la saracinesca che si apre a chi lo compra, e autolavaggio che si attraversa. */ home: { x: number; z: number; door: Body; /** Ingombri del ponte: sotto terra finché non lo si compra. */ gear: Body[] }; wash: { x: number; z: number };
  /** Varco sul lato est: asse della strada e piano del cancello. */
  exit: { x: number; z: number; gate: Body };
  /** Da dove si arriva dal quartiere precedente. Il primo non ce l'ha: lì ci si è finiti. */
  entry: { x: number; z: number } | null;
  /** Il palazzo che tiene al pian terreno officina e garage: spigolo a nord-ovest. */ palace: { x: number; z: number } | null;
  /** Area di servizio in piazza: Ines e l'attività fianco a fianco. Origine dell'isolato. */ station: { x: number; z: number } | null; fountain: { x: number; z: number };
  /** Cantieri mai finiti nel quartiere rattoppato, container in quello industriale. */ works: Spot[]; /** Canali asciutti: ci si scende e si risale. */ canals: [number, number][][]; stacks: (Spot & { high: boolean })[]; /** Tubi che scavalcano la strada. */ pipes: Spot[];
  /** Cipressi, urne sul piedistallo e facciate col colonnato, nel quartiere funebre. */ trees: { x: number; z: number; s: number }[]; urns: { x: number; z: number; yaw: number }[]; porches: number[]; /** Aiuole con lo steccato, soli di compensato e manifesti, nel quartiere perfetto. */ beds: (Spot & { hl: number })[]; suns: Spot[]; boards: Spot[];
  /** Carattere del quartiere, da 1 a 5: decide crolli, tetti, strada e luce. */ look: number;
  /** Misure del quartiere, da strada di confine a strada di confine. */ size: { x: number; z: number };
  /** Pianta di una città vera, con la strada più vicina a ogni punto. Senza, il quartiere è a scacchiera. */ plan: Plan | null; roads: Roads | null;
  /** Carcasse nei cortili, vagoni sui binari e muri di confine: solo con una pianta vera. */ hulks: Body[]; wagons: Body[]; walls: Body[];
  name: string; /** Vie da ovest a est e da nord a sud. */ streets: { ns: string[]; ew: string[] };
}

/** Il primo quartiere è fatto a mano e uguale per tutti; gli altri nascono dal seme. Questi sono provati uno per uno con `tools/prova-partita.ts`. */
export const CITIES = [7, 11, 23, 42, 58] as const;
export const seedOf = (n: number): number => (n === 0 ? CITIES[0] : CITIES[1 + ((n - 1) % (CITIES.length - 1))]!);
/** Un'attività per quartiere, sempre in piazza. `presto` è un cartello: si comprerà quando il quarto quartiere avrà i suoi lavori. */
/** Bancarelle del mercato, in fondo alla piazza. */
export const STALLS = [8.6, 13.2, 17.8, 22.4] as const;
/** Pilastri della pensilina, nell'area di servizio. */
export const COLUMNS = [12.6, 21.4, 28] as const;
export type Business = 'lavaggio' | 'pizzo' | 'ricambi';
const PLACES: readonly (Business | 'presto' | null)[] = ['lavaggio', 'pizzo', 'ricambi', 'presto', null];
export const placeOf = (seed: number): Business | 'presto' | null => PLACES[(CITIES as readonly number[]).indexOf(seed)] ?? null;
const TOWNS: Record<number, string> = { 7: 'Borgo Sollecito', 11: 'Nuova Speranza, ex', 23: 'Collina dei Fidi', 42: 'Porto Moroso', 58: 'Villa Pendenza' };
/** Come si chiama un quartiere, contando da zero. */
export const town = (n: number): string => TOWNS[seedOf(n)] ?? 'Periferia';
const NS = ['Via del Primo Sollecito', 'Via del Secondo Sollecito', 'Via Ultimo Avviso', 'Via del Pignoramento', 'Viale del Tramonto Tossico', 'Via Buonanima', 'Via dei Mille Euro', 'Via Franchigia', 'Vicolo Cieco, Forse', 'Via della Cresta'];
const EW = ['Corso Mezzavita', 'Via dei Lampioni Caduti', 'Via Garanzia Scaduta', 'Via delle Buone Intenzioni', 'Via Senza Uscita', 'Via Tasso Variabile', 'Corso Becchino', 'Via Acqua Quasi Potabile', 'Via degli Estinti', 'Via Ammortamento'];

const LOTS: Lot['kind'][][] = [
  ['palazzi', 'palazzi', 'deposito', 'palazzi'],
  ['palazzi', 'piazza', 'palazzi', 'macerie'],
  ['macerie', 'palazzi', 'palazzi', 'palazzi'],
  ['palazzi', 'palazzi', 'macerie', 'palazzi'],
];

/** Stessi isolati del primo quartiere, in altro ordine e con un cratere in meno: più ci si allontana, più il mondo è rimasto in piedi. */
function layout(seed: number): Lot['kind'][][] {
  if (seed === CITIES[0]) return LOTS;
  const q = rng(seed * 31 + 5), l = LOTS.flat(); l[l.indexOf('macerie')] = 'palazzi'; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(q() * (i + 1)); [l[i], l[j]] = [l[j]!, l[i]!]; }
  return Array.from({ length: NZ }, (_, j) => l.slice(j * NX, (j + 1) * NX));
}

export function createCity(seed = 7): City {
  const lots = layout(seed), hand = seed === CITIES[0], turn = hand ? 0 : 5, ruin = hand ? 1 : 0.45;
  const r = rng(seed), rnd = (a: number, b: number) => a + r() * (b - a);
  const c: City = { lots: [], buildings: [], faces: [], heaps: [], bites: [], props: [], wrecks: [], barriers: [], lamps: [], statics: [], start: { x: 12, z: 2.6, yaw: 0 }, garage: { x: 0, z: 0 }, home: { x: 0, z: 0, door: box(0, 0, 3, 0.15, 0, 2.9), gear: [] }, wash: { x: 0, z: 0 }, palace: null, station: null, fountain: { x: 0, z: 0 }, works: [], canals: [], stacks: [], pipes: [], trees: [], urns: [], porches: [], beds: [], suns: [], boards: [], look: (CITIES as readonly number[]).indexOf(seed) + 1, exit: { x: SIZE_X + WALL + 2.6, z: 2 * PITCH_Z, gate: box(SIZE_X + WALL + 2.6, 2 * PITCH_Z, 0.2, ROAD + 0.1, 0, 2.3) }, entry: hand ? null : { x: -WALL - 2.6, z: 2 * PITCH_Z }, size: { x: SIZE_X, z: SIZE_Z }, plan: null, roads: null, hulks: [], wagons: [], walls: [], name: TOWNS[seed] ?? 'Periferia', streets: { ns: NS.slice(turn, turn + NX + 1), ew: EW.slice(turn, turn + NZ + 1) } };

  const building = (x0: number, z0: number, x1: number, z1: number, sides: string, floors = 2 + Math.floor(r() * 4), kit: Kit = r() < 0.55 ? 'apt' : 'fac') => {
    const b: Building = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, floors, kit, ruined: false };
    c.buildings.push(b);
    const w = Math.round((x1 - x0) / 3), d = Math.round((z1 - z0) / 3), s = Math.floor(r() * 1e6);
    const add = (k: string, x: number, z: number, dir: number, bays: number) => { if (sides.includes(k)) c.faces.push({ x, z, dir, bays, floors, kit, seed: s + k.charCodeAt(0), garage: kit === 'fac' && bays > 3 && k === k.toUpperCase() ? 1 + Math.floor(r() * (bays - 2)) : -1, plain: k !== k.toUpperCase() }); };
    // S = lato z massimo, N = z minimo, E = x massimo, W = x minimo; minuscole = cortili e vicoli
    add('S', x0, z1, 0, w); add('s', x0, z1, 0, w);
    add('N', x1, z0, Math.PI, w); add('n', x1, z0, Math.PI, w);
    add('E', x1, z1, Math.PI / 2, d); add('e', x1, z1, Math.PI / 2, d);
    add('W', x0, z0, -Math.PI / 2, d); add('w', x0, z0, -Math.PI / 2, d);
    c.statics.push(box(b.x, b.z, b.hx, b.hz, 0, floors * FLOOR));
    return b;
  };
  /** Crollo sul fronte: vuoto nella facciata e cumulo di macerie ai piedi. */
  const bite = (x: number, z: number, nx: number, nz: number, floors: number) => {
    const w = rnd(3.5, 6.5), h = floors * FLOOR, y = rnd(h * 0.6, h * 1.02);
    c.bites.push({ x, y, z, rx: nx ? 6 : w, rz: nz ? 6 : w, ry: rnd(3.5, 6.5) });
    if (r() < 0.85) heap(x + nx * 0.6, z + nz * 0.6, nx ? 3 : w * 0.95, nz ? 3 : w * 0.95, rnd(1.3, 2.2));
  };
  const heap = (x: number, z: number, rx: number, rz: number, h: number) => { c.heaps.push({ x, z, rx, rz, h, seed: Math.floor(r() * 1000) }); };
  const wreck = (x: number, z: number, yaw: number) => { c.wrecks.push(movable(box(x, z, 2, 0.84, yaw, 1.25), 1050)); };
  const prop = (kind: PropKind, x: number, z: number, lying = false, y = 0) => { c.props.push({ kind, x, y, z, yaw: rnd(0, 6.28), lying }); };
  const cluster = (kind: PropKind, x: number, z: number, n: number, spread = 1.1) => { for (let i = 0; i < n; i++) prop(kind, x + rnd(-spread, spread), z + rnd(-spread, spread), kind === 'tyre' || r() < 0.3); };

  if (PLANS[seed]) return fromPlan(PLANS[seed]!);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const kind = lots[j]![i]!, x0 = i * PITCH_X + WALL, z0 = j * PITCH_Z + WALL, x1 = x0 + BLOCK_X, z1 = z0 + BLOCK_Z;
    c.lots.push({ kind, x0, z0, x1, z1 });
    const front = (za: number, zb: number, out: string, inn: string) => {
      // quindici campate: due palazzi e in mezzo un vicolo largo 6 metri, percorribile
      const cut = kind === 'palazzi' ? 5 + Math.floor(r() * 4) : 0, nz = out === 'N' ? -1 : 1, z = out === 'N' ? za : zb;
      const a = building(x0, za, x0 + cut * 3, zb, out + inn + 'We'), b = building(x0 + cut * 3 + 6, za, x1, zb, out + inn + 'Ew');
      if (r() < 0.7 * ruin) { a.ruined = true; bite(a.x + rnd(-3, 3), z, 0, nz, a.floors); }
      if (r() < 0.7 * ruin) { b.ruined = true; bite(b.x + rnd(-3, 3), z, 0, nz, b.floors); }
      if (r() < 0.6) cluster(r() < 0.5 ? 'trash' : 'box', x0 + cut * 3 + 1.4, z - nz * 3, 5);
    };
    if (kind === 'palazzi') {
      front(z0, z0 + DEPTH, 'N', 's'); front(z1 - DEPTH, z1, 'S', 'n');
      if (r() < 0.6) building(x0, z0 + DEPTH, x0 + DEPTH, z1 - DEPTH, 'We'); if (r() < 0.6) building(x1 - DEPTH, z0 + DEPTH, x1, z1 - DEPTH, 'Ew');
      // cortile
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      cluster('drum', cx + rnd(-8, 8), cz + rnd(-3, 3), 4, 1.3); cluster('tyre', cx + rnd(-8, 8), cz + rnd(-3, 3), 4); if (r() < 0.5) wreck(cx + rnd(-6, 6), cz + rnd(-4, 4), rnd(0, 6)); else r(); // qui c'era una rampa: il dado si tira lo stesso, o si sposta tutto il quartiere
    } else if (kind === 'piazza') {
      const cx = (x0 + x1) / 2;
      c.fountain = { x: x0 + 15, z: z0 + 22.5 }; c.statics.push(round(c.fountain.x, c.fountain.z, 4.2, 0.9));
      for (let k = 0; k < 10; k++) { const a = k * 0.628; prop('cone', c.fountain.x + Math.cos(a) * 5.4, c.fountain.z + Math.sin(a) * 5.4); if (!k) c.props.pop(); } // il primo cono non c'è mai stato: i salvataggi contano gli oggetti
      cluster('chair', x0 + 26, z1 - 3, 6, 1.8); cluster('crate', cx + 10, z1 - 5, 6, 2); cluster('trash', x0 + 3, z1 - 3, 7, 1.6);
    } else if (kind === 'macerie') {
      const b = building(x0, z0, x0 + 12, z0 + DEPTH, 'NWse', 3); b.ruined = true; bite(b.x, z0, 0, -1, 3);
      const d = building(x1 - 15, z1 - DEPTH, x1, z1, 'SEnw', 2); d.ruined = true; bite(d.x, z1, 0, 1, 2);
      heap(x0 + 24, z0 + 7, 7, 5, 2.6); heap(x0 + 9, z1 - 8, 7, 6, 3); heap(x1 - 5, z0 + 12, 5, 6, 2.2);
      cluster('drum', x0 + 32, z0 + 5, 6, 2); wreck(x0 + 17, z0 + 15, 1.1);
    } else {
      // deposito dell'azienda: capannone in fondo e piazzale di fusti
      building(x0 + 9, z0, x1 - 9, z0 + DEPTH, 'Nsew', 3, 'fac');
      for (let k = 0; k < 18; k++) prop('drum', x0 + 12 + (k % 6) * 0.72, z1 - 12 + Math.floor(k / 6) * 0.72, false, 0); for (let k = 0; k < 8; k++) prop('drum', x0 + 12.4 + (k % 4) * 0.8, z1 - 11.6, false, 0.92);
      cluster('drum', x1 - 10, z1 - 9, 8, 2.4); cluster('crate', x1 - 16, z1 - 17, 6, 1.6);
    }
  }

  // bordo del quartiere: palazzi tutto attorno, oltre la strada di confine
  const rim = (len: number, make: (a: number, b: number, f: number) => Building, hit: (p: number, f: number) => void) => {
    let p = -WALL - DEPTH; const end = len + WALL + DEPTH;
    while (end - p > 1) { const left = Math.round((end - p) / 3), n = left <= 9 ? left : 4 + Math.floor(r() * 5), f = 2 + Math.floor(r() * 4), b = make(p, p + n * 3, f); if (r() < 0.45 * ruin) { b.ruined = true; hit(p + n * 1.5, f); } p += n * 3; }
  };
  rim(SIZE_X, (a, b, f) => building(a, -WALL - DEPTH, b, -WALL, 'S', f), (p, f) => bite(p, -WALL, 0, 1, f));
  rim(SIZE_X, (a, b, f) => building(a, SIZE_Z + WALL, b, SIZE_Z + WALL + DEPTH, 'N', f), (p, f) => bite(p, SIZE_Z + WALL, 0, -1, f));
  const inner = (make: (a: number, b: number) => void) => { let p = -WALL; const end = SIZE_Z + WALL; while (end - p > 1) { const n = Math.min(4 + Math.floor(r() * 5), Math.ceil((end - p) / 3 - 1e-6)); make(p, Math.min(end, p + n * 3)); p += n * 3; } };
  inner((a, b) => building(-WALL - DEPTH, a, -WALL, b, 'E')); inner((a, b) => building(SIZE_X + WALL, a, SIZE_X + WALL + DEPTH, b, 'W'));

  // strade: relitti, barriere, lampioni e roba da travolgere
  const clear = (x: number, z: number) => Math.hypot(x - c.start.x, z - c.start.z) > 16;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) street(r, i * PITCH_X + WALL + 2, j * PITCH_Z, BLOCK_X - 4, 0);
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) street(r, i * PITCH_X, j * PITCH_Z + WALL + 2, BLOCK_Z - 4, 1);
  function street(q: Rng, x: number, z: number, len: number, axis: number): void {
    const at = (l: number, s: number): [number, number] => (axis ? [x + s, z + l] : [x + l, z + s]), yaw = axis ? Math.PI / 2 : 0;
    const side = q() < 0.5 ? 1 : -1, l = 4 + q() * (len - 8);
    { const [a, b] = at(l, side * 4.3); if (clear(a, b)) wreck(a, b, yaw + rnd(-0.25, 0.25) + (q() < 0.5 ? Math.PI : 0)); }
    if (q() < 0.45 * ruin) { const [a, b] = at((l + len / 2) % len, -side * 3.6); if (clear(a, b)) wreck(a, b, yaw + rnd(-0.9, 0.9)); }
    if (q() < 0.28) { const [a, b] = at((l + len * 0.3) % len, -side * 2.4), w = movable(box(a, b, 0.9, 0.32, yaw + Math.PI / 2 + rnd(-0.3, 0.3), 0.85), 700); if (clear(a, b)) c.barriers.push(w); }
    if (q() < 0.55) { const [a, b] = at((l + len * 0.6) % len, side * 7); cluster(q() < 0.6 ? 'trash' : 'can', a, b, 4, 0.9); }
    if (q() < 0.5) { const [a, b] = at((l + len * 0.25) % len, -side * 6.9); cluster(q() < 0.5 ? 'box' : 'drum', a, b, 3, 0.7); }
    for (const [t, s] of [[0.12, 1], [0.62, -1]] as const) { const [a, b] = at(len * t, s * (ROAD + 0.65)), lean = q() < 0.3 ? rnd(-0.25, 0.25) : rnd(-0.04, 0.04); c.lamps.push({ x: a, z: b, yaw: yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2), lean, lit: c.lamps.length % (hand ? 3 : 2) === 0 && Math.abs(lean) < 0.05, fall: 0, spin: 0, dir: 0 }); }
  }
  { const l = c.lots.filter((q) => q.kind === 'macerie').at(-1)!; officina(l.x0 + 20.5, l.z0); } casa(c.garage.x + 16.5, c.garage.z); palazzo(); { const l = c.lots.find((q) => q.kind === 'piazza')!; lavaggio(l.x0 + 36, l.z0 + 5.5); servizio(); } varco(1); if (hand) sweep(-6, -5, 8, 6, false); else varco(-1);
  if (c.look === 1) crolli(); if (c.look === 2) cantieri();
  return c;

  function sweep(x0: number, z0: number, x1: number, z1: number, heaps = true): void {
    const out = (o: { x: number; z: number }) => o.x < x0 || o.x > x1 || o.z < z0 || o.z > z1;
    c.wrecks = c.wrecks.filter(out); c.barriers = c.barriers.filter(out); c.props = c.props.filter(out); if (heaps) c.heaps = c.heaps.filter((h) => h.x + h.rx < x0 || h.x - h.rx > x1 || h.z + h.rz < z0 || h.z - h.rz > z1);
  }
  /** Capannone aperto sulla strada, nell'ultimo isolato di macerie. */
  function officina(x: number, z: number): void {
    c.garage = { x, z };
    sweep(x - 5.5, z - 9, x + 5.5, z + 11);
    c.statics.push(box(x - 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x + 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x, z + 8.8, 3.22, 0.12, 0, 3.4));
    for (let k = 0; k < 7; k++) prop('tyre', x + 4.3 + Math.floor(k / 2) * 0.8, z - 0.55 - (k % 2) * 0.75, true, (k % 3) * 0.02); cluster('can', x - 4.6, z + 2.5, 3, 0.6); cluster('drum', x - 4.8, z + 6, 3, 0.7);
  }
  /** Garage in vendita, accanto all'officina: così il vicinato è già rumoroso. */
  function casa(x: number, z: number): void {
    sweep(x - 4.6, z - 8, x + 4.6, z + 11); c.home = { x, z, door: box(x, z + 0.3, 3, 0.15, 0, 2.9), gear: [box(x - 2.75, z + 4.4, 0.16, 0.2, 0, -1), box(x + 2.75, z + 4.4, 0.16, 0.2, 0, -1), box(x + 2.76, z + 2.3, 0.22, 1.3, 0, -1), box(x - 2.72, z + 6.6, 0.26, 0.95, 0, -1)] };
    // letto, comodino e contanti in fondo; ponte, banco e scaffale compaiono quando si comprano
    c.statics.push(box(x, z + 8.25, 2.6, 0.45, 0, 0.7), ...c.home.gear);
    c.statics.push(box(x - 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x + 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x, z + 8.8, 3.22, 0.12, 0, 3.4), c.home.door);
  }
  /** Un palazzo solo sopra officina e garage. I muri tra un'apertura e l'altra sono pieni: dentro si entra solo dalla strada. */
  function palazzo(): void {
    const x = c.garage.x - 6, z = c.garage.z, h = 12; c.palace = { x, z }; if (c.look === 1) c.bites.push({ x, y: 13, z: z + 0.5, rx: 5, ry: 4.6, rz: 7 }, { x: x + 23.5, y: 13.5, z, rx: 3.4, ry: 2.6, rz: 5 });
    for (const [a, b] of [[0, 2.98], [9.02, 19.48], [25.52, 28.5]] as const) c.statics.push(box(x + (a + b) / 2, z + 4.5, (b - a) / 2, 4.5, 0, h));
    // quello che il quartiere aveva lasciato lì finisce nel cortile dietro
    const inside = (o: { x: number; z: number }) => o.x > x - 0.6 && o.x < x + 29.1 && o.z > z - 0.2 && o.z < z + 9.8; for (const o of [...c.props, ...c.wrecks, ...c.barriers]) if (inside(o)) o.z = z + 11 + (o.x % 1);
    c.heaps = c.heaps.filter((q) => q.x + q.rx < x - 1 || q.x - q.rx > x + 29.5 || q.z - q.rz > z + 10 || q.z + q.rz < z - 9);
  }
  /** Area di servizio: gabbiotto con lo sportello di Ines, pensilina, pompe e insegna alta. La pianta è la stessa ovunque, l'aspetto lo dà `render/station.ts`. */
  function servizio(): void {
    const x = c.wash.x - 36, z = c.wash.z - 5.5, s = (a: number, b: number, hl: number, hw: number, h: number) => c.statics.push(box(x + a, z + b, hl, hw, 0, h)); c.station = { x, z };
    s(21.3, 8.95, 5, 1.7, 3.2); for (const a of COLUMNS) c.statics.push(round(x + a, z + 1.5, 0.3, 5.5)); s(17, 1.5, 0.4, 0.28, 2); s(24.4, 1.5, 0.85, 0.4, 0.75); s(26.6, 1.5, 0.4, 0.28, 2);
    for (const a of [8, 10.8]) c.statics.push(round(x + a, z + 1.2, 0.18, 10)); s(8.5, -0.3, 2.5, 0.15, 0.7); s(41.4, -0.3, 1.6, 0.15, 0.7);
    if (!c.plan) for (const a of STALLS) s(a, 30, 1.35, 0.6, 2.4); if (c.look === 2) { s(14.2, 9.6, 2.1, 0.45, 5.5); s(42.9, 4.1, 1.7, 0.6, 1.1); }
    if (c.look === 3) { s(20.5, 12.2, 3.05, 1.22, 5.2); for (const a of [13.6, 9.9]) c.statics.push(round(x + a, z + 10.4, 1.78, 5)); }
  }
  /** Strada libera attorno a un punto, lontano da ingressi, varchi e sportelli: qui si può posare roba nuova. */
  function open(x: number, z: number, m: number): boolean {
    const off = (p: { x: number; z: number }, d: number) => Math.hypot(p.x - x, p.z - z) > d, bank = { x: 3 * PITCH_X + WALL + 34, z: PITCH_Z + WALL };
    return [...c.wrecks, ...c.barriers].every((o) => off(o, m + 2.2)) && [c.garage, c.home, c.wash].every((p) => off({ x: p.x, z: p.z - 3 }, m + 10)) && off(bank, m + 17) && off(c.exit, m + 14) && (!c.entry || off(c.entry, m + 14)) && off(c.start, m + 14);
  }
  /** Quasi niente è rimasto in piedi. I cumuli nuovi restano sul marciapiede, la carreggiata è quella di prima. */
  function crolli(): void {
    const q = rng(seed * 131 + 17), k = (a: number, b: number) => a + q() * (b - a);
    for (const f of c.faces) {
      if (f.plain || f.bays < 3 || q() < 0.08) continue; const nx = Math.sin(f.dir), nz = Math.cos(f.dir), b = c.buildings.find((o) => { const x = f.x + Math.cos(f.dir) * 1.5 - nx * 0.5, z = f.z - Math.sin(f.dir) * 1.5 - nz * 0.5; return Math.abs(x - o.x) < o.hx && Math.abs(z - o.z) < o.hz; }); if (!b) continue; b.ruined = true;
      const n = Math.max(1, Math.round(f.bays / 3.2)), h = f.floors * FLOOR; for (let i = 0; i < n; i++) {
        const l = ((i + k(0.2, 0.8)) / n) * f.bays * 3, x = f.x + Math.cos(f.dir) * l, z = f.z - Math.sin(f.dir) * l, w = k(3.6, 6.6), high = k(1.2, 2.3), side = Math.abs(nx) > 0.5, r = k(2.4, 4.6); c.bites.push({ x, z, y: h * k(0.8, 1.05), rx: side ? 7 : w, rz: side ? w : 7, ry: k(0.45, 0.95) * h });
        if (q() < 0.7 && open(x + nx * 2, z + nz * 2, 2) && !c.heaps.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(o.rx, o.rz) + r + 2.5)) c.heaps.push({ x: x + nx * 0.4, z: z + nz * 0.4, rx: side ? 2.9 : r, rz: side ? r : 2.9, h: high, seed: Math.floor(q() * 1000) });
      }
    }
  }
  /** Gli stessi crolli su una pianta vera, dove le facciate guardano in ogni direzione. */
  function rovine(p: Plan): void {
    const q = rng(seed * 131 + 17), k = (a: number, b: number) => a + q() * (b - a), busy = [...Object.values(p.sites), ...p.stops, p.exit, p.boss, p.heap, [c.start.x, c.start.z]];
    for (const f of c.faces) {
      if (f.plain || f.bays < 3 || q() < 0.08) continue; const nx = Math.sin(f.dir), nz = Math.cos(f.dir), b = c.buildings.find((o) => { const [l, t] = toLocal(box(o.x, o.z, o.hx, o.hz, o.yaw), f.x + Math.cos(f.dir) * 1.5 - nx * 0.5, f.z - Math.sin(f.dir) * 1.5 - nz * 0.5); return Math.abs(l) < o.hx && Math.abs(t) < o.hz; }); if (!b) continue; b.ruined = true;
      const n = Math.max(1, Math.round(f.bays / 3.2)), h = f.floors * FLOOR; for (let i = 0; i < n; i++) {
        const l = ((i + k(0.2, 0.8)) / n) * f.bays * 3, x = f.x + Math.cos(f.dir) * l, z = f.z - Math.sin(f.dir) * l, w = k(3.8, 6.2), high = k(1.2, 2.3), e = k(2.2, 2.9); c.bites.push({ x, z, y: h * k(0.8, 1.05), rx: w, rz: w, ry: k(0.45, 0.95) * h });
        if (q() < 0.7 && !busy.some(([a, d]) => Math.hypot(a! - x, d! - z) < 13) && [...c.wrecks, ...c.barriers].every((o) => Math.hypot(o.x - x, o.z - z) > 4.5) && !c.heaps.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(o.rx, o.rz) + e + 2.5)) c.heaps.push({ x: x + nx * 0.4, z: z + nz * 0.4, rx: e, rz: e, h: high, seed: Math.floor(q() * 1000) });
      }
    }
  }
  /** Transenne attorno a una buca: occupano mezza strada, mai tutta, e mai due nella stessa via. */
  function cantieri(): void {
    const q = rng(seed * 53 + 5); for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) { if (q() < 0.55) continue; for (let t = 0; t < 12; t++) { const x = i * PITCH_X + 17 + q() * 28, z = j * PITCH_Z + (q() < 0.5 ? -3.5 : 3.5); if (!open(x, z, 4.5)) continue; c.works.push({ x, z, yaw: 0 }); c.statics.push(box(x, z, 2.7, 1.3, 0, 1.1)); break; } }
  }
  /** Gli stessi cantieri su una pianta vera: seguono la strada, lontani da incroci, ingressi e cassette. */
  function lavori(p: Plan): void {
    const q = rng(seed * 53 + 5), busy = [...Object.values(p.sites), p.exit, p.entry, p.boss, p.heap], done = new Set<string>();
    for (const o of along(p, 19, 17)) {
      if (done.has(o.street.name) || q() < 0.35) continue; const s = q() < 0.5 ? -3.5 : 3.5, x = o.x + Math.sin(o.yaw) * s, z = o.z + Math.cos(o.yaw) * s;
      if (busy.some(([a, e]) => Math.hypot(a - x, e - z) < 21) || p.stops.some(([a, e]) => Math.hypot(a - x, e - z) < 9) || [...c.wrecks, ...c.barriers].some((k) => Math.hypot(k.x - x, k.z - z) < 7) || c.heaps.some((k) => Math.hypot(k.x - x, k.z - z) < 6)) continue;
      done.add(o.street.name); c.works.push({ x, z, yaw: o.yaw }); c.statics.push(box(x, z, 2.7, 1.3, o.yaw, 1.1));
    }
  }
  /** Capannoni di mattoni, e container lungo i muri: stanno sul marciapiede, mai davanti a un ingresso o a una cassetta. */
  /** Niente macerie né sporcizia: restano le carcasse nei cortili e poche auto in strada. Steccati e pali ingombrano davvero. */
  function giardini(p: Plan): void {
    const q = rng(seed * 59 + 13), at = (o: Spot, l: number, t: number) => [o.x + Math.cos(o.yaw) * l + Math.sin(o.yaw) * t, o.z - Math.sin(o.yaw) * l + Math.cos(o.yaw) * t] as const, off = (x: number, z: number) => c.roads!(x, z)?.d ?? 99, busy = [...Object.values(p.sites), p.exit, p.entry, p.boss, p.heap];
    for (const b of c.buildings) b.ruined = false; c.bites = []; c.heaps = []; c.barriers = []; let kept = 0; c.wrecks = c.wrecks.filter((o) => c.hulks.includes(o) || kept++ % 3 === 0); c.props = c.props.filter((o) => o.kind === 'box' || o.kind === 'can');
    const free = (b: Body, m: number, far = 13) => !busy.some(([a, e]) => Math.hypot(a - b.x, e - b.z) < far) && !p.stops.some(([a, e]) => Math.hypot(a - b.x, e - b.z) < 7) && !c.lamps.some((l) => contact(b, round(l.x, l.z, m))) && !c.props.some((l) => contact(b, round(l.x, l.z, 0.5))) && ![...c.wrecks, ...c.statics].some((k) => contact(b, k));
    // il sole va appeso dove la via è lunga abbastanza da vederlo arrivare
    for (const o of along(p, 31, 16)) { if (c.suns.length > 2 || c.suns.some((k) => Math.hypot(k.x - o.x, k.z - o.z) < 90)) continue; const legs = [-1, 1].map((s) => { const [x, z] = at(o, 0, s * 7.2); return box(x, z, 0.5, 0.2, o.yaw, 19); }); if (legs.some((l) => off(l.x, l.z) < ROAD + 1 || !free(l, 1.2, 20))) continue; c.suns.push({ x: o.x, z: o.z, yaw: o.yaw }); c.statics.push(...legs); }
    along(p, 47, 14).forEach((o, k) => { const s = k % 2 ? 1 : -1, [x, z] = at(o, 0, s * 9.4), b = box(x, z, 3.1, 0.25, o.yaw, 6); if (off(x, z) < ROAD + 3 || !free(b, 1, 17)) return; c.boards.push({ x, z, yaw: o.yaw + (s > 0 ? Math.PI : 0) }); for (const e of [-2.3, 2.3]) { const [a, d] = at(o, e, s * 9.4); c.statics.push(round(a, d, 0.12, 6)); } });
    for (const o of along(p, 10.5, 11)) for (const s of [-1, 1]) { const hl = 2.4 + q() * 0.5, [x, z] = at(o, 0, s * (ROAD + 1.95)), b = box(x, z, hl, 0.9, o.yaw, 0.6); if ([-hl, 0, hl].some((l) => { const [a, d] = at(o, l, s * (ROAD + 1.95)); return off(a, d) < ROAD + 1.5; }) || !free(b, 0.5)) continue; c.beds.push({ x, z, yaw: o.yaw + (s > 0 ? Math.PI : 0), hl }); c.statics.push(b, round(x, z, 0.3, 4)); }
  }
  /** Colonnati, cipressi e urne: tutto ciò che si vede ingombra davvero, e sta sempre fuori dalla carreggiata. */
  function lutto(p: Plan): void {
    const q = rng(seed * 53 + 11), busy = [...Object.values(p.sites), p.exit, p.entry, p.boss, p.heap];
    const free = (b: Body, m: number) => !busy.some(([a, e]) => Math.hypot(a - b.x, e - b.z) < 13) && !p.stops.some(([a, e]) => Math.hypot(a - b.x, e - b.z) < 6) && !c.lamps.some((l) => Math.hypot(l.x - b.x, l.z - b.z) < m) && !c.props.some((l) => Math.hypot(l.x - b.x, l.z - b.z) < m) && !c.heaps.some((h) => Math.hypot(h.x - b.x, h.z - b.z) < Math.max(h.rx, h.rz) + m) && ![...c.wrecks, ...c.barriers, ...c.statics].some((k) => contact(b, k));
    const near = (x: number, z: number) => Object.values(p.sites).some(([a, e]) => Math.hypot(a - x, e - z) < 21);
    let n = 0; c.faces.forEach((f, i) => { if (f.plain || f.bays < 3 || f.floors < 2 || f.garage >= 0) return; const l = f.bays * 1.5, at = (t: number) => [f.x + Math.cos(f.dir) * l + Math.sin(f.dir) * t, f.z - Math.sin(f.dir) * l + Math.cos(f.dir) * t] as const, [x, z] = at(0.82), [u, v] = at(1.6), b = box(x, z, Math.min(9, f.bays * 3 - 1) / 2 + 0.3, 0.7, f.dir, 7); if (near(x, z) || n++ % 2 || roads0(u, v) < ROAD + 1 || c.bites.some((t) => Math.hypot(t.x - x, t.z - z) < 7) || !free(b, 5)) return; c.porches.push(i); c.statics.push(b); });
    const tree = (x: number, z: number) => { if (roads0(x, z) < ROAD + 1.4 || !free(round(x, z, 1), 1.7)) return; c.trees.push({ x, z, s: 0.75 + q() * 0.3 }); c.statics.push(round(x, z, 0.3, 9)); };
    along(p, 9, 9).forEach((o, k) => { const avenue = o.street.name.startsWith('Viale'); for (const s of [-1, 1]) { const x = o.x + Math.sin(o.yaw) * s * (ROAD + 1.95), z = o.z + Math.cos(o.yaw) * s * (ROAD + 1.95); if (k % 3 !== 2) { if (avenue || k % 3 === 0) tree(x, z); } else if (roads0(x, z) > ROAD + 1.4 && free(round(x, z, 0.8), 1.4)) { c.urns.push({ x, z, yaw: o.yaw }); c.statics.push(box(x, z, 0.36, 0.36, o.yaw, 1.7)); } } });
    for (const [x, z, a, l] of p.graves) for (const s of [-1, 1]) tree(x + Math.cos(a) * s * (l + 1.6), z - Math.sin(a) * s * (l + 1.6));
    function roads0(x: number, z: number): number { return c.roads!(x, z)?.d ?? 99; }
  }
  function industria(p: Plan): void {
    for (const o of [...c.buildings, ...c.faces]) o.kit = 'fac';
    const q = rng(seed * 71 + 9), busy = [...Object.values(p.sites), p.exit, p.entry, p.boss, p.heap]; for (const o of along(p, 23)) for (const s of [-1, 1]) {
      if (q() < 0.35) continue; const d = s * (ROAD + 1.45), x = o.x + Math.sin(o.yaw) * d, z = o.z + Math.cos(o.yaw) * d, b = box(x, z, 3.03, 1.22, o.yaw, 5);
      if (busy.some(([a, e]) => Math.hypot(a - x, e - z) < 17) || p.stops.some(([a, e]) => Math.hypot(a - x, e - z) < 7) || c.lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 3.9) || c.props.some((k) => Math.hypot(k.x - x, k.z - z) < 3.6) || [...c.wrecks, ...c.barriers, ...c.statics, ...c.stacks.map((k) => box(k.x, k.z, 4, 2, k.yaw))].some((k) => contact(b, k))) continue;
      c.stacks.push({ x, z, yaw: o.yaw, high: q() < 0.6 }); c.statics.push(b);
    }
    for (const o of along(p, 58, 18)) { const legs = [-1, 1].map((s) => ({ x: o.x + Math.sin(o.yaw) * s * 6.7, z: o.z + Math.cos(o.yaw) * s * 6.7 })); if (busy.some(([a, e]) => Math.hypot(a - o.x, e - o.z) < 20) || legs.some((l) => c.statics.some((k) => contact(box(l.x, l.z, 1.6, 0.3, o.yaw), k)) || c.lamps.some((k) => Math.hypot(k.x - l.x, k.z - l.z) < 2))) continue; c.pipes.push({ x: o.x, z: o.z, yaw: o.yaw }); for (const l of legs) for (const e of [-1.4, 1.4]) c.statics.push(round(l.x + Math.cos(o.yaw) * e, l.z - Math.sin(o.yaw) * e, 0.16, 6)); }
  }
  /** Autolavaggio in piazza: si entra dalla strada e si esce dall'altra parte, più puliti o più luminosi. */
  function lavaggio(x: number, z: number): void {
    sweep(x - 5, z - 14, x + 5, z + 12); c.wash = { x, z };
    // muretti, pilastri, listino e il resto: gli stessi ingombri di `render/washView.ts` e `render/tradeView.ts`
    const p = placeOf(seed); if (!p) return; if (p === 'presto') { c.statics.push(box(x, z + 1.5, 1.7, 0.1, 0, 2.6)); return; }
    for (const s of [-1, 1]) c.statics.push(box(x + s * 2.62, z + 0.7, 0.16, 4.3, 0, 3.2), box(x + s * 2.74, z - 3.72, 0.21, 0.21, 0, 4.4));
    c.statics.push(box(x - 3.75, z - 3.57, 0.66, 0.08, 0, 2.2));
    if (p === 'lavaggio') c.statics.push(box(x + 3.87, z + 0.85, 0.66, 0.68, 0, 1), box(x + 3.35, z - 3.7, 0.21, 0.18, 0, 1.1));
    // il chiosco o lo scaffale di fianco, e quello che è parcheggiato dall'altra parte
    else c.statics.push(box(x + 3.8, z + 0.9, 1.1, 3.3, 0, 3.2), ...(p === 'pizzo' ? [box(x - 3.8, z + 0.6, 0.32, 0.95, 0, 1.2)] : [box(x - 3.85, z - 1.2, 0.5, 0.5, 0, 2.6), box(x - 3.85, z + 1.7, 0.6, 0.6, 0, 1)]));
  }
  /** Un quartiere con la pianta di una città vera. Le strade e i palazzi sono quelli, il disordine ce lo mettiamo noi. */
  function fromPlan(p: Plan): City {
    const roads = createRoads(p), [ex, ez] = p.exit, [ix, iz] = p.entry; c.plan = p; c.roads = roads; c.lots = []; c.size = { x: p.size[0], z: p.size[1] };
    c.streets = { ns: [], ew: [...new Set(p.streets.map((s) => s.name).filter(Boolean))] }; c.exit = { x: ex, z: ez, gate: box(ex, ez, 0.2, ROAD + 0.1, 0, 2.3) }; c.entry = p.closed ? null : { x: ix, z: iz }; c.start = { x: ix + (p.closed ? 22 : 14), z: iz + 2.6, yaw: 0 }; c.canals = p.blocks.filter((b) => b.kind === 'canale').map((b) => b.edge);
    for (const [x, z, yaw, w, d, floors, kit, sides] of p.houses) {
      const hx = w * 1.5, hz = d * 1.5, cs = Math.cos(yaw), sn = Math.sin(yaw), b: Building = { x, z, yaw, hx, hz, floors, kit: kit as Kit, ruined: false }, s = Math.floor(r() * 1e6); c.buildings.push(b); c.statics.push(box(x, z, hx, hz, yaw, floors * FLOOR));
      [[-hx, hz, 0, w], [hx, -hz, Math.PI, w], [hx, hz, Math.PI / 2, d], [-hx, -hz, -Math.PI / 2, d]].forEach(([l, t, dir, bays], i) => { const plain = !((sides >> i) & 1); c.faces.push({ x: x + cs * l! + sn * t!, z: z - sn * l! + cs * t!, dir: yaw + dir!, bays: bays!, floors, kit: kit as Kit, seed: s + i, garage: !plain && kit === 'fac' && bays! > 3 ? 1 + Math.floor(r() * (bays! - 2)) : -1, plain }); });
      // crolla solo chi ha la profondità di un palazzo, e solo sul lato della strada
      if (d === 3 && w > 3 && sides & 3 && r() < 0.42) { const k = sides & 1 ? 1 : -1, l = rnd(-hx * 0.4, hx * 0.4), w0 = rnd(3.2, 4.8), h = floors * FLOOR; b.ruined = true; c.bites.push({ x: x + cs * l + sn * hz * k, z: z - sn * l + cs * hz * k, y: rnd(h * 0.6, h), rx: w0, rz: w0, ry: rnd(3.5, 6) }); if (r() < 0.5) heap(x + cs * l + sn * (hz + 0.6) * k, z - sn * l + cs * (hz + 0.6) * k, 2.6, 2.6, rnd(1, 1.7)); }
    }
    for (const [x, z, yaw, hl] of p.walls) { const b = box(x, z, hl, 0.2, yaw, 3.6); c.walls.push(b); c.statics.push(b); }
    for (const [x, z, radius] of p.tanks) c.statics.push(round(x, z, radius, 16)); c.statics.push(round(...p.hub, 4.2, 0.9)); for (const [x, z, yaw, hl] of p.graves) c.statics.push(box(x, z, hl, 0.95, yaw, 1.1)); for (const l of p.lakes) l.forEach(([x, z], i) => { const [a, b] = l[(i + 1) % l.length]!, d = Math.hypot(a - x, b - z); c.statics.push(box((x + a) / 2, (z + b) / 2, d / 2 + 0.15, 0.28, Math.atan2(-(b - z), a - x), 0.62)); });
    // qualche vagone rimasto dov'era quando i treni hanno smesso di avere un orario
    p.rails.forEach((l, i) => { if (i % 2) return; const n = l.length, k = Math.max(1, Math.floor(n * (0.3 + 0.4 * r()))), [ax, az] = l[k - 1]!, [bx, bz] = l[Math.min(k, n - 1)]!, d = Math.hypot(bx - ax, bz - az); if (d < 1) return; const t = 0.35 + 0.3 * r(), b = box(ax + (bx - ax) * t, az + (bz - az) * t, 6.2, 1.4, Math.atan2(-(bz - az), bx - ax), 3.7); if (c.wagons.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 17) || (roads(b.x, b.z)?.d ?? 99) < 12) return; c.wagons.push(b); c.statics.push(b); });
    // strade: relitti, barriere, lampioni e roba da travolgere
    const spot = (o: { x: number; z: number; yaw: number }, l: number, t: number): [number, number] => [o.x + Math.cos(o.yaw) * l + Math.sin(o.yaw) * t, o.z - Math.sin(o.yaw) * l + Math.cos(o.yaw) * t], clean = (x: number, z: number, m = 0) => c.statics.every((b) => { const [l, t] = toLocal(b, x, z); return Math.hypot(Math.max(0, Math.abs(l) - b.hl), Math.max(0, Math.abs(t) - b.hw)) > m; });
    for (const o of along(p, 34)) {
      const side = r() < 0.5 ? 1 : -1; { const [a, b] = spot(o, rnd(-6, 6), side * 4.3); if (r() < 0.75) wreck(a, b, o.yaw + rnd(-0.25, 0.25) + (r() < 0.5 ? Math.PI : 0)); }
      if (r() < 0.2) { const [a, b] = spot(o, 12, -side * 3.6); if ((roads(a, b)?.d ?? 0) > 3) wreck(a, b, o.yaw + rnd(-0.9, 0.9)); }
      if (r() < 0.26) { const [a, b] = spot(o, -11, -side * 2.4); c.barriers.push(movable(box(a, b, 0.9, 0.32, o.yaw + Math.PI / 2 + rnd(-0.3, 0.3), 0.85), 700)); }
      if (r() < 0.55) { const [a, b] = spot(o, rnd(-10, 10), side * 7); cluster(r() < 0.6 ? 'trash' : 'can', a, b, 4, 0.9); }
      if (r() < 0.5) { const [a, b] = spot(o, rnd(-10, 10), -side * 6.9); cluster(r() < 0.5 ? 'box' : 'drum', a, b, 3, 0.7); }
    }
    let k = 0; for (const o of along(p, 21, 9)) { const s = k++ % 2 ? 1 : -1, [x, z] = spot(o, 0, s * (ROAD + 0.65)), lean = r() < 0.3 ? rnd(-0.25, 0.25) : rnd(-0.04, 0.04); if ((roads(x, z)?.d ?? 0) > ROAD + 0.4) c.lamps.push({ x, z, yaw: o.yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2), lean, lit: k % 2 === 0 && Math.abs(lean) < 0.05, fall: 0, spin: 0, dir: 0 }); }
    // cortili: si riempiono i vuoti, lasciando sempre da passare
    const inside = (e: [number, number][], x: number, z: number) => { let s = false; for (let i = 0, j = e.length - 1; i < e.length; j = i++) { const [xi, zi] = e[i]!, [xj, zj] = e[j]!; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) s = !s; } return s; }, busy: [number, number][] = [p.boss, p.heap, ...Object.values(p.sites)];
    for (const b of p.blocks) { if (b.kind === 'isola') continue; const xs = b.edge.map((q) => q[0]), zs = b.edge.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = Math.round(((x1 - x0) * (z1 - z0)) / 420);
      for (let q = 0; q < n; q++) { const x = rnd(x0, x1), z = rnd(z0, z1), t = b.kind === 'canale' ? 0.3 + 0.7 * r() : r(), room = t < 0.3 ? 6.5 : 4.4; if (!inside(b.edge, x, z) || p.lakes.some((l) => inside(l, x, z)) || roads(x, z, room + ROAD + 1) || !clean(x, z, room) || busy.some(([a, d]) => Math.hypot(a - x, d - z) < 13)) continue; busy.push([x, z]);
        if (t < 0.3) heap(x, z, rnd(3, 5), rnd(3, 5), rnd(1.4, 2.6)); else if (t < 0.55) { const h = movable(box(x, z, 2, 0.84, rnd(0, 6), 1.25), 1050); c.wrecks.push(h); c.hulks.push(h); } else cluster(t < 0.75 ? 'drum' : t < 0.88 ? 'tyre' : 'crate', x, z, 5, 1.4); } }
    officina(...p.sites.officina); casa(...p.sites.garage); lavaggio(p.sites.attivita[0], p.sites.attivita[1] + 5.5);
    sweep(p.sites.ines[0] - 7, p.sites.ines[1] - 9, p.sites.ines[0] + 7, p.sites.ines[1] + 6); sweep(p.sites.banca[0] - 9, p.sites.banca[1] - 8, p.sites.banca[0] + 9, p.sites.banca[1] + 5); sweep(ix - 60, iz - 9, ix + 24, iz + 9); sweep(ex - 9.6, ez - 9, ex + 60, ez + 9);
    // cortili troppo stretti per il caso: tre carcasse da smontare ci devono essere ovunque
    { const q = rng(seed * 17 + 3), solid = (b: Body) => [...c.statics, ...c.wrecks, ...c.barriers].some((o) => contact(b, o)); for (let t = 0; t < 4000 && c.hulks.filter((h) => c.wrecks.includes(h)).length < 3; t++) { const x = q() * p.size[0], z = q() * p.size[1], yaw = q() * 6; if (!p.blocks.some((b) => b.kind !== 'isola' && inside(b.edge, x, z)) || p.lakes.some((l) => inside(l, x, z)) || roads(x, z, ROAD + 3.6) || solid(box(x, z, 4.6, 3.4, yaw)) || c.heaps.some((h) => Math.hypot(h.x - x, h.z - z) < Math.max(h.rx, h.rz) + 2.5) || c.hulks.some((h) => Math.hypot(h.x - x, h.z - z) < 45) || busy.some(([a, e]) => Math.hypot(a - x, e - z) < 13)) continue; const h = movable(box(x, z, 2, 0.84, yaw, 1.25), 1050); c.wrecks.push(h); c.hulks.push(h); } }
    c.lamps = c.lamps.filter((l) => !Object.values(p.sites).some(([x, z]) => Math.abs(l.x - x) < 4.5 && l.z < z && l.z > z - 6)); c.hulks = c.hulks.filter((h) => c.wrecks.includes(h));
    c.fountain = { x: p.hub[0], z: p.hub[1] }; if (Math.abs(p.sites.attivita[0] - p.sites.ines[0] - 11.5) < 0.1) { const { x, z } = c.wash; sweep(x - 32, z - 9, x + 7, z + 9); servizio(); } { const [x, z] = p.sites.officina; if (Math.abs(p.sites.garage[0] - x - 16.5) < 0.1 && !c.buildings.some((o) => contact(box(x + 8.25, z + 4.6, 14.2, 4.3), box(o.x, o.z, o.hx, o.hz, o.yaw)))) palazzo(); } if (c.look === 1) { rovine(p); /* un relitto a metà dentro una casa non si raggiunge e non si smonta */ c.wrecks = c.wrecks.filter((o) => !c.statics.some((b) => b.top > 5 && (contact(o, b)?.depth ?? 0) > 0.3)); c.hulks = c.hulks.filter((h) => c.wrecks.includes(h)); } if (c.look === 2) lavori(p); if (c.look === 3) industria(p); if (c.look === 4) lutto(p); if (c.look === 5) giardini(p);
    c.statics.push(c.exit.gate, box(ex - 2.2, ez - 7.1, 0.95, 0.95, 0, 2.7)); for (const [x, z, side] of [[ex, ez, 1], [ix, iz, -1]] as const) if (side > 0 || !p.closed) for (const s of [-1, 1]) c.statics.push(box(x, z + s * 7.35, 0.5, 1.65, 0, 4.2), box(x + side * 27, z + s * 8.4, 26, 0.3, 0, 3.6));
    return c;
  }
  /** Una strada che esce: si apre il bordo di palazzi. A est la chiude un cancello, a ovest si passa. */
  function varco(side: 1 | -1): void {
    const { x, z } = side > 0 ? c.exit : c.entry!, a = z - 9, b = z + 9, rimX = side > 0 ? SIZE_X + WALL : -WALL - DEPTH, [s0, n0] = side > 0 ? ['WS', 'WN'] : ['ES', 'EN'];
    for (const o of c.buildings.filter((q) => (side > 0 ? q.x > rimX : q.x < -WALL) && q.z + q.hz > a + 0.1 && q.z - q.hz < b - 0.1)) {
      const inside = (q: { x: number; z: number }) => Math.abs(q.x - o.x) < o.hx + 1.5 && Math.abs(q.z - o.z) < o.hz + 0.5;
      c.buildings.splice(c.buildings.indexOf(o), 1); c.faces = c.faces.filter((f) => !inside({ x: f.x + Math.cos(f.dir) * 1.5, z: f.z - Math.sin(f.dir) * 1.5 })); c.statics = c.statics.filter((s) => s.x !== o.x || s.z !== o.z || s.hl !== o.hx); c.bites = c.bites.filter((q) => !inside(q)); c.heaps = c.heaps.filter((q) => !inside(q));
      if (o.z - o.hz < a - 1) building(rimX, o.z - o.hz, rimX + DEPTH, a, s0!, o.floors, o.kit); if (o.z + o.hz > b + 1) building(rimX, b, rimX + DEPTH, o.z + o.hz, n0!, o.floors, o.kit);
    }
    if (side > 0) sweep(SIZE_X - 7, z - 9, SIZE_X + 60, z + 9); else sweep(-60, z - 9, 14, z + 9);
    if (side > 0) c.statics.push(c.exit.gate); for (const s of [-1, 1]) c.statics.push(box(x, z + s * 7.35, 0.5, 1.65, 0, 4.2), box(x + side * 27, z + s * 8.4, 26, 0.3, 0, 3.6));
    if (side > 0) c.statics.push(box(x - 2.2, z - 7.1, 0.95, 0.95, 0, 2.7));
  }
}

const smooth = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** Quota del suolo per le ruote: strada, marciapiedi e cumuli. */
/** Canale asciutto: banchina piana, sponda che un'auto risale, profondità. In metri. */
export const QUAY = 1.4, BANK = 3.8, CANAL = 1.35;
/** Quanto si è dentro un canale, che è sempre convesso: metri dal bordo più vicino, o -1 fuori. */
export function inset(l: [number, number][], x: number, z: number): number {
  let e = Infinity, turn = 0;
  for (let i = 0; i < l.length; i++) { const [ax, az] = l[i]!, [bx, bz] = l[(i + 1) % l.length]!, d = Math.hypot(bx - ax, bz - az); if (d < 0.01) continue; const s = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / d; turn ||= Math.sign(s); if (s * turn <= 0) return -1; e = Math.min(e, s * turn); }
  return e;
}
export function createGround(c: City): (x: number, z: number) => number {
  const cell = 8, grid = new Map<number, Heap[]>(), key = (i: number, j: number) => i * 4096 + j;
  for (const o of c.heaps) {
    const e = Math.max(o.rx, o.rz);
    for (let i = Math.floor((o.x - e) / cell); i <= Math.floor((o.x + e) / cell); i++) for (let j = Math.floor((o.z - e) / cell); j <= Math.floor((o.z + e) / cell); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(o); }
  }
  return (x, z) => {
    // distanza dall'asse stradale più vicino, per ciascuna direzione
    const d0 = c.roads ? (c.roads(x, z)?.d ?? 99) : Math.min(Math.abs(x - PITCH_X * Math.round(x / PITCH_X)), Math.abs(z - PITCH_Z * Math.round(z / PITCH_Z)));
    let h = CURB * smooth((d0 - ROAD) / 0.3);
    const near = grid.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    for (const l of c.canals) { const e = inset(l, x, z); if (e > QUAY) h -= CANAL * smooth((e - QUAY) / BANK); }
    if (near) for (const o of near) { const d = ((x - o.x) / o.rx) ** 2 + ((z - o.z) / o.rz) ** 2; if (d < 1) h = Math.max(h, (1 - d) ** 1.3 * o.h); }
    return h;
  };
}
