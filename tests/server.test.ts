import { X509Certificate } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { get } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { startApp, type App } from '../server/app.ts';
import { loadCertificate } from '../server/certificate.ts';
import type { ServerMessage } from '../sim/protocol.ts';
import { yardZ } from '../sim/leg.ts';
import { createPart } from '../sim/parts.ts';
import { MAX_PLAYERS, idleInput } from '../sim/world.ts';

type State = Extract<ServerMessage, { type: 'state' }>;

let root: string;
let app: App;
let port: number;
const open: WebSocket[] = [];

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'vcd-'));
  await mkdir(join(root, 'client'));
  await writeFile(join(root, 'client/index.html'), '<title>prova</title>');
  app = await startApp({
    clientDir: join(root, 'client'),
    dataDir: join(root, 'dati'),
    httpPort: 0,
    httpsPort: 0,
    lanIp: '192.168.1.50',
  });
  port = (app.http.address() as AddressInfo).port;
});

afterEach(async () => {
  for (const ws of open.splice(0)) ws.terminate();
  await app.close();
  await rm(root, { recursive: true });
});

class Client {
  readonly messages: ServerMessage[] = [];
  constructor(readonly ws: WebSocket) {
    open.push(ws);
    ws.on('message', (data) => this.messages.push(JSON.parse(data.toString())));
    ws.on('error', () => {});
  }
  get state() {
    return this.messages.findLast((m): m is State => m.type === 'state');
  }
  get id() {
    return this.messages.find((m) => m.type === 'welcome')?.id;
  }
}

const connect = (options = {}) => new Client(new WebSocket(`ws://127.0.0.1:${port}/ws`, options));
const until = (check: () => unknown) =>
  expect.poll(() => Boolean(check()), { timeout: 3000, interval: 10 }).toBe(true);

describe('partita', () => {
  it('mostra la stessa scena a due client e fa rientrare chi cade', async () => {
    const [a, b] = [connect(), connect()];
    await until(() => a.state?.state.players.length === 2 && b.state?.state.players.length === 2);
    const [driver, walker] = [a, b];
    const { world } = app.game;
    for (const part of world.car.parts) Object.assign(part, createPart(1, 0));
    Object.assign(world.players.get(driver.id!)!, { x: -1.7, z: yardZ(world.leg) });
    const look = { ...idleInput(), yaw: -Math.PI / 2, pitch: -0.4 };
    driver.ws.send(JSON.stringify({ type: 'input', input: look }));
    await until(() => world.players.get(driver.id!)!.input.pitch < 0);
    driver.ws.send(JSON.stringify({ type: 'action', action: 'use' }));
    await until(() => walker.state!.state.driver === driver.id);
    const startZ = driver.state!.state.car.position[2]!;

    let seq = 0;
    const drive = setInterval(
      () =>
        driver.ws.send(
          JSON.stringify({ type: 'input', input: { ...idleInput(), seq: ++seq, forward: 1 } }),
        ),
      10,
    );
    driver.ws.send(JSON.stringify({ type: 'sky' }));
    await until(
      () => walker.state!.state.car.position[2]! < startZ - 1 && walker.state!.state.night > 0,
    );
    clearInterval(drive);
    await until(() => driver.state!.ack === seq);
    expect(walker.state!.ack).toBe(0);

    a.ws.terminate();
    await until(() => b.state!.state.players.length === 1);
    const again = connect();
    await until(() => again.state?.state.players.length === 2);
  });

  it('avvisa quando il bazar è pieno', async () => {
    const clients = Array.from({ length: MAX_PLAYERS }, () => connect());
    await until(() => clients.every((c) => c.id !== undefined));
    const extra = connect();
    await until(() => extra.messages.some((m) => m.type === 'full'));
    await until(() => extra.ws.readyState === WebSocket.CLOSED);
  });

  it('ignora i messaggi storti, chiude quelli enormi, rifiuta altri siti', async () => {
    const client = connect();
    await until(() => client.state);
    client.ws.send('{"type":');
    client.ws.send(Buffer.from([1, 2, 3]));
    const tick = client.state!.state.tick;
    await until(() => client.state!.state.tick > tick + 5);
    client.ws.send('x'.repeat(5000));
    await until(() => client.ws.readyState === WebSocket.CLOSED);

    const foreign = connect({ origin: 'http://esempio.test' });
    await until(() => foreign.ws.readyState === WebSocket.CLOSED);
    expect(foreign.id).toBeUndefined();
  });
});

describe('HTTP', () => {
  const url = (path: string) => `http://127.0.0.1:${port}${path}`;

  it('serve il client e nient’altro', async () => {
    expect(await (await fetch(url('/'))).text()).toContain('prova');
    expect((await fetch(url('/manca.js'))).status).toBe(404);
    expect((await fetch(url('/..%2fdati/certificato/chiave.pem'))).status).toBe(404);
    expect((await fetch(url('/'), { method: 'DELETE' })).status).toBe(405);
  });

  it('salva le misure valide e rifiuta le altre', async () => {
    const post = (body: string, headers = {}) =>
      fetch(url('/api/misure'), { method: 'POST', body, headers });
    const response = await post('{"versione":1}');
    expect(response.status).toBe(201);
    const { file } = (await response.json()) as { file: string };
    expect(JSON.parse(await readFile(join(root, 'dati/misure', file), 'utf8'))).toEqual({
      versione: 1,
    });
    expect((await post('[]')).status).toBe(400);
    expect((await post('{')).status).toBe(400);
    expect((await post('{}', { origin: 'http://esempio.test' })).status).toBe(403);
    expect(await readdir(join(root, 'dati/misure'))).toHaveLength(1);
  });
});

describe('certificato', () => {
  it('copre localhost e l’indirizzo LAN, resta uguale e cambia con la rete', async () => {
    const dir = join(root, 'dati/certificato');
    const cert = await readFile(join(dir, 'certificato.pem'), 'utf8');
    const parsed = new X509Certificate(cert);
    expect(parsed.checkHost('localhost')).toBe('localhost');
    expect(parsed.checkIP('192.168.1.50')).toBe('192.168.1.50');
    expect((await loadCertificate(dir, '192.168.1.50')).cert).toBe(cert);
    expect((await loadCertificate(dir)).cert).toBe(cert);
    expect((await loadCertificate(dir, '10.0.0.7')).cert).not.toBe(cert);
  });

  it('permette una connessione HTTPS verificata', async () => {
    const ca = await readFile(join(root, 'dati/certificato/certificato.pem'));
    const httpsPort = (app.https.address() as AddressInfo).port;
    const status = await new Promise((resolve, reject) =>
      get({ host: '127.0.0.1', port: httpsPort, path: '/', ca }, (r) => {
        r.resume();
        resolve(r.statusCode);
      }).on('error', reject),
    );
    expect(status).toBe(200);
  });
});
