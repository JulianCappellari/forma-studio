# Dirección visual

## Superficies y modo

- **Página del salón** (`/salon`): presentación con narrativa de scroll; lleva al portal.
- **Portal de reservas** (`/reservar`): experiencia premium, es la cara del salón.
- **Gestión** (`/`): producto de uso diario; claridad y densidad antes que efectos.

## Concepto

El salón se elige por quién te atiende. Los retratos son el protagonista y el color de fondo de cada retrato tiñe la reserva: oliva, malva o verde azulado. La prueba de pertinencia es que el ambiente cambia con la persona elegida, algo que no tendría sentido en otra categoría de producto.

## Sistema

- **Tipografía.** Bricolage Grotesque para titulares, horarios y cifras; Instrument Sans para texto y controles. Ambas variables, alojadas en el proyecto (licencia OFL).
- **Color.** Verde tinta `#15261f` y `#1b3529` como base, porcelana `#fdfefd`, gris salvia `#eef2ef`; tintes del portal `#dcdfc4`, `#e2ced6`, `#c6ded9`.
- **Forma.** Botones y horarios en píldora, superficies de 18 a 24 px, comprobante con muescas de ticket.
- **Composición.** Portal: muro de retratos sobre verde tinta, con «Sin preferencia» como una columna más; resumen y ticket en el color de la persona elegida; horarios por tramo y acción siguiente siempre a la vista. Gestión: indicadores en una sola franja, barra lateral verde tinta, agenda por columnas.

## Panel de gestión (FORMA-010)

Estilos propios en `public/admin.css`, sin efecto en salón ni reserva. Indicadores en una franja verde, filtro por profesional con retratos, tarjetas de equipo con recorte y nombre detrás (solo demo; fuera de ella, iniciales). Hasta 800 px: barra de secciones abajo en lugar del menú lateral, botón «+» flotante, semana a la vista, turnos en tarjetas, clientes sin tabla y ventanas desde abajo en una columna. El tope de JS y CSS propios subió de 160 a 176 KiB por esta capa.

## Movimiento

- Portal, desde la referencia en video de una barbería (se tomó la organización de pantallas, no la identidad): en celular una persona por pantalla con el nombre en vertical y botones para cambiar; pantalla de color de menos de un segundo al elegir profesional y al confirmar (reemplaza el viaje del retrato con Flip); barra con «Cambiar»; precio en el botón; comprobante como imagen PNG generada en el navegador.
- CSS para estados: presión, selección, ancho de los retratos y apertura de diálogos.
- Portal: GSAP para apertura, cambio de paso y confirmación; DrawSVG dibuja el tilde. La gestión no carga librerías de movimiento.
- Página del salón, composición: portada con el interior de fondo, el titular y los tres recortes adelante (cada uno lleva a reservar); fichas del equipo donde la persona sobresale de la tarjeta con su nombre por detrás; recorrido de cinco fotos que en pantallas anchas avanza en horizontal con el scroll; servicios filtrables (Flip), pasos que se encienden y cierre con el sillón libre.
- Página del salón: SplitText en los titulares, ScrollTrigger para la profundidad de la portada y el recorrido fijado, seguimiento del puntero en la portada (solo mouse), DrawSVG para la línea de pasos, Lenis y Embla. Las fotos del salón y los recortes aparecen solo en la demo.
- Con movimiento reducido o sin GSAP todo queda visible y sin animar.
- Sin WebGL ni 3D. El scroll narrativo queda en `/salon`; la reserva no lo usa.
- Íconos: una sola familia, Tabler (MIT).

## Recursos

Imágenes ficticias generadas con ImageGen, solo en la demo, en `public/img/`: tres recortes sin fondo (1122 × 1402) y seis fotos del salón (vereda, estaciones, sillón, lavado, color, herramientas), convertidas a WebP (0,06 a 0,16 MB cada una). `studio-team.webp` quedó sin uso en las páginas. Las fichas sin foto usan iniciales. Para operar hacen falta fotos reales y permiso de cada persona.

## Librerías descartadas

De la guía de librerías de 2026 quedaron afuera: las que exigen React o Vue (Motion for React, React Spring, R3F, shadcn/ui, Magic UI, etc.), las alternativas a algo ya elegido (Anime.js, Barba, Swup, Swiper) y las de 3D, shaders o servicios externos, que no aportan a una reserva o no pasan la CSP.

## Plan de movimiento de /salon

| Escena | Disparador | Propósito | Sin movimiento |
| --- | --- | --- | --- |
| Titular y retratos | Carga | Presentar al equipo (SplitText, recorte que sube) | Texto e imágenes fijos |
| Profundidad de la portada | Scroll y puntero | Separar personas y salón | Fija |
| Recorrido del salón | Scroll ligado, pantallas anchas | Mostrar el lugar | Fila que se desliza a mano |
| Carrusel | Botones o arrastre | Recorrer el equipo (Embla) | Salto directo, sin Lenis ni scroll animado |
| Línea de pasos | Scroll ligado | Mostrar la secuencia (DrawSVG) | Línea completa |
| Cierre | Entrar en pantalla, una vez | Invitar a reservar (SplitText) | Texto fijo |
