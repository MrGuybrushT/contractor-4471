import { SHOT } from './raid';
import { round, contact } from './body';
import type { Controls } from './car';
import { ROAD } from './city';
import { crossroad, set, stow } from './missions';
import { chaseControls, createNav, sees, type Nav } from './nav';
import { along } from './plan';
import { muling } from './tow';
import { money, rate } from './trade';
import type { World } from './world';

/**
 * Il gancio degli Sbrega sul proprio fuoristrada, contro il pacco sul tetto di un altro corriere.
 * Un tasto lancia, il gancio prende da sé, e il pacco si strappa guidando: frenando o scartando di lato.
 * PROVA A SÉ: se piace diventa un pezzo da comprare, con i suoi lavori; se no questo file sparisce.
 */
export interface Claw {
  /** In canna, in volo, cavo teso, pacco a terra, pacco a bordo, in attesa di un altro corriere. */ phase: 'canna' | 'volo' | 'teso' | 'terra' | 'bordo' | 'attesa';
  /** Secondi nella fase; lunghezza del cavo; cinghie rimaste, da 1 a 0; forza sul cavo, da 0 a 1. */ t: number; rope: number; hold: number; pull: number;
  crate: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number };
  nav: Nav; way: { x: number; z: number } | null; /** Secondi senza vedersi, e secondi da fermi addosso. */ hidden: number; pinned: number; blind: number; /** Strappi riusciti. */ wins: number;
}
export const createClaw = (w: World): Claw => ({ phase: 'attesa', t: 5, rope: 0, hold: 1, pull: 0, crate: { x: -400, y: 0, z: -400, vx: 0, vy: 0, vz: 0, spin: 0 }, nav: createNav(w), way: null, hidden: 0, pinned: 0, blind: 0, wins: 0 });

/** Portata del lancio, durata del volo, allungamento che il cavo regge, forza massima (N), secondi di tiro pieno che servono alle cinghie. */
const REACH = 17, FLY = SHOT, STRETCH = 7, FORCE = 15000, STRAPS = 0.3;
const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const say = (w: World, kind: World['notices'][number]['kind'], text: string): void => { w.notices.push({ kind, text }); };
const go = (c: Claw, phase: Claw['phase']): void => { c.phase = phase; c.t = 0; };

/** Il corriere è a tiro: davanti o di fianco, e senza un palazzo in mezzo. */
export function ripe(w: World): boolean {
  const c = w.job.claw, a = w.car.body, b = w.mark.body; if (c?.phase !== 'canna' || !muling(w) || w.job.tow || w.job.phase === 'fuga') return false; const d = far(a, b);
  return d < REACH && (b.x - a.x) * Math.cos(a.yaw) - (b.z - a.z) * Math.sin(a.yaw) > -2.5 && sees(w, a.x, a.z, b.x, b.z);
}
/** Il tasto: lancia se c'è qualcuno a tiro, molla se il cavo è teso. Vero se è servito a qualcosa. */
export function fire(w: World): boolean {
  const c = w.job.claw; if (!c) return false; if (c.phase === 'teso') { go(c, 'canna'); say(w, 'tonfo', 'Mollato. Lui ringrazia, a modo suo.'); return true; }
  if (!ripe(w)) return false; go(c, 'volo'); say(w, 'sparo', ''); return true;
}
/** Un altro corriere, su una strada poco lontana ma non sotto gli occhi. */
function spawn(w: World, c: Claw): void {
  const me = w.car.body, l = along(w.city.plan!, 9).filter((p) => { const d = far(p, me); return d > 55 && d < 150 && !w.loose.some((o) => far(o, p) < 5) && !w.near(p.x, p.z).some((o) => contact(round(p.x, p.z, 2.4), o)); }); if (!l.length) return;
  const p = l[Math.floor(w.time * 7.3) % l.length]!; set(w, w.mark, p.x, p.z, p.yaw); Object.assign(c, { hold: 1, pull: 0, way: null, hidden: 0, pinned: 0, blind: 0 }); c.nav.next = c.nav.stuck = c.nav.back = 0; go(c, 'canna');
}
function done(w: World, c: Claw): void { stow(w, w.mark); go(c, 'attesa'); }

