# Contexto · Video creativo

Dueño: `video-creativo`. Alcance: Nuevo anuncio, estilos, subestilos, guiones, Agregar, Clonar, Cambiar producto y Sketch.
Lo escribe solo el chat AG-video-creativo. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## 2026-12-04 · La Fábrica decide con el método de Juan Diego (reglas 12-14 de Kaleth) (AG-video-creativo, rama `ag/video-creativo/fabrica-metodo-jd`)

- **Lectura de 2 días (K2)**: con el contrato v2 de `resumenParaFabrica` (AG-sep, rama `ag/sep/metodo-jd`) decide `lectura.v2` (los 2 días completos desde el último cambio); 3, 5 y 14 días quedan como contexto en la tabla (la columna que decide va resaltada). Lo que no tiene sus 2 días (`lectura.completa: false` o `decision.tipo: 'esperando'`) espera: no se decide con él ni con su fatiga. K13 (carritos sin compras) también va en 2 días + 14. Sin la versión 2 (modo anterior del S.E.P) decide como antes, con 5 y 14 días.
- **Ganador** = `decision.tipo` en escalar (modo anterior), escalar-vertical, escalar-horizontal o cost-cap. **K18** (dos familias del S.E.P): `familias.problema` creativo (o `renovar`) → la Fábrica propone creativos nuevos; oferta (o `revisar-oferta`) → aviso de revisar landing, combo o precio, sin gasto.
- **Escalar horizontal (A1)**: viene por producto en `producto.horizontal.conjuntos[].avatar` (o del botón «Pedir a la Fábrica» del S.E.P: `#/fabrica?producto=…&pedido=horizontal&avatar=…`, `POST /api/fabrica/:id/plan { pedido }`). El plan arma 3 videos nuevos por público (TOFU, MOFU y BOFU, cada público en su conjunto, segmentación amplia), hasta 2 públicos con 8 creativos. La Fábrica le pasa al S.E.P los públicos de la investigación (`avatares`: el avatar y los ángulos de tipo segmento).
- **K15 (regla 12)**: variar un ganador = re-envasar primero (`destinoDeReenvase`: UGC y realistas → animado; drama → podcast; animado → UGC); escalar después y cambiar solo el gancho de último.
- **K16 (regla 13) reemplazo listo**: la Fábrica guarda el día en que vio cada ganador (`ganadoresVistos`) y cuenta como variación lo que produjo con reciclar, escalar o Más ganchos desde ese día (`producidas[].accion`). Sin variación: aviso «hazle una variación antes de que su frecuencia pase 2,5 (va en X)» o «ya pasó», el plan pone el re-envase primero y la revisión diaria lo avisa cuando aparece (también la primera vez) y otra vez si pasa la fatiga sin él.
- **K17 (regla 14) Clonar**: `textoConservarDelOriginal` en `lib/clonar.js` y Paso 6 de `anuncios-clonacion/SKILL.md`: la misma velocidad (`palabras_por_segundo` del ADN; con narrador `voz.ajustes.speed`, que el motor ya manda a ElevenLabs) y entonación, una referencia por escena (`{ id: "escena-NN", tipo: "escena", archivo: "referencia/tomas/toma-NN.jpg" }` en `referencias`, solo encuadre, pose, luz y lugar) y el avatar con rasgos del país de venta (ficha del producto; si no, Colombia). No hizo falta tocar el motor.
- **Pruebas** (modo prueba): `node app/herramientas/probar-fabrica.mjs` 99/99 (las de antes y los casos nuevos: 2 días, modo anterior, esperando, creativo, oferta, ganador escalar-vertical, K15, K16 en el plan y en la revisión diaria, horizontal por producto y por pedido, Clonar).
- **Límites**: con los simulados propios de `fabrica/meta.js` (los campos del contrato que confirmó AG-sep); falta probarlo con su rama ya fusionada. La variación de K16 solo cuenta lo que se produjo desde la Fábrica (no una variación hecha a mano desde la entrega del anuncio). El ajuste de voz con `speed` aplica a narradores de ElevenLabs; en voces que salen del clip el ritmo va escrito en el prompt.

---

## 2026-12-04 · La Fábrica: el plan semanal de creativos con las reglas de Juan Diego (AG-video-creativo, rama `ag/video-creativo/fabrica`)

