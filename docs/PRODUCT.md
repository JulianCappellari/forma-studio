# Forma Studio

Forma Studio organiza la agenda de una peluquería y permite reservar sin intercambio de mensajes. La marca es provisoria. El primer corte supone una sede en Argentina, pesos argentinos y horario de Buenos Aires.

## Usuarios y flujos

- **Administración y recepción** consultan quién atiende, encuentran huecos, registran turnos presenciales, reprograman y cierran visitas.
- **Clientela** abre la página pública, elige profesional o indica que no tiene preferencia, compara servicios disponibles y selecciona fecha y horario. Revisa el turno y completa sus datos antes de confirmar. El comprobante aparece después de guardar el turno.

| ID | Requisito | Aceptación |
| --- | --- | --- |
| RF-01 | Agenda diaria por profesional y lista cronológica | Navegar fechas, filtrar profesionales y abrir el detalle de cada turno. Los indicadores reflejan la fecha elegida. |
| RF-02 | Gestionar turnos | Crear, reprogramar, cancelar y registrar asistencia. Un conflicto o una transición inválida informa el motivo y preserva el turno existente. |
| RF-03 | Reserva online | Elegir entre horarios reales según el servicio y profesional, revisar precio y duración, enviar datos mínimos y guardar un turno confirmado. Un reintento idéntico devuelve la misma reserva. Si cambian precio o duración durante la reserva, se pide revisar el catálogo actualizado. |
| RF-04 | Directorio de clientes | Buscar fichas, registrar o actualizar datos mínimos y consultar historial. El teléfono normalizado identifica al cliente. |
| RF-05 | Servicios y equipo | Gestionar duración, precio, profesionales habilitados y disponibilidad semanal. Los cambios de catálogo preservan los importes y la duración ya reservados. |
| RF-06 | Acceso operativo | La API administrativa exige una sesión. El portal público solo devuelve catálogo, disponibilidad y el comprobante asociado a su propia solicitud. |

## Reglas y límites

- La jornada y el descanso semanal de cada profesional definen intervalos asignables. El horario se muestra en la zona del salón.
- Los turnos se alinean a incrementos de 15 minutos. Dos turnos activos del mismo profesional pueden tocarse en el límite. Cancelar libera el intervalo.
- Reserva pública hasta 60 días y con 30 minutos de anticipación. La recepción puede agendar desde el próximo intervalo disponible y registrar asistencia a partir de la hora de inicio.
- Los indicadores muestran reservas y valor agendado. Los clientes ficticios de la demo se identifican como tales.
- RNF. Formularios con etiquetas y validación de servidor, teclado y layouts desde 390 px. La agenda de varios profesionales puede tener desplazamiento interno. Presupuesto inicial de JS y CSS combinado de 160 KiB sin comprimir, sin recursos remotos necesarios.

## Inspiración y evolución

Fresha aporta dos referencias funcionales, disponibilidad asociada al profesional y calendario como superficie operativa. Square Appointments conecta el enlace público con la misma agenda. Forma usa identidad y composición propias. [Calendario de Fresha](https://www.fresha.com/help-center/knowledge-base/calendar) · [Square Appointments](https://squareup.com/us/en/appointments)

Un piloto con un salón real puede validar tasa de reserva finalizada, tiempo para agendar en recepción y motivos de cancelación. Sobre esa evidencia se priorizarán excepciones por feriados y vacaciones, recordatorios, señas y lista de espera. WhatsApp, múltiples sedes, caja e inventario quedan para una etapa posterior.
