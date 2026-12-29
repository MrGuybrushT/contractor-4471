import {
  createServer as createHttpServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { join } from 'node:path';
import { loadCertificate } from './certificate.ts';
import { Game, isSameOrigin } from './game.ts';
import { RejectedMeasurement, saveMeasurement } from './measurements.ts';
import { loadStaticFiles, sendStatic } from './static.ts';

export interface AppOptions {
  clientDir: string;
  dataDir: string;
  httpPort: number;
  httpsPort: number;
  lanIp?: string;
  /** Prima tratta: serve a riprodurre un problema. */
  seed?: number;
}

export interface App {
  game: Game;
  http: Server;
  https: Server;
  close(): Promise<void>;
}

export async function startApp(options: AppOptions): Promise<App> {
  const files = await loadStaticFiles(options.clientDir);
  const certificate = await loadCertificate(join(options.dataDir, 'certificato'), options.lanIp);
  const game = new Game(options.seed);

  const handler = (request: IncomingMessage, response: ServerResponse) => {
    handle(request, response).catch((error) => {
      console.error('Errore nella richiesta', request.method, request.url, error);
      if (!response.headersSent) sendJson(response, 500, { error: 'Errore interno' });
      else response.destroy();
    });
  };

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = (request.url ?? '/').split('?')[0]!;
    response.setHeader('x-content-type-options', 'nosniff');
    if (path === '/api/misure' && request.method === 'POST') {
      if (!isSameOrigin(request)) return sendJson(response, 403, { error: 'Origine non ammessa' });
      try {
        const file = await saveMeasurement(join(options.dataDir, 'misure'), request);
        return sendJson(response, 201, { file });
      } catch (error) {
        if (!(error instanceof RejectedMeasurement)) throw error;
        response.setHeader('connection', 'close');
        return sendJson(response, 400, { error: error.message });
      }
    }
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return sendJson(response, 405, { error: 'Metodo non ammesso' });
    if (path === '/api/stato') return sendJson(response, 200, game.status());
    if (!sendStatic(files, path, request, response))
      sendJson(response, 404, { error: 'Non trovato' });
  }

  const http = createHttpServer(handler);
  const https = createHttpsServer(certificate, handler);
  await listen(http, options.httpPort);
  await listen(https, options.httpsPort);
  game.attach(http);
  game.attach(https);
  game.start();

  return {
    game,
    http,
    https,
    async close() {
      game.stop();
      await Promise.all([http, https].map(closeServer));
    },
  };
}

function sendJson(response: ServerResponse, status: number, data: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

function listen(server: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => {
      server.off('error', reject);
      resolve();
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
}
