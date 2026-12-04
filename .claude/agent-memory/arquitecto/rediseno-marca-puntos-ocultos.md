---
name: rediseno-marca-puntos-ocultos
description: Dónde vive la marca fuera de app/src/estilos (lugares que un cambio de marca olvida) y el pedido de rediseño premium del 2026-12-04
metadata:
  type: project
---

El 2026-12-04 el usuario pidió rediseñar otra vez toda la identidad («que se sienta premium»), dos días después de cerrar la marca A · Corte (fases 1-4, PRs #271-#304). Plan de 6 fases: base → menú e Inicio → Crear → Tu contenido → Resultados → Oficina y Ajustes; la Oficina siempre con visto bueno aparte.

**Why:** la infraestructura de Corte (tokens con nombres semánticos, componentes, capturas, probar-diseno) abarata el cambio, pero Corte dejó cosas «horneadas» que un cambio de marca rompe.

**How to apply:** al planear cualquier cambio de marca, revisa además de tokens.css:
- `app/server/lib/acceso.js` `pagina()` (página de entrar con colores propios) y `lib/fuentes-entrar.js` (sirve las fuentes) — plataforma.
- `app/server/lib/portadas-estilos.js`: los prompts de portadas de estilos piden acentos lima #9df626 (regenerar cobra).
- `app/server/lib/oficina.js` tabla `APAGADO` y `oficina/paleta3d.js` + `oficina/torre3d/*.js` (~590 colores de la escena 3D).
- `app/herramientas/probar-diseno.cjs` afirma Geist/Bricolage, esquinas ≤ 4 px y el «barrido lima»: hay que adaptarlo.
- `aplanar-radios.py` pasó 272 esquinas a `--r-2`/`--r-4`: se perdió la distinción pastilla/botón/tarjeta.
- `extension-chrome/*.css` tiene el lima a mano.
- «Fábrica» no estaba en `MenuLateral.jsx` en main al 2026-12-04.
