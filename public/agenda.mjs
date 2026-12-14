import { addDays, civilDate, dayLabel, timeLabel, weekday } from './calendar.mjs';
import { staffFace } from './portraits.mjs';
import { avatar, categories, emptyState, html, icon, money, pill, statuses, timeRange, titleCase } from './ui.mjs';

const listDay = { weekday: 'long', day: 'numeric', month: 'long' };
const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export function nextMonth(month, offset) {
  const date = civilDate(month);
  date.setUTCMonth(date.getUTCMonth() + offset, 1);
  return date.toISOString().slice(0, 10);
}

function metrics(appointments, professionals, day) {
  const active = appointments.filter(turn => turn.status !== 'cancelled');
  const scheduled = active.reduce((sum, turn) => sum + turn.end - turn.start, 0);
  const capacity = professionals.filter(member => member.active && member.days.includes(weekday(day))).reduce(
    (sum, member) => sum + member.close - member.open - (member.breakEnd ?? 0) + (member.breakStart ?? 0), 0);
  const cards = [
    ['calendar', 'Turnos del día', active.length, appointments.length - active.length ? `${appointments.length - active.length} cancelados` : 'En la agenda', 'sage'],
    ['checkCircle', 'Confirmados', active.filter(turn => turn.status === 'confirmed').length, `${active.filter(turn => turn.status === 'pending').length} pendientes`, 'lilac'],
    ['pulse', 'Ocupación', capacity ? `${Math.round(scheduled / capacity * 100)} %` : '—', 'Tiempo reservado', 'sand'],
    ['wallet', 'Valor agendado', money(active.reduce((sum, turn) => sum + turn.price, 0)), 'Pesos argentinos', 'rose'],
  ];
  return `<div class="metrics">${cards.map(([symbol, label, value, help, tone]) => `
    <div class="metric"><div class="metric-top"><span class="metric-icon tone-${tone}">${icon(symbol, 18)}</span><span>${label}</span></div>
      <strong>${html(value)}</strong><small>${help}</small></div>`).join('')}</div>`;
}

function monthCard(month, selected, today) {
  const first = addDays(month, -((weekday(month) + 6) % 7));
  const monthLabel = titleCase(dayLabel(month, { month: 'long', year: 'numeric' }));
  const length = Math.ceil(((weekday(month) + 6) % 7 + Number(addDays(nextMonth(month, 1), -1).slice(8))) / 7) * 7;
  return `<section class="rail-card mini-month" aria-label="Calendario mensual">
    <header><h3>${html(monthLabel)}</h3><div class="mini-controls">
      <button type="button" class="icon-button" data-month="-1" data-focus="prev-month" aria-label="Mes anterior">${icon('left', 17)}</button>
      <button type="button" class="icon-button" data-month="1" data-focus="next-month" aria-label="Mes siguiente">${icon('right', 17)}</button></div></header>
    <div class="month-grid">
      ${weekdays.map((label, index) => `<span class="month-weekday" aria-label="${label}">${['L','M','M','J','V','S','D'][index]}</span>`).join('')}
      ${Array.from({ length }, (_, index) => {
        const day = addDays(first, index);
        return `<button type="button" class="month-day ${day.slice(0, 7) !== month.slice(0, 7) ? 'outside' : ''}"
          data-day="${day}" data-focus="day-${day}" aria-label="${html(titleCase(dayLabel(day)))}"
          aria-pressed="${day === selected}" ${day === today ? 'aria-current="date"' : ''}>${Number(day.slice(8))}</button>`;
      }).join('')}
    </div><button class="text-button month-jump" type="button" data-today data-focus="mini-today">${icon('calendar', 15)} Volver a hoy</button>
  </section>`;
}

function nextCard(turns, now) {
  const open = turns.filter(turn => turn.status === 'confirmed' || turn.status === 'pending');
  const upcoming = open.find(turn => turn.day > now.day || (turn.day === now.day && turn.start >= now.minute));
  const first = upcoming ?? turns.find(turn => turn.status !== 'cancelled');
  if (!first) return `<section class="rail-card next-card"><header><h3>Resumen del día</h3><span class="rail-icon">${icon('clock', 18)}</span></header>
    <p class="muted next-empty">La agenda todavía está libre.</p></section>`;
  return `<section class="rail-card next-card">
    <header><h3>${upcoming ? 'Próximo turno' : 'Primer turno del día'}</h3><span class="rail-icon">${icon('clock', 18)}</span></header>
    <span class="next-time">${timeLabel(first.start)} <small>hs</small></span>
    <strong class="next-name">${html(first.clientName)}</strong>
    <span class="next-service">${html(first.serviceName)}</span>
    <div class="next-person">${staffFace(first.staffId, first.staffName, first.staffTone, 'avatar-xs')} ${html(first.staffName)}</div>
    <button type="button" class="text-button next-action" data-turn="${first.id}">Ver detalle ${icon('arrow', 16)}</button>
  </section>`;
}

