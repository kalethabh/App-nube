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

## Método del usuario (2026-12-02, AG-copy cuenta B, rama `ag/copy/metodo-usuario`)

- **Método escrito** en `.claude/skills/anuncios-imagen-ads/estructuras/metodo-copy-usuario.md` (manda sobre Mayaverra). Incluye las 5 reglas del usuario del 2026-12-02 y lo que falta que confirme (8 preguntas en el hilo AG-copy, con su opción por defecto).
- **Destinos nuevos del contrato:** `imagen_landing` (imágenes de la landing: beneficio + tiempo + deseo central, sin oferta) y `resena` (reseñas con frases reales). `imagen` ahora es «pauta de Meta».
- **Entrada nueva:** `angulo_campana` (imagen: todas las opciones van a ese ángulo; sin él vuelve la mezcla de 3+ ángulos) y `deseo_central` (o el del bloque). `investigacion` acepta tal cual el bloque «para el copy» de AG-investigacion (`paraCopyDe(productoId)`, PR #286): de ahí salen los hallazgos (dolores ya ordenados por prioridad) y `entrada.avatar`, `deseo_central`, `tiempos`, `jerga`, `evitar`. La forma vieja (`hallazgos[]`) sigue igual.
- **Salida nueva (opcional):** `deseo_basico` por opción (uno de los 8 deseos básicos de su guía). El título de `landing` trae `**negrita**` dentro del texto: **la cuenta A tiene que mostrarla como negrita** (o quitar los `**` si una pantalla no la soporta). El largo se mide sin los `**`.
- **Detector, reglas nuevas:** `dolor` (pauta sin D citado o que no se nota), `angulo` (fuera del ángulo de la campaña), `deseo_central` (imagen de landing), `negrita` (título de landing sin negrita, sin cerrar o todo en negrita), `resena` (sin un F respaldado de fuente pública o cambiado). Las raíces ignoran la «s» del plural (jean = jeans).
- **Bloqueos nuevos (`faltan`):** pauta sin dolores en la investigación; imagen de landing sin deseo central ni deseos; reseña sin frases reales con fuente (Reddit, Amazon, TikTok, eBay…). Con reseñas, `cantidad` se baja al número de frases reales.
- **Efecto en lo ya conectado (cuenta A, `lib/imagen-ads/copy-lote.js`):** los lotes de imagen ahora exigen que cada título cite un dolor; si la investigación del producto no tiene dolores, el cerebro responde «falta» en vez de inventar. Para usar el ángulo de la campaña, `entradaCopyDelLote` debe pasar `angulo_campana`.
- **Tabla antes/después** (5 pauta, 5 landing, 5 WhatsApp, con dolor/deseo y regla de cada uno) en `app/herramientas/datos-prueba/copy-tabla.json`, con el producto de ejemplo (no real).
- **Pruebas:** `ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-copy.mjs` → 14/14. `probar-contrato-intencion.mjs` → 81 bien, 1 mal («La app de prueba arranca»: falta un módulo en este equipo, falla igual en main).
- **Respuestas del usuario (2026-12-02, 2.ª vuelta):** en el método (sección 5). El detector suma: «elimina», «quema grasa», «adiós a» y «nalga(s)» prohibidas; nunca antes y después en la instrucción visual; cifras (cm, tallas, %) solo si están en la investigación o el producto; en WhatsApp solo preguntas de cierre (ciudad, dirección, unidades) y solo en un paso de cierre (`seccion` con «cierre», «pedido» o «datos»); hero de landing con `promesa_anuncio` → regla `congruencia`. **Entrada nueva opcional `promesa_anuncio`** (para conectar en landings, cuenta A).
- **Límites:** la guía `mis_archivos/guia-maestra-landing-joaquin-buelvas.html` no está en el repo todavía (los 8 deseos se escribieron con los nombres clásicos, por confirmar). El detector sigue siendo por palabras: «se nota el dolor» = comparte una raíz con el dolor citado.

## El agente de copy de la plataforma (2026-12-02, corrección de rumbo del usuario)

- **Qué es:** el copy no se hace para un producto. Es un agente que sirve para **todos**: entra la investigación de mercado (y la oferta o el precio si vienen) y salen los copies de landing y de WhatsApp con el método del usuario. Se quitó Aguaje de las reglas, los ejemplos y las pruebas.
- **Código:** `app/server/lib/copy/paquete.js`:
  - `PARTES`: hero, dolor, beneficios, uso y oferta de la landing con 2 opciones cada una; 3 imágenes de landing; hasta 3 reseñas; 5 mensajes de WhatsApp (bienvenida, dolor, beneficios, oferta y cierre);
  - `escribirPaquete({ entrada, lote })`: corre la tarea `claude/tarea-copy-paquete.md` y en modo prueba la simula;
  - `revisarPaquete`: pasa cada parte por el detector;
  - `simularPaquete` y `faltanDatosDe`.
  
  La salida es `{ faltan_datos, partes: [{ destino, seccion, mecanismo, bloque_oferta, opciones, falta_dato? }] }` y queda en `temp/<lote>/app/copy-paquete/`.
- **«Falta dato»** (`contrato.js`: `faltaDato`, `FALTA_DATO`, `conFaltaDato`): en landing, imagen de landing, reseñas y WhatsApp, lo que no trae la investigación no se inventa ni bloquea; se escribe «[falta dato: tiempo]» o «[falta dato: precio]». El bloque de oferta queda «Tratamiento completo x3 [falta dato: precio]». El detector marca como `inventado`:
  - un tiempo escrito cuando falta el tiempo;
  - un «$número» cuando falta el precio.
  
  La pauta de Meta (`imagen`) sí se sigue bloqueando sin precio, porque esa imagen sale publicada tal cual.
- **Pruebas:** `probar-copy.mjs` → 15/15.
- **Corrida de prueba con 2 investigaciones reales del repo** (VitalDrops y Aguaje Complex, sin IA de pago): salidas en la carpeta del proyecto, `copy/agente/`.

## Pendientes para conectar (cada dueño en su rama)

1. `imagenes` (E-siguiente, contrato de intención): `lib/imagen-ads/titulos.js` debe pedir los títulos con `escribirCopy({ destino: 'imagen' })` y usar `instruccion_visual.texto` en el prompt de la imagen; `probar-titulos-imagen.mjs` usa hoy textos de muestra genéricos («Cuida tu rutina») que el detector rechaza.
2. `ventas`: landings y embudo deben pedir su copy al agente de la plataforma, `escribirPaquete({ entrada, lote })` de `lib/copy/paquete.js`, con la investigación del producto (y `promesa_anuncio` / `angulo_campana` si existen), mostrar la `**negrita**` y las marcas «[falta dato: …]». Hoy ninguna pantalla lo usa: `lib/embudo/textos.js` copia literal los títulos de la investigación.
   Límites conocidos (qa): el detector no rechaza un «usted» en WhatsApp ni paráfrasis de la lista «evitar»; un tiempo marcado como hipótesis cuenta como dato.
3. `video-creativo`: los ganchos de `lib/ganchos.js` con `destino: 'gancho'`.
4. `investigacion`: cambiar la opción 1 de dolor de la skill a afirmación.
5. Al conectar: registrar «TAREA: copy» en el reconocedor del Codex falso (`app/herramientas/codex/unidad-falso.mjs`; ese chequeo ya fallaba antes por 4 tareas de investigación).
