import { coverDrive, createCover, type Cover } from './carro';
import { createChat, stepBerto, type Chat } from './berto';
import { type Car, type Controls } from './car';
import { NX, NZ, PITCH_X, PITCH_Z } from './city';
import { dark, isNight } from './clock';
import { along } from './plan';
import { boss } from './fence';
import type { Job } from './job';
import { HUNT, SAFES, strain } from './claw';
import { chaseControls, createNav, freeSpot, type Nav } from './nav';
import { FORK } from './patto';
import { send } from './phone';
import { circle, close, late, money, rate, refresh, type Contract, type Offer } from './trade';
import type { World } from './world';

/** Lavori che non sono una semplice consegna. Ognuno chiede di guidare in un modo diverso, e lo dice una barra sola. */
export type Kind = 'fragile' | 'doppio' | 'conteso' | 'credito' | 'funebre' | 'estinto' | 'ordine' | 'fidato' | 'sporco' | 'sabota' | 'blindato' | 'corteo' | 'rientro' | 'carro';
export const KINDS: readonly Kind[] = ['fragile', 'doppio', 'conteso', 'credito', 'funebre', 'estinto', 'ordine', 'fidato', 'sporco', 'sabota', 'blindato', 'corteo', 'rientro', 'carro'];
/** Lavori che si fanno col gancio, quindi solo sul fuoristrada. */
/** Un funerale, con o senza chi vuole rubarlo. */
export const dirge = (k?: Kind): boolean => k === 'estinto' || k === 'corteo';
/** L'auto che si guida è di qualcun altro, e lo resta. */
export const borrowed = (k?: Kind): boolean => k === 'ordine' || k === 'rientro' || k === 'carro';
export const HOOKED = (k?: Kind): boolean => k === 'sabota' || k === 'blindato';
/** Quanto rende rispetto a una consegna normale. */
const WORTH: Record<Kind, number> = { fragile: 2.4, doppio: 1, conteso: 2.6, credito: 1.7, funebre: 3, estinto: 2.4, ordine: 2.4, fidato: 2, sporco: 2, sabota: 3, blindato: 4, corteo: 3.6, rientro: 2.4, carro: 3.6 };
/** Lavori in cui a bordo c'è un pacco che si può anche vendere a Ines. */
export const parcel = (c: Contract): boolean => ordinary(c) || c.kind === 'fragile';
/** Pacchi che si guidano come gli altri: contano tempo e botte. */
export const ordinary = (c: Offer): boolean => !c.kind || ['doppio', 'conteso', 'fidato', 'sporco'].includes(c.kind);
/** Quanto si paga in più di notte: la metà. */
export const AFTER = 1.5;
/** Quanto varrebbe lo stesso pacco in una consegna qualunque. */
export const plain = (c: Offer): number => c.pay / (c.kind ? WORTH[c.kind] : 1) / (c.night ? AFTER : 1);
/** Roba che qualcun altro considera sua: al ritiro parte un inseguimento, e se ti prendono perdi il pacco. */
export const disputed = (c: Offer): boolean => c.kind === 'conteso' || (c.kind === 'sporco' && !!c.night);

/** Accelerazione, in m/s², oltre la quale il contenuto se ne accorge. A fondo l'auto ne fa quindici. */
const CALM = 8.5;
/** Velocità del corteo: oltre la prima si allunga, e la dignità se ne va. */
export const MARCH = 13.5;
/** Sotto questa velocità l'antifurto conta, per tanti secondi. */
export const KEEP = 8.3, ALARM = 6;
/** Colpi che servono al debitore per ricordarsi di avere dei soldi. */
export const BLOWS = 3;
/** Somma delle botte contro la città che fa di un cliente un cliente. */
const WRECKED = 7;
const AWAY = -400;

export interface Mission {
  nav: Nav; /** Prossimo incrocio di chi scappa o passeggia. */ way: { x: number; z: number } | null;
  /** Secondi dall'ultimo contatto, attesa prima del prossimo colpo valido, botte prese contro la città. */ touch: number; cool: number; harm: number;
  /** Antifurto, da 0 a 1, e respiro iniziale. */ alarm: number; grace: number;
  /** Accelerazione percepita e ultima velocità. */ sway: number; vx: number; vz: number;
  /** Strada appena fatta, un punto ogni mezzo metro: chi segue passa di lì. */ trail: { x: number; z: number }[]; run: number[]; pace: number[];
  stuck: number; /** Quello che racconta l'auto a noleggio. */ chat: Chat; /** Quanto regge la recita del funerale. */ cover: Cover;
}
export const createMission = (w: World): Mission => ({ nav: createNav(w), way: null, touch: 99, cool: 0, harm: 0, alarm: 0, grace: 0, sway: 0, vx: 0, vz: 0, trail: [], run: [], pace: [], stuck: 0, chat: createChat(), cover: createCover() });

