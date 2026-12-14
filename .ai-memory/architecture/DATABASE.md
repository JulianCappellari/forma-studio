# Database

VERIFIED 2026-12-12 ART. [schema.sql](../../server/schema.sql) define servicios, profesionales, habilitaciones, clientes, turnos, sesiones y modalidad de base. Turnos usan índices por día/profesional y cliente; los triggers protegen altas y movimientos superpuestos. Escrituras con BEGIN IMMEDIATE; FK activas y WAL. El entorno prueba reabrir archivo y preservar reservas. Backups de operación pendientes.
