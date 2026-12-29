import type { CarState } from '../../sim/car.ts';
import { PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from '../../sim/protocol.ts';
import {
  TICK_RATE,
  type Action,
  type PlayerInput,
  type PlayerState,
  type Snapshot,
} from '../../sim/world.ts';

const TICK_MS = 1000 / TICK_RATE;
/** Margine contro gli arrivi irregolari: meno è più pronto, più è più fluido. */
const DELAY_TICKS = 1.5;
const RETRY_MS = 1000;
const MAX_SAMPLES = 600;

export interface Received {
  state: Snapshot;
  ack: number;
}

export type ConnectionStatus = 'connessione' | 'collegato' | 'pieno' | 'versione';

/** Collegamento al server: manda i comandi e ricostruisce uno stato fluido tra due passi. */
export class Connection {
  id = -1;
  status: ConnectionStatus = 'connessione';
  tickMs = 0;
  /** Ritardi tra comando e fotogramma che ne mostra l'effetto, in ms. */
  latencies: number[] = [];
  private socket: WebSocket | null = null;
  private history: Received[] = [];
  private sent = new Map<number, number>();
  private seq = 0;
  private clockOffset = Infinity;
  private measuredAck = 0;
  private onFirstState: ((state: Snapshot) => void) | null = null;

  constructor() {
    this.connect();
  }

  private connect(): void {
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${scheme}://${location.host}/ws`);
    this.socket = socket;
    socket.onmessage = (event) => this.receive(JSON.parse(event.data) as ServerMessage);
    socket.onclose = () => {
      this.reset();
      if (this.status === 'versione') return;
      if (this.status !== 'pieno') this.status = 'connessione';
      setTimeout(() => this.connect(), this.status === 'pieno' ? 5 * RETRY_MS : RETRY_MS);
    };
  }

  private reset(): void {
    this.id = -1;
    this.history = [];
    this.sent.clear();
    this.measuredAck = this.seq;
    this.clockOffset = Infinity;
  }

  private receive(message: ServerMessage): void {
    if (message.type === 'full') this.status = 'pieno';
    else if (message.type === 'welcome') {
      if (message.protocol !== PROTOCOL_VERSION) {
        this.status = 'versione';
        this.socket?.close();
        return;
      }
      this.id = message.id;
      this.status = 'collegato';
    } else {
      this.history.push({ state: message.state, ack: message.ack });
      if (this.history.length > 40) this.history.shift();
      this.tickMs = message.tickMs;
      this.onFirstState?.(message.state);
      this.onFirstState = null;
      // Il pacchetto più veloce dice quanto distano davvero i due orologi.
      const sample = performance.now() - message.state.tick * TICK_MS;
      if (Math.abs(sample - this.clockOffset) > 500) this.clockOffset = sample;
      else this.clockOffset = Math.min(sample, this.clockOffset + 0.05);
    }
  }

  /** Aspetta il primo stato del server. */
  firstState(): Promise<Snapshot> {
    const { latest } = this;
    if (latest) return Promise.resolve(latest.state);
    return new Promise((resolve) => (this.onFirstState = resolve));
  }

  /** Ultimo stato ricevuto, senza interpolazione. */
  get latest(): Received | null {
    return this.history.at(-1) ?? null;
  }

  /** Va chiamata una volta per passo della simulazione. */
  sendInput(command: Omit<PlayerInput, 'seq'>, now: number): PlayerInput {
    const input = { ...command, seq: ++this.seq };
    if (this.status === 'collegato') {
      this.sent.set(input.seq, now);
      this.send({ type: 'input', input });
    }
    return input;
  }

  act(action: Action): void {
    this.send({ type: 'action', action });
  }

  /** Risposta scelta in una conversazione. */
  reply(option: number, turn: number): void {
    this.send({ type: 'reply', option, turn });
  }

  /** Segnala un errore al registro del server. */
  report(text: string): void {
    // Il server rifiuta i messaggi lunghi.
    this.send({ type: 'error', text: text.slice(0, 600) });
  }

  toggleSky(): void {
    this.send({ type: 'sky' });
  }

  private send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  /** Stato da disegnare adesso, interpolato tra i due passi più vicini. */
  sample(now: number): Snapshot | null {
    if (!this.history.length) return null;
    const tick = (now - this.clockOffset) / TICK_MS - DELAY_TICKS;
    while (this.history.length > 2 && this.history[1].state.tick <= tick) this.history.shift();
    const [a, b = a] = this.history;
    const span = b.state.tick - a.state.tick;
    const t = span ? Math.min(1, Math.max(0, (tick - a.state.tick) / span)) : 1;
    this.recordLatency(t >= 1 ? b.ack : a.ack, now);
    const last = this.history.at(-1)!.state;
    return {
      ...last,
      car:
        a.state.seed === b.state.seed ? interpolateCar(a.state.car, b.state.car, t) : b.state.car,
      raid:
        a.state.seed === b.state.seed && a.state.trip === b.state.trip
          ? { ...last.raid, car: interpolateCar(a.state.raid.car, b.state.raid.car, t) }
          : last.raid,
      night: mix(a.state.night, b.state.night, t),
      players: b.state.players.map((player) => {
        const previous = a.state.players.find((p) => p.id === player.id);
        return previous ? interpolate(previous, player, t) : player;
      }),
    };
  }

  private recordLatency(ack: number, now: number): void {
    if (ack <= this.measuredAck) return;
    const sentAt = this.sent.get(ack);
    if (sentAt !== undefined) this.latencies.push(now - sentAt);
    if (this.latencies.length > MAX_SAMPLES) this.latencies.shift();
    for (const seq of this.sent.keys()) if (seq <= ack) this.sent.delete(seq);
    this.measuredAck = ack;
  }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Per chi guarda da fuori: solo posa e ruote, il resto non ha bisogno di essere fluido. */
function interpolateCar(a: CarState, b: CarState, t: number): CarState {
  const near = (p: number[], q: number[]) => q.map((v, i) => mix(p[i]!, v, t));
  // Due quaternioni opposti sono la stessa rotazione.
  const flip = a.rotation.reduce((sum, v, i) => sum + v * b.rotation[i]!, 0) < 0 ? -1 : 1;
  const rotation = b.rotation.map((v, i) => mix(a.rotation[i]! * flip, v, t));
  const length = Math.hypot(...rotation);
  return {
    ...b,
    position: near(a.position, b.position),
    rotation: rotation.map((v) => v / length),
    wheels: b.wheels.map((w, i) => ({ ...w, angle: mix(a.wheels[i]!.angle, w.angle, t) })),
  };
}

function interpolate(a: PlayerState, b: PlayerState, t: number): PlayerState {
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  return {
    ...b,
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    z: mix(a.z, b.z, t),
    yaw: a.yaw + turn * t,
    pitch: mix(a.pitch, b.pitch, t),
  };
}
