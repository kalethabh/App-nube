# S.E.P (testeo, escalado y optimización)

Dueño: `sep`. Alcance: la pantalla S.E.P, `lib/sep.js`, `lib/sep-plan.js`, `rutas/sep.js` y que sus decisiones pidan variaciones a imágenes y video.

## Por qué tiene agente propio (2026-12-02)

El usuario dijo que el ciclo testeo → escalado → optimización es una de las dos partes que más dinero le dan. Antes estaba dentro de `ventas`.

## Dónde está lo anterior

Las entradas del S.E.P hasta 2026-12-02 siguen en `contexto/ventas.md` (busca «S.E.P») y en «Estado para retomar» de `contexto/general.md`. Lo nuevo se registra aquí.

## Pendientes conocidos

- Conectar las ventanas 3/5/14 a la PANTALLA del S.E.P (la Fábrica ya las usa por `resumenParaFabrica`, abajo): `lib/sep.js` (serie de al menos 14 días, `adset_id` y `created_time` de anuncio, conjunto y campaña, `revisarDeAbajoArriba` en `informe()`), `rutas/sep.js` y la pantalla (3 ventanas, aviso de 3 días, bloque de conjuntos y campañas, con revisión de `diseno`). La pantalla `pantallas/sep/index.jsx` aún dice en su comentario de arriba «subir presupuesto y duplicar».
- S.E.P fase 2: llenar solo el corte del día con los pedidos de iComfly.
- Que «escalar» y «variar» pidan solas las variaciones a `imagenes` y `video-creativo`.

## Ventanas 3/5/14 y revisión anuncio → conjunto → campaña (2026-12-02, AG-sep; aprobadas, ver «Respuestas del usuario» al final)

Rama `ag/sep/ventanas`. Aprobada por el usuario; todavía no está conectada a la app (nada la llama salvo su prueba).

- `app/server/lib/sep-ventanas.js` (nuevo, no conectado): `ventanas(serie)` saca de la serie diaria que ya trae `sep.js` las sumas de 3, 5 y 14 días (sin llamadas nuevas a Meta); `decidirVentanas(a, obj)` decide con las tres; `revisarDeAbajoArriba(anuncios, obj)` agrupa por conjunto y campaña.
- Reglas propuestas (objetivo = el ROAS y CPA de la pantalla):
  - probando: en 14 días menos de 3 compras y menos de 2 CPA de gasto.
  - pausar: malo en 5 días (ROAS < 60 % del objetivo, CPA > 160 % del máximo o sin compras con 2 CPA gastados) y tampoco bueno en 14. Los 3 días nunca pausan solos (regla 3 del usuario, abajo); si ya se recuperaron, se sostiene.
  - escalar: 3 y 5 días ≥ 120 % del objetivo, 14 días ≥ objetivo, ≥ 5 compras en 14, alguna en 3 y frecuencia < 2,5.
  - variar: bueno en 14 días pero bajo el objetivo en 5 (caída confirmada) o frecuencia ≥ 2,5.
  - sostener: lo demás; si solo 3 días salen mal, lo dice y pide mirarlo mañana.
  - conjunto: se apaga solo si TODOS sus anuncios están para pausar; si no, se apagan esos anuncios. Campaña: solo si TODOS sus conjuntos. El gasto diario (promedio de 5 días) de lo apagado va a lo que está para escalar.
- Tabla con 5 anuncios simulados (objetivo ROAS 2; antes = `decidir()` de hoy con 30 días, el rango por defecto):

| # | Anuncio | ROAS 30 d | 14 d | 5 d | 3 d | Antes | Después |
|---|---|---|---|---|---|---|---|
| 1 | Ganador que se cae | 3,53 | 3 | 1,2 | 0,67 | escalar | variar |
| 2 | Mal día suelto | 2,8 | 2,57 | 2 | 0,67 | escalar | sostener |
| 3 | Dejó de vender (14 días sin ventas) | 2,84 | 0 | 0 | 0 | sostener | pausar |
| 4 | Despegó tarde | 1,33 | 2,86 | 4 | 4 | sostener | escalar |
| 5 | Nunca rindió | 0,67 | 0,57 | 0 | 0 | pausar | pausar |

  Niveles: conjuntos B y D se apagan enteros; A y C siguen; ninguna campaña se apaga (la de «Pruebas» tiene ROAS 1,11 en 30 días y a ojo se apagaría, pero adentro está «Despegó tarde»). Se liberan ~25/día que van a «Despegó tarde».