/** Un passo del gancio: cavo, cinghie, pacco. Il resto lo fa chi guida. */
export function stepClaw(w: World, dt: number): void {
  const c = w.job.claw; if (!c) return; const a = w.car.body, b = w.mark.body, k = c.crate; c.t += dt; if (w.job.contract?.stage === 'caccia' || w.job.contract?.kind === 'estinto' || !w.city.plan) return;
  if (c.phase === 'attesa') { if (c.t > 5) spawn(w, c); return; }
  if (c.phase === 'canna') { if (far(a, b) > 230) go(c, 'attesa'); return; }
  if (c.phase === 'volo') { if (c.t < FLY) return; c.rope = Math.max(5, far(a, b)); c.hold = 1; c.blind = 0; go(c, 'teso'); w.car.hit = Math.max(w.car.hit, 1.5); say(w, 'gancio', 'Preso! Frena o scarta di lato.'); c.way = null; return; }
  if (c.phase === 'teso') {
    const d = far(a, b), nx = (b.x - a.x) / (d || 1), nz = (b.z - a.z) / (d || 1), e = d - c.rope, v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; c.pull = 0; c.blind = sees(w, a.x, a.z, b.x, b.z) ? 0 : c.blind + dt;
    if (!muling(w) || e > STRETCH || c.blind > 0.7) { go(c, 'canna'); say(w, 'tonfo', c.blind > 0.7 ? 'Il cavo ha incontrato uno spigolo. Ha vinto lo spigolo.' : 'Il gancio ha mollato la presa.'); return; }
    if (e > 0) {
      // come una cinghia: molla più smorzatore, mai oltre la forza che le cinghie del pacco reggono
      const f = Math.max(0, Math.min(FORCE, 8000 * e + 2600 * v)); c.pull = f / FORCE; a.vx += nx * f * dt * a.invMass; a.vz += nz * f * dt * a.invMass; b.vx -= nx * f * dt * b.invMass; b.vz -= nz * f * dt * b.invMass;
      c.hold -= (Math.max(0, c.pull - 0.2) / 0.8) * (dt / STRAPS);
    }
    if (c.hold <= 0) {
      const fly = 0.95, x1 = b.x + (a.x + a.vx * fly - b.x) * 0.62, z1 = b.z + (a.z + a.vz * fly - b.z) * 0.62, on = w.city.roads!(x1, z1, 1e9)!, out = Math.max(0, on.d - ROAD + 2.4) / (on.d || 1); /* cade verso chi tira, ma in carreggiata: nei cortili non ci si passa */ Object.assign(k, { x: b.x - Math.cos(b.yaw) * 0.35, y: 2.3, z: b.z + Math.sin(b.yaw) * 0.35, vy: 3.6, vx: x1 + (on.x - x1) * out - b.x, vz: z1 + (on.z - z1) * out - b.z, spin: 0 }); c.wins++; go(c, 'terra'); w.car.hit = Math.max(w.car.hit, 3); say(w, 'strappo', 'Strappato! Raccoglilo e scappa, o lascialo lì.');
    }
    return;
  }
  if (c.phase === 'terra') {
    if (k.y > 0.24 || Math.hypot(k.vx, k.vz) > 0.05) {
      const x = k.x + k.vx * dt, z = k.z + k.vz * dt, wall = w.near(x, z).some((o) => o.top > 0.6 && contact(round(x, z, 0.4), o)); if (wall) { k.vx *= -0.3; k.vz *= -0.3; } else { k.x = x; k.z = z; }
      k.vy -= 9.81 * dt; k.y += k.vy * dt; k.spin += dt * Math.hypot(k.vx, k.vz) * 0.8; const g = w.ground(k.x, k.z) + 0.23; if (k.y < g) { if (k.vy < -2.5) say(w, 'tonfo', ''); k.y = g; k.vy = k.vy < -1.5 ? -k.vy * 0.3 : 0; const f = Math.exp(-3.5 * dt * 8); k.vx *= f; k.vz *= f; }
    }
    if (far(a, k) < 3.4 && w.car.speed < 9 && c.t > 0.5 && muling(w)) { k.x = -400; Object.assign(c, { hidden: 0, pinned: 0 }); c.nav.next = 0; go(c, 'bordo'); say(w, 'fuga', 'A bordo. Lui si è fermato, e ha fatto inversione. Vai!'); return; }
    // lasciato lì, fa quello che sanno fare le casse di Mezzavita
    if (far(a, k) > 42 && c.t > 2) { w.job.hole = { x: Math.round(k.x * 100) / 100, z: Math.round(k.z * 100) / 100 }; k.x = -400; say(w, 'crollo', 'Alle tue spalle una strada in meno, e un Collaboratore in meno. Questa l’hai già vista, dall’altro lato.'); done(w, c); }
    return;
  }
  // a bordo: chi lo portava lo rivuole
  const d = far(a, b), seen = d < 70 && sees(w, a.x, a.z, b.x, b.z); c.hidden = seen || d < 14 ? Math.max(0, c.hidden - dt * 1.5) : c.hidden + dt; c.pinned = d < 5.5 && w.car.speed < 2.5 ? c.pinned + dt : Math.max(0, c.pinned - dt * 2);
  if (c.hidden > CLEAR || c.t > 60) { const v = 170 * rate(w.job); w.job.cash += v; say(w, 'seminato', `Seminato in ${c.t.toFixed(0)} secondi. Il pacco vale ${money(v)}, e il suo licenziamento niente.`); done(w, c); }
  else if (c.pinned > 2.5) { say(w, 'preso', 'Si è ripreso il pacco. Tra colleghi ci si intende.'); done(w, c); }
}
const CLEAR = 3;
/** Comandi del corriere: a spasso, in fuga col gancio addosso, o dietro a chi l'ha derubato. */
export function clawDrive(w: World, dt: number): Controls | null {
  const c = w.job.claw; if (!c || c.phase === 'attesa') return null; const b = w.mark.body, me = w.car.body;
  if (c.phase === 'bordo') { if (c.t < 2) return { steer: 0, gas: 0, brake: w.mark.speed > 1 ? 1 : 0, handbrake: true }; c.nav.top = 17.5; return chaseControls(w, c.nav, w.mark, me, false, dt); }
  if (c.phase === 'terra' && c.t > 1.5) { const f = b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw); return { steer: 0, gas: 0, brake: f > 0.6 ? 0.7 : 0, handbrake: f <= 0.6 }; }
  const calm = c.phase === 'canna'; c.nav.top = calm ? 11 : 17;
  if (!c.way || far(b, c.way) < 10) { const l = [0, 1, 2, 3, 4].map((i) => crossroad(w, b, 45, w.time * 13 + i * 7 + b.x)); c.way = calm ? l[0]! : l.sort((p, q) => far(q, me) - far(p, me))[0]!; }
  return chaseControls(w, c.nav, w.mark, { ...b, ...c.way, vx: 0, vz: 0 }, false, dt);
}
/** Che cosa mostra la barra in basso. */
export function strain(w: World): { text: string; value: number; bad: boolean } | null {
  const c = w.job.claw; if (c?.phase === 'teso') return { text: c.pull > 0.25 ? 'Le cinghie cedono!' : 'Tira: frena o scarta', value: c.hold, bad: c.pull > 0.25 };
  return c?.phase === 'bordo' ? { text: c.pinned > 0.3 ? 'Ti sta bloccando' : c.hidden > 0.2 ? 'Non ti vede' : 'Ti vede', value: c.pinned > 0.3 ? c.pinned / 2.5 : c.hidden / CLEAR, bad: c.pinned > 0.3 } : null;
}
