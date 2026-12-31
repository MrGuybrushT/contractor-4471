import type { Car } from './car';
import { CYCLE } from './clock';
import { sound } from './ward';
import { sound as agreed } from './patto';
import { CITIES, seedOf } from './city';
import { setGate } from './exit';
import { refit } from './job';
import { business, NAMES } from './business';
import { DECOR } from './den';
import { EXTRA_LIST, GEAR_LIST, TOP_GRADE } from './parts';
import { hot } from './claw';
import { KINDS, stow } from './missions';
import { createRaid } from './raid';
import { PLANS } from './plan';
import { setHome, washFull, washPrice } from './trade';
import type { Job } from './job';
import { createWorld, type World } from './world';
import { contact } from './body';

import { PART_LIST, ruin } from './tow';
/** Versione del formato. Si alza solo quando i salvataggi vecchi non hanno più senso: vengono rifiutati con un messaggio, mai cancellati. */
export const FORMAT = 2;
type Place = [x: number, z: number, yaw: number];
/** Parte del lavoro che sopravvive alla chiusura. Il resto (fuga, avviamento, servizio al banco) non si salva a metà. */
const KEPT = ['cash', 'have', 'mounted', 'runs', 'escapes', 'caught', 'best', 'mail', 'post', 'bumps', 'account', 'debt', 'rep', 'offers', 'contract', 'round', 'done', 'city', 'boom', 'grades', 'extras', 'gas', 'dents', 'heists', 'stripped', 'fuel', 'dry', 'told', 'open', 'prologue', 'driven', 'hole', 'home', 'stash', 'wash', 'till', 'spare', 'finds', 'books', 'ride', 'deals', 'latest', 'den', 'shelf', 'mule', 'ward', 'kennel', 'grip', 'sun', 'pact'] as const satisfies readonly (keyof Job)[];
/** Un quartiere con tutto quello che ci si è lasciato. */
export interface Local {
  gioco: 'contractor-4471'; format: number; seed: number; time: number; driving: 'hero' | 'heap';
  /** Versione della pianta su cui sono scritte le posizioni, vedi `plan.ts`. Manca nei quartieri a scacchiera. */ pianta?: number;
  hero: Place; heap: Place; job: Pick<Job, (typeof KEPT)[number]>;
  /** Solo ciò che non è più al posto suo: indice e nuova posizione. */
  loose: [number, ...Place][]; lamps: [number, number][]; props: [number, number, number, number, [number, number, number, number]][];
}
export interface Save extends Local { /** Gli altri quartieri già visti. */ elsewhere: Record<string, Local> }

const round = (v: number): number => Math.round(v * 1000) / 1000, place = ({ body: b }: Car): Place => [round(b.x), round(b.z), round(b.yaw)];
/** Relitti e barriere, senza le auto parcheggiate che cambiano di volta in volta. */
const junk = (w: World) => [...w.city.wrecks, ...w.city.barriers];
const pristine = new Map<number, World>();
const original = (seed: number): World => { if (!pristine.has(seed)) pristine.set(seed, createWorld(seed)); return pristine.get(seed)!; };

/** Si salva solo da calmi: niente scorciatoie per uscire da una fuga e niente servizi lasciati a metà. */
export function canSave(w: World): boolean { return w.job.phase !== 'fuga' && !hot(w) && !w.job.crank && !w.job.serve && w.job.drop < 0; }

