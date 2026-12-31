import { borrowed } from './missions';
import { toLocal, type Body } from './body';
import { send } from './phone';
import { money, rate } from './trade';
import { listed } from './ward';
import type { World } from './world';

/** Il ritorno del fuoristrada esploso: pezzi grossi da comprare, poi da montare dove è saltato in aria. Zero manca, uno è in auto, due è montato. */
export type Bulk = 'motore' | 'ruote' | 'impianto';
export type Mule = Record<Bulk, number> & { /** Va in moto, senza tetto e con il gancio. */ fatto: boolean; /** Va, ma è ancora quello esploso: bruciato, lento, e senza gancio finché Bielle non lo sistema. */ rotto: boolean };
export const PART_LIST = ['motore', 'ruote', 'impianto'] as const;
export const BIG: Record<Bulk, { what: string; price: number; note: string }> = {
  motore: { what: 'Motore da trattore', price: 450, note: 'non corre, insiste' },
  ruote: { what: 'Quattro ruote da rimorchio', price: 250, note: 'tre uguali' },
  impianto: { what: 'Impianto da muletto', price: 150, note: 'compreso il cicalino' },
};
export const createMule = (): Mule => ({ motore: 0, ruote: 0, impianto: 0, fatto: false, rotto: false });

/** I resti ci sono ancora, e qualcuno si è accorto che sono già pagati. */
export const ruin = (w: World): boolean => w.job.boom && !w.job.city && !w.job.mule.fatto && w.hero.body.x > -300;
/** Alla guida del fuoristrada bruciato, tra la strada dov'è esploso e l'officina. */
export const charred = (w: World): boolean => w.job.mule.fatto && w.job.mule.rotto && w.car === w.hero && !borrowed(w.job.contract?.kind);
/** Quanto chiede Bielle per farne un'auto. Il gancio lo monta lei. */
export const revamp = (w: World): number => 400 * rate(w.job);
export function renew(w: World): void {
  const j = w.job, n = revamp(w), from = j.cash >= n ? 'cash' : 'account'; if (!charred(w) || j[from] < n) return; j[from] -= n; j.mule.rotto = false;
  w.notices.push({ kind: 'argano', text: `Meno ${money(n)}${from === 'account' ? ' dal conto' : ''}. Spento, raddrizzato e col gancio dietro. La puzza è di serie.` });
  send(w, 'Dott.ssa Bielle', 'Dietro ti ho lasciato un gancio. Mettiti col sedere vicino a una carcassa, e portamela. La compro, o la rimettiamo in vendita: riparata, o solo truccata.', 6);
}
/** Alla guida del fuoristrada recuperato: solo lui ha il gancio. */
export const muling = (w: World): boolean => w.job.mule.fatto && !w.job.mule.rotto && w.car === w.hero && !borrowed(w.job.contract?.kind);

export interface Tow { body: Body; /** Quale capo della carcassa è agganciato. */ end: 1 | -1; /** Cavo ancora da recuperare, m. */ slack: number; from: { x: number; z: number } }
/** Attacco dietro il fuoristrada, lunghezza della barra, portata del gancio. */
const HITCH = -2.35, BAR = 1.05, REACH = 3.2;
/** Freno delle gomme a terra: fisso, e quanto cresce con la velocità; tenuta di lato. */
const FLAT = 0.9, DRAG = 0.1, GRIP = 5.5;
const point = (b: Body, l: number): [number, number] => [b.x + Math.cos(b.yaw) * l, b.z - Math.sin(b.yaw) * l];

/** La carcassa a portata di gancio, dietro l'auto. */
export function hookable(w: World): Omit<Tow, 'from'> | null {
  if (!muling(w) || w.job.tow || w.car.speed > 2.5) return null; const [x, z] = point(w.car.body, HITCH); let best: Omit<Tow, 'from'> | null = null;
  for (const body of w.city.wrecks) if (!listed(w, body) && Math.abs(body.x - x) < 9 && Math.abs(body.z - z) < 9 && toLocal(w.car.body, body.x, body.z)[0] < HITCH) for (const end of [1, -1] as const) { const [px, pz] = point(body, end * (body.hl + BAR)), slack = Math.hypot(px - x, pz - z); if (slack < (best?.slack ?? REACH)) best = { body, end, slack }; }
  return best;
}
export function hook(w: World): void { const t = hookable(w); if (!t) return; w.job.tow = { ...t, from: { x: t.body.x, z: t.body.z } }; w.notices.push({ kind: 'argano', text: 'Agganciata. Da qui in poi le curve le fate in due.' }); }
export function unhook(w: World, why = 'Sganciata. Resta lì: è la cosa che le riesce meglio.'): void { if (!w.job.tow) return; w.job.tow = null; w.notices.push({ kind: 'tonfo', text: why }); }

