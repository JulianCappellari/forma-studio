import { SLOT_STEP, isDay } from '../public/calendar.mjs';

export class AppError extends Error {
  constructor(status, message, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function prefer(value, fallback = '') {
  return value === undefined ? fallback : value;
}

function invalid(label) {
  throw new AppError(400, `Revisá el campo ${label}.`, 'invalid_input');
}

export function text(value, label, min, max) {
  if (typeof value !== 'string') invalid(label);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(trimmed)) invalid(label);
  return trimmed;
}

export function number(value, label, min, max, step = 1) {
  if (!Number.isSafeInteger(value) || value < min || value > max || value % step !== 0) invalid(label);
  return value;
}

export function option(value, options, label) {
  if (!options.includes(value)) invalid(label);
  return value;
}

export function date(value) {
  if (!isDay(value)) invalid('fecha');
  return value;
}

export function identifier(value) {
  if (typeof value !== 'string' || !/^[a-z0-9-]{1,64}$/.test(value)) invalid('identificador');
  return value;
}

export function customer(input) {
  const phone = text(input.phone, 'teléfono', 7, 32);
  if (!/^[+\d().\s-]+$/.test(phone)) invalid('teléfono');
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) invalid('teléfono');
  const email = text(prefer(input.email), 'correo', 0, 150).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid('correo');
  return { name: text(input.name, 'nombre', 2, 90), phone: digits, email };
}

export function serviceData(input) {
  return {
    name: text(input.name, 'nombre', 2, 64),
    category: option(input.category, ['cut', 'color', 'care', 'style'], 'categoría'),
    description: text(prefer(input.description), 'descripción', 0, 260),
    duration: number(input.duration, 'duración', SLOT_STEP, 300, SLOT_STEP),
    price: number(input.price, 'precio', 0, 100_000_000),
    active: option(input.active, [true, false], 'estado') ? 1 : 0,
  };
}

export function staffData(input) {
  const open = number(input.open, 'apertura', 0, 1425, SLOT_STEP);
  const close = number(input.close, 'cierre', open + SLOT_STEP, 1440, SLOT_STEP);
  const breakStart = input.breakStart === null ? null : number(input.breakStart, 'inicio del descanso', open, close - SLOT_STEP, SLOT_STEP);
  const breakEnd = input.breakEnd === null ? null : number(input.breakEnd, 'fin del descanso', (breakStart ?? open) + SLOT_STEP, close, SLOT_STEP);
  if ((breakStart === null) !== (breakEnd === null)) invalid('descanso');
  if (!Array.isArray(input.days) || input.days.length < 1 || input.days.length > 7) invalid('días de atención');
  if (!Array.isArray(input.serviceIds) || input.serviceIds.length > 100) invalid('servicios');
  return {
    name: text(input.name, 'nombre', 2, 90),
    role: text(input.role, 'especialidad', 2, 64),
    tone: option(input.tone, ['sage', 'lilac', 'sand', 'rose'], 'color'),
    days: [...new Set(input.days.map(day => number(day, 'día', 0, 6)))],
    open, close, breakStart, breakEnd,
    serviceIds: [...new Set(input.serviceIds.map(identifier))],
    active: option(input.active, [true, false], 'estado') ? 1 : 0,
  };
}

export function appointmentPosition(input) {
  return {
    day: date(input.day),
    start: number(input.start, 'hora de inicio', 0, 1425, SLOT_STEP),
    serviceId: identifier(input.serviceId),
    staffId: identifier(input.staffId),
  };
}