export function save(w: World): Save {
  const o = original(w.seed), oj = junk(o), moved = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) > 0.05;
  return {
    gioco: 'contractor-4471', format: FORMAT, seed: w.seed, ...(w.city.plan ? { pianta: w.city.plan.version } : {}), time: round(w.time), driving: w.car === w.hero ? 'hero' : 'heap', hero: place(w.hero), heap: place(w.heap),
    job: structuredClone(Object.fromEntries(KEPT.map((k) => [k, w.job[k]]))) as Save['job'],
    loose: junk(w).flatMap((b, i) => (moved(b, oj[i]!) || Math.abs(b.yaw - oj[i]!.yaw) > 0.01 ? [[i, round(b.x), round(b.z), round(b.yaw)] as [number, ...Place]] : [])),
    lamps: w.city.lamps.flatMap((l, i) => (l.fall ? [[i, round(l.dir)] as [number, number]] : [])),
    props: w.props.flatMap((p, i) => (moved(p, o.props[i]!) ? [[i, round(p.x), round(p.y), round(p.z), p.q.map(round) as [number, number, number, number]] as Save['props'][number]] : [])),
    elsewhere: structuredClone(w.elsewhere),
  };
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v), same = (a: unknown, b: unknown): boolean => (Array.isArray(b) ? Array.isArray(a) : b !== null && typeof b === 'object' ? a !== null && typeof a === 'object' && !Array.isArray(a) && Object.entries(b).every(([k, v]) => same((a as Record<string, unknown>)[k], v)) : typeof a === typeof b && (typeof a !== 'number' || num(a)));
/** Controlla un salvataggio letto da fuori. Restituisce il motivo in chiaro se non è utilizzabile. */
export function parse(text: string, alone = true): Save | string {
  let raw: unknown; try { raw = JSON.parse(text); } catch { return 'Il file non è leggibile.'; }
  const s = raw as Record<string, unknown>;
  if (!s || typeof s !== 'object' || (s.gioco !== 'contractor-4471' && s.gioco !== 'vendesi-causa-decesso') || !num(s.format)) return 'Non è un salvataggio di questo gioco.';
  if (s.format > FORMAT) return 'Il salvataggio viene da una versione più recente del gioco.';
  if (s.format < FORMAT || s.gioco !== 'contractor-4471') return 'È di una versione precedente del gioco: si comincia da capo.';
  if (!num(s.seed) || !(CITIES as readonly number[]).includes(s.seed) || !num(s.time)) return 'Il salvataggio è rovinato.';
  const model = original(s.seed), blank = { ...save(model) } as unknown as Record<string, unknown>, job = s.job as Record<string, unknown> | undefined;
  // i campi aggiunti dopo prendono il valore di una partita nuova; quelli presenti devono avere il tipo giusto
  const old = !!job && job.books === undefined; s.job = { ...(blank.job as object), ...job }; for (const k of ['grades', 'extras', 'shelf', 'pact'] as const) if (job?.[k] && typeof job[k] === 'object') Object.assign(s.job as object, { [k]: { ...model.job[k], ...(job[k] as object) } }); if (job?.mule && typeof job.mule === 'object') (s.job as Save['job']).mule = { ...model.job.mule, ...(job.mule as object) }; const places = [s.hero, s.heap].every((p) => Array.isArray(p) && p.length === 3 && p.every(num));
  const moved = resettle(s, model);
  const mail = (l: unknown) => Array.isArray(l) && l.every((m) => m && typeof m.from === 'string' && typeof m.text === 'string' && num(m.at)), rows = (l: unknown, n: number, count: number) => Array.isArray(l) && l.every((r) => Array.isArray(r) && r.length === n && r.flat().every(num) && r[0] >= 0 && r[0] < count);
  const n = model.job.stops.length, order = (o: unknown): boolean => { const q = o as Record<string, unknown> | null; return !!q && [q.from, q.to].every((i) => num(i) && Number.isInteger(i) && i >= 0 && i < n) && num(q.pay) && num(q.limit) && typeof q.cargo === 'string' && typeof q.house === 'boolean' && (q.kind === undefined || (KINDS as readonly unknown[]).includes(q.kind)); };
  const bidder = (b: unknown): boolean => { const q = b as Record<string, unknown> | null; return !!q && num(q.pay) && num(q.to) && Number.isInteger(q.to) && (q.to as number) >= 0 && (q.to as number) < n; };
  const q = s.job as Save['job']; if (num(q.rep)) q.rep = Math.max(0, Math.min(100, q.rep)); const within = (v: unknown, hi: number) => num(v) && v >= 0 && v <= hi;
  if (!same(q, blank.job) || !GEAR_LIST.every((g) => within(q.grades[g], TOP_GRADE) && Number.isInteger(q.grades[g])) || !EXTRA_LIST.every((e) => typeof q.extras[e] === 'boolean') || !GEAR_LIST.every((g) => q.shelf[g].every((n) => within(n, TOP_GRADE) && Number.isInteger(n))) || !q.shelf.extras.every((e) => EXTRA_LIST.includes(e)) || !(within(q.den.arredo, DECOR.length) && Number.isInteger(q.den.arredo)) || !within(q.dents, 100) || !within(q.gas, 1) || !PART_LIST.every((p) => within(q.mule[p], 2) && Number.isInteger(q.mule[p])) || !['no', 'casa', 'fuori'].includes(q.ride) || !within(q.stash, 1e12) || !within(q.till, 1e9) || !within(q.spare, 1e6) || !within(q.finds, 1e9) || !within(q.cash, 1e12) || !within(q.account, 1e12) || !within(q.city, 1e4) || !q.stripped.every((i) => within(i, 99)) || !q.told.every((t) => typeof t === 'string')) return 'Il salvataggio è rovinato.';
  const c = (s.job as Save['job']).contract as unknown as Record<string, unknown> | null, l = (s.job as Save['job']).offers as unknown; if (!Array.isArray(l) || !l.every(order) || (c !== null && (!order(c) || !num(c.left) || !num(c.hits) || !['ritiro', 'consegna', 'caccia'].includes(c.stage as string) || (c.stage === 'caccia' && !c.kind) || (c.care !== undefined && !within(c.care, 100)) || (c.bid !== undefined && !bidder(c.bid)) || (c.kind === 'carro' && !(Array.isArray(c.tour) && c.tour.every((i) => within(i, n - 1) && Number.isInteger(i))))))) return 'Il salvataggio è rovinato.';
  if (!places || !same(s.job, blank.job) || !mail((s.job as Save['job']).mail) || !mail((s.job as Save['job']).post) || !rows(s.loose, 4, junk(model).length) || !rows(s.lamps, 2, model.city.lamps.length) || !rows(s.props, 5, model.props.length) || (s.driving !== 'hero' && s.driving !== 'heap')) return 'Il salvataggio è rovinato.';
  if (!num(q.sun) || q.sun < -1 || q.sun >= CYCLE) return 'Il salvataggio è rovinato.';
  if (!within(q.kennel, 99) || !Number.isInteger(q.kennel) || !agreed(q.pact) || !sound(q.ward, model.city.wrecks.length)) return 'Il salvataggio è rovinato.';
  if (q.hole !== null && !(num(q.hole?.x) && num(q.hole.z))) return 'Il salvataggio è rovinato.';
  if (seedOf(q.city) !== s.seed) return 'Il salvataggio è rovinato.';
  // ogni quartiere lasciato alle spalle passa gli stessi controlli
  const rest = (s.elsewhere ??= {}) as Record<string, unknown>; if (!same(rest, {})) return 'Il salvataggio è rovinato.';
  for (const [k, v] of Object.entries(rest)) { const r = parse(JSON.stringify({ ...(v as object), elsewhere: {} }), false); if (typeof r === 'string' || String(r.job.city) !== k || k === String(q.city)) return 'Il salvataggio è rovinato.'; const { elsewhere: _, ...local } = r; rest[k] = local; if (old && r.job.wash) r.job.till = washFull(r.job); }
  // prima di `books` c'era un autolavaggio in ogni quartiere: dove ora c'è altro cambia insegna, dove non c'è più niente si riprendono i soldi
  if (alone) for (const l of [q, ...Object.values(rest).map((v) => (v as Local).job)]) if (l.wash && !business(l)) { q.account += washPrice(l) + Math.floor(l.till); l.wash = false; l.till = 0; }
  if (old && q.wash && q.city && business(q)) q.post.push({ from: 'Agenzia Buonanima', text: `Il tuo autolavaggio ha cambiato attività: adesso è ${NAMES[business(q)!].name}. Stesso proprietario, stessa cassa. Clienti diversi, per fortuna.`, at: (s.time as number) + 4 });
  if (moved) q.post.push({ from: 'Comune, ufficio Urbanistica', text: 'Nella notte il quartiere è stato riqualificato. Le strade sono altre. La tua auto è all’ingresso, i tuoi soldi dove li hai lasciati. Non ringraziare.', at: (s.time as number) + 3 });
  return s as unknown as Save;
}
/** Una partita lasciata sulla pianta di prima: si tiene tutto tranne le posizioni, che adesso cadrebbero dentro un muro. */
function resettle(s: Record<string, unknown>, model: World): boolean {
  const p = PLANS[s.seed as number]; if (!p || s.pianta === p.version) return false; const entry = model.city.entry ?? { x: model.city.start.x - 9, z: model.city.start.z };
  const at = (l: unknown, x: number): Place => (Array.isArray(l) && l[0] < -300 ? [-400, -400, 0] : [entry.x + x, entry.z, 0]), hero = s.driving === 'hero', q = s.job as { city: number; runs: boolean; boom: boolean };
  // nel primo quartiere il rottame che non è mai partito aspetta ancora dov'è, e del fuoristrada saltato in aria non resta niente
  const { heap } = model.job.places, asleep = !q.city && !q.runs, gone = !q.city && q.boom && !hero;
  Object.assign(s, { pianta: p.version, loose: [], lamps: [], props: [], hero: gone ? [-400, -400, 0] : at(s.hero, hero ? 9 : 18), heap: asleep ? [heap.x, heap.z, heap.yaw] : at(s.heap, hero ? 18 : 9) }); (s.job as Record<string, unknown>).hole = null; return true;
}

