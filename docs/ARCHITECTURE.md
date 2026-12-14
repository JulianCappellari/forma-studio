# Arquitectura

## Decisión inicial

Módulos ES, HTML y CSS nativos, HTTP de Node 24 y `node:sqlite`. La carpeta estaba vacía, el registro npm no era accesible y SQLite se verificó en el runtime local. La alternativa React/Vite y Fastify aportaría APIs de componentes y esquemas para un equipo o producto más grande. PostgreSQL gestionado es candidato para varias instancias y backups operativos. La primera versión usa un único proceso y un archivo local, con costo de servicios externos cero para desarrollo.

## Fronteras

- `public/` contiene el panel, el portal y primitivas compartidas. Obtiene datos por API HTTP del mismo origen.
- `server/http.mjs` sirve archivos públicos, separa endpoints administrativos y públicos, aplica sesión, validación de origen y límites de entrada.
- `server/store.mjs` aplica reglas de agenda y persiste transacciones. `server/schema.sql` establece referencias, checks de estado y bloqueo de solapamientos para el mismo profesional.
- Día civil en `America/Argentina/Buenos_Aires` y minutos desde medianoche. Ventanas semiabiertas `[inicio, fin)`. Dinero entero en pesos para el catálogo inicial. El turno guarda nombre de servicio, duración y precio históricos.

## Librerías del portal

`gsap` 3.15.1 (con ScrollTrigger, SplitText, Flip y DrawSVG), `lenis` 1.3.30, `embla-carousel` 8.6.0, `@tabler/icons` 3.58.0 y las tipografías de Fontsource son dependencias de desarrollo con versión fija. `npm.cmd run vendor` copia a `public/vendor/` lo que sirve la app (de Tabler, solo los íconos usados), así que arrancar no requiere instalar nada. GSAP usa su licencia estándar sin cargo; Lenis, Embla y Tabler, MIT; las fuentes, OFL. `npm.cmd run check` limita el peso de librerías por página.

## Pruebas objetivo

Validar contrato HTTP, estados persistidos, repetición de una reserva, rollback ante solapamiento y proyección pública sin datos de terceros. Verificar navegación de agenda, modales, flujo público, móvil y peso de assets servidos.
