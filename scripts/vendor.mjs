// Copia a public/vendor los archivos de librerías que sirve la app. Arrancar no requiere npm install.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const target = 'public/vendor';
mkdirSync(target, { recursive: true });
const modules = 'node_modules';
const fonts = `${modules}/@fontsource-variable`;
const files = [
  ...['gsap', 'ScrollTrigger', 'SplitText', 'Flip', 'DrawSVGPlugin'].map(name => [`${modules}/gsap/dist/${name}.min.js`, `${name}.min.js`]),
  [`${modules}/lenis/dist/lenis.min.js`, 'lenis.min.js'],
  [`${modules}/embla-carousel/embla-carousel.umd.js`, 'embla.min.js'],
  [`${modules}/lenis/LICENSE`, 'lenis.LICENSE.txt'],
  [`${modules}/@tabler/icons/LICENSE`, 'tabler.LICENSE.txt'],
  [`${fonts}/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2`, 'bricolage.woff2'],
  [`${fonts}/instrument-sans/files/instrument-sans-latin-wght-normal.woff2`, 'instrument.woff2'],
  [`${fonts}/bricolage-grotesque/LICENSE`, 'bricolage.LICENSE.txt'],
  [`${fonts}/instrument-sans/LICENSE`, 'instrument.LICENSE.txt'],
];
for (const [source, name] of files) copyFileSync(source, `${target}/${name}`);

const version = name => JSON.parse(readFileSync(`${modules}/${name}/package.json`, 'utf8')).version;
writeFileSync(`${target}/gsap.LICENSE.txt`, `GSAP ${version('gsap')}. Licencia estándar sin cargo: https://gsap.com/standard-license\n`);
writeFileSync(`${target}/embla.LICENSE.txt`, `Embla Carousel ${version('embla-carousel')}. Licencia MIT: https://github.com/davidjerleke/embla-carousel\n`);

// Solo los íconos de Tabler que la app usa, con el nombre que usa la app.
const icons = {
  calendar: 'calendar', people: 'users', scissors: 'scissors', team: 'id-badge-2', globe: 'world', external: 'external-link',
  plus: 'plus', left: 'chevron-left', right: 'chevron-right', down: 'chevron-down', check: 'check', checkCircle: 'circle-check',
  pulse: 'activity', wallet: 'wallet', grid: 'layout-columns', list: 'list', clock: 'clock', close: 'x', menu: 'menu-2',
  edit: 'pencil', search: 'search', door: 'logout', spark: 'sparkles', droplet: 'droplet', palette: 'palette',
  arrow: 'arrow-right', alert: 'alert-circle',
};
const shapes = Object.entries(icons).map(([name, file]) => {
  const svg = readFileSync(`${modules}/@tabler/icons/icons/outline/${file}.svg`, 'utf8');
  return `  ${name}: '${svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].replace(/<path stroke="none"[^>]*\/>/, '').replace(/\s*\n\s*/g, '')}',`;
});
writeFileSync(`${target}/icons.mjs`, `// Tabler Icons ${version('@tabler/icons')} (MIT). Generado por scripts/vendor.mjs.\nexport const paths = {\n${shapes.join('\n')}\n};\n`);
console.log(`Vendor actualizado en ${target}.`);
