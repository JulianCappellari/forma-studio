import { addDays, dayLabel, timeLabel } from './calendar.mjs';
import { api, categories, emptyState, formError, html, icon, money, setSubmitBusy, titleCase } from './ui.mjs';
import { confirmed, curtain, intro, stepIn, swapPerson } from './motion.mjs';
import { demoPortraits, portrait as portraitFor } from './portraits.mjs';
import { calendarFile, receiptImage } from './receipt.mjs';

const main = document.querySelector('#booking');
const [TEAM, SERVICE, SCHEDULE, REVIEW] = [0, 1, 2, 3];
const stepLabels = ['Profesional', 'Servicio', 'Horario', 'Revisión'];
const emptyContact = () => ({ name: '', phone: '', email: '' });
const state = {
  step: TEAM, catalog: null, staffId: '', serviceId: '', day: '', slot: null, slots: null,
  contact: emptyContact(), requestKey: '', fingerprint: '', receipt: null, availabilityError: '', notice: '', openings: [], preset: false, dayPicked: false,
};
let request;

const service = () => state.catalog.services.find(item => item.id === state.serviceId);
const stylist = id => state.catalog.team.find(item => item.id === id);
const servicesFor = member => state.catalog.services.filter(item => member.serviceIds.includes(item.id));
const bookableTeam = () => state.catalog.team.filter(member => servicesFor(member).length);
const servicesForSelection = () => state.staffId === 'any' ? state.catalog.services : servicesFor(stylist(state.staffId));
const firstName = name => name.split(' ')[0];
const phone = matchMedia('(max-width: 760px)');
const shortDate = day => titleCase(dayLabel(day, { weekday: 'long', day: 'numeric', month: 'long' }));

function progress() {
  return `<ol class="booking-progress" aria-label="Pasos de la reserva">${stepLabels.map((label, index) => {
    const complete = index < state.step;
    const contents = `<span class="step-index">${complete ? icon('check', 15) : index + 1}</span><span>${label}</span>`;
    return `<li ${index === state.step ? 'aria-current="step"' : ''}>${complete
      ? `<button class="step-link" type="button" data-step="${index}" aria-label="Volver a ${label.toLowerCase()}">${contents}</button>`
      : `<span class="step-label">${contents}</span>`}</li>`;
  }).join('')}</ol>`;
}

const portrait = (member, className) => portraitFor(member, state.catalog.demo, className);

// Con un enlace por servicio, solo se muestra a quienes lo atienden.
const shownTeam = () => state.preset && state.serviceId
  ? bookableTeam().filter(member => member.serviceIds.includes(state.serviceId)) : bookableTeam();

function openingText(id) {
  const found = state.openings.filter(item => id === 'any' || item.staffId === id);
  if (!found.length) return '';
  const free = found.filter(item => item.day).sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start)[0];
  if (!free) return 'Sin turnos por ahora';
  const { today } = state.catalog;
  const when = free.day === today ? 'hoy' : free.day === addDays(today, 1) ? 'mañana'
    : `el ${dayLabel(free.day, { weekday: 'short', day: 'numeric' }).replace(/[.,]/g, '')}`;
  return `Libre ${when} ${timeLabel(free.start)}`;
}

const openingTag = id => `<span class="panel-next" data-opening="${id}">${openingText(id)}</span>`;

async function fetchOpenings(serviceId = '') {
  const { openings } = await api('/api/public/openings', serviceId ? { query: { serviceId } } : {});
  return openings;
}

// Es un dato de ayuda: si falla, la reserva sigue igual.
async function loadOpenings() {
  try {
    state.openings = await fetchOpenings(state.preset ? state.serviceId : '');
  } catch {
    state.openings = [];
  }
  for (const node of main.querySelectorAll('[data-opening]')) node.textContent = openingText(node.dataset.opening);
}

function presetBanner() {
  if (!state.preset || !state.serviceId) return '';
  return `<p class="preset-banner"><span>Reservás <strong>${html(service().name)}</strong> · ${money(service().price)}</span>
    <button type="button" class="text-button" data-clear-preset>Ver todo el equipo</button></p>`;
}

