import { contact, resolve, round, toLocal, type Body } from './body';
import { CIVIL, createCar, OFFROADER, SEDAN, stepCar, type Assist, type Car, type Controls } from './car';
import { createCity, createGround, NX, NZ, PITCH_X, PITCH_Z, type City, type PropKind } from './city';
import { clamp } from './math';
import { joint, trail, unhook } from './tow';
import type { Local } from './save';
import { clawDrive, guardDrive, stepClaw } from './claw';
import { findDesk, findStand, type Place } from './ward';
import { sink } from './prologue';
import { createRaid, raidDrive, type Raid } from './raid';
import { createMission, crashed, markDrive, stepMission, stow, touched, type Mission } from './missions';
import { createJob, jolt, ram, refit, stepJob, throttle, twitch, type Job, type Notice } from './job';

export const STEP = 1 / 120;

export interface Prop {
  kind: PropKind; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Orientamento come quaternione, velocità angolare in assi mondo. */
  q: [number, number, number, number]; wx: number; wy: number; wz: number;
  r: number; h: number; mass: number; awake: boolean; still: number; lying: boolean;
}
export type Impact = { kind: 'crash' | 'prop' | 'land'; speed: number; x: number; y: number; z: number; what?: PropKind };
export interface World {
  /** Da qui nasce la città: stesso numero, stesse strade. */
  seed: number; city: City; ground: (x: number, z: number) => number; car: Car; loose: Body[]; props: Prop[];
  /** Aggiunge un ostacolo fisso dopo la generazione. */
  add: (b: Body) => void;
  near: (x: number, z: number) => Body[]; events: Impact[]; time: number;
  /** Il fuoristrada di partenza, il rottame da rimettere in moto e l'auto di chi insegue. */
  hero: Car; heap: Car; chaser: Car; /** Comparse dei lavori speciali: la D sulla mappa, o le due auto del corteo. Se non servono stanno fuori dal quartiere. */ mark: Car; tail: Car; /** La scorta del blindato. */ guards: Car[]; mission: Mission; /** Il colpo del prologo. */ raid: Raid; job: Job; notices: Notice[];
  /** Dove stavano i relitti all'inizio, e dove si espongono quelli rimessi a nuovo. */ yards: Place[]; stand: Place; /** Accettazione dell'officina. */ desk: Place;
  /** Gli altri quartieri, come sono stati lasciati. */
  elsewhere: Record<string, Local>;
}

const PROPS: Record<PropKind, [radius: number, height: number, mass: number]> = {
  drum: [0.31, 0.9, 38], trash: [0.34, 0.5, 9], tyre: [0.36, 0.24, 14], box: [0.28, 0.4, 4], crate: [0.36, 0.5, 22], chair: [0.3, 0.8, 4], can: [0.28, 0.85, 11], cone: [0.2, 0.5, 3],
};

