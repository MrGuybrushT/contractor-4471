import { box, contact, type Body } from './body';
import { ROAD } from './city';
import { sees } from './nav';
import { send } from './phone';
import { along } from './plan';
import { bounty } from './tow';
import { money, rate, repute } from './trade';
import type { World } from './world';

/** Le carcasse da Bielle: si riparano tutte o solo fuori, si rivendono col cartello, e quelle solo truccate tornano a galla. */
export interface Stall { /** Indice del relitto. */ i: number; /** Riparata davvero, o soltanto riverniciata. */ how: 'sana' | 'trucco'; price: number; /** Secondi prima che si faccia vivo qualcuno. */ left: number }
export interface Ward {
  /** L'auto esposta col cartello, una alla volta. */ stall: Stall | null; /** Incassi che aspettano da Bielle. */ drawer: number;
  /** Auto truccate già vendute: relitto e secondi prima che il cliente ci arrivi da solo. */ curses: [number, number][];
  /** Auto truccate morte per strada, da riprendere. */ dead: number[];
  /** Carcasse portate via, e da quanti secondi. */ gone: [number, number][]; /** Auto di altri corrieri rovinati, comparse al loro posto: relitto e matricola. */ fresh: [number, number][];
}
export const createWard = (): Ward => ({ stall: null, drawer: 0, curses: [], dead: [], gone: [], fresh: [] });

/** Costo di motore, ruote, batteria e lamiere, contro quello di stucco e vernice; quanto vale in più l'auto finita. */
const REAL = 120, PAINT = 30, MARKUP = 1.6;
/** Secondi tra una carcassa portata via e un'altra al suo posto, e distanza da cui non la si vede spuntare. */
export const AGAIN = 420;
const HIDDEN = 75;
const five = (n: number): number => Math.round(n / 5) * 5;
export const cost = (w: World, how: Stall['how']): number => (how === 'sana' ? REAL : PAINT) * rate(w.job);
/** Fuori sono identiche, quindi si vendono allo stesso prezzo: la differenza la fa chi spende per l'interno. */
export const price = (w: World): number => five(bounty(w) * MARKUP + REAL * rate(w.job));
const roll = (n: number): number => { const s = Math.sin(n * 57.3 + 2.7) * 43758.5453; return s - Math.floor(s); };
const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

export interface Place { x: number; z: number; yaw: number }
/** Un posto lungo il marciapiede, libero e fuori dai piedi. Quello che preferisce chi chiama sta in `score`, più basso meglio è. */
export function kerb(w: World, score: (p: Place) => number, only: (p: Place) => boolean): Place | null {
  const { city: c, job: j } = w, lanes = [c.garage, c.home, c.wash, c.exit, j.shop.bay, j.bank.bay, ...(c.entry ? [c.entry] : []), j.places.attilio, j.places.heap]; let best: Place | null = null, low = Infinity; if (!c.plan) return null;
  for (const o of along(c.plan!, 3, 11)) for (const s of [-1, 1]) {
    const d = (ROAD - 1.05) * s, p = { x: o.x + Math.sin(o.yaw) * d, z: o.z + Math.cos(o.yaw) * d, yaw: o.yaw }; if (!only(p)) continue; const v = score(p); if (v >= low) continue;
    const b = box(p.x, p.z, 3.4, 1.15, p.yaw, 1.4); if (lanes.some((q) => far(q, p) < 10.5) || j.stops.some((q) => far(q, p) < 7) || c.lamps.some((l) => far(l, p) < 2.6) || w.props.some((q) => far(q, p) < 2.6) || w.near(p.x, p.z).some((q) => contact(b, q)) || w.loose.some((q) => far(q, p) < 9 && contact(b, q))) continue;
    if ((c.roads!(p.x, p.z, 1e9)?.d ?? 0) < ROAD - 1.3) continue; // vicino a un incrocio starebbe in mezzo a un'altra via
    best = p; low = v;
  }
  return best;
}
/** L'accettazione: un rettangolo dipinto in strada davanti alla serranda. Ci si ferma lì, all'argano pensa Bielle. */
export function findDesk(w: World): Place {
  const { garage: g } = w.city, n = w.city.roads?.(g.x, g.z - 4, 1e9) ?? { x: g.x, z: g.z - 9, yaw: 0 }, dx = g.x - n.x, dz = g.z - 4 - n.z, s = Math.sin(n.yaw) * dx + Math.cos(n.yaw) * dz > 0 ? 1 : -1, d = (ROAD - 2.1) * s; return { x: n.x + Math.sin(n.yaw) * d, z: n.z + Math.cos(n.yaw) * d, yaw: n.yaw };
}
/** Fermi in accettazione. */
export const admitted = (w: World): boolean => w.car.speed < 2.5 && far(w.car.body, w.desk) < 4.8;
/** L'auto che non si usa è rimasta in un altro quartiere: va trasportata, e da lì in poi sta qui. */
export const elsewhere = (w: World): boolean => w.job.kennel !== w.job.city;
/** Degenza dell'auto che non si usa: poco, ma ogni volta, e il doppio se c'è da portarla da un altro quartiere. Nel garage di proprietà è sempre gratis, ed è il motivo per comprarlo. */
export const keep = (w: World): number => 20 * rate(w.job) * (elsewhere(w) ? 2 : 1);
/** Cambia auto da Bielle, dai contanti o dal conto. */
export function lodge(w: World, swap: () => void): void {
  const j = w.job, n = keep(w), far = elsewhere(w), from = j.cash >= n ? 'cash' : 'account'; if (!j.mule.fatto || j.contract || j.tow || j[from] < n) return; j[from] -= n; swap();
  w.notices.push({ kind: 'soldi', text: `${far ? 'Trasporto in ambulanza' : 'Degenza'}: ${money(n)}${from === 'account' ? ' dal conto' : ''}. ${far ? 'Ha dormito tutto il viaggio. Adesso sta qui.' : 'Ha mangiato. Olio, soprattutto.'}` });
}
/** Dove si espongono le auto in vendita: il posto libero più vicino all'officina. */
export const findStand = (w: World): Place => kerb(w, (p) => far(p, w.job.garage.bay), (p) => far(p, w.desk) > 8.6) ?? { ...w.job.garage.bay, z: w.job.garage.bay.z - 12, yaw: 0 };

