import { readdir, readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

interface StaticFile {
  type: string;
  body: Buffer;
  gzip?: Buffer;
  immutable: boolean;
}

/**
 * Tiene in memoria i file del client. Si serve solo ciò che è stato caricato all'avvio,
 * quindi un percorso nella richiesta non può uscire dalla cartella.
 */
export async function loadStaticFiles(root: string): Promise<Map<string, StaticFile>> {
  const files = new Map<string, StaticFile>();
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const url = '/' + relative(root, path).split(sep).join('/');
    const type = CONTENT_TYPES[extname(path)] ?? 'application/octet-stream';
    const body = await readFile(path);
    files.set(url, {
      type,
      body,
      gzip: type.startsWith('font/') ? undefined : gzipSync(body),
      // Vite mette un hash nel nome dei file sotto /assets.
      immutable: url.startsWith('/assets/'),
    });
  }
  const index = files.get('/index.html');
  if (!index) throw new Error(`index.html non trovato in ${root}: eseguire prima "npm run build"`);
  files.set('/', index);
  return files;
}

export function sendStatic(
  files: Map<string, StaticFile>,
  path: string,
  request: IncomingMessage,
  response: ServerResponse,
): boolean {
  const file = files.get(path);
  if (!file) return false;
  const useGzip = file.gzip && /\bgzip\b/.test(String(request.headers['accept-encoding'] ?? ''));
  const body = useGzip ? file.gzip! : file.body;
  response.writeHead(200, {
    'content-type': file.type,
    'content-length': body.length,
    'cache-control': file.immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    vary: 'accept-encoding',
    ...(useGzip ? { 'content-encoding': 'gzip' } : {}),
  });
  response.end(request.method === 'HEAD' ? undefined : body);
  return true;
}
