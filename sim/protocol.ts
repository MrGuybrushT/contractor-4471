import type { Action, PlayerInput, Snapshot } from './world.ts';

/** Cambia quando client e server smettono di capirsi. */
export const PROTOCOL_VERSION = 10;

export type ClientMessage =
  | { type: 'input'; input: PlayerInput }
  | { type: 'sky' }
  | { type: 'action'; action: Action }
  /** Risposta numero `option` alla battuta `turn` della conversazione in corso. */
  | { type: 'reply'; option: number; turn: number }
  /** Un errore del client, da scrivere nel registro del server. */
  | { type: 'error'; text: string };

const ACTIONS: readonly unknown[] = ['use', 'stow', 'tow'] satisfies Action[];

export type ServerMessage =
  | { type: 'welcome'; protocol: number; id: number }
  | { type: 'full' }
  /** `ack` è l'ultimo comando applicato, `tickMs` il costo recente di un passo. */
  | { type: 'state'; state: Snapshot; ack: number; tickMs: number };

const clamp = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null;

/** Interpreta un messaggio del client. Restituisce null se non è valido. */
export function parseClientMessage(text: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.type === 'sky') return { type: 'sky' };
  if (message.type === 'action' && ACTIONS.includes(message.action))
    return { type: 'action', action: message.action as Action };
  if (message.type === 'error' && typeof message.text === 'string')
    // Una riga sola: il registro non deve poter essere falsificato da chi scrive.
    return { type: 'error', text: message.text.slice(0, 600).replace(/[\p{Cc}\s]+/gu, ' ') };
  if (message.type === 'reply') {
    const option = clamp(message.option, 0, 9);
    const turn = clamp(message.turn, 0, 1e6);
    if (option === null || turn === null) return null;
    return { type: 'reply', option: Math.floor(option), turn };
  }
  if (message.type !== 'input' || typeof message.input !== 'object' || !message.input) return null;

  const raw = message.input as Record<string, unknown>;
  const seq = clamp(raw.seq, 0, Number.MAX_SAFE_INTEGER);
  const strafe = clamp(raw.strafe, -1, 1);
  const forward = clamp(raw.forward, -1, 1);
  const rise = clamp(raw.rise, -1, 1);
  const yaw = clamp(raw.yaw, -1e4, 1e4);
  const pitch = clamp(raw.pitch, -1.55, 1.55);
  const aimYaw = clamp(raw.aimYaw, -1e4, 1e4);
  const aimPitch = clamp(raw.aimPitch, -1.55, 1.55);
  if (
    seq === null ||
    strafe === null ||
    forward === null ||
    rise === null ||
    yaw === null ||
    pitch === null ||
    aimYaw === null ||
    aimPitch === null
  )
    return null;
  return {
    type: 'input',
    input: {
      seq,
      strafe,
      forward,
      rise,
      yaw,
      pitch,
      run: raw.run === true,
      fly: raw.fly === true,
      handbrake: raw.handbrake === true,
      repair: raw.repair === true,
      use: raw.use === true,
      inspect: raw.inspect === true,
      switch: raw.switch === true,
      fire: raw.fire === true,
      hook: raw.hook === true,
      aimYaw,
      aimPitch,
    },
  };
}