- Prueba: `node app/herramientas/probar-sep-ventanas.mjs` (19/19; `--tabla` imprime la tabla). (Cifras de la propuesta; las actuales están en «Respuestas del usuario».)
- Para aplicarla si el usuario dice sí: en `sep.js` pedir siempre al menos `last_14d` para la serie, agregar `adset_id` a los campos (hoy se agrupa por nombre de conjunto), usar `decidirVentanas` en `informe()` y mostrar en la pantalla las 3 ventanas y el bloque de conjuntos/campañas. Lo visual lo revisa `diseno`.
- Preguntas al usuario: (1) ¿aprueba los umbrales? (2) Las acciones de `decidir()` dicen «súbele el presupuesto 20–30 %», pero su método del copiloto dice «escalar = duplicar, nunca +20 %»: la propuesta usa duplicar; ¿se cambia también en las decisiones de hoy? (3) Las compras de los últimos 3 días pueden llegar tarde a Meta (atribución): ¿se deja la ventana de 3 días solo como aviso los primeros días o decide igual? (4) ¿«Una campaña nueva no se toca en sus primeros 3 días» se vuelve regla (forzar «probando»)? Hoy la propuesta no conoce la fecha de creación.

### Entrega a la cuenta B (2026-12-02)

El S.E.P pasó a la cuenta B (estrategia, ver `contexto/trabajo-en-paralelo.md`). AG-sep se detuvo: el PR #280 queda abierto, sin fusionar, para que la cuenta B lo retome.
- Hecho: `lib/sep-ventanas.js` (sin conectar) y `herramientas/probar-sep-ventanas.mjs`. Pruebas: probar-sep-ventanas 19/19 y probar-sep 30/30 en modo prueba; qa dijo «listo».
- Preguntas del usuario sin responder: los umbrales; «escalar» (+20–30 % o duplicar); si la ventana de 3 días decide o solo avisa; si una campaña nueva no se toca sus primeros 3 días.
- Falta tocar al aplicarla: `lib/sep.js` (serie de al menos 14 días, `adset_id` en los campos, `decidirVentanas` en `informe()`, exigir `campanaId`), `rutas/sep.js` si cambia la respuesta, `pantallas/sep/` (3 ventanas y bloque de conjuntos y campañas, con revisión de `diseno`), `lib/sep-plan.js` si «escalar» cambia en el copiloto, y `probar-sep.mjs`.

### Respuestas del usuario y cambios (2026-12-02, AG-sep · cuenta B, PR #280)

Reglas aprobadas por el usuario (mandan sobre cualquier umbral por defecto):
1. **Umbrales aprobados** tal como están arriba.
2. **Escalar = duplicar el conjunto ganador** (una copia con su propio presupuesto) y dejar el original quieto; **nunca subir +20 %**. Cambiado también en la regla de hoy: `decidir()` de `lib/sep.js` ya no dice «súbele 20–30 %»; ahora dice «Duplica su conjunto… deja el original quieto» y «Nunca le subas +20 %». `sep-plan.js` (copiloto) ya decía duplicar.
3. **Los últimos 3 días avisan, nunca pausan solos.** Pueden marcar «variar» o «sostener» (bloquean escalar, o sostienen si se recuperan), pero pausar lo deciden solo 5 y 14 días: `pausar` = malo en 5 días y no ganador en 14 (si los últimos 3 días ya están en el objetivo, se sostiene y se mira mañana). Cada decisión trae `aviso3` cuando los 3 días salen mal.
4. **Lo nuevo no se toca en sus primeros 3 días** (campaña, conjunto o anuncio): sale «probando» aunque tenga malos números. Usa `creado`, `conjuntoCreado` y `campanaCreada` del anuncio (el `created_time` de Meta); sin esas fechas no se aplica. `sep.js` todavía no las pide: va con la conexión.

Cambios en `lib/sep-ventanas.js`: `esNuevo()`, `decidirVentanas(a, obj, { hoy })` y `revisarDeAbajoArriba(lista, obj, { hoy })`; cada conjunto trae `duplicar` y `ganadores`; un conjunto o campaña nueva sale `probando`; el presupuesto liberado va «a la copia del conjunto» del ganador. Sigue SIN conectarse a la app.

Tabla actualizada (`--tabla`): las 5 decisiones no cambian con las respuestas; cambia lo que se hace. «Despegó tarde» → duplicar el Conjunto C (copia con su propio presupuesto, original quieto) y los ~25/día liberados van a esa copia. «Ganador que se cae», «Mal día suelto», «Dejó de vender» y «Nunca rindió» llevan aviso de 3 días, pero ninguno se pausa por 3 días solos (los dos que se pausan son malos en 5 y 14).

Pruebas (modo prueba, sin Meta): `node app/herramientas/probar-sep-ventanas.mjs --tabla` → 33/33; `node app/herramientas/probar-sep.mjs` → 31/31.

## Datos de Meta para la Fábrica (2026-12-04, AG-sep · cuenta A por la B, rama `ag/sep/datos-fabrica`)