const say = (w: World, kind: World['notices'][number]['kind'], text: string): void => { w.notices.push({ kind, text }); };
/** Toglie un'auto dal quartiere senza toglierla dal gioco. */
export function stow(w: World, c: Car): void { Object.assign(c.body, { x: AWAY, z: AWAY, vx: 0, vz: 0, r: 0 }); c.speed = 0; const i = w.loose.indexOf(c.body); if (i >= 0) w.loose.splice(i, 1); }
export const set = (w: World, c: Car, x: number, z: number, yaw: number): void => { const i = w.loose.indexOf(c.body); if (i >= 0) w.loose.splice(i, 1); Object.assign(c.body, { x, z, yaw, vx: 0, vz: 0, r: 0, top: 1.8, invMass: 1 / c.spec.mass, invInertia: 1 / (c.spec.mass * 1.75) }); Object.assign(c, { y: w.ground(x, z), vy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, steer: 0, speed: 0, hit: 0 }); };
/** Ferma un'auto dov'è: da qui in poi pesa e basta. */
export function rest(w: World, c: Car): void { const b = c.body, m = c.spec.mass; Object.assign(b, { vx: 0, vz: 0, r: 0, top: 1.4, invMass: 1 / m, invInertia: 3 / (m * (b.hl * b.hl + b.hw * b.hw)) }); Object.assign(c, { speed: 0, load: 0, steer: 0, slip: [0, 0] }); if (!w.loose.includes(b)) w.loose.push(b); }
const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- che cosa si trova sul telefono
/** Il primo della lista, a partire da questo giro, che non sia quello appena fatto. */
const turn = (j: Job, l: readonly Kind[]): Kind | undefined => { const k = l.map((_, i) => l[(j.round + i) % l.length]!); return k.find((q) => q !== j.latest) ?? k[0]; };
/** Lavori col gancio: serve comprarlo, e non essere soci di chi si deruba. */
const prey = (w: World): boolean => w.job.grip && w.job.city >= HUNT && !!w.city.plan && w.job.pact.side !== 'socio';
/** La seconda offerta: consegne storte nel primo quartiere, contratti dal secondo. Prima si impara il mestiere normale. */
export function special(w: World): Kind | undefined {
  const j = w.job; if (!j.boom) return undefined; if (!j.city) return j.done < 3 ? undefined : turn(j, ['fragile', 'doppio', ...(j.escapes ? ['conteso' as const] : [])]);
  const hooks: Kind[] = prey(w) ? ['blindato', 'sabota'] : [], late = j.city >= FORK; if (late && j.deals > 0 && !j.told.includes('m-corteo')) return 'corteo'; if (hooks.length && !j.told.includes('m-blindato')) return 'blindato';
  return j.deals < 1 ? 'credito' : turn(j, [...hooks, 'credito', ...(late ? ['corteo' as const] : []), ...(j.deals > 2 ? ['estinto' as const, 'ordine' as const] : []), 'conteso', 'fragile', 'doppio']);
}
/** La terza offerta: le stelle scelgono i clienti. Lo stesso non chiama due volte di fila, o si farebbe sempre e solo quello. */
export function guest(w: World): Kind | undefined { const j = w.job, c = circle(j); if (!j.boom || c === 'mezzo') return undefined; const k = c === 'alto' ? 'fidato' : j.city ? turn(j, ['funebre', 'sporco', ...(prey(w) ? ['sabota' as const] : [])])! : 'sporco'; return k === j.latest ? undefined : k; }
/** Di notte i clienti onesti dormono: restano due lavori brutti, per chiunque li voglia. Quello tranquillo di Mezzavita c'è sempre. */
export function nightly(w: World): [Kind | undefined, Kind | undefined] {
  const j = w.job; if (!j.boom) return [undefined, undefined]; const hooks: Kind[] = prey(w) ? ['blindato', 'sabota'] : [], l: Kind[] = j.city ? ['funebre', 'sporco', ...hooks, 'conteso', 'ordine'] : ['sporco', 'conteso'];
  const a = turn(j, l)!; return [a, l[(l.indexOf(a) + 1) % l.length]!];
}
const FRAGILE = [['nitroglicerina, agitata di suo', 'Nitroglicerina'], ['la torta della nonna, tre piani', 'Torta della nonna']] as const;
export const nitro = (c: Contract | Offer): boolean => c.kind === 'fragile' && c.cargo === FRAGILE[0][0];
/** Trasforma un'offerta normale in una speciale. */
export function dress(w: World, o: Offer, kind: Kind | undefined): Offer {
  if (!kind) return o; const j = w.job, q = { ...o, kind, pay: Math.round((o.pay * WORTH[kind]) / 5) * 5 };
  if (kind === 'fragile') return { ...q, limit: 0, cargo: FRAGILE[(j.round >> 1) % 2]![0] };
  if (kind === 'conteso') return { ...q, limit: 0, cargo: 'una cosa che si muove, ma poco' };
  if (dirge(kind)) { const a = j.stops[0]!, l = j.stops.map((s, i) => [far(a, s), i] as const).sort((p, r) => r[0] - p[0]), to = l[j.round % 3]![1]; return { ...q, from: 0, to, limit: 0, cargo: 'il caro estinto', pay: Math.round((100 * WORTH[kind]) / 5) * 5 * rate(j) }; }
  if (kind === 'sporco') return { ...q, ...(isNight(j) ? { limit: 0 } : {}), cargo: 'niente. Tu non hai visto niente' };
  if (kind === 'credito' || kind === 'funebre' || kind === 'ordine') return { ...q, limit: 0, to: 0, house: kind === 'credito', cargo: kind === 'credito' ? 'un debito altrui' : kind === 'funebre' ? 'un cliente, quasi' : 'un’auto non tua', pay: Math.round((105 * WORTH[kind]) / 5) * 5 * rate(j) };
  if (HOOKED(kind)) return { ...q, limit: 0, to: 0, cargo: kind === 'sabota' ? 'il carico di un altro, per poco' : 'i soldi di Mezzavita, a strati', pay: (kind === 'sabota' ? 300 : 400) * rate(j) };
  return q;
}
/** Titolo e nota sul telefono. Il destinatario che cambia non si annuncia: è una sorpresa. */
export function label(j: Job, o: Offer): [string, string] | null {
  const to = `▸ ${j.stops[o.to]!.name}`;
  switch (o.kind) {
    case 'fragile': return [`${nitro(o) ? 'Nitroglicerina' : 'Torta'} ${to}`, 'guida dolce'];
    case 'conteso': return [`Pacco conteso ${to}`, `lo vuole ${boss(j).name}`];
    case 'credito': return ['Recupero crediti', 'a paraurti'];
    case 'funebre': return ['Pompe Funebri Rapide', 'serve un incidente'];
    case 'estinto': return [`Caro estinto ${to}`, 'max 45 km/h'];
    case 'corteo': return [`Corteo a rischio ${to}`, 'vogliono la bara'];
    case 'ordine': return ['Auto su ordinazione', `per ${boss(j).name}`];
    case 'fidato': return [`Chiede di te ${to}`, `${o.limit} s · sul conto`];
    case 'sporco': return [`Senza mittente ${to}`, o.night ? 'ti seguiranno' : `${o.limit} s · contanti`];
    case 'sabota': return ['Sabotaggio', `per ${boss(j).name.replace('I fratelli', 'i fratelli')}`];
    case 'blindato': return ['Il blindato', 'a cassaforte, con scorta'];
    default: return null;
  }
}

