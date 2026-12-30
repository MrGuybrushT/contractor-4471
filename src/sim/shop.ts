import { contact, toLocal } from './body';
import { clamp, wrap } from './math';
import type { World } from './world';

/** Un negozio per chi non scende dall'auto. Lo stesso servizio vale per uno sportello su strada e per un garage: cambia solo il luogo. */
export interface Shop {
  kind: 'drive-in' | 'garage';
  /** Dove ci si ferma. `yaw` è l'asse delle corsie, il verso di marcia è libero. */
  bay: { x: number; z: number; yaw: number };
  /** Punto da guardare parlando. */
  hatch: { x: number; y: number; z: number };
}
export type Step = 'parla' | 'cassetto' | 'paranco' | 'fatto' | 'lavoro';
export interface Serve { shop: Shop; step: Step; t: number; off: boolean; price: number; dealt: boolean; /** Da che parte sta la coda dell'auto lungo la corsia: +1 o -1. */ rear: number;
  /** Quanto dell'accostamento automatico è già fatto, da 0 a 1. */
  slide: number; /** Reparto dell'officina aperto. */ page: 'menu' | 'meccanica' | 'carrozzeria' | 'mulo'; /** Ha già montato qualcosa in questa visita. */ worked: boolean }

export const SLIDE = 0.7, DRAWER = 1.8, HOIST = 2.6, THUD = 2.3, BYE = 0.9, FITTING = 2.4;

/** Sportello rivolto verso z minore, con la corsia davanti. */
export function driveIn(at: { x: number; z: number }): Shop { return { kind: 'drive-in', bay: { x: at.x, z: at.z - 2.9, yaw: 0 }, hatch: { x: at.x, y: 1.4, z: at.z - 1.1 } }; }

/** Officina: si entra di muso o in retromarcia, e chi lavora sta sul fianco. */
export function workshop(at: { x: number; z: number }): Shop { return { kind: 'garage', bay: { x: at.x, z: at.z + 4.4, yaw: -Math.PI / 2 }, hatch: { x: at.x + 2.7, y: 1.45, z: at.z + 4.2 } }; }

/** `dentro` se l'auto è ferma tra le guide e parallela allo sportello. */
export function parked(w: World, s: Shop): 'dentro' | 'vicino' | 'lontano' {
  const b = w.car.body, [along, across] = toLocal({ ...b, x: s.bay.x, z: s.bay.z, yaw: s.bay.yaw }, b.x, b.z), turn = Math.abs(Math.sin(wrap(b.yaw - s.bay.yaw)));
  return Math.abs(along) < 1.7 && Math.abs(across) < 0.8 && turn < 0.35 ? 'dentro' : Math.hypot(along, across) < 9 ? 'vicino' : 'lontano';
}

export function openShop(w: World, shop: Shop, price: number): void {
  const b = w.car.body, front = Math.cos(b.yaw - shop.bay.yaw) > 0;
  const learnt = shop === w.job.bank ? 'sportello' : shop === w.job.garage && w.car === w.heap ? 'officina' : ''; if (learnt && !w.job.told.includes(learnt)) w.job.told.push(learnt);
  w.job.serve = { shop, step: 'parla', t: 0, off: false, price, dealt: false, rear: front ? -1 : 1, slide: 0, page: 'menu', worked: false }; w.notices.push({ kind: 'vetro', text: '' });
}
/** Si riparte solo quando la merce è a bordo o non si è comprato niente. */
export function closeShop(w: World): void { const s = w.job.serve; if (!s) return; w.job.serve = null; w.notices.push({ kind: s.off ? 'riavvio' : 'vetro', text: '' }); }

/** Porta l'auto al centro delle guide mentre si passa alla visuale interna: chi serve ha un cassetto solo, e non si sposta. */
function align(w: World, s: Serve, dt: number): void {
  const b = w.car.body, was = s.slide, ease = (k: number) => k * k * (3 - 2 * k); s.slide = clamp(was + dt / SLIDE, 0, 1);
  // ogni passo copre la sua parte di quel che manca: se un urto sposta l'auto, si arriva lo stesso
  const k = s.slide < 1 ? (ease(s.slide) - ease(was)) / (1 - ease(was)) : 1, { bay } = s.shop, to = { ...b, x: b.x + (bay.x - b.x) * k, z: b.z + (bay.z - b.z) * k, yaw: b.yaw + wrap(bay.yaw + (s.rear < 0 ? 0 : Math.PI) - b.yaw) * k };
  // se in mezzo è finito un relitto ci si ferma lì: meglio storti che dentro la lamiera
  if (w.loose.some((o) => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 7 && contact(to, o) && !contact(b, o))) { s.slide = 1; return; }
  Object.assign(b, { x: to.x, z: to.z, yaw: to.yaw, vx: 0, vz: 0, r: 0 });
}

/** Soldi nel cassetto, merce col paranco. `pay` e `load` sono gli effetti, decisi da chi vende. */
export function stepShop(w: World, dt: number, pay: () => void, load: () => void): void {
  const s = w.job.serve; if (!s) return;
  if (s.slide < 1) return align(w, s, dt);
  if (s.step === 'parla') return;
  // in officina si paga subito, si lavora, e si può continuare a spendere
  if (s.step === 'lavoro') { const t = s.t; s.t += dt; if (t < 1.7 && s.t >= 1.7) { w.notices.push({ kind: 'tonfo', text: '' }); w.car.vy -= 0.9; } if (s.t >= FITTING) { s.step = 'parla'; s.t = 0; } return; }
  const was = s.t; s.t += dt; const past = (t: number) => was < t && s.t >= t;
  if (s.step === 'cassetto') { if (past(0.9)) { pay(); w.notices.push({ kind: 'soldi', text: '' }); } if (s.t >= DRAWER) { s.step = 'paranco'; s.t = 0; w.notices.push({ kind: 'argano', text: '' }); } }
  else if (s.step === 'paranco') { if (past(THUD)) { load(); w.car.vy -= 1.5; w.car.vp += 0.5; } if (s.t >= HOIST) { s.step = 'fatto'; s.t = 0; } }
  else if (s.t >= BYE) closeShop(w);
}
