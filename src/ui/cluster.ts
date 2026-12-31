import { boiling, level, RESERVE } from '../sim/fuel';
import type { World } from '../sim/world';

const W = 172, H = 92, TOP = 200, INK = '#e9dfc6', FAINT = '#8d8470', GOLD = '#e0b322', RED = '#d8502c', OFF = '#3a342a';
/** Ammaccature oltre cui si accende ogni spia: prima la lamiera, poi quello che ci sta sotto. */
export const LAMPS = [30, 55, 80] as const;
/** 0 spenta, 1 accesa, 2 lampeggia. Carrozzeria, gomme, motore. Il fuoristrada non ne ha: Mezzavita non vuole sapere. */
export function lamps(w: World): [number, number, number] {
  const d = w.car === w.heap ? w.job.dents : 0; return [+(d >= LAMPS[0]), +(d >= LAMPS[1]), w.car === w.heap && boiling(w.job) ? 2 : +(d >= LAMPS[2])];
}
/** Spia dei fari, uguale su ogni cruscotto: verde come quelle vere. */
export function beamLamp(c: CanvasRenderingContext2D, x: number, y: number, on: boolean): void {
  c.strokeStyle = c.fillStyle = on ? '#6fce6a' : OFF; c.lineWidth = 1.7; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x + 1, y - 5); c.quadraticCurveTo(x + 9, y - 5, x + 9, y); c.quadraticCurveTo(x + 9, y + 5, x + 1, y + 5); c.closePath(); c.stroke(); if (on) c.fill();
  for (const k of [-4, -0.2, 3.6]) { c.beginPath(); c.moveTo(x - 2, y + k); c.lineTo(x - 8, y + k + 1.8); c.stroke(); }
}
/** Cruscotto dell'interfaccia: velocità, strada fatta, benzina, tre spie dei danni e quella dei fari, nello spazio che prima era di un numero. */
export class Cluster {
  private readonly c: CanvasRenderingContext2D; private readonly u: number; private key = ''; private fuel = 1; private speed = 0;
  constructor(private readonly w: World, el: HTMLCanvasElement) { this.u = Math.max(1.5, Math.min(2, devicePixelRatio)); el.width = W * this.u; el.height = H * this.u; this.c = el.getContext('2d')!; }

