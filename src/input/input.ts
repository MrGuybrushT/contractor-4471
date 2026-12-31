import { clamp } from '../sim/math';
import type { Controls } from '../sim/car';
import type { Settings } from '../settings';

export type Action = 'view' | 'interact' | 'back' | 'menu' | 'rescue' | 'accept' | 'up' | 'down' | 'left' | 'right' | 'phone' | 'pick' | 'lights' | 'gas';
export type Device = 'tastiera' | 'pad';

const KEYS: Record<string, Action[]> = { KeyV: ['view'], KeyE: ['interact'], Escape: ['menu', 'back'], KeyR: ['rescue'], KeyQ: ['phone'], KeyZ: ['pick'], KeyL: ['lights'], KeyX: ['gas'], Enter: ['accept'], ArrowUp: ['up'], ArrowDown: ['down'], ArrowLeft: ['left'], ArrowRight: ['right'] };
/** Disposizione standard dei controller: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Vista, 9 Menu, 12-15 croce. */
const PAD: Record<number, Action[]> = { 0: ['accept'], 1: ['back'], 2: ['interact'], 3: ['view'], 4: ['gas'], 5: ['lights'], 8: ['rescue'], 9: ['menu'], 12: ['up'], 13: ['down'], 14: ['left'], 15: ['right'] };

/** Zona morta con ripartenza da zero, poi curva: precisa al centro, piena in fondo. */
export function shape(v: number, dead: number, curve: number): number {
  const a = Math.abs(v); return a <= dead ? 0 : Math.sign(v) * clamp((a - dead) / (0.97 - dead), 0, 1) ** curve;
}

/** Traduce tastiera, mouse e controller nelle azioni del gioco. */
export class Input {
  device: Device = 'tastiera';
  readonly controls: Controls = { steer: 0, gas: 0, brake: 0, handbrake: false };
  readonly look = { x: 0, y: 0 };
  padName = '';
  private keys = new Set<string>(); private actions: Action[] = []; private held = new Set<number>(); private stick = 0; private mouse = { x: 0, y: 0 }; private repeat = 0;

  constructor(el: HTMLElement, private readonly playing: () => boolean, private readonly choosing: () => boolean = () => false) {
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(Arrow|Space)/.test(e.code) || (e.code === 'Enter' && !playing())) e.preventDefault();
      this.device = 'tastiera'; this.keys.add(e.code); if (!e.repeat || e.code.startsWith('Arrow')) this.actions.push(...(KEYS[e.code] ?? []));
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    let drag = false;
    el.addEventListener('pointerdown', () => { drag = true; }); addEventListener('pointerup', () => { drag = false; });
    addEventListener('pointermove', (e) => { if (playing() && (document.pointerLockElement || drag)) { this.mouse.x += e.movementX; this.mouse.y += e.movementY; } });
  }

  /** Da chiamare una volta per fotogramma. */
  poll(s: Settings, speed: number, dt: number): Action[] {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.buttons.length >= 10) ?? null, c = this.controls, k = (...n: string[]) => n.some((x) => this.keys.has(x)), out = this.actions; this.actions = [];
    this.padName = pad?.id ?? '';
    // la tastiera è tutto o niente: lo sterzo sale più piano quando si va forte
    const want = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), rate = (want === 0 || want * this.stick < 0 ? 9 : 5.5 - 2.8 * clamp(speed / 30, 0, 1)) * s.keySteer * dt;
    this.stick += clamp(want - this.stick, -rate, rate);
    c.steer = this.stick; c.gas = k('KeyW', 'ArrowUp') ? 1 : 0; c.brake = k('KeyS', 'ArrowDown') ? 1 : 0; c.handbrake = k('Space');
    this.look.x = this.mouse.x * 0.0026 * s.look; this.look.y = -this.mouse.y * 0.0022 * s.look; this.mouse.x = this.mouse.y = 0;
    if (pad) {
      const b = (i: number) => pad.buttons[i]?.value ?? 0, sx = pad.axes[0] ?? 0, sy = pad.axes[1] ?? 0, lx = shape(pad.axes[2] ?? 0, 0.12, 1.8), ly = shape(pad.axes[3] ?? 0, 0.12, 1.8);
      for (let i = 0; i < pad.buttons.length; i++) { const on = pad.buttons[i]!.pressed || b(i) > 0.5; if (on && !this.held.has(i)) { this.held.add(i); this.device = 'pad'; out.push(...(PAD[i] ?? [])); } else if (!on) this.held.delete(i); }
      if (Math.abs(sx) > 0.3 || lx || ly) this.device = 'pad';
      // nei menu anche la levetta muove il fuoco
      if (!this.playing() || this.choosing()) { this.repeat -= dt; const v = Math.abs(sy) > 0.6 ? (sy > 0 ? 'down' : 'up') : Math.abs(sx) > 0.6 ? (sx > 0 ? 'right' : 'left') : null; if (!v) this.repeat = 0; else if (this.repeat <= 0) { out.push(v); this.repeat = 0.22; } }
      if (this.device === 'pad') { c.steer = shape(sx, s.deadzone, s.curve); c.gas = Math.max(c.gas, shape(b(7), 0.04, 1)); c.brake = Math.max(c.brake, shape(b(6), 0.04, 1)); c.handbrake ||= b(0) > 0.5; }
      this.look.x += lx * 2.8 * dt * s.look; this.look.y -= ly * 1.7 * dt * s.look;
    }
    return out;
  }

  /** Vibrazione, dove il browser la offre. Nessuna informazione passa solo da qui. */
  rumble(power: number, ms: number): void {
    if (this.device !== 'pad') return;
    const p = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected);
    void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(power, 0, 1), weakMagnitude: clamp(power * 0.7, 0, 1) }).catch(() => undefined);
  }
}
