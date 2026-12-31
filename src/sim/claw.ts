import { glare } from './clock';
import { SHOT } from './raid';
import { round, contact } from './body';
import { CIVIL, OFFROADER, SEDAN, type Car, type CarSpec, type Controls } from './car';
import { lent } from './carro';
import { ROAD } from './city';
import { boss } from './fence';
import { crossroad, dirge, set, stow } from './missions';
import { strike } from './patto';
import { chaseControls, createNav, sees, type Nav } from './nav';
import { send } from './phone';
import { along } from './plan';
import { muling } from './tow';
import { close, money, rate, refresh, repute } from './trade';
import { AGAIN } from './ward';
import type { World } from './world';

/**
 * Il gancio degli Sbrega sul proprio fuoristrada, contro quello che gli altri portano in giro.
 * Un tasto lancia, il gancio prende da sé, e il carico si strappa guidando: frenando o scartando di lato.
 * Tre usi: il pacco di un corriere qualunque, il sabotaggio su commissione, il blindato con la scorta.
 */
type Mode = 'fermo' | 'libero' | 'sabota' | 'blindato';
export interface Guard { nav: Nav; /** Secondi senza vedere chi scappa. */ hidden: number; /** Ha smesso di cercare. */ out: boolean }
export interface Claw {
  mode: Mode; /** In canna, in volo, cavo teso, carico a terra, pacco a bordo col corriere dietro, in attesa del prossimo. */ phase: 'canna' | 'volo' | 'teso' | 'terra' | 'bordo' | 'attesa';
  /** Secondi nella fase e quanto dura l'attesa; lunghezza del cavo; cinghie rimaste, da 1 a 0; forza sul cavo, da 0 a 1. */ t: number; wait: number; rope: number; hold: number; pull: number;
  crate: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number };
  nav: Nav; way: { x: number; z: number } | null; /** Secondi senza vedersi, da fermi addosso, col cavo dietro uno spigolo, e di chi si è piantato. */ hidden: number; pinned: number; blind: number; stuck: number; /** Strappi riusciti. */ wins: number;
  /** La scorta del blindato, e da quanti secondi insegue: -1 se non sa ancora niente. */ guards: Guard[]; alert: number;
}
export const createClaw = (w: World): Claw => ({ mode: 'fermo', phase: 'attesa', t: 0, wait: 5, rope: 0, hold: 1, pull: 0, crate: { x: -400, y: 0, z: -400, vx: 0, vy: 0, vz: 0, spin: 0 }, nav: createNav(w), way: null, hidden: 0, pinned: 0, blind: 0, stuck: 0, wins: 0, guards: w.guards.map(() => ({ nav: createNav(w), hidden: 0, out: false })), alert: -1 });

/** Portata del lancio, durata del volo, allungamento che il cavo regge, forza massima (N), secondi di tiro pieno che servono alle cinghie e al portellone. */
const REACH = 17, FLY = SHOT, STRETCH = 7, FORCE = 15000, STRAPS = 0.3, DOOR = 0.45;
/** Secondi fuori vista che bastano: al corriere, a ognuna delle scorte. Secondi da fermi addosso prima di perdere tutto. */
const CLEAR = 3, SHAKEN = 3.5, PIN = 2.5;
/** Dopo quanti secondi di fuga il 4472 ne ferma una, per chi ha stretto la mano al Cavaliere. */
const HELP = 5;
/** Casseforti su un blindato, e quanto ne danno gli Sbrega a chi non ha un garage. */
export const SAFES = 3, FENCED = 0.7;
/** Prezzo del gancio, nel quartiere degli Sbrega. */
export const gripPrice = (w: World): number => 600 * rate(w.job);
/** Quartiere da cui in poi circolano corrieri da derubare. */
export const HUNT = 2;
const VAN: CarSpec = { ...OFFROADER, mass: 2600, power: 190_000, pull: 14_000, gripFront: 13.5, gripRear: 13.8 }, ESCORT: CarSpec = { ...SEDAN, power: 150_000, pull: 10_000, gripFront: 15, gripRear: 14.6 };
/** Ogni cassaforte pesa e si sente: la terza è quella dell'avidità. */
const LADEN: readonly CarSpec[] = [0, 1, 2, 3].map((n) => (n ? { ...OFFROADER, mass: OFFROADER.mass + 220 * n, power: OFFROADER.power * (1 - 0.14 * n), pull: OFFROADER.pull * (1 - 0.06 * n) } : OFFROADER));
const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const say = (w: World, kind: World['notices'][number]['kind'], text: string): void => { w.notices.push({ kind, text }); };
const go = (c: Claw, phase: Claw['phase']): void => { c.phase = phase; c.t = 0; };
/** Casseforti già sul cassone. */
export const haul = (w: World): number => (w.job.contract?.kind === 'blindato' ? Math.min(SAFES, w.job.contract.hits) : 0);
/** Si sta scappando con roba altrui: niente salvataggi e niente lavori nuovi, finché non è finita. */
export const hot = (w: World): boolean => { const c = w.job.claw; return !!c && (c.alert >= 0 || ['volo', 'teso', 'terra', 'bordo'].includes(c.phase)); };