function teamChoices() {
  const team = shownTeam();
  // En celular se ve de a una persona, así que la primera arranca elegida.
  if (!state.staffId && phone.matches) state.staffId = team[0].id;
  const any = state.staffId === 'any';
  return `<section class="team-stage" aria-labelledby="booking-heading">
    <header class="step-heading team-heading">
      <h1 id="booking-heading">Elegí a tu profesional.</h1>
      <p>Consultá qué servicios ofrece y cuándo puede atenderte.</p>
    </header>
    ${presetBanner()}${notice()}
    <div class="team-gallery ${team.length > 3 ? 'team-gallery-many' : ''}" role="group" aria-label="Profesionales disponibles">
      ${team.map(teamPanel).join('')}
      <button type="button" class="team-panel team-any" data-staff="any" data-focus="staff-any" aria-pressed="${any}">
        <span class="choice-indicator" aria-hidden="true">${icon('check', 14)}</span>
        <span class="team-any-faces" aria-hidden="true">${team.slice(0, 3).map(member => portrait(member, 'any-face')).join('')}</span>
        <span class="panel-caption"><strong>Sin preferencia</strong><small>Buscá horarios de todo el equipo</small>${openingTag('any')}</span>
      </button>
    </div>
    <div class="team-pager" role="group" aria-label="Cambiar de profesional">
      ${[...team.map(member => [member.id, firstName(member.name)]), ['any', 'Todos']].map(([id, label]) => `
        <button type="button" data-staff="${id}" data-focus="pager-${id}" aria-pressed="${state.staffId === id}">${html(label)}</button>`).join('')}
    </div>
    <div class="team-foot">${actions(Boolean(state.staffId), servicesLabel())}</div>
  </section>`;
}

function servicesLabel() {
  if (state.preset && state.serviceId) return `Ver horarios · ${money(service().price)}`;
  const member = stylist(state.staffId);
  return member ? `Ver servicios de ${html(firstName(member.name))}` : 'Ver servicios';
}

const toneOf = member => (member && state.catalog.demo && demoPortraits.get(member.id)) || '';

function teamPanel(person) {
  const count = servicesFor(person).length;
  return `<button type="button" class="team-panel" data-person="${toneOf(person)}" data-staff="${person.id}" data-focus="staff-${person.id}" aria-pressed="${state.staffId === person.id}">
    <span class="panel-name" aria-hidden="true">${html(firstName(person.name))}</span>
    ${portrait(person, 'panel-photo')}
    <span class="choice-indicator" aria-hidden="true">${icon('check', 14)}</span>
    <span class="panel-caption"><strong>${html(firstName(person.name))}<span class="name-rest"> ${html(person.name.slice(firstName(person.name).length).trim())}</span></strong><small>${html(person.role)}</small>
      <span class="panel-services">${count} ${count === 1 ? 'servicio' : 'servicios'}</span>${openingTag(person.id)}</span>
  </button>`;
}

// El fondo toma el color del retrato elegido.
function applyTone() {
  document.body.dataset.tone = (state.catalog?.demo && demoPortraits.get(state.receipt ? state.slot.staffId : state.staffId)) || '';
}

// Actualiza en el lugar para que la galería pueda animar su ancho.
function selectStaff(id) {
  Object.assign(state, { staffId: id, slot: null, slots: null, notice: '', dayPicked: false });
  if (!servicesForSelection().some(item => item.id === state.serviceId)) state.serviceId = '';
  for (const button of main.querySelectorAll('[data-staff]')) button.setAttribute('aria-pressed', String(button.dataset.staff === id));
  const next = main.querySelector('[data-next]');
  next.disabled = false;
  next.innerHTML = `${servicesLabel()} ${icon('arrow', 18)}`;
  if (phone.matches) swapPerson(main.querySelector('.team-panel[aria-pressed="true"]'));
  main.querySelector('.booking-notice')?.remove();
  applyTone();
}

function notice() {
  return state.notice ? `<p class="form-error booking-notice" role="alert">${html(state.notice)}</p>` : '';
}

function heading(title) {
  return `<header class="step-heading"><h1 id="booking-heading">${title}</h1></header>`;
}

function actions(ready, label) {
  return `<div class="booking-step-actions">
    ${state.step > TEAM ? backButton() : ''}
    <button class="button button-primary" type="button" data-next data-focus="next" ${ready ? '' : 'disabled'}>${label} ${icon('arrow', 18)}</button>
  </div>`;
}

function backButton() {
  return `<button class="button button-secondary" type="button" data-back>${icon('left', 17)} Volver</button>`;
}

