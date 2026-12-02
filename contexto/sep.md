# S.E.P (testeo, escalado y optimización)

Dueño: `sep`. Alcance: la pantalla S.E.P, `lib/sep.js`, `lib/sep-plan.js`, `rutas/sep.js` y que sus decisiones pidan variaciones a imágenes y video.

## Por qué tiene agente propio (2026-12-02)

El usuario dijo que el ciclo testeo → escalado → optimización es una de las dos partes que más dinero le dan. Antes estaba dentro de `ventas`.

## Dónde está lo anterior

Las entradas del S.E.P hasta 2026-12-02 siguen en `contexto/ventas.md` (busca «S.E.P») y en «Estado para retomar» de `contexto/general.md`. Lo nuevo se registra aquí.

## Pendientes conocidos

- Las reglas del usuario piden mirar ventanas de 3, 5 y 14 días; `lib/sep.js` usa 7, 14, 30 y 90. Proponerle el cambio antes de hacerlo.
- S.E.P fase 2: llenar solo el corte del día con los pedidos de iComfly.
- Que «escalar» y «variar» pidan solas las variaciones a `imagenes` y `video-creativo`.
