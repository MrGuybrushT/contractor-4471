import { MARCH } from '../sim/missions';
import { hearsing } from '../sim/carro';
import { haul } from '../sim/claw';
import { boiling, level, nuclear, rads, RESERVE } from '../sim/fuel';
import { DOSES } from '../sim/parts';
import type { World } from '../sim/world';

const W = 172, H = 92, FLASK = 50, TOP = 200, INK = '#e9dfc6', FAINT = '#8d8470', GOLD = '#e0b322', RED = '#d8502c', OFF = '#3a342a', GREEN = '#6fce6a';
type Ctx = CanvasRenderingContext2D;
/** Un cruscotto per mezzo. `serie` è quello delle auto degli altri: pulito, anonimo, in prestito. */
export type Style = 'rottame' | 'camion' | 'carro' | 'serie';
export const styleOf = (w: World): Style => (w.car === w.heap ? 'rottame' : hearsing(w) ? 'carro' : w.job.contract?.kind === 'rientro' || w.job.contract?.kind === 'ordine' ? 'serie' : 'camion');
/** Ammaccature oltre cui si accende ogni spia: prima la lamiera, poi quello che ci sta sotto. */
export const LAMPS = [30, 55, 80] as const;
/** 0 spenta, 1 accesa, 2 lampeggia. Carrozzeria, gomme, motore. Il fuoristrada non ne ha: Mezzavita non vuole sapere. */
export function lamps(w: World): [number, number, number] {
  const d = w.car === w.heap ? w.job.dents : 0; return [+(d >= LAMPS[0]), +(d >= LAMPS[1]), w.car === w.heap && boiling(w.job) ? 2 : +(d >= LAMPS[2])];
}
/** Peso al gancio, in chili. */
export const towed = (w: World): number => (w.job.tow?.body.invMass ? Math.round(1 / w.job.tow.body.invMass / 10) * 10 : 0);
/** La bolla della livella, da -1 a 1: va verso l'interno della curva, come tutte le bolle. */
export const bubble = (w: World): number => Math.max(-1, Math.min(1, (-w.car.body.r * w.car.speed) / 9));

/** Spia dei fari, uguale su ogni cruscotto: verde come quelle vere. */
export function beamLamp(c: Ctx, x: number, y: number, on: boolean, off = OFF): void {
  c.strokeStyle = c.fillStyle = on ? GREEN : off; c.lineWidth = 1.7; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x + 1, y - 5); c.quadraticCurveTo(x + 9, y - 5, x + 9, y); c.quadraticCurveTo(x + 9, y + 5, x + 1, y + 5); c.closePath(); c.stroke(); if (on) c.fill();
  for (const k of [-4, -0.2, 3.6]) { c.beginPath(); c.moveTo(x - 2, y + k); c.lineTo(x - 8, y + k + 1.8); c.stroke(); }
}
interface Face { ink: string; faint: string; needle: string; top: number; font: string; hub: string }
const PLAIN: Face = { ink: INK, faint: FAINT, needle: GOLD, top: TOP, font: '400 10px Oswald', hub: INK };
const LORRY: Face = { ink: '#f2ead6', faint: '#8f988c', needle: '#e8742a', top: 140, font: '500 10px Oswald', hub: '#1a1d1a' };
const BRASS: Face = { ink: '#2a1a0c', faint: '#8a6f45', needle: '#15100a', top: 160, font: '500 9px Oswald', hub: '#15100a' };

interface Read { speed: number; fuel: number; low: boolean; dark: boolean; blink: boolean; km: number; on: [number, number, number]; lights: boolean; gas: number; rads: number; tilt: number; tons: number; safes: number }
/** Cruscotto dell'interfaccia: velocità, strada fatta, benzina e fari per tutti; il resto dipende dal mezzo. */
export class Cluster {
  private readonly c: Ctx; private readonly u: number; private key = ''; private fuel = 1; private speed = 0; private rads = 0; private tilt = 0; private wide = 0;
  constructor(private readonly w: World, private readonly el: HTMLCanvasElement) { this.u = Math.max(1.5, Math.min(2, devicePixelRatio)); this.c = el.getContext('2d')!; }

