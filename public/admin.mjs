import { addDays, dayLabel, weekday } from './calendar.mjs';
import { agendaScreen, nextMonth, positionTimeline } from './agenda.mjs';
import {
  directoryScreen, editAppointment, editClient, editService, editStaff, renderClientRows, showAppointment, showClient,
} from './manage.mjs';
import { photos } from './portraits.mjs';
import { api, avatar, brand, emptyState, formError, html, icon, setSubmitBusy } from './ui.mjs';

const sections = {
  agenda: ['Agenda', 'calendar'],
  clientes: ['Clientes', 'people'],
  servicios: ['Servicios', 'scissors'],
  equipo: ['Equipo', 'team'],
};
const root = document.querySelector('#app');
const state = {
  route: 'agenda', view: matchMedia('(max-width: 550px)').matches ? 'list' : 'grid',
  selected: null, month: null, staffFilter: '', clientFilter: '', data: null, clients: [], demo: false,
};
let loadVersion = 0;
let request;

function currentRoute() {
  const hash = window.location.hash.slice(1);
  return Object.hasOwn(sections, hash) ? hash : 'agenda';
}

function shell() {
  root.className = 'app-shell';
  root.innerHTML = `<aside class="sidebar" id="app-sidebar" aria-label="Navegación del salón">
    <a class="sidebar-brand" href="#agenda" aria-label="Forma Studio, agenda">${brand}</a>
    <nav class="sidebar-nav sidebar-sections" aria-label="Gestión del salón"><p class="nav-label">Gestión del salón</p>
      ${Object.entries(sections).map(([id, [label, symbol]]) => `<a class="nav-link" data-route="${id}" href="#${id}">${icon(symbol, 19)} ${label}</a>`).join('')}
    </nav>
    <nav class="sidebar-nav" aria-label="Reservas online"><p class="nav-label">Tu salón online</p>
      <a class="nav-link" href="/reservar" target="_blank" rel="noopener">${icon('globe', 19)} Portal de reservas <span class="link-end">${icon('external', 13)}</span></a>
    </nav>
    <div class="sidebar-bottom">${state.demo ? '<span class="demo-tag"><i></i> Demo · datos ficticios</span>' : ''}
      <div class="account">${avatar('Forma Studio', 'sage')}
        <span class="account-text"><strong>Forma Studio</strong><small>Administración</small></span>
        ${state.demo ? '' : `<button type="button" class="icon-button" data-signout aria-label="Cerrar sesión">${icon('door', 18)}</button>`}
      </div>
    </div></aside>
    <div class="app-main"><header class="topbar">
      <div class="topbar-brand"><img class="topbar-mark" src="/mark.svg" width="32" height="32" alt="">
        <div class="breadcrumbs"><span>Forma Studio</span>${icon('right', 14)}<strong data-crumb></strong></div></div>
      <div class="topbar-actions"><a class="button button-secondary topbar-link" href="/reservar" target="_blank" rel="noopener"><span class="topbar-label"><span class="wide">Ver </span><span class="word">reserva</span><span class="wide"> online</span></span> ${icon('external', 15)}</a>
      ${state.demo ? '' : `<button type="button" class="icon-button topbar-signout" data-signout aria-label="Cerrar sesión">${icon('door', 18)}</button>`}</div>
    </header><main id="workspace" class="workspace" tabindex="-1"><p role="status">Cargando tu agenda…</p></main></div>`;
}