export function createWorld(seed = 7): World {
  const city = createCity(seed), ground = createGround(city), s = city.start;
  const cell = 16, grid = new Map<number, Body[]>(), none: Body[] = [], key = (i: number, j: number) => (i + 64) * 4096 + j + 64;
  const add = (b: Body): void => {
    const e = b.radius ?? Math.hypot(b.hl, b.hw), i0 = Math.floor((b.x - (b.yaw || b.radius ? e : b.hl) - 5) / cell), i1 = Math.floor((b.x + (b.yaw || b.radius ? e : b.hl) + 5) / cell), j0 = Math.floor((b.z - (b.yaw || b.radius ? e : b.hw) - 5) / cell), j1 = Math.floor((b.z + (b.yaw || b.radius ? e : b.hw) + 5) / cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(b); }
  };
  city.statics.forEach(add);
  const props = city.props.map((p): Prop => {
    const [r, h, mass] = PROPS[p.kind], a = p.yaw / 2, base = ground(p.x, p.z), lying = p.lying && p.kind !== 'trash' && p.kind !== 'box';
    const flat = p.kind === 'tyre';
    // coricato: ruotato di 90 gradi attorno all'asse x, poi girato attorno alla verticale
    const q: Prop['q'] = lying && !flat ? [Math.SQRT1_2 * Math.cos(a), Math.SQRT1_2 * Math.sin(a), -Math.SQRT1_2 * Math.sin(a), Math.SQRT1_2 * Math.cos(a)] : [0, Math.sin(a), 0, Math.cos(a)];
    return { kind: p.kind, x: p.x, y: base + p.y + (lying && !flat ? r : h / 2), z: p.z, vx: 0, vy: 0, vz: 0, q, wx: 0, wy: 0, wz: 0, r, h, mass, awake: false, still: 0, lying: lying && !flat };
  });
  const hero = createCar(OFFROADER, s.x, s.z, s.yaw), w = { seed, city, ground, car: hero, hero, heap: createCar(SEDAN, 0, 0, 0), chaser: createCar(SEDAN, 0, 0, 0), mark: createCar(CIVIL, 0, 0, 0), tail: createCar(CIVIL, 0, 0, 0), guards: [0, 1].map(() => createCar(SEDAN, 0, 0, 0)), loose: [...city.wrecks, ...city.barriers], props, near: (x: number, z: number) => grid.get(key(Math.floor(x / cell), Math.floor(z / cell))) ?? none, events: [], time: 0, notices: [], elsewhere: {}, add } as unknown as World;
  w.job = createJob(w); w.mission = createMission(w); w.raid = createRaid(); stow(w, w.mark); stow(w, w.tail); for (const g of w.guards) stow(w, g); w.yards = city.wrecks.map(({ x, z, yaw }) => ({ x, z, yaw })); w.desk = findDesk(w); w.stand = findStand(w); w.ground = (x, z) => ground(x, z) - sink(w.job, x, z); refit(w); return w;
}

/** Urti di un'auto guidata con muri, relitti e lampioni. */
function collide(w: World, car: Car): void {
  const b = car.body, mine = car === w.car, felt = (v: number, x: number, z: number) => { if (mine) jolt(w, v, toLocal(b, x, z)[0]); };
  for (const o of w.near(b.x, b.z)) {
    const k = contact(b, o);
    if (!k) continue;
    if (car.y + 0.42 > o.top) continue;
    const v = resolve(b, o, k, 0.18, 0.12, 0.55);
    if (v > 0.8) { car.hit = Math.max(car.hit, v); w.events.push({ kind: 'crash', speed: v, x: k.px, y: car.y + 0.6, z: k.pz }); felt(v, k.px, k.pz); if (car === w.mark) crashed(w, v); }
  }
  for (const o of w.loose) if (Math.abs(o.x - b.x) < 6 && Math.abs(o.z - b.z) < 6 && car.y + 0.35 < o.top) {
    const k = contact(b, o);
    if (k) { const v = resolve(b, o, k, 0.12, 0.2, 0.7); if (v > 0.8) { car.hit = Math.max(car.hit, v * 0.7); w.events.push({ kind: 'crash', speed: v * 0.7, x: k.px, y: 0.6, z: k.pz }); felt(v * 0.7, k.px, k.pz); } }
  }
  for (const l of w.city.lamps) {
    if (l.fall || Math.abs(l.x - b.x) > 3 || Math.abs(l.z - b.z) > 3 || car.speed < 0.5) continue;
    const post = round(l.x, l.z, 0.14), k = contact(b, post);
    if (!k) continue;
    if (car.speed < 5) { resolve(b, post, k, 0.1, 0.1); continue; }
    // ghisa vecchia e bulloni arrugginiti: va giù lui
    l.dir = Math.atan2(-b.vz, b.vx); l.fall = 0.02; l.spin = 1 + car.speed * 0.07; w.events.push({ kind: 'crash', speed: 5 + car.speed * 0.15, x: k.px, y: 0.8, z: k.pz }); b.vx *= 0.88; b.vz *= 0.88; felt(5 + car.speed * 0.15, k.px, k.pz);
  }
}

