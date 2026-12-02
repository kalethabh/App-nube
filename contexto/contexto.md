# Contexto · Registro de AG-contexto

Dueño: `contexto`. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus límites, PR, pendientes reales y siguiente paso.

---

## E1 · Contexto dividido por secciones (2026-12-01)

Rama `ag/contexto/dividir-contexto`, apilada sobre el PR #269 (equipo de agentes): conviene fusionar primero el #269.

- `CONTEXTO-PROYECTO.md` (2126 líneas, 390 KB) se repartió en `contexto/` por bloques de título: un archivo por cada agente de sección, más `general.md` para lo que vale para todas las secciones. Las tres líneas larguísimas de «Estado para retomar» (79, 13 y 92 KB, versiones 2026-11-17q a 2026-11-30b) se cortaron en cada «Antes: `versión`» en 137 trozos, y cada trozo quedó en su sección.
- Comprobado con un script (`python3`): 2123 líneas enteras más 3 cortadas = 2126. Las líneas enteras aparecen igual y las mismas veces, y los trozos, unidos en orden, dan exactas las 3 líneas originales. No se perdió ni se cambió nada; solo se agregaron cabeceras.
- `contexto/indice.md` reescrito (70 líneas, sin marcadores [FALTA]). Ninguna entrada tenía más de un mes, así que `contexto/historial/` solo tiene un README.
- `CONTEXTO-PROYECTO.md` sigue completo, con una nota arriba: está congelado y ya no se escribe ahí.
- `AGENTS.md` y la regla 7 de `CLAUDE.md` ahora dicen «registra el cambio en `contexto/<seccion>.md`». También cambió la primera línea de `CLAUDE.md`, que mandaba leer `CONTEXTO-PROYECTO.md`. La ficha de `contexto` quedó al día.
- Límites: solo se cambiaron archivos de texto; no hay código, así que no se construyó la app. Revisó `qa`.
- Pendiente de otro agente (AG-plataforma), antes de fusionar o junto con este PR: `app/herramientas/paquete-compartir.mjs` y `instalar/.github/workflows/publicar-solo.yml` excluyen `CONTEXTO-PROYECTO.md` del paquete público, pero no la carpeta `contexto/`.
- Pendiente menor: las fichas de `imagenes` y `plataforma`, y `contexto/chats-ag.md`, todavía dicen «busca con Grep en `CONTEXTO-PROYECTO.md`». Funciona, pero ya no hace falta.
