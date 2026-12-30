import { box, movable, round, toLocal, type Body } from './body';
import { clamp, rng, type Rng } from './math';

/** Misure in metri. I moduli delle facciate sono larghi e alti 3. */
export const ROAD = 5.6, WALK = 2.6, WALL = ROAD + WALK + 0.2, CURB = 0.15, FLOOR = 3, DEPTH = 9;
export const BLOCK_X = 45, BLOCK_Z = 33, NX = 4, NZ = 4;
export const PITCH_X = BLOCK_X + 2 * WALL, PITCH_Z = BLOCK_Z + 2 * WALL;
export const SIZE_X = NX * PITCH_X, SIZE_Z = NZ * PITCH_Z;

export type Kit = 'apt' | 'fac';
/** Fila di facciate: parte da (x, z) e prosegue verso `dir`; la strada è a destra di chi la percorre. */
export interface Face { x: number; z: number; dir: number; bays: number; floors: number; kit: Kit; seed: number; garage: number; plain: boolean }
export interface Building { x: number; z: number; hx: number; hz: number; floors: number; kit: Kit; ruined: boolean }
export interface Heap { x: number; z: number; rx: number; rz: number; h: number; seed: number }
export interface Ramp { x: number; z: number; yaw: number; hl: number; hw: number; h: number }
export interface Bite { x: number; y: number; z: number; rx: number; ry: number; rz: number }
export type PropKind = 'drum' | 'trash' | 'tyre' | 'box' | 'crate' | 'chair' | 'can' | 'cone';
export interface PropSpot { kind: PropKind; x: number; y: number; z: number; yaw: number; lying: boolean }
export interface Lot { kind: 'palazzi' | 'piazza' | 'macerie' | 'deposito'; x0: number; z0: number; x1: number; z1: number }

/** Lampione: `fall` è l'inclinazione presa dopo un urto, verso `dir`. */
export interface Lamp { x: number; z: number; yaw: number; lean: number; lit: boolean; fall: number; spin: number; dir: number }

export interface City {
  lots: Lot[]; buildings: Building[]; faces: Face[]; heaps: Heap[]; ramps: Ramp[]; bites: Bite[];
  props: PropSpot[]; wrecks: Body[]; barriers: Body[]; lamps: Lamp[];
  statics: Body[]; start: { x: number; z: number; yaw: number };
  /** Officina in cui si entra con l'auto, aperta verso la strada a nord: centro della facciata e filo del marciapiede. */
  garage: { x: number; z: number };
  /** Garage in vendita, con la saracinesca che si apre a chi lo compra, e autolavaggio che si attraversa. */ home: { x: number; z: number; door: Body; /** Ingombri del ponte: sotto terra finché non lo si compra. */ gear: Body[] }; wash: { x: number; z: number };
  /** Varco sul lato est: asse della strada e piano del cancello. */
  exit: { x: number; z: number; gate: Body };
  /** Da dove si arriva dal quartiere precedente. Il primo non ce l'ha: lì ci si è finiti. */
  entry: { x: number; z: number } | null;
  name: string; /** Vie da ovest a est e da nord a sud. */ streets: { ns: string[]; ew: string[] };
}

