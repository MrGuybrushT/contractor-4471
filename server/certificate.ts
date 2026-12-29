import { X509Certificate } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { generate } from 'selfsigned';

const VALID_DAYS = 365;
const RENEW_BEFORE_MS = 7 * 24 * 3600 * 1000;

export interface Certificate {
  key: string;
  cert: string;
}

/** Legge il certificato dal volume e lo rigenera se manca, scade o non copre l'indirizzo LAN. */
export async function loadCertificate(dir: string, lanIp?: string): Promise<Certificate> {
  const keyPath = join(dir, 'chiave.pem');
  const certPath = join(dir, 'certificato.pem');
  try {
    const pair = { key: await readFile(keyPath, 'utf8'), cert: await readFile(certPath, 'utf8') };
    if (isUsable(pair.cert, lanIp)) return pair;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const pair = await createCertificate(lanIp);
  await mkdir(dir, { recursive: true });
  await writeFile(keyPath, pair.key, { mode: 0o600 });
  await writeFile(certPath, pair.cert);
  return pair;
}

function isUsable(cert: string, lanIp?: string): boolean {
  const parsed = new X509Certificate(cert);
  if (Date.parse(parsed.validTo) - Date.now() < RENEW_BEFORE_MS) return false;
  return !lanIp || parsed.checkIP(lanIp) !== undefined;
}

async function createCertificate(lanIp?: string): Promise<Certificate> {
  const ips = ['127.0.0.1', ...(lanIp && isIP(lanIp) ? [lanIp] : [])];
  const now = Date.now();
  const pems = await generate([{ name: 'commonName', value: 'Vendesi Causa Decesso' }], {
    keyType: 'ec',
    curve: 'P-256',
    algorithm: 'sha256',
    // Un'ora di margine per gli orologi indietro.
    notBeforeDate: new Date(now - 3600 * 1000),
    notAfterDate: new Date(now + VALID_DAYS * 24 * 3600 * 1000),
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true },
      { name: 'extKeyUsage', serverAuth: true },
      {
        name: 'subjectAltName',
        altNames: [{ type: 2, value: 'localhost' }, ...ips.map((ip) => ({ type: 7 as const, ip }))],
      },
    ],
  });
  return { key: pems.private, cert: pems.cert };
}
