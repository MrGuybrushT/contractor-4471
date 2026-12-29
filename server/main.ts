import { fileURLToPath } from 'node:url';
import { startApp } from './app.ts';

const env = process.env;
const app = await startApp({
  clientDir: env.CLIENT_DIR ?? fileURLToPath(new URL('../client', import.meta.url)),
  dataDir: env.DATA_DIR ?? 'dati',
  httpPort: Number(env.HTTP_PORT ?? 8080),
  httpsPort: Number(env.HTTPS_PORT ?? 8443),
  lanIp: env.LAN_IP || undefined,
  seed: env.LEG_SEED ? Number(env.LEG_SEED) : undefined,
});
console.log('Bazar aperto: HTTP e HTTPS in ascolto.');

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    app.close().then(() => process.exit(0));
  });
