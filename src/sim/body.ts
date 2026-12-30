import { clamp } from './math';

/**
 * Corpo rigido visto dall'alto: rettangolo orientato (o cerchio, se `radius` è presente).
 * Convenzione: a yaw 0 il muso guarda +x, la destra è +z, yaw positivo gira a sinistra (come three.js).
 */
export interface Body {
  x: number; z: number; yaw: number;
  vx: number; vz: number;
  /** Velocità angolare, positiva verso sinistra. */
  r: number;
  hl: number; hw: number;
  radius?: number;
  invMass: number; invInertia: number;
  /** Quota della cima: chi sta più in alto passa sopra. */
  top: number;
  /** Rampa: la cima sale da 0 a `top` lungo l'asse locale x. */
  ramp?: boolean;
}

export interface Contact { nx: number; nz: number; depth: number; px: number; pz: number }

export function box(x: number, z: number, hl: number, hw: number, yaw = 0, top = 30): Body {
  return { x, z, yaw, vx: 0, vz: 0, r: 0, hl, hw, invMass: 0, invInertia: 0, top };
}
export function round(x: number, z: number, radius: number, top = 30): Body {
  return { x, z, yaw: 0, vx: 0, vz: 0, r: 0, hl: radius, hw: radius, radius, invMass: 0, invInertia: 0, top };
}
export function movable(b: Body, mass: number): Body {
  b.invMass = 1 / mass;
  b.invInertia = 3 / (mass * (b.hl * b.hl + b.hw * b.hw));
  return b;
}

const SX = [1, 1, -1, -1], SZ = [1, -1, -1, 1];
function corner(b: Body, i: number, out: [number, number]): void {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw), l = SX[i]! * b.hl, w = SZ[i]! * b.hw;
  out[0] = b.x + c * l + s * w;
  out[1] = b.z - s * l + c * w;
}
/** Da mondo a locale: [avanti, destra]. */
export function toLocal(b: Body, x: number, z: number): [number, number] {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z;
  return [c * dx - s * dz, s * dx + c * dz];
}

const tmp: [number, number] = [0, 0];

/** Contatto tra A (rettangolo) e B. La normale va da B verso A. */
export function contact(a: Body, b: Body): Contact | null {
  const reach = Math.hypot(a.hl, a.hw) + (b.radius ?? Math.hypot(b.hl, b.hw));
  if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return null;
  if (b.radius !== undefined) {
    const [l, w] = toLocal(a, b.x, b.z), c = Math.cos(a.yaw), s = Math.sin(a.yaw);
    let cl = clamp(l, -a.hl, a.hl), cw = clamp(w, -a.hw, a.hw), dl = l - cl, dw = w - cw, d = Math.hypot(dl, dw), depth: number;
    if (d > b.radius) return null;
    if (d < 1e-6) {
      const ex = a.hl - Math.abs(l), ez = a.hw - Math.abs(w);
      if (ex < ez) { dl = Math.sign(l) || 1; dw = 0; depth = ex + b.radius; cl = dl * a.hl; } else { dl = 0; dw = Math.sign(w) || 1; depth = ez + b.radius; cw = dw * a.hw; }
    } else { dl /= d; dw /= d; depth = b.radius - d; }
    return { nx: -(c * dl + s * dw), nz: -(-s * dl + c * dw), depth, px: a.x + c * cl + s * cw, pz: a.z - s * cl + c * cw };
  }
  let best = Infinity, nx = 0, nz = 0;
  for (let k = 0; k < 4; k++) {
    const y = k < 2 ? a.yaw : b.yaw, ax = k % 2 ? Math.sin(y) : Math.cos(y), az = k % 2 ? Math.cos(y) : -Math.sin(y);
    const ext = (o: Body) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return Math.abs(ax * c - az * s) * o.hl + Math.abs(ax * s + az * c) * o.hw; };
    const d = (a.x - b.x) * ax + (a.z - b.z) * az, o = ext(a) + ext(b) - Math.abs(d);
    if (o <= 0) return null;
    if (o < best) { best = o; const g = d < 0 ? -1 : 1; nx = ax * g; nz = az * g; }
  }
  let px = 0, pz = 0, n = 0;
  for (const [p, q] of [[a, b], [b, a]] as const) for (let i = 0; i < 4; i++) {
    corner(p, i, tmp);
    const [l, w] = toLocal(q, tmp[0], tmp[1]);
    if (Math.abs(l) <= q.hl + 0.02 && Math.abs(w) <= q.hw + 0.02) { px += tmp[0]; pz += tmp[1]; n++; }
  }
  if (!n) { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; n = 1; }
  return { nx, nz, depth: best, px: px / n, pz: pz / n };
}

/** Separa i corpi e scambia l'impulso. Restituisce la velocità d'urto, per danni e suono. */
export function resolve(a: Body, b: Body, c: Contact, bounce: number, friction: number, spin = 1): number {
  const inv = a.invMass + b.invMass;
  if (!inv) return 0;
  const k = c.depth / inv;
  a.x += c.nx * k * a.invMass; a.z += c.nz * k * a.invMass;
  b.x -= c.nx * k * b.invMass; b.z -= c.nz * k * b.invMass;
  const ax = c.px - a.x, az = c.pz - a.z, bx = c.px - b.x, bz = c.pz - b.z;
  // con yaw positivo a sinistra: velocità del punto = v + r * (z, -x)
  const rel = (tx: number, tz: number) => (a.vx + a.r * az - b.vx - b.r * bz) * tx + (a.vz - a.r * ax - b.vz + b.r * bx) * tz;
  const vn = rel(c.nx, c.nz);
  if (vn >= 0) return 0;
  const push = (tx: number, tz: number, target: (v: number, m: number) => number): number => {
    const la = az * tx - ax * tz, lb = bz * tx - bx * tz;
    const m = 1 / (inv + spin * (la * la * a.invInertia + lb * lb * b.invInertia)), j = target(rel(tx, tz), m);
    a.vx += tx * j * a.invMass; a.vz += tz * j * a.invMass; a.r += spin * la * j * a.invInertia;
    b.vx -= tx * j * b.invMass; b.vz -= tz * j * b.invMass; b.r -= spin * lb * j * b.invInertia;
    return j;
  };
  const jn = push(c.nx, c.nz, (v, m) => -(1 + bounce) * v * m);
  push(-c.nz, c.nx, (v, m) => clamp(-v * m, -friction * jn, friction * jn));
  return -vn;
}
