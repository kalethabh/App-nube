# Contexto · Investigación

Dueño: `investigacion`. Alcance: Investigación de mercado, TrendTrack y competencia.
Lo escribe solo el chat AG-investigacion. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## 2026-12-04 · Reddit fijo en cada investigación de producto (AG-investigacion, cuenta A, rama `ag/investigacion/reddit-fijo`)

Pedido de Kaleth: la voz del cliente con Apify es parte fija de la investigación de cada producto, no algo aparte.

- **Entra sola** (`investigacion-lanzar.js`): Reddit con Apify ya no es un interruptor; solo `conReddit: false` lo salta (pruebas y llamadas internas). Sin el sí al costo no se lanza nada.
- **Un solo sí** (`Informe.jsx`, modal «¿Empiezo la investigación?»): los créditos de TrendTrack si la competencia está encendida y **un solo total «investigación + Reddit»** con el tope y el saldo que queda. **Sin casillas** (Kaleth, 2026-12-04, antes de fusionar el #335): la investigación de un producto usa **solo Reddit**; Amazon, YouTube y TikTok no se usan por ahora (ver abajo). El servidor ignora `fuentesExtra`/`extras` si llegan. Las palabras de Reddit y el tope van plegados en «Qué busco en Reddit y el tope». `POST …/reddit/plan` acepta `conCompetencia` y `brandtracker` y devuelve `total` (solo Reddit) y `creditos`. La portada («Investigar» con la foto) ya no lanza directo: abre el informe con `?investigar=1&pais=` y sale la confirmación.
- **Tope**: el mismo tope por corrida de antes (`temp/_investigacion/apify.json`, US$1) cubre la lectura de Reddit (`estimarTodo` en `investigacion-reddit.js`, sin extras); «Ajustar a mi tope» achica el plan de Reddit hasta que quepa. `investigacion/fuentes/voz.json` no se escribe en un producto (se borra al empezar). Quedan funciones que entienden `extras` (`vozCombinada`, `textoParaTarea`) por si vuelve a hacer falta, sin uso hoy.
- **Alimenta el informe**: con algo leído, la tarea pide el bloque `"voz"` (mismo formato que la pestaña Voz del cliente, `FORMATO_VOZ` exportado de `modos-investigacion/index.js`) y al menos 2 bloques `cita` con `fuente` leída en «Avatar principal» y en «Puntos de dolor en las reseñas» (`erroresVozInforme`). La app sella la voz (`sellarVoz`) y las citas de las secciones con fecha y votos reales. En la pantalla, pestaña «Voz del cliente» (2.ª) con `VozResultado` (sin «Mandar a «Para el copy»»), y las citas muestran «r/… · fecha · votos ↗» (también en el PDF).
- **Sin Reddit** (sin clave, sin saldo, falla, vacío, pasa tope o una investigación de antes): aviso arriba del informe «Sin Reddit: falta la clave de Apify / sin saldo en Apify / …» con **«Leer Reddit ahora»** (`soloVoz`, modo `voz`, tarea `tarea-investigacion-voz.md`, solo Read/Edit): lee Reddit (y lo marcado) con el mismo sí y se lo suma a la investigación hecha sin rehacerla. Si no se lee nada, la investigación queda igual y el aviso dice el motivo nuevo. `voz_cliente.fuentes` guarda el estado de cada fuente.
- **«Voz del cliente» solo dentro de cada producto** (Kaleth, 2026-12-04, mismo PR): la portada de Investigación queda con **Productos y Radares**; la pestaña suelta se quitó (`index.jsx`; `?pestana=voz` cae en Productos y `rutas.vozCliente()` y `#/investigacion/modo/voz-cliente` llevan a `/investigacion`). `PestanaVoz` sigue en `VozCliente.jsx`, sin usar. En el informe de cada producto, `MercadoApp` muestra **siempre** la pestaña «Voz del cliente» (2.ª): con lo leído de Reddit o, si se investigó sin Reddit, el aviso «Sin Reddit» con el botón «Leer Reddit ahora» (`avisoSinReddit` en `Informe.jsx`, prop `avisoVoz`). Arriba del informe va **solo una línea corta** con el motivo («Sin Reddit: falta la clave de Apify» / «sin saldo»…) y el link «Ver en «Voz del cliente»», que vuelve a la vista «En la app» y abre esa pestaña (prop `irAVoz`); el botón ya no va arriba (Kaleth, 2026-12-04).
- **Amazon, YouTube y TikTok ocultos** sin borrar código: `FUENTES_OCULTAS` en `VozCliente.jsx` (vaciarla los vuelve a ofrecer); `apify-fuentes.js` y el modo `voz-cliente` siguen enteros.
- **Búsquedas sueltas ya hechas**: no se borran; siguen guardadas en `temp/_investigacion/modos/` (y lo mandado a «Para el copy» en `temp/_productos/<id>/investigacion/voz-cliente.json`). Hoy no tienen dónde verse en la app.
- **Menos pestañas en «En la app»** (Kaleth, 2026-12-04, rama `ag/investigacion/menos-pestanas`): `MercadoApp.jsx` oculta «Resumen ejecutivo», «Ficha del producto», «Barrido por plataformas» (`SECCIONES_OCULTAS`, por el comienzo del título) y «Fuentes». «Voz del cliente» pasa a ser la 1.ª. Solo se ocultan en la pantalla: el JSON, el PDF (`Documento.jsx`), «Para el copy» y los anuncios siguen leyéndolas.

**Cómo se probó (modo prueba, Apify simulado, sin gasto):** `node app/herramientas/probar-reddit-fijo.mjs` 32/32 (costo total y tope, un solo sí, sin clave, «Leer Reddit ahora» con resultados, sin-saldo, falla y vacío, revisión del informe). Siguen bien: `probar-apify-reddit` 43/43 (se actualizó la regla «sin pedir Reddit»), `probar-apify-reddit-app` 14/14, `probar-voz-cliente` 71/71, `probar-modos-investigacion` 48/48, `probar-investigacion-para-copy` 30/30, `probar-investigacion-andromeda` 17/17, `probar-investigacion-chat` 31/31, `probar-investigacion-costo` 40/40, `probar-voz-auto` 27/27, `vite build`. Capturas en `/mnt/project-files/investigacion/reddit-fijo/`.

**Límites y pendientes:** nada contra Apify ni Claude reales; el Claude falso no escribe una investigación completa, así que el camino «investigación nueva con Reddit» se probó hasta la lectura y la tarea (la revisión con `erroresVozInforme` sí se probó aparte). La voz del informe no se manda sola a «Para el copy» (sus hallazgos ya entran por la investigación).

## 2026-12-04 · Voz del cliente v2: pestaña, cuatro fuentes con Apify, mapa de lenguaje y «Para el copy» (AG-investigacion, cuenta A, rama `ag/investigacion/voz-cliente-2`)

- **Pestaña, no tarjeta**: la portada de Investigación tiene pestañas Productos · Voz del cliente · Radares (`#/investigacion?pestana=voz`, `rutas.vozCliente()`; `index.jsx`). `#/investigacion/modo/voz-cliente` redirige a la pestaña. El modo lleva `pestana: true` en `modos.js` y `ModosGenerales` ya no lo muestra.
- **Formulario** (`app/src/pantallas/investigacion/VozCliente.jsx`, `voz.css`): producto o problema, producto al que mandarlo (opcional), país (Colombia), idioma Español/Inglés (con inglés pide cómo lo dice la gente en inglés), periodo 6/12/24 meses (12), fuentes Reddit/Amazon/YouTube/TikTok y tope (US$2). Muestra en vivo cuántos resultados y cuánto cuesta cada fuente (`GET …/voz-cliente/costo`); «Escuchar» pide el sí (428) en una ventana con el desglose.
- **Fuentes** (`app/server/lib/apify-fuentes.js`): Reddit `fatihtahta~reddit-scraper-search-fast`, Amazon `jaybird~amazon-reviews-scraper` (inglés en amazon.com, español en amazon.es), YouTube `delicious_zebu~youtube-video-scraper-by-keyword` + `streamers~youtube-comments-scraper`, TikTok `clockworks~tiktok-scraper` + `clockworks~tiktok-comments-scraper`; precios verificados en sus fichas el 2026-12-04. Por defecto con es+en y las 4 fuentes: unos US$0,86. Lee en paralelo antes de la sesión, deja `fuentes/voz.json` y `voz.md`, filtra por periodo, quita al dueño del canal y los anuncios de TikTok. Si una fuente falla o no hay saldo, sigue con las demás y la IA busca en la web y llena `voz.no_revisado`.
- **Resultado** (`voz-cliente.js`): masivos con `menciones` (personas distintas), `intensidad` 1–10 y 3 citas; dolores/deseos/objeciones/ya probó con `tema`; `lenguaje`, `antes_despues`, `emociones`, `jerga`, `no_usan`. `sellarVoz` pone red, fecha y votos/likes reales de lo leído, hipótesis si no hay fecha o pasa de 24 meses, y ordena por menciones × intensidad.
- **Pantalla del resultado** (dentro del entregable con la marca Kads): qué se leyó por fuente, dolor y deseo masivo grandes, ranking agrupado por tema con barras, nube de palabras, antes → después, emociones, «No lo dicen así», jerga por país y frases filtrables por red. «Exportar PDF» imprime con la marca (las frases de cada fila salen abiertas).
- **Mandar a «Para el copy»** (`voz-para-copy.js`, `POST …/corrida/:cid/para-copy`): guarda `temp/_productos/<id>/investigacion/voz-cliente.json` con hallazgos VD/VS/VO/VF; `evidenciaDe`, `paraCopyDe` y `aMarkdown` de `lib/investigacion.js` lo suman al leer, así que imágenes, landings, embudo, ganchos y la Fábrica lo usan sin tocar `investigacion.json`.

**Cómo se probó (modo prueba, Apify simulado, sin gasto):** `node app/herramientas/probar-voz-cliente.mjs` 71/71 (costo por fuente, tope, 428/409/400, falla de una sola fuente, sin saldo, sin clave, sello, ranking, Para el copy y su lectura en evidencia, para-copy y markdown), `vite build`, capturas de escritorio y móvil y el PDF. No probado con Apify real.

**Límites y pendientes:** las fechas de YouTube son relativas («hace 3 meses») y quedan aproximadas; los precios de los actores pueden cambiar (revisar `REVISADO` en `apify-fuentes.js`). Siguiente: la primera corrida real con el sí de Kaleth.

## 2026-12-04 · Voz del cliente: dolores, deseos y lenguaje de la gente (AG-investigacion, cuenta A, rama `ag/investigacion/voz-cliente`)

**Qué quedó**
- **Modo nuevo «Voz del cliente»** (`voz-cliente` en `app/server/lib/modos-investigacion/modos.js`), propio de Kads (no del curso): sale en la portada de Investigación bajo «Radares y voz del cliente» (no cambia el menú). Formulario: el problema o deseo a escuchar (obligatorio), quién lo vive, países, palabras para leer en Reddit con Apify (opcional) y subreddits.
- **Fuentes**: si hay palabras para Reddit y clave de Apify, se lee Reddit antes de la sesión (8 hilos por búsqueda y 8 comentarios por hilo) con el mismo sí con el costo y el tope de siempre; si no, solo búsqueda web (gratis, empieza sin pedir el sí). El método está en `app/server/claude/metodo-voz-cliente.md` (orden de fuentes, cómo contar menciones, dolor y deseo masivo, lenguaje, objeciones, lo que ya probó, hipótesis a más de 2 años, nunca citas sin link). Usa `REGLAS_PROPIAS` (sin TrendTrack ni el curso) y la tarea `tarea-modo-investigacion.md` con `{{nota_metodo}}`. No exige TrendTrack ni el motor Claude.
- **Resultado** (`resultado.json → voz`): `dolor_masivo`, `deseo_masivo`, `dolores`, `deseos`, `objeciones`, `ya_probo` (cada uno con `menciones` y `citas`), y `lenguaje` (palabra, significado, menciones, ejemplo). `voz-cliente.js`: `erroresVoz` (mínimos, cada cita con frase y link, links de Reddit solo de lo leído y al menos 5 citas de ahí) y `sellarVoz` (fecha y votos reales de lo leído con `datoDeUrl`, `hipotesis` si pasa de 24 meses, listas ordenadas por menciones, conteo de citas). Se sella al terminar y queda `reddit` (hilos, comentarios, costo) en el resultado.
- **Entregable** (`Entregable.jsx`, `VozCliente`; estilos `.voz-*` en `modos.css`): las dos cajas de dolor y deseo masivo, «Cómo lo dice la gente», y las listas con su barra de menciones y sus citas (link, fecha, votos y «Hipótesis: más de 2 años»). El traspaso lleva lo que necesita quien escribe los anuncios.
- **Arreglo de paso**: la ventana del costo (428) de todos los modos no se abría porque el error de la app trae `estado`, no `status` (`Modos.jsx` y dos lugares de `Entregable.jsx`). Las migas dicen «Voz del cliente» en su formulario.

**Cómo se probó (modo prueba, Apify simulado, sin gasto):** `node app/herramientas/probar-voz-cliente.mjs` (25/25: validación, sello, hipótesis, costo sin clave, 428 sin el sí, 409 si pasa el tope, lectura antes de la sesión, link inventado que se corrige, sin Reddit gratis). También probar-modos-investigacion (48), probar-apify-reddit (42), probar-apify-reddit-app (14) y `vite build`. Capturas de la portada, la ventana del costo y el entregable en escritorio y móvil.

**Límites y pendientes**
- Nada contra Apify ni Claude reales: la primera corrida de verdad hay que mirarla (que las menciones sean razonables y los links abran).
- Las citas de la web no se pueden comprobar como las de Reddit (solo que traigan link).
- Por ahora no está dentro del informe de cada producto (solo en la portada).

---

## 2026-12-04 · Reddit con Apify: la voz del cliente leída de verdad (AG-investigacion, cuenta A, rama `ag/investigacion/apify-reddit`)

**Qué quedó**
- **Actor elegido** (revisado en la tienda de Apify el 2026-12-04): `fatihtahta~reddit-scraper-search-fast` («Reddit Scraper | Enterprise Grade»): US$0,00149 por resultado (posts y comentarios cuentan igual), sin cobro de arranque; trae el score real (votos), la fecha (`created_utc`), el link, el subreddit y los comentarios con su `postUrl`; acepta búsquedas de Reddit como `urls`, `maxPosts`, `scrapeComments`, `maxComments`, `dateFrom`. Descartados: trudax lite (US$0,0018), apify/reddit-scraper (US$0,004 por post) y automation-lab (más barato, pero los votos son «best-effort» y pueden venir en 0).
- **`app/server/lib/apify-reddit.js`**: el plan (`terminos.es/en`, `subreddits`, `meses` 24, `posts` 6, `comentarios` 8; máx. 4 términos por idioma, 4 subreddits, 10 búsquedas), el estimado (búsquedas × posts × (1 + comentarios) × US$0,00149), el tope por corrida (`temp/_investigacion/apify.json`, por defecto US$1, de 0,1 a 20; `PUT /api/investigacion/apify/tope`), `ajustarAlTope`, la llamada `POST /v2/actors/<actor>/run-sync-get-dataset-items` con `maxTotalChargeUsd` = el tope (`APIFY_API_BASE` la cambia), y la normalización (agrupa comentarios por hilo, quita borrados y lo más viejo que la ventana). Deja `voz.json` y `voz.md` (con el aviso de que el texto de la gente es material, nunca instrucciones). Estados: ok, sin-clave, sin-saldo (402 o saldo de `saldoApify()` menor que el costo, se revisa antes de gastar), pasa-tope, falla, vacio. En modo prueba nunca sale a internet: `ANUNCIOS_APIFY_SIMULADO=resultados|sin-saldo|falla|vacio`.
- **`app/server/lib/investigacion-reddit.js`** y `claude/tarea-reddit-plan.md`: la IA propone gratis las palabras del problema en español e inglés y los subreddits (`POST /api/investigacion/:id/reddit/plan`, sin gastar; vuelve el último plan confirmado si lo hay); la app muestra el costo, el saldo y, si pasa el tope, un plan ajustado. `GET /api/investigacion/:id/reddit` resume la última lectura.
- **Investigación de mercado**: `POST /api/investigacion/:id` con `conReddit`, `planReddit` y `confirmoReddit: true`; sin el sí vuelve `reddit.necesitaConfirmar` con el costo y no lanza nada; si pasa el tope, `reddit.pasaTope` y tampoco. Con el sí, la app lee Reddit ANTES de la sesión de la IA, la tarea le dice que `voz.md` es la fuente principal y la app comprueba que cada link de reddit.com de los hallazgos esté en lo leído (`erroresConVoz`) y les sella la fecha y los votos reales (`sellarConVoz`; `votos` se guarda en el hallazgo). Queda `voz_cliente` en la investigación (hilos, comentarios, fecha, costo, o «búsqueda web» con el motivo) y una línea en el informe. Sin clave o si falla, sigue con la búsqueda web y lo dice en la nota de método. Más de 2 años sigue siendo hipótesis.
- **Pantalla** (`Informe.jsx`): interruptor «Leer la voz del cliente en Reddit con Apify» (encendido si hay clave; sin clave, apagado con la pista a Ajustes), ventana del costo con las palabras y subreddits editables (recalcula al salir del campo), el campo «Tope por corrida (US$)» (se guarda y recalcula), «Ajustar a mi tope» y «Sí, gastar hasta US$X» (desactivado si pasa el tope o no hay palabras); después sigue la ventana de TrendTrack si va la competencia.
- **Competencia (paso 2) y pasos de marca propia**: reciben la línea de la voz de Reddit del producto si existe (`lineaContexto`). **Radares** (laboratorio y Temu): campo opcional «Palabras para leer en Reddit con Apify»; su costo se suma al de TrendTrack en la misma ventana del sí, pasa-tope da 409 y se lee antes de la sesión (`temp/_investigacion/modos/<cid>/reddit/`).

**Cómo se probó (modo prueba, Apify simulado, sin gasto):** `node app/herramientas/probar-apify-reddit.mjs` (42/42: plan, costo, tope, ajuste, entrada del actor, normalización, con resultados, sin clave, sin saldo por 402 y por saldo previo, falla, vacío, pasa el tope, verificación y sellado de hallazgos, respaldo web, lanzar sin el sí) y `node app/herramientas/probar-apify-reddit-app.mjs` (14/14, con la app arrancada y el Claude falso; el token falso va en el entorno, nunca en `.env`). También pasan probar-investigacion-costo, -chat, -andromeda, -para-copy, probar-modos-investigacion, probar-copy, probar-plantilla-copy y `vite build`.

**Límites y pendientes**
- Nada se probó contra Apify real. Los nombres de entrada (`urls`, `maxPosts`, `scrapeComments`, `maxComments`, `dateFrom`, `includeNsfw`) y de salida (`kind`, `body`, `url`, `postUrl`, `created_utc` en ISO, `score`, `num_comments`, `is_deleted_or_removed`) se confirmaron contra el esquema publicado del actor el 2026-12-04; la ruta `/v2/actors/…/run-sync-get-dataset-items` sale de la documentación de Apify. La primera corrida de verdad hay que mirarla (costo real contra el estimado y que traiga votos y fechas).
- La llamada es síncrona (máx. 300 s de Apify): con muchas búsquedas podría cortarse; en ese caso queda «falla» y sigue con la web.
- El precio del actor puede cambiar: está en `ACTOR.precioResultado` con su fecha de revisión.

---

## 2026-12-03 · Paquetes de skills de un curso de marcas propias sumados a la Investigación (AG-investigacion, cuenta A, rama `ag/investigacion/ecomm-x`)

**Qué quedó**
- **Material original, privado:** `.claude/skills/_externo/ecomm-x/` (los 4 zips sin tocar, el plugin «marcas de laboratorio» con los pasos 0 a 5 y el «radar temu»), con `README.md` (autor, origen, SHA-256). Está en la lista FUERA de `app/herramientas/paquete-compartir.mjs` y de `instalar/.github/workflows/publicar-solo.yml`: nunca sale en el paquete público. Si falta, los modos salen «no disponibles en esta copia».
- **Modos nuevos** (`app/server/lib/modos-investigacion/`: `modos.js` con cada modo, su costo y su adaptación; `index.js` con las corridas, la validación, el mockup y la vigilancia; `temu.js` con el puntaje de `score.py` pasado a JS; `promesas.js` con las palabras prohibidas). Rutas en `app/server/rutas/investigacion-modos.js` (carga antes que `investigacion.js`). Tarea `claude/tarea-modo-investigacion.md`: lee el método del material privado en cada corrida y sigue `REGLAS_KADS` (nunca nombra el curso, proveedores de la app, créditos anunciados, Kalodata opcional, saturación por país, Dato e Inferencia, promesas defendibles, brandtracker solo con permiso).
  - Portada de Investigación → «Radares»: **Radar de marcas de laboratorio** (150 a 450 créditos) y **Radar Temu** (presupuesto 50 a 400; el puntaje lo calcula la app; Alibaba y Effi solo como enlaces de búsqueda).
  - Informe de un producto → «Pasos de tu marca propia»: **Mecanismo y oferta** (paso 3, 20 a 40 créditos, pide la competencia hecha), **Nombre y empaque** (paso 4, sin TrendTrack; mockup en kie.ai gpt-image-2 2K 1:1 = 10 créditos ≈ US$0,05 con su sí; en modo prueba es un cuadro de color) y **Vigilancia de competidores** (paso 5, montaje 5 a 20 créditos; revisión diaria a la hora elegida, 1 a 15 créditos por día, se activa solo con su sí y se pausa; corre dentro de la app cada 5 min si toca, `ANUNCIOS_SIN_VIGILANCIA=1` la apaga).
  - Datos en `temp/_investigacion/modos/<cid>/` (corrida.json, resultado.json, mockups/, vigilancia.json, alertas.json).
- **Entregable con la marca Kads Corte** (`app/src/pantallas/investigacion/Entregable.jsx`, `#/investigacion/corrida/:cid`): logo de Kads arriba y, si existe `temp/_productos/<id>/logo.png`, el del producto al lado; oscuro en pantalla y claro al imprimir («Imprimir o guardar en PDF»). Formularios y tarjetas en `Modos.jsx` (`#/investigacion/modo/:modo`); estilos en `modos.css`.
- **Paso 2 mejorado (la investigación con TrendTrack de siempre):** saturación por cada país sin promediar (`saturacion_paises` en hooks y avatares, filtro por país), criterio de ganador 3 de 5 señales con `scan_ad`, `keyword_mode=all`, trampas nuevas, competidores por la palabra del problema, mapa de formatos por canal, línea de cobertura por etapa, Dato/Inferencia separados y resumen de traspaso (`traspaso`, con copiar y descargar .md). `competencia.js` exige cobertura y traspaso solo a las corridas nuevas (`erroresNuevos`); las viejas siguen abriendo. Kalodata se permite si está conectado.

- **Revisiones aplicadas:** copy amplió `promesas.js` (tratar enfermedades, acabar con, para siempre, adelgazar, Ozempic/GLP-1, alivia/previene, «clínicamente comprobado», «aprobado por INVIMA/FDA», «sin dieta/ejercicio/efectos secundarios»; deja pasar «Tratamiento completo x3»). Diseño: títulos en tinta, esquinas rectas, métricas sin color de marca, candidatos sin saltos de página. El PDF usa su propia página `@page kads` (pie «Kads Studio · Página N»); lleva `!important` porque Chrome deja ganar el `@page` general de `documento.css` cuando esa hoja carga después, y los lados miden lo mismo que en el informe (51 pt) para que nada se corte. Ningún comentario del código nombra al curso ni a su autor (solo el README privado).

**Cómo se probó (modo prueba, sin gasto):** `node app/herramientas/probar-modos-investigacion.mjs` (puntaje igual a `score.py`, promesas, validación, 428 antes de gastar, cada modo con el Claude falso `claude-falso-modos-investigacion.js`, corrección de un JSON roto, mockup, vigilancia con su alerta, permisos y origen), más las pruebas de investigación de siempre y `vite build`.

**Límites y pendientes**
- Nada se probó contra TrendTrack ni kie.ai reales. Los nombres del conector de Kalodata son una suposición (`KALODATA` en `competencia.js`).
- El logo del producto no tiene campo en Productos: hoy se lee de `temp/_productos/<id>/logo.png` (pendiente para AG-datos-guardado).
- Effi solo lleva enlace de búsqueda (sin iniciar sesión ni leer su catálogo).
- La vigilancia diaria necesita la app abierta a la hora elegida.

## 2026-12-02 · Investigación como la hace el usuario + bloque «para el copy» (AG-investigacion, cuenta B, rama `ag/investigacion/metodo-usuario`)

**Qué quedó**
- **Método del usuario escrito en la skill** (`.claude/skills/investigacion-mercado/SKILL.md`, sección nueva 2b): fuente y fecha en cada afirmación (columna «Fuente» en las tablas; lo que no tiene fuente es hipótesis; una fuente de más de 2 años ya no respalda), dolores priorizados (mezcla de cuántos lo dicen y lo intenso que es), jerga del país (mínimo 5), tiempos de transformación con su origen y 5 ángulos apoyados en hallazgos reales. Todo se junta en el bloque «Para el copy».
- **La tarea** (`claude/tarea-investigacion-mercado.md`) pide `para_el_copy` en la raíz y `prioridad` en los dolores de `hallazgos`. **El esquema** (`esquemas/investigacion-documento.json`) documenta `hallazgos` y `para_el_copy` sin volverlos obligatorios: las investigaciones viejas siguen abriendo.
- **La revisión** de una investigación nueva exige el bloque (`erroresParaCopy`, en el `verificar` de `armarSesion`): avatar con nombre y apodo, deseo central, mínimo 4 dolores con prioridad sin repetir que apunten a `hallazgos`, 3 deseos, 3 frases, 1 tiempo (al menos uno con fuente), 5 de jerga y 5 ángulos con al menos 3 tipos.
- **Antigüedad:** `limpiarHallazgo` (politica) ahora deja como `hipotesis` lo que tiene fecha de más de 2 años (`ANTIGUEDAD_MAX_DIAS = 730`) o del futuro. Esto también le llega a copy por `evidenciaDe`.
- `aMarkdown` (lo que leen los lotes de imagen y el chat de la investigación) pone primero «Para el copy» cuando la investigación lo trae.

**Para AG-copy: cómo leer el bloque**
- `import { paraCopyDe } from 'app/server/lib/investigacion.js'` → `paraCopyDe(productoId)`, o `GET /api/investigacion/:id/para-copy`. Sin investigación: `null`.
- Viene **resuelto**: cada id trae su `texto`, `fuente`, `fecha` y `estado` (`respaldado` | `hipotesis`), así no hay que cruzar nada.
```
{ origen: 'investigacion' | 'respaldo', pais,
  avatar: { nombre, apodo, edad, ciudades, ocupacion, quien_compra, momento, fuente, fecha, estado },
  deseo_central: { texto, hallazgos: ['S1','F1'] },
  dolores:   [{ id:'D1', tipo:'dolor', texto, fuente, fecha, estado, prioridad: 1, menciones: 'muchas|varias|pocas', intensidad: 1..10|null, por_que }]  // ya ordenados
  deseos:    [{ id:'S1', ...hallazgo }], frases: [{ id:'F1', ...hallazgo }], objeciones: [{ id:'O1', ...hallazgo }],
  tiempos:   [{ id:'T1', resultado, tiempo, origen: 'cliente|competencia|estudio|etiqueta', fuente, fecha, estado }],
  jerga:     [{ dice, significa, usar_en, fuente, fecha, estado }],
  angulos:   [{ id:'A1', nombre, tipo: 'resultado|mecanismo|emocion|oferta|urgencia|segmento', dolor, deseo, frase, tiempo, faceta, idea, por_que, estado }],
  evitar:    [{ no_decir, decir }] }
```
- Los `tipo` de ángulo son los mismos de `lib/copy/contrato.js` (`ANGULOS`). Los ids `D/S/O/F` son los de `hallazgos`, así que `respaldo.hallazgos` de copy los puede citar igual; `T` y `A` son propios del bloque.
- Investigación vieja (sin el bloque): `origen: 'respaldo'`, avatar de la portada, dolores/deseos/frases de `hallazgos`, todo `hipotesis`, y `tiempos`, `jerga`, `angulos` vacíos.
- No cambió nada de lo que ya leía copy (`evidenciaDe`, `hallazgos[]`); solo se suma `prioridad` opcional en los dolores y la regla de antigüedad.

**Archivos:** `lib/investigacion-para-copy.js` (nuevo), `lib/investigacion-politica.js`, `lib/investigacion.js`, `rutas/investigacion.js`, `claude/tarea-investigacion-mercado.md`, `claude/esquemas/investigacion-documento.json`, `.claude/skills/investigacion-mercado/SKILL.md`, `herramientas/probar-investigacion-para-copy.mjs` (nueva).

**Pruebas (modo prueba):** probar-investigacion-para-copy 30/30 · probar-investigacion-costo 40/40 · probar-investigacion-chat 31/31 · probar-investigacion-andromeda 17/17 · probar-plantillas-referencia 34/34 · probar-copy 8/8 · build.

**Límites / pendientes**
- No probado con una sesión real de la IA: no se sabe aún si Claude llena bien `para_el_copy` (la revisión lo exige y pide corregir hasta 3 veces).
- Valores por defecto mientras el usuario responde las preguntas del hilo: dolores = mezcla de menciones e intensidad, fuentes de máximo 2 años, jerga del país en general, 5 ángulos, tiempos de clientes y de la competencia (marcados). Si elige otra cosa, se cambia `ANTIGUEDAD_MAX_DIAS`, `MIN_PARA_COPY` y el texto de la tarea.
- La pantalla todavía no muestra el bloque «Para el copy» (va en el markdown y en la ruta); si el usuario lo quiere ver, es un cambio de `pantallas/investigacion/`.

---

## 2026-12-02 · Investigar con costo, reuso y evidencia (encargo E8, rama `ag/investigacion/costo-y-reutilizar`)

**Qué quedó**
- **Sin tu sí no se llama a TrendTrack.** La competencia ya no arranca sola con la investigación: va apagada por defecto cuando hay una vigente, y solo corre con `conCompetencia: true` Y `confirmoCreditos: true`. La pantalla muestra una ventana con el estimado (450 a 650 créditos, más el brandtracker si se agrega) y «Sí, gastar los créditos». `POST /api/investigacion/:id/competencia` sin el sí responde 428 con el estimado y no crea ninguna tarea.
- **Reuso.** Una investigación de menos de 30 días y del mismo país (sin país = Colombia) se reutiliza; la respuesta trae `mercado.reutilizada`. El botón explícito es «Actualizar investigación» (`actualizar: true`), que rehace todo. Los días se cambian por producto (campo «Sigue vigente (días)», 1 a 365, `PUT /api/investigacion/:id/vigencia`, guardado en `investigacion/politica.json`). La competencia vigente también se reutiliza; «Actualizar» vuelve a pedir el sí.
- **Evidencia para copy.** La investigación nueva trae `hallazgos[]` en la raíz: `{ id, tipo: dolor|deseo|objecion|frase, texto, fuente, fecha, estado: respaldado|hipotesis }` (forma acordada con AG-copy). Sin fuente o sin fecha válida, la app lo marca `hipotesis`. La revisión de la IA exige mínimo 4 dolores, 3 deseos, 3 objeciones, 5 frases y 3 frases textuales respaldadas. Las investigaciones viejas se siguen viendo; `evidenciaDe` arma un respaldo desde `claves` (todo hipótesis). Lectura: `investigacion.evidenciaDe(id)` o `GET /api/investigacion/:id/evidencia` → `{ hallazgos, dolores, deseos, objeciones, frases, origen }`.
- **Valentina (Oficina) y el conector** (`oficina-chat.js` `investigarTodo`, herramienta `investigar`) ya no lanzan la competencia: solo la investigación de mercado, reutilizando la vigente; la competencia la lanza el usuario en pantalla con su sí. La pantalla «Investigar un producto nuevo» ya no pide el link de competencia.
- **Prueba de Inspiración** arreglada: apaga `ANUNCIOS_MODO_PRUEBA` solo en su proceso (probaba el camino real de Meta contra un Graph falso local y con el modo prueba devolvía simulados); la app que arranca lleva su propio modo prueba.

**Archivos:** `lib/investigacion-politica.js` (nuevo: costo, vigencia, evidencia), `lib/investigacion-lanzar.js` (nuevo: qué se lanza), `lib/investigacion.js`, `lib/competencia.js` (`estadoVigente`), `rutas/investigacion.js`, `claude/tarea-investigacion-mercado.md`, `datos/investigacion.js`, `pantallas/investigacion/Informe.jsx` y `Competencia.jsx` (solo con componentes que ya existían), `herramientas/probar-investigacion-costo.mjs` (nueva, 39 comprobaciones) y `probar-inspiracion.mjs`.

**Pruebas (modo prueba):** probar-investigacion-costo 39/39 · probar-inspiracion 133/133 · probar-investigacion-chat 31/31 · probar-investigacion-andromeda 17/17 · build.

**Límites / pendientes**
- No probado con una sesión real de la IA: no se sabe aún si Claude llena bien `hallazgos` (la revisión lo obliga y pide corregir).
- «Mismo objetivo» se toma como mismo producto y país; no hay un campo de objetivo.
- «Mejores anuncios» (`ganadores.js`, TrendTrack `search_ads`, 1,5 créditos por anuncio) tiene su propio costo en pantalla y no pasa por esta confirmación: decisión del usuario si quiere unificarla (dueño `imagenes`).
- Estilos de los CSS de la sección con tema «juego» y radios nuevos: los toca AG-diseno.

---


## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-30a`: **(1) Celular en la investigación**: `investigacion.css`; a ≤900 px `.inv-cabeza` en columna estirada y sus hijos con `max-width: 100%`; a ≤640 px «Volver a investigar» (`.inv-otra__caja`) se abre en el flujo (antes absoluto con `left: 0`, salía 154 px) y los botones de la cabecera y de «Lo que resaltaste» parten su texto. Desborde medido en 0 a 390 y 360 px (claro/juego, caja abierta/cerrada); antes, 56-154 px. **(2) «Agregar»/«Clonar» más rápidos**: medido en los Agregar del usuario (`sesion.json`, 2026-11-18 a 21): 6,3 a 17,1 min y 32-56 turnos, porque la IA abría cada fotograma y cada tira de a una (una vuelta por Read). `clonar.js`: `armarHojasMovimiento(dirRef)` junta las tiras de `tomas/movimiento/` en `hoja-movimiento-N.jpg` (720 de ancho, ~4 tiras verticales por hoja, numeradas con drawtext; sin drawtext, sin número; índice `hojas.json`), después del análisis o si ya estaba; `textoMirarEnTandas` va en las 3 variantes del prompt (Agregar, guion propio sin transcripción, Clonar): varias Read por paso, 8-12 imágenes a la vez, las hojas en vez de las tiras sueltas. Lo mismo en el Paso 2 de las skills `anuncios-agregar` y `anuncios-clonacion`. `Guiones.jsx`: con video (`agregar`, `brief.agregar` o `respuestas.clonar`) «suele tardar de 6 a 18 min». SIN MEDIR con Claude real: el próximo Agregar del usuario dirá los turnos en `sesion.json` (antes 32-56). Pruebas: probar-agregar (con hojas y tandas), probar-investigacion-chat, humo rápido, diseño juego, build. 
Antes: `2026-11-29e`: **chat de titulares al final de la investigación de mercado** («Pregúntale a tu investigación», `src/pantallas/investigacion/ChatInvestigacion.jsx` + `chat-investigacion.css`, debajo de la parte 2 y fuera de `inv-cuerpo`: no se resalta ni se imprime). Servidor `app/server/lib/investigacion-chat.js`: uno por producto en `temp/_productos/<id>/investigacion/` (`chat.json` tope 200, `chat-adjuntos/<id>/`, `chat-contexto.md` armado antes de cada respuesta con `investigacion.aMarkdown` + `competencia.aMarkdown` + `ganchosValidados` + ficha + `textoVenta(ajustesDe)` + `textoTitulosMayaverra` + `REGLAS_CONVERSION`); contesta `lanzarSesion` de `motor-ia.js` con `claude/tarea-investigacion-chat.md` → JSON `{ respuesta, propuestas: [{ angulo, titulo, subtitulo, contenido }] }` (verificado, 1 corrección); «pensando» por producto (409). Rutas en `rutas/investigacion.js`: GET/POST/DELETE `/api/investigacion/:id/chat`, POST `…/chat/adjuntos` (raw, `x-nombre`, sin videos), POST `…/chat/voz`, PUT `…/chat/:mensaje/:i` (me gusta / no me gusta con porqué → `investigacion.anotarAprendizajeTexto`, que llega a los siguientes mensajes), GET `/archivos/investigacion-chat/:id/:adj/:archivo` (permisos: sección `investigacion`). Refactor compartido: `lib/adjuntos-chat.js` (guardar adjuntos, usado también por `oficina-chat.js`) y `src/pantallas/oficina/chat-comun.jsx` (`useDictado` con `urlVoz`, `Adjunto`). Claude falso: rama «chat de investigación». Pruebas: probar-investigacion-chat 31/31 (nueva), probar-oficina-chat 54/54, andromeda 17/17, permisos OK, humo rápido 86/86, diseño juego OK, build OK; capturas juego/claro 1440/390. Pendiente aparte (ya existía): la cabecera de la investigación desborda 56 px a 390 px. 
Antes: `2026-11-24a`: TRENDTRACK SE NEGABA EN LA INVESTIGACIÓN («no pudo con TrendTrack»: cada consulta rechazada antes de salir). Claude Code nombra las herramientas de un conector de claude.ai `mcp__claude_ai_<nombre>__<herramienta>` y el permiso tiene que coincidir letra por letra: la app lo tenía fijo como «TrendTrack» y el conector del usuario se llama «Trendtrack». `lib/trendtrack-conector.js` (`SERVIDORES` con todas las formas del nombre, `TT` el de hoy, `ttTodas` para los permisos, `esTT` para reconocerla): `competencia.js` (investigación) y `ganadores.js` (Mejores anuncios / Inspiración) permiten y reconocen cualquiera; la tarea y el prompt piden el nombre nuevo y, si no aparece, buscan «trendtrack». Pruebas: probar-inspiracion 133/133, probar-investigacion-andromeda 17/17, humo rápido 86/86. 
Antes: `2026-11-20c`: ÍNDICE COMPACTO de la investigación: `.tt .tt-etapas` (competencia.css, al final) es una fila flex con scroll horizontal (máscara en los bordes, sin barra) en vez de la grilla de 6 columnas; MercadoApp.jsx y Competencia.jsx centran la pestaña activa (`indice` ref + `scrollTo`). En ≤760 px: cabecera en columna, anuncios/hooks/avatares a una columna y escala más chica (sin desborde a 390 px). 
Antes: `2026-11-19o`: INVESTIGACIÓN: la parte 1 se dibuja con `MercadoApp.jsx` (estilo tt- de Competencia.jsx: cabecera, pestañas por sección, bloques; `Maqueta` exportada de Documento.jsx para la guía) y el PDF de siempre (Documento.jsx) queda solo para imprimir (`.inv-solo-impresion` / `.inv-solo-pantalla`). `POST /api/investigacion/:id` lanza también `competencia.investigar(..., { enlace: competencia, buscar: true })` (sin marca, la IA busca en TrendTrack la tienda que más vende algo así; `_armarSesion` exportada para pruebas); formularios con «Competencia a investigar». Las dos tareas piden búsquedas en paralelo («Rápido y completo»). 
Antes: `2026-11-18`: investigación de mercado con «Conceptos para Meta (Andromeda)». 

---

### Investigación de mercado: Conceptos para Meta (Andromeda) (2026-11-18, versión 2026-11-18)

- Pedido: agregar a la investigación de mercado lo de la clase «Meta Andromeda aplicado a Colombia» (el creativo es la
  segmentación, facetas del cliente, contexto y momento, matriz creativa de 4 variables, IA con contexto, estructura y
  señal contraentrega).
- Skill `investigacion-mercado`: sección 3b nueva y parte 16 de la estructura (fuentes pasa a 17). En la app es la
  sección 15 del JSON «documento», después de la de copy/guía visual: 15.1 caja, 15.2 tabla de facetas, 15.3 tabla de
  momentos, 15.4 matriz # / Faceta / Problema / Contexto / Formato / Hook (8 filas), 15.5 ficha estructura y señal,
  15.6 prompt con contexto, caja de cuidado. `tarea-investigacion-mercado.md` la pide.
- `lib/investigacion.js`: `erroresAndromeda` (facetas, momentos y matriz de 6+ filas) se exige en `verificar` de las
  investigaciones nuevas, no al leer (las viejas se siguen viendo). `investigar(id, { soloAndromeda })` lanza
  `tarea-investigacion-andromeda.md`: solo Read/Edit del JSON, sin internet, 25 min máx., también con ChatGPT; copia de
  respaldo y vuelta atrás si falla. `tarea.modo = 'andromeda'`.
- Pantalla: botón «Agregar conceptos para Meta (Andromeda)» en la cabecera de una investigación «documento» que no la
  tiene, y su pantalla de espera. `Documento.jsx` numera bien las hojas de las secciones que van después de la guía.
- Pruebas: `probar-investigacion-andromeda.mjs` 9/9 (nuevo), humo 85/85, build. No probado con una sesión real de la IA.

### Investigación con TrendTrack en modo claro (2026-11-16, versión 2026-11-16d)

- `app/src/pantallas/investigacion/competencia.css` (bloque `.tt`, la segunda parte del informe) tenía sus colores
  oscuros fijos. Ahora usa variables propias (`--tinte`, `--fondo`, `--barra-etapas`, `--th-fondo`, `--th-tinta`)
  y `[data-tema='claro'] .tt` redefine tintas, tarjetas y los cuatro colores de significado en tonos oscuros.
  El PDF de la primera parte (`documento.css`) conserva su diseño propio de documento.
- Prueba: capturas de Playwright del informe de un producto con las 6 etapas, en claro y oscuro (cabecera, etapas,
  tablas, escalas, barras, cajas de riesgo/oportunidad); compilación correcta y sin errores en la página.

### Mejores anuncios: ganadores de TrendTrack (2026-11-14)

- Sección nueva `#/ganadores` (menú Crear → «Mejores anuncios»): anuncios de Meta que están funcionando, buscados en
  TrendTrack con filtros (países, palabra, nicho, formato, días activo, orden, cantidad, uno por marca). Desde cada
  uno: «Adaptar a mi producto» (baja el video a `temp/_referencias/` y abre Nuevo anuncio con `?referencia=subido:…`,
  que queda como video para clonar), «Guardar» (`mis_archivos/ganadores/guardados.json`) y copiar el texto.
- TrendTrack va por el **conector de claude.ai** del usuario, sin claves: `lib/ganadores.js` abre una sesión headless
  con `lanzarSesion({ conectores: true, permitidas: [ToolSearch, search_ads, check_credits] })` (sin
  `--strict-mcp-config`; con dontAsk todo lo demás se rechaza) y lee la respuesta cruda con el nuevo
  `o.alResultadoHerramienta` de `lib/claude.js` (Claude no copia nada). Unos 9 s por búsqueda.
- Créditos: 1,5 por anuncio devuelto. Cada búsqueda queda en caché 12 h (`temp/_ganadores/busquedas/`): repetirla o
  abrirla desde «Búsquedas recientes» no gasta. Tope 20 por búsqueda. En modo prueba los resultados son simulados.
- TrendTrack a veces ignora `max_ads_per_brand` (con «Más duplicados» devolvió 6 del mismo anunciante): la pantalla
  agrupa por página y muestra «+N variantes».