function serviceChoices() {
  return `${heading('Elegí tu servicio.')}${notice()}
    <div class="service-choices" role="group" aria-label="Servicios disponibles">${servicesForSelection().map(item => {
      const category = categories[item.category];
      return `<button class="booking-option category-${item.category}" type="button" data-service="${item.id}"
        aria-pressed="${state.serviceId === item.id}" data-focus="svc-${item.id}">
        <span class="catalog-icon">${icon(category.icon, 21)}</span>
        <span class="booking-option-main"><strong>${html(item.name)}</strong><small>${html(item.description || category.label)}</small></span>
        <span class="booking-option-price"><strong>${money(item.price)}</strong><small>${item.duration} min</small></span>
      </button>`;
    }).join('')}</div>
    ${actions(Boolean(state.serviceId), state.serviceId ? `Ver horarios · ${money(service().price)}` : 'Elegí un servicio')}`;
}

function timeOptions() {
  if (state.availabilityError) return `<div class="booking-message">
    <p role="alert">${html(state.availabilityError)}</p>
    <button type="button" class="text-button" data-retry-slots>Volver a cargar</button></div>`;
  if (!state.slots) return '<p class="booking-message" role="status">Buscando horarios disponibles…</p>';
  if (!state.slots.length) return `<div class="booking-message"><p role="status">No hay turnos para esa fecha.</p>
    <button type="button" class="text-button" data-next-free>Ir al próximo día con lugar</button></div>`;
  const periods = [
    ['Mañana', 0, 720],
    ['Tarde', 720, 1080],
    ['Noche', 1080, 1440],
  ];
  return periods.map(([label, from, to]) => {
    const slots = state.slots.filter(slot => slot.start >= from && slot.start < to);
    if (!slots.length) return '';
    return `<section class="time-period" aria-label="${label}"><h3>${label}</h3><div class="slot-grid">${slots.map(slot => `
      <button type="button" class="slot-button" data-slot="${slot.start}" data-stylist="${slot.staffId}"
        data-focus="slot-${slot.start}" aria-pressed="${state.slot?.start === slot.start && state.slot?.staffId === slot.staffId}">${timeLabel(slot.start)}</button>`
    ).join('')}</div></section>`;
  }).join('');
}

function scheduleChoices() {
  const latest = addDays(state.catalog.today, state.catalog.days);
  const first = state.day > addDays(state.catalog.today, 6) ? state.day : state.catalog.today;
  const dates = Array.from({ length: 7 }, (_, index) => addDays(first, index)).filter(date => date <= latest);
  return `${heading('Encontrá tu horario.')}${notice()}
    <fieldset class="field-group booking-group"><legend>Fecha</legend>
      <div class="date-strip">${dates.map(date => `<button type="button" class="date-chip" data-day="${date}" data-focus="date-${date}"
        aria-label="${html(shortDate(date))}" aria-pressed="${date === state.day}">
        <span>${html(titleCase(dayLabel(date, { weekday: 'short' })))}</span><strong>${Number(date.slice(8))}</strong>
        <span>${html(dayLabel(date, { month: 'short' }))}</span></button>`).join('')}</div>
      <label class="field date-picker"><span>Elegir otra fecha</span><input type="date" data-date-picker data-focus="date-picker"
        min="${state.catalog.today}" max="${latest}" value="${state.day}"></label>
    </fieldset>
    <section class="booking-group" aria-labelledby="available-slots"><h2 id="available-slots">Horarios disponibles</h2><div data-slots>${timeOptions()}</div></section>
    ${actions(Boolean(state.slot), state.slot ? `Revisar ${timeLabel(state.slot.start)} · ${money(service().price)}` : 'Elegí un horario')}`;
}

function details() {
  return `${heading('Revisá tu turno.')}
    <p class="review-intro">Completá tus datos para confirmar la reserva.</p>
    <form id="contact-form" class="field-grid">
      <label class="field field-full"><span>Nombre y apellido</span><input name="name" autocomplete="name" required maxlength="90" value="${html(state.contact.name)}"></label>
      <label class="field"><span>Teléfono</span><input name="phone" type="tel" autocomplete="tel" required maxlength="32" value="${html(state.contact.phone)}"></label>
      <label class="field"><span>Correo (opcional)</span><input name="email" type="email" autocomplete="email" maxlength="150" value="${html(state.contact.email)}"></label>
      <p class="form-error field-full" data-error role="alert" hidden></p>
      <div class="booking-step-actions field-full">${backButton()}
        <button class="button button-primary" type="submit">Confirmar · ${money(service().price)}</button></div>
    </form>`;
}

