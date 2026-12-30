import type { Controls } from './car';
import { NX, NZ, PITCH_X, PITCH_Z, ROAD } from './city';
import { clamp, wrap } from './math';
import { chaseControls, createNav, freeSpot, sees, type Nav } from './nav';
import type { World } from './world';

/** Il colpo del prologo: un'auto si incolla dietro, spara un gancio alla cassa, sorpassa e sparisce. Riesce sempre. */
export interface Raid {
  /** Dietro, gancio in volo, cavo teso durante il sorpasso, fuga. */
  phase: 'attesa' | 'dietro' | 'gancio' | 'teso' | 'fuga' | 'finita';
  /** Secondi nella fase, dall'inizio, e da quando è abbastanza vicina. */
  t: number; total: number; close: number; /** Secondi passati bloccata durante il sorpasso. */ since: number; /** Asse del sorpasso: la strada, non il muso di chi viene sorpassato. */ axis: number;
  nav: Nav | null; side: number; away: { x: number; z: number } | null;
}
export const createRaid = (): Raid => ({ phase: 'attesa', t: 0, total: 0, close: 0, since: 0, axis: 0, nav: null, side: -1, away: null });
/** Durata del volo del gancio, in secondi. */
export const SHOT = 0.32;
/** Strada fatta, o secondi da fermi, prima che si facciano vivi. */
const AFTER = 45, PATIENCE = 45;
/** Oltre questo tempo si presentano a pochi metri, ovunque ci si sia infilati. */
const LATE = 26, AWAY = -400;

const local = (b: World['car']['body'], x: number, z: number): [number, number] => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z; return [c * dx - s * dz, s * dx + c * dz]; };
const go = (r: Raid, phase: Raid['phase']): void => { r.phase = phase; r.t = 0; };
const place = (w: World, x: number, z: number, yaw: number, v: number): void => { const p = freeSpot(w, x, z, yaw, 2.1, 0.88); Object.assign(w.mark.body, p, { vx: Math.cos(yaw) * v, vz: -Math.sin(yaw) * v, r: 0 }); Object.assign(w.mark, { y: w.ground(p.x, p.z), vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, steer: 0, speed: v }); };

/** Un punto della strada alle spalle di chi guida, fuori dalla sua vista. */
function behind(w: World, far: number): void {
  const b = w.hero.body, v = Math.hypot(b.vx, b.vz), course = v > 2 ? Math.atan2(-b.vz, b.vx) : b.yaw; let best = { s: -1e9, x: b.x, z: b.z };
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2; let x = b.x + Math.cos(a) * far, z = b.z - Math.sin(a) * far; const ix = clamp(Math.round(x / PITCH_X), 0, NX) * PITCH_X, iz = clamp(Math.round(z / PITCH_Z), 0, NZ) * PITCH_Z;
    if (Math.abs(x - ix) < Math.abs(z - iz)) { x = ix; z = clamp(z, 0, NZ * PITCH_Z); } else { z = iz; x = clamp(x, 0, NX * PITCH_X); }
    const d = Math.hypot(x - b.x, z - b.z); if (d < 16) continue;
    const s = -Math.cos(wrap(Math.atan2(-(z - b.z), x - b.x) - course)) * 20 - Math.abs(d - far) * 0.6 + (sees(w, x, z, b.x, b.z) ? 6 : 0); if (s > best.s) best = { s, x, z };
  }
  place(w, best.x, best.z, Math.atan2(-(b.z - best.z), b.x - best.x), v + 6);
}

const onRoad = (v: number, pitch: number): boolean => Math.abs(v - Math.round(v / pitch) * pitch) < ROAD - 1.7;
const free = (w: World, x: number, z: number): boolean => x > -2 && z > -2 && x < NX * PITCH_X + 2 && z < NZ * PITCH_Z + 2 && (onRoad(x, PITCH_X) || onRoad(z, PITCH_Z)) && w.ground(x, z) < 0.05 && !w.near(x, z).some((o) => Math.hypot(o.x - x, o.z - z) < 3) && !w.loose.some((o) => Math.hypot(o.x - x, o.z - z) < 3.5);
/** Dove finisce la cassa: tirata verso il gancio, su una strada libera, davanti agli occhi se si può. */
function landing(w: World, flight: number): { x: number; z: number } | null {
  const b = w.hero.body, m = w.mark.body, px = b.x + b.vx * flight, pz = b.z + b.vz * flight, a = Math.atan2(m.z - b.z, m.x - b.x), x0 = px + Math.cos(a) * 6.5, z0 = pz + Math.sin(a) * 6.5;
  for (let k = 0; k < 220; k++) { const r = Math.sqrt(k) * 1.1, t = k * 2.4, x = x0 + r * Math.cos(t), z = z0 + r * Math.sin(t); if (Math.hypot(x - px, z - pz) > 4 && free(w, x, z)) return { x, z }; }
  return null;
}

