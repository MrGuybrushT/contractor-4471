import bovisa from '../data/quartieri/bovisa.json';
import isola from '../data/quartieri/isola.json';
import milano2 from '../data/quartieri/milano2.json';
import monumentale from '../data/quartieri/monumentale.json';
import navigli from '../data/quartieri/navigli.json';

/**
 * Piante ricavate da città vere con `tools/pianta`. Dati delle strade e degli edifici © OpenStreetMap contributors, ODbL 1.0.
 * Chi ha una pianta non ha isolati a scacchiera: strade, marciapiedi e palazzi arrivano dal file.
 */
export type Point = [x: number, z: number];
export interface Street { name: string; points: Point[] }
export interface Plan {
  /** Si alza quando cambia la pianta: i salvataggi fatti su quella vecchia non sanno più dove sono. */ version: number;
  size: Point; nodes: Point[]; streets: Street[];
  blocks: { kind: 'isolato' | 'binari' | 'isola' | 'cimitero' | 'canale'; edge: Point[] }[]; outside: { edge: Point[]; holes: Point[][] }[];
  /** x, z, direzione, campate, profondità in campate, piani, tipo, lati con la facciata vera (sud, nord, est, ovest), se è un edificio vero. */
  houses: [number, number, number, number, number, number, string, number, number][];
  /** x, z, direzione, semilunghezza. */ walls: [number, number, number, number][];
  tanks: [x: number, z: number, radius: number][]; rails: Point[][]; /** Filari di tombe: x, z, direzione, semilunghezza. */ graves: [number, number, number, number][]; /** Specchi d'acqua, chiusi da una sponda bassa. */ lakes: Point[][]; hub: Point; entry: Point; exit: Point; /** Il primo quartiere: a ovest non c'è un varco, e c'è un indirizzo dove non si arriva mai. */ closed: boolean; goal: Point | null;
  /** Cassette, con la direzione. */ stops: [number, number, number][]; boss: Point; heap: Point;
  sites: { ines: Point; attivita: Point; officina: Point; garage: Point; banca: Point };
}
type Loose = 'gasometri' | 'binari' | 'fuori' | 'indirizzi' | 'palazzi';
/** Una lista vuota nel file non ha tipo: quelle che possono esserlo si dichiarano. */
type File = Omit<typeof bovisa, Loose> & { [K in Exclude<Loose, 'fuori'>]: unknown[] } & { tombe?: number[][]; laghi?: number[][][]; chiuso?: boolean; consegna?: number[]; fuori: { bordo: number[][]; buchi: number[][][] }[] };
const read = (f: File, version: number): Plan => ({
  version, size: f.misure as Point, nodes: f.incroci as Point[], streets: f.vie.map((v) => ({ name: v.nome, points: v.punti as Point[] })),
  blocks: f.isolati.map((b) => ({ kind: b.tipo as Plan['blocks'][number]['kind'], edge: b.bordo as Point[] })), outside: f.fuori.map((o) => ({ edge: o.bordo as Point[], holes: o.buchi as Point[][] })),
  houses: f.palazzi as Plan['houses'], walls: f.muri as Plan['walls'], tanks: f.gasometri as Plan['tanks'], rails: f.binari as Point[][], graves: (f.tombe ?? []) as Plan['graves'], lakes: (f.laghi ?? []) as Point[][], hub: f.rotatoria as Point, entry: f.ingresso as Point, exit: f.uscita as Point, closed: !!f.chiuso, goal: (f.consegna as Point | undefined) ?? null,
  stops: f.indirizzi as Plan['stops'], boss: f.ricettatore as Point, heap: f.rottame as Point, sites: f.servizi as Plan['sites'],
});
/** Per seme di quartiere, vedi `CITIES`. */
export const PLANS: Record<number, Plan> = { 7: read(navigli, 1), 11: read(isola, 1), 23: read(bovisa, 2), 42: read(monumentale, 1), 58: read(milano2, 1) };

/** Punto dell'asse stradale più vicino. `yaw` è la direzione della via in quel punto. */
export interface Near { d: number; x: number; z: number; yaw: number; street: Street }
export type Roads = (x: number, z: number, reach?: number) => Near | null;
/** Ricerca della strada più vicina, a caselle: la chiedono le ruote, centoventi volte al secondo. */
export function createRoads(p: Plan): Roads {
  const CELL = 8, l: [ax: number, az: number, bx: number, bz: number, s: Street][] = []; for (const s of p.streets) for (let i = 1; i < s.points.length; i++) l.push([...s.points[i - 1]!, ...s.points[i]!, s]);
  const near = (list: typeof l, x: number, z: number): Near | null => { let best: Near | null = null; for (const [ax, az, bx, bz, street] of list) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (!best || d < best.d) best = { d, x: px, z: pz, yaw: Math.atan2(-dz, dx), street }; } return best; };
  const cells = new Map<number, typeof l>(), key = (i: number, j: number) => (i + 64) * 4096 + j + 64;
  // ogni casella conosce i tratti a meno di dodici metri dai suoi bordi: oltre è comunque marciapiede
  for (const s of l) { const [ax, az, bx, bz] = s, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4) + 1; for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; for (let i = Math.floor((x - 14) / CELL); i <= Math.floor((x + 14) / CELL); i++) for (let j = Math.floor((z - 14) / CELL); j <= Math.floor((z + 14) / CELL); j++) { const c = key(i, j); let q = cells.get(c); if (!q) cells.set(c, (q = [])); if (!q.includes(s)) q.push(s); } } }
  return (x, z, reach = 12) => { const c = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))), n = c ? near(c, x, z) : null; return n && n.d <= 12 ? (n.d <= reach ? n : null) : reach > 12 ? near(l, x, z) : null; };
}
/** Punti in mezzo alla carreggiata, uno ogni `step` metri, lontani dagli incroci. */
export function along(p: Plan, step: number, clear = 14): { x: number; z: number; yaw: number; street: Street }[] {
  const out: { x: number; z: number; yaw: number; street: Street }[] = [];
  for (const street of p.streets) { let left = step / 2; for (let i = 1; i < street.points.length; i++) { const [ax, az] = street.points[i - 1]!, [bx, bz] = street.points[i]!, d = Math.hypot(bx - ax, bz - az); while (left < d) { const x = ax + ((bx - ax) * left) / d, z = az + ((bz - az) * left) / d; if (x > p.entry[0] + 6 && x < p.exit[0] - 6 && p.nodes.every(([nx, nz]) => Math.hypot(nx - x, nz - z) > clear)) out.push({ x, z, yaw: Math.atan2(-(bz - az), bx - ax), street }); left += step; } left -= d; } }
  return out;
}
