import { createServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { localClock } from '../public/calendar.mjs';
import { AppError, identifier } from './validation.mjs';

const SESSION_SECONDS = 8 * 60 * 60;
const BODY_LIMIT = 8192;
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/reservar', ['booking.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/booking.css', ['booking.css', 'text/css']],
  ['/calendar.mjs', ['calendar.mjs', 'text/javascript']],
  ['/ui.mjs', ['ui.mjs', 'text/javascript']],
  ['/admin.mjs', ['admin.mjs', 'text/javascript']],
  ['/agenda.mjs', ['agenda.mjs', 'text/javascript']],
  ['/manage.mjs', ['manage.mjs', 'text/javascript']],
  ['/booking.mjs', ['booking.mjs', 'text/javascript']],
  ['/motion.mjs', ['motion.mjs', 'text/javascript']],
  ['/vendor/gsap.min.js', ['vendor/gsap.min.js', 'text/javascript']],
  ['/vendor/bricolage.woff2', ['vendor/bricolage.woff2', 'font/woff2']],
  ['/vendor/instrument.woff2', ['vendor/instrument.woff2', 'font/woff2']],
  ['/studio-team.webp', ['studio-team.webp', 'image/webp']],
  ['/admin.css', ['admin.css', 'text/css']],
  ['/mark.svg', ['mark.svg', 'image/svg+xml']],
  ['/img/sofia.webp', ['img/sofia.webp', 'image/webp']],
  ['/img/valentina.webp', ['img/valentina.webp', 'image/webp']],
  ['/img/mateo.webp', ['img/mateo.webp', 'image/webp']],
  ['/img/vereda.webp', ['img/vereda.webp', 'image/webp']],
  ['/img/salon.webp', ['img/salon.webp', 'image/webp']],
  ['/img/sillon.webp', ['img/sillon.webp', 'image/webp']],
  ['/img/lavado.webp', ['img/lavado.webp', 'image/webp']],
  ['/img/color.webp', ['img/color.webp', 'image/webp']],
  ['/img/herramientas.webp', ['img/herramientas.webp', 'image/webp']],
  ['/salon', ['salon.html', 'text/html']],
  ['/receipt.mjs', ['receipt.mjs', 'text/javascript']],
  ['/salon.css', ['salon.css', 'text/css']],
  ['/salon.mjs', ['salon.mjs', 'text/javascript']],
  ['/portraits.mjs', ['portraits.mjs', 'text/javascript']],
  ['/vendor/icons.mjs', ['vendor/icons.mjs', 'text/javascript']],
  ['/vendor/ScrollTrigger.min.js', ['vendor/ScrollTrigger.min.js', 'text/javascript']],
  ['/vendor/SplitText.min.js', ['vendor/SplitText.min.js', 'text/javascript']],
  ['/vendor/Flip.min.js', ['vendor/Flip.min.js', 'text/javascript']],
  ['/vendor/DrawSVGPlugin.min.js', ['vendor/DrawSVGPlugin.min.js', 'text/javascript']],
  ['/vendor/lenis.min.js', ['vendor/lenis.min.js', 'text/javascript']],
  ['/vendor/embla.min.js', ['vendor/embla.min.js', 'text/javascript']],
]);

function headers(response) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'");
  response.setHeader('Cache-Control', 'no-store');
}

function send(response, status, data) {
  headers(response);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

function sessionCookie(request) {
  return request.headers.cookie?.match(/(?:^|;\s*)forma_session=([\da-f]{64})(?:;|$)/)?.[1];
}

function cookie(response, token, secure, maxAge) {
  response.setHeader('Set-Cookie', `forma_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`);
}

async function jsonBody(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AppError(415, 'La solicitud debe enviarse en JSON.');
  }
  if (Number(request.headers['content-length']) > BODY_LIMIT) throw new AppError(413, 'La solicitud es demasiado grande.');
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', chunk => {
      size += chunk.length;
      if (size <= BODY_LIMIT) chunks.push(chunk);
      else reject(new AppError(413, 'La solicitud es demasiado grande.'));
    });
    request.on('end', () => {
      if (size > BODY_LIMIT) return;
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('object required');
        resolve(value);
      } catch {
        reject(new AppError(400, 'Revisá los datos enviados.'));
      }
    });
    request.on('error', reject);
  });
}

function rateLimiter() {
  const buckets = new Map();
  const period = 15 * 60_000;
  let nextSweep = 0;
  return (key, limit) => {
    const now = Date.now();
    if (now >= nextSweep) {
      for (const [id, bucket] of buckets) if (bucket.until <= now) buckets.delete(id);
      nextSweep = now + 60_000;
    }
    if (!buckets.has(key) && buckets.size >= 5000) throw new AppError(429, 'Hay demasiadas solicitudes. Intentá más tarde.');
    const old = buckets.get(key);
    const bucket = old && old.until > now ? old : { count: 0, until: now + period };
    if (bucket.count >= limit) throw new AppError(429, 'Demasiados intentos. Esperá unos minutos y volvé a probar.');
    bucket.count += 1;
    buckets.set(key, bucket);
  };
}

