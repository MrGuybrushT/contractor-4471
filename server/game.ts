import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { PROTOCOL_VERSION, parseClientMessage, type ServerMessage } from '../sim/protocol.ts';
import type { RaidPhase } from '../sim/raid.ts';
import {
  TICK_RATE,
  act,
  addPlayer,
  createWorld,
  queueInput,
  removePlayer,
  reply,
  snapshot,
  step,
  toggleSky,
} from '../sim/world.ts';

const MAX_MESSAGE_BYTES = 1024;
const MAX_BUFFERED_BYTES = 64 * 1024;
const PING_INTERVAL_MS = 5000;
/** Errori scritti nel registro per ogni collegamento: un client rotto non deve riempirlo. */
const MAX_REPORTS = 10;
/** Oltre questo ritardo il tempo perso non si recupera: meglio rallentare che accumulare. */
const MAX_STEPS_PER_WAKE = 6;

const RAID_LOG: Record<RaidPhase, string> = {
  waiting: 'in attesa',
  chase: 'all’inseguimento',
  race: 'in corsa',
  beaten: 'sconfitto',
  leaving: 'in partenza',
  gone: 'finito',
};

/** Fa girare la simulazione e la collega ai client WebSocket. */
export class Game {
  readonly world;
  private readonly sockets = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_MESSAGE_BYTES,
  });
  private readonly clients = new Map<number, WebSocket>();
  private readonly alive = new WeakSet<WebSocket>();
  private readonly timers: NodeJS.Timeout[] = [];
  private tickMs = 0;
  /** Ultimi fatti scritti nel registro. */
  private facts = '';

  constructor(seed = Math.floor(Math.random() * 2147483000)) {
    this.world = createWorld(seed);
  }

  attach(server: Server): void {
    server.on('upgrade', (request, socket, head) => {
      if (request.url !== '/ws' || !isSameOrigin(request)) {
        socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        return;
      }
      this.sockets.handleUpgrade(request, socket, head, (ws) => this.join(ws));
    });
  }

  start(): void {
    const stepMs = 1000 / TICK_RATE;
    let next = performance.now() + stepMs;
    this.timers.push(
      setInterval(() => {
        const now = performance.now();
        if (now < next) return;
        let steps = 0;
        while (now >= next && steps < MAX_STEPS_PER_WAKE) {
          // Senza nessuno collegato il mondo sta fermo e il portatile ringrazia.
          if (this.clients.size) this.tick();
          next += stepMs;
          steps++;
        }
        if (now >= next) next = now + stepMs;
        if (this.clients.size) this.broadcast();
      }, 4),
      setInterval(() => this.dropDeadClients(), PING_INTERVAL_MS),
    );
  }

  stop(): void {
    for (const timer of this.timers) clearInterval(timer);
    for (const ws of this.clients.values()) ws.close(1001);
    this.sockets.close();
  }

  status() {
    return { players: this.clients.size, tick: this.world.tick, tickMs: this.tickMs };
  }

  private tick(): void {
    const start = performance.now();
    step(this.world);
    this.log();
    this.tickMs += (performance.now() - start - this.tickMs) * 0.05;
  }

  /** Scrive nel registro i passaggi importanti: se qualcosa va storto si sa a che punto si era. */
  private log(): void {
    const { trip, arrived, leg, car, bazaar, career, raid } = this.world;
    const { sold, towed } = bazaar;
    const stage = sold
      ? `venduta per ${sold.price} crediti a ${sold.client ?? 'peso'}`
      : arrived
        ? `al bazar${towed ? ' col carro attrezzi' : ''}`
        : 'in viaggio';
    const facts = `viaggio ${trip} (tratta ${leg.seed}, ${car.model}): ${stage}, affari ${career.deals}, incontro ${raid.kind} ${RAID_LOG[raid.phase]}`;
    if (facts === this.facts) return;
    this.facts = facts;
    console.log(`${new Date().toISOString()} ${facts}`);
  }

  private join(ws: WebSocket): void {
    // Un errore di protocollo chiude la connessione: basta gestire "close".
    ws.on('error', () => {});
    const player = addPlayer(this.world);
    if (!player) {
      send(ws, { type: 'full' });
      ws.close(1013);
      return;
    }
    this.clients.set(player.id, ws);
    this.alive.add(ws);
    send(ws, { type: 'welcome', protocol: PROTOCOL_VERSION, id: player.id });

    let reports = 0;
    ws.on('pong', () => this.alive.add(ws));
    ws.on('message', (data, isBinary) => {
      const message = isBinary ? null : parseClientMessage(data.toString());
      if (message?.type === 'input') queueInput(player, message.input);
      else if (message?.type === 'action') act(this.world, player, message.action);
      else if (message?.type === 'reply') reply(this.world, player, message.option, message.turn);
      else if (message?.type === 'sky') toggleSky(this.world);
      else if (message?.type === 'error' && reports++ < MAX_REPORTS)
        console.error(`${new Date().toISOString()} errore nel browser: ${message.text}`);
    });
    ws.on('close', () => {
      this.clients.delete(player.id);
      removePlayer(this.world, player.id);
    });
  }

  private broadcast(): void {
    const state = snapshot(this.world);
    for (const [id, ws] of this.clients) {
      // Un client lento perde qualche stato invece di riempire la memoria del server.
      if (ws.readyState !== ws.OPEN || ws.bufferedAmount > MAX_BUFFERED_BYTES) continue;
      const ack = this.world.players.get(id)?.input.seq ?? 0;
      send(ws, { type: 'state', state, ack, tickMs: this.tickMs });
    }
  }

  private dropDeadClients(): void {
    for (const ws of this.clients.values()) {
      if (!this.alive.has(ws)) ws.terminate();
      else {
        this.alive.delete(ws);
        ws.ping();
      }
    }
  }
}

function send(ws: WebSocket, message: ServerMessage): void {
  ws.send(JSON.stringify(message));
}

/** Un sito qualunque aperto dallo stesso browser non deve potersi collegare alla partita. */
export function isSameOrigin(request: IncomingMessage): boolean {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}