Pedido de Kaleth (plan aprobado en `/mnt/project-files/arquitecto/fabrica-plan.md`, reglas K1, K2, K7 y K9). Solo lectura de Meta; no cambia nada visible ni el informe del S.E.P.

- `lib/sep.js`: la lectura por anuncio ahora pide `adset_id` y, en la consulta de estado, `created_time` del anuncio, del conjunto y de la campaña (`creado`, `conjuntoCreado`, `campanaCreada`, `conjuntoId`). La serie diaria suma `vistasPagina` (landing_page_view), `carritos` (add_to_cart) y, solo en videos, `vistas3s` (`video_view` = reproducciones de 3 s), con la misma regla de las compras: el primer tipo que exista, sin contar dos veces (`accion()`). Nueva `frecuencias7(cuenta, anuncios)`: una consulta `last_7d` de solo `ad_id,frequency`. Los datos simulados traen todo eso (un anuncio de 2 días, uno con frecuencia 3,26 y un carrusel sin vistas de 3 s).
- `lib/sep-ventanas.js`: cada ventana (3, 5, 14) suma también impresiones, clics, vistas de página, carritos, vistas de 3 s y `retencion3s` (% de impresiones; null si no es video). Nueva `resumenParaFabrica({ cuenta, campanas, roas, cpa, umbralFatiga = 2.5, pedidos, hoy, forzar })`: usa el mismo `informe()` (caché de 30 min) siempre con 14 días, filtra por las campañas del producto (K7; vacío = toda la cuenta), y por anuncio entrega `dias {anuncio, conjunto, campana}`, `nuevo` (K2), `frecuencia7` y `fatiga` (> 2,5, K1, umbral editable), `ventanas {v3,v5,v14}` con CTR y CPA, `ctrDiario` (14 días), `retencion3s`, `embudo {vistasPagina, carritos, compras, pedidosConfirmados}` (K9) y `decision` (la de `decidirVentanas`). También `campanas` (gasto y compras de 14 días, días desde creada) e `icomfly`. La forma exacta está comentada arriba de la función.
- iComfly: la app todavía no tiene conexión con iComfly. `resumenParaFabrica` recibe `pedidos` (arreglo `[{ fecha, confirmados, anuncioId?, campanaId? }]` o función async `({ desde, hasta, campanas })`) y suma los confirmados de 14 días por anuncio, por campaña y en total. Sin `pedidos`: `icomfly.conectado = false` y los pedidos salen null.
- Fatiga: K1 dice «más de 2,5»; `decidir()` y `decidirVentanas()` del S.E.P usan «2,5 o más». La Fábrica usa `> umbralFatiga` (lo de Kaleth); el S.E.P no se cambió.
- Límites: `informe()` se queda con los 40 anuncios que más venden por cuenta (y 80 en total), así que anuncios con poco gasto y sin ventas pueden no salir. `rutas/sep.js` no cambió (la Fábrica importa la función en el servidor).
- Pruebas (modo prueba, sin Meta): `node app/herramientas/probar-sep.mjs` → 34/34 (Meta simulado local: created_time, adset_id, embudo sin duplicar, vistas de 3 s solo en video, frecuencia de 7 días); `node app/herramientas/probar-sep-ventanas.mjs` → 47/47 (14 casos nuevos de la Fábrica, incluido que no llama a Meta y la suma de iComfly).
- Pendientes: conectar iComfly en Ajustes (plataforma) y pasarlo como `pedidos`; las ventanas 3/5/14 en la pantalla del S.E.P.

## El método de Juan Diego (2026-12-04, AG-sep · cuenta A por la B, rama `ag/sep/metodo-jd`)

Pedido de Kaleth (19:31, plan en `/mnt/project-files/arquitecto/sep-metodo-jd-plan.md`): el S.E.P decide con el método de Juan Diego Libreros (reglas SEP1 a SEP11). Las reglas del 2026-12-02 quedan como «Modo anterior», apagado, en S.E.P › Ajustes. Sigue en solo lectura de Meta: recomienda con el link al anuncio, conjunto o campaña y Kaleth aplica.

