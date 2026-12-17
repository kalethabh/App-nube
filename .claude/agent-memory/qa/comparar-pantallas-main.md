---
name: comparar-pantallas-main
description: Cómo comparar pantallas de una rama con origin/main y qué caminos de conexión de IA probar (puerto ocupado, sin código)
metadata:
  type: feedback
---
Para decir «en la Mac todo sigue igual», comparar textos también DESPUÉS de tocar «Iniciar sesión» y con los errores del falso (FALSO_CODEX_LOGIN=puerto y sin-codigo), no solo en reposo.
**Why:** en T56 (2026-12-16) las pantallas en reposo eran idénticas, y solo con el puerto ocupado se vio que se perdía el aviso de `porPuerto`.
**How to apply:** dos copias con `git archive` en el scratchpad y node_modules enlazados. Antes de abrir la app, borrar de las copias los `temp/*/app/en-la-nube.json` y `temp/.respaldos-verificados.json`: apuntan al Drive real y leer esos videos congela el servidor. Cerrar la bienvenida con «Ahora no». Ver [[reference_playwright_modales]].