- **Qué hace**: menú Resultados → «Fábrica» (después de Meta Ads; solo el dueño la ve, `/fabrica` no está en `SECCIONES`). Por producto lee: si es nuevo o ya vende, días y frecuencia de cada anuncio, compras, CPA, CTR, conversión y compras por carrito en 3, 5 y 14 días (de `resumenParaFabrica` de AG-sep en `lib/sep-ventanas.js`, #328; solo lectura, nada escribe en Meta), el nivel de sofisticación de la investigación y los formatos ya hechos. Decide la situación (S1 nuevo o sin ventas, S2 te ven pero no te creen, S3 muchos carritos pocas compras, S4 se cansa, S5 temporada de oferta, o «vende estable»), la mezcla TOFU/MOFU/BOFU, la fatiga y si toca ganchos nuevos, formato nuevo o reciclar el ganador. Arma el plan de la semana (K4: 8 creativos, tope US$25) con estilo de la app, ángulo, gancho, avatar, costo, porqué y el código de la regla que se toca para ver su cita.
- **Reglas**: las 20 de Juan Diego en `.claude/skills/_externo/ecomm-x/sistema-creativo/reglas-fabrica.json` (marcado aprobado, cada `falta_definir` con `respondida: K#`) y las de Kaleth K1-K14 aparte, editables en `#/fabrica/ajustes` (`temp/_fabrica/ajustes.json`). K13 (menos de 1 compra por 3 carritos en 5 y 14 días → S3) y K14 («vende estable» 50/30/20 reciclando el ganador) los eligió Kaleth el 2026-12-04 (opción A de cada tarjeta). K11 (virales o genéricos) sigue pendiente. Bloqueos: sin investigación no arranca y propone hacerla (K8); nivel 4 de sofisticación avisa «revisa el producto» sin gasto (F4/K12); sin campañas elegidas pide elegirlas, sugeridas por el nombre (K7).
- **Producir**: por recomendación o el plan entero; siempre muestra el costo y pide el sí (`confirmo` + `costoVisto`; 428 si falta o cambió el costo; 409 si ya se produjo). Reutiliza `crearAnuncio`, `crearSketch`, `escalarAnuncio` (Escalar ganador), `pedirGanchos` (Más ganchos) y `editarAnuncio` con otro estilo (reciclar, sin detener el original). Los estáticos abren `#/imagenes/nuevo?producto&angulo&cantidad&fabrica`; un estilo con ajustes obligatorios abre Nuevo anuncio para completarlos.
- **Revisión diaria** (`lib/fabrica/revision-diaria.js`): a los 60 s del arranque y luego cada hora mira si pasaron 24 h; avisa con una notificación («Ver en la Fábrica») solo si hay fatiga nueva, un ganador nuevo o cambia la situación. `FABRICA_SIN_REVISION=1` la apaga. `notificar()` nuevo en `lib/notificaciones.js` y el botón de la notificación usa `n.boton`.
- **Archivos**: `app/server/lib/fabrica/` (reglas, meta, datos, diagnostico, costos, plan, producir, revision-diaria, index), `app/server/rutas/fabrica.js`, `app/src/pantallas/fabrica/` (index, Ajustes, fabrica.css), menú, rutas y `App.jsx`.
- **Pruebas** (modo prueba): `node app/herramientas/probar-fabrica.mjs` 73/73 (cada situación con datos simulados, bloqueos, plan, tope, sin el sí no crea nada, Producir con dependencias falsas, revisión diaria solo con cambios, validación de ajustes, Más ganchos con sus 2 versiones y solo sobre anuncios que lo aceptan). Capturas oscuro y claro en `/mnt/project-files/video-creativo/fabrica/`.
- **Revisión**: qa listo (arregló que Más ganchos se produce directo con el sí de la Fábrica: el aviso lo dice y el costo cuenta sus 2 versiones; y que no se propone sobre UGC o con continuidad). AG-diseno aprobado tras 5 cambios de CSS (etapas visibles en el modal, contraste AA en claro, cita sin estirar, costos sin partir, tarjeta fuera del tope legible).
- **Límites**: `fatigaDias` (K1) y `sumarIcomfly` (K9) se guardan pero todavía no se usan: la fatiga sale de la frecuencia de 7 días del S.E.P. Con datos de Meta simulados (`act_100200300`, escenarios `?escenario=s1|s2|s3|s4|ganador` solo en modo prueba); no probado con la cuenta real ni con una IA conectada. El costo de un anuncio nuevo es el promedio histórico del estilo o una referencia; el exacto sale al aprobar cada guion. Los pedidos de iComfly (K9) todavía no se suman.
- **Pendientes de otros**: AG-imagenes, `desde-fabrica.js` para que los estáticos se creen sin pasar por el formulario; AG-plataforma/datos, conectar iComfly; K11 para Kaleth.

---

## 2026-12-03 · «Escalar este video ganador» (AG-video-creativo, rama `ag/video-creativo/escalar-video`)

- **Qué hace**: en la entrega de un anuncio con guion escrito (terminado o produciéndose, incluidos los que salieron de un video subido con Clonar o Agregar), el botón «Escalar este video ganador» abre una ventana: elige de 1 a 5 variaciones, ve qué queda igual (tomas, duraciones, orden, ángulo, ritmo, estilo y cierre), qué cambia en cada una (persona · lugar · otro gancho) y el costo estimado (≈ US$ por variación × la cantidad). «Crear N variaciones» crea N anuncios nuevos del mismo producto y estilo y lleva a Mis anuncios; cada uno escribe su guion y espera la aprobación con su costo exacto, como siempre. Crear no cobra.
- **Servidor**: `escalarAnuncio` y `motivoParaNoEscalar` en `lib/anuncios-nuevos.js` (junto a recrear y editar): brief con `escalar: { de, n, total }`, sin `avatar` (la persona cambia), voz del narrador conservada solo si el estilo es de narrador, `clonar_gancho` forzado a adaptar. Si el original tiene `referencia/adn-base.json` (vino de un video subido) se copia su `referencia/` y `prepararReferencia` no la vuelve a analizar (Clonar reutilizado, sin transcribir de nuevo). La tarea del guion suma `textoEscalar` (parte del manifiesto y el guion del original; la variación i usa el i-ésimo eje de persona y lugar de `ESCALAR_PERSONAS`/`ESCALAR_LUGARES` y la fórmula i+1 de `anuncios-replicador-ganchos/SKILL.md`, la de Más ganchos) y permiso de lectura del original y de esa skill. El original guarda sus variaciones en `app/escalado.json` (no se toca su brief) y la numeración sigue.
- **Costo**: `lib/escalar-video.js` corre `produccion/estimar-costo.js` sobre el manifiesto del original con la elección de Ajustes (las variaciones todavía no generaron nada), sin claves ni red, con caché por manifiesto y elección. Rutas en `rutas/guion.js`: `GET/POST /api/anuncios/:slug/escalar`.
- **No se escalan** los cantados (musical, historias musicales y los de «Cambiar solo el audio»): su gancho es la canción (409 con el motivo).
- **Decisiones mías (no de negocio)**: un video subido que todavía no es anuncio se escala después de clonarlo (Clonar ya deja su análisis y su guion); el botón vive en la entrega, debajo de «Recrear para otro producto»; tras crear se va a Mis anuncios porque Nuevo anuncio muestra un solo anuncio por estilo.
- **Revisión**: AG-diseno pidió 3 cambios (lista «Ya escalaste: Variación 1 · 2» centrada y subrayada, espacios con tokens `--e-*`, «Cada una con otro gancho» una sola vez sobre la lista), aplicados. qa: listo; a raíz de su nota, la copia de `referencia/` ya no duplica el video original (`original.*` ni `videos/`).
- **Pruebas** (modo prueba): `probar-escalar-video.cjs` (nuevo, Playwright y API) 28/28 con capturas en oscuro y claro en `diseno/capturas/escalar-video/`; abrir-pantallas bien; probar-diseno «Todo bien»; `HUMO_FORZAR=1 prueba-humo.mjs` 250/250.
- **Límites**: no probado con una IA conectada (sin IA el guion de cada variación queda en «elige tu IA»), así que no se vio un guion escalado de verdad. El costo es un estimado del original de cero; el exacto sale al aprobar cada guion. Pendiente del usuario: aprobar las capturas antes de fusionar (flujo nuevo).

---

## 2026-12-02 · El estilo pasa a ser el paso 2 de «Anuncio de video» (AG-video-creativo, rama `ag/video-creativo/estilo-como-paso`)

- **Qué cambió (solo el orden de las pantallas; la producción no cambia)**: Nuevo anuncio va siempre 1 Tu producto → 2 Estilo → 3 Guion (los ajustes y el guion son dos páginas del paso 3; la URL sigue con `paso=estilo|ajustes|guion`). Arriba se ven 3 pasos y cada página tiene un solo botón lima para seguir (en ajustes, «Ver el guion» queda secundario si todavía está «Escribir el guion»).
- **El paso 2 es la galería de la antigua pestaña Estilos** (`nuevo/GaleriaEstilos.jsx` + `galeria-estilos.css`, prefijo `eg-`; reusa `estilos/estilos2.css`): filtros por familia, video al pasar el mouse, tocar = elegir (uno o varios), el ojo de cada tarjeta abre el detalle. En el detalle se elige el subestilo (o «Que decida la IA»): marca el estilo y deja `preguntas.subestilo`, que se ve elegido en los ajustes. Especiales: «Clonar un video» vuelve al paso 1 en modo clonar (`clonarPedido` en `Flujo`), «Continuidad» marca Estilo Pixar con la continuidad encendida, «Sketch de comedia» abre `#/sketch` y «Más ganchos» lleva a Mis anuncios. «Agregar» sigue en «Desde tu video».
- **Lo que se quitó**: la pestaña «Estilos» (`marco/PestanasSeccion.jsx`, una línea; «Nuevo anuncio» se ilumina también en `/estilos`) y la pantalla «Elige el tipo de anuncio» (`nuevo/Elegir.jsx`, que ya no se veía porque `#/nuevo` abre las carpetas). `pantallas/estilos/index.jsx` ahora solo redirige: `#/estilos[?estilo=X]` → `#/nuevo?paso=estilo[&estilo=X]`. Sin producto, `paso=estilo` abre la galería igual (para un enlace viejo): lo elegido se queda y el botón dice «Siguiente: tu producto». La ruta `/estilos` de `App.jsx` no se tocó.
- **Revisión de AG-diseno** (visto bueno): tarjetas 4:5 con el nombre en Bricolage sobre la imagen (en `etiqueta` de `MiniaturaVideo`), «Escribir el guion» en la barra fija del paso 3 (`estadoEscribir` + `Escribir enBarra`, apagado con el motivo en la nota), la línea de pasos en lime solo en los tramos hechos, «Listo» primario en el detalle y subestilos en 2 columnas.
- **Arreglos de qa**: sin producto ni anuncios, `actualizarUrl` deja `crear=1` (si no, `#/nuevo` a secas abre las carpetas y se perdía lo elegido); `respuestasDeCero` conserva `preguntas.subestilo` al crear el producto.
- **Pruebas** (modo prueba, qa: listo): `probar-estilo-como-paso.cjs` (nuevo, Playwright, producto `vitaldrops-d183`) 27/27, con los recorridos sin producto; abrir-pantallas (las de siempre + `/estilos`, `/estilos?estilo=crochet`, `/nuevo?paso=estilo`) bien; probar-diseno «Todo bien»; `HUMO_FORZAR=1 prueba-humo.mjs` 250/250. Capturas de antes y después, oscuro y claro, en `diseno/capturas/estilos-como-paso/`.
- **Límites**: no probado con una IA conectada de verdad (en modo prueba sin IA, los ajustes muestran «Conectar con Claude/ChatGPT» en lugar de «Escribir el guion»). A menos de 640 px la nota del botón de la barra se oculta (nuevo.css, de antes). No probado: crear el producto de punta a punta con el subestilo ya elegido (necesita la IA conectada). Pendiente del usuario: aprobar las capturas antes de fusionar.

---

## 2026-12-02 · Skills de entrevista y podcast recortadas (AG-video-creativo, rama `ag/video-creativo/recortar-skills`)

- **Qué cambió**: `anuncios-entrevista/SKILL.md` pasó de 148 KB a 40 KB y `anuncios-podcast/SKILL.md` de 117 KB a 40 KB. El detalle largo se movió, sin cambiarle una letra, a `apoyo/` dentro de cada skill: entrevista → `clips-y-entrega.md` (Producción de los clips, Formato de entrega, Lo que falla), `manifiesto.md` (Sección G) y `producir.md` (Lo que vale en A y en B, Si elige A/B/C); podcast → `entrega.md` (Formato de entrega, Lo que falla), `manifiesto.md` y `producir.md`. En el SKILL.md queda, en el lugar de cada parte, un aviso con la ruta completa y cuándo leerla (`<!-- movido: apoyo/… -->`), y arriba un índice de los archivos de apoyo (`<!-- añadido -->`). Los archivos siguen con CRLF, como estaban.
- **App**: `materialPropio` (`lib/anuncios-nuevos.js`) le pega a ChatGPT, en el guion y en los cambios, los `.md` de `<skill>/apoyo/` que siempre se usan (entrega/clips y manifiesto, igual que cuando estaban en el SKILL.md); `producir.md` va «a pedido». Claude ya podía leerlos (`Read(./.claude/skills/<skill>/**)`). En `familias/hablado.js`, las tareas «rechazo» y «revisar-clips» nombran también `apoyo/producir.md`, donde quedaron «Si Omni falla» y «La revisión de cada clip».
- **Prueba** (qa: listo): `node app/herramientas/probar-skills-recortadas.mjs [--guardar <dir>]` (modo prueba, no llama a ninguna IA): rearma cada skill con su SKILL.md y sus archivos de apoyo y comprueba que es byte por byte la de antes (sha1 guardado); que cada archivo de apoyo está avisado con su ruta; y arma la tarea del guion de 2 ejemplos (un podcast real, `aguaje-complex-10x-podcast-20261113-1712`, y una entrevista con el formulario lleno): la tarea es idéntica a la de antes, ChatGPT recibe los apoyos a pedido y Claude y ChatGPT pueden leerlos. 32/32; también probar-material 10/10, probar-voces-hosts 9/9, probar-permisos y skills-sync bien. No corridas aquí: prueba-humo, probar-agregar y probar-replicar (falta remotion/node_modules y la interfaz armada en el contenedor). Antes y después guardados en la carpeta del proyecto `video-creativo/recorte-skills/`.
- **Límite**: en modo prueba el guion lo escribe un Claude falso que copia una muestra, así que no dice nada de la calidad; lo que se probó es que la IA recibe exactamente las mismas instrucciones. Falta ver un guion real escrito con la skill recortada (gasta la cuenta de Claude o ChatGPT, no saldo de kie).
- **Siguiente**: si sale bien, hacer lo mismo con las otras skills grandes. El paquete para compartir y el instalador llevan los `apoyo/` solos (toman lo que está en git).

---

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-21f`: CALIDAD AL DETALLE + CARPETAS DE PRODUCTO. (1) Calidad (pedido: «imágenes de escena muy bien hechas, el diseño del producto tal cual, coherencia entre escenas, minucioso en lo visual y el audio»; el usuario eligió «Corregir sola»): en voz en off, con `brief.correccionImagenes` (los anuncios nuevos; `ANUNCIOS_SIN_CORRECCION_IMAGENES=1` lo apaga, y la prueba de humo lo apaga salvo con `HUMO_CORRECCION=1`), el paso `imagenes-y-videos` genera PRIMERO solo las imágenes, corre la revisión de la IA (`sesionDeRevision`, la misma de antes, ahora extraída) y `revisionPrevia` aplica sus prompts (rehacer-toma --aplicar) y rehace UNA vez esas imágenes antes de pagar los videos; lo que no salió queda como aviso en «Revisar las imágenes», cuya nota dice cuántas se corrigieron. La revisión mira además `DEFECTOS_DE_CALIDAD` (el producto letra por letra contra la foto, la coherencia entre escenas: misma persona, ropa, set, luz y hora, y los detalles: ojos, piel, manos, producto mal apoyado); UGC suma eso a sus defectos de clips (y con varias personas: quién habla, la voz). `estimar-costo.js`: parte `correcciones` = hasta 30 % de las imágenes de las tomas al precio medio (solo con `correccionImagenes` y en voz-en-off). `tarea-guion.md`: bloque «Calidad al detalle en los prompts» (descripción fija del producto con el texto de la etiqueta letra por letra en cada prompt donde se ve, personas y lugares con descripción fija palabra por palabra, un instante bien descrito por imagen, el tono de cada línea y voces fijas). (2) Carpetas (pedido: «carpetas de producto con imágenes y videos; guardar desde Anuncios de imagen; descargar la carpeta»): `lib/carpetas.js` + `rutas/carpetas.js` (temp/_carpetas/<id>/{carpeta.json, imagenes/, videos/}; los medios en .gitignore), crear/renombrar/borrar, subir archivos (van solos a imágenes o videos, sin pisar nombres), `guardarDesde` (imagen de un lote: final/ o img/; video de output/, con enlace duro si se puede), quitar, y el zip «<Nombre>/imagenes/…» y «<Nombre>/videos/…». Pantalla `#/carpetas` (menú Tu contenido › Carpetas) y `#/carpetas/<id>` (pestañas, arrastrar y soltar, descargar uno o todo). Componente `GuardarEnCarpeta` (menú con las carpetas y «Nueva carpeta») en cada imagen de un lote y en la entrega de un video. Pruebas: prueba de humo completa 207/207 (camino de siempre) y 135/135 con `HUMO_CORRECCION=1` (la toma 2 marcada se rehízo ANTES de su video), costos 175/175 y modelos 509/509, probar-agregar 35/35, `probar-carpetas.mjs` 16/16 (nuevo), pantallas OK; unidad-reglas-material 235/236 y unidad-falso 112/113 (las dos fallas ya estaban). 
Antes: `2026-11-21e`: NUEVO ANUNCIO, UN PASO POR PÁGINA. Pedido: «mejora el diseño del proceso de generar videos: que no todo esté en una sola página con scroll, sino una página por proceso, sencillo». `pantallas/nuevo/index.jsx`: 4 pasos (`PASOS`: 1 Tu producto · 2 Estilo · 3 Ajustes · 4 Guion; la producción sigue en su pantalla). La URL: `paso=estilo|ajustes|guion` (`PASO_URL`); el `paso=2` de antes (todos los enlaces de la app, la barra lateral, Te necesitan, la oficina y el chat) va al guion si trae `anuncios`, si no al estilo. `IndicadorPasos` sin el bloque «Después, sola» y con `puede` (Ajustes con un estilo elegido, Guion con un guion); en celular solo los números y el nombre del paso actual. `guardarAnuncios` pasa solo al paso 4 al escribir. `PasoAnuncio.jsx` con `etapa`: 2 = solo la galería; 3 = las tarjetas de ajustes + la tarjeta «Escribir el guion» (`Escribir`, ahora exportada de Guiones.jsx); 4 = `Guiones` (leer, pedir cambios, «Me gusta, producir»). Cada página con `BarraDelPaso` (abajo, fija: volver / siguiente). Se quitó la píldora de desplazamiento. Probado en Playwright: producto → estilo → ajustes → escribir → pasa solo al guion; el enlace viejo abre el guion; escritorio y celular; pantallas 21/21, humo 86/86. 
Antes: `2026-11-21c`: «AGREGAR» TAL CUAL CON VARIAS PERSONAS QUE HABLAN. Problema (video de ejemplo: programa de citas con presentadora, la protagonista y 5 hombres con globos; todos hablan en cámara): «Agregar» solo conocía UGC = UNA persona a cámara o voz en off, así que un video con varias personas que hablan se hacía con narrador y B-roll inventado. Arreglo: skill `anuncios-agregar` Paso 4 con la «regla de oro» (si en el original hablan personas en cámara, en el tuyo también; nunca voz en off ni B-roll o escenas que el original no tiene) y la sección «Escenas habladas, tal cual» (una referencia `personaje` por persona que vuelve, un bloque R por toma, cada línea la dice quien la dice con `"habla"`, tramos mudos con `"linea": null` para las acciones como explotar el globo, máx. 7 referencias por bloque y la imagen de su escena (`prompt_imagen_inicial` + `"imagen"`) en los planos abiertos con muchas personas, la voz de cada persona fija en LANGUAGE / VOICE, duración condensada si la piden). El formato del plan sigue siendo `"ugc"` (la producción por bloques ya soporta varias personas: `habla` en el validador y la imagen de cada escena de 19n). Textos de la app: la tarea del plan (regla de oro), la opción del formulario «Las personas hablan en cámara» (acepta el texto viejo), el resumen del plan, los personajes del guion; la coordinadora agrega «sin voz en off, mismas escenas» al pedido. Probado con el validador real: un manifiesto de 2 bloques con 3 personas, tramo mudo del globo y la imagen del set → válido. Pruebas: probar-agregar 35/35, oficina-chat 46/46, humo 86/86, pantallas 21/21. No probado produciendo el video real (sin kie aquí). 
Antes: `2026-11-19s`: EDITAR Y REGENERAR LAS IMÁGENES DE APOYO (B-roll) del guion: `escenaBroll(slug, { n, actual, idea })` en anuncios-nuevos.js (consulta corta «TAREA: escena de apoyo», escribe app/broll-<n>-<id>.json { se_ve, camara } y lo borra; 404 si el B-roll no existe; 409 ya en producción) → `POST /api/anuncios/:slug/guion/broll-escena`; `editarLineas(slug, lineas, broll)` acepta `broll: [{ n, se_ve }]` (solo los del manifiesto y distintos al de guion.json) y siempre va por la IA con el pedido «IMÁGENES DE APOYO … rehaz el prompt de imagen y de video de ese B-roll, no cambies dónde entra ni su duración, pon el texto en broll[].se_ve». Pantalla: Guiones.jsx `BrollDelGuion` con «Editar» / «Otra escena» (abren «Editar a mano») y, editando, su cuadro con ✨ (no en `tuyo`); `apiNuevo.escenaBroll`, `editarLineas(slug, lineas, broll)`. claude-falso: «escena de apoyo» (y la coordinadora) fuera del reparto a los especialistas. Humo: 3 comprobaciones nuevas. 
Antes: `2026-11-19p`: RECREAR: `POST /api/anuncios/:slug/recrear { productoId }` → `recrearAnuncio` (anuncios-nuevos.js): brief copiado (estilo, voz, ajustes, avatar, música) con `recrearDe`, copia las hojas de personas/lugares (`copiarHojasDe`), lanza el guion con `textoRecrear` (partir del manifiesto del original, guion tal cual salvo lo del producto y lo que no encaje) y permiso de lectura del original. Pantalla: entrega/Recrear.jsx. «Cambiar el producto» en el Editor (botón; rutas /cambiar con menu 'editor'; ya no en Estilos). 
Antes: `2026-11-19n`: IMAGEN POR ESCENA EN BLOQUES R: un bloque R puede llevar `prompt_imagen_inicial` (la imagen de su escena) y pedirla en `referencias` como `"imagen"` (INGREDIENTE_IMAGEN, como la entrevista; nunca como frame: Omni no acepta frame y referencias juntos). validar-manifiesto (`permitirEscena` solo en tomas, no ganchos), referencias.js, generar-imagenes (la genera con las referencias del bloque), generar-videos (`rutasDeIngredientes`; espera la imagen), familias/ugc.js `bloques` (hace la que falte antes), rehacer-toma (con su imagen la saca), editor `imagen`. estilos/ugc.md y agregar.md lo piden. probar-agregar con AGREGAR_UGC=1: 51/51. 
Antes: `2026-11-19l`: B-ROLL DETALLADO: guion.json `broll: [{ n, se_ve, camara }]` (regla en REGLAS_GUION_COMUNES; esquema); `normalizarGuion` arma `limpio.broll` desde el manifiesto (encima/despues, con, segundos, tuyo) con la escena de la IA. Guiones.jsx `BrollDelGuion`: debajo de su parte (podcast: al final). Humo completo 204/204 (comprueba el B-roll del guion). 
Antes: `2026-11-19j`: GUION POR PERSONA (podcast y entrevista): esquema guion.json con `partes[].actuacion`, `partes[].dialogo[].como` y `personajes[].habla_asi`; estilos/podcast.md y entrevista.md piden a cada persona distinta y la actuación igual al Delivery del prompt; `normalizarGuion` los conserva (`actuacionDe`; en entrevista, el `como` por orden del diálogo). Guiones.jsx: `lineasDeLaConversacion`, `personasDelGuion`, pestañas «La conversación» / «Guion de X» (`GuionDePersona`, «Copiar su guion»), 🎭 `.nv-actuacion`. 
Antes: `2026-11-19f`: CLONAR A LA VISTA: en Estilos la tarjeta «Clonar un video» va después de Agregar (familia «referencia») y lleva a `#/nuevo?clonar=1`; con `clonar=1` el paso 1 pide primero «El video que quieres clonar» (borrador.referencia, obligatorio) y los títulos cambian; `alternarEstilo` pone la referencia en la pregunta `clonar` de cada estilo elegido (antes solo en los ya elegidos al llegar al paso 2). El motor de la clonación no cambió (lib/clonar.js). 
Antes: `2026-11-19b`: TUS VIDEOS E IMÁGENES: `POST /api/material` (rutas/material.js, crudo hasta 400 MB) → `temp/_material/<id>.<ext>` + json; `crearAnuncio` con `material: [{ id, nota }]` copia a `temp/<slug>/material/M01…` + `material.json` (+ `M0n-vista.jpg`, 4 cuadros de cada video) y `brief.material` (lib/material-propio.js); `textoMaterial(slug)` va en la tarea del guion (cómo usarlo). MOTOR (produccion/clips-sin-cobro.js): `desde_biblioteca` acepta `temp/<slug>/material/*` (`esDeMaterial`); nuevo `imagen_propia` (toma o B-roll: la imagen inicial es la del usuario, recortada a 1080x1920 con ffmpeg, sin generar ni pagar; en generar-imagenes.js después de las de biblioteca; el validador lo revisa); como referencia se usa una referencia aportada `{ archivo: 'material/M02.jpg' }`. Pantalla: `nuevo/TusArchivos.jsx` en AjustesEstilo (`ajuste.material`). claude-falso usa el material (imagen en la toma 1, video en el B-roll 1). Pruebas: probar-material 10/10, humo completo con material de punta a punta. 
Antes: `2026-11-19`: ✨ en las partes NUEVAS de «Editar a mano»: `regenerarLinea(slug, { nueva: true, despuesDe, actual })` (misma ruta `POST /guion/regenerar-linea`; 404 si `despuesDe` no existe; prompt «Escribe lo que se dice en una parte NUEVA que va justo después de la parte N…»); `apiNuevo.lineaNueva`; `ParteNueva` con el botón `nv-linea__regenerar` y, al llegar el texto, pide «lo que se ve». claude-falso: «Una parte nueva de prueba». Humo: 2 comprobaciones más. 
Antes: `2026-11-18z`: EDITAR EL GUION CON «LO QUE SE VE»: `contextoVisual(slug, { n | despuesDe, dice })` en `lib/anuncios-nuevos.js` (consulta corta como regenerarLinea, «TAREA: lo que se ve en una parte», escribe `app/se-ve-<id>.json` { se_ve } y lo borra) y `POST /api/anuncios/:slug/guion/se-ve`. `editarLineas` acepta `se_ve` por parte y partes nuevas `{ nueva: true, despuesDe, dice, se_ve? }` (máx. 10): si cambia lo que se ve o hay nuevas, va por la IA (`pedido` con «dice … ; se ve …» y «Partes NUEVAS … renumera»), aun con narrador; solo texto con narrador sigue directo. Pantalla `HojaGuion`: `SeVeEditable` (se escribe solo al salir del cuadro si el texto cambió; ✨ para otra), «Agregar parte aquí» y `ParteNueva`; `apiNuevo.contextoVisual`. claude-falso responde «Escena de prueba que muestra: …». Humo: 4 comprobaciones nuevas en el guion del anuncio de prueba (corrida completa en una copia sin anuncios). PORTADAS: `lib/portadas-estilos.js` (`PORTADAS` con el prompt de agregar, cambiar, clonacion, ganchos y sketch; `generarFaltantes` con `generarConChatGPT` 9:16 a `app/muestras/<clave>/imagen.png`, para en sin-sesión/límite y reintenta a las 24 h, `.cache/portadas-estilos.json`; `programarPortadas()` a los 90 s del arranque, nunca en modo prueba; `_paraPruebas`). `muestras.js` acepta las claves especiales; `/api/estilos` trae `especiales`; `GET/POST /api/estilos/portadas`. Estilos usa la portada en los especiales. Menú sin «Cambiar el producto» (las rutas `/cambiar` iluminan Estilos). probar-portadas 6/6. 
Antes: `2026-11-18h`: grilla de `.nv-guion` con `.nv-decisiones--plan` y la hoja en la columna 1 y `.nv-guion__lado` en la 2 (filas 1–2); el plan de Agregar (desde e7723fe) caía en la columna 1 y empujaba la hoja al lateral. Verificado en Playwright a 1920 y 1280. Pendiente menor: en el celular la pantalla «Nuevo anuncio» todavía se sale de ancho por filas de chips (ajenas al guion). 
Antes: `2026-11-18g`: ✨ regenerar una parte (`POST /api/anuncios/:slug/guion/regenerar-linea`, `regenerarLinea`: sesión corta con `lanzarSesion` de motor-ia, fuera de la cola, escribe `app/linea-<n>-<id>.json` { dice } y lo borra; no guarda: la pantalla lo pone en el cuadro). `claude-falso.js` responde «TAREA: regenerar una línea». Probado en Playwright. 
Antes: `2026-11-18f`: editar el guion a mano (`PUT /api/anuncios/:slug/guion/lineas`, `editarLineas`: con `modo_audio: voz_en_off` y sin audio/voz.mp3 se aplica directo a `tomas[].linea`, `voz_en_off` y los textos de la toma que la repiten, se valida y solo se deshace si aparece un ERROR nuevo; en los demás, `pedirCambios` interno con el texto exacto). Pantalla: «Editar a mano» en HojaGuion (no en letras ni diálogos de entrevista). Probado en Playwright con una copia de Claymation. 
Antes: `2026-11-18e`: tarjeta «Voz del narrador» en el guion (`nuevo/VozDelGuion.jsx`, `BotonEscuchar.jsx` aparte), `PUT /api/anuncios/:slug/voz` (`cambiarVoz`: `{ id, nombre }` o `{ auto: true }`, 409 si ya existe audio/voz.mp3), `estadoGuion` devuelve `voz` (`generada`, `eligiendo`, `error`) y elige de fondo si falta; `vozDelPlan` lee la voz del plan de Agregar. Pruebas: probar-voz-auto 22/22, humo 85/85, pantallas 11/11 y la tarjeta en Playwright. 
Antes: `2026-11-18c`: voz del narrador automática (`lib/voz-auto.js`). 

---

### La voz del narrador la elige la app (2026-11-18, versión 2026-11-18c)

- Pedido: «si no selecciono la voz del narrador, que tome la más indicada o la más parecida a la del video de referencia».
- `produccion/medir-voz.js`: tono medio (F0) por autocorrelación en cuadros de 40 ms con voz (solo donde hay palabras;
  el primer pico ≥ 90 % del mejor evita el error de octava), género (≤165 Hz masculina, ≥185 femenina), variación en
  semitonos (expresiva ≥ 3) y ritmo. Lo usa `analizar-referencia.mjs` (`adn-base.json` → `voz`).
- `app/server/lib/voces.js`: la lista de voces de ElevenLabs (antes dentro de `rutas/voces.js`), compartida.
- `app/server/lib/voz-auto.js`: `vozBuscada` (referencia medida > `temp/<slug>/voz-buscada.json` de la IA > ficha:
  público y país), `elegirVoz` (puntos por género, español, acento, edad, tono, narración, propia, última usada) y
  `asegurarVoz` (la guarda una vez en `app/brief.json` como `{ id, nombre, auto: true, motivo }`).
- `crearAnuncio`: sin voz o `id: 'auto'` → `voz: { auto: true }` (ya no da 400; solo recuerda la voz si la eligió el
  usuario). Tarea del guion: bloque «La voz del narrador (la elige la app)» que pide `voz-buscada.json`. Al terminar el
  guion se elige ya (se ve en el avance); si falla, se elige en el paso de la voz (voz-en-off.js y continuidad.js).
  Informe: «La eligió la app porque no elegiste una: …».
- Pantalla: «Que la elija la app» como primera opción (sin precargar la última voz; la marca «la última que usaste»),
  y Guiones ya no frena sin voz.
- Pruebas: `probar-voz-auto.mjs` 15/15 (nuevo; tonos sintéticos, elección, prioridades, idempotencia), probar-agregar
  35/35, humo 85/85, abrir-pantallas 11/11, build. No probado con voces ni audio reales (sin clave de ElevenLabs ni
  grabaciones de voz en esta copia): la medición se probó con tonos sintéticos.

### La esencia del video en «Agregar» y «Clonar» (2026-11-17, versión 2026-11-17l1)

- Pedido: «debe tomar muy bien el detalle de los avatares, texturas, iluminación, movimientos, gestos, tonos… para que no
  pierda la esencia». Antes el análisis daba UN fotograma por toma, a 480 px, del medio.
- `analizar-referencia.mjs` (clonación, lo usan Agregar, Clonar y Cambiar producto): fotograma a 720 px;
  `tomas/movimiento/tira-NN.jpg` (12 %, 50 % y 88 % de la toma, lado a lado con hstack del ffmpeg del sistema); por toma
  `imagen` = signalstats a 4 fps (brillo/luz, saturación/color, temperatura por V−U, movimiento por YDIF) y
  `palabras_por_segundo`. Campos nuevos: los de antes siguen igual.
- `anuncios-agregar/SKILL.md`: Paso 2 mira las tiras y lo medido; Paso 3 suma avatar al detalle (textura de piel y pelo,
  accesorios), iluminación al detalle, texturas, color y acabado (2b), movimientos y gestos (4b), tono de voz/música/
  sonidos (4c) y una fila de esencia por toma; Paso 6: esa fila va en inglés en cada prompt de imagen y video (y el tono
  en la voz), lo repetido palabra por palabra; Paso 7: chequeo de esencia toma por toma. `estilos/agregar.md` y
  `clonar.js` nombran las tiras.
- Pruebas: análisis de un video sintético (tiras y medidas correctas: naranja = cálida y quieta), humo 85/85,
  probar-agregar 49/49. Sin probar con la IA real ni un video real del usuario.

### Estilo «Agregar»: sube un video y di lo que quieres (2026-11-17, versión 2026-11-17l)

Pedido: «En Estilos uno nuevo, "Agregar": subo un video, analiza la estructura, cómo se ven las personas, entiende el
ángulo de venta (si es un producto para glúteos y piernas, que se note, sobre todo en un antes y después), piensa el
mejor modelo y, si unas escenas son mejores con otro (el B-roll), también». Y después: «subir un video y no elegir un
estilo, solo decirle lo que quiero: "este mismo video pero estilo Pixar narrado estilo musical, de 1:30 y no 5 minutos,
manteniendo el guion, ángulos…"». «Que no se limite por ninguna plataforma» se aplicó así: la app no suaviza el ángulo
ni el antes y después por su cuenta; **nunca** se escriben prompts para engañar los filtros de los proveedores (la
skill lo prohíbe); si un modelo rechaza una toma, la cascada de siempre pasa al siguiente. Rama `estilo-agregar`.

- **Registro del estilo:** `app/server/lib/estilos.js` (clave `agregar`, familia de pantalla nueva `referencia`,
  «Desde tu video»), `anuncios-nuevos.js` (`ESTILOS.agregar` con `segunReferencia`, `narrador` y `sinContinuidad`;
  `AJUSTES.agregar`: `clonar` obligatorio = el video, `pedido`, `formato`, `angulo`, `antes_despues`, `clonar_gancho`),
  `app/src/pantallas/estilos/catalogo.js` (sus preguntas, ícono, detalle; en `DISPONIBLES`), filtros de Estilos y de
  Nuevo anuncio. Skill nueva `.claude/skills/anuncios-agregar/SKILL.md` y la parte de la tarea
  `app/server/claude/estilos/agregar.md`. Reusa el análisis de Clonar (`lib/clonar.js` + `analizar-referencia.mjs`);
  sin video el guion no arranca (error claro, sin gastar la sesión de la IA). En modo prueba el análisis usa los
  simuladores (`entornoMotor`), como el motor.
- **El flujo:** la sesión del guion de «Agregar» mira el video y el pedido y escribe `referencia/adn.md`,
  `referencia/guion-clonado.md` (ya condensado a la duración pedida) y `app/plan.json` (estilo, formato, duración,
  idioma, respuestas del estilo, resumen, conserva, cambia, porque; lo revisa `revisarPlanDeAgregar`).
  · Plan `"agregar"` (el look del video): sigue en la misma sesión hasta el manifiesto con `"estilo": "agregar"`, en
    formato UGC (bloques R → `familias/ugc.js`) o con voz en off (`modo_audio: voz_en_off` → `familias/voz-en-off.js`,
    con `DEL_ESTILO.agregar`). `verificarGuion` deduce la familia del manifiesto (`familiaDelManifiesto`) y la deja en
    `brief.produccion`/`brief.familia`; `conductor.familiaDe` produce `agregar` con esa familia.
  · Plan con otro estilo (Pixar, musical…): `trabajar` llama a `pasarAlEstiloDelPlan`, que cambia `brief.estilo` a ese
    estilo (duración, respuestas y opciones del plan; el video sigue en `respuestas.clonar`; `brief.agregar` guarda el
    pedido y el plan) y lanza una sesión nueva con la skill de ese estilo (`textoClonar(..., { desdeAgregar })`: el
    guion clonado es el guion ganador, condensar sin cortar el final, `modelo_video` por escena). Desde ahí el anuncio
    es de ese estilo con su producción de siempre (los cantados: letra → Suno → tomas).
  · La revisión muestra «Lo que entendió de tu video y tu pedido» (`estadoGuion().plan`, `PlanDelPedido` en
    `Guiones.jsx`), «El modelo de cada escena» (`guion.json.modelos`, contado del manifiesto por `modelosPorEscena`) y
    el costo de siempre antes de «Me gusta, producir». En Mis anuncios: «Agregar · Estilo Pixar».
- **Modelo por escena (diseño):** campo opcional `"modelo_video"` (+ `"modelo_porque"`) en cada toma o B-roll. Los
  valores son `catalogo-modelos.json → porPieza` (`omni`, `kling`, `grok15`, `pixverse`, `grok`). `cascadaDelTrabajo`
  (motor, `modelos-elegidos.js`: `modeloPedido`, `piezaDelTrabajo`, `conModeloPedido`) y `cascadaDeLaPieza` (app,
  `lib/modelos.js`) ponen ese modelo **primero** y después la cascada de Ajustes › Modelos de su categoría: si falla o no
  puede hacer el clip (`motivoParaSaltar`: PixVerse sin imagen final, Kling en un bloque R…) sigue el siguiente. Lo
  usan generar-videos, estimar-video, estimar-costo (nota «Modelo elegido por escena: …»), gasto.js y el editor.
  `validar-manifiesto` da ERROR con un valor desconocido y AVISO si ese modelo no puede hacer el clip, no llega a su
  largo o no habla donde hay diálogo. Sin el campo, todo igual que antes.
- **Pruebas (sin gastar):** `node app/herramientas/probar-agregar.mjs` (nueva; app en modo prueba con el Claude falso):
  sin video da 400; voz en off de punta a punta hasta el MP4 (análisis, plan, familia, modelos en guion.json, costo con
  la nota, PixVerse/Grok 1.5/Omni en `log-modelos.json`, B-roll quieto sin cobro); pedido «estilo Pixar, 1:30» pasa a
  `estilo-pixar` con duración 90 s, segunda sesión con su skill, plan y costo a la vista; pedido «musical» pasa a
  `musical` con `visual: zack-d-films` y fase de letras; con `AGREGAR_UGC=1`, también UGC hasta el MP4.
  `produccion/pruebas/probar-modelos.js` suma la sección «8 bis» (modelo por escena). Resultados en el informe del PR.
- **Límites:** no se probó con una IA real ni con kie.ai/ElevenLabs reales: la calidad del análisis, del antes y
  después y de cada modelo por escena no está medida. En los cantados el `modelo_video` se pide en el texto, pero las
  tomas las escribe después la sesión visual del musical (no se verificó que lo ponga). En voz en off, el costo antes de
  aprobar puede quedar algo por debajo del cobrado cuando la voz real alarga una toma (ventanas, igual que en los demás
  estilos de narrador): en la prueba, 264 estimado contra 288 créditos simulados. Sin muestra de video propia en Estilos
  (aviso de la humo). En este entorno la interfaz no se sirve desde una carpeta oculta (`.claude/worktrees/…`): las
  pruebas con interfaz se corrieron desde una copia.

### Estructuras y diseños aprendidos de TrendTrack (2026-11-16, versión 2026-11-16l)

TrendTrack conectado a la sesión de desarrollo (no solo a la app). Búsquedas: «skeleton» (casi todo relojes: el
estilo esqueleto casi nunca dice «skeleton» en el texto), «what happens to your body» + día 1/huesos/hígado,
la marca Liver Health Forum y «next 72 hours». 90 créditos de 3.932. Para ver miniaturas y videos se creó el
entorno personal «App-nube» (hosts `medias.trendtrack.io` y `s3.eu-central-003.backblazeb2.com`, con script de
instalación de app y remotion; el script queda sin probar hasta una sesión nueva en ese entorno).

- `mis_archivos/estructuras/trendtrack-2026-11.json`: 6 estructuras con evidencia (alcance y crecimiento a 7 días).
- `mis_archivos/tendencias/skeleton.json`: 5 diseños + recursos (titular fijo en franja roja, el esqueleto solo en
  el gancho, síntomas marcados sobre el órgano). Solo descripciones y enlaces; no se guardan videos de otras marcas.
- `lib/estructuras.js → textoTendencias(estilo)`, agregado a la tarea del guion. 23 estructuras en total.
- Pruebas: humo completo 220/220 (en este entorno, el navegador de Remotion es un enlace al Chromium local).
- Pendiente: el botón en la app para buscar y alimentar esto solo (con el TrendTrack del Claude del usuario) y subir
  videos o capturas; tendencias de los demás estilos.

### Guiones con la investigación de mercado y estructuras entre estilos (2026-11-16, versión 2026-11-16k)

Pedido: reforzar los prompts («en esqueleto siempre genera el mismo diseño»), alimentar estructuras desde lo que
funciona, y que «un estilo pueda tener diferentes estructuras o usar las de otro». Elección de estructura (del
usuario): la más adecuada para el caso: la de la referencia si es una variante; desde cero, la recomendada por la
investigación (deseo, beneficio, dolores, objeciones) y el tipo de producto; sin investigación, con lo que haya.

- Hallazgo: la tarea del guion de VIDEO no recibía la investigación de mercado (solo los anuncios de imagen).
- `lib/estructuras.js`: `catalogo()` (`recursos/estructuras/catalogo.json`, 17 estructuras sacadas de las skills,
  con `familias`, `ideal_para`, `consciencia`, `de_la_investigacion`, `momentos`, `gancho_ejemplo`; más las
  aprendidas en `mis_archivos/estructuras/*.json`, que pueden reemplazar por id), `anterioresDelProducto()`,
  `textoEstructuras()` y `textoInvestigacion()` (copia `aMarkdown` + competencia a `temp/<slug>/app/investigacion.md`,
  que la IA no puede editar).
- `anuncios-nuevos.js → promptGuion`: agrega la investigación y la estructura (no en cantados; con guion propio no
  se elige; con referencia, «de-la-referencia»). `materialGuion` incluye `app/investigacion.md`.
- `esquemas/guion.json`: `estructura { id, nombre, porque }` opcional. `estilos/skeleton.md`: no repetir variante,
  escenario ni vestuario de los anteriores del producto.
- Pruebas: humo completo 220/220; tarea armada con VitalDrops (investigación de 55.000 caracteres, 15 estructuras
  para voz en off) y con un anuncio con guion propio (sin estructura, como corresponde).
- **Pendiente (siguiente paso):** alimentar `mis_archivos/estructuras/` y las referencias de diseño por estilo desde
  TrendTrack (botón en la app con la sesión de Claude del usuario, y subir videos/capturas), y desde esta sesión
  cuando TrendTrack esté conectado aquí.

### Con guion propio no se escribe otro guion (2026-11-13, PR pendiente)

- Si el usuario pega su guion, la tarea del guion dice que no se escribe otro, ni variantes, ni se hace análisis de
  ángulo o investigación: solo se parte en tomas (`app/server/lib/anuncios-nuevos.js`, `tieneGuionPropio`).
- Si además sube un video para clonar, ese video es solo guía visual: no se sigue la skill de clonación (sin
  `adn.md` ni `guion-clonado.md`, sin comparar la transcripción) (`app/server/lib/clonar.js`, `textoClonar`).
- El avance dice «está repartiendo tu guion en escenas». Probado: sintaxis (`node --check`) y el texto armado; sin un
  anuncio real todavía.

