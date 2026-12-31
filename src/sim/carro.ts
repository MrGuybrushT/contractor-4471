import { type CarSpec, type Controls, OFFROADER, SEDAN } from './car';
import { dark } from './clock';
import type { Job } from './job';
import { crossroad, MARCH, set, stow } from './missions';
import { chaseControls, sees } from './nav';
import { along } from './plan';
import { rate } from './trade';
import type { World } from './world';

/** Il carro funebre che presta il Cavaliere: tre carichi chiusi dentro, le botte non li toccano, e nessuno ferma un funerale. Finché va piano. */
export const HEARSE: CarSpec = { ...SEDAN, mass: 1950, wheelbase: 2.7, power: 190_000, pull: 13_000, brake: 11_500, gripFront: 14.6, gripRear: 14.4 };
export const LOADS = 3;
/** Quanto vale un carico: la consegna di un pacco qualunque, un po' meglio. */
export const freight = (j: Job): number => 120 * rate(j);
export const hearsing = (w: World): boolean => w.job.contract?.kind === 'carro' && w.car === w.hero;
/** Le auto in prestito non pesano come il fuoristrada. */
export const lent = (w: World): CarSpec => (w.job.contract?.kind === 'carro' ? HEARSE : OFFROADER);

/** Copertura da 0 a 1; secondi prima che passi un controllo; vero se in questo momento qualcuno guarda. */
export interface Cover { left: number; wait: number; seen: boolean }
export const createCover = (): Cover => ({ left: 1, wait: 8, seen: false });
/** Distanza a cui si nota un funerale che corre, di giorno; secondi di corsa a vista che bastano; quanto ci mette a tornare normale. Di notte un funerale è strano anche da fermo. */
const EYES = 52, PATIENCE = 2.4, NIGHTLY = 11, FORGET = 30;
const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Un controllo di Mezzavita gira per il quartiere e guarda. Vero quando la copertura salta. */
export function stepCover(w: World, q: Cover, dt: number): boolean {
  const j = w.job, m = w.mark, b = w.car.body; q.seen = false; if (j.phase !== 'calma') { q.wait = 16; return false; }
  if (m.body.x < -300) {
    if ((q.wait -= dt) > 0) { q.left = Math.min(1, q.left + dt / FORGET); return false; } q.wait = 1;
    const l = along(w.city.plan!, 9).filter((p) => { const d = far(p, b); return d > 60 && d < 130 && !sees(w, p.x, p.z, b.x, b.z) && !w.loose.some((o) => far(o, p) < 5); }), p = l[Math.floor(w.time * 7.3) % l.length]; if (!p) return false;
    set(w, m, p.x, p.z, p.yaw); Object.assign(w.mission, { way: null, stuck: 0 }); w.mission.nav.next = w.mission.nav.stuck = w.mission.nav.back = 0; return false;
  }
  const d = far(m.body, b); if (d > 170) { stow(w, m); q.wait = 2; return false; }
  q.seen = d < EYES && sees(w, m.body.x, m.body.z, b.x, b.z); const haste = Math.max(0, w.car.speed - MARCH - 0.5), odd = q.seen ? (haste ? 0.35 + Math.min(1.25, haste / 6) : 0) / PATIENCE + (dark(j) > 0.6 ? 1 / NIGHTLY : 0) : 0;
  q.left = Math.max(0, Math.min(1, q.left + (odd ? -odd : 1 / FORGET) * dt)); return q.left <= 0;
}
/** Passeggia dove passa chi guida: un controllo che non incontra nessuno non controlla niente. */
export function coverDrive(w: World, dt: number): Controls | null {
  const m = w.mission, b = w.mark.body; if (w.job.contract?.kind !== 'carro' || b.x < -300) return null; m.nav.top = 11;
  if (!m.way || far(b, m.way) < 9) { const l = [0, 1, 2, 3, 4].map((i) => crossroad(w, b, 35, w.time * 13 + i * 7 + b.x)); m.way = l.sort((p, q) => far(p, w.car.body) - far(q, w.car.body))[Math.floor(w.time) % 2]!; }
  m.stuck = w.mark.speed < 1 ? m.stuck + dt : 0; if (m.stuck > 9 && far(b, w.car.body) > 30) { stow(w, w.mark); w.mission.cover.wait = 1; return null; }
  return chaseControls(w, m.nav, w.mark, { ...b, ...m.way, vx: 0, vz: 0 }, false, dt);
}
