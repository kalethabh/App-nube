---
name: fallas-cambios-md
description: CAMBIOS.md no se lee solo por versión exacta; resumirCambios cae a la primera sección «## » y el paquete autopublicado lleva una VERSION que no está en CAMBIOS.md
metadata:
  type: feedback
---

Al revisar un cambio de CAMBIOS.md, no aceptes la premisa «todos buscan la sección por versión exacta». `resumirCambios` (app/server/lib/resumen-actualizacion.js) cae a `secciones[0]` si no encuentra la versión, y le quita la primera palabra a la cabecera como si fuera la versión. El flujo publicar-solo.yml (repo público) reescribe VERSION con la fecha del día sin agregar sección en CAMBIOS.md, así que en las copias instaladas el fallback SÍ se usa: lo que vaya primero con «## » sale en el modal «Tu versión de Kads Studio».

**Why:** 2026-12-02, AG-contexto agregó «## Sin publicar todavía…» arriba y el modal habría mostrado el título «publicar todavía · en `main` después de 2026-12-01h».

**How to apply:** probar con node `resumirCambios(texto, '<versión que no existe>')` antes y después del cambio, además de la versión de VERSION. Una sección que no es versión, si va arriba, debe ser «### » (queda en el preámbulo y ningún lector la toma) o el código debe saltarla.