  update(dt: number): void {
    const { w, c, el, u } = this, soft = 1 - Math.exp(-9 * dt), j = w.job, style = styleOf(w), flask = style === 'rottame' && j.extras.gas ? FLASK : 0;
    this.speed += (w.car.speed * 3.6 - this.speed) * Math.min(1, soft * 2); this.fuel += (level(w) - this.fuel) * Math.min(1, soft * 0.4); this.rads += (rads(w) + (nuclear(w) ? 0.04 * Math.sin(w.time * 31) * Math.sin(w.time * 7) : 0) - this.rads) * soft; this.tilt += (bubble(w) - this.tilt) * Math.min(1, soft * 0.6);
    const blink = w.time % 0.8 < 0.5, r: Read = { speed: this.speed, fuel: this.fuel, low: level(w) < RESERVE, dark: !level(w) && !blink, blink, km: Math.floor(j.driven / 100), on: lamps(w), lights: j.lights, gas: j.gas, rads: this.rads, tilt: style === 'carro' ? this.tilt : 0, tons: towed(w), safes: style === 'camion' ? haul(w) : 0 };
    const key = [style, flask, Math.round(r.speed * 2), Math.round(r.fuel * 200), r.on.join(''), blink && (r.on[2] === 2 || !level(w)), r.low, r.km, r.lights, Math.round(r.gas * 40), j.giggle > 0 && Math.floor(w.time * 12), Math.round(r.rads * 60), Math.round(r.tilt * 60), r.tons, r.safes, j.grip, j.mule.fatto].join();
    if (key === this.key) return; this.key = key;
    if (this.wide !== W + flask) { this.wide = W + flask; el.width = this.wide * u; el.height = H * u; el.style.width = `${this.wide}px`; }
    c.setTransform(u, 0, 0, u, 0, 0); c.clearRect(0, 0, this.wide, H);
    if (flask) this.flask(r.gas, j.giggle > 0 ? Math.sin(w.time * 40) : 0);
    c.setTransform(u, 0, 0, u, flask * u, 0); this[style](r);
  }

