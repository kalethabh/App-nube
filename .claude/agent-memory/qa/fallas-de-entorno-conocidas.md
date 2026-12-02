---
name: fallas-de-entorno-conocidas
description: Pruebas que fallan igual en main en el equipo de nube (Linux) por módulos faltantes; no culpar al cambio
metadata:
  type: project
---

En el equipo de nube (/home/claude/app-nube, Linux) estas fallas ocurren también en origin/main (comprobado 2026-12-02 con un worktree de main):
- `probar-contrato-intencion.mjs` → «La app de prueba arranca» (ERR_MODULE_NOT_FOUND).
- `probar-imagen-ads.mjs` → 154/155, «La sección 11 corre entera» (render de Remotion: falta un módulo bajo remotion/).

**Why:** faltan dependencias instaladas en este equipo, no es código.
**How to apply:** si aparecen solas, anotarlas como preexistentes; para comprobar, usar `git worktree add` de origin/main (sin stash) y enlazar node_modules. `probar-contrato-intencion` deja `temp/_probar-intencion-*` sin borrar.
- `probar-imagen-ads.mjs` imprime «no pude bajar la estructura F80…F87: fetch failed» (intenta bajar estructuras sin red); es ruido de main, no del cambio. Visto 2026-12-02.