function requestOrigin(request, configured) {
  if (configured && request.headers.host === configured.host) return configured.origin;
  const port = request.socket.localPort;
  if (!configured && [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`].includes(request.headers.host)) {
    return `http://${request.headers.host}`;
  }
  throw new AppError(421, 'Abrí la aplicación desde la dirección configurada.');
}

export function createApp({ store, demo, password = '', origin = '', clock = () => new Date() }) {
  const configured = origin ? new URL(origin) : null;
  const secure = configured?.protocol === 'https:';
  const salt = randomBytes(24);
  const adminHash = !demo ? scryptSync(password, salt, 32) : null;
  const throttle = rateLimiter();

  function startSession(request, response) {
    store.removeSession(sessionCookie(request));
    const token = randomBytes(32).toString('hex');
    store.storeSession(token, Date.now() + SESSION_SECONDS * 1000);
    cookie(response, token, secure, SESSION_SECONDS);
    send(response, 200, { authenticated: true, demo });
  }

  async function serve(request, response) {
    const origin = requestOrigin(request, configured);
    const url = new URL(request.url, origin);
    const path = url.pathname;
    const { method } = request;
    if (url.origin !== origin) throw new AppError(400, 'La dirección de la solicitud es inválida.');

    if ((method === 'GET' || method === 'HEAD') && files.has(path)) {
      const [file, type] = files.get(path);
      const data = await readFile(new URL(`../public/${file}`, import.meta.url));
      headers(response);
      const contentType = type.startsWith('text/') ? `${type}; charset=utf-8` : type;
      response.writeHead(200, { 'Content-Type': contentType, 'Content-Length': data.length });
      response.end(method === 'HEAD' ? undefined : data);
      return;
    }

    if (method === 'POST' || method === 'PATCH') {
      if (request.headers.origin !== origin) throw new AppError(403, 'El origen de la solicitud no está autorizado.');
    }

    const remote = request.socket.remoteAddress;
    if (path === '/api/auth/session' && method === 'GET') {
      return send(response, 200, { authenticated: store.validSession(sessionCookie(request)), demo, today: localClock(clock()).day });
    }
    if (path === '/api/auth/login' && method === 'POST') {
      throttle(`login:${remote}`, 12);
      const input = await jsonBody(request);
      if (!demo) {
        if (typeof input.password !== 'string' || input.password.length > 256 ||
          !timingSafeEqual(adminHash, scryptSync(input.password, salt, 32))) {
          throw new AppError(401, 'La contraseña no es correcta.');
        }
      }
      return startSession(request, response);
    }
    if (path === '/api/auth/logout' && method === 'POST') {
      store.removeSession(sessionCookie(request));
      cookie(response, '', secure, 0);
      return send(response, 200, { authenticated: false });
    }
    if (path === '/api/public/catalog' && method === 'GET') {
      return send(response, 200, store.publicCatalog());
    }
    if (path === '/api/public/availability' && method === 'GET') {
      const result = store.availability(url.searchParams.get('day'), url.searchParams.get('serviceId'), url.searchParams.get('staffId') || 'any', true);
      return send(response, 200, result);
    }
    if (path === '/api/public/openings' && method === 'GET') {
      return send(response, 200, { openings: store.openings(url.searchParams.get('serviceId') || '') });
    }
    if (path === '/api/public/appointments' && method === 'POST') {
      throttle(`booking:${remote}`, 40);
      return send(response, 201, store.createAppointment(await jsonBody(request), true));
    }

    if (path.startsWith('/api/admin/')) {
      if (!store.validSession(sessionCookie(request))) throw new AppError(401, 'Ingresá al espacio de gestión.');
      if (path === '/api/admin/agenda' && method === 'GET') {
        return send(response, 200, store.agenda(url.searchParams.get('day') || localClock(clock()).day));
      }
      if (path === '/api/admin/availability' && method === 'GET') {
        return send(response, 200, store.availability(url.searchParams.get('day'), url.searchParams.get('serviceId'),
          url.searchParams.get('staffId'), false, url.searchParams.get('excludeId') || ''));
      }
      if (path === '/api/admin/appointments' && method === 'POST') {
        return send(response, 201, store.createAppointment(await jsonBody(request), false));
      }
      if (path === '/api/admin/clients' && method === 'GET') return send(response, 200, store.clients());
      const match = path.match(/^\/api\/admin\/(appointments|clients|services|team)(?:\/([a-z0-9-]+))?(\/status)?$/);
      if (match) {
        const [, resource, rawId, status] = match;
        const id = rawId ? identifier(rawId) : null;
        if (resource === 'appointments' && id && method === 'PATCH') {
          const input = await jsonBody(request);
          return send(response, 200, status ? store.updateStatus(id, input) : store.updateAppointment(id, input));
        }
        if (!status && resource === 'clients' && id && method === 'GET') return send(response, 200, store.clientDetails(id));
        const save = { clients: store.saveClient, services: store.saveService, team: store.saveStaff }[resource];
        if (!status && save && ((!id && method === 'POST') || (id && method === 'PATCH'))) {
          return send(response, id ? 200 : 201, save(id, await jsonBody(request)));
        }
      }
    }
    throw new AppError(404, 'No encontramos la página solicitada.');
  }

  return createServer({ requestTimeout: 15_000, headersTimeout: 10_000, maxHeaderSize: 8192 }, (request, response) => {
    serve(request, response).catch(error => {
      const known = error instanceof AppError;
      if (!known) console.error('Error interno en la solicitud:', error.name);
      if (!response.headersSent) send(response, known ? error.status : 500, {
        message: known ? error.message : 'No pudimos completar la solicitud. Volvé a intentar.',
        code: known ? error.code : 'internal_error',
      });
    });
  });
}