function list(appointments) {
  return `<div class="appointment-list">${appointments.map(turn => `
    <button type="button" class="appointment-row category-${turn.category}" data-turn="${turn.id}">
      <span class="list-time"><strong>${timeLabel(turn.start)}</strong><small>${timeLabel(turn.end)}</small></span>
      <span class="row-category category-${turn.category}">${icon(categories[turn.category].icon, 17)}</span>
      <span class="row-primary"><strong>${html(turn.clientName)}</strong><small>${html(turn.serviceName)}<span class="row-staff-mobile"> con ${html(turn.staffName.split(' ')[0])}</span></small></span>
      <span class="row-staff">${staffFace(turn.staffId, turn.staffName, turn.staffTone, 'avatar-xs')}<span>${html(turn.staffName)}</span></span>
      ${pill(turn.status)}${icon('right', 16)}
    </button>`).join('')}</div>`;
}

function turnBlock(turn) {
  const label = `${timeRange(turn.start, turn.end)}, ${turn.clientName}, ${turn.serviceName}, ${statuses[turn.status]}`;
  const duration = turn.end - turn.start;
  const compact = duration <= 30 ? 'turn-compact' : '';
  const short = duration <= 15 ? 'turn-short' : '';
  return `<button type="button" class="turn category-${turn.category} ${compact} ${short} ${turn.status === 'cancelled' ? 'turn-cancelled' : ''}"
    data-turn="${turn.id}" data-start="${turn.start}" data-end="${turn.end}" aria-label="${html(label)}" title="${html(label)}">
    <span class="turn-time">${timeRange(turn.start, turn.end)}${turn.status === 'completed' ? icon('check', 12) : turn.status === 'pending' ? icon('clock', 12) : ''}</span>
    <strong>${html(turn.clientName)}</strong><span class="turn-service">${html(turn.serviceName)}</span>
  </button>`;
}

function timeline(day, professionals, appointments, now) {
  if (!professionals.length) return emptyState('team', 'Sumá a tu equipo', 'Configurá los profesionales para ver sus columnas en la agenda.', '<a class="button button-secondary" href="#equipo">Abrir Equipo</a>');
  const shown = appointments.filter(turn => turn.status !== 'cancelled');
  const begin = Math.floor(Math.min(540, ...professionals.map(member => member.open), ...shown.map(turn => turn.start)) / 60) * 60;
  const end = Math.ceil(Math.max(1080, ...professionals.map(member => member.close), ...shown.map(turn => turn.end)) / 60) * 60;
  const count = (end - begin) / 60;
  return `<div class="timeline-scroll" tabindex="0" role="region" aria-label="Horario por profesional">
    <div class="timeline" data-timeline data-begin="${begin}" data-hours="${count}" data-columns="${professionals.length}">
      <div class="timeline-head"><span class="hour-heading">Hora</span>
        ${professionals.map(member => `<div class="column-person">${staffFace(member.id, member.name, member.tone)}
          <span><strong>${html(member.name.split(' ')[0])}<span class="surname"> ${html(member.name.split(' ').slice(1).join(' '))}</span></strong><small>${html(member.role)}</small></span></div>`).join('')}
      </div>
      <div class="timeline-body">
        <div class="time-scale">${Array.from({ length: count }, (_, i) => `<span>${timeLabel(begin + i * 60)}</span>`).join('')}</div>
        ${professionals.map(member => `<section class="time-column" aria-label="${html(member.name)}">
          ${member.active && member.days.includes(weekday(day)) ?
            (member.breakStart === null ? '' : `<div class="break-block" data-start="${member.breakStart}" data-end="${member.breakEnd}"><span>Descanso</span></div>`)
            : '<div class="off-shift">Sin atención</div>'}
          ${shown.filter(turn => turn.staffId === member.id).map(turnBlock).join('')}
        </section>`).join('')}
        ${day === now.day && now.minute >= begin && now.minute < end ? `<div class="now-line" data-now="${now.minute}" aria-label="Hora actual ${timeLabel(now.minute)}"><span>${timeLabel(now.minute)}</span></div>` : ''}
      </div>
    </div></div>`;
}

