# Api

VERIFIED 2026-12-12 ART. [Rutas y validación](../../server/http.mjs) con JSON del mismo origen.

- GET público `/api/public/catalog` y `/api/public/availability?day=...&serviceId=...&staffId=...`. POST `/api/public/appointments` con clave de replay.
- Sesión GET `/api/auth/session`, POST login/logout bajo `/api/auth/`.
- Gestión `/api/admin/` con agenda y disponibilidad GET, turnos POST/PATCH y PATCH de estado. Clientes GET/POST/PATCH, servicios y equipo POST/PATCH. Los cambios de turno usan versión para proteger contra ediciones obsoletas.