function summary() {
  const item = service();
  const member = stylist(state.staffId);
  return `<aside class="booking-summary" data-person="${toneOf(member)}" aria-label="Tu selección">
    <div class="summary-person"><span class="thumb-slot">${portrait(member, 'summary-thumb')}</span>
      <div class="summary-who"><strong>${html(member?.name ?? 'Sin preferencia')}</strong><small class="summary-role">${html(member?.role ?? 'Primer turno disponible que elijas')}</small>
        ${item ? `<small class="summary-pick">${html(item.name)} · ${item.duration} min</small>` : ''}</div>
      <button type="button" class="change-link" data-step="${TEAM}" aria-label="Cambiar profesional">Cambiar</button>
    </div>
    ${item ? `<dl class="summary-details"><div><dt>Servicio</dt><dd>${html(item.name)}</dd></div>
      <div><dt>Duración</dt><dd>${item.duration} min</dd></div><div><dt>Valor del servicio</dt><dd>${money(item.price)}</dd></div></dl>` : ''}
  </aside>`;
}

function ticket(turn, member) {
  return `<section class="booking-ticket" data-person="${toneOf(member)}" aria-label="${turn.reference ? 'Comprobante de reserva' : 'Detalle para revisar'}">
    <div class="ticket-top">
      <div><p class="ticket-staff">${html(turn.staffName)}</p>
        <strong class="ticket-time">${timeLabel(turn.start)} <span>hs</span></strong></div>
      ${portrait(member, 'ticket-portrait')}
    </div>
    <dl class="ticket-details">
      <div><dt>Fecha</dt><dd>${html(shortDate(turn.day))}</dd></div>
      <div><dt>Servicio</dt><dd>${html(turn.serviceName)}</dd></div>
      <div><dt>Duración</dt><dd>${turn.end - turn.start} minutos</dd></div>
      <div><dt>Valor del servicio</dt><dd>${money(turn.price)}</dd></div>
      ${turn.reference ? `<div><dt>Referencia</dt><dd class="ticket-reference">${html(turn.reference.slice(0, 8).toUpperCase())}</dd></div>` : ''}
    </dl>
    ${turn.reference ? '' : `<div class="ticket-changes" role="group" aria-label="Cambiar antes de confirmar"><span>Cambiar</span>
      ${[[TEAM, 'Profesional'], [SERVICE, 'Servicio'], [SCHEDULE, 'Horario']].map(([step, label]) => `<button type="button" data-step="${step}">${label}</button>`).join('')}</div>`}
  </section>`;
}

function reviewTicket() {
  const item = service();
  const member = stylist(state.slot.staffId);
  return ticket({
    staffName: member.name, serviceName: item.name, day: state.day, start: state.slot.start,
    end: state.slot.start + item.duration, price: item.price,
  }, member);
}

function confirmation() {
  return `<section class="booking-success">
    <span class="success-icon">${icon('check', 26)}</span>
    ${heading('Tu turno está confirmado.')}${ticket(state.receipt, stylist(state.slot.staffId))}
    <div class="booking-step-actions"><button class="button button-secondary" type="button" data-restart>Otra reserva</button>
      <button class="button button-secondary" type="button" data-calendar>Agregar al calendario</button>
      <button class="button button-primary" type="button" data-receipt>Guardar imagen del turno</button></div>
  </section>`;
}

function render(focusHeading = false) {
  const focusKey = document.activeElement?.dataset.focus;
  if (state.receipt) main.innerHTML = confirmation();
  else if (!bookableTeam().length) main.innerHTML = `<section class="surface">${emptyState('calendar',
    'Las reservas online todavía no están abiertas', 'Volvé más adelante para consultar la disponibilidad.')}</section>`;
  else if (state.step === TEAM) main.innerHTML = progress() + teamChoices();
  else {
    const content = [null, serviceChoices, scheduleChoices, details][state.step]();
    const reviewing = state.step === REVIEW;
    main.innerHTML = `${progress()}<div class="booking-grid ${reviewing ? 'booking-grid-review' : ''}">
      <div class="booking-step">${content}</div>${reviewing ? reviewTicket() : summary()}
    </div>`;
  }
  applyTone();
  if (focusHeading) {
    if (state.receipt) confirmed(main);
    else stepIn(main);
    const element = main.querySelector('#booking-heading') ?? main;
    element.tabIndex = -1;
    element.focus();
  } else if (focusKey) main.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
}

