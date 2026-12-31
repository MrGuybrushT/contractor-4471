import type { Car } from '../sim/car';
import type { Impact } from '../sim/world';
import { clamp } from '../sim/math';

/** Tutto sintetizzato: un otto cilindri stanco, gomme, vento e lamiera. Nessun file audio. */
export class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode;
  private engine!: { osc: OscillatorNode[]; gain: GainNode; tone: BiquadFilterNode; breath: GainNode }; private tyre!: { gain: GainNode; f: BiquadFilterNode; howl: OscillatorNode; hg: GainNode }; private wind!: { gain: GainNode; f: BiquadFilterNode }; private noise!: AudioBuffer;
  private quiet = 0;

  start(volume: number): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext()), g = (v: number, to: AudioNode) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }, filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination); this.out = g(volume, comp);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); { const d = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.6 + w * 0.4; d[i] = b; } }
    const hiss = (to: AudioNode) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(to); s.start(); };
    // motore: scoppi irregolari di un V8 a croce, cioè armoniche pari e mezzi ordini insieme
    const eg = g(0, this.out), tone = filter('lowpass', 500, 0.8, eg), drive = c.createWaveShaper(); { const k = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; k[i] = Math.tanh(x * 2.6); } drive.curve = k; } drive.connect(tone);
    const wave = (h: number[]) => { const re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((v, i) => { im[i + 1] = v * Math.cos(i * 1.7); re[i + 1] = v * Math.sin(i * 1.7); }); return c.createPeriodicWave(re, im); };
    const osc = [wave([0.35, 0.3, 0.22, 1, 0.2, 0.34, 0.16, 0.62, 0.1, 0.18, 0.08, 0.34, 0.05, 0.1, 0.05, 0.2]), wave([0.2, 0.5, 0.1, 0.8, 0.12, 0.3, 0.1, 0.3])].map((w, i) => { const o = c.createOscillator(); o.setPeriodicWave(w); o.detune.value = i ? 7 : -4; o.connect(g(i ? 0.35 : 0.5, drive)); o.start(); return o; });
    const breath = g(0, eg); hiss(filter('bandpass', 420, 0.7, breath)); this.engine = { osc, gain: eg, tone, breath };
    const tg = g(0, this.out), tf = filter('bandpass', 900, 2.2, tg); hiss(tf); const hg = g(0, this.out), hf = filter('bandpass', 760, 3, hg), howl = c.createOscillator(); howl.type = 'sawtooth'; howl.frequency.value = 610; howl.connect(hf); howl.start(); this.tyre = { gain: tg, f: tf, howl, hg };
    const wg = g(0, this.out), wf = filter('lowpass', 400, 0.3, wg); hiss(wf); this.wind = { gain: wg, f: wf };
  }
  /** Il browser tiene muto l'audio finché non c'è un clic o un tasto: il controller può non bastare. */
  get muted(): boolean { return this.ctx?.state === 'suspended'; }
  volume(v: number): void { if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  pause(on: boolean): void { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }

  update(car: Car, inside: boolean, wet: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, { rpm, load } = car, f = rpm / 120, slip = Math.max(car.slip[0] * 0.8, car.slip[1]), v = clamp(car.speed / 38, 0, 1), set = (p: AudioParam, x: number, k = 0.04) => p.setTargetAtTime(x, t, k);
    const lope = 1 + 0.02 * Math.sin(t * 31) * clamp(1 - rpm / 2200, 0, 1);
    for (const o of this.engine.osc) set(o.frequency, f * lope, 0.02);
    set(this.engine.tone.frequency, 260 + rpm * 0.16 + load * (900 + rpm * 0.28) * (inside ? 0.6 : 1)); set(this.engine.gain.gain, 0.10 + load * 0.16 + (rpm / 6000) * 0.05); set(this.engine.breath.gain, load * 0.35 * (rpm / 5500));
    set(this.tyre.gain.gain, slip * (0.22 + 0.2 * v) + v * 0.05, 0.06); set(this.tyre.f.frequency, 500 + v * 700 + slip * 500);
    set(this.tyre.hg.gain, clamp(slip - 0.35, 0, 1) * 0.16 * (1 - wet * 0.5) * clamp(car.speed / 9, 0, 1), 0.07); set(this.tyre.howl.frequency, 560 + car.speed * 7 + Math.sin(t * 17) * 22, 0.05);
    set(this.wind.gain.gain, v * v * (inside ? 0.16 : 0.3), 0.2); set(this.wind.f.frequency, 250 + v * 900, 0.2);
  }

  /** Il motore di chi insegue, più acido, e il motorino d'avviamento. */
  private other: { o: OscillatorNode; g: GainNode; f: BiquadFilterNode } | null = null; private starter: { o: OscillatorNode; g: GainNode } | null = null;
  extras(rpm: number, load: number, dist: number, cranking: boolean): void {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    if (!this.other) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f).connect(g).connect(this.out); o.start(); this.other = { o, g, f }; }
    if (!this.starter) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'square'; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.2; g.gain.value = 0; o.connect(f).connect(g).connect(this.out); o.start(); this.starter = { o, g }; }
    const near = clamp(1 - dist / 70, 0, 1) ** 2; this.other.o.frequency.setTargetAtTime(rpm / 30, t, 0.03); this.other.f.frequency.setTargetAtTime(300 + rpm * 0.25 + load * 900, t, 0.05); this.other.g.gain.setTargetAtTime(rpm > 100 ? near * (0.07 + load * 0.09) : 0, t, 0.08);
    this.starter.o.frequency.setTargetAtTime(92 + 14 * Math.sin(t * 26), t, 0.01); this.starter.g.gain.setTargetAtTime(cranking ? 0.16 + 0.06 * Math.sin(t * 26) : 0, t, 0.03);
  }
  /** Colpo di tosse, moneta, pezzo montato, clacson: due note bastano. */
  cue(kind: string): void {
    const c = this.ctx; if (!c) return; const t = c.currentTime, note = (f: number, at: number, d: number, g: number, type: OscillatorType = 'square', to = f) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(to, t + at + d); a.gain.setValueAtTime(0, t + at); a.gain.linearRampToValueAtTime(g, t + at + 0.01); a.gain.exponentialRampToValueAtTime(0.0005, t + at + d); o.connect(a).connect(this.out); o.start(t + at); o.stop(t + at + d + 0.02); };
    if (kind === 'citofono') { for (let i = 0, a = 0.35; i < 13; i++) { const d = 0.05 + Math.random() * 0.09; note(150 + Math.random() * 190, a, d, 0.05, i % 4 === 3 ? 'square' : 'sawtooth', 120 + Math.random() * 260); a += d + (i % 5 === 4 ? 0.13 : 0.02); } }
    else if (kind === 'voce') { for (let i = 0, a = 0; i < 11; i++) { const d = 0.05 + Math.random() * 0.05; note(330 + 70 * Math.sin(i * 1.9) + Math.random() * 60, a, d, 0.045, 'triangle', 380 + Math.random() * 120); a += d + (i % 4 === 3 ? 0.09 : 0.012); } }
    else if (kind === 'boom') { this.quiet = 0; this.impact({ kind: 'crash', speed: 30, x: 0, y: 0, z: 0 }); note(58, 0, 2.2, 0.95, 'sine', 22); note(110, 0, 0.7, 0.5, 'sawtooth', 30); note(46, 0.12, 2.8, 0.6, 'triangle', 20); for (let i = 0; i < 7; i++) note(500 + Math.random() * 900, 0.9 + i * 0.17, 0.16, 0.07, 'triangle', 300); }
    else if (kind === 'scoppio') { this.quiet = 0; this.impact({ kind: 'crash', speed: 24, x: 0, y: 0, z: 0 }); note(72, 0, 1.3, 0.8, 'sine', 26); note(140, 0, 0.4, 0.4, 'sawtooth', 36); for (let i = 0; i < 5; i++) note(700 + Math.random() * 700, 0.5 + i * 0.14, 0.12, 0.05, 'triangle', 400); }
    else if (kind === 'squillo') { for (const a of [0, 0.7]) for (let i = 0; i < 8; i++) note(i % 2 ? 980 : 784, a + i * 0.055, 0.05, 0.08, 'square'); }
    else if (kind === 'crollo') { this.impact({ kind: 'crash', speed: 16, x: 0, y: 0, z: 0 }); note(64, 0, 0.9, 0.7, 'sine', 26); for (let i = 0; i < 9; i++) note(260 + Math.random() * 300, 0.25 + i * 0.11, 0.1, 0.05, 'sine', 90); }
    else if (kind === 'salvato') { note(330, 0, 0.5, 0.07, 'triangle', 262); note(196, 0.4, 0.9, 0.07, 'triangle', 165); }
    else if (kind === 'messaggio') { note(880, 0, 0.09, 0.07, 'triangle'); note(1175, 0.11, 0.16, 0.07, 'triangle'); }
    else if (kind === 'vetro') note(88, 0, 0.8, 0.07, 'sawtooth', 112);
    else if (kind === 'riavvio') { note(92, 0, 0.45, 0.14, 'square', 108); note(60, 0.45, 0.3, 0.3, 'sawtooth', 90); }
    else if (kind === 'soldi') { note(240, 0, 0.09, 0.2, 'triangle', 160); note(1180, 0.12, 0.3, 0.08, 'triangle', 1160); note(1570, 0.2, 0.4, 0.07, 'triangle', 1550); }
    else if (kind === 'sparo') { note(900, 0, 0.07, 0.3, 'square', 120); note(2400, 0.03, 0.3, 0.06, 'sawtooth', 700); }
    else if (kind === 'gancio') { note(62, 0, 0.4, 0.75, 'sine', 30); for (const f of [417, 688, 1131, 1870]) note(f, 0, 0.55, 0.13, 'triangle', f * 0.97); }
    else if (kind === 'strappo') { note(1500, 0, 0.12, 0.2, 'square', 260); note(150, 0.05, 0.5, 0.4, 'sawtooth', 42); for (const f of [530, 910]) note(f, 0.08, 0.35, 0.1, 'triangle', f * 0.8); }
    else if (kind === 'argano') { for (let i = 0; i < 16; i++) note(310, i * 0.13, 0.035, 0.09, 'square', 180); }
    else if (kind === 'campana') { for (const a of [0, 0.19]) for (const [f, g] of [[1318, 0.16], [2640, 0.07], [3570, 0.035]] as const) note(f, a, 0.75, g, 'sine', f * 0.998); }
    else if (kind === 'risata') { for (let i = 0; i < 9; i++) note(520 + 180 * Math.sin(i * 1.3) + i * 22, 0.12 + i * 0.13, 0.09, 0.06, 'triangle', 380 + i * 18); note(3200, 0, 0.5, 0.03, 'sawtooth', 1400); }
    else if (kind === 'tonfo') { note(74, 0, 0.35, 0.7, 'sine', 34); note(190, 0.02, 0.12, 0.25, 'triangle', 80); }
    else if (kind === 'colpo') { note(70, 0, 0.28, 0.5, 'sawtooth', 38); note(120, 0.09, 0.2, 0.3, 'sawtooth', 55); } else if (kind === 'fuga') { for (const f of [392, 494]) { note(f, 0, 0.5, 0.09); note(f, 0.62, 0.9, 0.09); } }
    else if (kind === 'pezzo') { note(210, 0, 0.12, 0.3, 'triangle', 150); note(620, 0.13, 0.25, 0.12, 'triangle', 600); } else if (kind === 'seminato') { note(392, 0, 0.18, 0.12, 'triangle'); note(523, 0.16, 0.4, 0.12, 'triangle'); }
    else if (kind === 'preso' || kind === 'ingolfato' || kind === 'vuoto') note(180, 0, 0.5, 0.14, 'sawtooth', 70);
  }

  /** Uno scatto del contatore Geiger. */
  tick(): void {
    const c = this.ctx; if (!c) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 2600; a.gain.setValueAtTime(0.16, t); a.gain.exponentialRampToValueAtTime(0.0005, t + 0.012); s.connect(f).connect(a).connect(this.out); s.start(t, Math.random()); s.stop(t + 0.015);
  }
  impact(e: Impact): void {
    const c = this.ctx; if (!c || c.currentTime < this.quiet) return; this.quiet = c.currentTime + 0.035;
    const t = c.currentTime, p = clamp(e.speed / 14, 0.05, 1), burst = (f: number, q: number, g: number, d: number, type: BiquadFilterType = 'bandpass') => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + d); s.connect(b).connect(a).connect(this.out); s.start(t, Math.random()); s.stop(t + d); };
    const tone = (f: number, g: number, d: number, drop = 0.6) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * drop, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(a).connect(this.out); o.start(t); o.stop(t + d); };
    if (e.kind === 'land') { tone(70, 0.7 * p + 0.15, 0.22); burst(260, 0.8, 0.4 * p, 0.18, 'lowpass'); return; }
    if (e.kind === 'crash') { tone(95, 0.9 * p, 0.25); burst(340, 0.7, 0.9 * p, 0.3); for (const f of [410, 687, 1123, 1790]) tone(f * (0.92 + Math.random() * 0.16), 0.10 * p, 0.2 + Math.random() * 0.35, 0.97); if (p > 0.45) burst(4200, 1.2, 0.22 * p, 0.5); return; }
    if (e.what === 'drum' || e.what === 'can') { for (const f of e.what === 'drum' ? [118, 231, 388, 602] : [340, 560, 905, 1410]) tone(f * (0.94 + Math.random() * 0.12), 0.2 * p + 0.03, 0.35 + Math.random() * 0.2, 0.98); burst(900, 1, 0.3 * p, 0.08); }
    else if (e.what === 'trash' || e.what === 'box' || e.what === 'tyre') burst(e.what === 'tyre' ? 180 : 700, 0.6, 0.55 * p + 0.05, 0.14, 'lowpass');
    else { burst(1500, 1.4, 0.4 * p + 0.04, 0.09); tone(260 + Math.random() * 160, 0.15 * p, 0.1); }
  }
}
