import { NAMES, business } from './business';
import { ROAD, town } from './city';
import { hunter } from './fence';
import { target, wanted } from './job';
import { HOOKED } from './missions';
import { AROUND, col, createNav, cx, cz, FAR, mark, row, spread, WALLED } from './nav';
import { NOWHERE } from './prologue';
import { charred } from './tow';
import type { World } from './world';

/** Dove si sta andando. Una meta sola alla volta: la decide il lavoro in corso, o chi guida se non ne ha. */
export interface Heading { x: number; z: number; letter: string; name: string; /** Se si muove niente fumogeno: sarebbe una condanna. */ moving: boolean }
/** A questa distanza si è arrivati. */
const THERE = 9;

const place = (p: { x: number; z: number }, letter: string, name: string, moving = false): Heading => ({ x: p.x, z: p.z, letter, name, moving });
const boss = (w: World): Heading => place(w.chaser.body, hunter(w.job).letter, hunter(w.job).name, true);

/** I posti che si possono scegliere dal telefono, a mani vuote. */
export function picks(w: World): Heading[] {
  const { job: j, city: c } = w, k = business(j); if (j.prologue || !j.boom) return [];
  return [place(j.shop.bay, 'I', 'Ines'), place(j.garage.bay, 'O', 'Officina Bielle'), place({ x: c.home.x, z: c.home.z - 3 }, 'G', j.home ? 'il tuo garage' : 'garage in vendita'), place(j.bank.bay, 'B', 'Banca Mezzavita'), boss(w), ...(k ? [place(c.wash, NAMES[k].letter, NAMES[k].name)] : []),
    place({ x: c.exit.x - 5, z: c.exit.z }, 'U', 'varco est'), ...(c.entry && j.city ? [place({ x: c.entry.x + 3, z: c.entry.z }, 'V', `varco per ${town(j.city - 1)}`)] : [])];
}
/** La meta imposta da quello che si sta facendo. */
export function duty(w: World): Heading | null {
  const j = w.job, c = j.contract; if (j.prologue) return place(NOWHERE, 'P', NOWHERE.street); if (j.drop >= 0) return null;
  const to = target(j), home = place({ x: w.city.home.x, z: w.city.home.z - 3 }, 'G', 'il tuo garage'), vet = place(w.desk, 'O', 'Officina Bielle'); if (to) return place(to, 'P', to.name);
  if (j.phase === 'fuga') return null; if (j.tow) return place(j.garage.bay, 'O', 'Officina Bielle');
  if (c && HOOKED(c.kind)) { if (c.stage === 'consegna') return j.home ? home : boss(w); if (j.ride !== 'fuori') return j.home ? home : vet; }
  if (c?.kind === 'ordine' && c.stage === 'consegna') return boss(w);
  if (c?.kind === 'carro') return boss(w);
  if (c?.kind === 'rientro' && c.stage === 'consegna') return place(w.city.wash, NAMES.noleggio.letter, NAMES.noleggio.name);
  if (charred(w)) return vet;
  const d = c ? wanted(w) : null; if (d && d.x > -300) return place(d, 'D', 'la D', true);
  const got = (k: 'batteria' | 'carburatore') => j.have[k] || j.mounted[k]; return !j.runs && got('batteria') && got('carburatore') ? place(w.heap.body, 'R', 'il rottame') : null;
}
export function heading(w: World): Heading | null { return duty(w) ?? (w.job.phase === 'fuga' ? null : picks(w).find((p) => p.letter === w.job.pin) ?? null); }
/** Scorre le mete, in avanti o all'indietro: dopo l'ultima non se ne ha nessuna. */
export function choose(w: World, d: 1 | -1): void { const l = ['', ...picks(w).map((p) => p.letter)], i = Math.max(0, l.indexOf(w.job.pin)); w.job.pin = l[(i + d + l.length) % l.length]!; }

