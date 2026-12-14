import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { addDays, BOOKING_DAYS, earliestStart, fitsShift, localClock, slotsFor } from '../public/calendar.mjs';
import { seedDemo } from './demo.mjs';
import { AppError, appointmentPosition, customer, date, identifier, number, option, prefer, serviceData, staffData, text } from './validation.mjs';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const openStatuses = ['pending', 'confirmed'];
const transitions = {
  pending: ['confirmed', 'cancelled', 'completed', 'no-show'],
  confirmed: ['cancelled', 'completed', 'no-show'],
  completed: [],
  cancelled: [],
  'no-show': [],
};
const turnProjection = `SELECT a.id, a.day, a.start, a.end, a.status, a.source, a.note, a.version,
  a.service_id AS serviceId, a.service_name AS serviceName, a.category, a.service_price AS price,
  a.staff_id AS staffId, s.name AS staffName, s.tone AS staffTone,
  a.client_id AS clientId, c.name AS clientName, c.phone, c.email
  FROM appointments AS a JOIN staff AS s ON s.id = a.staff_id JOIN clients AS c ON c.id = a.client_id`;

function notFound(label) {
  return new AppError(404, `No encontramos ${label}.`, 'not_found');
}

function conflict(message) {
  return new AppError(409, message, 'conflict');
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function openStore(file, { demo = false, clock = () => new Date() } = {}) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout = 1500; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

  function write(operation) {
    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = operation();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    } catch (error) {
      if (error.message.includes('appointment_overlap')) throw conflict('Ese horario ya está ocupado. Elegí otro.');
      if (error.message.includes('clients.phone')) throw conflict('Ya hay una ficha con ese teléfono.');
      if (error.errcode === 5) throw new AppError(503, 'La agenda está ocupada. Volvé a intentar en un momento.', 'busy');
      throw error;
    }
  }

  try {
    write(() => {
      db.exec(schema);
      const mode = demo ? 'demo' : 'live';
      const saved = db.prepare("SELECT value FROM settings WHERE key = 'mode'").get();
      if (saved && saved.value !== mode) throw new Error('Usá archivos SQLite separados para la demo y la operación.');
      if (!saved) {
        db.prepare("INSERT INTO settings VALUES ('mode', ?)").run(mode);
        if (demo) seedDemo(db, clock());
      }
    });
  } catch (error) {
    db.close();
    throw error;
  }

  function service(id) {
    const row = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
    if (!row) throw notFound('el servicio');
    return { ...row, active: Boolean(row.active) };
  }

  function services() {
    return db.prepare('SELECT * FROM services ORDER BY rowid').all().map(row => ({ ...row, active: Boolean(row.active) }));
  }

  function team() {
    const connections = db.prepare('SELECT staff_id, service_id FROM staff_services').all();
    return db.prepare('SELECT * FROM staff ORDER BY rowid').all().map(row => ({
      id: row.id, name: row.name, role: row.role, tone: row.tone, days: JSON.parse(row.days),
      open: row.opens, close: row.closes, breakStart: row.break_start, breakEnd: row.break_end,
      active: Boolean(row.active),
      serviceIds: connections.filter(link => link.staff_id === row.id).map(link => link.service_id),
    }));
  }

  function staff(id) {
    const member = team().find(item => item.id === id);
    if (!member) throw notFound('al profesional');
    return member;
  }

  function turn(id) {
    const row = db.prepare(`${turnProjection} WHERE a.id = ?`).get(id);
    if (!row) throw notFound('el turno');
    return row;
  }

  function agenda(day) {
    date(day);
    return {
      day, now: localClock(clock()), demo, team: team(), services: services(),
      appointments: db.prepare(`${turnProjection} WHERE a.day = ? ORDER BY a.start, a.staff_id`).all(day),
    };
  }

  function publicCatalog() {
    const activeStaff = team().filter(member => member.active);
    return {
      today: localClock(clock()).day, days: BOOKING_DAYS, demo,
      services: services().filter(item => item.active && activeStaff.some(member => member.serviceIds.includes(item.id))),
      team: activeStaff.map(({ id, name, role, tone, serviceIds }) => ({ id, name, role, tone, serviceIds })),
    };
  }

  function checkDay(day, now, online) {
    const { day: today } = localClock(now);
    const horizon = online ? BOOKING_DAYS : 365;
    if (day < today || day > addDays(today, horizon)) {
      throw new AppError(400, `Elegí una fecha dentro de los próximos ${horizon} días.`, 'date_range');
    }
  }

  function bookableMembers(item, staffId) {
    if (!item.active) throw conflict('El servicio ya no está disponible.');
    return team().filter(member => member.active && member.serviceIds.includes(item.id) && (staffId === 'any' || member.id === staffId));
  }

  function businessSlot(position, item, duration, now, online) {
    if (position.staffId === 'any') throw new AppError(400, 'Elegí un horario con profesional asignado.', 'invalid_input');
    const member = bookableMembers(item, position.staffId)[0];
    if (!member) throw conflict('El profesional no está disponible para ese servicio.');
    const end = position.start + duration;
    if (position.start < earliestStart(now, position.day, online ? 30 : 0) || !fitsShift(member, position.day, position.start, end)) {
      throw conflict('El horario está fuera de la disponibilidad del profesional.');
    }
    return end;
  }

  function availability(day, serviceId, staffId, online, excludeId = '') {
    date(day);
    const now = clock();
    checkDay(day, now, online);
    const item = service(identifier(serviceId));
    const members = bookableMembers(item, identifier(staffId));
    const existing = excludeId ? turn(identifier(excludeId)) : null;
    const duration = existing && existing.serviceId === item.id ? existing.end - existing.start : item.duration;
    const busy = db.prepare(`SELECT staff_id AS staffId, start, end FROM appointments
      WHERE day = ? AND status != 'cancelled' AND id != ?`).all(day, excludeId);
    const earliest = earliestStart(now, day, online ? 30 : 0);
    const slots = members.flatMap(member => slotsFor({
      staff: member, day, duration, busy: busy.filter(turn => turn.staffId === member.id), earliest,
    }).map(start => ({ start, staffId: member.id })));
    return { slots: slots.sort((left, right) => left.start - right.start), duration };
  }

  // Primer horario libre de cada profesional, para un servicio o para el más corto que atiende.
  function openings(serviceId) {
    const { team, services, today, days } = publicCatalog();
    return team.flatMap(member => {
      const own = services.filter(item => member.serviceIds.includes(item.id) && (!serviceId || item.id === serviceId));
      if (!own.length) return [];
      const item = own.reduce((short, next) => next.duration < short.duration ? next : short);
      for (let offset = 0; offset <= days; offset += 1) {
        const day = addDays(today, offset);
        const [slot] = availability(day, item.id, member.id, true).slots;
        if (slot) return [{ staffId: member.id, day, start: slot.start }];
      }
      return [{ staffId: member.id, day: null, start: null }];
    });
  }

  function getClient(id) {
    const row = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
    if (!row) throw notFound('la ficha de cliente');
    return row;
  }

  function attachClient(person, timestamp) {
    const existing = db.prepare('SELECT id FROM clients WHERE phone = ?').get(person.phone);
    if (existing) return existing.id;
    const id = randomUUID();
    db.prepare('INSERT INTO clients VALUES (?, ?, ?, ?, ?)').run(id, person.name, person.phone, person.email, timestamp);
    return id;
  }

  function createAppointment(input, online) {
    const position = appointmentPosition(input);
    const person = !online && input.clientId ? null : customer(input);
    const status = online ? 'confirmed' : option(prefer(input.status, 'confirmed'), openStatuses, 'estado');
    const note = online ? '' : text(prefer(input.note), 'nota', 0, 600);
    const key = online ? text(input.requestKey, 'código de solicitud', 32, 64) : null;
    const expectedPrice = online && input.expectedPrice !== undefined
      ? number(input.expectedPrice, 'precio del servicio', 0, 100_000_000) : undefined;
    const expectedDuration = online && input.expectedDuration !== undefined
      ? number(input.expectedDuration, 'duración del servicio', 15, 300, 15) : undefined;
    const hash = online ? digest(JSON.stringify({ ...position, ...person, expectedPrice, expectedDuration })) : null;
    return write(() => {
      if (key) {
        const prior = db.prepare('SELECT request_hash AS hash, receipt FROM appointments WHERE request_key = ?').get(key);
        if (prior) {
          if (prior.hash !== hash) throw conflict('La solicitud cambió. Volvé a confirmar la reserva.');
          return JSON.parse(prior.receipt);
        }
      }
      const now = clock();
      checkDay(position.day, now, online);
      const item = service(position.serviceId);
      if ((expectedPrice !== undefined && item.price !== expectedPrice) ||
        (expectedDuration !== undefined && item.duration !== expectedDuration)) {
        throw new AppError(409, 'El precio o la duración cambió. Revisá el servicio actualizado antes de confirmar.', 'catalog_changed');
      }
      const end = businessSlot(position, item, item.duration, now, online);
      const timestamp = now.toISOString();
      const clientId = person ? attachClient(person, timestamp) : getClient(identifier(input.clientId)).id;
      const id = randomUUID();
      const receipt = online ? {
        reference: id,
        serviceName: item.name, staffName: staff(position.staffId).name,
        day: position.day, start: position.start, end, price: item.price,
      } : null;
      db.prepare(`INSERT INTO appointments
        (id, client_id, staff_id, service_id, service_name, category, service_price, day, start, end, status, source,
         note, request_key, request_hash, receipt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, clientId, position.staffId, item.id, item.name, item.category, item.price, position.day, position.start,
          end, status, online ? 'online' : 'desk', note, key, hash, receipt ? JSON.stringify(receipt) : null, timestamp);
      return receipt ?? turn(id);
    });
  }

  function currentTurn(id, version) {
    const previous = turn(id);
    if (previous.version !== number(version, 'versión del turno', 1, Number.MAX_SAFE_INTEGER)) {
      throw conflict('El turno cambió en otra sesión. Cerrá el detalle y volvé a abrirlo.');
    }
    return previous;
  }

  function updateAppointment(id, input) {
    const position = appointmentPosition(input);
    const note = text(prefer(input.note), 'nota', 0, 600);
    return write(() => {
      const previous = currentTurn(id, input.version);
      if (!openStatuses.includes(previous.status)) throw conflict('Solo se pueden editar turnos pendientes o confirmados.');
      const positionChanged = ['day', 'start', 'serviceId', 'staffId'].some(key => position[key] !== previous[key]);
      if (!positionChanged) {
        db.prepare('UPDATE appointments SET note = ?, version = version + 1 WHERE id = ?').run(note, id);
        return turn(id);
      }
      const now = clock();
      checkDay(position.day, now, false);
      const keepService = previous.serviceId === position.serviceId;
      const item = service(position.serviceId);
      const duration = keepService ? previous.end - previous.start : item.duration;
      const end = businessSlot(position, item, duration, now, false);
      const snapshot = keepService ? [previous.serviceName, previous.category, previous.price] : [item.name, item.category, item.price];
      db.prepare(`UPDATE appointments SET staff_id = ?, service_id = ?, service_name = ?, category = ?, service_price = ?,
        day = ?, start = ?, end = ?, note = ?, version = version + 1 WHERE id = ?`).run(position.staffId, item.id, ...snapshot,
        position.day, position.start, end, note, id);
      return turn(id);
    });
  }

  function updateStatus(id, input) {
    const next = option(input.status, Object.keys(transitions), 'estado');
    return write(() => {
      const previous = currentTurn(id, input.version);
      if (!transitions[previous.status].includes(next)) throw conflict('Ese cambio de estado no está permitido.');
      const now = localClock(clock());
      if (['completed', 'no-show'].includes(next) && (previous.day > now.day || (previous.day === now.day && previous.start > now.minute))) {
        throw conflict('Podés registrar la asistencia a partir del horario de inicio.');
      }
      db.prepare('UPDATE appointments SET status = ?, version = version + 1 WHERE id = ?').run(next, id);
      return turn(id);
    });
  }

  function clients() {
    return db.prepare(`SELECT c.id, c.name, c.phone, c.email, COUNT(a.id) AS visits,
      MAX(CASE WHEN a.status = 'completed' THEN a.day END) AS lastVisit
      FROM clients AS c LEFT JOIN appointments AS a ON c.id = a.client_id AND a.status = 'completed'
      GROUP BY c.id ORDER BY c.name COLLATE NOCASE`).all();
  }

  function clientDetails(id) {
    return {
      ...getClient(id),
      appointments: db.prepare(`${turnProjection} WHERE a.client_id = ? ORDER BY a.day DESC, a.start DESC LIMIT 100`).all(id),
    };
  }

  function saveClient(id, input) {
    const { name, phone, email } = customer(input);
    return write(() => {
      if (id) {
        getClient(id);
        db.prepare('UPDATE clients SET name = ?, phone = ?, email = ? WHERE id = ?').run(name, phone, email, id);
        return getClient(id);
      }
      const newId = randomUUID();
      db.prepare('INSERT INTO clients VALUES (?, ?, ?, ?, ?)').run(newId, name, phone, email, clock().toISOString());
      return getClient(newId);
    });
  }

  function saveService(id, input) {
    const values = serviceData(input);
    return write(() => {
      if (id) {
        service(id);
        db.prepare('UPDATE services SET name = ?, category = ?, description = ?, duration = ?, price = ?, active = ? WHERE id = ?')
          .run(...Object.values(values), id);
        return service(id);
      }
      const newId = randomUUID();
      db.prepare('INSERT INTO services VALUES (?, ?, ?, ?, ?, ?, ?)').run(newId, ...Object.values(values));
      return service(newId);
    });
  }

  function saveStaff(id, input) {
    const member = staffData(input);
    return write(() => {
      for (const serviceId of member.serviceIds) service(serviceId);
      const values = [member.name, member.role, member.tone, JSON.stringify(member.days),
        member.open, member.close, member.breakStart, member.breakEnd, member.active];
      const newId = id ?? randomUUID();
      if (id) {
        staff(id);
        const today = localClock(clock());
        const future = db.prepare(`SELECT day, start, end, service_id AS serviceId FROM appointments
          WHERE staff_id = ? AND status IN ('pending', 'confirmed')
          AND (day > ? OR (day = ? AND end > ?))`).all(id, today.day, today.day, today.minute);
        if (future.some(item => !member.active || !fitsShift(member, item.day, item.start, item.end) || !member.serviceIds.includes(item.serviceId))) {
          throw conflict('Este cambio dejaría turnos agendados sin cobertura. Reprogramalos antes de guardar.');
        }
        db.prepare(`UPDATE staff SET name = ?, role = ?, tone = ?, days = ?, opens = ?, closes = ?,
          break_start = ?, break_end = ?, active = ? WHERE id = ?`).run(...values, id);
        db.prepare('DELETE FROM staff_services WHERE staff_id = ?').run(id);
      } else {
        db.prepare('INSERT INTO staff VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(newId, ...values);
      }
      const insert = db.prepare('INSERT INTO staff_services VALUES (?, ?)');
      for (const serviceId of member.serviceIds) insert.run(newId, serviceId);
      return staff(newId);
    });
  }

  return {
    agenda, publicCatalog, availability, openings, createAppointment, updateAppointment, updateStatus,
    clients, clientDetails, saveClient, saveService, saveStaff,
    storeSession(token, expiry) {
      db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
      db.prepare('INSERT INTO sessions VALUES (?, ?)').run(digest(token), expiry);
    },
    validSession(token) {
      return Boolean(token && db.prepare('SELECT 1 FROM sessions WHERE digest = ? AND expires > ?').get(digest(token), Date.now()));
    },
    removeSession(token) {
      if (token) db.prepare('DELETE FROM sessions WHERE digest = ?').run(digest(token));
    },
    close: () => db.close(),
  };
}