  update(dt: number): void {
    const { w, c } = this, soft = 1 - Math.exp(-9 * dt); this.speed += (w.car.speed * 3.6 - this.speed) * Math.min(1, soft * 2); this.fuel += (level(w) - this.fuel) * Math.min(1, soft * 0.4);
    const on = lamps(w), blink = w.time % 0.8 < 0.5, low = level(w) < RESERVE, km = Math.floor(w.job.driven / 100), key = [Math.round(this.speed * 2), Math.round(this.fuel * 200), on.join(''), blink && (on[2] === 2 || !level(w)), low, km, w.job.lights].join();
    if (key === this.key) return; this.key = key;
    c.setTransform(this.u, 0, 0, this.u, 0, 0); c.clearRect(0, 0, W, H); c.fillStyle = '#14110cb8'; c.beginPath(); c.roundRect(0, 0, W, H, 12); c.fill();
    this.dial(56, 56, 44, Math.min(1, this.speed / TOP)); this.odometer(56, 78, km);
    this.tank(138, 40, 26, this.fuel, low, !level(w) && !blink); on.forEach((s, i) => this.lamp(i, 116 + i * 22, 73, s === 1 || (s === 2 && blink))); beamLamp(c, 106, 15, w.job.lights);
  }
  private dial(x: number, y: number, r: number, v: number): void {
    const { c } = this, a = (k: number) => Math.PI * (0.92 + k * 1.16); c.lineCap = 'butt'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 10px Oswald';
    for (let i = 0; i <= 20; i++) { const q = a(i / 20), big = i % 5 === 0; c.strokeStyle = big ? INK : FAINT; c.lineWidth = big ? 2 : 1; c.beginPath(); c.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); c.lineTo(x + Math.cos(q) * (r - (big ? 7 : 4)), y + Math.sin(q) * (r - (big ? 7 : 4))); c.stroke(); if (big) { c.fillStyle = INK; c.fillText(String(i * 10), x + Math.cos(q) * (r - 15), y + Math.sin(q) * (r - 14)); } }
    this.needle(x, y, r - 5, a(v), 2.5); c.fillStyle = INK; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
  }
  private odometer(x: number, y: number, km: number): void {
    const { c } = this, t = String(km % 1_000_000).padStart(6, '0'); c.font = '500 11px Oswald'; c.textAlign = 'center'; c.textBaseline = 'middle';
    [...t].forEach((d, i) => { const X = x + (i - 2.5) * 10; c.fillStyle = i === 5 ? RED : '#070604'; c.fillRect(X - 4.5, y - 7, 9, 14); c.fillStyle = INK; c.fillText(d, X, y + 0.8); });
  }
  private tank(x: number, y: number, r: number, v: number, low: boolean, dark: boolean): void {
    const { c } = this, a = (k: number) => Math.PI * (1.1 + k * 0.8); c.lineWidth = 3; c.strokeStyle = RED; c.beginPath(); c.arc(x, y, r, a(0), a(RESERVE)); c.stroke(); c.strokeStyle = FAINT; c.beginPath(); c.arc(x, y, r, a(RESERVE + 0.02), a(1)); c.stroke();
    this.needle(x, y, r - 2, a(v), 2); c.fillStyle = low && !dark ? GOLD : low ? OFF : FAINT;
    // la pompa, che da spenta è solo un promemoria
    c.fillRect(x - 6, y + 4, 8, 12); c.fillRect(x - 7.5, y + 15, 11, 2); c.strokeStyle = c.fillStyle; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 2, y + 9); c.lineTo(x + 4.5, y + 9); c.lineTo(x + 4.5, y + 14); c.lineTo(x + 7, y + 14); c.lineTo(x + 7, y + 7); c.lineTo(x + 4.5, y + 4.5); c.stroke(); c.fillStyle = '#14110c'; c.fillRect(x - 4.5, y + 5.5, 5, 3.5);
  }
  private needle(x: number, y: number, r: number, q: number, wide: number): void { const { c } = this; c.strokeStyle = GOLD; c.lineWidth = wide; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); c.stroke(); }
  /** Carrozzeria, gomma, motore: si riconoscono dalla sagoma. */
  private lamp(i: number, x: number, y: number, on: boolean): void {
    const { c } = this; c.strokeStyle = c.fillStyle = on ? (i === 2 ? RED : GOLD) : OFF; c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath();
    if (i === 0) { c.moveTo(x - 8, y + 4); c.lineTo(x - 8, y); c.lineTo(x - 4, y - 1); c.lineTo(x - 2, y - 5); c.lineTo(x + 1, y - 5); c.lineTo(x + 2.5, y - 2.5); c.lineTo(x + 4.5, y - 4); c.lineTo(x + 5, y - 1); c.lineTo(x + 8, y); c.lineTo(x + 8, y + 4); c.closePath(); c.stroke(); c.beginPath(); c.arc(x - 4, y + 4.5, 2, 0, 7); c.arc(x + 4, y + 4.5, 2, 0, 7); c.fill(); }
    else if (i === 1) { c.arc(x, y, 6.2, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); for (let k = 0; k < 6; k++) { const q = (k * Math.PI) / 3; c.beginPath(); c.moveTo(x + Math.cos(q) * 6.5, y + Math.sin(q) * 6.5); c.lineTo(x + Math.cos(q) * 8.3, y + Math.sin(q) * 8.3); c.stroke(); } }
    else { c.moveTo(x - 5, y - 3); c.lineTo(x + 3, y - 3); c.lineTo(x + 5, y); c.lineTo(x + 7.5, y); c.lineTo(x + 7.5, y + 5); c.lineTo(x - 2, y + 5); c.lineTo(x - 5, y + 2.5); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(x - 1, y - 3); c.lineTo(x - 1, y - 6); c.moveTo(x - 4, y - 6); c.lineTo(x + 2, y - 6); c.moveTo(x - 5, y); c.lineTo(x - 8, y); c.moveTo(x - 8, y - 2.5); c.lineTo(x - 8, y + 2.5); c.stroke(); }
  }
}