/** Che cosa c'è da agganciare adesso. Fermo quando le comparse servono a un altro lavoro, o si guida altro. */
function mode(w: World): Mode {
  const k = w.job.contract; if (!muling(w)) return 'fermo'; if (k?.stage === 'caccia') return k.kind === 'sabota' || k.kind === 'blindato' ? k.kind : 'fermo'; return dirge(k?.kind) || k?.kind === 'blindato' ? 'fermo' : 'libero';
}
/** Il carico è a tiro: davanti o di fianco, e senza un palazzo in mezzo. */
export function ripe(w: World): boolean {
  const c = w.job.claw, a = w.car.body, b = w.mark.body; if (c?.phase !== 'canna' || !muling(w) || w.job.tow || w.job.phase === 'fuga' || haul(w) >= SAFES) return false; const d = far(a, b);
  return d < REACH && (b.x - a.x) * Math.cos(a.yaw) - (b.z - a.z) * Math.sin(a.yaw) > -2.5 && sees(w, a.x, a.z, b.x, b.z);
}
/** Il tasto: lancia se c'è qualcuno a tiro, molla se il cavo è teso. Vero se è servito a qualcosa. */
export function fire(w: World): boolean {
  const c = w.job.claw; if (!c) return false; if (c.phase === 'teso') { go(c, 'canna'); say(w, 'tonfo', 'Mollato. Lui ringrazia, a modo suo.'); return true; }
  if (!ripe(w)) return false; go(c, 'volo'); say(w, 'sparo', ''); return true;
}
/** La preda, su una strada poco lontana ma non sotto gli occhi; col blindato, due scorte a ruota. */
function spawn(w: World, c: Claw): void {
  const me = w.car.body, free = (p: { x: number; z: number }) => !w.loose.some((o) => far(o, p) < 5) && !w.near(p.x, p.z).some((o) => contact(round(p.x, p.z, 2.4), o)), all = along(w.city.plan!, 9), l = all.filter((p) => { const d = far(p, me); return d > 55 && d < 150 && free(p); }); if (!l.length) return;
  const p = l[Math.floor(w.time * 7.3) % l.length]!, van = c.mode === 'blindato'; w.mark.spec = van ? VAN : CIVIL; set(w, w.mark, p.x, p.z, p.yaw); Object.assign(c, { hold: 1, pull: 0, way: null, hidden: 0, pinned: 0, blind: 0, stuck: 0, alert: -1 }); c.nav.next = c.nav.stuck = c.nav.back = 0; go(c, 'canna');
  if (!van) return; const put: { x: number; z: number }[] = [p]; for (const q of all.filter(free).sort((r, s) => far(r, p) - far(s, p))) { if (put.length > w.guards.length) break; if (put.some((r) => far(r, q) < 7)) continue; const g = w.guards[put.length - 1]!; g.spec = ESCORT; set(w, g, q.x, q.z, Math.abs(Math.cos(q.yaw - p.yaw)) > 0.7 && Math.cos(q.yaw - p.yaw) < 0 ? q.yaw + Math.PI : q.yaw); Object.assign(c.guards[put.length - 1]!, { hidden: 0, out: false }); put.push(q); }
}
function done(w: World, c: Claw, wait = 45): void { stow(w, w.mark); for (const g of w.guards) stow(w, g); w.mark.spec = CIVIL; c.alert = -1; c.crate.x = -400; c.wait = wait; go(c, 'attesa'); }
/** Peso del bottino sul fuoristrada. */
/** Con che cosa si sta guidando il primo dei due posti auto: il fuoristrada, più o meno carico, o quello che hanno prestato. */
export const laden = (w: World): CarSpec => { const n = haul(w); return n ? LADEN[n]! : lent(w); };
function burden(w: World): void { const s = laden(w), b = w.hero.body; if (w.hero.spec.mass === s.mass) return; w.hero.spec = s; if (b.invMass) { b.invMass = 1 / s.mass; b.invInertia = 1 / (s.mass * 1.75); } }

