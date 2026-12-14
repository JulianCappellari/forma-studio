# Project Context — Forma Studio
- Memory schema: 2.0
- Updated: 2026-12-12 ART
- Last agent: Codex
- Branch/HEAD: sin repositorio Git.
- Evidence freshness: código local, diez pruebas, navegador y registros del 2026-12-12.

## Purpose and scope
Rutas: `/` gestión, `/reservar` portal, `/salon` presentación.
App para operar la agenda de una peluquería y tomar reservas públicas. Primera versión de una sede, en español de Argentina y horario de Buenos Aires. Marca provisional. Ver [producto](../docs/PRODUCT.md).
## Current implementation status
See [PROJECT_STATE.md](PROJECT_STATE.md).
## Confirmed stack, versions, commands
Node.js 24.21.0 probado, SQLite 3.53.4, HTTP y módulos ES nativos. GSAP 3.15.1, Lenis, Embla, íconos Tabler y fuentes Fontsource como devDependencies copiadas a public/vendor (`npm.cmd run vendor`). Arranque `npm.cmd start`, sintaxis y peso `npm.cmd run check`, pruebas `npm.cmd test` con permiso de loopback. Ver [README](../README.md).
## Architecture and navigation
See [architecture/SYSTEM.md](architecture/SYSTEM.md).
## Critical security and business invariants
See [business/RULES.md](business/RULES.md) and [business/PERMISSIONS.md](business/PERMISSIONS.md).
## Active work
See [ACTIVE_TASK.md](ACTIVE_TASK.md). Las mejoras propuestas para el salón y la reserva están en la [guía de implementación para Claude Code](../docs/PLAN_IMPLEMENTACION_CLAUDE.md).
## Recent tasks and next actions
See [history/TASK_LOG.md](history/TASK_LOG.md), [handoffs/LATEST_HANDOFF.md](handoffs/LATEST_HANDOFF.md).
## Unknowns, risks and freshness
Demo local con datos ficticios; modo operativo separado, sin despliegue público comprobado. WhatsApp diferido por decisión del usuario. Pendientes de piloto: excepciones de jornada, cuentas individuales, políticas de retención/restauración, cobros y recordatorios según prioridad real.
