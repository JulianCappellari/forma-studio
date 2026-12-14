import { resolve } from 'node:path';
import { createApp } from './http.mjs';
import { openStore } from './store.mjs';

const demo = process.env.FORMA_DEMO !== '0';
const host = process.env.FORMA_HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const password = process.env.FORMA_ADMIN_PASSWORD || '';
const origin = process.env.FORMA_ORIGIN || '';
const loopback = ['127.0.0.1', '::1', 'localhost'].includes(host);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto válido.');
if (demo && !loopback) throw new Error('La demo se sirve únicamente en loopback.');
if (!demo && (password.length < 14 || password.length > 256)) throw new Error('Configurá FORMA_ADMIN_PASSWORD con 14 a 256 caracteres.');
if (!loopback && (!origin || new URL(origin).protocol !== 'https:')) throw new Error('El acceso fuera de loopback requiere FORMA_ORIGIN con HTTPS y un proxy TLS.');
if (origin && new URL(origin).origin !== origin) throw new Error('FORMA_ORIGIN debe contener solo el origen, sin ruta ni barra final.');

const file = resolve(process.env.FORMA_DB || (demo ? 'data/forma-demo.sqlite' : 'data/forma.sqlite'));
const store = openStore(file, { demo });
const server = createApp({ store, demo, password, origin });
server.listen(port, host, () => {
  const urlHost = host.includes(':') ? `[${host}]` : host;
  console.log(`Forma Studio ${demo ? '· demo con datos ficticios ' : ''}· ${origin || `http://${urlHost}:${port}`}`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => store.close()));
}
