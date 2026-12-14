# S.E.P (testeo, escalado y optimización)

Dueño: `sep` (cuenta B por estrategia; el trabajo de 2026-12-04 lo hizo AG-sep de la cuenta A por la B) · Alcance: la pantalla S.E.P, `lib/sep.js`, `lib/sep-plan.js`, `rutas/sep.js` y que sus decisiones pidan variaciones a imágenes y video · Última revisión: 2026-12-14

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/sep/`.

## Estado actual

- **Probado en simulación (modo prueba, Meta simulado, sin gasto):** `probar-sep-metodo.mjs` 30/30, `probar-sep.mjs` 39/39, `probar-sep-ventanas.mjs` 55/55, `vite build` bien, sin desborde a 390 px (al 2026-12-04).
- **Sin probar contra Meta real:** nada. Tampoco en la Mac.
- El S.E.P es solo lectura de Meta: recomienda con link al anuncio, conjunto o campaña, y Kaleth aplica.
- Decide con el **método de Juan Diego** (reglas SEP1 a SEP11), aprobado por Kaleth el 2026-12-04 20:12. Las reglas del 2026-12-02 (ventanas 3/5/14, PR #280) quedan como «Modo anterior», apagado, en S.E.P › Ajustes.
- La Fábrica (AG-video-creativo) consume `resumenParaFabrica` v2 y conecta su contrato por su lado.

## Cómo funciona

- `app/server/lib/sep-metodo.js`: `revisarMetodo()` decide de abajo arriba (anuncio → conjunto en ABO o campaña en CBO). Tipos: `esperando`, `escalar-vertical`, `renovar`, `revisar-oferta`, `bajar-50`, `apagar`, `sostener`. Lectura = promedio de los 2 días completos desde el último cambio (bitácora «Lo apliqué» → `updated_time` de Meta → creación). Un anuncio malo en un conjunto bueno solo se renueva él. Devuelve avisos, seguimiento (SEP11) y por producto: acierto, cost cap, escalado horizontal y tabla de ROI. `canalDe()` define el canal.
- `app/server/lib/sep-ajustes.js`: cifras del método (`POR_DEFECTO`), productos (precio, costo, campañas, avatares) y canales. Se guardan en `mis_archivos/sep/ajustes.json` (o `SEP_DATOS_DIR` en pruebas).
- `app/server/lib/sep-casos.js`: cuenta simulada `act_100200303` con los casos A a M.
- `app/server/lib/sep.js`: lectura de Meta (presupuestos, ABO/CBO, `updated_time`, `created_time`, `adset_id`, destino, puja, `adset{promoted_object{whatsapp_phone_number}}`); serie diaria con vistas de página, carritos, vistas de 3 s (solo video), pagos iniciados y conversaciones; `frecuencias7()`; `informe()` acepta `modo`.
- `app/server/lib/sep-plan.js`: copiloto, `registrarAplicado()` y `bitacoraAplicada()`.
- `app/server/lib/sep-ventanas.js`: ventanas 3/5/14, `decidirVentanas` (modo anterior) y `resumenParaFabrica` v2 (lectura, familias, `cpaEsperado`, decisión, conjuntos, producto, avisos, seguimiento; `fatiga` con `> umbralFatiga`, 2,5 editable). `informe()` guarda los 40 anuncios que más venden por cuenta (80 en total).
- `app/server/rutas/sep.js`: `GET/POST /api/sep/ajustes`, `POST /api/sep/aplique`, `?modo=` en el informe.
- Pantalla `app/src/pantallas/sep/`: `metodo.jsx` (conjuntos y campañas con regla, «esta noche», presupuesto → nuevo, familias, «Pedir a la Fábrica», «Lo apliqué», «Abrir en Meta»), `ajustes.jsx`, `decisiones.js`.
- **Canal de cada anuncio** (editable en Ajustes › «Canal de cada anuncio»), en este orden: número de WhatsApp (+573229624139 = LucidBot, +573118978582 = iComfly; solo dígitos, con o sin 57), después el nombre de la campaña («LUCID», «ICOMFLY», sin importar mayúsculas), lo demás = web.

## Decisiones vigentes

- Escalar = duplicar el conjunto ganador (copia con su propio presupuesto) y dejar el original quieto; nunca subir +20 % (Kaleth, 2026-12-02, #280; cambiado en `decidir()` de `sep.js`).
- Los últimos 3 días avisan, nunca pausan solos; pausar lo deciden 5 y 14 días (2026-12-02, #280).
- Lo nuevo (campaña, conjunto o anuncio) no se toca en sus primeros 3 días: sale «probando» (2026-12-02, #280; usa `created_time` de Meta).
- Para decidir qué apagar: anuncio, luego conjunto, luego campaña; un conjunto se apaga solo si todos sus anuncios están para pausar, una campaña solo si todos sus conjuntos.
- Método de Juan Diego como modo por defecto (2026-12-04, rama `ag/sep/metodo-jd`); canal por nombre de campaña y por número de WhatsApp (2026-12-04, ramas `ag/sep/metodo-jd` y `ag/sep/canal-numero`).
- Fatiga: la Fábrica usa «más de 2,5» (K1 de Kaleth); el S.E.P usa «2,5 o más» y no se cambió.

## Pendientes

1. Que «escalar» y «variar» pidan solas las variaciones a `imagenes` y `video-creativo` (`sep` con ellos).
2. Conectar iComfly en Ajustes y pasar sus pedidos como `pedidos` a `resumenParaFabrica`; hoy `icomfly.conectado = false` (`plataforma` + `sep`).
3. S.E.P fase 2: llenar solo el corte del día con los pedidos de iComfly (`sep`).
4. Kaleth llena precio, costo, campañas y avatares de cada producto en Ajustes; sin eso el escalado horizontal y el ROI no salen (Kaleth).
5. Verificar contra Meta real la lista de monedas sin centavos y que el conjunto traiga `whatsapp_phone_number`; si no, el canal sale del nombre de la campaña (`sep`).
6. Quitar o actualizar el comentario de `pantallas/sep/index.jsx` que aún dice «subir presupuesto y duplicar» (`sep`).
7. Las entradas del S.E.P hasta 2026-12-02 anteriores a esta ficha siguen en `contexto/historial/ventas/hasta-2026-12-14.md` (busca «S.E.P»).

## Cómo probar

En modo prueba, sin Meta ni gasto:

- `node app/herramientas/probar-sep-metodo.mjs` (con `--tabla` imprime la tabla de casos para Kaleth)
- `node app/herramientas/probar-sep.mjs`
- `node app/herramientas/probar-sep-ventanas.mjs` (con `--tabla` imprime las 5 decisiones del modo anterior)
- `vite build`

## Historial

- `contexto/historial/sep/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