async function loadSlots() {
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  state.availabilityError = '';
  state.slots = null;
  const target = main.querySelector('[data-slots]');
  if (target) target.innerHTML = timeOptions();
  try {
    const { slots } = await api('/api/public/availability', { signal,
      query: { day: state.day, serviceId: state.serviceId, staffId: state.staffId } });
    if (signal.aborted) return;
    // The API sorts by time and roster order. Keep one concrete assignment per time.
    const unique = new Map();
    for (const slot of slots) if (!unique.has(slot.start)) unique.set(slot.start, slot);
    state.slots = [...unique.values()];
    if (state.slot && !state.slots.some(slot => slot.start === state.slot.start && slot.staffId === state.slot.staffId)) {
      state.slot = null;
      render();
    }
  } catch (error) {
    if (signal.aborted) return;
    state.availabilityError = error.message;
  }
  const current = main.querySelector('[data-slots]');
  if (current) current.innerHTML = timeOptions();
}

function moveTo(step) {
  if (state.step === TEAM && step > TEAM) {
    if (state.preset && state.serviceId) step = SCHEDULE;
    const member = stylist(state.staffId);
    return curtain(member ? `¡Vamos con ${firstName(member.name)}!` : '¡Vamos a buscar tu horario!', toneOf(member), () => show(step));
  }
  show(step);
}

function show(step) {
  request?.abort();
  state.step = step;
  render(true);
  if (step === TEAM) loadOpenings();
  if (step === SCHEDULE) openSchedule();
}

// Abre el calendario en el primer día con lugar, salvo que la persona ya haya elegido uno.
async function openSchedule(jump = false) {
  if (jump || (!state.dayPicked && !state.slot)) {
    const { serviceId, staffId } = state;
    try {
      const free = (await fetchOpenings(serviceId))
        .filter(item => item.day && (staffId === 'any' || item.staffId === staffId))
        .sort((a, b) => a.day.localeCompare(b.day))[0];
      if (state.step !== SCHEDULE || state.serviceId !== serviceId || state.staffId !== staffId) return;
      if (free && free.day !== state.day) {
        state.day = free.day;
        render();
      }
    } catch {
      // Sin ese dato se consulta el día actual.
    }
  }
  loadSlots();
}

function pickDay(day) {
  if (day === state.day || day < state.catalog.today || day > addDays(state.catalog.today, state.catalog.days)) return;
  Object.assign(state, { day, slot: null, slots: null, notice: '', dayPicked: true });
  render();
  loadSlots();
}

