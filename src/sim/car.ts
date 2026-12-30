import { clamp, damp, lerp, wrap } from './math';
import type { Body } from './body';

/** Comandi già filtrati: sterzo da -1 (sinistra) a 1 (destra), pedali da 0 a 1. */
export interface Controls { steer: number; gas: number; brake: number; handbrake: boolean }
export const IDLE: Controls = { steer: 0, gas: 0, brake: 0, handbrake: false };

export interface CarSpec {
  mass: number; wheelbase: number; track: number; radius: number;
  /** Potenza alle ruote (W), spinta massima e retromarcia (N). */
  power: number; pull: number; reverse: number;
  brake: number; drag: number; roll: number;
  gripFront: number; gripRear: number; handGrip: number;
  /** Quanto il gas toglie tenuta al posteriore. */
  powerSlide: number;
  steerLow: number; steerHigh: number;
}
export const OFFROADER: CarSpec = {
  mass: 1500, wheelbase: 2.61, track: 1.56, radius: 0.39,
  power: 235_000, pull: 12_500, reverse: 7_500,
  brake: 15_500, drag: 3.1, roll: 160,
  gripFront: 15.5, gripRear: 15.2, handGrip: 0.2,
  powerSlide: 0.42,
  steerLow: 0.62, steerHigh: 0.2,
};

/** La berlina rimessa in moto: più leggera e nervosa del fuoristrada. */
export const SEDAN: CarSpec = { ...OFFROADER, mass: 1240, wheelbase: 2.5, track: 1.5, radius: 0.32, power: 262_000, pull: 11_200, brake: 14_500, gripFront: 17, gripRear: 15.8, powerSlide: 0.36, steerHigh: 0.21 };
/** Auto qualunque, con dentro gente qualunque. */
export const CIVIL: CarSpec = { ...SEDAN, power: 95_000, pull: 8_600, gripFront: 14.5, gripRear: 14 };

export interface Car {
  spec: CarSpec; body: Body;
  y: number; vy: number; pitch: number; roll: number; vp: number; vr: number;
  steer: number;
  /** Altezza della sospensione per ruota (FL, FR, RL, RR), rotazione, slittamento 0..1. */
  susp: [number, number, number, number]; spin: number; rearSpin: number;
  slip: [number, number]; grounded: number;
  speed: number; drift: number; gear: number; rpm: number; load: number;
  /** Velocità dell'ultimo urto, azzerata da chi la legge. */
  hit: number; landed: number; shift: number;
}

export function createCar(spec: CarSpec, x: number, z: number, yaw: number): Car {
  return {
    spec, body: { x, z, yaw, vx: 0, vz: 0, r: 0, hl: 2.1, hw: 0.88, invMass: 1 / spec.mass, invInertia: 1 / (spec.mass * 1.75), top: 1.8 },
    y: 0, vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, steer: 0, susp: [0, 0, 0, 0], spin: 0, rearSpin: 0, slip: [0, 0], grounded: 1,
    speed: 0, drift: 0, gear: 1, rpm: 800, load: 0, hit: 0, landed: 0, shift: 0,
  };
}

const G = 9.81, SLOW = 1.4, GEARS = [0, 11, 19, 28, 40];
const curve = (a: number): number => Math.sin(1.45 * Math.atan(7.5 * a));

export interface Assist { counter: number }

