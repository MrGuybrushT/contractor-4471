import { contact, toLocal, type Body } from './body';
import type { Car, Controls } from './car';
import { WALL } from './city';
import { clamp, wrap } from './math';
import type { World } from './world';

/** Griglia di caselle percorribili: serve a chi guida senza vedere la strada, cioè agli inseguitori. */
const CELL = 2, OX = -WALL, OZ = -WALL;
export interface Grid { W: number; H: number }
export const col = ({ W }: Grid, x: number) => clamp(Math.floor((x - OX) / CELL), 0, W - 1), row = ({ H }: Grid, z: number) => clamp(Math.floor((z - OZ) / CELL), 0, H - 1);
export const cx = ({ W }: Grid, k: number) => OX + ((k % W) + 0.5) * CELL, cz = ({ W }: Grid, k: number) => OZ + (Math.floor(k / W) + 0.5) * CELL;
export const AROUND: [number, number, number][] = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];

export interface Nav extends Grid { fixed: Uint8Array; cost: Uint8Array; field: Uint16Array; next: number; stuck: number; back: number; side: number;
  /** Velocità di crociera massima. */
  top: number }

export function mark(g: Grid, grid: Uint8Array, b: Body, pad: number, v: number): void {
  const e = b.radius ?? Math.hypot(b.hl, b.hw);
  for (let j = row(g, b.z - e - pad); j <= row(g, b.z + e + pad); j++) for (let i = col(g, b.x - e - pad); i <= col(g, b.x + e + pad); i++) {
    const k = j * g.W + i, [l, t] = toLocal(b, cx(g, k), cz(g, k)), d = b.radius !== undefined ? Math.hypot(l, t) - b.radius : Math.hypot(Math.max(0, Math.abs(l) - b.hl), Math.max(0, Math.abs(t) - b.hw));
    if (d < pad && grid[k]! < v) grid[k] = v;
  }
}
export const WALLED = 255;
export function createNav(w: World): Nav {
  const W = Math.ceil((w.city.size.x + 2 * WALL) / CELL), H = Math.ceil((w.city.size.z + 2 * WALL) / CELL), N = W * H, g = { W, H }, fixed = new Uint8Array(N).fill(1);
  // una porta aperta sta sotto terra: non ferma nessuno
  const solid = w.city.statics.filter((s) => s.top > 0); for (const s of solid) mark(g, fixed, s, 2.6, 4); for (const s of solid) mark(g, fixed, s, 1.15, WALLED);
  return { W, H, fixed, cost: fixed.slice(), field: new Uint16Array(N), next: 0, stuck: 0, back: 0, side: 1, top: 23 };
}

export const FAR = 65535; const buckets: number[][] = [];
function flood(n: Nav, w: World, x: number, z: number, skip: Body[]): void {
  n.cost.set(n.fixed);
  for (const b of w.loose) if (!skip.includes(b)) { mark(n, n.cost, b, 2.4, 3); mark(n, n.cost, b, 1.0, 40); }
  spread(n, row(n, z) * n.W + col(n, x));
}
/** Distanza di ogni casella da quella di partenza (Dijkstra a secchi: poche migliaia di caselle, meno di un millisecondo). */
export function spread(n: Grid & Pick<Nav, 'cost' | 'field'>, s: number): void {
  const { W, H } = n; n.field.fill(FAR); n.field[s] = 0; buckets.length = 0; buckets[0] = [s];
  for (let d = 0; d < buckets.length; d++) for (const k of buckets[d] ?? []) {
    if (n.field[k] !== d) continue;
    const i = k % W, j = (k - i) / W;
    for (const [di, dj, c] of AROUND) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const q = b * W + a, cost = n.cost[q]!; if (cost === WALLED) continue;
      const e = d + c * cost; if (e < n.field[q]!) { n.field[q] = e; (buckets[e] ??= []).push(q); }
    }
  }
}
/** Vista libera tra due punti: contano solo muri più alti di un'auto. */
export function sees(w: World, ax: number, az: number, bx: number, bz: number): boolean {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.5);
  for (let i = 1; i < n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; for (const o of w.near(x, z)) if (o.top > 2.4) { const [l, t] = toLocal(o, x, z); if (o.radius !== undefined ? Math.hypot(l, t) < o.radius : Math.abs(l) < o.hl && Math.abs(t) < o.hw) return false; } }
  return true;
}
function open(n: Nav, ax: number, az: number, bx: number, bz: number): boolean {
  const s = Math.ceil(Math.hypot(bx - ax, bz - az)); for (let i = 1; i <= s; i++) if (n.cost[row(n, az + ((bz - az) * i) / s) * n.W + col(n, ax + ((bx - ax) * i) / s)]! >= 40) return false; return true;
}