/** Riporta il mondo a una partita salvata, o all'inizio senza `s`. Gli oggetti restano gli stessi: chi li disegna non se ne accorge. */
export function restore(w: World, s: Save | null): void {
  const o = createWorld(w.seed), put = (c: Car, from: Car, p?: Place) => { const { body } = c; Object.assign(c, structuredClone({ ...from, spec: null, body: null }), { spec: from.spec, body }); Object.assign(body, from.body); if (p) { [body.x, body.z, body.yaw] = p; } c.y = w.ground(body.x, body.z); };
  junk(w).forEach((b, i) => Object.assign(b, junk(o)[i]!)); w.city.lamps.forEach((l, i) => Object.assign(l, o.city.lamps[i]!)); w.props.forEach((p, i) => Object.assign(p, o.props[i]!));
  const { nav } = w.job; Object.assign(w.job, o.job, { nav, places: w.job.places, shop: w.job.shop, bank: w.job.bank, garage: w.job.garage, hulks: w.job.hulks, stops: w.job.stops }); nav.next = nav.stuck = nav.back = 0;
  put(w.hero, o.hero, s?.hero); put(w.heap, o.heap, s?.heap); put(w.chaser, o.chaser); put(w.mark, o.mark); put(w.tail, o.tail); for (const g of w.guards) stow(w, g); Object.assign(w.mission, { ...o.mission, nav: w.mission.nav }); w.raid = createRaid();
  w.car = s?.driving === 'heap' ? w.heap : w.hero; w.time = s?.time ?? 0; w.events.length = w.notices.length = 0;
  // l'auto che si guida è libera, le altre sono ferme e pesano
  w.loose.length = 0; w.loose.push(...junk(w), ...[w.hero, w.heap, w.chaser].filter((c) => c !== w.car).map((c) => c.body));
  for (const c of [w.hero, w.heap, w.chaser]) { const free = c === w.car, m = c.spec.mass, b = c.body; b.top = free ? 1.8 : 1.4; b.invMass = 1 / m; b.invInertia = free ? 1 / (m * 1.75) : 3 / (m * (b.hl * b.hl + b.hw * b.hw)); }
  setGate(w, false); setHome(w, false); w.elsewhere = structuredClone(s?.elsewhere ?? {}); if (!s) { refit(w); return; }
  w.job.tow = null; Object.assign(w.job, structuredClone(s.job));
  for (const [i, x, z, yaw] of s.loose) Object.assign(junk(w)[i]!, { x, z, yaw }); for (const [i, dir] of s.lamps) Object.assign(w.city.lamps[i]!, { fall: 1.5, spin: 0, dir }); for (const [i, x, y, z, q] of s.props) Object.assign(w.props[i]!, { x, y, z, q: [...q], awake: true });
  setGate(w, s.job.open); setHome(w, s.job.home); if (ruin(w)) w.hero.body.top = 1.3;
  // oltre il primo quartiere il fuoristrada non c'è: resta fuori dal mondo, e fuori dai conti
  // a meno che non lo si sia rubato di nuovo
  if ((w.job.city || w.job.mule.fatto) && w.car !== w.hero) stow(w, w.hero); if (w.car === w.hero && w.job.ride === 'fuori') stow(w, w.heap);
  for (const c of [w.hero, w.heap]) if (s) free(w, c);
  refit(w);
}

/** Il quartiere può aver messo un muro dove si era parcheggiato: l'auto si sposta nel posto libero più vicino. */
function free(w: World, { body: b }: Car): void {
  const solid = w.city.statics.filter((t) => t.top > 0), stuck = () => solid.some((t) => (contact(b, t)?.depth ?? 0) > 0.25); if (b.x < -300 || !stuck()) return;
  const { x, z } = b; for (let r = 1; r < 24; r += 0.75) for (let i = 0; i < 16; i++) { b.x = x + Math.cos((i / 8) * Math.PI) * r; b.z = z + Math.sin((i / 8) * Math.PI) * r; if (!stuck()) return; } b.x = x; b.z = z;
}