export function stepCar(car: Car, c: Controls, assist: Assist, ground: (x: number, z: number) => number, dt: number): void {
  const s = car.spec, b = car.body, cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
  let u = b.vx * cy - b.vz * sy, w = b.vx * sy + b.vz * cy;
  let rr = -b.r;
  const au = Math.abs(u), v = Math.hypot(u, w), beta = v > 2.5 && u > 0 ? Math.atan2(w, u) : 0;
  car.speed = v; car.drift = beta;

  // sterzo: angolo massimo in calo con la velocità, più l'aiuto che segue la traiettoria
  const max = c.handbrake ? s.steerLow * 0.8 : lerp(s.steerLow, s.steerHigh, clamp(au / 30, 0, 1) ** 0.7);
  const loose = clamp((Math.abs(beta) - 0.09) / 0.2, 0, 1);
  const want = clamp(c.steer * max + beta * assist.counter * loose, -0.68, 0.68);
  car.steer = damp(car.steer, want, 14, dt);

  // sospensioni: una molla per ruota, il corpo si alza, beccheggia e rolla davvero
  const L = s.wheelbase / 2, T = s.track / 2;
  const K = (s.mass * 128) / 4, D = (s.mass * 13) / 4, sag = (s.mass * G) / 4 / K;
  let lift = 0, mp = 0, mr = 0, touching = 0, gx = 0, gz = 0, deep = 0;
  for (let i = 0; i < 4; i++) {
    const l = i < 2 ? L : -L, t = i % 2 ? T : -T;
    const h = ground(b.x + cy * l + sy * t, b.z - sy * l + cy * t);
    const comp = h - (car.y + car.pitch * l - car.roll * t) + sag, rate = -(car.vy + car.vp * l - car.vr * t);
    let f = 0;
    if (comp > 0) { f = clamp(K * Math.min(comp, 0.3) + D * rate, 0, K * 0.34); touching++; deep = Math.max(deep, comp - 0.3); }
    car.susp[i] = clamp(comp - sag, -0.16, 0.18);
    lift += f; mp += f * l; mr -= f * t;
    gx += (h * l) / (4 * L * L); gz += (h * t) / (4 * T * T);
  }
  const wasAir = car.grounded === 0, fall = car.vy;
  car.grounded = touching / 4;
  if (wasAir && touching && fall < -2) car.landed = -fall;
  const N = clamp(lift / (s.mass * G), 0, 1.7);

  // spinta e freni
  const rev = u < 1.2 && c.brake > 0 && c.gas < 0.05;
  let F = 0;
  if (c.gas > 0) F += c.gas * Math.min(s.pull, s.power / Math.max(au, 6)) * (u < -1 ? 1.4 : 1);
  if (c.brake > 0) F += rev ? -c.brake * (u < -11 ? 0 : s.reverse) : -c.brake * s.brake * Math.sign(u) * clamp(au / 0.6, 0, 1);
  if (c.handbrake) F -= Math.sign(u) * clamp(au / 0.6, 0, 1) * s.mass * 3.1;
  F *= Math.min(N, 1);
  F -= s.drag * u * Math.abs(u) * 0.35 + s.roll * u * 0.35;
  if (!c.gas && !c.brake) F -= clamp(u * 900, -1400, 1400) * Math.min(N, 1);

  // tenuta: anteriore e posteriore, con freno a mano e potenza che liberano il dietro
  // sotto i 5 km/h lo sterzo conta quanto ci si muove: da fermi girano le ruote, non l'auto. Sopra, niente cambia
  const f0 = Math.max(au, 3.2), d = v < SLOW ? Math.atan(Math.tan(car.steer) * (v / SLOW)) * clamp(u / 0.3, -1, 1) : car.steer * (u >= -0.5 ? 1 : -1);
  const af = Math.atan2(w + L * rr, f0) - d, ar = Math.atan2(w - L * rr, f0);
  const sliding = clamp((Math.abs(ar) - 0.12) / 0.25, 0, 1);
  // sterzo tenuto verso l'interno: il traverso continua; rilasciato: si raddrizza
  const into = clamp(0.1 - c.steer * Math.sign(beta), 0, 1);
  const kick = c.handbrake ? s.handGrip : 1 - s.powerSlide * c.gas * sliding * into;
  const ff = -0.5 * s.gripFront * N * curve(af), fr = -0.5 * s.gripRear * N * kick * curve(ar);
  const cs = Math.cos(car.steer), sn = Math.sin(car.steer);
  const ayaw = (ff * cs * L - fr * L) / 1.75;
  u += (F / s.mass - ff * sn - G * gx * Math.min(N, 1)) * dt;
  w += (ff * cs + fr - G * gz * Math.min(N, 1)) * dt;
  rr += ayaw * dt;
  // smorzamento: poco in traverso, di più quando la macchina sta per girarsi
  const wild = clamp((Math.abs(beta) - 0.65) / 0.4, 0, 1);
  rr *= Math.exp(-(touching ? 0.9 + 0.9 * (1 - sliding) * (c.handbrake ? 0 : 1) + 5 * wild : 0.2) * dt);
  if (wild && touching) rr += Math.sign(beta) * wild * 7 * dt;
  // chi tiene il gas in traverso non si pianta
  if (touching && c.gas > 0 && sliding > 0 && !c.handbrake) { const k = (1 + 0.42 * c.gas * sliding * Math.abs(Math.sin(beta)) * clamp((26 - v) / 12, 0, 1) * dt); u *= k; w *= k; }
  if (v < 0.6 && !c.gas && !c.brake && touching) { const k = Math.exp(-9 * dt); u *= k; w *= k; rr *= k; }

  const ax = F / s.mass;
  b.vx = u * cy + w * sy; b.vz = -u * sy + w * cy; b.r = -rr;
  b.yaw = wrap(b.yaw + b.r * dt); b.x += b.vx * dt; b.z += b.vz * dt;

  // corpo: carico longitudinale e laterale spostano il peso
  // a fondo corsa il telaio sale con il terreno, senza trasformare la molla in una catapulta
  if (deep > 0) { car.y += deep * Math.min(1, 30 * dt); car.vy = Math.max(car.vy, clamp((u * gx + w * gz) * 0.7, 0, 5.5)); }
  car.vy += (lift / s.mass - G) * dt; car.y += car.vy * dt;
  car.vp += ((mp / s.mass) / 1.55 + (touching ? ax * 0.42 : 0)) * dt; car.pitch += car.vp * dt;
  car.vr += ((mr / s.mass) / 0.62 + (touching ? (ff + fr) * -0.62 : 0)) * dt; car.roll += car.vr * dt;
  if (!touching) { car.vp += (-0.12 - car.pitch) * 1.2 * dt; car.vr -= car.roll * 2 * dt; }
  car.vp = clamp(car.vp, -2.6, 2.6); car.vr = clamp(car.vr, -2.6, 2.6);
  car.pitch = clamp(car.pitch, -0.7, 0.7); car.roll = clamp(car.roll, -0.5, 0.5);

  // ruote, marce e giri: servono a occhi e orecchie, non alla fisica
  const spinning = clamp(c.gas * (u < 5 ? 1 - u / 5 : 0) + sliding * c.gas * 0.8, 0, 1);
  car.slip[0] = clamp((Math.abs(af) - 0.1) / 0.25, 0, 1) * clamp(v / 6, 0, 1) * (touching ? 1 : 0);
  car.slip[1] = touching ? clamp(Math.max(sliding * clamp(v / 5, 0, 1), c.handbrake && v > 3 ? 0.8 : 0, spinning * 0.7), 0, 1) : 0;
  car.spin += (u / s.radius) * dt; car.rearSpin += c.handbrake ? 0 : ((u + spinning * 9) / s.radius) * dt;
  car.shift = Math.max(0, car.shift - dt);
  const g = car.gear;
  if (!car.shift) {
    if (g < 4 && u > GEARS[g]! * 0.97) { car.gear++; car.shift = 0.22; } else if (g > 1 && u < GEARS[g - 1]! * 0.72) { car.gear--; car.shift = 0.12; }
  }
  const target = 850 + clamp((au + spinning * 6) / GEARS[car.gear]!, 0, 1.12) * 4700 + (touching ? 0 : c.gas * 900);
  car.rpm = damp(car.rpm, target, 9, dt);
  car.load = damp(car.load, car.shift ? 0 : Math.max(c.gas, rev ? c.brake * 0.6 : 0), 14, dt);
}