function navigation() {
  for (const link of root.querySelectorAll('[data-route]')) {
    if (link.dataset.route === state.route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const section = sections[state.route][0];
  root.querySelector('[data-crumb]').textContent = section;
  document.title = `${section} · Forma Studio`;
}

function render() {
  const main = document.querySelector('#workspace');
  const focus = document.activeElement?.dataset.focus;
  const scroll = main.querySelector('.timeline-scroll')?.scrollLeft;
  main.removeAttribute('aria-busy');
  main.innerHTML = state.route === 'agenda' ? agendaScreen(state) : directoryScreen(state.route, state.data, state.clients, state.clientFilter);
  positionTimeline(main);
  if (scroll) {
    const calendar = main.querySelector('.timeline-scroll');
    if (calendar) calendar.scrollLeft = scroll;
  }
  if (focus) main.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

async function reload({ loading = false, focus = false } = {}) {
  const revision = ++loadVersion;
  request?.abort();
  request = new AbortController();
  const main = document.querySelector('#workspace');
  const signal = request.signal;
  if (loading) main.innerHTML = '<p role="status">Cargando…</p>';
  main.setAttribute('aria-busy', 'true');
  try {
    const [data, clients] = await Promise.all([
      api('/api/admin/agenda', { query: { day: state.selected }, signal }),
      state.route === 'clientes' ? api('/api/admin/clients', { signal }) : null,
    ]);
    if (revision !== loadVersion) return;
    state.data = data;
    if (clients) state.clients = clients;
    if (state.staffFilter && !data.team.some(member => member.id === state.staffFilter &&
      (member.active || data.appointments.some(turn => turn.staffId === member.id)))) state.staffFilter = '';
    render();
    if (focus) main.focus();
  } catch (error) {
    if (revision !== loadVersion || error.name === 'AbortError') return;
    if (error.status === 401) return loginScreen('', state.demo);
    main.removeAttribute('aria-busy');
    main.innerHTML = `<section class="surface">${emptyState('alert', 'No pudimos abrir esta pantalla', error.message,
      '<button type="button" class="button button-secondary" data-reload>Volver a intentar</button>')}</section>`;
    if (focus) main.focus();
  }
}

function selectDate(day) {
  const month = `${day.slice(0, 7)}-01`;
  if (day === state.selected) {
    if (state.month !== month) {
      state.month = month;
      render();
    }
    return;
  }
  state.selected = day;
  state.month = month;
  reload().then(() => {
    if (state.data?.day === day) document.querySelector('#announcements').textContent = `Agenda del ${dayLabel(day)}.`;
  });
}

function refreshAppointment(day) {
  if (day && day !== state.selected) {
    if (state.route === 'agenda') {
      state.selected = day;
      state.month = `${day.slice(0, 7)}-01`;
      return reload();
    }
  }
  return reload();
}

function workspaceClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if ('reload' in data) return reload({ loading: true });
  if ('signout' in data) {
    button.disabled = true;
    api('/api/auth/logout', { method: 'POST', body: {} }).then(() => loginScreen(), error => {
      button.disabled = false;
      document.querySelector('#announcements').textContent = error.message;
    });
    return;
  }
  if (!state.data) return;
  if (data.day || 'today' in data || data.shift) {
    return selectDate(data.day || ('today' in data ? state.data.now.day : addDays(state.selected, Number(data.shift))));
  }
  if (data.month) {
    state.month = nextMonth(state.month, Number(data.month));
    return render();
  }
  if ('filter' in data) {
    state.staffFilter = data.filter;
    return render();
  }
  if (data.view) {
    state.view = data.view;
    return render();
  }
  if ('newTurn' in data) return editAppointment(state, refreshAppointment);
  if (data.turn) {
    const turn = state.data.appointments.find(item => item.id === data.turn);
    if (turn) showAppointment(turn, state.data, refreshAppointment, () => editAppointment(state, refreshAppointment, turn));
    return;
  }
  if ('editClient' in data) return editClient(null, reload);
  if (data.client) return showClient(data.client, reload, client => editAppointment(state, refreshAppointment, null, client));
  if ('service' in data) return editService(state.data.services.find(item => item.id === data.service), reload);
  if ('member' in data) return editStaff(state.data.team.find(item => item.id === data.member), state.data.services, reload);
}

function showWorkspace(session) {
  state.demo = session.demo;
  photos.on = session.demo;
  state.route = currentRoute();
  state.selected = session.demo && weekday(session.today) === 0 ? addDays(session.today, 1) : session.today;
  state.month = `${state.selected.slice(0, 7)}-01`;
  shell();
  navigation();
  reload();
}

function loginScreen(message = '', demo = false) {
  request?.abort();
  loadVersion += 1;
  state.data = null;
  document.title = 'Acceso · Forma Studio';
  root.className = 'login-page';
  root.innerHTML = `<main id="workspace" class="surface login-card" tabindex="-1">
    ${brand}<h1>Acceso al salón</h1><p class="muted">${demo ? 'Ingresá a la agenda de demostración.' : 'Ingresá para administrar los turnos de Forma Studio.'}</p>
    <form>${demo ? '' : '<label class="field"><span>Contraseña de administración</span><input type="password" name="password" required maxlength="256" autocomplete="current-password"></label>'}
      <p class="form-error" data-error role="alert" hidden></p>
      <button class="button button-primary" type="submit">${demo ? 'Abrir demo' : 'Ingresar'}</button></form>
  </main>`;
  const form = root.querySelector('form');
  formError(form, message);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const password = new FormData(form).get('password');
    setSubmitBusy(form, true, 'Ingresando…');
    try {
      await api('/api/auth/login', { method: 'POST', body: { password } });
      showWorkspace(await api('/api/auth/session'));
    } catch (error) {
      formError(form, error.message);
    } finally {
      setSubmitBusy(form, false);
    }
  });
}

async function boot() {
  let demo = false;
  try {
    const session = await api('/api/auth/session');
    demo = session.demo;
    if (!session.authenticated && !demo) return loginScreen();
    if (!session.authenticated) await api('/api/auth/login', { method: 'POST', body: {} });
    showWorkspace(session);
  } catch (error) {
    loginScreen(error.message, demo);
  }
}

root.addEventListener('click', workspaceClick);
root.addEventListener('input', event => {
  if (!event.target.matches('[data-client-search]')) return;
  state.clientFilter = event.target.value;
  root.querySelector('[data-client-rows]').innerHTML = renderClientRows(state.clients, state.clientFilter);
});
window.addEventListener('hashchange', () => {
  if (!root.querySelector('.sidebar')) return;
  const route = currentRoute();
  if (route === state.route) return;
  state.route = route;
  navigation();
  window.scrollTo(0, 0);
  reload({ loading: true, focus: true });
});
document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('#workspace')?.focus();
});
document.querySelector('#dialog').addEventListener('cancel', event => {
  if (event.currentTarget.matches('[aria-busy="true"]') || event.currentTarget.querySelector('[aria-busy="true"]')) event.preventDefault();
});
boot();