/** Verso dove si sorpassa: la direzione di marcia, o da fermi la strada da cui si arriva. */
function course(w: World): number {
  const me = w.hero.body, b = w.mark.body, v = me.vx * Math.cos(me.yaw) - me.vz * Math.sin(me.yaw); if (v > 3) return Math.atan2(-me.vz, me.vx); if (v < -1) return me.yaw;
  const a = Math.round(Math.atan2(-(me.z - b.z), me.x - b.x) / (Math.PI / 2)) * (Math.PI / 2); return Math.abs(wrap(a - me.yaw)) < 1.9 ? a : me.yaw;
}
/** Da che lato si passa: quello con più strada. A parità, dal finestrino di chi guida. */
function lane(w: World): number {
  const me = w.hero.body, c = Math.cos(w.raid.axis), s = Math.sin(w.raid.axis);
  const busy = (k: number): number => { let n = 0; for (let l = -4; l <= 14; l += 3) { const x = me.x + c * l + s * 3.4 * k, z = me.z - s * l + c * 3.4 * k; if (w.near(x, z).some((o) => { const [a, t] = local(o, x, z); return Math.abs(a) < o.hl + 1 && Math.abs(t) < o.hw + 1; }) || w.loose.some((o) => Math.hypot(o.x - x, o.z - z) < 2.6)) n++; } return n; };
  return busy(1) < busy(-1) ? 1 : -1;
}

/** Fa avanzare il colpo. Restituisce dove cade la cassa, nel momento in cui lascia il tetto. */
export function stepRaid(w: World, dt: number, flight: number, goal: { x: number; z: number }): { x: number; z: number } | null {
  const r = w.raid, j = w.job, me = w.hero.body, b = w.mark.body; if (r.phase === 'finita') return null; r.t += dt;
  if (r.phase === 'attesa') { if (!j.prologue || (j.driven < AFTER && r.t < PATIENCE)) return null; r.nav ??= createNav(w); r.total = 0; behind(w, 38); go(r, 'dietro'); return null; }
  r.total += dt; const d = Math.hypot(b.x - me.x, b.z - me.z), left = Math.hypot(goal.x - me.x, goal.z - me.z) - Math.hypot(me.vx, me.vz) * 1.6;
  if (r.phase === 'dietro') {
    const late = r.total > LATE; if (late && d > 15) { place(w, me.x - Math.cos(me.yaw) * 10, me.z + Math.sin(me.yaw) * 10, me.yaw, 0); r.t = 0; }
    // chi corre costringe a tirare da più lontano; a un passo dall'indirizzo si tira comunque
    const last = left < 45 && d < 60, reach = 15 + Math.max(0, r.total - 6) * 2.5; if (last) r.close = 1; r.close = last || (d < Math.min(34, reach) && (late || sees(w, b.x, b.z, me.x, me.z))) ? r.close + dt : Math.max(0, r.close - dt);
    if (r.close > 0.9) { r.axis = course(w); r.side = lane(w); r.since = 0; go(r, 'gancio'); w.notices.push({ kind: 'sparo', text: '' }); }
    else if (r.t > 6 && d > 24) { behind(w, 26); r.t = 0; }
    return null;
  }
  if (r.phase === 'gancio') { if (r.t >= SHOT) { go(r, 'teso'); w.notices.push({ kind: 'gancio', text: '' }); } return null; }
  if (r.phase === 'teso') {
    if (local({ ...me, yaw: r.axis }, b.x, b.z)[0] < -2) r.axis = course(w); const [l] = local({ ...me, yaw: r.axis }, b.x, b.z); if (l < -5 && r.since < 0.1) r.side = lane(w); if (l < 7.5 && r.t < 6 && left > 30) return null; const p = landing(w, flight); if (!p) return null;
    go(r, 'fuga'); w.notices.push({ kind: 'strappo', text: '' }); let best = -1e9;
    for (let i = 0; i <= NX; i++) for (let k = 0; k <= NZ; k++) { const x = i * PITCH_X, z = k * PITCH_Z, e = Math.hypot(x - b.x, z - b.z), [f] = local(b, x, z); if (e < 45) continue; const s = (f / e) * 40 + Math.min(70, Math.hypot(x - me.x, z - me.z)) - e * 0.2; if (s > best) { best = s; r.away = { x, z }; } }
    return p;
  }
  // spariti: quando nessuno li vede più, escono di scena
  if ((d > 45 && !sees(w, b.x, b.z, me.x, me.z)) || r.t > 30) { Object.assign(b, { x: AWAY, z: AWAY, vx: 0, vz: 0, r: 0 }); w.mark.speed = 0; go(r, 'finita'); }
  return null;
}