export function stepWorld(w: World, c: Controls, assist: Assist, dt = STEP): void {
  const { car, chaser, ground } = w;
  // motore spento: si sterza e si rallenta, e basta
  if (w.job.crank?.stall !== undefined) c = { steer: c.steer, gas: 0, brake: car.speed > 1 && car.body.vx * Math.cos(car.body.yaw) - car.body.vz * Math.sin(car.body.yaw) > 1 ? 0.45 : 0, handbrake: car.speed < 4 };
  w.time += dt; throttle(w, c.gas, dt);
  stepCar(car, twitch(w, c, dt), assist, ground, dt);
  if (car.landed) { w.events.push({ kind: 'land', speed: car.landed, x: car.body.x, y: car.y, z: car.body.z }); car.landed = 0; }
  collide(w, car);
  const hunt = stepJob(w, dt, c.gas > 0.2 || c.brake > 0.2);
  if (hunt) {
    stepCar(chaser, hunt, { counter: 1 }, ground, dt); chaser.landed = 0; collide(w, chaser);
    const k = Math.abs(chaser.y - car.y) < 1.3 ? contact(car.body, chaser.body) : null;
    if (k) { const v = resolve(car.body, chaser.body, k, 0.2, 0.15, 0.5); if (v > 0.8) { car.hit = Math.max(car.hit, v); w.events.push({ kind: 'crash', speed: v, x: k.px, y: car.y + 0.6, z: k.pz }); const [along] = toLocal(car.body, k.px, k.pz); jolt(w, v, along); ram(w, v, along); } }
  }
  stepMission(w, dt); stepClaw(w, dt);
  const roam = markDrive(w, dt) ?? raidDrive(w, dt) ?? clawDrive(w, dt);
  if (roam) {
    const { mark } = w; stepCar(mark, roam, { counter: 1 }, ground, dt); mark.landed = 0; collide(w, mark);
    const k = Math.abs(mark.y - car.y) < 1.3 ? contact(car.body, mark.body) : null;
    if (k) { const v = resolve(car.body, mark.body, k, 0.15, 0.2, 0.6); if (v > 0.5) { if (v > 0.8) { car.hit = Math.max(car.hit, v); w.events.push({ kind: 'crash', speed: v, x: k.px, y: car.y + 0.6, z: k.pz }); const [along] = toLocal(car.body, k.px, k.pz); jolt(w, v * 0.6, along); } touched(w, v); } }
  }
  const pack = w.guards.filter((g, i) => {
    const k = guardDrive(w, i, dt); if (!k) return false; stepCar(g, k, { counter: 1 }, ground, dt); g.landed = 0; collide(w, g);
    for (const o of [w.mark, ...w.guards.slice(0, i)]) { const h = o.body.x > -300 ? contact(g.body, o.body) : null; if (h) resolve(g.body, o.body, h, 0.1, 0.2, 0.5); }
    const h = Math.abs(g.y - car.y) < 1.3 ? contact(car.body, g.body) : null;
    if (h) { const v = resolve(car.body, g.body, h, 0.2, 0.15, 0.5); if (v > 0.8) { car.hit = Math.max(car.hit, v); w.events.push({ kind: 'crash', speed: v, x: h.px, y: car.y + 0.6, z: h.pz }); jolt(w, v, toLocal(car.body, h.px, h.pz)[0]); } }
    return true;
  });
  // relitti e barriere: pesano, ma si spostano
  joint(w, dt);
  for (const o of w.loose) {
    const moving = o.vx || o.vz || o.r;
    if (!moving) continue;
    if (o === w.job.tow?.body) trail(w.job.tow, dt); else {
      const v = Math.hypot(o.vx, o.vz), f = Math.max(0, 1 - (7.2 * dt) / Math.max(v, 1e-4));
      o.vx *= f; o.vz *= f; o.r *= Math.max(0, 1 - (5 * dt) / Math.max(Math.abs(o.r), 1e-4));
    }
    o.x += o.vx * dt; o.z += o.vz * dt; o.yaw += o.r * dt;
    for (const s of w.near(o.x, o.z)) { const k = contact(o, s); if (k) resolve(o, s, k, 0.1, 0.3); }
    for (const s of w.loose) if (s !== o && Math.abs(s.x - o.x) < 5 && Math.abs(s.z - o.z) < 5) { const k = contact(o, s); if (k) resolve(o, s, k, 0.1, 0.3); }
  }
  for (const p of w.props) { hitProp(w, car, p); if (hunt) hitProp(w, chaser, p); if (roam) hitProp(w, w.mark, p); for (const g of pack) hitProp(w, g, p); if (p.awake) stepProp(w, p, dt); }
  for (const l of w.city.lamps) if (l.fall && l.fall < 1.5) { l.spin += Math.sin(l.fall) * 5 * dt; l.fall = Math.min(1.5, l.fall + l.spin * dt); }
}

