import { faceTone, staffFace } from './portraits.mjs';
import { addDays, dayLabel, timeLabel } from './calendar.mjs';
import {
  api, avatar, categories, dialog, emptyState, formError, html, icon, minutes, money,
  pill, setSubmitBusy, timeRange, titleCase, toast,
} from './ui.mjs';

const days = [['1','Lun'], ['2','Mar'], ['3','Mié'], ['4','Jue'], ['5','Vie'], ['6','Sáb'], ['0','Dom']];
const toneLabels = { sage: 'Verde', lilac: 'Lila', sand: 'Arena', rose: 'Rosa' };
const turnActions = { confirmed: 'Confirmar turno', cancelled: 'Cancelar turno', completed: 'Marcar completado', 'no-show': 'Marcar ausente' };
const selected = value => value ? 'selected' : '';
const checked = value => value ? 'checked' : '';
const formMessage = '<p class="form-error" data-error role="alert" hidden></p>';
const normalized = string => string.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-AR');

function field(label, name, value = '', attributes = '', wide = false) {
  return `<label class="field ${wide ? 'field-full' : ''}"><span>${label}</span><input name="${name}" value="${html(value)}" ${attributes}></label>`;
}

function formMarkup(content, button = 'Guardar') {
  return `<form class="dialog-content"><div class="field-grid">${content}</div>${formMessage}
    <div class="dialog-footer"><button class="button button-secondary" type="button" data-form-back>Cancelar</button>
    <button class="button button-primary" type="submit">${button}</button></div></form>`;
}

function formDialog(title, content, handler, button, retry = null) {
  const element = dialog(title, formMarkup(content, button));
  const form = element.querySelector('form');
  form.querySelector('[data-form-back]').onclick = () => element.close();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.getAttribute('aria-busy') === 'true') return;
    const values = new FormData(form);
    setSubmitBusy(form, true);
    const closeControls = element.querySelectorAll('[data-dialog-close], [data-form-back]');
    closeControls.forEach(button => { button.disabled = true; });
    formError(form, '');
    try {
      await handler(values);
    } catch (error) {
      if (!form.isConnected) return;
      formError(form, error.message);
      if (error.status === 409 && retry) retry();
    } finally {
      if (form.isConnected) {
        setSubmitBusy(form, false);
        closeControls.forEach(button => { button.disabled = false; });
      }
    }
  });
  return form;
}

function finish(message, refresh) {
  document.querySelector('#dialog').close();
  toast(message);
  return refresh();
}

function heading(title, description, action, button) {
  return `<header class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>
    <button type="button" class="button button-primary" ${action}>${icon('plus', 20)} ${button}</button></header>`;
}

