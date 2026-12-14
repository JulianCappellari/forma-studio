export const TIME_ZONE = 'America/Argentina/Buenos_Aires';
export const SLOT_STEP = 15;
export const BOOKING_DAYS = 60;
const localParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function localClock(now = new Date()) {
  const parts = Object.fromEntries(localParts.formatToParts(now).map(({ type, value }) => [type, value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

export function civilDate(day) {
  return new Date(`${day}T12:00:00Z`);
}

export function isDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = civilDate(day);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

export function addDays(day, days) {
  const date = civilDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekday(day) {
  return civilDate(day).getUTCDay();
}

export function dayLabel(day, options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('es-AR', { ...options, timeZone: 'UTC' }).format(civilDate(day));
}

export function timeLabel(minute) {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

export function overlap(start, end, otherStart, otherEnd) {
  return start < otherEnd && end > otherStart;
}

export function fitsShift(staff, day, start, end) {
  return staff.days.includes(weekday(day)) && start >= staff.open && end <= staff.close &&
    (staff.breakStart === null || !overlap(start, end, staff.breakStart, staff.breakEnd));
}

export function earliestStart(now, day, leadMinutes) {
  const instant = now.getTime() + leadMinutes * 60_000;
  const earliest = localClock(new Date(Math.ceil(instant / 60_000) * 60_000));
  if (day < earliest.day) return 1440;
  return day === earliest.day ? earliest.minute : 0;
}

export function slotsFor({ staff, day, duration, busy, earliest }) {
  const slots = [];
  const first = Math.ceil(Math.max(staff.open, earliest) / SLOT_STEP) * SLOT_STEP;
  for (let start = first; start + duration <= staff.close; start += SLOT_STEP) {
    const end = start + duration;
    if (!fitsShift(staff, day, start, end)) continue;
    if (busy.some(turn => overlap(start, end, turn.start, turn.end))) continue;
    slots.push(start);
  }
  return slots;
}
