---
name: fallas-costo-rango
description: costoDelAnuncio (lib/costo-estimado.js) devuelve dolares como rango { min, max }; quien hace Number(c.dolares) obtiene NaN
metadata:
  type: project
---

`costoDelAnuncio` devuelve `dolares` como `{ min, max }` (a veces número). Un `Number(c.dolares)` da NaN y deja la oferta «calculando» o en «US$NaN». Corregido el 2026-12-02 con `dolaresMaximos` (oficina) y en el conector (toma el máximo).

**Why:** ya se escapó dos veces (conector y oficina) porque las pruebas usaban costos numéricos simplificados.
**How to apply:** cuando un cambio lea el costo de un video, grep `Number(.*dolares` y verifica que use el máximo. Ver [[pruebas-con-forma-real]].

Además: en `seguimiento()` (oficina-chat.js) entre leer los activos y guardar hay un await de hasta 90 s; un encargo cancelado en ese intervalo vuelve a `espera-si` con `Object.assign`. Esto ya ocurría antes; queda como posible causa de pruebas inestables.
