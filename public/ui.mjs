import { timeLabel } from './calendar.mjs';
import { paths } from './vendor/icons.mjs';

export const categories = {
  cut: { label: 'Corte', icon: 'scissors' },
  color: { label: 'Color', icon: 'palette' },
  care: { label: 'Tratamiento', icon: 'droplet' },
  style: { label: 'Peinado', icon: 'spark' },
};

export const statuses = {
  confirmed: 'Confirmado', pending: 'Pendiente', completed: 'Completado',
  cancelled: 'Cancelado', 'no-show': 'Ausente',
};

const formatMoney = new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', maximumFractionDigits: 0,
});
const escaped = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const money = value => formatMoney.format(value);
export const html = value => String(value ?? '').replace(/[&<>"']/g, char => escaped[char]);
export const titleCase = value => value.charAt(0).toLocaleUpperCase('es-AR') + value.slice(1);
export const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
export const timeRange = (start, end) => `${timeLabel(start)}–${timeLabel(end)}`;

export function icon(name, size = 20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name] ?? ''}</svg>`;
}

export function avatar(name, tone = 'sage', size = '') {
  const label = name.trim().split(/\s+/).slice(0, 2).map(part => [...part][0]).join('').toUpperCase();
  return `<span class="avatar tone-${html(tone)} ${html(size)}" aria-hidden="true">${html(label)}</span>`;
}

export const brand = `<span class="brand"><img src="/mark.svg" width="38" height="38" alt=""><span>Forma<span class="brand-studio">Studio</span></span></span>`;
export const pill = status => `<span class="pill status-${html(status)}"><i></i>${html(statuses[status])}</span>`;
export const closeButton = `<button class="icon-button" type="button" data-dialog-close aria-label="Cerrar">${icon('close', 19)}</button>`;

export function emptyState(symbol, heading, description, action = '') {
  return `<div class="empty-state"><span class="empty-icon">${icon(symbol, 25)}</span><h3>${html(heading)}</h3><p>${html(description)}</p>${action}</div>`;
}

export async function api(path, { method = 'GET', body, query, signal } = {}) {
  const url = query ? `${path}?${new URLSearchParams(query)}` : path;
  const response = await fetch(url, {
    method, signal, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const error = new Error(data?.message || 'No pudimos conectar con Forma Studio. Volvé a intentar.');
    error.status = response.status;
    error.code = data?.code;
    throw error;
  }
  return data;
}

let returnFocus;
export function dialog(title, body, footer = '') {
  const element = document.querySelector('#dialog');
  const wasOpen = element.open;
  if (!wasOpen) returnFocus = document.activeElement;
  element.innerHTML = `<header class="dialog-header"><h2 id="dialog-title">${html(title)}</h2>${closeButton}</header>${body}${footer}`;
  element.querySelector('[data-dialog-close]').onclick = () => element.close();
  if (!wasOpen) {
    element.showModal();
    element.addEventListener('close', () => {
      const target = returnFocus?.isConnected ? returnFocus : document.querySelector('#workspace');
      target?.focus({ preventScroll: true });
      returnFocus = null;
    }, { once: true });
  }
  (element.querySelector('[data-autofocus]') || element.querySelector('[data-dialog-close]')).focus({ preventScroll: true });
  return element;
}

let toastTimeout;
export function toast(message) {
  const element = document.querySelector('#toast');
  element.innerHTML = `${icon('checkCircle')}<span>${html(message)}</span>`;
  element.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { element.hidden = true; }, 4000);
}

export function formError(form, message) {
  const element = form.querySelector('[data-error]');
  element.textContent = message;
  element.hidden = !message;
}

export function setSubmitBusy(form, busy, label = 'Guardando…') {
  const button = form.querySelector('[type=submit]');
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.disabled = busy;
  button.textContent = busy ? label : button.dataset.label;
  form.setAttribute('aria-busy', String(busy));
}