export function renderClientRows(clients, filter) {
  const search = normalized(filter.trim());
  const rows = clients.filter(client => normalized(`${client.name} ${client.phone} ${client.email}`).includes(search));
  if (!rows.length) return emptyState('people', search ? 'No encontramos clientes' : 'Todavía no hay clientes',
    search ? 'Probá con otro nombre, teléfono o correo.' : 'Creá una ficha o registrá un turno para agregar el primer cliente.');
  return `<div class="client-table"><table><thead><tr><th scope="col">Cliente</th><th scope="col" class="client-contact">Contacto</th>
    <th scope="col">Visitas</th><th scope="col">Última visita</th></tr></thead><tbody>${rows.map((client, index) => `
      <tr><td><div class="client-cell">${avatar(client.name, Object.keys(toneLabels)[index % 4])}
        <button class="text-button client-link" type="button" data-client="${client.id}">${html(client.name)}</button></div></td>
        <td class="client-contact">${html(client.phone)}${client.email ? `<br><span class="muted">${html(client.email)}</span>` : ''}</td>
        <td class="client-visits">${client.visits}<span class="cell-label"> ${client.visits === 1 ? 'visita' : 'visitas'}</span></td><td class="client-last">${client.lastVisit ? html(dayLabel(client.lastVisit, { day: 'numeric', month: 'short', year: 'numeric' })) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}

export function directoryScreen(view, data, clients, filter) {
  if (view === 'clientes') return `${heading('Clientes', 'Fichas de contacto e historial de visitas.', 'data-edit-client=""', 'Nuevo cliente')}
    <section class="surface" aria-label="Directorio de clientes">
      <div class="surface-toolbar"><label class="search-field">${icon('search', 17)}<input type="search" data-client-search aria-label="Buscar clientes"
        placeholder="Buscar por nombre o teléfono" value="${html(filter)}"></label><span class="muted">${clients.length} fichas</span></div>
      <div data-client-rows>${renderClientRows(clients, filter)}</div>
    </section>`;
  if (view === 'servicios') return `${heading('Servicios', 'Administrá el catálogo, la duración y los precios.', 'data-service=""', 'Nuevo servicio')}
    ${data.services.length ? `<div class="catalog-grid">${data.services.map(item => {
      const category = categories[item.category];
      return `<article class="surface catalog-card">
        <header><span class="catalog-icon category-${item.category}">${icon(category.icon)}</span><div><h2>${html(item.name)}</h2><p>${category.label}</p></div>
          <button class="icon-button" type="button" data-service="${item.id}" aria-label="Editar ${html(item.name)}">${icon('edit', 17)}</button></header>
        <p class="catalog-description">${html(item.description || (item.active ? 'Disponible en el catálogo' : 'Servicio pausado'))}</p>
        <footer><span>${icon('clock', 15)} ${item.duration} min</span><strong>${money(item.price)}</strong>
        ${item.active ? '' : '<span class="pill status-cancelled">Pausado</span>'}</footer>
      </article>`;
    }).join('')}</div>` : `<section class="surface">${emptyState('scissors', 'Creá tu primer servicio', 'Definí su precio y duración y asignalo a un profesional desde Equipo.')}</section>`}`;
  return `${heading('Equipo', 'Profesionales, especialidades y horarios de atención.', 'data-member=""', 'Nuevo profesional')}
    ${data.team.length ? `<div class="catalog-grid">${data.team.map(member => `<article class="surface catalog-card staff-card">
      ${faceTone(member.id) ? `<div class="staff-photo portrait-${faceTone(member.id)}" aria-hidden="true"><b>${html(member.name.split(' ')[0])}</b></div>` : ''}
      <header>${faceTone(member.id) ? '' : avatar(member.name, member.tone, 'avatar-lg')}<div><h2>${html(member.name)}</h2><p>${html(member.role)}</p></div>
        <button type="button" class="icon-button" data-member="${member.id}" aria-label="Editar a ${html(member.name)}">${icon('edit', 17)}</button></header>
      <div class="catalog-description staff-schedule"><span>${days.filter(([day]) => member.days.includes(Number(day))).map(([, name]) => name).join(' · ')}</span>
        <span>${timeRange(member.open, member.close)} hs</span></div>
      <footer><span>${member.serviceIds.length} servicios asignados</span><span class="pill ${member.active ? 'status-confirmed' : 'status-cancelled'}"><i></i>${member.active ? 'Activo' : 'Pausado'}</span></footer>
    </article>`).join('')}</div>` : `<section class="surface">${emptyState('team', 'Creá tu primer profesional', 'Configurá sus días y horarios para empezar a tomar turnos.')}</section>`}`;
}

export function editClient(item, refresh) {
  return formDialog(item ? 'Editar cliente' : 'Nuevo cliente', `
    ${field('Nombre y apellido', 'name', item?.name, 'required maxlength="90" autocomplete="name" data-autofocus', true)}
    ${field('Teléfono', 'phone', item?.phone, 'required type="tel" maxlength="32" autocomplete="tel"')}
    ${field('Correo (opcional)', 'email', item?.email, 'type="email" maxlength="150" autocomplete="email"')}`,
  async form => {
    await api(`/api/admin/clients${item ? `/${item.id}` : ''}`, { method: item ? 'PATCH' : 'POST', body: Object.fromEntries(form) });
    await finish(item ? 'Ficha actualizada' : 'Cliente creado', refresh);
  });
}

export async function showClient(id, refresh, book) {
  const element = dialog('Ficha de cliente', '<div class="dialog-content"><p role="status">Cargando ficha…</p></div>');
  const placeholder = element.querySelector('[role=status]');
  try {
    const client = await api(`/api/admin/clients/${id}`);
    if (!element.open || !placeholder.isConnected) return;
    const body = `<div class="dialog-content"><div class="detail-title">${avatar(client.name, 'sage', 'avatar-lg')}
      <div><h3>${html(client.name)}</h3><p>${html(client.phone)}${client.email ? ` · ${html(client.email)}` : ''}</p></div></div>
      <h3>Historial de turnos</h3>${client.appointments.length ? `<ul class="history-list">${client.appointments.map(turn => `
        <li><span><strong>${html(turn.serviceName)}</strong><small>${html(titleCase(dayLabel(turn.day)))} · ${timeLabel(turn.start)} hs</small></span>${pill(turn.status)}</li>`).join('')}</ul>` :
      '<p class="muted">Todavía no tiene turnos registrados.</p>'}
      <div class="dialog-footer"><button type="button" class="button button-secondary" data-edit>Editar ficha</button>
      <button type="button" class="button button-primary" data-book>${icon('plus', 17)} Nuevo turno</button></div></div>`;
    dialog('Ficha de cliente', body).querySelector('[data-edit]').onclick = () => editClient(client, refresh);
    element.querySelector('[data-book]').onclick = () => book(client);
  } catch (error) {
    if (element.open && placeholder.isConnected) placeholder.textContent = error.message;
  }
}

export function editService(item, refresh) {
  return formDialog(item ? 'Editar servicio' : 'Nuevo servicio', `
    ${field('Nombre del servicio', 'name', item?.name, 'required maxlength="64" data-autofocus', true)}
    <label class="field"><span>Categoría</span><select name="category">
      ${Object.entries(categories).map(([value, category]) => `<option value="${value}" ${selected(item?.category === value)}>${category.label}</option>`).join('')}</select></label>
    ${field('Duración en minutos', 'duration', item?.duration ?? 45, 'type="number" min="15" max="300" step="15" required')}
    ${field('Precio en pesos', 'price', item?.price ?? '', 'type="number" min="0" max="100000000" step="1" required')}
    <label class="checkbox"><input name="active" type="checkbox" ${checked(item?.active ?? true)}> Disponible para nuevos turnos</label>
    <label class="field field-full"><span>Descripción</span><textarea name="description" maxlength="260" rows="2">${html(item?.description)}</textarea></label>`,
  async form => {
    const body = Object.fromEntries(form);
    body.duration = Number(body.duration);
    body.price = Number(body.price);
    body.active = form.has('active');
    await api(`/api/admin/services${item ? `/${item.id}` : ''}`, { method: item ? 'PATCH' : 'POST', body });
    await finish(item ? 'Servicio actualizado' : 'Servicio creado', refresh);
  });
}

export function editStaff(item, services, refresh) {
  const breakValue = value => value == null ? '' : timeLabel(value);
  return formDialog(item ? 'Editar profesional' : 'Nuevo profesional', `
    ${field('Nombre y apellido', 'name', item?.name, 'required maxlength="90" data-autofocus')}
    ${field('Especialidad', 'role', item?.role, 'required maxlength="64"')}
    <label class="field"><span>Color de identificación</span><select name="tone">
      ${Object.entries(toneLabels).map(([value, label]) => `<option value="${value}" ${selected(item?.tone === value)}>${label}</option>`).join('')}</select></label>
    <label class="checkbox"><input type="checkbox" name="active" ${checked(item?.active ?? true)}> Profesional activo</label>
    <fieldset class="field-group field-full"><legend>Días de atención</legend><div class="option-inputs">
      ${days.map(([value, label]) => `<label class="checkbox"><input type="checkbox" name="days" value="${value}"
        ${checked((item?.days ?? [1,2,3,4,5,6]).includes(Number(value)))}>${label}</label>`).join('')}</div></fieldset>
    ${field('Apertura', 'open', timeLabel(item?.open ?? 540), 'type="time" required step="900"')}
    <label class="field"><span>Cierre</span><select name="close" required>
      ${Array.from({ length: 96 }, (_, index) => (index + 1) * 15).map(value => `<option value="${value}" ${selected(value === (item?.close ?? 1140))}>${timeLabel(value)}</option>`).join('')}
    </select></label>
    ${field('Inicio descanso (opcional)', 'breakStart', breakValue(item ? item.breakStart : 780), 'type="time" step="900"')}
    ${field('Fin descanso (opcional)', 'breakEnd', breakValue(item ? item.breakEnd : 840), 'type="time" step="900"')}
    <fieldset class="field-group field-full"><legend>Servicios asignados</legend><div class="option-inputs">
      ${services.length ? services.map(service => `<label class="checkbox"><input type="checkbox" name="serviceIds" value="${service.id}"
        ${checked(item?.serviceIds.includes(service.id))}>${html(service.name)}${service.active ? '' : ' (pausado)'}</label>`).join('') : '<span class="muted">Creá un servicio para poder asignarlo.</span>'}</div></fieldset>`,
  async form => {
    const body = Object.fromEntries(form);
    body.open = minutes(body.open);
    body.close = Number(body.close);
    body.breakStart = body.breakStart ? minutes(body.breakStart) : null;
    body.breakEnd = body.breakEnd ? minutes(body.breakEnd) : null;
    body.active = form.has('active');
    body.days = form.getAll('days').map(Number);
    body.serviceIds = form.getAll('serviceIds');
    await api(`/api/admin/team${item ? `/${item.id}` : ''}`, { method: item ? 'PATCH' : 'POST', body });
    await finish(item ? 'Profesional actualizado' : 'Profesional creado', refresh);
  });
}

export function editAppointment(state, refresh, existing = null, client = null) {
  const { data, staffFilter } = state;
  const today = data.now.day;
  const day = existing?.day ?? (state.selected >= today ? state.selected : today);
  const available = data.services.filter(item => item.id === existing?.serviceId || (
    item.active && data.team.some(member => member.active && member.serviceIds.includes(item.id))
  ));
  let syncSlots;
  if (!available.length) {
    dialog('Nuevo turno', `<div class="dialog-content">${emptyState('calendar', 'Configurá tu catálogo', 'Asigná un servicio activo a un profesional para habilitar la agenda.', '<a class="button button-secondary" href="#equipo" data-team-link>Abrir Equipo</a>')}</div>`)
      .querySelector('[data-team-link]').onclick = () => document.querySelector('#dialog').close();
    return;
  }
  const form = formDialog(existing ? 'Editar turno' : 'Nuevo turno', `
    ${existing || client ? `<div class="field field-full"><span>Cliente</span><strong>${html(existing?.clientName ?? client.name)}</strong></div>` : `
      ${field('Nombre y apellido', 'name', '', 'required maxlength="90" autocomplete="name" data-autofocus')}
      ${field('Teléfono', 'phone', '', 'required type="tel" maxlength="32" autocomplete="tel"')}`}
    <label class="field"><span>Servicio</span><select name="serviceId" required>
      ${available.map(item => `<option value="${item.id}" ${selected(item.id === existing?.serviceId)}>${html(item.name)} · ${item.duration} min</option>`).join('')}</select></label>
    <label class="field"><span>Profesional</span><select name="staffId" required></select></label>
    ${field('Fecha', 'day', day, `type="date" min="${day < today ? day : today}" max="${addDays(today, 365)}" required`)}
    <label class="field"><span>Horario</span><select name="start" required disabled></select><small data-slot-help role="status"></small></label>
    ${existing ? '' : '<label class="field"><span>Estado inicial</span><select name="status"><option value="confirmed">Confirmado</option><option value="pending">Pendiente</option></select></label>'}
    <label class="field field-full"><span>Nota interna (opcional)</span><textarea name="note" maxlength="600" rows="2">${html(existing?.note)}</textarea></label>`,
  async values => {
    const body = Object.fromEntries(values);
    if (!values.has('start') || body.start === '') throw new Error('Elegí un horario disponible.');
    body.start = Number(body.start);
    if (existing) body.version = existing.version;
    if (client) body.clientId = client.id;
    const turn = await api(`/api/admin/appointments${existing ? `/${existing.id}` : ''}`, { method: existing ? 'PATCH' : 'POST', body });
    await finish(existing ? 'Turno actualizado' : 'Turno agendado', () => refresh(turn.day));
  }, existing ? 'Guardar cambios' : 'Agendar turno', () => syncSlots());

  const controls = form.elements;
  const helper = form.querySelector('[data-slot-help]');
  let generation = 0;
  let request;
  syncSlots = async () => {
    const current = ++generation;
    request?.abort();
    const previous = controls.start.value;
    const context = { day: controls.day.value, serviceId: controls.serviceId.value, staffId: controls.staffId.value };
    const unchanged = existing && ['day','serviceId','staffId'].every(key => context[key] === existing[key]);
    const insertSlots = slots => {
      const times = [...new Set(slots.map(slot => slot.start))];
      if (unchanged && !times.includes(existing.start)) times.push(existing.start);
      times.sort((a, b) => a - b);
      controls.start.innerHTML = `<option value="">${times.length ? 'Elegí un horario' : 'Sin horarios'}</option>
        ${times.map(start => `<option value="${start}">${timeLabel(start)} hs${unchanged && start === existing.start ? ' (actual)' : ''}</option>`).join('')}`;
      const keep = previous !== '' && times.includes(Number(previous)) ? previous : unchanged ? String(existing.start) : '';
      controls.start.value = keep;
      controls.start.disabled = !times.length;
    };
    controls.start.disabled = true;
    if (!context.day || !context.staffId) {
      insertSlots([]);
      helper.textContent = 'Elegí una fecha y un profesional.';
      return;
    }
    helper.textContent = 'Buscando horarios…';
    request = new AbortController();
    try {
      const query = existing ? { ...context, excludeId: existing.id } : context;
      const result = await api('/api/admin/availability', { query, signal: request.signal });
      if (current !== generation || !form.isConnected) return;
      insertSlots(result.slots);
      helper.textContent = result.slots.length ? `${result.duration} minutos de atención` : 'No hay nuevos horarios. Probá otra fecha.';
    } catch (error) {
      if (current !== generation || !form.isConnected || error.name === 'AbortError') return;
      insertSlots([]);
      helper.textContent = unchanged ? 'Podés conservar el horario actual.' : error.message;
    }
  };

  function syncStaff(id = '') {
    const members = data.team.filter(member => (member.active && member.serviceIds.includes(controls.serviceId.value)) ||
      (member.id === existing?.staffId && controls.serviceId.value === existing.serviceId));
    controls.staffId.innerHTML = members.length
      ? members.map(member => `<option value="${member.id}" ${selected(id === member.id)}>${html(member.name)}</option>`).join('')
      : '<option value="">Sin profesionales</option>';
    syncSlots();
  }
  controls.serviceId.onchange = () => syncStaff(controls.staffId.value);
  controls.staffId.onchange = syncSlots;
  controls.day.onchange = syncSlots;
  syncStaff(existing?.staffId ?? staffFilter);
}

export function showAppointment(turn, data, refresh, edit) {
  const editable = turn.status === 'pending' || turn.status === 'confirmed';
  const canAttend = turn.day < data.now.day || (turn.day === data.now.day && turn.start <= data.now.minute);
  const actions = [...(turn.status === 'pending' ? ['confirmed'] : []), ...(editable && canAttend ? ['completed','no-show'] : [])];
  const element = dialog('Detalle del turno', `
    <div class="dialog-content"><div class="detail-title">${avatar(turn.clientName, turn.staffTone, 'avatar-lg')}
      <div><h3>${html(turn.clientName)}</h3><p>${html(turn.serviceName)}</p></div>${pill(turn.status)}</div>
      <dl class="detail-data">
        <div><dt>Fecha</dt><dd>${html(titleCase(dayLabel(turn.day)))}</dd></div>
        <div><dt>Horario</dt><dd>${timeRange(turn.start, turn.end)} hs</dd></div>
        <div><dt>Profesional</dt><dd class="detail-staff">${staffFace(turn.staffId, turn.staffName, turn.staffTone, 'avatar-xs')}${html(turn.staffName)}</dd></div>
        <div><dt>Valor</dt><dd>${money(turn.price)}</dd></div>
        <div><dt>Teléfono</dt><dd>${html(turn.phone)}</dd></div>
        <div><dt>Origen</dt><dd>${turn.source === 'online' ? 'Reserva online' : 'Recepción'}</dd></div>
      </dl>
      ${turn.note ? `<p class="detail-note">${html(turn.note)}</p>` : ''}
      ${formMessage}${editable ? `<div class="dialog-footer">
        <button type="button" class="button button-secondary" data-turn-action="cancelled">Cancelar turno</button>
        ${actions.map(action => `<button type="button" class="button button-secondary" data-turn-action="${action}">${turnActions[action]}</button>`).join('')}
        <button type="button" class="button button-primary" data-edit-turn>${icon('edit', 16)} Editar turno</button></div>` : ''}</div>`);
  if (!editable) return;
  element.querySelector('[data-edit-turn]').onclick = edit;
  async function saveStatus(status) {
    element.setAttribute('aria-busy', 'true');
    const buttons = [...element.querySelectorAll('button')];
    buttons.forEach(button => { button.disabled = true; });
    try {
      await api(`/api/admin/appointments/${turn.id}/status`, { method: 'PATCH', body: { status, version: turn.version } });
      await finish(status === 'cancelled' ? 'Turno cancelado' : 'Estado del turno actualizado', refresh);
    } catch (error) {
      if (element.open) formError(element, error.message);
      buttons.forEach(button => { button.disabled = false; });
    } finally {
      element.removeAttribute('aria-busy');
    }
  }
  for (const button of element.querySelectorAll('[data-turn-action]')) button.onclick = () => {
    const status = button.dataset.turnAction;
    if (status !== 'cancelled') {
      saveStatus(status);
      return;
    }
    dialog('¿Cancelar este turno?', `<div class="dialog-content"><p>Se liberará el horario de ${html(turn.clientName)} el ${html(dayLabel(turn.day, { day: 'numeric', month: 'long' }))} a las ${timeLabel(turn.start)} hs.</p>
      ${formMessage}<div class="dialog-footer"><button class="button button-secondary" type="button" data-keep data-autofocus>Conservar turno</button>
      <button class="button button-danger" type="button" data-cancel>Cancelar turno</button></div></div>`);
    element.querySelector('[data-keep]').onclick = () => showAppointment(turn, data, refresh, edit);
    element.querySelector('[data-cancel]').onclick = () => saveStatus(status);
  };
}
