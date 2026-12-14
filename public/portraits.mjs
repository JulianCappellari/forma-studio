import { avatar, html, icon } from './ui.mjs';

// Retratos ficticios de la demo: cada uno da su color al ambiente.
export const demoPortraits = new Map([['sofia', 'olive'], ['valentina', 'mauve'], ['mateo', 'teal']]);

// Recorte sin fondo de cada persona de la demo.
export const demoCutouts = new Map([['sofia', '/img/sofia.webp'], ['valentina', '/img/valentina.webp'], ['mateo', '/img/mateo.webp']]);

// El panel de gestión activa las fotos solo en la demo.
export const photos = { on: false };
export const faceTone = id => (photos.on && demoPortraits.get(id)) || '';

export function staffFace(id, name, tone, size = '') {
  const palette = faceTone(id);
  return palette ? `<span class="avatar face portrait-${palette} ${size}" aria-hidden="true"></span>` : avatar(name, tone, size);
}

export function portrait(member, demo, className = '') {
  if (!member) return `<span class="portrait-placeholder ${className}" data-flip-id="portrait" aria-hidden="true">${icon('people', 24)}</span>`;
  const palette = demo ? demoPortraits.get(member.id) : undefined;
  return palette
    ? `<span class="studio-portrait portrait-${palette} ${className}" data-flip-id="portrait" aria-hidden="true"></span>`
    : `<span class="portrait-placeholder ${className}" data-flip-id="portrait" aria-hidden="true">${avatar(member.name, html(member.tone), 'avatar-lg')}</span>`;
}
