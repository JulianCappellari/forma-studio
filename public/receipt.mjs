// Comprobante como imagen (PNG), dibujado en el navegador: ningún dato sale del equipo.
import { timeLabel } from './calendar.mjs';

const tones = { olive: ['#4a4b31', '/img/sofia.webp'], mauve: ['#55404a', '/img/valentina.webp'], teal: ['#2c4a44', '/img/mateo.webp'] };

function loadImage(src) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// Achica la tipografía hasta que el texto entre en el ancho disponible.
function fit(context, text, x, y, width, size, weight, family) {
  do context.font = `${weight} ${size}px ${family}`;
  while (context.measureText(text).width > width && (size -= 2) > 20);
  context.fillText(text, x, y);
}

export async function receiptImage({ staffName, serviceName, dateLabel, start, priceLabel, reference, tone }) {
  const style = getComputedStyle(document.documentElement);
  const display = style.getPropertyValue('--display') || 'sans-serif';
  const body = style.getPropertyValue('--body') || 'sans-serif';
  await document.fonts.ready;
  const [color, source] = tones[tone] ?? ['#1b3529', ''];
  const photo = source ? await loadImage(source) : null;

  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: 1080, height: 1500 });
  const context = canvas.getContext('2d');
  context.fillStyle = color;
  context.fillRect(0, 0, 1080, 1500);
  if (photo) {
    // Nombre gigante detrás y la persona por delante.
    context.fillStyle = '#ffffff2b';
    context.textAlign = 'center';
    fit(context, staffName.split(' ')[0], 540, 300, 1000, 330, 800, display);
    context.textAlign = 'left';
    context.drawImage(photo, 160, 90, 760, 950);
    const fade = context.createLinearGradient(0, 660, 0, 880);
    fade.addColorStop(0, `${color}00`);
    fade.addColorStop(1, color);
    context.fillStyle = fade;
    context.fillRect(0, 660, 1080, 222);
    context.fillStyle = color;
    context.fillRect(0, 880, 1080, 620);
  }
  const top = photo ? 870 : 420;
  context.fillStyle = '#fff';
  context.textBaseline = 'alphabetic';
  fit(context, staffName, 72, top, 936, 76, 650, display);
  fit(context, `${timeLabel(start)} hs`, 66, top + 200, 940, 200, 700, display);
  fit(context, dateLabel, 72, top + 290, 936, 52, 600, body);
  fit(context, `${serviceName} · ${priceLabel}`, 72, top + 362, 936, 40, 500, body);
  context.fillStyle = '#ffffff55';
  context.fillRect(72, 1360, 936, 2);
  context.fillStyle = '#fff';
  fit(context, 'Forma Studio', 72, 1432, 500, 44, 650, display);
  context.textAlign = 'right';
  fit(context, `Referencia ${reference.slice(0, 8).toUpperCase()}`, 1008, 1432, 420, 34, 500, body);
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('sin imagen'))), 'image/png'));
}

// Argentina no usa horario de verano: Buenos Aires es siempre UTC-3.
export function calendarFile({ day, start, end, serviceName, staffName, reference }) {
  const [year, month, date] = day.split('-').map(Number);
  const stamp = value => value.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const at = minute => stamp(new Date(Date.UTC(year, month - 1, date, 0, minute + 180)));
  const text = value => value.replace(/[\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  return new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forma Studio//Turnos//ES', 'BEGIN:VEVENT',
    `UID:${reference}@forma-studio`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${at(start)}`, `DTEND:${at(end)}`,
    'SUMMARY:Turno en Forma Studio', `DESCRIPTION:${text(`${serviceName} con ${staffName}`)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')],
  { type: 'text/calendar;charset=utf-8' });
}