// ---------- vita di un lavoro
/** Un incrocio lontano da chi guida, con l'auto dritta sulla strada. */
export function crossroad(w: World, from: { x: number; z: number }, min: number, k: number): { x: number; z: number } {
  const { plan } = w.city, l: { x: number; z: number }[] = plan ? plan.nodes.map(([x, z]) => ({ x, z })).filter((p) => far(p, from) > min) : []; if (!plan) for (let i = 0; i <= NX; i++) for (let n = 0; n <= NZ; n++) { const p = { x: i * PITCH_X, z: n * PITCH_Z }; if (far(p, from) > min) l.push(p); }
  return l[Math.abs(Math.floor(k)) % l.length]!;
}
function release(w: World): void {
  const m = w.mission, c = w.job.contract!, me = w.car.body, p = crossroad(w, me, 95, w.time * 7 + w.job.round * 5), q = w.city.plan ? along(w.city.plan, 10).sort((a, b) => far(a, p) - far(b, p))[0]! : { x: p.x > PITCH_X * NX - 1 ? p.x - 14 : p.x + 14, z: p.z, yaw: 0 }, s = freeSpot(w, q.x, q.z, q.yaw, 2.1, 0.9);
  set(w, w.mark, s.x, s.z, q.yaw); Object.assign(m, { way: null, touch: 99, cool: 0, stuck: 0, harm: 0 }); m.nav.next = m.nav.stuck = m.nav.back = 0; m.nav.top = c.kind === 'funebre' ? 10 : 11;
}
/** Il fuoristrada da rubare o da riprendere, accostato davanti a uno degli indirizzi. */
function plant(w: World): void { const j = w.job, s = j.stops[j.contract!.from]!, c = Math.cos(s.yaw), n = Math.sin(s.yaw), p = freeSpot(w, s.x + c * 9 - n * 2.6, s.z - n * 9 - c * 2.6, s.yaw, 2.2, 0.95); set(w, w.hero, p.x, p.z, s.yaw); rest(w, w.hero); }
export function begun(w: World): void {
  const j = w.job, c = j.contract!; if (!c.kind) return; c.care = 100; const once = (id: string, from: string, text: string, wait = 1) => { if (j.told.includes(id)) return; j.told.push(id); send(w, from, text, wait); };
  if (c.kind === 'credito') { c.stage = 'caccia'; release(w); once('m-credito', 'Mezzavita Recupero', 'Il debitore è la D sulla mappa. Tamponalo finché si ricorda di noi. Tre volte, di solito.'); }
  if (c.kind === 'funebre') { c.stage = 'caccia'; release(w); once('m-funebre', 'Pompe Funebri Rapide', 'Carissimo, il cliente è la D e ancora non lo sa: non dirglielo, sarebbe scortese. Accompagnalo contro un muro, con garbo. Più sembra un incidente, più ti siamo riconoscenti.'); }
  if (c.kind === 'sabota') { c.stage = 'caccia'; once('m-sabota', boss(j).name, 'La D è un corriere, uno vale l’altro. Agganciagli il carico, strappaglielo e lascialo per terra. Paghiamo il buco, non il pacco.'); }
  if (c.kind === 'blindato') { c.stage = 'caccia'; once('m-blindato', boss(j).name, 'La D è il blindato di Mezzavita. Aggancia, tira, raccogli: tre casseforti, una per strappo. Pesano. Le due auto dietro non sono turisti, e si svegliano al primo colpo.'); }
  if (c.kind === 'corteo') once('m-corteo', 'Cavalier Riposo', 'Carissimo, un corteo come gli altri: sotto i 45, curve dolci. Solo che la concorrenza ruba le bare, per i manici. Se arrivano, corri pure: la vedova capirà. Poi torna a piangere piano.');
  if (c.kind === 'rientro') { c.stage = 'caccia'; plant(w); once('m-rientro', 'Autonoleggio', 'Berto è un modello che parla. Non farci caso, lo fa con tutti. Il cliente invece potrebbe offendersi: ha preso un’altra auto a noleggio. Non da te.'); }
  if (c.kind === 'ordine') { c.stage = 'caccia'; plant(w); once('m-ordine', boss(j).name, 'Voglio un fuoristrada di Mezzavita, intero. È la D. Con quello che hai fatto al tuo, non ne restano molti.'); }
}
/** Il pacco è a bordo: qui i lavori cominciano ad andare storti. */
export function loaded(w: World): void {
  const j = w.job, c = j.contract!, m = w.mission; c.care = 100; m.sway = 0;
  if (c.kind === 'fragile') say(w, 'avviso', nitro(c) ? 'Non correre, non frenare, non starnutire. Se la barra finisce, finisci anche tu.' : 'Curve dolci e niente botte: ogni scossone è una fetta in meno.');
  if (dirge(c.kind)) { const b = w.car.body; m.run = [9.5, 16.5]; m.pace = [0, 0]; if (m.trail.length < 40 || far(m.trail.at(-1)!, b) > 3) m.trail = Array.from({ length: 50 }, (_, i) => ({ x: b.x - Math.cos(b.yaw) * (25 - i / 2), z: b.z + Math.sin(b.yaw) * (25 - i / 2) })); say(w, 'avviso', c.kind === 'corteo' ? 'La vedova ti segue, e ti segue anche qualcun altro. Sotto i 45, finché si può.' : 'Il corteo ti segue. Sotto i 45, e non inchiodare: i parenti frenano tardi.'); }
}
/** Lavoro finito o sfumato: le comparse tornano dietro le quinte. */
export function cleared(w: World): void { const j = w.job; stow(w, w.mark); stow(w, w.tail); if (j.city && w.car !== w.hero) stow(w, w.hero); w.mission.alarm = 0; w.mission.way = null; }
function fail(w: World, text: string, kind: World['notices'][number]['kind'] = 'vuoto'): void { if (w.job.client && w.job.phase === 'fuga') { w.job.phase = 'rientro'; w.job.nav.next = 0; } w.job.contract = null; cleared(w); refresh(w); say(w, kind, text); }