const put = (b: Body, p: Place): void => { Object.assign(b, { x: p.x, z: p.z, yaw: p.yaw, vx: 0, vz: 0, r: 0 }); };
/** Fuori scena, ognuna al suo posto. */
export const vanish = (w: World, i: number): void => put(w.city.wrecks[i]!, { x: -420 - i * 6, z: -420, yaw: 0 });
const leave = (w: World, i: number): void => { const j = w.job.ward; claim(w, i); j.gone.push([i, 0]); };
const claim = (w: World, i: number): void => { const j = w.job.ward; j.dead = j.dead.filter((k) => k !== i); j.fresh = j.fresh.filter(([k]) => k !== i); };

/** Sgancia la carcassa e la lascia a Bielle, che la paga subito e ne fa quello che vuole. */
export function sellHulk(w: World): void {
  const j = w.job, t = j.tow; if (!t) return; const n = bounty(w), i = w.city.wrecks.indexOf(t.body); j.tow = null; j.cash += n; empty(w, t.body); vanish(w, i); leave(w, i);
  w.notices.push({ kind: 'soldi', text: `Ricoverata. +${money(n)}. Prognosi riservata, anche a lei.` });
}
const empty = (w: World, b: Body): void => { const j = w.job, i = j.hulks.indexOf(b); if (i >= 0 && !j.stripped.includes(i)) j.stripped.push(i); };
/** Riparata tutta o solo fuori: in entrambi i casi un minuto dopo è in strada, lucida, col cartello. */
export function restoreHulk(w: World, how: Stall['how']): void {
  const j = w.job, t = j.tow, n = cost(w, how); if (!t || j.ward.stall || j.cash < n) return; const i = w.city.wrecks.indexOf(t.body), v = price(w); j.cash -= n; j.tow = null; empty(w, t.body); claim(w, i);
  put(t.body, w.stand); j.ward.stall = { i, how, price: v, left: 50 + 40 * roll(w.time) };
  w.notices.push({ kind: 'argano', text: how === 'sana' ? 'Motore, ruote, batteria. È tornata tra noi, e può restarci.' : 'Stucco, vernice e una preghiera. Non aprire il cofano, si emoziona.' });
}