function hitProp(w: World, car: Car, p: Prop): void {
  const b = car.body, dx = p.x - b.x, dz = p.z - b.z;
  if (dx * dx + dz * dz < 9 && p.y - p.h / 2 < car.y + 1.5 && p.y + p.h / 2 > car.y + 0.15) {
    const [l, t] = toLocal(b, p.x, p.z), cl = clamp(l, -b.hl, b.hl), ct = clamp(t, -b.hw, b.hw), d = Math.hypot(l - cl, t - ct);
    if (d < p.r) {
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      let nl = l - cl, nt = t - ct;
      if (d < 1e-4) { if (b.hl - Math.abs(l) < b.hw - Math.abs(t)) { nl = Math.sign(l); nt = 0; } else { nl = 0; nt = Math.sign(t) || 1; } } else { nl /= d; nt /= d; }
      const nx = c * nl + s * nt, nz = -s * nl + c * nt, out = d < 1e-4 ? p.r : p.r - d;
      p.x += nx * out; p.z += nz * out;
      const vx = b.vx + b.r * dz, vz = b.vz - b.r * dx, vn = (vx - p.vx) * nx + (vz - p.vz) * nz;
      if (vn > 0) {
        const j = (1.35 * vn) / (1 / p.mass + b.invMass);
        p.vx += (nx * j) / p.mass; p.vz += (nz * j) / p.mass; b.vx -= nx * j * b.invMass; b.vz -= nz * j * b.invMass;
        p.vy += Math.min(7, vn * (0.16 + 0.22 * hash(p.x * 7.1 + w.time)));
        p.wx += nz * vn * 0.9; p.wz -= nx * vn * 0.9; p.wy += (hash(p.z + w.time) - 0.5) * vn;
        if (vn > 1.2) w.events.push({ kind: 'prop', speed: vn, x: p.x, y: p.y, z: p.z, what: p.kind });
      }
      p.awake = true; p.still = 0;
    }
  }
}

function stepProp(w: World, p: Prop, dt: number): void {
  const { ground } = w;
  p.vy -= 9.81 * dt;
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  const [qx, qy, qz, qw] = p.q, h = dt / 2, { wx, wy, wz } = p;
  const q: Prop['q'] = [qx + h * (wx * qw + wy * qz - wz * qy), qy + h * (wy * qw + wz * qx - wx * qz), qz + h * (wz * qw + wx * qy - wy * qx), qw - h * (wx * qx + wy * qy + wz * qz)];
  const n = 1 / Math.hypot(...q); p.q = [q[0] * n, q[1] * n, q[2] * n, q[3] * n];
  // semialtezza verticale di un cilindro inclinato
  const up = Math.abs(1 - 2 * (p.q[0] ** 2 + p.q[2] ** 2)), half = (p.h / 2) * up + p.r * Math.sqrt(Math.max(0, 1 - up * up)), g = ground(p.x, p.z);
  if (p.y - half < g) {
    p.y = g + half;
    if (p.vy < 0) p.vy = p.vy < -1.2 ? -p.vy * 0.32 : 0;
    // disteso rotola sul fianco, in piedi striscia
    const roll = up < 0.3, f = Math.exp(-(roll ? 1.1 : 3.4) * dt); p.vx *= f; p.vz *= f;
    const k = Math.exp(-6 * dt); p.wx = p.wx * k + (p.vz / p.r) * (1 - k); p.wz = p.wz * k - (p.vx / p.r) * (1 - k); p.wy *= Math.exp(-3 * dt);
    if (Math.hypot(p.vx, p.vz) < 0.25 && Math.abs(p.vy) < 0.2) {
      p.wx *= 0.9; p.wz *= 0.9; settle(p, up, dt);
      if ((p.still += dt) > 0.8) { p.awake = false; p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0; }
    } else p.still = 0;
  }
  for (const s of w.near(p.x, p.z)) {
    if (p.y > s.top) continue;
    const [l, t] = toLocal(s, p.x, p.z), cl = clamp(l, -s.hl, s.hl), ct = clamp(t, -s.hw, s.hw), c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    let nl: number, nt: number, depth: number;
    if (s.radius !== undefined) { const d = Math.hypot(l, t) || 1; nl = l / d; nt = t / d; depth = s.radius + p.r - d; }
    else { const d = Math.hypot(l - cl, t - ct); if (d > 1e-4) { nl = (l - cl) / d; nt = (t - ct) / d; depth = p.r - d; } else if (s.hl - Math.abs(l) < s.hw - Math.abs(t)) { nl = Math.sign(l) || 1; nt = 0; depth = s.hl - Math.abs(l) + p.r; } else { nl = 0; nt = Math.sign(t) || 1; depth = s.hw - Math.abs(t) + p.r; } }
    if (depth <= 0) continue;
    const nx = c * nl + sn * nt, nz = -sn * nl + c * nt, vn = p.vx * nx + p.vz * nz;
    p.x += nx * depth; p.z += nz * depth;
    if (vn < 0) { p.vx -= 1.4 * vn * nx; p.vz -= 1.4 * vn * nz; }
  }
}

