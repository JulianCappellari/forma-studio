import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

for (const directory of ['public', 'server', 'test', 'scripts']) {
  for (const name of readdirSync(directory).filter(name => name.endsWith('.mjs'))) {
    execFileSync(process.execPath, ['--check', join(directory, name)], { stdio: 'inherit' });
  }
}
const served = readdirSync('public').filter(name => /\.(css|mjs)$/.test(name));
const assets = served.map(name => readFileSync(join('public', name)));
const raw = assets.reduce((sum, asset) => sum + asset.length, 0);
const gzip = assets.reduce((sum, asset) => sum + gzipSync(asset).length, 0);
console.log(`Sintaxis correcta. JS y CSS: ${raw.toLocaleString('es-AR')} bytes (${gzip.toLocaleString('es-AR')} bytes con compresión gzip estimada).`);
if (raw > 176 * 1024) throw new Error('Se excedió el presupuesto de JS y CSS.');
// Presupuesto de librerías por página: lo que cada una descarga además de su propio código.
const pages = { 'index.html': 0, 'booking.html': 115, 'salon.html': 200 };
for (const [page, limit] of Object.entries(pages)) {
  const scripts = [...readFileSync(join('public', page), 'utf8').matchAll(/<script src="\/(vendor\/[^"]+)"/g)].map(match => readFileSync(join('public', match[1])));
  const total = scripts.reduce((sum, script) => sum + script.length, 0);
  const packed = scripts.reduce((sum, script) => sum + gzipSync(script).length, 0);
  console.log(`Librerías en ${page}: ${total.toLocaleString('es-AR')} bytes (${packed.toLocaleString('es-AR')} con gzip).`);
  if (total > limit * 1024) throw new Error(`Se excedió el presupuesto de librerías en ${page}.`);
}