async function downloadReceipt(button) {
  const result = state.receipt;
  button.disabled = true;
  try {
    const image = await receiptImage({
      staffName: result.staffName, serviceName: result.serviceName, dateLabel: shortDate(result.day), start: result.start,
      priceLabel: money(result.price), reference: result.reference, tone: toneOf(stylist(state.slot.staffId)),
    });
    save(image, 'turno-forma-studio.png');
  } catch {
    button.textContent = 'No se pudo crear la imagen. Reintentar';
  } finally {
    button.disabled = false;
  }
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

main.addEventListener('click', event => {
  const data = event.target.closest('button')?.dataset;
  if (!data) return;
  if ('reload' in data) return loadCatalog();
  if ('receipt' in data) return downloadReceipt(event.target.closest('button'));
  if ('calendar' in data) return save(calendarFile(state.receipt), 'turno-forma-studio.ics');
  if ('nextFree' in data) return openSchedule(true);
  if ('clearPreset' in data) {
    Object.assign(state, { preset: false, serviceId: '', notice: '' });
    render();
    return loadOpenings();
  }
  if ('restart' in data) {
    Object.assign(state, { step: TEAM, receipt: null, serviceId: '', slot: null, slots: null, staffId: '', day: state.catalog.today,
      contact: emptyContact(), requestKey: '', fingerprint: '', notice: '', preset: false, dayPicked: false });
    render(true);
    return loadOpenings();
  }
  if (data.staff) return state.staffId === data.staff ? undefined : selectStaff(data.staff);
  if (data.service && state.serviceId !== data.service) {
    Object.assign(state, { serviceId: data.service, slot: null, slots: null, notice: '', dayPicked: false });
    return render();
  }
  if (data.day) return pickDay(data.day);
  if ('slot' in data) {
    state.slot = { start: Number(data.slot), staffId: data.stylist };
    state.notice = '';
    return render();
  }
  if ('next' in data) return moveTo(state.step + 1);
  if ('back' in data) return moveTo(state.step - 1);
  if ('step' in data) return moveTo(Number(data.step));
  if ('retrySlots' in data) loadSlots();
});

main.addEventListener('change', event => {
  if (event.target.matches('[data-date-picker]') && event.target.validity.valid && event.target.value) pickDay(event.target.value);
});
main.addEventListener('input', event => {
  if (event.target.form?.id === 'contact-form') state.contact[event.target.name] = event.target.value;
});
main.addEventListener('submit', async event => {
  if (event.target.id !== 'contact-form') return;
  event.preventDefault();
  const form = event.target;
  if (form.getAttribute('aria-busy') === 'true') return;
  state.contact = Object.fromEntries(new FormData(form));
  const item = service();
  const body = {
    ...state.contact, day: state.day, serviceId: state.serviceId, ...state.slot,
    expectedPrice: item.price, expectedDuration: item.duration,
  };
  const fingerprint = JSON.stringify(body);
  if (state.fingerprint !== fingerprint) {
    state.fingerprint = fingerprint;
    state.requestKey = Array.from(crypto.getRandomValues(new Uint8Array(20)), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  setSubmitBusy(form, true, 'Confirmando…');
  const navigation = main.querySelectorAll('[data-back], [data-step]');
  navigation.forEach(button => { button.disabled = true; });
  formError(form, '');
  try {
    state.receipt = await api('/api/public/appointments', { method: 'POST', body: { ...body, requestKey: state.requestKey } });
    await curtain('¡Turno agendado!', toneOf(stylist(state.slot.staffId)), () => render(true));
  } catch (error) {
    if (error.code === 'catalog_changed') {
      await loadCatalog(error.message);
    } else if (error.status === 409) {
      Object.assign(state, { slot: null, slots: null, notice: error.message });
      moveTo(SCHEDULE);
    } else {
      formError(form, error.message);
    }
  } finally {
    if (form.isConnected) {
      setSubmitBusy(form, false);
      navigation.forEach(button => { button.disabled = false; });
    }
  }
});

async function loadCatalog(updateNotice = '') {
  main.innerHTML = '<p role="status">Preparando tu reserva…</p>';
  try {
    state.catalog = await api('/api/public/catalog');
    if (state.catalog.demo) document.querySelector('[data-booking-mode]').textContent = 'Demo · Usá datos ficticios';
    state.day = state.day > state.catalog.today ? state.day : state.catalog.today;
    // Enlaces desde el salón: /reservar?con=<profesional> o ?servicio=<servicio>.
    const params = new URLSearchParams(location.search);
    const wanted = params.get('con');
    const asked = params.get('servicio');
    if (!state.staffId && bookableTeam().some(member => member.id === wanted)) state.staffId = wanted;
    if (asked && !updateNotice && !state.serviceId) {
      const offered = bookableTeam().filter(member => member.serviceIds.includes(asked));
      if (!offered.length) state.notice = 'Ese servicio ya no está disponible. Elegí uno de los actuales.';
      else {
        Object.assign(state, { serviceId: asked, preset: true });
        if (state.staffId && !offered.some(member => member.id === state.staffId)) {
          state.staffId = '';
          state.notice = 'Elegí a alguien del equipo que atienda ese servicio.';
        }
      }
    }
    if (updateNotice) state.preset = false;
    if (updateNotice) {
      const eligible = state.staffId === 'any' || bookableTeam().some(member => member.id === state.staffId);
      Object.assign(state, { step: eligible ? SERVICE : TEAM, staffId: eligible ? state.staffId : '',
        serviceId: '', slot: null, slots: null, notice: updateNotice });
    }
    render(Boolean(updateNotice));
    if (!updateNotice) intro(main);
    loadOpenings();
  } catch (error) {
    main.innerHTML = `<section class="surface">${emptyState('alert', 'No pudimos abrir la reserva', error.message,
      '<button class="button button-secondary" type="button" data-reload>Volver a intentar</button>')}</section>`;
    if (updateNotice) {
      Object.assign(state, { step: TEAM, staffId: '', serviceId: '', slot: null, slots: null, notice: updateNotice });
      main.focus();
    }
  }
}

loadCatalog();