/** Quello che resta da consegnare, da 0 a 1. */
export const share = (c: Contract): number => (c.kind === 'fragile' ? Math.max(0.2, (c.care ?? 100) / 100) : c.kind === 'funebre' || dirge(c.kind) || borrowed(c.kind) ? Math.max(0.3, (c.care ?? 100) / 100) : 1);

function wear(w: World, n: number): void {
  const c = w.job.contract!, was = c.care ?? 100; c.care = Math.max(0, was - n); if (c.care > 0) return;
  if (nitro(c)) { const b = w.car.body; w.job.dents = Math.min(100, w.job.dents + 35); w.car.vy += 4; b.r += 1.5; fail(w, 'Era nitroglicerina. Ora è un ricordo, e un pezzo di cofano.', 'scoppio'); send(w, 'Mezzavita Reclami', 'Il destinatario chiede dov’è il pacco. Un po’ ovunque, immaginiamo.', 5); }
  else if (dirge(c.kind)) { fail(w, 'La famiglia ha proseguito a piedi. Con la bara.'); }
}
/** Botta presa col lavoro in corso. Vero se il lavoro la gestisce a modo suo. */
export function bruise(w: World, v: number): boolean {
  const c = w.job.contract; if (!c?.kind) return false; if (c.stage !== 'consegna') return !ordinary(c);
  if (c.kind === 'fragile' && v > 1.2) wear(w, 4 + v * 5); /* con la concorrenza addosso la vedova perdona: la fuga costa, ma da sola non basta a mandare tutto all'aria */ else if (c.kind === 'corteo' && w.job.phase === 'fuga') { const k = c.care ?? 100; if (v > 1.5) c.care = Math.max(Math.min(k, 45), k - 1 - v * 0.7); } else if (dirge(c.kind) && v > 1.5) wear(w, c.kind === 'corteo' ? 2 + v * 1.8 : 3 + v * 3); else if (borrowed(c.kind) && c.kind !== 'carro' && w.car === w.hero && v > 1.5) c.care = Math.max(0, (c.care ?? 100) - v * 2.2);
  return !ordinary(c);
}