export function positionTimeline(root) {
  const element = root.querySelector('[data-timeline]');
  if (!element) return;
  const begin = Number(element.dataset.begin);
  element.style.setProperty('--count', element.dataset.hours);
  element.style.setProperty('--columns', element.dataset.columns);
  for (const node of element.querySelectorAll('[data-start]')) {
    node.style.setProperty('--offset', (Number(node.dataset.start) - begin) / 60);
    node.style.setProperty('--span', (Number(node.dataset.end) - Number(node.dataset.start)) / 60);
  }
  const now = element.querySelector('[data-now]');
  if (now) now.style.setProperty('--offset', (Number(now.dataset.now) - begin) / 60);
}

function weekStrip(selected, today) {
  const monday = addDays(selected, -((weekday(selected) + 6) % 7));
  return `<div class="week-strip" role="group" aria-label="Semana">${weekdays.map((label, index) => {
    const day = addDays(monday, index);
    return `<button type="button" data-day="${day}" data-focus="week-${day}" aria-label="${html(titleCase(dayLabel(day)))}"
      aria-pressed="${day === selected}" ${day === today ? 'aria-current="date"' : ''}><span>${label.slice(0, 3)}</span><strong>${Number(day.slice(8))}</strong></button>`;
  }).join('')}</div>`;
}

export function agendaScreen(state) {
  const { data, staffFilter, selected, month, view } = state;
  const all = data.team.filter(member => member.active || data.appointments.some(turn => turn.staffId === member.id));
  const professionals = all.filter(member => !staffFilter || member.id === staffFilter);
  const appointments = data.appointments.filter(turn => !staffFilter || turn.staffId === staffFilter);
  const ready = data.team.some(member => member.active && data.services.some(service => service.active && member.serviceIds.includes(service.id)));
  const dayText = titleCase(dayLabel(selected, listDay));
  const isToday = selected === data.now.day;
  const stillToday = isToday ? '<span class="today-tag"><i></i> Hoy</span>' : '';
  return `<header class="page-heading agenda-heading">
    <div><h1>Agenda</h1><p>Turnos y disponibilidad de tu equipo.</p></div>
    <button type="button" class="button button-primary" data-new-turn ${ready ? '' : 'disabled'}>${icon('plus', 20)} Nuevo turno</button>
  </header>
  ${metrics(appointments, professionals, selected)}
  <div class="schedule-layout">
    <section class="schedule-card" aria-labelledby="agenda-date">
      <header class="schedule-heading">
        <div class="schedule-date"><div class="date-controls">
          <button type="button" class="icon-button" data-shift="-1" data-focus="prev-day" aria-label="Día anterior">${icon('left', 18)}</button>
          <button type="button" class="icon-button" data-shift="1" data-focus="next-day" aria-label="Día siguiente">${icon('right', 18)}</button>
        </div><h2 id="agenda-date">${html(dayText)}</h2>${stillToday}</div>
        <div class="segmented" aria-label="Vista de agenda">
          <button type="button" data-view="grid" data-focus="view-grid" aria-pressed="${view === 'grid'}" aria-label="Vista de columnas">${icon('grid', 17)}<span>Agenda</span></button>
          <button type="button" data-view="list" data-focus="view-list" aria-pressed="${view === 'list'}" aria-label="Vista de lista">${icon('list', 17)}<span>Lista</span></button>
        </div>
      </header>
      ${weekStrip(selected, data.now.day)}
      <div class="schedule-filters">
        <div class="staff-chips" role="group" aria-label="Filtrar por profesional">
          ${[{ id: '', name: 'Todos' }, ...all].map(member => `<button type="button" data-filter="${member.id}" data-focus="filter-${member.id}"
            aria-pressed="${staffFilter === member.id}">${member.id ? staffFace(member.id, member.name, member.tone, 'avatar-xs') : icon('people', 17)}${html(member.name.split(' ')[0])}</button>`).join('')}
        </div>
        <div class="schedule-legend" aria-label="Categorías de servicio">
          ${Object.entries(categories).map(([key, { label }]) => `<span><i class="category-${key}"></i>${label}</span>`).join('')}
        </div>
      </div>
      ${view === 'grid'
        ? timeline(selected, professionals, appointments, data.now)
        : appointments.length ? list(appointments) : emptyState('calendar', 'No hay turnos para esta fecha', 'Probá otra fecha o agendá un nuevo turno.', ready ? '<button class="button button-secondary" type="button" data-new-turn>Agendar turno</button>' : '')}
    </section>
    <aside class="agenda-rail">
      ${monthCard(month, selected, data.now.day)}
      ${nextCard(appointments, data.now)}
    </aside>
  </div>`;
}
