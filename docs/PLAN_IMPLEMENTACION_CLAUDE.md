# Forma Studio · Guía de implementación para Claude Code

## Encargo

Mejorar la página del salón y el portal de turnos de Forma Studio con las referencias de abajo. Usá el proyecto existente y completá las etapas en orden. Antes de cada etapa, recorré la experiencia que ya existe y conservá los componentes que cumplen sus criterios. La página del salón tiene que ayudar a elegir un servicio o un profesional. El portal tiene que permitir reservar y salir con la hora, el precio y el comprobante claros.

La experiencia es para una peluquería de una sola sede, en español de Argentina, con precios en ARS y horario `America/Argentina/Buenos_Aires`. WhatsApp queda para una etapa posterior. Las señas, los pagos online y los recordatorios quedan fuera de este trabajo.

## Punto de partida verificado

| Superficie | Qué existe | Dónde empezar |
| --- | --- | --- |
| `/salon` | Portada con foto del interior y recortes del equipo, fichas, recorrido por el salón y catálogo filtrable. Los enlaces `/reservar?con=<id>` preseleccionan a un profesional habilitado. | [HTML](../public/salon.html) · [Estilos](../public/salon.css) · [Lógica](../public/salon.mjs) |
| `/reservar` | Cuatro pasos: profesional o «Sin preferencia», servicio, horario y revisión. Tiene precios, duración, horarios por franja, navegación entre pasos y comprobante visual con descarga PNG. | [HTML](../public/booking.html) · [Estilos](../public/booking.css) · [Estado y flujo](../public/booking.mjs) · [Comprobante](../public/receipt.mjs) |
| `/` | Panel de gestión con agenda compartida, catálogo, equipo, clientes, cambios de horario y cancelación administrativa. | [Panel](../public/admin.mjs) · [Gestión](../public/manage.mjs) · [Rutas HTTP](../server/http.mjs) · [Persistencia](../server/store.mjs) |

La selección desde una ficha de servicio, los accesos directos para editar horario o servicio desde el resumen, la descarga de calendario y la gestión pública del turno son mejoras propuestas. El precio actual del catálogo es fijo. Las variantes «desde» y «A consultar» de las referencias requieren una política comercial y un modelo propio si se quieren ofrecer.

El stack es Node 24, SQLite y módulos ES sin compilación. Usá las fuentes, los íconos Tabler y las librerías visuales que ya están en `public/vendor/`. El [sistema visual](DESIGN.md) define la paleta, la tipografía y el comportamiento de las animaciones. El [README](../README.md) explica el arranque y la configuración de una demo aislada.

## Referencias y patrones a adaptar