const OUCH = ['Ehi! C’è un numero verde per queste cose!', 'Va bene, va bene, qualcosa ho. Forse. Ancora uno.', 'Basta. Accosto. Parliamone.'];
/** Il giocatore ha toccato l'auto della D. */
export function touched(w: World, v: number): void {
  const c = w.job.contract, m = w.mission; if (c?.stage !== 'caccia') return; m.touch = 0;
  if (c.kind === 'credito' && v > 2.2 && m.cool <= 0) { m.cool = 1.1; c.hits++; m.nav.top = 16; m.way = null; say(w, 'colpo', OUCH[Math.min(c.hits, BLOWS) - 1]!); if (c.hits >= BLOWS) { rest(w, w.mark); } }
  // una spinta si perdona, una carica si legge sul verbale
  if (c.kind === 'funebre' && v > 0.6 && (m.cool <= 0 || v > 3)) { m.cool = 0.5; c.care = Math.max(0, (c.care ?? 100) - (1 + Math.max(0, v - 2.2) * 3)); }
}
/** L'auto della D ha preso qualcosa che non è il giocatore. */
export function crashed(w: World, v: number): void {
  const c = w.job.contract, m = w.mission; if (c?.kind !== 'funebre' || c.stage !== 'caccia' || m.touch > 3) return; m.harm += v; if (m.harm < WRECKED) return;
  rest(w, w.mark); c.stage = 'consegna'; c.to = 0; say(w, 'tonfo', (c.care ?? 100) > 70 ? 'Incidente. Tragico, banale, perfetto.' : 'Incidente, diciamo. Il verbale sarà creativo.'); send(w, 'Pompe Funebri Rapide', 'Ti ringrazio, carissimo. Il carro era già lì. Quando ti è comodo passa da noi per il compenso, la P. E guida piano, mi raccomando.', 4);
}

/** Comandi dell'auto della D, o niente se non sta guidando. */
export function markDrive(w: World, dt: number): Controls | null {
  const c = w.job.contract, m = w.mission, b = w.mark.body, me = w.car.body; if (c?.kind === 'credito' && c.stage === 'caccia' && b.x < -300) c.hits = Math.min(c.hits, BLOWS - 1); // dopo un caricamento si ricorda quasi tutto
  if (c?.kind === 'carro') return w.job.phase === 'fuga' ? null : coverDrive(w, dt); if (c?.stage !== 'caccia' || borrowed(c.kind) || HOOKED(c.kind) || (c.kind === 'credito' && c.hits >= BLOWS)) return null;
  if (b.x < -300) release(w);
  if (!m.way || far(b, m.way) < 9) { const l = [0, 1, 2, 3, 4].map((i) => crossroad(w, b, 40, w.time * 13 + i * 7 + b.x)); m.way = c.kind === 'credito' && c.hits ? l.sort((p, q) => far(q, me) - far(p, me))[0]! : l[0]!; }
  m.stuck = w.mark.speed < 1 ? m.stuck + dt : 0; if (m.stuck > 9 && far(b, me) > 30) release(w);
  const k = chaseControls(w, m.nav, w.mark, { ...b, ...(m.way ?? { x: b.x, z: b.z }), vx: 0, vz: 0 }, false, dt); return m.touch < 0.5 && c.kind === 'funebre' ? { ...k, gas: k.gas * 0.4 } : k;
}

