import assert from 'node:assert/strict';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { earliestStart, fitsShift, localClock, slotsFor } from '../public/calendar.mjs';
import { openStore } from '../server/store.mjs';

const clock = () => new Date('2026-12-12T15:00:00.000Z');
const nextOpen = '2026-12-14';
const person = (n = '1') => ({ name: 'Persona de prueba', phone: `000000002${n}`, email: '' });
const slot = (start, details = {}) => ({ ...person(), day: nextOpen, serviceId: 'corte', staffId: 'sofia', start, ...details });
const isStatus = status => error => error.status === status;

function demo(t) {
  const store = openStore(':memory:', { demo: true, clock });
  t.after(() => store.close());
  return store;
}

test('el reloj de Buenos Aires y los límites exactos de anticipación son coherentes', () => {
  assert.deepEqual(localClock(new Date('2026-12-12T01:59:00Z')), { day: '2026-12-11', minute: 1379 });
  assert.equal(earliestStart(clock(), '2026-12-12', 30), 750);
  assert.equal(earliestStart(new Date('2026-12-12T15:00:01Z'), '2026-12-12', 30), 751);
  assert.equal(earliestStart(new Date('2026-12-13T02:45:00Z'), '2026-12-12', 30), 1440);
});

test('los horarios coinciden con un oráculo de ocupación por minuto', () => {
  const staff = { days: [1], open: 540, close: 750, breakStart: 615, breakEnd: 645 };
  const busy = [{ start: 555, end: 585 }, { start: 660, end: 690 }];
  for (const duration of [15, 30, 45, 60, 90]) {
    for (const earliest of [0, 542, 615, 669]) {
      const expected = [];
      for (let start = 540; start + duration <= 750; start += 15) {
        if (start < earliest) continue;
        const occupied = Array.from({ length: duration }, (_, offset) => start + offset)
          .some(minute => (minute >= 615 && minute < 645) || (minute >= 555 && minute < 585) || (minute >= 660 && minute < 690));
        if (!occupied) expected.push(start);
      }
      assert.deepEqual(slotsFor({ staff, day: nextOpen, duration, busy, earliest }), expected);
    }
  }
  assert.equal(fitsShift(staff, '2026-12-13', 540, 555), false);
});

test('reserva, replay y conflicto transaccional con persistencia entre reinicios', t => {
  const directory = mkdtempSync(join(tmpdir(), 'forma-test-'));
  const file = join(directory, 'studio.sqlite');
  let store = openStore(file, { demo: true, clock });
  t.after(() => {
    store?.close();
    unlinkSync(file);
    rmdirSync(directory);
  });
  const reservation = slot(675, { requestKey: 'a'.repeat(40), status: 'cancelled', note: 'solo ficticio' });
  const receipt = store.createAppointment(reservation, true);
  assert.deepEqual(store.createAppointment(reservation, true), receipt);
  assert.throws(() => store.createAppointment({ ...reservation, start: 690 }, true), isStatus(409));
  assert.throws(() => store.createAppointment(slot(690, person('2')), false), isStatus(409));
  assert.equal(store.clients().some(client => client.phone === person('2').phone), false);
  assert.equal(store.agenda(nextOpen).appointments.find(turn => turn.id === receipt.reference).status, 'confirmed');
  assert.equal(store.availability(nextOpen, 'corte', 'sofia', true).slots.some(({ start }) => start === 675), false);
  store.close();
  store = openStore(file, { demo: true, clock });
  assert.deepEqual(store.createAppointment(reservation, true), receipt);
  assert.equal(store.agenda(nextOpen).appointments.filter(turn => turn.id === receipt.reference).length, 1);
  assert.throws(() => openStore(file, { demo: false, clock }), /archivos SQLite separados/);
});

test('reprogramación conserva el snapshot y un conflicto conserva el turno previo', t => {
  const store = demo(t);
  const original = store.createAppointment(slot(675), false);
  store.saveService('corte', { name: 'Corte actualizado', category: 'cut', price: 29000, duration: 60, active: true });
  const moved = store.updateAppointment(original.id, { ...slot(690), version: original.version });
  assert.equal(moved.start, 690);
  assert.equal(moved.end, 735);
  assert.equal(moved.price, original.price);
  assert.equal(moved.serviceName, original.serviceName);
  assert.throws(() => store.updateAppointment(moved.id, { ...slot(630), version: moved.version }), isStatus(409));
  assert.throws(() => store.updateStatus(moved.id, { status: 'cancelled', version: original.version }), isStatus(409));
  assert.throws(() => store.updateStatus(moved.id, { status: 'completed', version: moved.version }), isStatus(409));
  assert.equal(store.agenda(nextOpen).appointments.find(turn => turn.id === moved.id).start, 690);
  const cancelled = store.updateStatus(moved.id, { status: 'cancelled', version: moved.version });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(store.availability(nextOpen, 'corte', 'sofia', false).slots.some(({ start }) => start === 690), true);
  assert.throws(() => store.updateStatus(moved.id, { status: 'confirmed', version: cancelled.version }), isStatus(409));
});

test('turnos adyacentes y paralelos, descanso, calendario y relación profesional-servicio', t => {
  const store = demo(t);
  store.createAppointment(slot(675), false);
  assert.equal(store.createAppointment(slot(720), false).start, 720);
  assert.equal(store.createAppointment(slot(720, { serviceId: 'hidratacion', staffId: 'valentina' }), false).start, 720);
  assert.throws(() => store.createAppointment(slot(765), false), isStatus(409));
  assert.throws(() => store.createAppointment(slot(660, { staffId: 'valentina' }), false), isStatus(409));
  assert.throws(() => store.createAppointment(slot(660, { staffId: 'any' }), false), isStatus(400));
  assert.throws(() => store.createAppointment(slot(660, { day: '2026-02-30' }), false), isStatus(400));
  assert.throws(() => store.createAppointment(slot(660, { day: '2026-12-11' }), false), isStatus(400));
  assert.throws(() => store.createAppointment(slot(660, { day: '2026-12-13' }), false), isStatus(409));
});

test('administración de cliente, catálogo y equipo desde una base vacía', t => {
  const store = openStore(':memory:', { clock });
  t.after(() => store.close());
  assert.deepEqual(store.publicCatalog().services, []);
  const service = store.saveService(null, { name: 'Corte', category: 'cut', price: 12000, duration: 30, active: true });
  const member = store.saveStaff(null, {
    name: 'Profesional de prueba', role: 'Estilista', tone: 'sage', days: [1], open: 540, close: 1020,
    breakStart: null, breakEnd: null, serviceIds: [service.id], active: true,
  });
  const client = store.saveClient(null, person());
  assert.throws(() => store.saveClient(null, { ...person(), phone: '000-000-0021' }), isStatus(409));
  store.saveClient(client.id, { ...person(), name: 'Ficha actualizada' });
  const ownTurn = store.createAppointment(slot(630, { staffId: member.id, serviceId: service.id, clientId: client.id }), false);
  assert.equal(ownTurn.clientName, 'Ficha actualizada');
  assert.equal(store.clientDetails(client.id).appointments[0].id, ownTurn.id);
  assert.throws(() => store.saveStaff(member.id, { ...member, close: 600 }), isStatus(409));
  assert.throws(() => store.saveStaff(member.id, { ...member, serviceIds: [] }), isStatus(409));
  assert.equal(store.agenda(nextOpen).team[0].close, 1020);
});