  /** Il rottame: lo stesso cruscotto di sempre, tenuto insieme da chi lo ha avuto prima. */
  private rottame(r: Read): void {
    const { c } = this; this.plate('#14110cd0', 12);
    // un pezzo di lamiera di un'altra auto, avvitato sopra quello che mancava
    c.fillStyle = '#4a3322b0'; c.beginPath(); c.moveTo(115, 3); c.lineTo(169, 3); c.lineTo(169, 61); c.lineTo(110, 64); c.lineTo(110, 24); c.closePath(); c.fill(); c.strokeStyle = '#7a4a2a90'; c.lineWidth = 1; c.stroke(); for (const [x, y] of [[114, 59], [164, 57], [164, 8]] as const) this.screw(x, y);
    this.dial(56, 56, 44, r.speed, PLAIN); this.odometer(56, 78, r.km);
    // il vetro è crepato da prima, il nastro no
    c.strokeStyle = '#ffffff38'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(15, 34); c.lineTo(30, 44); c.lineTo(33, 40); c.lineTo(47, 49); c.moveTo(30, 44); c.lineTo(31, 57); c.stroke();
    this.tape(5, 13, 34, 9, -0.62); this.tape(106, 87, 24, 8, 0.12);
    if (this.w.job.extras.reattore) this.geiger(138, 42, 26, r.rads); else this.tank(138, 40, 26, r, PLAIN); r.on.forEach((s, i) => this.lamp(i, 116 + i * 20, 76, s === 1 || (s === 2 && r.blink))); beamLamp(c, 103, 12, r.lights);
  }
  /** Le auto degli altri: nessuno ci ha mai vissuto dentro. */
  private serie(r: Read): void { this.plate('#14110cb8', 12); this.dial(56, 56, 44, r.speed, PLAIN); this.odometer(56, 78, r.km); this.tank(138, 40, 26, r, PLAIN); r.on.forEach((s, i) => this.lamp(i, 116 + i * 22, 73, s === 1 || (s === 2 && r.blink))); beamLamp(this.c, 106, 15, r.lights); }
  /** Il fuoristrada: lamiera verde, rivetti e quello che serve a chi porta via roba pesante. */
  private camion(r: Read): void {
    const { c } = this, { mule, grip } = this.w.job; this.plate('#2c352ce8', 5); c.strokeStyle = '#10140f'; c.lineWidth = 1.5; c.strokeRect(3.5, 3.5, W - 7, H - 7); for (const x of [8, W - 8]) for (const y of [8, H - 8]) this.screw(x, y);
    c.fillStyle = '#0f120f'; c.beginPath(); c.arc(50, 50, 39, 0, 7); c.fill(); c.strokeStyle = '#7d857a'; c.lineWidth = 2; c.stroke(); this.dial(50, 52, 35, r.speed, LORRY); this.odometer(50, 73, r.km, 8.4);
    // benzina a barra: undici tacche, le prime due rosse
    c.fillStyle = r.low && !r.dark ? GOLD : r.low ? '#1b211b' : '#aab3a4'; this.pump(100, 11, 0.8); for (let i = 0; i < 10; i++) { c.fillStyle = r.fuel > i / 10 + 0.02 ? (i < 2 ? RED : '#d9d2b8') : '#161b16'; c.fillRect(109 + i * 4.4, 11, 3.2, 9); }
    if (!mule.fatto) { c.fillStyle = '#e0b322'; c.fillRect(97, 30, 66, 30); c.fillStyle = '#14110c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '500 9px Oswald'; c.fillText('PROPRIETÀ', 130, 39); c.fillText('DI MEZZAVITA', 130, 51); beamLamp(c, 130, 74, r.lights, '#151a15'); return; }
    // traino: cifre ambra, come le bilance dei mercati
    c.fillStyle = '#0c0a06'; c.fillRect(97, 28, 66, 23); c.textBaseline = 'middle'; c.textAlign = 'right'; c.font = '500 16px Oswald'; c.fillStyle = r.tons ? '#ffb02e' : '#4a3512'; c.fillText(r.tons ? String(r.tons) : '0', 148, 40.5); c.font = '400 9px Oswald'; c.fillText('kg', 160, 42.5); c.textAlign = 'left'; this.hook(105, 39);
    // casseforti a bordo: tre posti, e il quarto è la fortuna
    if (grip) for (let i = 0; i < 3; i++) this.safe(97 + i * 16, 60, i < r.safes); beamLamp(c, grip ? 154 : 130, 67.5, r.lights, '#151a15');
  }
  /** Il carro: radica, ottone, e una livella, perché chi sta dietro non può lamentarsi. */
  private carro(r: Read): void {
    const { c } = this, g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#5a2c12'); g.addColorStop(0.5, '#7c431c'); g.addColorStop(1, '#4a220e'); this.plate(g, 8);
    c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 8); c.clip(); c.lineWidth = 1; for (const [x, y, k] of [[98, 20, 1], [150, 78, 1.2], [8, 84, 0.9]] as const) for (let i = 1; i < 8; i++) { c.strokeStyle = i % 2 ? '#2e12068c' : '#a8642c50'; c.beginPath(); c.ellipse(x, y, i * 5.2 * k, i * 3.1 * k, 0.5 + i * 0.11, 0, 7); c.stroke(); } c.restore();
    c.strokeStyle = '#c79a45'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(2.5, 2.5, W - 5, H - 5, 6); c.stroke();
    this.bezel(48, 46, 38); this.dial(48, 48, 34, r.speed, BRASS); this.odometer(48, 69, r.km, 8);
    // fin dove un funerale resta un funerale
    { const q = this.angle((MARCH * 3.6) / BRASS.top); c.strokeStyle = '#a3261a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(48 + Math.cos(q) * 35, 48 + Math.sin(q) * 35); c.lineTo(48 + Math.cos(q) * 26, 48 + Math.sin(q) * 26); c.stroke(); }
    this.bezel(134, 33, 25); this.tank(134, 40, 21, r, BRASS); beamLamp(c, 99, 14, r.lights, '#2a1206');
    // livella: centrata la cassa è comoda, a fondo corsa no
    c.fillStyle = '#c79a45'; c.beginPath(); c.roundRect(94, 67, 72, 17, 5); c.fill(); const l = c.createLinearGradient(0, 70, 0, 81); l.addColorStop(0, '#dff08a'); l.addColorStop(1, '#7f9a2c'); c.fillStyle = l; c.beginPath(); c.roundRect(98, 70, 64, 11, 5); c.fill();
    c.fillStyle = Math.abs(r.tilt) > 0.75 ? '#ffd9c8' : '#f7ffd8'; c.strokeStyle = '#4c5e16'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(130 + r.tilt * 24, 75, 7, 4, 0, 0, 7); c.fill(); c.stroke(); c.strokeStyle = '#1a1206'; c.lineWidth = 1.2; for (const x of [121, 139]) { c.beginPath(); c.moveTo(x, 70); c.lineTo(x, 81); c.stroke(); }
  }

  private plate(fill: string | CanvasGradient, r: number): void { const { c } = this; c.fillStyle = fill; c.beginPath(); c.roundRect(0, 0, W, H, r); c.fill(); }
  private screw(x: number, y: number): void { const { c } = this; c.fillStyle = '#8b8574'; c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); c.strokeStyle = '#1c1812'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x - 1.5, y - 0.9); c.lineTo(x + 1.5, y + 0.9); c.stroke(); }
  private tape(x: number, y: number, l: number, h: number, a: number): void { const { c } = this; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#9c9a90e6'; c.fillRect(-l / 2, -h / 2, l, h); c.fillStyle = '#ffffff22'; for (let i = 1; i < l / 4; i++) c.fillRect(-l / 2 + i * 4, -h / 2, 0.8, h); c.restore(); }
  private bezel(x: number, y: number, r: number): void { const { c } = this, g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#f2d58a'); g.addColorStop(0.5, '#a87a2c'); g.addColorStop(1, '#5e3f12'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r + 2.5, 0, 7); c.fill(); c.fillStyle = '#ead9b2'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  /** Bombola del protossido: la scala non misura litri. */
  private flask(v: number, shake: number): void {
    const { c } = this, x = 11 + shake, y = 23, h = 61; c.fillStyle = '#14110cd0'; c.beginPath(); c.roundRect(0, 0, FLASK - 4, H, 10); c.fill();
    c.fillStyle = '#b9b4a6'; c.fillRect(x - 2.5, 9, 5, 8); c.fillRect(x - 6, 7, 12, 3); c.strokeStyle = '#b9b4a6'; c.lineWidth = 1.4; c.beginPath(); c.roundRect(x - 7, 16, 14, h + 8, 6); c.stroke(); c.save(); c.beginPath(); c.roundRect(x - 5, y - 5, 10, h + 5, 4); c.clip(); c.fillStyle = '#1b2a33'; c.fillRect(x - 6, y - 6, 12, h + 8); c.fillStyle = '#6cc6f0'; c.fillRect(x - 6, y + h * (1 - v), 12, h * v + 1); c.restore();
    c.textAlign = 'left'; c.textBaseline = 'middle'; ['Ahi', 'Ah', 'Ahah', 'Ahahah'].forEach((t, i) => { const on = v > (i + 0.5) / DOSES; c.fillStyle = on ? '#bfe8fb' : '#4c463a'; c.font = `400 ${i === 3 ? 7 : 8.5}px Oswald`; c.fillText(t, x + 9.5 - shake, y + h - ((i + 0.5) * h) / DOSES); });
  }
  private geiger(x: number, y: number, r: number, v: number): void {
    const { c } = this, a = (k: number) => Math.PI * (1.15 + k * 0.7); c.lineWidth = 3; for (const [p, q, k] of [[0, 0.55, GREEN], [0.56, 0.8, GOLD], [0.81, 1, RED]] as const) { c.strokeStyle = k; c.beginPath(); c.arc(x, y, r, a(p), a(q)); c.stroke(); } this.needle(x, y, r - 2, a(Math.max(0, Math.min(1, v))), 2, INK);
    // il trifoglio, che da queste parti è un marchio di qualità
    c.fillStyle = GOLD; for (let i = 0; i < 3; i++) { const q = -Math.PI / 2 + (i * Math.PI * 2) / 3; c.beginPath(); c.arc(x, y + 12, 7, q - 0.5, q + 0.5); c.arc(x, y + 12, 2.6, q + 0.5, q - 0.5, true); c.fill(); } c.beginPath(); c.arc(x, y + 12, 1.5, 0, 7); c.fill();
  }
  private hook(x: number, y: number): void { const { c } = this; c.strokeStyle = '#ffb02e'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x, y - 1); c.arc(x - 0.2, y + 2.6, 3.8, -1.5, 2.7); c.stroke(); c.lineCap = 'butt'; }
  private safe(x: number, y: number, on: boolean): void { const { c } = this; c.strokeStyle = c.fillStyle = on ? GOLD : '#5d675b'; c.lineWidth = 1.4; if (on) c.fillRect(x, y, 13, 14); else c.strokeRect(x + 0.7, y + 0.7, 11.6, 12.6); c.strokeStyle = on ? '#14110c' : '#5d675b'; c.beginPath(); c.arc(x + 6.5, y + 7, 3, 0, 7); c.moveTo(x + 6.5, y + 2.5); c.lineTo(x + 6.5, y + 11.5); c.stroke(); }

  private angle(k: number): number { return Math.PI * (0.92 + k * 1.16); }
  private dial(x: number, y: number, r: number, speed: number, f: Face): void {
    const { c } = this, n = f.top / 10, step = f.top > 160 ? 5 : 4; c.lineCap = 'butt'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = f.font;
    for (let i = 0; i <= n; i++) { const q = this.angle(i / n), big = i % step === 0; c.strokeStyle = big ? f.ink : f.faint; c.lineWidth = big ? 2 : 1; c.beginPath(); c.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); c.lineTo(x + Math.cos(q) * (r - (big ? 7 : 4)), y + Math.sin(q) * (r - (big ? 7 : 4))); c.stroke(); if (big) { c.fillStyle = f.ink; c.fillText(String(i * 10), x + Math.cos(q) * (r - 15), y + Math.sin(q) * (r - 14)); } }
    this.needle(x, y, r - 5, this.angle(Math.min(1, speed / f.top)), 2.5, f.needle); c.fillStyle = f.hub; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
  }
  private odometer(x: number, y: number, km: number, step = 10): void {
    const { c } = this, t = String(km % 1_000_000).padStart(6, '0'), h = step * 1.4; c.font = `500 ${step * 1.1}px Oswald`; c.textAlign = 'center'; c.textBaseline = 'middle';
    [...t].forEach((d, i) => { const X = x + (i - 2.5) * step; c.fillStyle = i === 5 ? RED : '#070604'; c.fillRect(X - step * 0.45, y - h / 2, step * 0.9, h); c.fillStyle = INK; c.fillText(d, X, y + 0.8); });
  }
  private tank(x: number, y: number, r: number, { fuel, low, dark }: Read, f: Face): void {
    const { c } = this, a = (k: number) => Math.PI * (1.1 + k * 0.8); c.lineWidth = 3; c.strokeStyle = RED; c.beginPath(); c.arc(x, y, r, a(0), a(RESERVE)); c.stroke(); c.strokeStyle = f.faint; c.beginPath(); c.arc(x, y, r, a(RESERVE + 0.02), a(1)); c.stroke();
    this.needle(x, y, r - 2, a(fuel), 2, f.needle); c.fillStyle = low && !dark ? (f === BRASS ? '#c0501c' : GOLD) : low ? OFF : f.faint; this.pump(x, y, f === BRASS ? 0.8 : 1);
  }
  /** La pompa, che da spenta è solo un promemoria. */
  private pump(x: number, y: number, k: number): void { const { c } = this; c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = c.fillStyle; c.fillRect(-6, 4, 8, 12); c.fillRect(-7.5, 15, 11, 2); c.lineWidth = 1.5; c.beginPath(); c.moveTo(2, 9); c.lineTo(4.5, 9); c.lineTo(4.5, 14); c.lineTo(7, 14); c.lineTo(7, 7); c.lineTo(4.5, 4.5); c.stroke(); c.fillStyle = '#14110c'; c.fillRect(-4.5, 5.5, 5, 3.5); c.restore(); }
  private needle(x: number, y: number, r: number, q: number, wide: number, colour: string): void { const { c } = this; c.strokeStyle = colour; c.lineWidth = wide; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); c.stroke(); }
  /** Carrozzeria, gomma, motore: si riconoscono dalla sagoma. */
  private lamp(i: number, x: number, y: number, on: boolean): void {
    const { c } = this; c.strokeStyle = c.fillStyle = on ? (i === 2 ? RED : GOLD) : OFF; c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath();
    if (i === 0) { c.moveTo(x - 8, y + 4); c.lineTo(x - 8, y); c.lineTo(x - 4, y - 1); c.lineTo(x - 2, y - 5); c.lineTo(x + 1, y - 5); c.lineTo(x + 2.5, y - 2.5); c.lineTo(x + 4.5, y - 4); c.lineTo(x + 5, y - 1); c.lineTo(x + 8, y); c.lineTo(x + 8, y + 4); c.closePath(); c.stroke(); c.beginPath(); c.arc(x - 4, y + 4.5, 2, 0, 7); c.arc(x + 4, y + 4.5, 2, 0, 7); c.fill(); }
    else if (i === 1) { c.arc(x, y, 6.2, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); for (let k = 0; k < 6; k++) { const q = (k * Math.PI) / 3; c.beginPath(); c.moveTo(x + Math.cos(q) * 6.5, y + Math.sin(q) * 6.5); c.lineTo(x + Math.cos(q) * 8.3, y + Math.sin(q) * 8.3); c.stroke(); } }
    else { c.moveTo(x - 5, y - 3); c.lineTo(x + 3, y - 3); c.lineTo(x + 5, y); c.lineTo(x + 7.5, y); c.lineTo(x + 7.5, y + 5); c.lineTo(x - 2, y + 5); c.lineTo(x - 5, y + 2.5); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(x - 1, y - 3); c.lineTo(x - 1, y - 6); c.moveTo(x - 4, y - 6); c.lineTo(x + 2, y - 6); c.moveTo(x - 5, y); c.lineTo(x - 8, y); c.moveTo(x - 8, y - 2.5); c.lineTo(x - 8, y + 2.5); c.stroke(); }
  }
}