/** Corteo: due auto sulla strada appena fatta da chi guida, con riflessi da parenti in lutto. */
function follow(w: World, dt: number): void {
  const m = w.mission, c = w.job.contract!, b = w.car.body, t = m.trail; if (m.run.length < 2) loaded(w); if (t.length < 4) return; const kin = c.kind === 'corteo' ? [w.mark] : [w.mark, w.tail];
  // con un ladro alle costole la vedova accosta e aspetta che passi; poi si rimette in coda
  if (c.kind === 'corteo') { const parked = w.loose.includes(w.mark.body); if (w.job.phase === 'fuga') { if (!parked) rest(w, w.mark); return; } if (parked) { const { x, z, yaw } = w.mark.body; set(w, w.mark, x, z, yaw); m.run = [38, 45]; m.pace = [0, 0]; } }
  const lead = b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw);
  kin.forEach((car, i) => {
    const before = i ? m.run[0]! : 0, front = i ? m.pace[0]! : lead, gap = m.run[i]! - before, want = 7.5 + Math.max(0, front) * 0.28, v = m.pace[i]!;
    // vedono frenare in ritardo e frenano piano
    m.pace[i] = v + Math.max(-4.6, Math.min(4, (gap - want) * 0.9 + (front - v) * 1.1)) * dt; if (m.pace[i]! < -2) m.pace[i] = -2; if (gap > 40) m.run[i] = before + 40;
    m.run[i] = Math.max(before + 4.4, m.run[i]! - (m.pace[i]! - Math.max(0, lead)) * dt);
    if (gap < 4.6 && v - front > 0.8 && m.cool <= 0) { m.cool = 1.6; const hit = v - front; m.pace[i] = Math.max(0, front); if (!i) { b.vx += Math.cos(b.yaw) * hit * 0.4; b.vz -= Math.sin(b.yaw) * hit * 0.4; } w.events.push({ kind: 'crash', speed: 2 + hit, x: car.body.x, y: 0.6, z: car.body.z }); say(w, 'avviso', i ? 'Tamponamento in seconda fila. Volano condoglianze.' : 'Lo zio ti ha tamponato. Frena con più rispetto.'); wear(w, 8 + hit * 3); if (w.job.contract !== c) return; }
    let left = m.run[i]!, k = t.length - 1; for (; k > 0; k--) { const d = far(t[k]!, t[k - 1]!); if (left <= d) break; left -= d; } const p = t[Math.max(1, k)]!, q = t[Math.max(0, k - 1)]!, d = far(p, q) || 1, f = Math.min(1, left / d), y = Math.atan2(-(p.z - q.z), p.x - q.x), o = car.body;
    const nx = p.x + (q.x - p.x) * f, nz = p.z + (q.z - p.z) * f; if (far(o, { x: nx, z: nz }) > 6) o.yaw = y; o.x = nx; o.z = nz; o.yaw += Math.atan2(Math.sin(y - o.yaw), Math.cos(y - o.yaw)) * Math.min(1, dt * 7); o.vx = Math.cos(o.yaw) * m.pace[i]!; o.vz = -Math.sin(o.yaw) * m.pace[i]!;
    car.y = w.ground(o.x, o.z); car.speed = Math.abs(m.pace[i]!); car.spin += (m.pace[i]! / 0.32) * dt; car.rearSpin = car.spin;
  });
}

/** Un passo di quello che rende speciale il lavoro in corso. */
export function stepMission(w: World, dt: number): void {
  const j = w.job, m = w.mission, c = j.contract, b = w.car.body; m.touch += dt; m.cool -= dt;
  const a = Math.hypot(b.vx - m.vx, b.vz - m.vz) / dt; m.sway += (Math.min(40, a) - m.sway) * Math.min(1, dt * 7); m.vx = b.vx; m.vz = b.vz;
  const last = m.trail.at(-1), d = last ? far(last, b) : 99; if (d > 4) m.trail = [{ x: b.x, z: b.z }]; else if (d > 0.5 && b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw) > 0) { m.trail.push({ x: b.x, z: b.z }); if (m.trail.length > 130) m.trail.shift(); }
  if (!c?.kind) return;
  if (borrowed(c.kind) && c.stage === 'caccia' && w.hero.body.x < -300) plant(w);
  if (c.stage !== 'consegna') return;
  if (c.kind === 'fragile' && m.sway > CALM) wear(w, (m.sway - CALM) * 5 * dt);
  if (c.kind === 'doppio' && !c.bid && parcel(c)) { const s = j.stops[c.from]!, t = j.stops[c.to]!; if (far(b, t) < far(s, t) * 0.65) { const to = j.stops.map((q, i) => [far(q, b), i] as const).filter(([, i]) => i !== c.to && i !== c.from).sort((p, q) => p[0] - q[0])[1]![1]; c.bid = { to, pay: c.pay * 2 }; send(w, `${j.stops[to]!.name}, voce nuova`, `So che cosa porti. ${money(c.pay * 2)}, il doppio, se sbagli indirizzo: il mio è il 2 sulla mappa. L’altro se ne farà una ragione. Tu, una reputazione nuova.`, 0); say(w, 'squillo', ''); } }
  if (dirge(c.kind)) { follow(w, dt); if (w.job.contract === c && j.phase !== 'fuga' && w.car.speed > MARCH + 0.4) wear(w, (w.car.speed - MARCH) * 3.5 * dt); }
  if (c.kind === 'rientro' && w.car === w.hero) stepBerto(w, m.chat, dt);
  if (c.kind === 'ordine' && w.car === w.hero) {
    const safe = [j.places.attilio, j.garage.bay, w.city.home].some((p) => far(p, b) < 28); m.grace -= dt; m.alarm = Math.max(0, Math.min(1, m.alarm + (safe || m.grace > 0 || w.car.speed > KEEP ? -dt / 4 : dt / ALARM)));
    if (m.alarm >= 1) { const { x, z, yaw } = b; bring(w, { x, z, yaw }); fail(w, 'Mezzavita ha spento il fuoristrada da remoto. Il tuo rottame invece non lo spegne nessuno.'); }
  }
}