/** Guida un'auto verso un bersaglio con gli stessi comandi del giocatore: niente binari, può sbagliare anche lui. */
export function chaseControls(w: World, n: Nav, me: Car, target: Body, ram: boolean, dt: number): Controls {
  const { W, H } = n, b = me.body, d = Math.hypot(target.x - b.x, target.z - b.z), lead = ram ? Math.min(0.9, d / 24) : 0, tx = target.x + target.vx * lead, tz = target.z + target.vz * lead;
  if ((n.next -= dt) <= 0) { n.next = 0.35; flood(n, w, target.x, target.z, [b, target]); }
  let ax = tx, az = tz, bend = 0;
  if (!(d < 40 && open(n, b.x, b.z, tx, tz))) {
    let k = row(n, b.z) * W + col(n, b.x), ok = -1; const steps = 5 + Math.round(me.speed * 0.45), path: number[] = [];
    for (let s = 0; s < steps + 7; s++) { let best = k; const i = k % W, j = (k - i) / W; for (const [di, dj] of AROUND) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= W || c >= H) continue; const q = c * W + a; if (n.field[q]! < n.field[best]! || (best === k && n.field[k] === FAR && n.field[q]! < FAR)) best = q; } if (best === k) break; k = best; path.push(k); }
    for (let s = 0; s < Math.min(steps, path.length); s++) if (s < 2 || open(n, b.x, b.z, cx(n, path[s]!), cz(n, path[s]!))) ok = s;
    if (ok >= 0) { ax = cx(n, path[ok]!); az = cz(n, path[ok]!); const z = path.at(-1)!, h0 = Math.atan2(-(az - b.z), ax - b.x), h1 = Math.atan2(-(cz(n, z) - az), cx(n, z) - ax); if (Math.hypot(cx(n, z) - ax, cz(n, z) - az) > 3) bend = Math.abs(wrap(h1 - h0)); }
  }
  const turn = wrap(Math.atan2(-(az - b.z), ax - b.x) - b.yaw), v = me.speed;
  // piantato: retromarcia sterzando dall'altra parte
  n.stuck = v < 1.4 && !(ram && d < 5) ? n.stuck + dt : Math.max(0, n.stuck - dt * 2);
  if (n.stuck > 0.9 && n.back <= 0) { n.back = 1.1 + (n.side > 0 ? 0.35 : 0); n.side = -n.side; n.stuck = 0; }
  if (n.back > 0) { n.back -= dt; return { steer: clamp(turn, -1, 1) * (Math.abs(turn) > 0.25 ? 1 : 0) || n.side * 0.7, gas: 0, brake: 1, handbrake: false }; }
  const wish = clamp(n.top - 15 * Math.min(1, Math.abs(turn) * 1.3) - 13 * Math.min(1, bend), 6.5, n.top), hard = Math.abs(turn) > 0.9 && v > 8;
  return { steer: clamp(-turn * 2.4, -1, 1), gas: v < wish ? 1 : v < wish + 1.5 ? 0.3 : 0, brake: v > wish + 3 ? clamp((v - wish) / 8, 0.2, 1) : 0, handbrake: hard };
}

/** Punto libero più vicino a quello voluto, per posare auto e banchi senza infilarli in un muro. */
export function freeSpot(w: World, x: number, z: number, yaw: number, hl: number, hw: number): { x: number; z: number; yaw: number } {
  for (let k = 0; k < 400; k++) {
    const r = 0.55 * Math.sqrt(k) * 1.4, a = k * 2.4, p: Body = { x: x + r * Math.cos(a), z: z + r * Math.sin(a), yaw, vx: 0, vz: 0, r: 0, hl: hl + 0.9, hw: hw + 0.9, invMass: 0, invInertia: 0, top: 2 };
    if (w.near(p.x, p.z).some((o) => contact(p, o)) || w.loose.some((o) => contact(p, o))) continue;
    if ([[0, 0], [hl, hw], [-hl, hw], [hl, -hw], [-hl, -hw]].some(([i, j]) => w.ground(p.x + i!, p.z + j!) > 0.2)) continue;
    return { x: p.x, z: p.z, yaw };
  }
  return { x, z, yaw };
}
