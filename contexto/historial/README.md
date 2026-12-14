# Historial del contexto

Aquí va el detalle con fechas de cada sección: qué se hizo, con qué PR, cómo se probó y sus límites. Las fichas `contexto/<seccion>.md` solo guardan el estado actual.

- `historial/<seccion>/hasta-2026-12-14.md`: el archivo completo de la sección tal como estaba el 2026-12-14, antes de pasar a fichas de estado.
- `historial/<seccion>/AAAA-MM.md`: desde ahí, un archivo por mes al que solo se le agregan entradas.

Estos archivos no se leen enteros: se buscan con Grep (por número de PR, nombre de archivo o fecha) cuando hace falta el detalle. `diseno` y `oficina` todavía son bitácora (`copy` ya cabe en 10 KB) en `contexto/` porque tenían ramas abiertas el 2026-12-14; se convierten cuando esas ramas se cierren.