/** La scorta: chi perde di vista smette, uno alla volta. Fermarsi con loro addosso costa tutto. */
function stepGuards(w: World, c: Claw, dt: number): void {
  const a = w.car.body, k = w.job.contract!; c.alert += dt; let close_ = false;
  if (w.job.pact.side === 'riposo' && c.alert >= HELP && c.alert - dt < HELP && !c.guards[1]!.out) { c.guards[1]!.out = true; say(w, 'avviso', 'Un carro funebre si è messo di traverso. È il 4472: una scorta in meno.'); }
  w.guards.forEach((g, i) => { const q = c.guards[i]!, d = far(a, g.body); if (q.out) { if (d > 45 && !sees(w, a.x, a.z, g.body.x, g.body.z)) stow(w, g); return; } const seen = d < 75 * glare(w) && sees(w, a.x, a.z, g.body.x, g.body.z); q.hidden = seen || d < 14 ? Math.max(0, q.hidden - dt * 1.5) : q.hidden + dt; if (d < 5.5) close_ = true; if (q.hidden > SHAKEN || c.alert > 100) { q.out = true; if (c.guards.some((o) => !o.out)) say(w, 'avviso', 'Una scorta ti ha perso. L’altra no.'); } });
  c.pinned = close_ && w.car.speed < 2.5 ? c.pinned + dt : Math.max(0, c.pinned - dt * 2);
  if (c.pinned > PIN) { const n = k.hits; w.job.contract = null; done(w, c); refresh(w); say(w, 'preso', n ? `Si riprendono ${n > 1 ? `le ${n} casseforti` : 'la cassaforte'}. Ti lasciano la ricevuta.` : 'Preso, e a mani vuote. Hanno riso, con discrezione.'); return; }
  if (!c.guards.every((q) => q.out)) return; const n = k.hits; done(w, c, 6);
  if (n) { k.stage = 'consegna'; say(w, 'seminato', `Seminati tutti e due. ${n > 1 ? `${n} casseforti` : 'Una cassaforte'} da mettere al sicuro.`); } else say(w, 'seminato', 'Seminati. Ma di casseforti neanche l’ombra: il blindato ricomincia il giro.');
}
/** Il bottino al sicuro: tutto nel proprio garage, il settanta per cento dagli Sbrega. */
function bank(w: World): void {
  const j = w.job, k = j.contract; if (k?.kind !== 'blindato' || k.stage !== 'consegna' || w.car.speed > 2.5 || !muling(w)) return; const a = w.car.body, h = w.city.home;
  const home = j.home && far(a, { x: h.x, z: h.z + 4.4 }) < 3; if (!home && (j.home || j.phase !== 'calma' || far(a, w.chaser.body) > 7)) return;
  const v = Math.round((k.pay * k.hits * (home ? 1 : FENCED)) / 5) * 5; j.cash += v; const n = k.hits; close(w, -1); strike(w, 'cassaforte', n); say(w, 'soldi', home ? `Aperte con calma. +${money(v)}, e Mezzavita vale un po’ meno.` : j.city === HUNT ? `Gli Sbrega ascoltano, girano, aprono. +${money(v)}, il resto è manodopera.` : `Il Cavaliere le apre con due dita, come le palpebre. +${money(v)}, il resto è per i fiori.`);
  // quello che c'è nelle casseforti racconta la storia al posto dei personaggi
  if (!j.told.includes('s-fattura')) { j.told.push('s-fattura'); send(w, 'Foglio in fondo alla cassaforte', 'Fornitore: Sbrega & Sbrega. Causale: distacco carichi, a cottimo. Pagato, pagato, pagato, 4471, pagato, pagato. Firmato: Mezzavita, Smaltimento.', 9); }
  else if (!j.told.includes('s-indirizzo')) { j.told.push('s-indirizzo'); send(w, 'Un altro foglio, più vecchio', 'Consegna 4471. Destinatario: nessuno. Indirizzo: via non esistente, va bene così. Nota: il carico non deve arrivare. Costa meno.', 9); }
}
const errand = (w: World, id: string, text: string): void => { const j = w.job; if (j.told.includes(id)) return; j.told.push(id); send(w, boss(j).name, text, 20); };

