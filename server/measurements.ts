import { mkdir, readdir, writeFile } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import { join } from 'node:path';

const MAX_BYTES = 16 * 1024;
const MAX_FILES = 200;

export class RejectedMeasurement extends Error {}

/** Salva una misura inviata dal client e restituisce il nome del file. */
export async function saveMeasurement(dir: string, request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new RejectedMeasurement('Misura troppo grande');
    chunks.push(chunk);
  }
  let data: unknown;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RejectedMeasurement('JSON non valido');
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    throw new RejectedMeasurement('Formato non valido');

  await mkdir(dir, { recursive: true });
  if ((await readdir(dir)).length >= MAX_FILES)
    throw new RejectedMeasurement(`Ci sono già ${MAX_FILES} misure: svuotare ${dir}`);
  const name = `${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  await writeFile(join(dir, name), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  return name;
}
