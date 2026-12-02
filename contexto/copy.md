# Copy de venta (títulos, textos e instrucción visual)

Dueño: `copy`. Alcance: el cerebro de copy que comparten Anuncios de imagen, Landings y Embudo de WhatsApp (y los ganchos de video), y el detector de texto genérico.

## Por qué existe (2026-12-02)

Pedido del usuario: los títulos y textos de las landings, del embudo de WhatsApp y de los anuncios de imagen salen genéricos, sin intención de compra y sin tomar bien la investigación de mercado; como las imágenes salen de esos textos, también salen genéricas. Debe trabajar como él (sus reglas de titulares) y con el método de Mayaverra (`.claude/skills/anuncios-imagen-ads/estructuras/mayaverra-manual.md`).

## Estado

- (2026-12-02, E9, rama `ag/copy/cerebro-v1`) Existe la primera versión del cerebro de copy, **sin conectar a ninguna pantalla**. Hoy cada sección sigue escribiendo sus textos por su cuenta (`lib/imagen-ads/titulos.js` y `titulares.js`, `lib/embudo/textos.js`, landings con la investigación en el prompt).

## Cerebro de copy v1 (2026-12-02, E9)

- `app/server/lib/copy/contrato.js`: la entrada única (`destino` imagen | landing | embudo | gancho, `seccion`, `cantidad`, `pais`, `producto`, `oferta`, `investigacion.hallazgos[]`) y lo que falta para no inventar (investigación, precio real del x3, sección). Los hallazgos siguen la forma acordada con AG-investigacion (E8): `{ id D1/S1/O1/F1, tipo dolor|deseo|objecion|frase, texto, fuente, fecha, estado respaldado|hipotesis }`; una investigación vieja (puntos_dolor, deseo_central, lenguaje) se convierte con los mismos ids y todo como «hipotesis». También `bloqueOferta()` = «Tratamiento completo x3 $189.900» y los límites de largo por destino.
- `app/server/lib/copy/detector.js`: `revisarOpcion` y `revisarSalida`. Rechaza: genérico (frases de cualquier producto o un título sin ninguna palabra del producto ni de la investigación), deseo vago o que el texto no nombra, respaldo ausente, inventado o sin relación, preguntas, largo para celular, falta de tiempo (imagen y landing), promesas prohibidas (cura, para siempre, milagro, kilos, «tu grasa», garantizado/100 % sin garantía), instrucción visual que no muestra lo prometido, bloque de oferta distinto al fijo, títulos repetidos y lotes de 4+ con menos de 3 ángulos. Avisa (sin fallar) cuando una opción solo se apoya en hipótesis. El esquema es `app/server/claude/esquemas/copy.json`.
- `app/server/lib/copy/index.js`: `textoTarea()` (llena `app/server/claude/tarea-copy.md`), `simularCopy()` (modo prueba, sin IA, sale de los hallazgos) y `escribirCopy({ entrada, lote })`, que escribe `temp/<lote>/app/copy/{entrada,salida}.json`, corre la tarea con `verificar` = el detector (2 correcciones) y nunca cobra. Borra el `salida.json` anterior antes de cada vuelta (arreglo de qa) y valida el lote con `segmentoValido`.
- Salida por opción: `titulo`, `subtitulo`, `angulo`, `deseo`, `tiempo`, `respaldo { hallazgos[], explicacion }`, `instruccion_visual { quien, que_se_ve, donde, emocion, texto }`, más `mecanismo` y `bloque_oferta` del lote.
- Prueba: `ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-copy.mjs` (8 pruebas). Producto de ejemplo en `app/herramientas/datos-prueba/copy-ejemplo.json` y la tabla antes/después en `copy-tabla.json`: los textos de hoy fallan el detector y los nuevos pasan.
- Límites: el detector es por palabras (raíces de 5 letras), no entiende sentido; un título raro pero con palabras del producto puede pasar. Los «hoy» de landing son ejemplos típicos, no salida real de la IA (en modo prueba no se puede correr). La skill de investigación todavía pide que la opción 1 del título de dolor sea una pregunta (choca con la regla del usuario): avisado a AG-investigacion.

## Pendientes para conectar (cada dueño en su rama)

1. `imagenes` (E-siguiente, contrato de intención): `lib/imagen-ads/titulos.js` debe pedir los títulos con `escribirCopy({ destino: 'imagen' })` y usar `instruccion_visual.texto` en el prompt de la imagen; `probar-titulos-imagen.mjs` usa hoy textos de muestra genéricos («Cuida tu rutina») que el detector rechaza.
2. `ventas`: `lib/embudo/textos.js` (hoy copia literal los títulos de la investigación) y la tarea de landings deben pasar por `revisarOpcion` o pedirle al cerebro las secciones (`destino: 'landing'`, `seccion`).
3. `video-creativo`: los ganchos de `lib/ganchos.js` con `destino: 'gancho'`.
4. `investigacion`: cambiar la opción 1 de dolor de la skill a afirmación.
5. Al conectar: registrar «TAREA: copy» en el reconocedor del Codex falso (`app/herramientas/codex/unidad-falso.mjs`; ese chequeo ya fallaba antes por 4 tareas de investigación).