// ---------- furto d'auto
/** Si sale sul fuoristrada: il rottame aspetta dov'è. `swap` cambia posto a chi guida. */
export function hijack(w: World, swap: () => void): void { const c = w.job.contract; if (!borrowed(c?.kind) || c?.stage !== 'caccia') return; swap(); c.stage = 'consegna'; if (c.kind === 'rientro') { w.mission.chat = createChat(); w.job.fuel.hero = Math.max(w.job.fuel.hero, 0.4); return; } w.mission.alarm = 0; w.mission.grace = 5; say(w, 'fuga', ''); say(w, 'avviso', 'L’antifurto conta sotto i 30 all’ora. Non fermarti finché non arrivi.'); send(w, 'Mezzavita Flotta', 'Un nostro veicolo si muove da solo. Se scende sotto i 30 lo spegniamo da qui. È una promozione.', 2); }
/** Rimette chi guida sul rottame, qui: qualcuno lo ha riportato. */
export function bring(w: World, at?: { x: number; z: number; yaw: number }): void { const p = at ?? { ...w.car.body }; stow(w, w.hero); set(w, w.heap, p.x, p.z, p.yaw); w.heap.rpm = 800; w.heap.gear = 1; w.car = w.heap; }
/** Che fine fa l'auto rubata: a chi l'ha ordinata, sotto i ferri, o a casa. */
export function dispose(w: World, how: 'cedi' | 'organi' | 'tieni'): void {
  const j = w.job, c = j.contract; if (c?.kind !== 'ordine' || c.stage !== 'consegna' || w.car !== w.hero) return;
  const v = how === 'cedi' ? Math.round((c.pay * share(c)) / 5) * 5 : how === 'organi' ? organs(c) : 0; if (how === 'tieni') j.ride = 'casa'; j.cash += v; bring(w); close(w, -1);
  say(w, 'soldi', how === 'cedi' ? `Consegnato. +${money(v)}. Ti riportano il rottame, senza invidia.` : how === 'organi' ? `Donazione degli organi: +${money(v)}. Il donatore era d’accordo.` : 'Il fuoristrada resta in garage. Ufficialmente è esploso.');
}
/** Berto torna in ufficio. */
export function giveBack(w: World): void { const j = w.job, c = j.contract; if (c?.kind !== 'rientro' || c.stage !== 'consegna' || w.car !== w.hero) return; const v = Math.round((c.pay * share(c)) / 5) * 5; j.cash += v; j.spare = 0; bring(w); close(w, 0); say(w, 'soldi', `Berto è tornato, e ha tanto da raccontare. +${money(v)}.`); }
/** Il cliente se l'è ripresa: si perde solo quell'incasso. */
export function takenBack(w: World): void { const { x, z, yaw } = w.car.body; w.job.contract = null; w.job.spare = 0; bring(w, { x, z, yaw }); cleared(w); refresh(w); say(w, 'preso', 'Preso. Berto lo saluta per nome e se ne va con lui. A te resta il rottame.'); }
export const organs = (c: Contract): number => Math.round((c.pay * 0.55) / 5) * 5;
/** In garage si cambia auto. Quella che non si usa resta sotto il telo. */
export function change(w: World, lodged = false): void { const j = w.job, { x, z, yaw } = w.car.body; if (j.ride === 'no' || (!j.home && !lodged)) return; if (w.car === w.heap) { stow(w, w.heap); set(w, w.hero, x, z, yaw); w.car = w.hero; j.ride = 'fuori'; } else { bring(w, { x, z, yaw }); j.ride = 'casa'; } j.kennel = j.city; w.car.rpm = 800; w.car.gear = 1; say(w, 'acceso', j.ride === 'fuori' ? 'Il vecchio fuoristrada. Ti riconosce, e non ti saluta.' : 'Di nuovo il rottame. Casa.'); }