/** Il primo quartiere è fatto a mano e uguale per tutti; gli altri nascono dal seme. Questi sono provati uno per uno con `tools/prova-partita.ts`. */
export const CITIES = [7, 11, 23, 42, 58] as const;
export const seedOf = (n: number): number => (n === 0 ? CITIES[0] : CITIES[1 + ((n - 1) % (CITIES.length - 1))]!);
/** Un'attività per quartiere, sempre in piazza. `presto` è un cartello: si comprerà quando il quarto quartiere avrà i suoi lavori. */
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
  const c: City = { lots: [], buildings: [], faces: [], heaps: [], ramps: [], bites: [], props: [], wrecks: [], barriers: [], lamps: [], statics: [], start: { x: 12, z: 2.6, yaw: 0 }, garage: { x: 0, z: 0 }, home: { x: 0, z: 0, door: box(0, 0, 3, 0.15, 0, 2.9), gear: [] }, wash: { x: 0, z: 0 }, exit: { x: SIZE_X + WALL + 2.6, z: 2 * PITCH_Z, gate: box(SIZE_X + WALL + 2.6, 2 * PITCH_Z, 0.2, ROAD + 0.1, 0, 2.3) }, entry: hand ? null : { x: -WALL - 2.6, z: 2 * PITCH_Z }, name: TOWNS[seed] ?? 'Periferia', streets: { ns: NS.slice(turn, turn + NX + 1), ew: EW.slice(turn, turn + NZ + 1) } };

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
  const ramp = (x: number, z: number, yaw: number, hl = 4.4, hw = 2.3, h = 1.5) => { c.ramps.push({ x, z, yaw, hl, hw, h }); c.statics.push({ ...box(x, z, hl, hw, yaw, h), ramp: true }); };
  const wreck = (x: number, z: number, yaw: number) => { c.wrecks.push(movable(box(x, z, 2, 0.84, yaw, 1.25), 1050)); };
  const prop = (kind: PropKind, x: number, z: number, lying = false, y = 0) => { c.props.push({ kind, x, y, z, yaw: rnd(0, 6.28), lying }); };
  const cluster = (kind: PropKind, x: number, z: number, n: number, spread = 1.1) => { for (let i = 0; i < n; i++) prop(kind, x + rnd(-spread, spread), z + rnd(-spread, spread), kind === 'tyre' || r() < 0.3); };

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
      cluster('drum', cx + rnd(-8, 8), cz + rnd(-3, 3), 4, 1.3); cluster('tyre', cx + rnd(-8, 8), cz + rnd(-3, 3), 4); if (r() < 0.5) wreck(cx + rnd(-6, 6), cz + rnd(-4, 4), rnd(0, 6)); else ramp(cx, cz, r() < 0.5 ? 0 : Math.PI);
    } else if (kind === 'piazza') {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      c.statics.push(round(cx, cz, 4.2, 0.9));
      for (let k = 0; k < 10; k++) { const a = k * 0.628; prop('cone', cx + Math.cos(a) * 9, cz + Math.sin(a) * 9); }
      ramp(x0 + 6, cz, 0); ramp(x1 - 6, cz + 7, Math.PI); /* più in là: davanti c’è l’uscita dell’autolavaggio */ cluster('chair', cx - 9, z0 + 4, 6, 2.2); cluster('crate', cx + 10, z1 - 5, 6, 2); cluster('trash', x0 + 3, z1 - 3, 7, 1.6);
    } else if (kind === 'macerie') {
      const b = building(x0, z0, x0 + 12, z0 + DEPTH, 'NWse', 3); b.ruined = true; bite(b.x, z0, 0, -1, 3);
      const d = building(x1 - 15, z1 - DEPTH, x1, z1, 'SEnw', 2); d.ruined = true; bite(d.x, z1, 0, 1, 2);
      heap(x0 + 24, z0 + 7, 7, 5, 2.6); heap(x0 + 9, z1 - 8, 7, 6, 3); heap(x1 - 5, z0 + 12, 5, 6, 2.2);
      ramp(x0 + 22, z1 - 12, 0.35, 5, 2.6, 1.9); ramp(x1 - 14, z0 + 13, Math.PI + 0.3, 5, 2.6, 1.7); cluster('drum', x0 + 32, z0 + 5, 6, 2); wreck(x0 + 17, z0 + 15, 1.1);
    } else {
      // deposito dell'azienda: capannone in fondo e piazzale di fusti
      building(x0 + 9, z0, x1 - 9, z0 + DEPTH, 'Nsew', 3, 'fac');
      for (let k = 0; k < 18; k++) prop('drum', x0 + 12 + (k % 6) * 0.72, z1 - 12 + Math.floor(k / 6) * 0.72, false, 0); for (let k = 0; k < 8; k++) prop('drum', x0 + 12.4 + (k % 4) * 0.8, z1 - 11.6, false, 0.92);
      cluster('drum', x1 - 10, z1 - 9, 8, 2.4); cluster('crate', x1 - 16, z1 - 17, 6, 1.6); ramp(x1 - 22, z1 - 8, Math.PI, 5, 2.4, 1.6);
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
  officina(); casa(); lavaggio(); varco(1); if (hand) sweep(-6, -5, 8, 6, false); else varco(-1);
  return c;

  function sweep(x0: number, z0: number, x1: number, z1: number, heaps = true): void {
    const out = (o: { x: number; z: number }) => o.x < x0 || o.x > x1 || o.z < z0 || o.z > z1;
    c.wrecks = c.wrecks.filter(out); c.barriers = c.barriers.filter(out); c.props = c.props.filter(out); if (heaps) c.heaps = c.heaps.filter((h) => h.x + h.rx < x0 || h.x - h.rx > x1 || h.z + h.rz < z0 || h.z - h.rz > z1);
  }
  /** Capannone aperto sulla strada, nell'ultimo isolato di macerie. */
  function officina(): void {
    const l = c.lots.filter((q) => q.kind === 'macerie').at(-1)!, x = l.x0 + 20.5, z = l.z0; c.garage = { x, z };
    sweep(x - 5.5, z - 9, x + 5.5, z + 11);
    c.statics.push(box(x - 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x + 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x, z + 8.8, 3.22, 0.12, 0, 3.4));
    for (let k = 0; k < 7; k++) prop('tyre', x + 4.4 + (k % 2) * 0.75, z + 1.2 + Math.floor(k / 2) * 0.8, true, (k % 3) * 0.02); cluster('can', x - 4.6, z + 2.5, 3, 0.6); cluster('drum', x - 4.8, z + 6, 3, 0.7);
  }
  /** Garage in vendita, accanto all'officina: così il vicinato è già rumoroso. */
  function casa(): void {
    const x = c.garage.x + 16.5, z = c.garage.z; sweep(x - 4.6, z - 8, x + 4.6, z + 11); c.home = { x, z, door: box(x, z + 0.3, 3, 0.15, 0, 2.9), gear: [box(x - 2.75, z + 4.4, 0.16, 0.2, 0, -1), box(x + 2.75, z + 4.4, 0.16, 0.2, 0, -1), box(x + 2.76, z + 2.3, 0.22, 1.3, 0, -1), box(x - 2.72, z + 6.6, 0.26, 0.95, 0, -1)] };
    // letto, comodino e contanti in fondo; ponte, banco e scaffale compaiono quando si comprano
    c.statics.push(box(x, z + 8.25, 2.6, 0.45, 0, 0.7), ...c.home.gear);
    c.statics.push(box(x - 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x + 3.1, z + 4.5, 0.12, 4.3, 0, 3.4), box(x, z + 8.8, 3.22, 0.12, 0, 3.4), c.home.door);
  }
  /** Autolavaggio in piazza: si entra dalla strada e si esce dall'altra parte, più puliti o più luminosi. */
  function lavaggio(): void {
    const l = c.lots.find((q) => q.kind === 'piazza')!, x = l.x0 + 36, z = l.z0 + 5.5; sweep(x - 5, z - 14, x + 5, z + 12); c.wash = { x, z };
    // muretti, pilastri, listino e il resto: gli stessi ingombri di `render/washView.ts` e `render/tradeView.ts`
    const p = placeOf(seed); if (!p) return; if (p === 'presto') { c.statics.push(box(x, z + 1.5, 1.7, 0.1, 0, 2.6)); return; }
    for (const s of [-1, 1]) c.statics.push(box(x + s * 2.62, z + 0.7, 0.16, 4.3, 0, 3.2), box(x + s * 2.74, z - 3.72, 0.21, 0.21, 0, 4.4));
    c.statics.push(box(x - 3.75, z - 3.57, 0.66, 0.08, 0, 2.2));
    if (p === 'lavaggio') c.statics.push(box(x + 3.87, z + 0.85, 0.66, 0.68, 0, 1), box(x + 3.35, z - 3.7, 0.21, 0.18, 0, 1.1));
    // il chiosco o lo scaffale di fianco, e quello che è parcheggiato dall'altra parte
    else c.statics.push(box(x + 3.8, z + 0.9, 1.1, 3.3, 0, 3.2), ...(p === 'pizzo' ? [box(x - 3.8, z + 0.6, 0.32, 0.95, 0, 1.2)] : [box(x - 3.85, z - 1.2, 0.5, 0.5, 0, 2.6), box(x - 3.85, z + 1.7, 0.6, 0.6, 0, 1)]));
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

/** Quota del suolo per le ruote: strada, marciapiedi, cumuli e rampe. */
export function createGround(c: City): (x: number, z: number) => number {
  const cell = 8, grid = new Map<number, (Heap | Ramp)[]>(), key = (i: number, j: number) => i * 4096 + j;
  for (const o of [...c.heaps, ...c.ramps]) {
    const e = 'rx' in o ? Math.max(o.rx, o.rz) : Math.hypot(o.hl, o.hw);
    for (let i = Math.floor((o.x - e) / cell); i <= Math.floor((o.x + e) / cell); i++) for (let j = Math.floor((o.z - e) / cell); j <= Math.floor((o.z + e) / cell); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(o); }
  }
  return (x, z) => {
    // distanza dall'asse stradale più vicino, per ciascuna direzione
    const dx = Math.abs(x - PITCH_X * Math.round(x / PITCH_X)), dz = Math.abs(z - PITCH_Z * Math.round(z / PITCH_Z));
    let h = CURB * smooth((Math.min(dx, dz) - ROAD) / 0.3);
    const near = grid.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    if (near) for (const o of near) {
      if ('rx' in o) { const d = ((x - o.x) / o.rx) ** 2 + ((z - o.z) / o.rz) ** 2; if (d < 1) h = Math.max(h, (1 - d) ** 1.3 * o.h); }
      else { const [l, w] = toLocal(o as unknown as Body, x, z); if (Math.abs(l) < o.hl && Math.abs(w) < o.hw) h = Math.max(h, (CURB + (o.h - CURB) * (l + o.hl)) / (2 * o.hl) ); }
    }
    return h;
  };
}
