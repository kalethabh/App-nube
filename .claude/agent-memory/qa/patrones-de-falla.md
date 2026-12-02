---
name: patrones-de-falla
description: Fallas que se repiten al revisar tareas de IA de la app (salida.json viejo, lote sin validar) y fallas previas conocidas de unidad-falso
metadata:
  type: project
---

- Funciones que lanzan una tarea de IA y luego leen `<carpeta>/salida.json`: comprobar que BORRAN el salida.json anterior antes de lanzar. Si no, una IA que falla o no escribe devuelve el resultado viejo como ok (visto en lib/copy/escribirCopy, E9, 2026-12-02). Se prueba con `lanzar: async()=>({ok:false})` en el mismo lote.
- Validación de `lote`/slug con `/^[\w.-]+$/` deja pasar `..`; lo estándar es `segmentoValido` de lib/archivos.js.
- `app/herramientas/codex/unidad-falso.mjs`: «cada tarea-*.md tiene su entrada» ya fallaba antes (tareas de investigación sin entrada) y ~10 más fallan por el entorno; no culpar al cambio. Cada tarea-*.md nueva se suma a esa lista.

**Why:** evitar culpar cambios por fallas previas y no pasar por alto resultados viejos silenciosos.
**How to apply:** en toda revisión de una tarea nueva de Claude/Codex.
