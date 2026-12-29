import type { PlayerInput } from '../../sim/world.ts';

const MOUSE_SPEED = 0.0022;
const STICK_SPEED = 2.6;
const DEAD_ZONE = 0.15;
const MAX_PITCH = 1.5;

const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];

/** Pulsanti del gamepad che valgono come un tasto. */
const PAD_KEYS: Record<number, string> = { 1: 'KeyV', 3: 'KeyE', 9: 'Tab', 12: 'KeyF', 15: 'KeyG' };
/** Durante una conversazione la croce sceglie e il pulsante in basso conferma. */
const TALK_PAD_KEYS: Record<number, string> = {
  ...PAD_KEYS,
  0: 'Enter',
  12: 'ArrowUp',
  13: 'ArrowDown',
};
const MOUSE_KEYS: Record<number, string> = { 0: 'KeyE', 2: 'KeyQ' };
/** Alla guida lo sguardo torna in avanti dopo questi secondi senza mouse. */
const LOOK_REST = 1.4;
const MAX_LOOK = 2.5;

/** Tastiera, mouse e gamepad. Lo sguardo è locale, il movimento lo decide il server. */
export class Controls {
  yaw = 0;
  pitch = -0.03;
  fly = false;
  /** Si sta parlando con qualcuno: rotella e croce scelgono la risposta. */
  talking = false;
  /** Dove finirebbe un colpo sparato adesso, nel mondo. */
  readonly aim = { yaw: 0, pitch: 0 };
  gamepad: string | null = null;
  /** Alla guida `yaw` e `pitch` sono relativi all'auto. */
  private driving = false;
  private restless = 0;
  private readonly held = new Set<string>();
  private readonly padHeld = new Set<number>();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onKey: (code: string) => void,
  ) {
    canvas.addEventListener('click', () => {
      if (!this.locked) void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    });
    // A piedi il mouse lavora: tasto sinistro come E, destro come Q.
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('mousedown', ({ button }) => {
      if (this.driving && this.locked && button === 0 && !this.talking) this.held.add('Mouse0');
      if (this.driving && this.locked && button === 2) this.held.add('Mouse2');
      const code = MOUSE_KEYS[button];
      if (!code || !this.locked || this.driving) return;
      this.held.add(code);
      this.press(code);
    });
    window.addEventListener('mouseup', ({ button }) => {
      if (button === 0) this.held.delete('Mouse0');
      if (button === 2) this.held.delete('Mouse2');
      const code = MOUSE_KEYS[button];
      if (code) this.held.delete(code);
    });
    canvas.addEventListener(
      'wheel',
      ({ deltaY }) => {
        if (this.talking && deltaY) this.press(deltaY > 0 ? 'ArrowDown' : 'ArrowUp');
      },
      { passive: true },
    );
    document.addEventListener('mousemove', (event) => {
      if (this.locked) this.look(-event.movementX * MOUSE_SPEED, -event.movementY * MOUSE_SPEED);
    });
    window.addEventListener('keydown', (event) => {
      // Le scorciatoie del browser restano del browser.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (['Space', 'Tab'].includes(event.code) || event.code.startsWith('Arrow'))
        event.preventDefault();
      if (!event.repeat) {
        this.press(event.code);
      }
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  private press(code: string): void {
    if (code === 'KeyF' && !this.driving) this.fly = !this.fly;
    this.onKey(code);
  }

  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  /** Passa da pedone a guidatore e viceversa. `heading` è la direzione da guardare da qui in poi. */
  setDriving(driving: boolean, heading: number): void {
    this.driving = driving;
    this.fly = false;
    this.yaw = driving ? 0 : heading;
    this.pitch = driving ? 0 : -0.05;
  }

  /** Volta lo sguardo, per esempio all'arrivo in officina. */
  face(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = pitch;
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  read(dt: number): Omit<PlayerInput, 'seq'> {
    const axis = (plus: string[], minus: string[]) =>
      Number(plus.some((k) => this.held.has(k))) - Number(minus.some((k) => this.held.has(k)));
    let strafe = axis(RIGHT, LEFT);
    let forward = axis(FORWARD, BACK);
    let rise = axis(['Space'], ['KeyC']);
    let run = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
    let handbrake = this.held.has('Space');
    let repair = this.held.has('KeyR');
    let use = this.held.has('KeyE');
    let inspect = this.held.has('KeyQ');
    let lever = this.held.has('KeyX');
    let hook = this.held.has('Mouse2') || this.held.has('KeyF');
    let fire = this.held.has('Mouse0') || this.held.has('KeyC');

    const pad = this.findGamepad();
    this.gamepad = pad?.id ?? null;
    if (pad) {
      const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes.map((v) =>
        Math.abs(v) < DEAD_ZONE ? 0 : v,
      );
      strafe += lx;
      // Alla guida la leva sinistra sterza soltanto.
      if (!this.driving) forward -= ly;
      const pedals = (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
      if (this.driving) forward = pedals || forward;
      else rise += pedals;
      const pressed = (button: number) => pad.buttons[button]?.pressed ?? false;
      run ||= pressed(10);
      handbrake ||= pressed(0);
      repair ||= pressed(2);
      use ||= pressed(3);
      inspect ||= pressed(2);
      fire ||= pressed(5);
      hook ||= pressed(4);
      lever ||= !this.talking && pressed(13);
      this.look(-rx * STICK_SPEED * dt, -ry * STICK_SPEED * dt);
      for (const [button, code] of Object.entries(this.talking ? TALK_PAD_KEYS : PAD_KEYS)) {
        const index = Number(button);
        if (!pressed(index)) this.padHeld.delete(index);
        else if (!this.padHeld.has(index)) {
          this.padHeld.add(index);
          this.press(code);
        }
      }
    }
    const clamp = (v: number) => Math.min(1, Math.max(-1, v));
    return {
      strafe: clamp(strafe),
      forward: clamp(forward),
      rise: clamp(rise),
      yaw: this.yaw,
      pitch: this.pitch,
      run,
      fly: this.fly,
      handbrake: this.driving && handbrake,
      repair,
      switch: lever,
      fire: this.driving && !this.talking && fire,
      hook: this.driving && !this.talking && hook,
      aimYaw: this.aim.yaw,
      aimPitch: this.aim.pitch,
      use: !this.driving && use,
      inspect: !this.driving && inspect,
    };
  }

  /** Alla guida, senza muovere il mouse, si torna piano a guardare la strada. */
  relax(dt: number, moving: boolean): void {
    this.restless = Math.max(0, this.restless - dt);
    if (!this.driving || !moving || this.restless > 0) return;
    const keep = Math.exp(-3 * dt);
    this.yaw *= keep;
    this.pitch *= keep;
  }

  private look(yaw: number, pitch: number): void {
    if (!yaw && !pitch) return;
    this.restless = LOOK_REST;
    if (this.driving) this.yaw = Math.min(MAX_LOOK, Math.max(-MAX_LOOK, this.yaw + yaw));
    else this.yaw = Math.atan2(Math.sin(this.yaw + yaw), Math.cos(this.yaw + yaw));
    this.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, this.pitch + pitch));
  }

  /** Su HTTP in LAN alcuni browser non espongono i gamepad. */
  get gamepadAvailable(): boolean {
    return window.isSecureContext && 'getGamepads' in navigator;
  }

  private findGamepad(): Gamepad | null {
    if (!this.gamepadAvailable) return null;
    return navigator.getGamepads().find((pad) => pad?.connected) ?? null;
  }
}