- `lib/sep-ajustes.js` (nuevo): todas las cifras del método (`POR_DEFECTO`), `ajustes()` y `guardarAjustes()`, limpiadas con topes. Se guardan en `mis_archivos/sep/ajustes.json` (o `SEP_DATOS_DIR` en pruebas). También van aquí los productos (precio, costo, campañas, avatares y avatares usados) para el ROI y el escalado horizontal, el canal de cada campaña por su nombre (Kaleth, 2026-12-04: si contiene «LUCID» → LucidBot, «ICOMFLY» → iComfly, lo demás → web; reglas editables en Ajustes, en orden y sin importar mayúsculas; `canalDe(anuncio|nombre, aj)` en `sep-metodo.js`) y las columnas para el link a Meta.
- `lib/sep-metodo.js` (nuevo): `revisarMetodo()` decide de abajo arriba (anuncio → conjunto en ABO o campaña en CBO). Tipos: `esperando`, `escalar-vertical`, `renovar`, `revisar-oferta`, `bajar-50`, `apagar`, `sostener`. La lectura es el promedio de los 2 días completos desde el último cambio (bitácora «Lo apliqué» → `updated_time` de Meta → creación). La regla del tercio solo aplica en la primera lectura de algo nuevo con menos de 3 compras. Las familias juzgan la intención primero por el CPA esperado. Un anuncio malo dentro de un conjunto bueno solo se renueva él. Devuelve también avisos de estructura, seguimiento (SEP11), y por producto: tasa de acierto, cost cap y escalado horizontal, más la tabla de ROI.
- `lib/sep-casos.js` (nuevo): la cuenta simulada `act_100200303` («Método de Juan Diego (casos de prueba)») con los casos A a M, para el modo prueba.
- `lib/sep.js`: pide a Meta presupuestos (con monedas sin centavos), estructura ABO/CBO, `updated_time`, país, destino, puja y post ID; la serie diaria suma pagos iniciados y conversaciones. `informe()` acepta `modo` y devuelve `metodo`.
- `lib/sep-plan.js`: `registrarAplicado()` y `bitacoraAplicada()` (lo que marcas con «Lo apliqué»); el texto del método del copiloto cambia según el modo.
- `rutas/sep.js`: `GET/POST /api/sep/ajustes`, `POST /api/sep/aplique` e `?modo=` en el informe.
- `lib/sep-ventanas.js`: `resumenParaFabrica` v2 usa la misma lectura de 2 días; trae `lectura`, `familias`, `cpaEsperado` y la decisión del método por anuncio, y conjuntos, producto (acierto, cost cap, horizontal, ROI), avisos y seguimiento. Con modo anterior sigue igual que antes.
- Pantalla (`pantallas/sep/`): `metodo.jsx` (sección «Conjuntos y campañas» con regla, «esta noche», presupuesto → nuevo, CPA de 2 días y esperado, familias, «Pedir a la Fábrica», «Lo apliqué» y «Abrir en Meta»; seguimiento, avisos, bloque por producto y tabla de ROI), `ajustes.jsx` (pestaña Ajustes) y `decisiones.js`. En el celular las pestañas se deslizan y nada ensancha la página.
- Pruebas (modo prueba): `probar-sep-metodo.mjs` → 29/29 (`--tabla` imprime la tabla para Kaleth), `probar-sep.mjs` → 38/38, `probar-sep-ventanas.mjs` → 55/55, `vite build` bien. Capturas y tabla en `/mnt/project-files/sep/metodo-jd/`.
- Límites: la lista de monedas sin centavos no está verificada contra Meta; el escalado horizontal y el ROI dependen de que Kaleth llene sus productos en Ajustes; la Fábrica (AG-video-creativo) conecta el contrato v2 por su lado.
- Kaleth aprobó la tabla y las capturas (2026-12-04 20:12) y pidió el canal por nombre de campaña (incluido antes de fusionar). Él llena precio, costo, campañas y avatares de cada producto en Ajustes.

### Canal por número de WhatsApp (2026-12-04, AG-sep · rama `ag/sep/canal-numero`)

Kaleth: todo anuncio que lleve al WhatsApp +573229624139 cuenta para LucidBot y el que lleve al +573118978582, para iComfly. Ese criterio va primero; después, el nombre de la campaña («LUCID», «ICOMFLY»); lo demás, web. Todo es editable en S.E.P › Ajustes › «Canal de cada anuncio».
- `lib/sep.js`: la consulta del anuncio pide `adset{promoted_object{whatsapp_phone_number}}` (solo lectura) y lo deja en `anuncio.whatsapp`.
- `lib/sep-ajustes.js`: `canales.numeros` [{ numero, canal }], con los dos números por defecto. Se guarda solo con `+` y dígitos, y se descarta un número de menos de 7 dígitos.
- `lib/sep-metodo.js`: `canalDe()` compara solo los dígitos, con o sin el 57 delante.
- Límite: Meta documenta `whatsapp_phone_number` dentro del `promoted_object` del conjunto en los anuncios «clic a WhatsApp». Si un conjunto no lo trae, el canal sale del nombre de la campaña. No se probó contra Meta real.
- Pruebas: `probar-sep-metodo.mjs` → 30/30, `probar-sep.mjs` → 39/39, `probar-sep-ventanas.mjs` → 55/55, `vite build` bien. A 390 px no hay desborde.