| Referencia | Patrón para Forma |
| --- | --- |
| Barber Mafia, video compartido | Retrato protagonista con nombre y especialidad. En móvil se recorre el equipo de a una persona. Reutilizá los recortes de Forma y sus propios colores. |
| YM Blends | Foto del espacio en la portada, titular grande y acceso a reservar desde cada servicio. [Página del salón](https://ymblends.pages.dev/) |
| Bastardos | Selección de profesional con retrato, servicios habilitados y resumen que acompaña la elección. [Portal de turnos](https://bastardos.com.ar/turnos/) |
| Studio 58 | Combina interior y primeros planos para mostrar qué ofrece el salón. Ayuda a darle presencia a corte, color y tratamientos. [Página del salón](https://www.studio58london.com/) |
| Sébastien | Explica qué incluye cada servicio y ofrece una consulta para casos que necesitan evaluación. [Catálogo](https://sebastienhair.co.uk/services) |
| The Bulldog | Hace visible «Mi turno» y explica cuándo permite cambiarlo o cancelarlo. Usá un enlace privado por reserva para Forma. [Página y preguntas frecuentes](https://thebulldogbarbershop.com/) |

Tomá la composición, el orden de la información y los patrones de interacción. Conservá la identidad propia de Forma Studio en el diseño, los textos y las fotografías.

## Etapa 1 · Afinar la portada y el selector de profesionales

1. Revisá `/salon` a 320, 390, 768 y 1440 px. En el primer pantallazo tienen que entenderse el tipo de salón y la acción **Reservar turno**. Usá [el interior](../public/img/salon.webp) como imagen principal y los recortes del equipo para mostrar quién atiende.
2. Usá las fotos de [lavado](../public/img/lavado.webp), [color en proceso](../public/img/color.webp), [sillón](../public/img/sillon.webp), [herramientas](../public/img/herramientas.webp) y [fachada](../public/img/vereda.webp) junto a contenido relacionado. La imagen de color muestra el proceso. Para una galería de resultados, usá fotos aprobadas de trabajos representativos.
3. En `/reservar`, mantené el retrato grande, el nombre y la especialidad. En móvil, hacé que **Sin preferencia** se pueda encontrar y elegir sin recorrer todo el carrusel. Usá el mismo texto en controles y resumen. El nombre vertical puede ser decorativo si el nombre accesible y el texto visible siguen presentes.
4. Ajustá el movimiento existente en `salon.mjs` y [motion.mjs](../public/motion.mjs) donde ayude a entender el cambio de persona o de paso. Probá `prefers-reduced-motion` y carga sin las librerías de animación. En ambos casos los retratos, los controles y el flujo deben funcionar. Conservá los recortes y fotos ficticios solo en demo. En modo operativo, usá los fallbacks existentes hasta contar con fotos aprobadas.

**Aceptación.** Desde móvil se puede abrir el portal, elegir a una persona o «Sin preferencia» y seguir con una mano. Con teclado hay foco visible, orden lógico y nombre único para cada control. Los estados de selección se distinguen sin depender del color. La barra de acciones respeta el área segura del dispositivo y deja ver el control que tiene foco.

## Etapa 2 · Unir catálogo, horarios y confirmación

### Entrada desde el catálogo

- Agregá **Reservar** por servicio en `/salon`, con nombre, duración y precio provenientes de `/api/public/catalog`. Conservá `?con=<id>` para enlaces existentes y usá `?servicio=<id>` para preseleccionar un servicio. Armá los enlaces con `URLSearchParams`. Si los dos parámetros son válidos pero incompatibles, conservá el servicio y pedí seleccionar a una persona habilitada.
- Con servicio válido y sin profesional, aplicá el filtro al equipo habilitado para ese servicio e incluí «Sin preferencia». La persona debe poder confirmar o cambiar su selección antes de avanzar. Ante un ID inválido, inactivo o incompatible, abrí un estado válido, con un aviso si hay que volver a elegir. Un enlace nunca selecciona un turno ni envía una reserva.
- Si el catálogo del salón contempla una consulta inicial de color, ofrecela como servicio real del catálogo, con duración, precio vigente y profesional asignado. Usá «desde» o «A consultar» únicamente cuando exista un flujo que explique y valide ese precio antes de confirmar.

### Horarios y revisión

- Mantené los horarios disponibles agrupados por franja. Distinguilos de los días sin cupos, la carga y el error de red. Si sumás **Próximo turno disponible**, calculalo con la disponibilidad vigente y dentro del horizonte del servidor. Si falla la consulta, permití reintentar o elegir otro día. Con «Sin preferencia», en la revisión debe quedar claro quién atenderá el horario elegido.
- En el resumen agregá acciones directas **Cambiar servicio** y **Cambiar horario** junto a la opción de cambiar profesional que ya existe. Conservá los datos de contacto al volver. Invalidá el horario cuando cambie la fecha, el servicio o el profesional, y conservá las selecciones que sigan siendo válidas. Al volver a revisión, mostrá precio, fecha, hora, duración y profesional vigentes.
- Conservá la API actual de catálogo, disponibilidad y alta. La API resuelve disponibilidad y conflictos de agenda. El envío conserva `requestKey`, precio y duración esperados. Si otro cliente toma el horario, volvé al paso de horarios con un aviso, actualizá los cupos y mantené los datos del formulario. Si el servicio cambió, mostrá el catálogo actualizado y pedí revisar las nuevas condiciones.

### Comprobante y calendario

- Mostrá el comprobante únicamente tras una respuesta exitosa de la API. Conservá la descarga PNG y agregá **Agregar al calendario** mediante un `.ics` construido desde el turno confirmado. Usá hora de Buenos Aires convertida a UTC o declarada con su zona, inicio y fin correctos y un `UID` estable. El nombre del evento puede ser «Turno en Forma Studio». Excluí datos de contacto y credenciales de gestión del archivo.

**Aceptación.** Un enlace de servicio válido conserva el servicio, limita el equipo a las personas habilitadas y conduce a un turno real. Un enlace viejo ofrece un camino para volver a elegir. Dos intentos con el mismo horario conservan la garantía de agenda, incluso con reintentos. Un turno confirmado se ve en `/` a la misma hora que en revisión, PNG y calendario.

## Etapa 3 · Gestionar el turno desde el comprobante

Diseñá **Gestionar mi turno** para ver, reprogramar o cancelar una sola reserva. Antes de habilitar cambios para clientes, definí con el responsable del salón el plazo, los estados elegibles y si se puede cambiar de profesional al reprogramar. Si esas reglas siguen pendientes, dejá la función de modificación sin habilitar e informá la decisión que falta. El plazo de una referencia corresponde a ese negocio.

- Creá un acceso privado, opaco, aleatorio y con alcance sobre una reserva. Conservá un verificador protegido en el servidor y definí expiración, revocación y recuperación. La referencia visible del comprobante y el teléfono cumplen funciones distintas del acceso. Un turno anterior a esta función sigue siendo administrable en el panel.
- Mantené separado el acceso público de la sesión administrativa. La vista pública expone solo los datos necesarios del turno y el enlace privado queda fuera del PNG, del `.ics`, de analítica, registros y encabezados de referencia. El cliente puede guardar el acceso desde la pantalla de confirmación. Definí cómo recuperar el enlace antes de depender de él como única vía de gestión.
- Un `GET` permite consultar. La mutación requiere una acción explícita y revalida en el servidor el acceso, estado, plazo y disponibilidad. Reutilizá la lógica transaccional de agenda y conservá el turno original si falla la reprogramación. Si hay un cambio de esquema, aplicalo sobre datos existentes y probá la apertura de una base anterior.
- Mostrá estado anterior y nuevo al reprogramar. Pedí confirmación antes de cancelar y devolvé un estado claro si el turno ya se canceló o el acceso venció. Mantené sincronizado el resultado con `/`.

**Aceptación.** Un enlace válido permite actuar solo sobre su turno y dentro de la política configurada. Un acceso inválido, vencido o revocado devuelve una respuesta genérica y no revela datos privados. Si otro turno ocupa el destino mientras se reprograma, el anterior sigue en agenda. Una cancelación confirmada libera el horario según las reglas de disponibilidad.

## Verificación y entrega

1. Leé `AGENTS.md` o `CLAUDE.md` si existen, los tres archivos iniciales de `.ai-memory/` y [las reglas de negocio](../.ai-memory/business/RULES.md). Corré `git status --short` donde exista Git. Al preparar esta guía se verificó que esta carpeta carece de repositorio Git.
2. Corré `npm.cmd run check` y `npm.cmd test` al comenzar y después de cada etapa. Ambos pasaron al preparar esta guía, con 10 pruebas cuando se permitió loopback. Las pruebas HTTP necesitan acceder a puertos locales efímeros. Usá [las pruebas HTTP](../test/http.test.mjs) y [de persistencia](../test/store.test.mjs) para cubrir regresiones y agregá casos dirigidos a la funcionalidad nueva.
3. Abrí la app local en una base demo separada mediante `FORMA_DB`. En navegador, probá portada → profesional, catálogo → servicio, «Sin preferencia», día sin cupos, error con reintento, cambios desde revisión, confirmación, descarga y verificación en el panel. Para gestión pública, probá enlaces válidos e inválidos, política, concurrencia y compatibilidad con bases anteriores.
4. Revisá retratos, textos, contraste AA, foco visible, lectura por teclado, zoom, navegación móvil y movimiento reducido. Verificá al menos un ciclo real sin animación. Compará el peso reportado por `npm.cmd run check` y revisá que la imagen principal cargue con prioridad y que las fotos fuera del primer pantallazo usen carga diferida cuando corresponda.
5. Cerrá con las etapas completadas, archivos modificados, pruebas por comando, recorridos de navegador y decisiones pendientes. Actualizá el checkpoint y el handoff en `.ai-memory/`. Dejá asentado qué quedó verificado y qué depende de política o de pruebas en un teléfono real.