/** Comandi dei fratelli, con un motore che trova sempre i cavalli che servono. */
export function raidDrive(w: World, dt: number): Controls | null {
  const r = w.raid, b = w.mark.body, me = w.hero.body; if (r.phase === 'attesa' || r.phase === 'finita') return null;
  const c = Math.cos(me.yaw), s = Math.sin(me.yaw), v = me.vx * c - me.vz * s, d = Math.hypot(b.x - me.x, b.z - me.z); let aim = { x: me.x, z: me.z }, want = 26;
  if (r.phase === 'fuga') { aim = r.away!; want = r.t < 0.8 ? Math.max(10, v + 5) : 27; if (Math.hypot(aim.x - b.x, aim.z - b.z) < 12) { const x = clamp(Math.round(b.x / PITCH_X), 0, NX), z = clamp(Math.round(b.z / PITCH_Z), 0, NZ), o = [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]].filter(([i, k]) => i! >= 0 && k! >= 0 && i! <= NX && k! <= NZ).map(([i, k]) => ({ x: i! * PITCH_X, z: k! * PITCH_Z })); r.away = o.sort((p, q) => Math.hypot(q.x - me.x, q.z - me.z) - Math.hypot(p.x - me.x, p.z - me.z))[0]!; } }
  else if (r.phase === 'teso') {
    // sorpasso da gente del mestiere: si allarga, affianca e rientra senza toccare nessuno
    const c = Math.cos(r.axis), s = Math.sin(r.axis), v = me.vx * c - me.vz * s, [l] = local({ ...me, yaw: r.axis }, b.x, b.z), f = l < -1 ? Math.min(l + 6, 2) : l + 9, k = 3.3 * r.side; aim = { x: me.x + c * f + s * k, z: me.z - s * f + c * k }; want = Math.max(4.5, v + (l > 1 ? 3.5 : 6));
    r.since = w.mark.speed < 0.8 && r.t > 0.6 ? r.since + dt : Math.max(0, r.since - dt * 0.4); if (r.since > 0.5) { r.nav!.top = 9; return chaseControls(w, r.nav!, w.mark, { ...b, ...aim, vx: 0, vz: 0 }, false, dt); }
    const turn = wrap(Math.atan2(-(aim.z - b.z), aim.x - b.x) - b.yaw), fw = b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw), go = fw + clamp((want - fw) * 4, -18, 14) * dt, most = Math.min(2.4, Math.abs(go) * 0.45); b.yaw += clamp(turn * 5, -most, most) * dt; b.r = 0; b.vx = Math.cos(b.yaw) * go; b.vz = -Math.sin(b.yaw) * go; return { steer: clamp(-turn, -1, 1), gas: 0.6, brake: 0, handbrake: false };
  } else { const back = v < -1.5 ? -1 : 1; aim = { x: me.x - c * 11 * back, z: me.z + s * 11 * back }; want = Math.max(d > 17 ? 9 : 0, Math.abs(v) + clamp((d - 11.5) * 0.8, -7, 14)); if (d < 13 && Math.abs(v) < 1) want = 0; }
  r.nav!.top = Math.max(6.5, want); const k = chaseControls(w, r.nav!, w.mark, { ...b, ...aim, vx: 0, vz: 0 }, false, dt), f = b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw), limit = r.phase === 'fuga' ? 0 : clamp((want - f) * 3, -28, 14) * dt;
  if (k.gas > 0 || limit < 0) { b.vx += Math.cos(b.yaw) * limit; b.vz -= Math.sin(b.yaw) * limit; }
  if (want < 0.5) { r.nav!.stuck = 0; return { steer: 0, gas: 0, brake: f > 0.6 ? 1 : 0, handbrake: true }; }
  return k;
}