/** Un passo del gancio: cavo, cinghie, carico, scorte. Il resto lo fa chi guida. */
export function stepClaw(w: World, dt: number): void {
  const j = w.job; burden(w); if (!w.city.plan || j.city < HUNT) return;
  if (!j.grip) { if (j.city === HUNT && j.boom && !j.contract) errand(w, 's-gancio', j.mule.fatto ? 'Un fuoristrada senza tetto, un gancio dietro: ti manca quello davanti. Lo vendiamo noi, siamo la S. Usato poco, e sempre per lavoro.' : 'Vendiamo un gancio che tira via le cose dal tetto degli altri. Serve un fuoristrada. Il tuo è esploso, si dice. Bielle dice che si aggiusta.'); return; }
  const c = (j.claw ??= createClaw(w)); bank(w); const m = mode(w); c.t += dt;
  if (m !== c.mode) { if (m === 'fermo') { for (const g of w.guards) stow(w, g); if (!j.contract?.kind || j.contract.kind === 'blindato' || j.contract.kind === 'sabota') stow(w, w.mark); w.mark.spec = CIVIL; c.alert = -1; c.crate.x = -400; go(c, 'attesa'); } else done(w, c, m === 'libero' ? 5 : 2); c.mode = m; }
  if (m === 'fermo') return; const a = w.car.body, b = w.mark.body, k = c.crate, van = m === 'blindato';
  if (c.alert >= 0) { stepGuards(w, c, dt); if (c.phase === 'attesa' || j.contract?.stage !== 'caccia') return; }
  if (c.phase === 'attesa') { if (c.t > c.wait) spawn(w, c); return; }
  if (c.phase === 'canna') { c.stuck = w.mark.speed < 1 ? c.stuck + dt : 0; if (c.alert < 0 && (far(a, b) > 230 || (c.stuck > 8 && far(a, b) > 30))) done(w, c, 5); return; }
  if (c.phase === 'volo') { if (c.t < FLY) return; c.rope = Math.max(5, far(a, b)); c.hold = 1; c.blind = 0; go(c, 'teso'); w.car.hit = Math.max(w.car.hit, 1.5); say(w, 'gancio', 'Preso! Frena o scarta di lato.'); c.way = null; if (van && c.alert < 0) { c.alert = 0; say(w, 'fuga', 'La scorta ha visto. Tira e vai!'); } return; }
  if (c.phase === 'teso') {
    const d = far(a, b), nx = (b.x - a.x) / (d || 1), nz = (b.z - a.z) / (d || 1), e = d - c.rope, v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; c.pull = 0; c.blind = sees(w, a.x, a.z, b.x, b.z) ? 0 : c.blind + dt;
    if (e > STRETCH || c.blind > 0.7) { go(c, 'canna'); say(w, 'tonfo', c.blind > 0.7 ? 'Il cavo ha incontrato uno spigolo. Ha vinto lo spigolo.' : 'Il gancio ha mollato la presa.'); return; }
    if (e > 0) {
      // come una cinghia: molla più smorzatore, mai oltre la forza che le cinghie del pacco reggono
      const f = Math.max(0, Math.min(FORCE, 8000 * e + 2600 * v)); c.pull = f / FORCE; a.vx += nx * f * dt * a.invMass; a.vz += nz * f * dt * a.invMass; b.vx -= nx * f * dt * b.invMass; b.vz -= nz * f * dt * b.invMass;
      c.hold -= (Math.max(0, c.pull - 0.2) / 0.8) * (dt / (van ? DOOR : STRAPS));
    }
    if (c.hold <= 0) {
      // cade verso chi tira, ma in carreggiata: nei cortili non ci si passa
      const back = van ? 2.5 : 0.35, x0 = b.x - Math.cos(b.yaw) * back, z0 = b.z + Math.sin(b.yaw) * back, fly = 0.95, x1 = b.x + (a.x + a.vx * fly - b.x) * 0.62, z1 = b.z + (a.z + a.vz * fly - b.z) * 0.62, on = w.city.roads!(x1, z1, 1e9)!, out = Math.max(0, on.d - ROAD + 2.4) / (on.d || 1);
      Object.assign(k, { x: x0, y: van ? 1.5 : 2.3, z: z0, vy: 3.6, vx: x1 + (on.x - x1) * out - x0, vz: z1 + (on.z - z1) * out - z0, spin: 0 }); c.wins++; go(c, 'terra'); w.car.hit = Math.max(w.car.hit, 3);
      if (!van && !j.told.includes('4472')) j.told.push('4472'); say(w, 'strappo', van ? 'Una cassaforte giù! Passaci sopra piano.' : m === 'sabota' ? 'Strappato! Adesso lascialo lì, e allontanati.' : 'Strappato! Raccoglilo e scappa, o lascialo lì.');
    }
    return;
  }
  if (c.phase === 'terra') {
    if (k.y > 0.24 || Math.hypot(k.vx, k.vz) > 0.05) {
      const x = k.x + k.vx * dt, z = k.z + k.vz * dt, wall = w.near(x, z).some((o) => o.top > 0.6 && contact(round(x, z, 0.4), o)); if (wall) { k.vx *= -0.3; k.vz *= -0.3; } else { k.x = x; k.z = z; }
      k.vy -= 9.81 * dt; k.y += k.vy * dt; k.spin += dt * Math.hypot(k.vx, k.vz) * 0.8; const g = w.ground(k.x, k.z) + 0.23; if (k.y < g) { if (k.vy < -2.5) say(w, 'tonfo', ''); k.y = g; k.vy = k.vy < -1.5 ? -k.vy * 0.3 : 0; const f = Math.exp(-3.5 * dt * 8); k.vx *= f; k.vz *= f; }
    }
    if (far(a, k) < 3.4 && w.car.speed < 9 && c.t > 0.5) {
      k.x = -400; c.pinned = 0;
      if (van) { const n = ++j.contract!.hits; w.car.vy -= 0.6; go(c, 'canna'); say(w, 'tonfo', n >= SAFES ? 'Tre su tre. Il fuoristrada geme: semina la scorta.' : `${n} su ${SAFES}. Pesa. Un’altra, o semini la scorta?`); return; }
      if (m === 'sabota') { j.contract = null; refresh(w); send(w, boss(j).name, 'Dovevi lasciarlo lì. Noi paghiamo il buco: il pacco tienitelo.', 4); } c.mode = 'libero'; c.hidden = 0; c.nav.next = 0; go(c, 'bordo'); say(w, 'fuga', 'A bordo. Lui si è fermato, e ha fatto inversione. Vai!'); return;
    }
    if (far(a, k) <= 42 || c.t <= 2) return;
    if (van) { k.x = -400; go(c, 'canna'); say(w, 'avviso', 'La cassaforte è rimasta indietro. Non è permalosa.'); return; }
    // lasciato lì, fa quello che sanno fare le casse di Mezzavita, e chi lo portava lascia l'auto a chi la trova
    j.hole = { x: Math.round(k.x * 100) / 100, z: Math.round(k.z * 100) / 100 }; if (j.ward.gone[0]) j.ward.gone[0][1] = AGAIN; say(w, 'crollo', 'Alle tue spalle una strada in meno, e un Collaboratore in meno. Questa l’hai già vista, dall’altro lato.'); done(w, c);
    if (m === 'sabota') { const v = j.contract!.pay; j.cash += v; close(w, -1); say(w, 'soldi', `${j.city === HUNT ? 'Gli Sbrega pagano' : 'Il Cavaliere paga'} il buco: +${money(v)}.`); } else repute(w, -1); strike(w, 'corriere'); return;
  }
  // a bordo: chi lo portava lo rivuole
  const d = far(a, b), seen = d < 70 * glare(w) && sees(w, a.x, a.z, b.x, b.z); c.hidden = seen || d < 14 ? Math.max(0, c.hidden - dt * 1.5) : c.hidden + dt; c.pinned = d < 5.5 && w.car.speed < 2.5 ? c.pinned + dt : Math.max(0, c.pinned - dt * 2);
  if (c.hidden > CLEAR || c.t > 60) { const v = 170 * rate(j); j.cash += v; repute(w, -1); strike(w, 'corriere'); say(w, 'seminato', `Seminato in ${c.t.toFixed(0)} secondi. Il pacco vale ${money(v)}, e il suo licenziamento niente.`); done(w, c); }
  else if (c.pinned > PIN) { say(w, 'preso', 'Si è ripreso il pacco. Tra colleghi ci si intende.'); done(w, c); }
}
/** Comandi di chi porta il carico: a spasso, in fuga col gancio addosso, o dietro a chi l'ha derubato. */
export function clawDrive(w: World, dt: number): Controls | null {
  const c = w.job.claw; if (!c || c.phase === 'attesa' || c.mode === 'fermo') return null; const b = w.mark.body, me = w.car.body, van = c.mode === 'blindato';
  if (c.phase === 'bordo') { if (c.t < 2) return { steer: 0, gas: 0, brake: w.mark.speed > 1 ? 1 : 0, handbrake: true }; c.nav.top = 17.5; return chaseControls(w, c.nav, w.mark, me, false, dt); }
  if (c.phase === 'terra' && c.t > 1.5 && !van) { const f = b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw); return { steer: 0, gas: 0, brake: f > 0.6 ? 0.7 : 0, handbrake: f <= 0.6 }; }
  // il blindato aspetta che si raccolga: scappa, ma non abbastanza da chiudere il discorso
  const calm = c.phase === 'canna' && c.alert < 0; c.nav.top = calm ? (van ? 10 : 11) : van ? (c.phase === 'terra' || far(b, me) > 45 ? 7 : 13) : 17;
  if (!c.way || far(b, c.way) < 10) { const l = [0, 1, 2, 3, 4].map((i) => crossroad(w, b, 45, w.time * 13 + i * 7 + b.x)); c.way = calm ? l[0]! : l.sort((p, q) => far(q, me) - far(p, me))[0]!; }
  return chaseControls(w, c.nav, w.mark, { ...b, ...c.way, vx: 0, vz: 0 }, false, dt);
}
/** Comandi di una scorta: in fila dietro al blindato, poi addosso a chi l'ha agganciato. */
export function guardDrive(w: World, i: number, dt: number): Controls | null {
  const c = w.job.claw, g = w.guards[i]!, q = c?.guards[i]; if (!c || !q || c.mode !== 'blindato' || g.body.x < -300) return null; const still: Controls = { steer: 0, gas: 0, brake: g.speed > 1 ? 0.6 : 0, handbrake: g.speed <= 1 };
  if (c.alert >= 0) { if (q.out) return still; if (c.alert < 2 + i * 1.5) return still; const d = far(g.body, w.car.body); q.nav.top = d > 40 ? 17.5 : 16 - i; const k = chaseControls(w, q.nav, g, w.car.body, d < 24, dt); return { ...k, gas: k.gas * (d < 12 ? 0.45 : 1) }; }
  const lead: Car = i ? w.guards[i - 1]! : w.mark, d = far(lead.body, g.body); if (d < 7.5) return still; q.nav.top = Math.max(3, Math.min(17, lead.speed + (d - 9.5) * 0.7)); return chaseControls(w, q.nav, g, lead.body, false, dt);
}
/** Che cosa mostra la barra in basso. */
export function strain(w: World): { text: string; value: number; bad: boolean } | null {
  const c = w.job.claw; if (!c || c.mode === 'fermo') return null; const van = c.mode === 'blindato';
  if (c.phase === 'teso') return { text: c.pull > 0.25 ? (van ? 'Il portellone cede!' : 'Le cinghie cedono!') : 'Tira: frena o scarta', value: c.hold, bad: c.pull > 0.25 };
  if (c.alert >= 0) { const l = c.guards.filter((q) => !q.out), h = Math.min(...l.map((q) => q.hidden)), n = haul(w); return { text: c.pinned > 0.3 ? 'Ti stanno bloccando' : `${n} ${n === 1 ? 'cassaforte' : 'casseforti'}. ${h > 0.2 ? 'Non ti vedono' : l.length > 1 ? 'Due scorte' : 'Una scorta'}`, value: c.pinned > 0.3 ? c.pinned / PIN : l.length ? h / SHAKEN : 1, bad: c.pinned > 0.3 }; }
  return c.phase === 'bordo' ? { text: c.pinned > 0.3 ? 'Ti sta bloccando' : c.hidden > 0.2 ? 'Non ti vede' : 'Ti vede', value: c.pinned > 0.3 ? c.pinned / PIN : c.hidden / CLEAR, bad: c.pinned > 0.3 } : null;
}
