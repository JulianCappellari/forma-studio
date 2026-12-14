import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../server/http.mjs';
import { openStore } from '../server/store.mjs';

const clock = () => new Date('2026-12-12T15:00:00.000Z');
const date = '2026-12-14';
const example = { day: date, start: 675, serviceId: 'corte', staffId: 'sofia', name: 'Reserva de prueba', phone: '0000000091' };

async function app(t, demo = true, password = '') {
  const store = openStore(':memory:', { demo, clock });
  const server = createApp({ demo, store, clock, password });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await once(server, 'close');
    store.close();
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return (path, { method = 'GET', body, cookie, browserOrigin = origin } = {}) =>
    fetch(origin + path, {
      method,
      headers: {
        ...(method !== 'GET' ? { Origin: browserOrigin } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
}

test('la API protege agenda y clientes, y el portal comparte la misma agenda', async t => {
  const request = await app(t);
  const assets = ['/', '/reservar', '/salon', '/salon.css', '/salon.mjs', '/portraits.mjs', '/receipt.mjs', '/admin.css', '/vendor/icons.mjs', '/vendor/ScrollTrigger.min.js', '/vendor/SplitText.min.js',
    '/vendor/Flip.min.js', '/vendor/DrawSVGPlugin.min.js', '/vendor/lenis.min.js', '/vendor/embla.min.js', '/admin.mjs', '/booking.mjs', '/style.css', '/mark.svg'];
  for (const path of assets) {
    const asset = await request(path);
    assert.equal(asset.status, 200);
    assert.match(asset.headers.get('content-security-policy'), /script-src 'self'/);
    await asset.arrayBuffer();
  }
  for (const [path, type] of [['/motion.mjs', 'text/javascript; charset=utf-8'], ['/vendor/gsap.min.js', 'text/javascript; charset=utf-8'],
    ['/vendor/bricolage.woff2', 'font/woff2'], ['/vendor/instrument.woff2', 'font/woff2']]) {
    const asset = await request(path);
    assert.equal(asset.status, 200);
    assert.equal(asset.headers.get('content-type'), type);
    await asset.arrayBuffer();
  }
  for (const name of ['sofia', 'valentina', 'mateo', 'vereda', 'salon', 'sillon', 'lavado', 'color', 'herramientas']) {
    const image = await request(`/img/${name}.webp`);
    assert.equal(image.headers.get('content-type'), 'image/webp');
    assert.equal(Buffer.from(await image.arrayBuffer()).toString('ascii', 8, 12), 'WEBP');
  }
  const portrait = await request('/studio-team.webp');
  assert.equal(portrait.status, 200);
  assert.equal(portrait.headers.get('content-type'), 'image/webp');
  assert.equal(Buffer.from(await portrait.arrayBuffer()).toString('ascii', 8, 12), 'WEBP');
  assert.equal((await request('/api/admin/agenda')).status, 401);
  assert.equal((await request('/api/admin/clients')).status, 401);
  assert.equal((await request('/api/admin/appointments', { method: 'POST', body: example })).status, 401);
  const catalog = await (await request('/api/public/catalog')).json();
  assert.deepEqual(Object.keys(catalog).sort(), ['days', 'demo', 'services', 'team', 'today']);
  assert.equal(catalog.team[0].phone, undefined);
  const availability = await (await request(`/api/public/availability?day=${date}&serviceId=corte&staffId=sofia`)).json();
  assert.ok(availability.slots.some(({ start }) => start === example.start));
  assert.ok(availability.slots.every(item => Object.keys(item).length === 2));
  const reserved = await request('/api/public/appointments', {
    method: 'POST', body: { ...example, requestKey: 'b'.repeat(40) },
  });
  assert.equal(reserved.status, 201);
  const receipt = await reserved.json();
  assert.deepEqual(Object.keys(receipt).sort(), ['day','end','price','reference','serviceName','staffName','start']);
  const login = await request('/api/auth/login', { method: 'POST', body: {} });
  assert.equal(login.status, 200);
  const session = login.headers.get('set-cookie');
  assert.match(session, /HttpOnly; SameSite=Strict/);
  const cookie = session.split(';')[0];
  const agenda = await (await request(`/api/admin/agenda?day=${date}`, { cookie })).json();
  const turn = agenda.appointments.find(item => item.id === receipt.reference);
  assert.equal(turn.clientName, example.name);
  assert.equal(turn.source, 'online');
  assert.equal((await request(`/api/admin/appointments/${turn.id}/status`, {
    method: 'PATCH', body: { version: turn.version, status: 'cancelled' }, cookie, browserOrigin: 'http://localhost:4321',
  })).status, 403);
  const cancelled = await request(`/api/admin/appointments/${turn.id}/status`, {
    method: 'PATCH', body: { version: turn.version, status: 'cancelled' }, cookie,
  });
  assert.equal((await cancelled.json()).status, 'cancelled');
  assert.equal((await request('/api/auth/logout', { method: 'POST', body: {}, cookie })).status, 200);
  assert.equal((await request('/api/admin/agenda', { cookie })).status, 401);
});

test('la reserva en revisión exige volver a elegir si cambia el precio o la duración', async t => {
  const request = await app(t);
  const login = await request('/api/auth/login', { method: 'POST', body: {} });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const catalog = await (await request('/api/public/catalog')).json();
  const service = catalog.services.find(item => item.id === example.serviceId);
  const updated = await request('/api/admin/services/corte', {
    method: 'PATCH', cookie, body: { ...service, price: service.price + 2000, duration: 60 },
  });
  assert.equal(updated.status, 200);
  const payload = { ...example, requestKey: 'price-check-public-booking-20261212', expectedPrice: service.price, expectedDuration: service.duration };
  const submit = body => request('/api/public/appointments', { method: 'POST', body });
  const changed = await submit(payload);
  assert.equal(changed.status, 409);
  assert.equal((await changed.json()).code, 'catalog_changed');
  const durationOnly = await submit({ ...payload, expectedPrice: service.price + 2000 });
  assert.equal(durationOnly.status, 409);
  const clients = await (await request('/api/admin/clients', { cookie })).json();
  assert.equal(clients.some(client => client.phone === example.phone), false);
  const accepted = { ...payload, expectedPrice: service.price + 2000, expectedDuration: 60 };
  const first = await submit(accepted);
  assert.equal(first.status, 201);
  const receipt = await first.json();
  assert.equal(receipt.price, accepted.expectedPrice);
  assert.equal(receipt.end - receipt.start, accepted.expectedDuration);
  assert.deepEqual(await (await submit(accepted)).json(), receipt);
});

test('el próximo turno libre respeta la agenda y el servicio pedido', async t => {
  const request = await app(t);
  const catalog = await (await request('/api/public/catalog')).json();
  const { openings } = await (await request('/api/public/openings?serviceId=corte')).json();
  assert.ok(openings.length);
  for (const { staffId, day, start } of openings) {
    assert.ok(catalog.team.find(member => member.id === staffId).serviceIds.includes('corte'));
    const { slots } = await (await request(`/api/public/availability?day=${day}&serviceId=corte&staffId=${staffId}`)).json();
    assert.equal(slots[0].start, start);
  }
});

test('dos solicitudes concurrentes por el mismo horario producen una única reserva', async t => {
  const request = await app(t);
  const [first, second] = await Promise.all([
    request('/api/public/appointments', { method: 'POST', body: { ...example, requestKey: 'c'.repeat(40) } }),
    request('/api/public/appointments', { method: 'POST', body: { ...example, phone: '0000000092', requestKey: 'd'.repeat(40) } }),
  ]);
  assert.deepEqual([first.status, second.status].sort(), [201, 409]);
  const login = await request('/api/auth/login', { method: 'POST', body: {} });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const agenda = await (await request(`/api/admin/agenda?day=${date}`, { cookie })).json();
  assert.equal(agenda.appointments.filter(turn => turn.staffId === 'sofia' && turn.start === example.start).length, 1);
  const clients = await (await request('/api/admin/clients', { cookie })).json();
  assert.equal(clients.filter(client => client.name === example.name).length, 1);
});

test('operación autenticada y validación de solicitudes', async t => {
  const password = 'ejemplo de prueba solamente';
  const request = await app(t, false, password);
  assert.equal((await request('/api/auth/login', { method: 'POST', body: {} })).status, 401);
  assert.equal((await request('/api/auth/login', { method: 'POST', body: { password: 'incorrecta' } })).status, 401);
  const login = await request('/api/auth/login', { method: 'POST', body: { password } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const fresh = await (await request('/api/admin/agenda', { cookie })).json();
  assert.deepEqual(fresh.appointments, []);
  const invalid = await request('/api/admin/services', { method: 'POST', cookie,
    body: { name: 'Corte', category: 'cut', price: -1, duration: 30, active: true } });
  assert.equal(invalid.status, 400);
  const large = await request('/api/admin/services', { method: 'POST', cookie, body: { name: 'a'.repeat(9000) } });
  assert.equal(large.status, 413);
});