/** Navigatore: la via più breve per strada, con i metri che mancano. */
export function createGuide(w: World) {
  const nav = createNav(w), { W, H } = nav, { roads } = w.city, street = Uint8Array.from(nav.fixed, (v, k) => (v === WALLED ? v : v * (!roads || (roads(cx(nav, k), cz(nav, k))?.d ?? 99) <= ROAD ? 1 : 4)));
  let at: Heading | null = null, asked = -9, walked = -9, seen = 0, path: [number, number][] = [], left = 0;
  const cell = (x: number, z: number): number => row(nav, z) * W + col(nav, x);
  /** La casella buona più vicina: un ingresso sta spesso addosso a un muro. */
  const nearest = (x: number, z: number, good: (k: number) => boolean): number => {
    const i0 = col(nav, x), j0 = row(nav, z); let best = -1, d = Infinity;
    for (let r = 0; r < 12 && best < 0; r++) for (let j = Math.max(0, j0 - r); j <= Math.min(H - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(W - 1, i0 + r); i++) { const k = j * W + i, q = Math.hypot(i - i0, j - j0); if (q < d && good(k)) { d = q; best = k; } }
    return best;
  };
  function flood(h: Heading): void {
    nav.cost.set(street); for (const b of w.loose) { mark(nav, nav.cost, b, 2.4, 6); mark(nav, nav.cost, b, 1, 40); }
    if (w.job.hole) mark(nav, nav.cost, { ...w.heap.body, ...w.job.hole, radius: 4 }, 2, 40);
    const s = nearest(h.x, h.z, (k) => nav.cost[k] !== WALLED); if (s < 0) nav.field.fill(FAR); else spread(nav, s);
  }
  function walk(h: Heading): void {
    const { x, z } = w.car.body, raw: [number, number][] = [[x, z]]; let k = cell(x, z); if (nav.field[k] === FAR) k = nearest(x, z, (q) => nav.field[q] !== FAR);
    for (let s = 0; k >= 0 && s < 900; s++) { raw.push([cx(nav, k), cz(nav, k)]); let best = k; const i = k % W, j = (k - i) / W; for (const [di, dj] of AROUND) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue; const q = b * W + a; if (nav.field[q]! < nav.field[best]!) best = q; } if (best === k) break; k = best; }
    raw.push([h.x, h.z]);
    // le caselle vanno a scalini: una strada no
    for (let n = 0; n < 4; n++) for (let i = 1, was = raw[0]!; i < raw.length - 1; i++) { const [a, b] = raw[i]!, [c, d] = raw[i + 1]!, p = was; was = raw[i]!; raw[i] = [(p[0] + 2 * a + c) / 4, (p[1] + 2 * b + d) / 4]; }
    path = raw; left = raw.reduce((s, [a, b], i) => (i ? s + Math.hypot(a - raw[i - 1]![0], b - raw[i - 1]![1]) : 0), 0);
  }
  return {
    get to(): Heading | null { return at; }, get path(): readonly [number, number][] { return path; },
    /** Metri di strada che mancano, a decine: di più sarebbe millantare. */
    get left(): number { return left < 100 ? Math.max(5, Math.round(left / 5) * 5) : Math.round(left / 10) * 10; },
    /** Si può chiamare a ogni fotogramma: rifà i conti solo quando serve. */
    update(): void {
      const h = heading(w), now = w.time, { x, z } = w.car.body; if (now < seen) asked = walked = -9; seen = now;
      if (!h) { at = null; path = []; left = 0; return; }
      if (w.job.pin && h.letter === w.job.pin && !duty(w) && Math.hypot(h.x - x, h.z - z) < THERE) { w.job.pin = ''; at = null; path = []; return; }
      const other = !at || at.letter !== h.letter || (!h.moving && (at.x !== h.x || at.z !== h.z)); at = h;
      if (other || now - asked > (h.moving ? 1 : 5)) { asked = now; walked = -9; flood(h); } if (now - walked > 0.2) { walked = now; walk(h); }
    },
  };
}
export type Guide = ReturnType<typeof createGuide>;