/** Recupero crediti: tre modi di chiudere, e nessuno pulito. */
export function settle(w: World, how: 'riscuoti' | 'mancia' | 'grazia'): void {
  const j = w.job, c = j.contract; if (c?.kind !== 'credito' || c.stage !== 'caccia' || c.hits < BLOWS) return;
  if (how === 'riscuoti') { j.account += c.pay; say(w, 'soldi', `Riscosso. +${money(c.pay)} sul conto. Lui ha detto grazie, per abitudine.`); }
  if (how === 'mancia') { const v = tip(c); j.cash += v; say(w, 'soldi', `+${money(v)} in contanti. Non l’hai mai visto.`); send(w, 'Mezzavita Recupero', 'Debitore irreperibile, dici tu. Curioso: hai la sua vernice sul paraurti.', 5); }
  if (how === 'grazia') { say(w, 'pezzo', 'Se n’è andato senza salutare. Era commosso, o in seconda.'); send(w, 'Numero sconosciuto', 'Non ho soldi, ma ho amici. Ho detto a tutti che sei una persona. Qualcuno ci ha creduto.', 7); }
  close(w, how === 'mancia' ? -1 : how === 'grazia' ? 1 : 0);
}
export const tip = (c: Contract): number => Math.round((c.pay * 1.6) / 5) * 5;

/** Frase del telefono per il lavoro in corso, o niente se è una consegna qualunque. */
export function aim(w: World | { job: Job }): string | null {
  const j = w.job, c = j.contract; if (!c?.kind) return null; const to = j.stops[c.to]!;
  if (HOOKED(c.kind)) return c.stage === 'consegna' ? (j.home ? 'Casseforti nel tuo garage, la G' : `Casseforti da ${boss(j).name}, la ${boss(j).letter}: ne tiene il 30%`) : j.ride !== 'fuori' ? 'Prendi il fuoristrada: il gancio è lì' : c.kind === 'sabota' ? 'Strappa il carico alla D, e lascialo lì' : `Aggancia il blindato, la D: ${c.hits} su ${SAFES}`;
  if (c.stage === 'caccia') return c.kind === 'credito' ? (c.hits >= BLOWS ? 'Fermati accanto al debitore' : `Tampona il debitore, la D: ${c.hits} su ${BLOWS}`) : c.kind === 'funebre' ? 'Spingi la D contro un muro, con garbo' : c.kind === 'rientro' ? 'Riprenditi Berto, la D' : 'Ruba il fuoristrada, la D';
  if (c.stage !== 'consegna') return null;
  if (c.kind === 'fragile') return `Piano, ${to.to}. Vale ${money(c.pay * share(c))}`; if (dirge(c.kind)) return `Sotto i 45, ${to.to}`; if (c.kind === 'carro') return c.tour?.length ? `Funerale ${to.to}. ${c.tour.length} di 3` : 'Riporta il carro al Cavaliere, la R'; if (c.kind === 'rientro') return 'Riporta Berto al noleggio, la N'; if (c.kind === 'funebre') return 'Riscuoti alle Pompe Funebri'; if (c.kind === 'ordine') return `Porta l’auto a ${boss(j).name}, intera`;
  if (c.kind === 'doppio' && c.bid) return `${to.name}: ${late(c) ? 'in ritardo' : `${Math.ceil(c.left)} s`}. Oppure il 2, al doppio`; return c.kind === 'conteso' ? `Consegna ${to.to}` : c.kind === 'sporco' ? `Porta il niente ${to.to}${!c.limit ? '' : `: ${late(c) ? 'in ritardo' : `${Math.ceil(c.left)} s`}`}` : null;
}
/** L'unica barra da guardare: nome, quanto ne resta, e se va male. */
export function meter(w: World): { text: string; value: number; bad: boolean } | null {
  const c = w.job.contract, m = w.mission, s = strain(w); if (s) return s; if (!c?.kind || c.stage === 'ritiro') return null; const k = (c.care ?? 100) / 100, pc = `${Math.round(k * 100)}%`;
  if (c.kind === 'fragile') return { text: m.sway > CALM ? 'Troppo forte!' : `${nitro(c) ? 'Nitroglicerina calma al' : 'Torta intera'} ${pc}`, value: k, bad: m.sway > CALM || k < 0.35 };
  if (dirge(c.kind)) return { text: w.car.speed > MARCH + 0.4 ? 'Il corteo non ti sta dietro' : `Dignità ${pc}`, value: k, bad: w.car.speed > MARCH + 0.4 || k < 0.35 };
  if (c.kind === 'funebre' && c.stage === 'caccia') return { text: `Credibilità ${pc}`, value: k, bad: k < 0.5 };
  if (c.kind === 'carro') { const q = m.cover, fast = w.car.speed > MARCH + 0.5, late = dark(w.job) > 0.6; return { text: q.seen ? (late ? 'Di notte insospettisci: via di qui!' : fast ? 'Ti guardano: piano!' : 'Ti guardano') : `Copertura al ${Math.round(q.left * 100)}%`, value: q.left, bad: (q.seen && (fast || late)) || q.left < 0.35 }; }
  if (c.kind === 'rientro' && w.car === w.hero) return { text: `Berto intero al ${pc}`, value: k, bad: k < 0.5 };
  if (c.kind === 'ordine' && w.car === w.hero) return m.alarm > 0.02 ? { text: 'Antifurto: accelera!', value: m.alarm, bad: true } : { text: `Fuoristrada intero al ${pc}`, value: k, bad: k < 0.5 };
  return null;
}