/** Da fermo si appoggia: in piedi se è quasi dritto, sul fianco altrimenti. */
function settle(p: Prop, up: number, dt: number): void {
  const [x, y, z, w] = p.q, ay = 1 - 2 * (x * x + z * z), ax = 2 * (x * y - w * z), az = 2 * (y * z + w * x);
  const flat = Math.hypot(ax, az) || 1, to = up > 0.75 ? [0, Math.sign(ay), 0] as const : [ax / flat, 0, az / flat] as const;
  const g = 60 * dt; // asse corrente x asse voluto
  p.wx += (ay * to[2] - az * to[1]) * g; p.wy += (az * to[0] - ax * to[2]) * g; p.wz += (ax * to[1] - ay * to[0]) * g;
}
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Rimette l'auto in mezzo alla strada più vicina, dritta. */
export function rescue(w: World): void {
  unhook(w);
  if (w.city.roads) {
    const b = w.car.body, n = w.city.roads(b.x, b.z, 1e9)!, c = Math.cos(n.yaw), s = -Math.sin(n.yaw), k = Math.cos(b.yaw) * c - Math.sin(b.yaw) * s >= 0 ? 1 : -1;
    Object.assign(b, { x: n.x, z: n.z, yaw: k > 0 ? n.yaw : n.yaw + Math.PI, vx: 0, vz: 0, r: 0 }); Object.assign(w.car, { y: 0.3, vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, steer: 0 });
    for (let i = 0; i < 12; i++) { if (!w.loose.some((q) => contact(b, q))) break; const m = w.city.roads(b.x + 3 * k * c, b.z + 3 * k * s, 1e9)!; b.x = m.x; b.z = m.z; } return;
  }
  const b = w.car.body, ix = clamp(Math.round(b.x / PITCH_X), 0, NX) * PITCH_X, iz = clamp(Math.round(b.z / PITCH_Z), 0, NZ) * PITCH_Z;
  const alongX = Math.abs(b.z - iz) < Math.abs(b.x - ix), x = alongX ? clamp(b.x, 0, NX * PITCH_X) : ix, z = alongX ? iz : clamp(b.z, 0, NZ * PITCH_Z);
  const f = Math.cos(b.yaw), s = -Math.sin(b.yaw), yaw = alongX ? (f >= 0 ? 0 : Math.PI) : s >= 0 ? -Math.PI / 2 : Math.PI / 2;
  Object.assign(b, { x, z, yaw, vx: 0, vz: 0, r: 0 });
  Object.assign(w.car, { y: 0.3, vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, steer: 0 });
  for (let i = 0; i < 12; i++) { const o = w.loose.find((q) => contact(b, q)); if (!o) break; b.x += alongX ? 3 * f : 0; b.z += alongX ? 0 : 3 * Math.sign(s); }
}