const THANKS = ['Parte al primo colpo. Ho chiamato mia moglie, si è commossa anche lei.', 'Va benissimo. Ho controllato sotto e c’era davvero un motore. Non ci sono abituato.', 'L’ho fatta vedere al meccanico. Ha pianto: non c’era niente da rubarmi.'];
const DUPED = ['Bellissima! Quasi mi dispiace accenderla.', 'Che vernice! Il motore lo provo a casa, con calma.', 'Fa un rumorino, ma il tizio del cartello ha detto che è il carattere.'];
/** Un passo del commercio di auto resuscitate. Tutto si muove solo quando nessuno guarda. */
export function stepWard(w: World, dt: number, chase: (at: Place) => void): void {
  const j = w.job, h = j.ward, b = w.car.body, s = h.stall; if (j.prologue) return;
  if (h.drawer && w.car.speed < 9 && Math.min(far(b, j.garage.bay), far(b, w.stand)) < 13) { const n = h.drawer; h.drawer = 0; j.cash += n; w.notices.push({ kind: 'soldi', text: `Bielle ti allunga la busta. +${money(n)}.` }); }
  if (s && (s.left = Math.max(0, s.left - dt)) === 0) {
    const o = w.city.wrecks[s.i]!, d = far(o, b); if (d > HIDDEN || (d > 28 && !sees(w, o.x, o.z, b.x, b.z))) {
      h.stall = null; h.drawer += s.price; vanish(w, s.i); const l = s.how === 'sana' ? THANKS : DUPED; send(w, 'Il nuovo proprietario', l[Math.floor(roll(w.time + 1) * l.length)]!, 4);
      send(w, 'Dott.ssa Bielle', `Venduta. ${money(s.price)} in contanti, nel cassetto degli organi. Passa quando vuoi.`, 1); repute(w, s.how === 'sana' ? 1 : -1);
      if (s.how === 'sana') h.gone.push([s.i, 0]); else h.curses.push([s.i, 120 + 90 * roll(w.time + 2)]);
    }
  }
  // il karma: arriva quando non si ha altro da fare, e uno alla volta
  for (const c of h.curses) c[1] = Math.max(0, c[1] - dt);
  if (j.phase === 'calma' && !j.serve && !j.crank && !j.tow && !j.contract && j.runs && j.boom && w.raid.phase !== 'fuga') {
    const c = h.curses.find((q) => !q[1]), at = c && kerb(w, (p) => Math.abs(far(p, b) - 70), (p) => { const d = far(p, b); return d > 48 && d < 130 && far(p, w.stand) > 20 && !sees(w, p.x, p.z, b.x, b.z); });
    if (c && at) {
      h.curses = h.curses.filter((q) => q !== c); h.dead.push(c[0]); put(w.city.wrecks[c[0]]!, at);
      send(w, 'Il cliente, a piedi', 'L’auto che mi hai venduto è morta. Davanti a mia madre. Ne ho presa in prestito un’altra: arrivo.', 0.5); chase(at);
    }
  }
  // per ogni carcassa portata via un altro corriere si rovina, prima o poi: mai più di quante ce n'erano, mai sotto gli occhi
  for (const g of h.gone) g[1] += dt;
  const g = h.gone.find((q) => q[1] >= AGAIN); if (g) { const y = w.yards[g[0]]!; if (far(y, b) > HIDDEN && !w.loose.some((o) => far(o, y) < 4.6) && far(w.heap.body, y) > 5 && far(w.hero.body, y) > 5) { h.gone = h.gone.filter((q) => q !== g); put(w.city.wrecks[g[0]]!, y); const n = 4400 + Math.floor(70 * roll(w.time)), at = w.city.roads!(y.x, y.z, 1e9)!.street.name; h.fresh.push([g[0], n]); send(w, 'Mezzavita Risorse Umane', `Il Collaboratore ${n} ha concluso il suo percorso con noi.${at ? ` Il veicolo è in ${at}.` : ''} Non risponde, ma non rispondeva neanche prima.`, 0); } else g[1] -= 5; }
}
/** Relitti che non si agganciano: quello esposto ha già un cartello. */
export const listed = (w: World, b: Body): boolean => { const s = w.job.ward.stall; return !!s && w.city.wrecks[s.i] === b; };
/** Un salvataggio col commercio in ordine. */
export function sound(q: unknown, wrecks: number): boolean {
  const h = q as Ward, ok = (i: unknown): boolean => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < wrecks, num = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e12, pairs = (l: unknown): boolean => Array.isArray(l) && l.every((p) => Array.isArray(p) && p.length === 2 && ok(p[0]) && num(p[1]));
  return !!h && (h.stall === null || (typeof h.stall === 'object' && ok(h.stall.i) && ['sana', 'trucco'].includes(h.stall.how) && num(h.stall.price) && num(h.stall.left))) && num(h.drawer) && pairs(h.curses) && pairs(h.gone) && pairs(h.fresh) && Array.isArray(h.dead) && h.dead.every(ok);
}