/** Attrito della carcassa al traino: rotola male in avanti, tiene di lato finché può, poi sbanda. */
export function trail(t: Tow, dt: number): void {
  const b = t.body, c = Math.cos(b.yaw), s = Math.sin(b.yaw), l = -t.end * 1.25, ox = c * l, oz = -s * l, vx = b.vx + b.r * oz, vz = b.vz - b.r * ox;
  const u = c * b.vx - s * b.vz, slow = Math.min(Math.abs(u), (FLAT + DRAG * Math.abs(u)) * dt) * Math.sign(u); b.vx -= c * slow; b.vz += s * slow;
  // spinta laterale sull'asse che striscia: sposta e raddrizza insieme
  const side = s * vx + c * vz, lx = oz * s - ox * c, k = Math.max(-GRIP * dt, Math.min(GRIP * dt, side / (1 + (lx * lx * b.invInertia) / b.invMass)));
  b.vx -= s * k; b.vz -= c * k; b.r -= (lx * k * b.invInertia) / b.invMass; b.r *= 1 - 0.6 * dt;
}
/** Perno tra auto e barra: un impulso uguale e contrario, in tutte le direzioni. Il primo tratto lo recupera l'argano. */
export function joint(w: World, dt: number): void {
  const t = w.job.tow; if (!t) return; const a = w.car.body, b = t.body; if (!muling(w)) { unhook(w); return; }
  const [ax, az] = point(a, HITCH), [bx, bz] = point(b, t.end * (b.hl + BAR)), ex = bx - ax, ez = bz - az, far = Math.hypot(ex, ez); if (far > t.slack + 0.9) { unhook(w, 'Il gancio ha mollato. Aveva le sue ragioni.'); return; }
  t.slack = Math.max(0, t.slack - 1.6 * dt); const pull = Math.min(t.slack > 0 ? 1.8 : 5, far * 14) / (far || 1);
  const ox = ax - a.x, oz = az - a.z, qx = bx - b.x, qz = bz - b.z, vx = b.vx + b.r * qz - a.vx - a.r * oz + ex * pull, vz = b.vz - b.r * qx - a.vz + a.r * ox + ez * pull;
  const m = a.invMass + b.invMass, xx = m + oz * oz * a.invInertia + qz * qz * b.invInertia, zz = m + ox * ox * a.invInertia + qx * qx * b.invInertia, xz = -oz * ox * a.invInertia - qz * qx * b.invInertia, det = xx * zz - xz * xz;
  const jx = (zz * vx - xz * vz) / det, jz = (xx * vz - xz * vx) / det;
  a.vx += jx * a.invMass; a.vz += jz * a.invMass; a.r += (oz * jx - ox * jz) * a.invInertia; b.vx -= jx * b.invMass; b.vz -= jz * b.invMass; b.r -= (qz * jx - qx * jz) * b.invInertia;
}

// ---------- da Bielle
/** Davanti all'officina con qualcosa attaccato dietro. */
export const unloading = (w: World): boolean => !!w.job.tow && w.car.speed < 2.5 && [w.car.body, w.job.tow.body].some((b) => Math.hypot(b.x - w.job.garage.bay.x, b.z - w.job.garage.bay.z) < 16 || Math.hypot(b.x - w.desk.x, b.z - w.desk.z) < 7);
/** Paga la distanza da cui arriva, non quella percorsa: girare in tondo non rende. Già svuotata vale poco più della metà. */
export function bounty(w: World): number { const { job: j } = w, t = j.tow; if (!t) return 0; const i = j.hulks.indexOf(t.body), k = i >= 0 && !j.stripped.includes(i) ? 1 : 0.6; return Math.round(((50 + 0.8 * Math.hypot(t.from.x - j.garage.bay.x, t.from.z - j.garage.bay.z)) * k * rate(j)) / 5) * 5; }

// ---------- dove è esploso
export function graft(w: World): void {
  const m = w.job.mule; let n = 0; for (const p of PART_LIST) if (m[p] === 1) { m[p] = 2; n++; } if (n) w.notices.push({ kind: 'pezzo', text: n > 1 ? 'Montati. Avanzano sei viti, come sempre.' : 'Montato. Avanzano due viti, come sempre.' });
}
/** Primo avviamento: si sale e si va. Il rottame aspetta in garage. `board` mette alla guida del fuoristrada. */
export function revive(w: World, board: () => void): void {
  const j = w.job; if (!ruin(w) || !PART_LIST.every((p) => j.mule[p] === 2)) return; j.mule.fatto = j.mule.rotto = true; j.ride = 'fuori'; j.fuel.hero = 0.6; board();
  w.notices.push({ kind: 'acceso', text: 'È vivo, più o meno. Fuma, va piano e il tetto lo hai segato via: portalo da Bielle prima che cambi idea.' });
  send(w, 'Mezzavita Flotta', 'Anomalia: un veicolo deceduto risulta in movimento. Ti preghiamo di non resuscitare i beni aziendali. Questo però lo hai pagato tu, quindi buon viaggio.', 5);
  send(w, 'Dott.ssa Bielle', `Vedo il fumo da qui. Portamelo in accettazione, davanti all’officina: per ${money(revamp(w))} torna un’auto. Così com’è, è una cremazione in corso.`, 14);
}
