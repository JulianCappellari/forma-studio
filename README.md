# Forma Studio

Agenda de una peluquería y portal de reservas online sobre la misma base de datos. **Forma Studio** es una marca provisoria para el MVP.

## Arranque local

Instalá Node.js 24.13 o posterior de la serie 24. Iniciá el servidor desde esta carpeta con el siguiente comando.

```powershell
npm.cmd start
```

Entrá al [panel de gestión](http://127.0.0.1:4173/) al [portal de reservas](http://127.0.0.1:4173/reservar) o a la [página del salón](http://127.0.0.1:4173/salon). En otras plataformas el comando es `npm start`. El proyecto usa los módulos HTTP, SQLite y pruebas de Node y funciona sin paso de instalación o compilación.

El arranque predeterminado abre una demo en loopback. Los datos ficticios se inicializan una sola vez en `data/forma-demo.sqlite`. Las reservas, los cambios de catálogo y las fichas persisten al reiniciar. Para una demo limpia, elegí otro nombre de archivo con `FORMA_DB` antes de iniciar.

## Qué podés hacer

- **Agenda.** Consultá turnos en columnas por profesional o en lista cronológica. Seleccioná fechas, filtrá por profesional, agendá, reprogramá, cancelá y registrá asistencia.
- **Reservas.** Elegí profesional o indicá que no tenés preferencia, compará los servicios y seleccioná un horario. Revisá los datos antes de confirmar. El portal muestra un comprobante descargable después de guardar el turno.
- **Clientes.** Creá y editá las fichas de contacto. Consultá turnos anteriores y agendá desde la ficha. El teléfono identifica la ficha.
- **Catálogo y equipo.** Configurá precios en pesos argentinos, duraciones, días, jornada, descanso y los servicios que atiende cada persona.

## Configuración y verificación

La configuración vive en `.env`. Tomá [el ejemplo](.env.example) como referencia. Para levantar una base vacía protegida por contraseña, usá `FORMA_DEMO=0`, definí `FORMA_ADMIN_PASSWORD` y elegí un archivo SQLite separado. Empezá por Servicios y luego asigná cada servicio desde Equipo.

La primera versión está pensada para un salón, un acceso administrativo y un proceso con disco persistente. Para alojarla en Internet requiere un proxy HTTPS, fijar `FORMA_ORIGIN`, resguardar la base y resolver la operación de backups. El piloto comercial, WhatsApp, los recordatorios, las señas, la caja y las sucursales se evalúan en etapas posteriores.

Las librerías visuales ya están copiadas en `public/vendor/`. Solo para actualizarlas: `npm.cmd install` y `npm.cmd run vendor`.

```powershell
npm.cmd run check
npm.cmd test
```

La suite crea servidores de prueba en puertos loopback efímeros. Una sandbox que restrinja esas conexiones debe permitir loopback para ejecutar la parte HTTP. Los datos de prueba se crean en memoria o en un archivo temporal aislado.

[Producto y alcance](docs/PRODUCT.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Diseño](docs/DESIGN.md) · [Registro de verificación](docs/EXECUTION_EVIDENCE.json)
