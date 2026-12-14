# Contexto · Ventas

Dueño: `ventas`. Alcance: Landings, Embudo de WhatsApp, S.E.P, Shopify y Telegram.
Lo escribe solo el chat AG-ventas. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).
Shopify por negocios (carpetas y tiendas por país, 2026-11-24l) está en `contexto/diseno.md`, junto con el logo de esa misma versión. El S.E.P (objetivos y copiloto) está en «Estado para retomar» de `contexto/general.md`.

---

## Formulario de Landings sin WhatsApp ni fin de la oferta (2026-12-06, AG-ventas)

**Pedido de Kaleth.** En las dos pestañas (Clonar tal cual y Plantilla ganadora) el formulario queda solo con producto
y precios de 1, 2 y 3 unidades (más la URL al clonar). WhatsApp siempre de Ajustes › Ventas según el país del producto;
sin número, la landing sale sin botón y se avisa (no frena). Fin de la oferta: 7 días, editable después en la landing.

**Qué quedó.**
- `ajustes-ventas.js` › `whatsappDeProducto(ficha)`: país de la ficha (`pais` o `mercado`): Ecuador → número USD,
  Guatemala → GTQ, si no Colombia → COP. Nunca usa el número de otro país. La app no enlaza producto con tienda de
  Shopify, por eso el país sale de la ficha.
- `crearRapida` ignora `whatsapp` y `fin` del cuerpo; guarda `whatsappInfo: { pais, numero }` en la landing.
  `GET /api/landings/reto/info` devuelve `whatsappProducto` para el aviso del formulario.
- Clonada sin número: `ponerWhatsappYFecha(..., { quitarWhatsapp: true })` → `sinWhatsapp` quita cada `<a>` a
  wa.me / api.whatsapp / web.whatsapp / whatsapp:// y su envoltorio solo si quedó vacío (máx. 2 niveles; las redes
  de al lado se quedan); en los .js la dirección pasa a `#`. La ganadora ya no pinta el botón con `whatsapp` vacío.
- Fin: `finDeOferta('')` (7 días). Acción `fin` (fecha AAAA-MM-DD de hoy a un año, `finElegido`): clonada en
  `POST /api/landings/:id/rapida`, rehace las fechas y el contador `#kc-cuenta`; ganadora en `POST /api/landings/:id/reto`
  (`pasos.cambiarFin`), cambia `barra.fin` en datos.json y rearma el prototipo. Si ya estaba en Shopify lo avisa:
  hay que volver a subirla para que lleve la fecha nueva.
- UI (`Rapida.jsx`): `AvisoWhatsapp` (en el formulario y en la landing hecha, con enlace a `#/ajustes?seccion=ventas`) y
  `CambiarFin`; `.ld-fin` y `.ld-enlace` general en `landings.css` (revisado por AG-diseno). El resumen de «Cómo va»
  ya no dice «WhatsApp» si no hubo número y lo pone en «Faltó».

**Pruebas (modo prueba).** `probar-landings-rapidas.mjs` 52/52 (casos nuevos: país del producto, sin número sin botón y
sin llevarse las redes de al lado, cambiar fecha en las dos, fechas inválidas), `probar-landings` 109/109,
`probar-landings-reto` 68/68, `probar-plantillas-landing` 49/49, `probar-embudo-landing` 23/23, build de Vite.

**Capturas.** `/mnt/project-files/ventas/formulario-landing/` (formulario de las dos pestañas y landing hecha, claro y oscuro).

**Límites.** La moneda de la landing sigue en COP (los precios del formulario son en pesos) aunque el WhatsApp sea de
Ecuador o Guatemala. El formulario viejo de pasos del Reto (oculto con `ANTIGUAS=false`) conserva sus campos. No se
probó quitar WhatsApp en una tienda real con botón flotante de una app de Shopify.

---

## Panel «Cómo va tu landing» (2026-12-05e, AG-ventas)

**Qué quedó.** Mientras se arma una landing rápida (Clonar tal cual o Plantilla ganadora), la pantalla muestra el panel «Cómo va tu landing»: una línea por paso en lenguaje simple (✓ lista, ⟳ trabajando, · en espera, ✗ error), arriba el tiempo que lleva y el estimado que falta (reloj en vivo), y al terminar un resumen de 3 líneas (qué hizo, qué faltó, cuánto tardó).
- `app/server/lib/landings/como-va.js` (nuevo) arma las líneas, el estimado (promedio de las últimas landings del mismo tipo; si no hay, la meta de 10 min) y el resumen; `listar()` lo entrega en `comoVa` para cada landing rápida.
- Paso nuevo `lectura` al empezar («Leí la investigación de X y N frases de Reddit»); `copia` guarda cuántas secciones tiene la página copiada.
- Cada agente (4 grupos y revisor, en las dos pestañas) devuelve una frase de qué decidió (`_decision` en el clon, filtrada de los textos; `decision` en el Reto), con respaldo si no la da. Las frases entre comillas rectas se muestran con comillas tipográficas.
- La Oficina: el contexto de la coordinadora incluye «Cómo va:» de las landings en marcha o de las últimas 6 h, para responder «¿cómo va la landing?».
- Diseño revisado por AG-diseno (tokens Gala, textos que bajan de línea en vez de cortarse, aria-live en la lista y el resumen, no en el reloj).

**Pruebas (modo prueba).** `probar-landings-rapidas.mjs` 44/44 (con capturas: `RAPIDAS_AGUAJE=1 RAPIDAS_CAPTURAS=<carpeta>`; `FALSO_DEMORA_EQUIPO` alarga a los agentes del Reto para la captura a mitad), `probar-landings` 109/109, `probar-landings-reto` 68/68. qa: listo.

**Límites.** Las frases de decisión de agentes reales y los tiempos reales no se han visto en la Mac (en la prueba los da el Claude simulado). El estimado mejora con cada landing hecha.

**Capturas.** `/mnt/project-files/ventas/como-va-landing/` (a mitad y al terminar, de las dos pestañas).

**Pendiente.** Ver el panel con una landing real en la Mac de Kaleth.

---

## Landings con dos pestañas, de una vez y en paralelo (2026-12-05d, AG-ventas)

Pedido de Kaleth (cambio de alcance después del #346): solo dos pestañas, «Clonar tal cual» y «Plantilla ganadora»,
con Producto, precios 1/2/«Tratamiento completo x3», WhatsApp (precargado de Ajustes › Ventas), fecha de fin de la
oferta y, al clonar, la URL. Sin más preguntas; textos con agentes en paralelo por grupos y un revisor al final con la
skill copy del Reto; imágenes con su ChatGPT (sin costo) a la vez; avance por partes; meta 10 minutos; una sola
revisión al final; Shopify solo cuando él diga y publicar solo con «publícalo».

- **Pantalla** (`Rapida.jsx`, `index.jsx`): `FormularioRapido` con las dos pestañas. Lo viejo (Crear desde cero, Con mi
  plantilla, selector de bases SCION/Reto/AMUNA/CEN) queda oculto con `const ANTIGUAS = false`; el código y las landings
  hechas siguen. Aviso de margen bajo (costo S.E.P) que no frena. Sin investigación: error y no arranca (400).
- **Plantilla ganadora rápida** (`plantilla-reto.js` › `rapido`, `GRUPOS_RETO`): 4 agentes a la vez (g1 portada y
  oferta, g2 beneficios y razones, g3 prueba social y preguntas, g4 carrusel) + el agente de las ideas de fotos;
  apenas tiene las ideas, `hacerFotos` (8 a la vez, revisión de Renata y una rehecha) corre mientras siguen los textos.
  Después el revisor (Renata) unifica con toda la forma y `revisarCopyReto`. Termina en paso 4 «lista» con `tiempo`.
- **Clonar tal cual rápido** (`index.js` › `crearRapida`, `sesionesRapidas`): copia exacta, 4 sesiones de textos por
  índices en el orden de la página, una de imágenes (que arranca `generarImagenes(8)` apenas escribe su lista) y el
  revisor. Un grupo sin textos se reintenta una vez y si no, error (nunca «lista» con textos de la otra tienda).
  `ponerWhatsappYFecha` cambia los wa.me / api.whatsapp y fechas ISO, e inyecta `#kc-cuenta`: la copia es estática,
  así que ese script pone a correr hasta la fecha del dueño cualquier «hh:mm:ss» del texto (horas totales).
  «Reintentar» en `POST /api/landings/:id/rapida {accion:'reintentar'}` (solo con error).
- **Shopify de la clonada** (`armarClonEnTema`, `accionRapida`): tema nuevo sin publicar, plantilla
  `product.kads-<id>.liquid` con `{% layout none %}` y sus archivos a assets; producto activo con 3 paquetes, sin
  colecciones ni menú. «Publícalo» exige `confirmo: true`. La ganadora usa su paso 4 de siempre.
- **Velocidad**: el cupo global de imágenes sube a `max(3, limite)`; Lighthouse corre después de «lista» y no cuenta.

Pruebas (modo prueba, una a la vez): `probar-landings-rapidas.mjs` 36/36 (nueva, no escribe .env; `RAPIDAS_AGUAJE=1`
usa los datos de Aguaje y `RAPIDAS_CAPTURAS=<dir>` saca las capturas), `probar-landings` 109/109, `probar-landings-reto`
68/68, `probar-plantillas-landing` 49/49, `probar-embudo-landing` 23/23, `probar-shopify` 58/58, build de Vite.
Capturas en `/mnt/project-files/ventas/landings-dos-pestanas/`.

Límites: el tiempo medido aquí es del simulador (segundos); el real (agentes de verdad + ChatGPT) hay que medirlo en
la Mac. El simulador de la clonada solo cambia el nombre de la marca (no los precios ni el resto del texto). Shopify de
la clonada no se probó con una tienda real. La falla de un grupo de textos y «Reintentar» de la clonada no tienen
prueba de punta a punta (se revisó leyendo el código).

## Landings «Reto · 29 bloques»: exactas como la skill, con Shopify y el negocio de Kaleth (2026-12-05, AG-ventas)

Pedido de Kaleth (rehace y amplía el #345): «Quiero que el generador de landings haga la página EXACTAMENTE como la
skill «tienda» del Reto de eCom Society… El diseño sale SIEMPRE de pdp-reto.css/js y galeria-reto.css/js sin editarlos;
la app solo llena datos.json con la misma forma de datos-ejemplo.json… y corre armar.py y exportar_galeria.py», con los
4 pasos aprobados (el 4.º, Shopify), COP, contraentrega, WhatsApp y lo de muestra solo en el prototipo.

- **Base por defecto** en Crear desde cero: «Reto · 29 bloques» (`index.jsx`), y las otras siguen ahí.
- **armar.py y exportar_galeria.py de verdad** (`plantilla-reto.js`): `armarReto` corre `python3 -E armar.py
  datos-previsual.json carpeta` (en Windows `python`). Si no hay Python, usa el mismo armado en JS. La prueba compara el
  resultado byte a byte con `armar.py`. `exportarGaleria` usa primero `exportar_galeria.py` (Google Chrome del
  computador) y, si no está, el Chrome de Remotion. En modo prueba va directo al de Remotion, salvo con
  `RETO_EXPORTAR_PY=1`. Ya no se usa `?v=`: las `fotos/` de las landings se sirven con `no-cache`.
- **El negocio:**
  - Moneda: COP por defecto, USD para Ecuador y GTQ para Guatemala (`MONEDAS_RETO`). Pone `idioma` y `pie.pais`.
  - Paquetes: «1 unidad · 2 unidades · Tratamiento completo x3 $precio». El tercero es el destacado (`oferta_elegida = 2`,
    su `etiqueta` y su `regalo`).
  - Margen (2026-12-05c, respuestas de Kaleth): **sobre lo que de verdad se cobra**. `margenPaquete`: cobrado = precio ×
    (1 − devoluciones); margen = (cobrado − recaudo % de lo cobrado − costo unidad × unidades × entrega − envío) /
    cobrado. El producto devuelto vuelve a la bodega; el envío se paga en todos los pedidos. El costo de la unidad sale
    prellenado de S.E.P › Ajustes › productos (por nombre) y se puede editar. El formulario muestra el margen de cada
    paquete y avisa si no da.
  - **Ajustes › Ventas** (`lib/landings/ajustes-ventas.js`, `mis_archivos/ventas/ajustes.json`, `VENTAS_DATOS_DIR` en
    pruebas; `GET/POST /api/landings/ajustes`; pantalla `pantallas/ajustes/Ventas.jsx`): recaudo contraentrega (3 %
    inicial), devoluciones (20 % inicial), margen mínimo (60 %), WhatsApp por país (COP/USD/GTQ) y la tasa de entrega
    real por producto (por nombre). Si un producto tiene tasa real, reemplaza al % fijo. La app NO está conectada a
    iComfly: la tasa se escribe a mano (la que muestra iComfly). `crearConReto` completa con estos valores lo que el
    formulario no trae; el WhatsApp del formulario gana sobre el del país.
  - Shopify: producto activo, sin colecciones ni menú hasta que Kaleth diga «publícalo» (la prueba lo revisa).
  - `whatsapp` va solo con dígitos y la plantilla dibuja el botón.
  - La IA escribe la contraentrega en la barra, la cinta, la entrega, las preguntas y el pie.
- **Copy** (`copy-reto.js`, aparte de `lib/copy`, que es de AG-copy):
  - `revisarCopyReto` revisa lo que se puede revisar de la skill copy: títulos en una línea (28 letras, se rechaza a
    partir de 33), muletillas de IA, promesas de salud (cura, elimina, trata, previene…), «tu <condición>» por la regla
    de Meta, marcas de la competencia de la ficha, †, asteriscos, «!!» y mayúsculas sostenidas. El aviso legal del pie
    y `carrusel.p7` quedan exentos.
  - `revisarTitulos`: 2 opciones con «recomendada» en `titulo`, `bloque_oscuro`, `beneficios`, `garantia` y
    `comparacion`. En la pantalla se elige con `accion: 'elegir'`.
  - En la tarea: la fórmula del dueño «beneficio principal + tiempo + deseo» y `paraCopyDe` (las frases textuales de la
    investigación y de Reddit).
- **Fotos:**
  - Los pósteres `video-N.jpg` ahora se generan. `videosDeMuestra` los convierte en mp4 de 8 s sin voz con ffmpeg, sin
    costo.
  - El prompt pide gente del país de la moneda, de la edad del cliente.
  - Renata (`reto-revision`) revisa cada foto contra la del producto. Las malas se rehacen una vez, sin costo. Si siguen
    mal, quedan `estado: 'revisar'` en `imagenesEstado`, con el motivo.
- **Lo de muestra:** `datos.json` queda limpio. La previsual se arma con `marcarMuestras`: «Reseña de muestra», «· de
  muestra» y los videos «de muestra». A Shopify sube `sinMuestras(datos)`. «Quitar las de muestra» deja vacías las
  reseñas, los videos, la línea de clientes y la pieza 4 del carrusel. Un «cambios» posterior las vuelve a quitar.
- **Paso 4 Shopify** (`shopify-reto.js`, como el Paso 4 de la skill):
  1. `productSet` en ACTIVO con `templateSuffix: 'reto'`, la opción «Paquete» y 3 variantes con precio, precio de antes
     y `inventoryItem.tracked: false`, más la foto del producto (staged upload IMAGE).
  2. `publishablePublish` en la tienda online.
  3. Baja el tema publicado, corre `armar.py … <tema>` (`a_shopify`: sección, snippet, layout, `product.reto.json` y
     fotos a assets) y lo sube como tema NUEVO `--unpublished`.
  4. Link `https://<tienda>.myshopify.com/products/<handle>?preview_theme_id=<tema>`.

  Publicar es `theme publish`, solo con `accion: 'publicar', confirmo: true` (y una casilla en la pantalla). Nunca usa
  `--allow-live`. Pide una tienda con acceso completo.
- **Al Embudo:** la página se dibuja con JavaScript, así que `mediosDeLanding` y `imagenesDelCarrusel` leen `datos.json`
  (`mediosDeReto`, con la categoría por sección). Sin lo de muestra mientras siga marcado.
- **Pruebas** (todas en `ANUNCIOS_MODO_PRUEBA=1`; correrlas una por una, porque en paralelo se pisan `temp/`):

  | Prueba | Resultado |
  |---|---|
  | `probar-landings-reto.mjs` (con Shopify simulado: CLI y API falsos) | 61/61 |
  | `probar-landings.mjs` | 109/109 |
  | `probar-plantillas-landing.mjs` | 49/49 |
  | `probar-embudo-landing.mjs` | FIN 0 |
  | `probar-shopify.mjs` | 58/58 |
  | build de Vite | sin errores |

  Datos de prueba de Aguaje, escritos con la skill copy: `app/herramientas/datos-prueba/reto-aguaje/reto-copy.json`
  (con `KADS_EQUIPO_DIR`). `claude-falso` ahora acepta ids con guion (`reto-copy`). Las capturas al lado de la skill
  están en `/mnt/project-files/ventas/landing-exacta-reto/`.
- **Límites:**
  - No se probó con ChatGPT ni con Shopify reales. En modo prueba todas las fotos son la del producto.
  - Si no hay Python, la previsual usa el port JS. El tema de Shopify sí necesita Python: si falta, lo dice.
  - Datos de muestra sin confirmar: la garantía y los regalos del copy de prueba de Aguaje son de muestra.
  - `mis_archivos/preferencias.md` pide no mostrar cápsulas sueltas de Aguaje Complex. Los nombres de foto del ejemplo
    (`capsulas-mano.jpg`) se quedan, pero los prompts muestran el frasco cerrado.
- **Observaciones de qa del #345 que siguen:** si un «cambios» falla en el paso 3, «Reintentar» rehace el copy sin el
  pedido.

---

## Landings con la plantilla del Reto de eCom Society, tal cual la skill (2026-12-05, AG-ventas)

Pedido de Kaleth: «Para la creación de landing quiero hacerlo como lo hacen aquí en la skill con la estructura de
landing, quiero poder seguir viendo la previsual y generar las imágenes con gpt. Quiero hacerlo tal cuál como lo hace la
skill». La skill es `reto:tienda` de github.com/ecommaster777/reto-ecom-society (dijo «De aquí» con ese enlace).

- **La skill, sin cambios:** `.claude/skills/_externo/ecom-society/` (`tienda/` con su `plantilla/` y `copy/`, commit
  `affd608`, con README). Es material de terceros: `_externo` ya está en `FUERA` del paquete público. Sin esa carpeta,
  la opción sale «no disponible».
- **Servidor** `app/server/lib/landings/plantilla-reto.js`: la página NO se diseña, se llena `datos.json` con la forma
  exacta de `datos-ejemplo.json` (`diferenciasDeForma`: mismos campos y cantidades, íconos válidos, rutas `fotos/…`, sin
  variables ni guiones largos). `armarReto` = `armar.py` en JS (mismo HTML, CSS y JS de la skill tal cual; en la
  previsual cada foto lleva `?v=` para no quedarse con el gris en caché, el `datos.json` queda limpio).
  `exportarGaleria` = `exportar_galeria.py` (Chrome de Remotion, 7 piezas a 2160 px). `normalizarDatos`: precios,
  antes y ahorro de los 3 paquetes, fin de la oferta, galería `galeria-N.png`, logo, frasco y `videos.items = []` los
  pone el código. `paquetesReto`: margen = (precio − costo − pasarela) / precio, marca los de menos de 60 %. USD o COP.
- **Los 4 pasos con aprobación** (`index.js`: `crearConReto`, `accionReto`, `costoReto`; landing `modo: 'reto'`,
  `estado: 'esperando'` entre pasos, `reto: { paso, estado, estructura, paquetes, copy, fotos, muestras, aprobado }`):
  1 estructura (IA `reto-estructura.json`: 29 bloques) · 2 copy (IA `reto-copy.json`: datos + prompt de cada foto; ya
  arma la previsual con fotos en gris) · aprobar el copy NO genera: queda `reto.estado = 'confirmar'` · 3 fotos con
  `{ accion: 'fotos', confirmo: true }` (ChatGPT o Gemini según Ajustes, con la foto del producto de referencia, 3 a la
  vez; logo de Productos o uno hecho con la IA; frasco = la foto recortada con rembg), luego arma, exporta el carrusel y
  vuelve a armar · aprobar el prototipo → `lista`, carrusel al embudo y aviso. «Pedir cambios» en cada paso
  (`reto-cambios.json`, solo lo pedido; en el paso 3 no rehace fotos salvo las nuevas y re-exporta el carrusel).
  «Quitar las de muestra» vacía reseñas, videos, lista de reseñas, número de clientes y la pieza 4 del carrusel.
- **Rutas:** `GET /api/landings/reto/info`, `POST /api/landings/reto`, `GET /api/landings/:id/reto/costo`,
  `POST /api/landings/:id/reto { accion: aprobar|cambios|fotos|quitar-muestras|reintentar }`.
- **Pantalla** `app/src/pantallas/landings/Reto.jsx`: «Crear desde cero › Reto (eCom Society)» (producto, moneda, 3
  precios y el normal, costo de cada paquete, pasarela, fin de la oferta) y, en la tarjeta, los pasos, la tabla de
  paquetes con su margen, los 29 bloques, la previsual (celular o escritorio), la tarjeta de costo «Sí, hacer las N
  fotos» y el aviso de reseñas de muestra.
- **Decisiones simples que tomé** (anotadas en el PR): reseñas de muestra como dice la skill pero marcadas y con botón
  para quitarlas; los videos de clientes no se hacen (cobrarían en kie.ai) y su bloque queda escondido; las copias «hd»
  son la misma foto (sin upscale).
- **Pruebas:** `ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-landings-reto.mjs` 36/36 (nueva); build de Vite.
  Capturas oscuro/claro y celular en `/mnt/project-files/ventas/landing-como-skill/` (390 px sin desborde ni errores).
- **Límites:** no se probó con Claude ni ChatGPT reales (en modo prueba todas las fotos son la del producto). Falta el
  paso 4 de la skill (subir a Shopify con su sección `pdp-reto.liquid`, la plantilla `product.reto` y las 3
  variantes): hoy se descarga o se usa «Subir a Shopify» de siempre. Siguiente paso: ese paso 4.
- **Observaciones de qa (no bloquean, pendientes):** (1) si falla un «cambios» en el paso 3, «Reintentar» rehace el copy
  sin el pedido y vuelve al paso 2; (2) tras «Quitar las de muestra», un «cambios» posterior obliga a la IA a volver a
  poner reseñas (la forma lo exige); (3) arreglado: el error al quitar muestras sin copy ya sale en español.
- **PR:** #345, espera visto bueno de Kaleth con capturas (cambio visible de flujo). Regresión: probar-landings 109/109,
  probar-plantillas-landing 49/49, probar-embudo-landing 23/23.

## Landings listas para el método de copy (2026-12-03, AG-ventas)

Pedido del usuario: «deja preparadas las landings para el método de copy que está haciendo la cuenta B. Plantilla con
títulos de sección "beneficio principal + tiempo de transformación + deseo central", y cada sección con la instrucción
de la imagen que muestra ese título. Cuando la cuenta B entregue el cerebro de copy, solo se conecta.»

- `app/server/lib/landings/plantilla-copy.js` (nuevo): 6 secciones en orden (portada, el problema, beneficios, cómo se
  usa, reseñas, oferta), alineadas con las partes `landing` del agente de copy de la cuenta B (`lib/copy/paquete.js`,
  rama `ag/copy/metodo-usuario`). Cada título sale con la fórmula `**beneficio** en tiempo: deseo central` desde el
  bloque «para el copy» de la investigación (`paraCopyDe`: tiempos[].resultado/tiempo, deseo_central, avatar, frases
  respaldadas). Cada sección trae su imagen (quién, qué se ve, dónde, emoción y «muestra literalmente <título>», nunca
  antes y después). Bloque «Tratamiento completo x3 $precio» solo en portada y oferta. Lo que falta queda
  «[falta dato: …]» y se lista en `faltan_datos`. Investigaciones de antes del método (sin tiempos): usa
  `claves.beneficio_principal` en portada, problema y oferta, con el tiempo marcado como falta.
- **Conexión con la cuenta B:** `conectarCerebro(plantilla, paquete)` pone los textos del paquete (primera opción por
  sección, las otras como `alternativas`, su `instruccion_visual`, las 3 `imagen_landing` y las reseñas). Basta con que
  el cerebro deje su salida en `temp/_productos/<id>/copy/paquete.json` (`RUTA_PAQUETE`): `plantillaDeProducto` lo lee
  sola. Si la cuenta B prefiere otra ruta, solo cambia esa constante.
- `adaptar` (lib/landings/index.js): cuando la landing es para un producto, guarda `plantilla-copy.json` en la carpeta
  de la landing y le pasa a la IA `briefParaIA` (fórmula, cada título y cada imagen, sin inventar lo que falta).
  Aplica a «Crear desde cero», «Con mi plantilla» y «Clonar para tu producto».
- Ruta `GET /api/landings/plantilla-copy?productoId=&precio=` → `{ plantilla }` (null sin investigación).
- Pantalla: en «Crear desde cero», al elegir la investigación aparece «Cómo se arma tu landing · 6 secciones»
  (plegable) con cada título, su bloque de oferta, su imagen y las faltas marcadas en amarillo punteado.
- Pruebas: `ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-plantilla-copy.mjs` 10/10; `probar-landings` 109/109;
  `probar-plantillas-landing` 49/49; build. Capturas oscuro/claro, escritorio y celular, sin desborde.
- Límites: no se probó con la IA real; el cerebro de la cuenta B todavía no escribe `paquete.json` (está en su rama).
  Hoy las investigaciones del usuario son del formato anterior: sin tiempos de transformación, así que los títulos
  salen con «[falta dato: tiempo]» hasta que se rehaga la investigación con el método nuevo.

## Landing completa → conversación de WhatsApp con todas sus fotos y videos (2026-12-01f)

Pedido (hilo «Usar fotos y videos de la landing en WhatsApp»): «más que todas las fotos y videos para el WhatsApp, pero
para eso debemos tener lista la landing completa y luego ya el flujo para el WhatsApp». Lectura: flujo encadenado; el
embudo de WhatsApp usa TODOS los medios de la landing terminada (no solo el carrusel), cada uno en la etapa donde mejor
vende, sin generar ni pagar; si falta material, recomendarlo. Primera versión. Rama `claude/project-thread-sywmvn`;
PR solo después del sí del usuario.

- `lib/landings/medios.js` → `mediosDeLanding(carpeta)`: todas las `img`/`[data-src]`/`srcset`/`video`/`source` locales del
  `index.html` final, en orden de lectura, sin duplicados ni placeholders/externos/`..`, imágenes ≥ 6 KB, videos ≤ 64 MB,
  máx. 40. Salta `prueba-social`, `pie`, barras y `franja`. Cada uno lleva `categoria` (producto, dolor, beneficio,
  ingredientes, uso, resultado, testimonio, experto, confianza, oferta, creativo, otro: por `data-seccion` de AMUNA/CEN
  —`CATEGORIA_DE_SECCION`— o, en clonadas, por clases/id/título con `PISTAS`), `contexto` (título, alt, texto de la tarjeta)
  y `carrusel`.
- `lib/embudo/landing.js`: `copiarLanding` (antes `copiarCarrusel`) copia todo a `temp/_embudo-<id>/landing/NN-hash.ext`;
  WebP/AVIF → PNG y WebM/MOV/M4V/GIF → MP4 H.264 (ffmpeg; sin ffmpeg se copia tal cual); `pesado` si un video pasa de
  16 MB (límite de WhatsApp). `e.landing` = `{id, titulo, fecha, imagenes (carrusel, como antes), medios}`.
  `estadoLandingDelProducto` → lista / sin-medios / en-proceso / sin. `limpiarCopias` también respeta lo que usa la conversación.
- `lib/embudo/medios.js`: `colocar` reparte lo no usado por prioridad (dolor, uso, resultado, testimonio, beneficio,
  ingredientes, experto, confianza, oferta, creativo, producto) según `DESTINOS` (p. ej. testimonio → prueba,
  seguimiento, objeción «¿funciona?»; confianza → cierre, objeción, oferta; producto → saludo, oferta, prueba) con cupo
  por mensaje (saludo 1, dolor 2, prueba 3, oferta 2, cierre 1, seguimiento 1; la imagen del embudo cuenta solo si ya
  está generada), máx. 2 del mismo tipo en Prueba y 1 en otras etapas, 2 por objeción. No toca lo elegido a mano salvo
  `rehacer`. Lo que no cabe = material de apoyo. `recomendar` (etapas sin foto/video, sin videos, sin testimonios,
  videos pesados, apoyo, landing sin terminar/sin traer). `paraLaIA` = la lista que recibe la IA.
- Conversación: mensajes con `medios: [landing/NN-hash.ext]` (máx. 3) y objeciones (máx. 2); `normalizar(d, {medios})`
  descarta lo que no es de la landing vinculada; `probar` avisa medios faltantes, pesados o >3 adjuntos. El encargo a
  la IA incluye la regla de dónde poner cada medio y el material `mediosDeLaLanding`; tras la IA (y tras reescribir una
  etapa) `colocar` completa lo que no usó. Exportar: TXT «📎 Adjunta landing-04-testimonio.png…» y sección «MATERIAL DE
  APOYO»; JSON `flujo[].medios`, `objeciones[].medios`, `materialDeApoyo`; CSV (misma cabecera `imagen`, varios archivos
  con « | », filas `/foto1`…). `conv.nombreMedio` da el nombre de descarga.
- Encadenado: al terminar una landing (`carruselAlEmbudo` en landings/index.js) los embudos del producto **sin landing o
  con esa misma** la reciben completa (antes solo los sin carrusel); si ya hay conversación, `recolocar` suelta lo que ya
  no existe y reparte lo nuevo (sube `cv`). Desvincular quita sus medios de la conversación.
- Vista `conversacion`: `landing {estado: lista|incompleta (embudo viejo con solo carrusel)|por-traer|en-proceso|
  sin-medios|sin, disponible, titulo, fotos, videos}`, `medios[]` (url, nombre, muestra, usadoEn), `sinUsar`,
  `recomendaciones`, `colocacion`. Ruta nueva `POST /api/embudos/:id/conversacion/medios {cv, rehacer}`.
- UI (`Conversacion.jsx`): pasos «1 Landing completa / 2 Conversación» con «Traer landing / Traer completa / Ir a
  Landings»; confirma antes de escribir sin landing; álbum de fotos/videos en cada burbuja y objeción; selector de
  medios al editar; panel «Fotos y videos en la conversación» (dónde va cada uno, descarga con nombre, «Poner las que
  faltan», «Repartir todo de nuevo») y Recomendaciones.

Validación sin gasto: `node app/herramientas/probar-embudo-medios.mjs` **25/25** (con `EMBUDO_UI=<carpeta>` capturas de
escritorio y 390 px sin desborde ni errores). Regresiones: `probar-embudo-landing` **23/23** (actualizada: al terminar la
landing ahora también se refresca el embudo ya vinculado a esa misma landing → 2 embudos), `probar-embudo-conversacion`
**20/20**, `probar-embudo` **59/59**, `probar-landings` **109/109**, `probar-plantillas-landing` **25/25**,
`probar-oficina-produccion` **10/10**; build de Vite OK. **Sin probar:** con una landing real de la Mac del usuario ni
con Claude/ChatGPT reales eligiendo los medios (en modo prueba la conversación de muestra no trae medios y los reparte
`colocar`), ni la importación en una herramienta de WhatsApp real. **Supuestos:** se puede escribir la conversación sin
landing (con confirmación) y los medios llegan después solos; no se escribe la conversación automáticamente al terminar
la landing (usa la cuenta de IA del usuario: se recomienda en el paso 2). Siguiente paso posible: descargar todos los
medios en un ZIP y publicar el flujo con sus adjuntos en iComfly con aprobación.

## Carrusel de la landing en el Embudo (2026-12-01c)

Pedido (tarea del proyecto): al terminar una landing, extraer las imágenes de su carrusel y usarlas en el Embudo de
WhatsApp sin generar ni pagar imágenes nuevas. Primera versión; PR solo después del sí del usuario.

- `lib/landings/carrusel.js`: lee el `index.html` final de `temp/_landings/<id>/`. Orden de preferencia:
  `[data-seccion="galeria"]` de AMUNA y CEN (miniaturas `data-src`); si no hay, en landings clonadas el carrusel
  (`.kc-carrusel`, Swiper, Slick, Splide…) dentro de la galería del producto, o el primero con 2+ imágenes. Solo
  archivos locales de la carpeta (sin `gris:`, `data:`, enlaces externos ni `..`), sin duplicados, ≥ 6 KB, máx. 20.
- `landings/index.js` → `carruselAlEmbudo` al quedar «lista» (crear con plantilla y clonar/adaptar): escribe
  `carrusel.json` y llama a `embudo.landingTerminada`, que vincula la landing a los embudos del producto SIN carrusel
  (los que ya tienen uno no se tocan). `embudo.crear` (ahora async) trae el de la landing más reciente del producto.
- `lib/embudo/landing.js`: copia a `temp/_embudo-<id>/landing/NN-<sha1>.ext`; WebP/AVIF → PNG con ffmpeg (si falta,
  se copia tal cual). El embudo no depende de que la landing siga existiendo. `limpiarCopias` borra lo no usado.
- Embudo: `e.landing` {id, titulo, fecha, imagenes}. `usarImagenLanding` pone una imagen en una sección
  (`origen:'landing'`, `duenos[s]='landing'`, guarda la generada anterior en `previa` para «Volver a la imagen
  generada»); nunca queda «desactualizada». Bloqueada si esa sección está generando. Corregir una imagen de la landing
  la usa como anterior (`generar-embudo.js` acepta `landing/NN-hash.ext`), siempre con presupuesto y confirmación.
- Rutas: `GET /api/embudos/:id/landings`, `POST /:id/landing {version, landingId|null}`,
  `POST /:id/imagen-landing {version, seccion, archivo|null}`, `GET /:id/landing/:archivo` (`?descargar=1&nombre=`).
  `POST …/landing` exige permiso de Embudo **y** Landings (`puedeAccion`); la vinculación automática no.
- UI (`pantallas/embudo`): panel «Imágenes del carrusel de tu landing» (elegir landing, «Usar en…» por imagen,
  descargar), estado «Imagen de tu landing» y botón para quitarla/volver en cada sección.

Validación: `probar-embudo-landing.mjs` **25/25** (extracción AMUNA/clonada/sin carrusel, solo landings del producto,
copia WebP→PNG, sin trabajos ni presupuestos, descarga, rutas fuera bloqueadas, versión, volver a la generada,
corrección real con proveedor simulado, vinculación al terminar, desvincular; con `EMBUDO_UI=<carpeta>` y
`CHROME_PATH` captura escritorio/390 px sin desborde del panel). Regresiones: Embudo **59/59**, Landings **109/109**
(nueva: `carrusel.json` al terminar AMUNA). Límites: sin generaciones reales; no se probó con una landing clonada
real de Shopify ni en la Mac del usuario. Las imágenes del carrusel no tienen el formato 9:16 / 4:5 del Embudo (AMUNA:
la 1 es alta, las demás cuadradas); se muestran enteras. La barra superior de la app ya se pasaba ~10 px a 390 px (anterior).
## Landings: clonar para un producto y crear desde cero con base SCION (2026-12-01h)

Pedido del usuario: «la opción de clonar tal cual pero para un producto y otra opción de crear desde 0 en automático
seleccionando la investigación de mercado, pero como base es la plantilla gris» (SCION).

- Pestañas de Landings: «Clonar tal cual» (con «Para tu producto»), «Crear desde cero» (bases SCION por defecto, AMUNA,
  CEN) y «Con mi plantilla».
- Clonar para producto: `crear({ modo: 'clon-producto', productoId, precios? })`. En `trabajar`, después de la copia
  fiel: `plantillaDesdeLanding({ aunArmandose: true })` (baja scripts y archivo de datos), `analizarPlantilla` +
  `esperarPlantilla`, `copiarPlantilla` a la landing, `modo: 'plantilla'`, `clonadaDe`, `adaptar` y la comprobación
  de estructura. La landing guarda el análisis de la plantilla; la plantilla queda en «Con mi plantilla».
- Desde cero: `POST /api/landings/crear-desde-cero { productoId, precios?, prompt? }` exige la investigación de
  mercado del producto (409 si no hay). `asegurarPlantillaBase` (mis-plantillas.js) clona `PLANTILLA_BASE.url`
  (SCION; `ANUNCIOS_PLANTILLA_BASE_URL` la cambia), la guarda con `base: true`, la aprende y la reutiliza (una sola
  vez aunque se pidan dos a la vez). `GET /api/landings/plantilla-base` dice si ya está lista.
- Pruebas (modo prueba, sin gastar): `probar-plantillas-landing` **49/49** (incluye las dos formas, con una tienda
  local como base), `probar-landings` 109/109, permisos, capturas y personas correctos; build; pantalla revisada en
  escritorio y celular sin desborde.
- Límites: no se probó con SCION real ni con la IA real (la red de la nube bloquea ese sitio); la primera landing desde
  cero tarda más porque trae y estudia SCION. Sin precios, quedan los de la plantilla.

## Plantilla de landing con archivos y datos en JavaScript (2026-12-01e)

Pedido: la plantilla real del usuario (SCION roll-on, https://scion-cuidado-diario.kad-ads-3396.chatgpt.site) trae en el
HTML solo ~1 de cada 5 textos; el resto lo dibuja `storefront.*.js` desde `scion-data.*.js` (combos, precios, reseñas,
FAQ, pasos, ~32 imágenes). El usuario eligió «plantilla completa + datos».

- `lib/landings/textos-js.js` (nuevo): lee los literales de un .js (salta comentarios y regex; plantillas sin `${}`),
  elige textos para personas (`esTextoHumano`, que descarta CSS, selectores, media queries y «use strict», probado
  contra los archivos reales de SCION), precios por campo (price, compareAt…), rutas de imágenes; `reemplazar` en su
  lugar con la misma comilla y `esValido` (vm.Script). `tipoDeArchivo`: 'datos' (pocas funciones) o 'interfaz'.
- `mis-plantillas.js`: `subirArchivo` (PUT `/api/landings/plantillas/:id/archivos?ruta=`, valida ruta, tipo y tamaño),
  `archivosDeDatos`, `localizarScripts` (al guardar desde una landing clonada baja los scripts del mismo sitio y las
  imágenes que nombran). Las piezas y avisos cuentan los textos de los archivos de datos.
- `adaptar` (modo plantilla propia): manda a la IA los textos (`d<n>`) y precios (`p<n>`) **solo de los archivos de
  datos**; los de interfaz (departamentos, «Subtotal», trozos con variables) no se tocan. Las imágenes que nombran los
  scripts se agrupan (miniatura + grande) y se cambian por una sola nueva. Solo escribe un .js si sigue válido
  (`datos.invalidos` si no). La landing guarda `adaptada.datos`.
- Capturas con scripts activos solo para plantillas (`conScripts`), para que el análisis vea lo que dibuja el JS.
- Interfaz: «Subir la carpeta de la landing» (webkitdirectory, sube cada archivo con progreso) y línea de fidelidad con
  textos/precios/imágenes/archivos cambiados.
- Pruebas (modo prueba, Claude falso, sin gastar): `probar-plantillas-landing.mjs` **39/39** (carpeta tipo SCION y
  clonado por URL de una tienda local que se dibuja con JS), `probar-landings` **109/109**, capturas, personas y
  permisos correctos; build. El lector se comprobó en el navegador con los archivos reales de SCION: `scion-data`
  como datos (189 textos, 3 precios, 32 imágenes, sigue válido tras reemplazar).
- Límites: la red de la nube bloquea el sitio de SCION, así que no se hizo una landing real completa con ella ni con la
  IA real; hacerlo en la Mac (Clonar → Guardar como plantilla, o subir la carpeta). Los textos de interfaz del
  storefront (botones, avisos del pedido) quedan como en la plantilla.

## Landings con plantilla propia (2026-12-01b)

Pedido del proyecto: el generador de landings «en base a una plantilla debe realizarlo tal cual, aprendiendo muy bien
los textos», y «aprender y aplicar las estrategias por medio de los HTML que se proporcionarán». Antes solo había
clonar por URL y las dos plantillas fijas (AMUNA, CEN); no se podía dar un HTML propio.

- `lib/landings/mis-plantillas.js`: plantillas en `temp/_landings/_plantillas/<id>/` (`original.html` intocable,
  `index.html`, `textos.json`, `analisis.json`, `plantilla.json`; `assets/` y capturas fuera de Git). Se crean
  subiendo/pegando el HTML (`POST /api/landings/plantillas?nombre=`, cuerpo text/html, máximo 3 MB) o desde una landing
  clonada con sus imágenes (`/desde-landing`). Avisa los archivos locales que no vinieron.
- Aprende con `analizarPagina` (index.js, el mismo análisis de las landings, ahora reutilizable): además de lo de
  siempre, fórmula y ejemplo por sección, estilo (tono, persona, titulares, frases, recursos), vocabulario y
  estrategias reutilizables.
- `crearConPlantilla` (`POST /api/landings/crear-con-plantilla`): copia `original.html` tal cual y usa `adaptar` en modo
  plantilla (conserva comentarios, doctype y la letra: **no aplica Inter**), con lo aprendido de esa plantilla, precios
  opcionales y las estrategias de las demás plantillas. `compararConPlantilla` comprueba la estructura (etiquetas, ids y
  clases en orden) y la landing guarda `fidelidad`.
- Las estrategias de todas las plantillas también llegan a «Para mi producto» (adaptar por URL). AMUNA y CEN no cambian.
- Vista aislada `/landing/plantilla/<id>/` con CSP sandbox (sus scripts no tocan la app). Interfaz: Landings › «Con mi
  plantilla» (`MisPlantillas.jsx`) y «Guardar como plantilla» en cada landing.
- Arreglo de paso: `adaptar` crea `assets/` si no existe (antes fallaba la imagen en una página sin esa carpeta).
- Pruebas (Linux, modo prueba, Claude falso): `probar-plantillas-landing.mjs` **25/25**; regresión `probar-landings`
  **108/108**, capturas, personas y notificaciones correctas; build de la interfaz; revisada en escritorio y celular
  (sin desborde; el selector de tres opciones se acomoda en el celular). No se usó IA real ni ChatGPT real.
- Límites: un HTML subido no trae sus imágenes relativas (usar direcciones completas o clonar por URL). Si la IA cambia
  el sentido de un texto, la estructura sigue idéntica pero el contenido hay que revisarlo. No probado aún con un HTML
  real del usuario ni con su IA.
- Siguiente: probarlo con los HTML que el usuario dé; después, llevar las estrategias aprendidas al equipo de AMUNA/CEN
  y al Embudo de WhatsApp (mismas imágenes del carrusel).
## Conversación de venta por WhatsApp y departamento activo (2026-12-01a)

Pedido (hilo «Armar el embudo de WhatsApp completo»): construir el embudo conversacional por etapas, escrito por
agentes con la investigación, exportable o conectable a la herramienta de WhatsApp, y activar los agentes de
WhatsApp en la Oficina. Primera versión. Rama `claude/project-thread-5vuc81`; se preguntó al usuario antes de abrir PR.

- **Embudo → pestaña «Conversación»** (`app/src/pantallas/embudo/Conversacion.jsx`; la pestaña «Imágenes» es lo de
  siempre; `#/embudo-whatsapp/:id?vista=conversacion` abre directo). «Escribir la conversación» lanza una sesión con la
  IA de Ajustes (`motor-ia.lanzarSesion`, tipo `embudo-conversacion`): **no cobra en kie.ai ni envía mensajes**.
- **Etapas:** saludo, dolor, prueba, oferta, cierre y seguimientos (2-4 con horas sin respuesta), más objeciones
  (respuestas rápidas) y estrategia (avatar, ángulo, tono, oferta y **supuestos**). Cada mensaje puede llevar una de
  las cinco imágenes del embudo (hero→saludo, dolor→dolor, beneficios/ingredientes/uso→prueba). Variables `{nombre}` y
  `{asesora}`; lo que falta va `[entre corchetes]` (precios, testimonios…), nunca inventado.
- **Lógica:** `app/server/lib/embudo/conversacion.js` (etapas, encargo a la IA, normalizar, validar salida, pruebas,
  exportar y muestra para modo prueba). Estado en `temp/_embudo-<id>/embudo.json → conversacion` (`cv` versión propia,
  mensajes, objeciones, estrategia, trabajo, reescrituras, historial de hasta 10 versiones, exportado). Funciones en
  `embudo/index.js`: `escribirConversacion` (toda o una etapa), `editarConversacion`, `exportarConversacion`, `paraOficina`.
- **Rutas:** `POST /api/embudos/:id/conversacion` `{cv, etapa?, indicacion?}`, `PUT` `{cv, mensajes, objeciones}`,
  `GET .../conversacion/exportar?formato=txt|json|csv` (descarga).
- **Pruebas automáticas (estación Pruebas):** bloquean exportar si falta una etapa, un mensaje pasa de 1000 caracteres o
  los seguimientos no van en orden; avisan largo >600, promesas médicas («cura», «100 %», «garantizado»…), urgencia
  falsa, variables desconocidas, imágenes no generadas y listan los pendientes `[…]`.
- **Edición:** cada mensaje se edita (texto, imagen, cuándo/horas), copia, borra o agrega; objeciones igual.
  «Reescribir esta etapa con IA» con indicación opcional cambia solo esa etapa (Optimización) y guarda la anterior.
- **Exportar:** TXT (guía para pegar), JSON (flujo con disparadores `al-escribir/tras-respuesta/seguido/sin-respuesta+horas`
  e imágenes) y CSV de respuestas rápidas (`/saludo1`, `/objecion1`…). **Supuesto:** no hay conexión directa todavía; el
  JSON/CSV queda listo para importar. Siguiente paso posible: publicarlo en iComfly (flujos y respuestas rápidas,
  conector disponible en la cuenta) con aprobación del usuario.
- **Oficina:** «Embudos de WhatsApp» ya no está «en construcción» (`oficina-produccion.js` y `oficina.js` FIJAS).
  Estaciones reales: Estrategia y Mensajes (la sesión que escribe), Flujos (imágenes pedidas generadas o
  generándose), Pruebas, Automatización (exportado) y Optimización (reescrituras). Trabajo `wa-<id>`; queda «Te
  necesita» hasta exportar. El botón del departamento abre el Embudo. Landing y análisis siguen en construcción.

Validación sin gasto: `node app/herramientas/probar-embudo-conversacion.mjs` **20/20** (reglas, servidor en modo
prueba, edición con versión, bloqueo de exportación, reescritura de etapa, tres exportaciones y Oficina);
`probar-embudo.mjs` **59/59**; `probar-oficina-produccion.mjs` **10/10** (actualizada: WhatsApp ya no es «pronto»);
build de Vite OK; capturas Playwright de la pestaña en escritorio y celular (390 px sin desborde). **Sin probar:** la
escritura con Claude/ChatGPT reales (en modo prueba se usa una conversación de muestra) ni la importación en una
herramienta de WhatsApp real.

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-27k`: AMUNA TAL CUAL + PROFESIONAL EN «CUIDADO». El usuario eligió «AMUNA tal cual» (deshace el orden y el titular de la 27j: `ORDEN_SCROLL` vuelve al de AMUNA, H1 = nombre del producto, sin titular/subtítulo/dolor en molde ni `REQUERIDOS`; se borró `auditor.js` y su componente; queda `RE_CURA`) y pidió un doctor en «cuidado». Decisión «Real o ilustrativa»: `profesional { foto, nombre, especialidad }` solo con `autorizado: true` (form + `index.js` → `assets/profesional.*`; placa `.care-badge`; el slot `cuidado` no se genera); sin él, slot `cuidado` tipo `consulta` con `CONSULTA` fijo (consulta médica, sin producto, sin nombre, sin referencias) y `cuidado.nota` «Imagen ilustrativa…». Artefacto actualizado (orden AMUNA, gris y ejemplo). Pruebas: probar-landings 107/107, humo 86/86, build OK. 
Antes: `2026-11-27j`: LA CLASE DE JOAQUÍN BUELVAS EN LA PLANTILLA AMUNA. El usuario mandó la clase «Cada página es una landing» y eligió «Textos + reordenar». `render.js`: `ORDEN_SCROLL` en 8 pasos (galería, prueba social, titular, DOLOR, creativo, ruta, testimonios, historias, experiencias, capturas, reseñas, ingredientes, pasos, franja, comparación, OFERTA, aviso, compra clara, dudas, cuidado, FAQ, pie); titular = `.t-producto` + H1 `titulo.titular` + `titulo.subtitulo` + botón `#ctaArriba` (la barra fija sale al pasarlo); sección `dolor` (3 frases + cierre). Molde (`datos.js`) y `GUIA` con la clase; Emilio propone titular, subtítulo y frases de dolor, con la promesa de los ajustes de anuncios del producto. `erroresTextos`: titular con tiempo (`TIEMPO` + «primer día/semana/mes»), subtítulo «Para…», `RE_CURA`. `plantillas/amuna/auditor.js` (`auditarLanding`: 6 pilares, 18 puntos, sin IA) → `landing.auditoria` y componente `Auditor` en la pantalla. Pruebas: probar-landings 106/106, humo 86/86, build OK. 
Antes: `2026-11-27i`: TITULARES SIN CORTE. En la landing real de Canela de Ceylán (captura del usuario) el titular de galeria-01 salió cortado arriba y la última línea abajo: GPT copiaba la composición 9:16 de la referencia en su lienzo 2:3. `promptDeImagen` (piezas) ahora dice el lienzo real (1024×1536 / 1024×1024), que reacomode los bloques y deje 8 % vacío arriba y abajo; `tocaElBorde` (filas 0, 1 y la última contra el fondo, >12 % distinto) y, si toca, se rehace una vez con «15 % más chico». Pruebas: probar-landings 102/102. 
Antes: `2026-11-27h`: PLANTILLA AMUNA CON LA MISMA CANTIDAD. Pedido: «tiene que tener tal cual lo de esta landing, la misma estructura y cantidad de info». `REQUERIDOS` exactos (checks 4, dudas 4, ruta 4, pasos 3, franja 3, comparación 6, garantías 3, cuidado 3, FAQ 11, legales 2) y `erroresTextos` compara cada texto de 6+ palabras con su par del molde (70 %-135 %). Carrusel `ugc-1..9` (35 imágenes sin capturas; `VARIEDAD` con 21 mujeres y escenas). Reparto de reseñas reales: con 1 ya salen testimonio, «Ellas cuentan» y experiencias (sin foto, la del producto); estrellas bajo «Experiencias con…» y selector de orden (script) solo con reseñas. Los testimonios siguen sin inventarse. UI: «Pegar varias reseñas» (`src/datos/resenas-pegadas.js`) y contador «11 reseñas (5 con foto) y 9 capturas». Pruebas: probar-landings 101/101, humo 86/86, build OK. 
Antes: `2026-11-27g`: PLANTILLA AMUNA SIN CORTES. El usuario probó la 27f («hizo bien») y pidió analizar cómo están armadas las imágenes (historias, chat, reseñas, doctora), que no salgan cortadas, fotos caseras variadas con luz natural, y «lo más rápido posible». Pidió hacer chats, reseñas y doctora «de igual manera»: NO se inventan (testimonios y avales falsos); los chats salen de capturas reales que sube el dueño. Cortes: ChatGPT solo 1:1/2:3/3:2 (`aspectoGpt`); `aMedida` rellena las piezas con el fondo (pad, sin recorte) y recorta solo el sobrante en fotos; el prompt dice cuánto se ve (`visible`). Historias 1080×1920 y pasos 786×1074 (la caja). `VARIEDAD` (15 mujeres y escenas) repartida sin repetir; prompt «HOMEMADE PHOTO… natural light only». Historias con marco IG en HTML (`historiasIG`: barritas, avatar, `historias.usuario`, `historias.stickers`). `capturas` (ids de /api/landings/fotos) → `assets/captura-N` → carrusel «Experiencias con …» y no se generan los ugc. 3 imágenes a la vez (por hilo, sin mezclarse). Fondo medido solo si está a ≤24 por canal del pedido. Pruebas: probar-landings 98/98, humo 86/86, build OK. 
Antes: `2026-11-27f`: LANDINGS CON LA PLANTILLA AMUNA. El usuario aprobó en un artefacto (https://claude.ai/artifact/ARoeWPszMCFPG2bGQroKGx) la estructura de su landing de AMUNA (klickshoppe-col) en gris, con la medida exacta de cada imagen, y pidió llevarla a la herramienta «tal cual» (textos, intención de cada persona, imágenes por GPT). Prueba social: decisión «Reales + GPT». `landings/plantillas/amuna/`: `datos.js` (AMUNA y GRIS del artefacto), `guia.js` (GUIA por sección y 31 SLOTS con medida, tipo pieza/foto y qué va), `render.js` (`htmlDeLanding`: HTML estático que se ve sin JS + script corto: galería, combos, modal, barra fija; `ph()` recuadro gris con su medida), `estilos.css` (del artefacto, con `--tinta-btn` para acentos oscuros), `referencias/` (31 imágenes de AMUNA a 720 px) y `capturas/` (secciones del ejemplo AMUNA, para Renata visual). `plantilla-amuna.js` (`crearConAmuna`): Emilio, Antonia (solo color → `temaDe`), Valeria (molde = textos de AMUNA, `erroresTextos` exige todo y rechaza variables, «Producto X», cifras de clientas y la marca del ejemplo), Mateo (prompt por SLOT con su referencia), Renata (cambios por ruta JSON) y Renata visual. Imágenes: `generarConChatGPT` (proporción más cercana) → `aMedida` (ffmpeg, crop+scale exacto, JPG); `promptDeImagen` (producto + referencia solo de composición + fondo liso + ANTI_EFECTOS + zona segura); fondo medido en las piezas. Reseñas reales (`pruebaSocialReal`): testimonio, ellas (con foto), experiencias (fotos 6-8), reseñas con nota y barras calculadas, prueba social y «N testimonios»; sin reseñas no salen. `plantilla.js` exporta `agente` (con `maxTurnos` y `errores`) y los helpers de color; `limpiarResenas` guarda `foto` (assets/). `index.js`: `plantilla` (amuna por defecto | cen), `subirFotoResena` + `POST /api/landings/fotos` (temp/_landings/_fotos), JSON de crear a 96 KB. UI: selector de plantilla, estrellas y foto por reseña. Pruebas: probar-landings 92/92 (CEN con `plantilla: cen`; AMUNA: 21 secciones en orden, 31 imágenes con su medida exacta, prompts con referencia y reglas, sin variables ni marca del ejemplo, precios, reseñas reales y nota calculada, títulos sin «clientas», navegador: combo → barra y modal; sin reseñas no salen), capturas-landing y carpetas-generacion OK, humo 86/86, build OK. Límites: 31 imágenes por landing con ChatGPT (tarda); no se probó con ChatGPT real. 
Antes: `2026-11-27e`: LANDINGS SIN VARIABLES, INTER Y EL FONDO DE LAS IMÁGENES. Pedido: nombres, reseñas, opiniones de médicos y fotos de perfil creados por ChatGPT «sin mencionar que es de ejemplo», «no dejar nada como variable», «la tipografía siempre INTER», «color de fondo siempre el mismo que el de las imágenes», «no uses el mismo diseño de texto, efectos que usa chatgpt». Lo que NO se hizo, y se le explicó: reseñas y médicos inventados presentados como reales (testimonios y avales falsos; SIC y Meta). En su lugar (`landings/plantilla.js`): `prepararSecciones` quita profesionales, prueba social y notas de ejemplo; la encuesta pasa a `como-funciona` (pasos 1-4, sin % ni citas); `medico-asesor` pasa a `cuidado` (sin la placa del médico; su foto, `data-tipo="estilo"`); reseñas y testimonio solo con `resenas` reales del formulario (`limpiarResenas`, `ponerResenas` después del equipo, nadie las reescribe; sin ellas se quitan). Se borraron `sinNombreProfesional` y el forzado a «XX»/«Nombre Apellido»; `barrerVariables`/`quitarTexto` quitan el bloque de cualquier texto con variable (`RE_VARIABLE`) o cifra de clientas (`RE_CIFRA_CLIENTES`), también después de Renata visual; "" en sus cambios quita el texto. Precios obligatorios (400 en `crearDesdePlantilla` y en `crearConEquipo`). Inter: `disenoFinal` siempre Inter, el link solo Inter, Antonia ya no elige fuentes; `conInter` en las adaptadas (index.js). Fondo: Mateo y el prompt piden `BACKGROUND: flat solid <bg>` en cada creativo + `ANTI_EFECTOS` (también en las adaptadas); `colorDeBorde` (con `pixeles` de imagen-ads/local.js: el ffmpeg de Remotion no trae rawvideo) mide los bordes y, si la mediana es clara y el texto se lee, pasa a `--bg`; `.care`, `.care-ph::after` y las miniaturas usan `var(--bg)`. Fotos `estilo`/`persona`: mujer colombiana, luz natural, con la foto del producto, «Never a doctor». Formulario: campo «Reseñas reales de tus clientas» y precios obligatorios. Pruebas: probar-landings 79/79 (sin precios 400, sin reseñas no hay reseñas, reseñas reales tal cual, Inter, ninguna variable, cómo funciona en pasos, prompts con fondo y sin efectos, color del borde, barrer variables; `COPIAR_LANDINGS=<carpeta>` guarda las creadas para mirarlas), capturas-landing, carpetas-generacion y avisos OK, humo 86/86, build OK. Límites: las reseñas no llevan foto (van con iniciales); con la foto de prueba (verde) el fondo medido no se usa porque no es claro. 
Antes: `2026-11-25k`: AUDITORÍA REAL DE «CREAR CON EL EQUIPO» (pedido: «analiza realmente lo que hace y si hace tal cual las secciones de la landing de referencia»). Prueba de punta a punta con CAYENNE PEPPER y su investigación real: las 6 respuestas del equipo escritas a mano (`KADS_EQUIPO_DIR` en el claude falso), `crearConEquipo` en modo prueba y capturas de cada `data-seccion` de la base y la creada con Chromium. Resultado: la estructura es idéntica a la base (mismo HTML/CSS/JS, 15 secciones); quedaban: calificación 4,8/1.200 opiniones inventadas, la barra fija con el precio de CEN hasta correr el script, las negritas (`const KW`) con palabras de CEN, las promesas de la sección de profesionales («recibieron el producto», «no pagamos») sin respaldo, cantidades fijas que obligan a inventar (8 filas de costo, 5 profesionales…), el riesgo de índices corridos (pregunta en lugar de respuesta) y nadie mirando la página final. Arreglos en `plantilla.js`: paso 7 `visual`/Renata (capturas de la página con `capturas.js` + `plantillas/cen/capturas/<sección>.webp` de la base, con Read; devuelve cambios, secciones a quitar y problemas); `quitarRepetidos` (textos vacíos de Valeria quitan filas/cifras/profesionales con su chip y contador/reseñas/preguntas/puntos, mínimo 2) y `no_aplica` de Simón (secciones fuera salvo `SECCIONES_FIJAS`); Renata recibe los textos iguales a la plantilla (salvo `GENERICO`) y los desfases de pregunta/respuesta; `+XX.XXX`, `X,X` y `XX opiniones`; pendientes automáticos sobre profesionales y calificación; `#stPrice`/`#stName` estáticos; `KW` desde `negritas` de Valeria. Pruebas: probar-landings 71/71 (incluye la revisión visual con capturas reales de la app de prueba), humo rápido 86/86. 
Antes: `2026-11-25j`: LANDINGS CREADAS CON LA BASE COMPLETA (pedido: capturas de secciones que no salían —registro INVIMA, encuesta, médico, profesionales con filtros, reseñas con foto—, «que no se corten las imágenes», «en los testimonios, foto de perfil según el avatar del producto»; el usuario: registro y encuesta se piden al crear; los profesionales «que ChatGPT lo haga»). La base (artifact 200c3819) había cambiado: plantilla nueva desde la versión 1795616293-8d37 (`plantillas/cen/index.html` + `img/` + `docs/`), armada con un script: `#kads-fuentes`, `body{margin:0}`, galería y foto del médico sin recorte, borde a borde en celular, fuentes literales «Inter» → `--f-display`/`--f-body`, `data-seccion` en 15 secciones. `plantilla.js`: `prepararPlantilla` (sello solo con `registro`, dejando solo el número y el enlace de consulta; fuera los pies de foto y `data-ratio` de la galería); `tipoDe` (creativo, persona, profesional, registro, producto): creativos con foto + guía; personas (avatar de Emilio) y profesionales como retratos sin referencias ni textos; `RE_PROFESIONAL`/`sinNombreProfesional` (Dr./Dra./Nut. → «Nombre Apellido») y cifras de la encuesta → «XX %»; total de la comparación con el precio del trío; `recolorear` (los morados literales de CSS, `style=`, SVG y scripts pasan al tono del accent con la misma luz; texto de style/script por su nodo de texto, no `set_content`); sin comentarios de la plantilla en la página final. Pantalla: campo «Registro sanitario». Límite elegido: los nombres y opiniones de profesionales no se inventan (publicidad engañosa en salud). Pruebas: probar-landings 65/65, humo rápido 86/86; captura con Chromium de la plantilla pintada de rojo. 
Antes: `2026-11-25i`: LANDINGS CREADAS DE BORDE A BORDE (pedido: «las imágenes del carrusel salen con esos espacios arriba; toda la landing debe ocupar el ancho de la pantalla»; eligió solo en celular). `plantillas/cen/index.html`: `.g-main img` sin `aspect-ratio:941/1672`/`object-fit:contain`/fondo blanco (la caja fija de CEN rellenaba de blanco las imágenes cuadradas); `body{margin:0}` (se había perdido al quitar el esqueleto del artifact: toda la landing tenía 8 px del navegador); `@media (max-width:600px)`: `.g-main` y `.stack` con márgenes negativos iguales al gutter (de borde a borde) y sin redondeo. Verificado con Chromium sobre la landing del zip del usuario: a 412 px la imagen principal mide 412 de ancho desde x=0, sin franjas, sin scroll lateral; a 1280 px la columna centrada. Pruebas: probar-landings 58/58, humo rápido 86/86. 
Antes: `2026-11-25h`: LANDINGS CREADAS: IMÁGENES Y PRECIOS (pedido: comparar la creada para CAYENNE PEPPER —zip `landing-cayenne-pepper-1e4543`— con la base; lado a lado en Chromium: textos, paleta y tipografía bien; la imagen principal era una foto suelta cuadrada con franjas blancas en vez del creativo-infografía 9:16 de la base, y los combos decían «Precio por definir» con los tachados de la plantilla). `plantilla.js`: cada imagen de la plantilla con `ruta`, `w`×`h` y `aspecto` (`medidas` de clonar.js, `aspectoDe`); Simón y Mateo con `Read` sobre esas imágenes (`leer` de `agente`) y Mateo hace una TRADUCCIÓN ESTRUCTURAL (mismos bloques y lugar; nunca sellos/registros que el producto no tenga); al generar, el aspecto es el de la plantilla y ChatGPT recibe [foto del producto, la imagen de la plantilla en PNG (`referenciaPng`, ffmpeg) como guía de composición] con una instrucción fija de no copiar marca/producto/textos. Precios: `crearDesdePlantilla({ precios: { uno, dos, tres, antes } })` (`limpiarPrecios`, `cop`): van a Valeria/Renata como fijos y el código los pone en cada combo (`strong`, tachado = antes×n, «Ahorras») y en `OFFERS`; sin precios, «Precio por definir» y fuera los tachados y ahorros. Pantalla: los 4 campos en «Crear con el equipo». En prueba, `prueba-imagenes.json` anota aspecto y guía. Pruebas: probar-landings 58/58, humo rápido 86/86. 
Antes: `2026-11-25g`: LANDINGS CREADAS CON LA IDENTIDAD DEL PRODUCTO (pedido: «así la generó: debe ser para el producto, paleta de colores, tipografía y demás, con la info del producto y su investigación»; la de CAYENNE PEPPER salió con la cara de CEN). Plantilla `plantillas/cen/index.html`: todos los colores a tokens en `:root` (`--accent-hover`, `--accent-sombra`, `--tinte`, `--topbar-ink`, `--texto-2` nuevos), `h1` con `--f-display`, `<link id="kads-fuentes">`, aria-labels sin la marca. `plantilla.js`: equipo de 6 (`Q(id)`): nuevo `diseno`/Antonia (después de Simón; `kitDe` del producto y `Read` sobre su foto; `diseno.json`: paleta, fuentes de `FUENTES_DISPLAY`/`FUENTES_CUERPO`, `estilo_imagenes`), `disenoFinal` (valida hex y contraste WCAG: blanco sobre accent ≥ 4.5, fg/bg ≥ 7; lo que falte, del kit) y `aplicarDiseno` (reescribe el `:root` y el link de Google Fonts); imágenes ahora `imagenes`/Mateo con la identidad; `RE_PLANTILLA`/`sinPlantilla`: Renata recibe los textos que aún nombran Be Well/CEN/colbewell.com y el código cambia lo que quede (también los alt); las imágenes de la plantilla que no se rehicieron: la principal pasa a la foto del producto y el resto se quita (con su miniatura). Pruebas: probar-landings 55/55 (paleta del producto, contraste corregido, fuentes, sin imágenes ni marca de la plantilla), humo rápido 86/86; captura con Chromium de la plantilla pintada con rojo #A62737 + Anton. 
Antes: `2026-11-25f`: CREAR LANDINGS CON UN EQUIPO DE AGENTES (pedido: «toma como base esta landing para crear las landings desde 0: clonar tal cual o crear con esa landing como plantilla, usando la investigación de mercado, con más agentes que entiendan de verdad la intención de los títulos, las secciones y las imágenes»). Plantilla: `app/server/lib/landings/plantillas/cen/` (la landing Be Well CEN del artifact 200c3819, con `data-seccion` en cada bloque, e `img/`). `lib/landings/plantilla.js` `crearConEquipo`: `piezasDe` (textos por sección e imágenes por archivo con sus secciones) y 5 sesiones (`lanzarSesion`, tarea «landing equipo · <id>», cada una escribe su JSON con «resumen»): estratega/Emilio (ficha + `investigacion.aMarkdown` → estrategia.json), conversion/Simón (función de cada sección, título e imagen → intencion.json), copy/Valeria y imagenes/Antonia EN PARALELO (textos-nuevos.json con textos por índice, combos y título; imagenes-nuevas.json con prompts, `usar_foto` para el tarro), revision/Renata (revision.json: cambios, combos, prompts corregidos, pendientes). Aplica textos y combos (reescribe `const OFFERS` del script), el tarro = foto del producto (`assets/producto.*`), imágenes con ChatGPT (`generarConChatGPT`, referencia la foto). `index.js` `crearDesdePlantilla` (POST `/api/landings/crear` { productoId, prompt?, motor? }; modo `crear`, sin URL; `medir` sin original). Pantalla: «Clonar una landing / Crear con el equipo» y el panel «Cómo la armó el equipo» (`l.agentes`: estado, resumen, pendientes). Claude falso: tareas «landing equipo». La Oficina sigue mostrando a ese equipo como «Próximamente» (sin conectar). Pruebas: probar-landings 52/52 (crear sin producto 400; crear: 5 agentes con resumen, textos del producto, combos, tarro y hero), humo rápido 86/86. 
Antes: `2026-11-24m`: Embudo visual de cinco secciones, copy literal de investigación, selección, generación/corrección por imagen y avatares reutilizables guardados en Biblioteca. Ver sección nueva arriba.
- **Versión anterior:** `2026-11-24k`: LANDINGS BIEN LEÍDAS (pedido: «lo cloné de nuevo y sigue sin funcionar el selector, se queda cargando»; aurivita.co/products/cayenne-pepper-softgels-av1). Causa: node-html-parser desarma el HTML crudo cuando la tienda deja etiquetas sin cerrar (`<path ...>` sin `</path>` en sus íconos SVG): perdía `<details>`, `<summary>`, el `#menu-drawer`, el carrito…, la página quedaba sin estructura (menú y carrito sueltos, la rueda de carga gigante) y su JavaScript fallaba. `clonar.js` `comoLoLeeElNavegador(html, carpeta)`: el HTML de la tienda con sus `<script>` DORMIDOS (`type="text/kc-dormido"` + `data-kc-tipo`, y `onload/onerror` como `data-kc-on*`) se abre en el Chrome de la app desde `file://` y se toma su `--dump-dom` (bien cerrado); después cada script recupera su tipo. (`--blink-settings=scriptEnabled=false` no sirve: `--dump-dom` devuelve vacío.) El reto anti-bots se detecta de verdad (título «Just a moment…», `cf_chl_opt`), no por la palabra «captcha». `RE_RASTREO` suma bloqueadores por país (boostymark/regionblock, bm-preload-mask), Lucky Orange, Triple Pixel, TrueProfit y AppLovin. `navegador.js`: `LANDINGS_CHROME_ARGS` (opciones extra de Chrome, para probar detrás de un proxy). Probado contra la tienda real en la nube: la copia se ve igual que la original y las pestañas «Inflammation / High Blood Pressure…» cambian igual (Swiper servido desde npm porque jsdelivr está bloqueado en la nube). Pendiente menor: algunas fuentes ya copiadas se vuelven a pedir como `/products/assets/<hash>.woff2` (404 sin efecto visible). Pruebas: probar-landings 43/43 (un SVG sin cerrar no desarma la página). 
Antes: `2026-11-24j`: LANDINGS FIELES (QUE FUNCIONAN) Y CON PROMPT (pedido: «las cosas desplegables, la sección de dolor cuando selecciono el dolor no cambia; debe funcionar tal cual con cualquier producto. Necesito simplemente pegar la URL y un campo de texto para el prompt»). `clonar.js` `fiel` (por defecto): parte del HTML que manda la tienda (pre-JavaScript; si hay anti-bots, cae a la liviana con aviso) y DEJA sus scripts y los del page builder con su dirección absoluta (sin bajarlos: así cargan sus módulos y chunks), quita solo `RE_RASTREO` (analítica, píxeles, Shopify trekkie/web-pixels/monorail, chats, popups, cookies), no poda el CSS (`podarCss` con `{todo:true}`: solo font-display), no arma carruseles propios, no quita modales del tema (solo popups de apps, `RE_POPUP_APPS`) y el ocultador de capas solo mira lo visible dentro de la pantalla. `liviana: true` (API) es lo de antes. `trabajos.js` `subirLanding`: si la plantilla pasa de 200 KB, los scripts en línea grandes van como `assets/<sufijo>-js-N.js.liquid` en su lugar. `landings/index.js` `crear({ url, prompt, analizar, liviana })`: sin prompt, tal cual; con prompt, `adaptar` con «LO QUE PIDE EL USUARIO» (el producto se reconoce por su nombre en el prompt, `productoDelPrompt`; sin producto, sin imágenes de ChatGPT); el motor por defecto es `motorElegido()`. Coordinadora: acción `landing` con `prompt`. Pantalla: URL + «Qué quieres (opcional)» + chips de tus productos + Analizarla. Los textos dentro del JavaScript (p. ej. el contenido de cada dolor si vive en un script) no los cambia la IA. SIN PROBAR con una tienda real (la red de la sesión no llega a tiendas): probado con un navegador real sobre la tienda falsa. Pruebas: probar-landings 42/42 (fiel: scripts quedan, sin gtag/fbq, en Chromium elegir otro dolor cambia el texto; liviana; prompt con producto y sin producto), probar-shopify 54/54, probar-oficina-chat 51/51. 
Antes: `2026-11-24i`: LANDINGS SIN POPUPS QUE TAPAN (pedido: «que se vea bien la vista a celular y me deje usar; al abrirla tampoco puedo hacer nada»: la copia traía abierto el popup «Try your luck» de una app y, sin su JavaScript, no se cerraba). `clonar.js`: quita los popups de las apps (Klaviyo, Privy, ruletas, boletín, exit-intent…, por id/clase con `RE_POPUP`, y `[role=dialog]`, `[aria-modal]`, `dialog[open]`), saca el bloqueo del scroll de `html`/`body` (clases y estilos), agrega `html,body{overflow-y:auto;height:auto} body{position:static}` y, al cargar, el JavaScript propio oculta lo `position:fixed` que tape más del 45 % de la pantalla; lo anota en los avisos. Las landings ya clonadas se arreglan clonándolas otra vez. Pruebas: probar-landings 34/34. 
Antes: `2026-11-24h`: LA VISTA PREVIA ABRE LA PÁGINA QUE CAMBIÓ (pedido: «al darle a la vista previa me manda a donde se ven todos los productos, no veo la vista previa del producto»). `trabajos.js` `conPaginaQueCambio`: el enlace de vista previa de un tema (pedido a la IA y copias de partes) va a `/products/<un producto>` si cambió la plantilla o una sección del producto (`unProducto`: por la API con acceso completo o el `/products.json` público), `/collections/all`, `/cart`, `/search` o `/blogs/news` según lo que cambió (si no, la portada; queda `vistaInicio`). Landings: la vista previa ahora es `/collections/all?view=<sufijo>` con `templates/collection.<sufijo>.liquid` (en la portada, `?view=` puede no aplicarse y se veía el catálogo). Pruebas: probar-shopify 54/54. 
Antes: `2026-11-24g`: SHOPIFY «CON MI CUENTA» PARA TIENDAS DE CUENTAS DISTINTAS (pedido: «conectar varias tiendas aunque no sean de la misma cuenta; que el botón copie el link y yo lo pegue en el perfil de Chrome donde tengo la sesión»). La pantalla ya no abre el navegador: copia el enlace (y muestra «Copiar enlace» y el código) para pegarlo en el perfil de Chrome correcto. `api.cli` sin clave corre Shopify CLI con una carpeta de configuración PROPIA por tienda (`dirSesion(dominio)` = `app/.cache/shopify-sesiones/<dominio>`: HOME, USERPROFILE, APPDATA, LOCALAPPDATA y XDG_*), así cada tienda tiene su sesión y una cuenta no cierra la otra; `quitarTienda` borra esa sesión. `app/.cache` no se toca al actualizar. Sin probar contra Shopify real. Pruebas: probar-shopify 53/53. 
Antes: `2026-11-24f`: SHOPIFY «CON MI CUENTA» (un botón, sin claves). `tiendas.js` `conectarConCuenta` (POST `/api/shopify/conexiones`) corre Shopify CLI `theme list` SIN clave ni CI=1: CLI muestra el enlace de accounts.shopify.com y el código, la app los lee (`alLeer` en `api.cli`) y la pantalla abre el enlace; al aprobar en el navegador, CLI guarda su sesión, la tienda queda con `token: null` (forma «cuenta», solo temas) y `estadoConexion` (GET `/conexiones/:id`) dice «lista». `api.cli` sin clave no manda SHOPIFY_CLI_THEME_TOKEN ni CI. Pantalla: «Con mi cuenta de Shopify» es la forma por defecto (y «Acceso completo (Client ID)» para páginas y productos). SIN PROBAR contra Shopify real: el formato del enlace y del código sale de cómo lo imprime Shopify CLI; si cambia, ajustar las expresiones de `conectarConCuenta`. Pruebas: probar-shopify 53/53 (el CLI falso pide iniciar sesión y guarda la sesión). 
Antes: `2026-11-24e`: LANDINGS MUESTRA TUS TIENDAS (pedido: «no veo para agregar las tiendas» en Landings). La franja «Tus tiendas de Shopify» arriba de la lista (las conectadas, con bandera y cuenta) y el botón «Conectar mis tiendas / Conectar otra tienda» al menú Shopify, donde se conectan. 
Antes: `2026-11-24c`: SHOPIFY: VARIAS CUENTAS, TIENDAS POR PAÍS, VARIAS A LA VEZ Y COPIAR ENTRE TIENDAS (pedido: «conectar varias cuentas de Shopify con GPT, seleccionar la cuenta y la tienda según el país, y más de una tienda para clonar de una a otra o de una a las demás»). `tiendas.js`: cada tienda con `cuenta` (por defecto «Mi cuenta»), `pais` (ISO, leído solo con acceso completo de `shop.billingAddress.countryCodeV2`) y `moneda`; `editarTienda` (PUT `/api/shopify/tiendas/:id`). `trabajos.js`: `crearTrabajos` (POST `/trabajos` con `tiendaIds`: un trabajo por tienda, Claude Code o ChatGPT/Codex), `partesDelTema` (GET `/tiendas/:id/partes`, el tema bajado a `temp/_shopify/cache/` por 10 min), `dependencias` (de plantillas JSON: sus secciones y bloques; de Liquid: render/include/section y los assets con asset_url), `crearCopia` (POST `/api/shopify/copias` { origenId, destinos, que: tema | partes | producto, temaId, archivos, producto }, tipo `copia`, con `destinos[]` y su estado): el TEMA va como tema nuevo SIN publicar en cada destino; las PARTES se ponen sobre el tema publicado de cada destino (lo elegido siempre, lo que necesita solo si esa tienda no lo tiene: `sinPisar`) y van como tema nuevo sin publicar; el PRODUCTO (acceso completo en las dos) se lee con `products(query:"handle:…")` y se crea con `productSet` en BORRADOR (opciones, variantes, precios, imágenes; aviso si la moneda es otra). `publicarCopia`/`descartarCopia` por tienda (POST `/trabajos/:id/destinos/:tienda/publicar|descartar`: publica el tema, o el producto ACTIVE + `publishablePublish` en la tienda online; o borra). La coordinadora ve cuenta y país de cada tienda. Pantalla Shopify: filtros Cuenta y País (banderas, `datos/paises.js`), editar cuenta y país de cada tienda, al conectar la cuenta y el país, «También en» (el pedido en varias tiendas), la sección «Copiar de … a otras tiendas» y cada copia con lo de cada tienda (vista previa, editor, verlo en Shopify, publicar, descartar). Landings › Subir a Shopify: a varias tiendas a la vez. Pruebas: probar-shopify 50/50 (cuenta y país, otra cuenta en México, varias tiendas con Codex, partes con sus dependencias sin tocar el tema publicado del destino, tema completo, producto en borrador con aviso de moneda y publicarlo; un producto a una tienda solo temas se rechaza), probar-landings 33/33, humo rápido 86/86. 
Antes: `2026-11-24b`: LANDINGS: ANALIZAR Y SUBIR AL TEMA CON VISTA PREVIA PRIMERO (pedido: «darle al generador de landing: clonar tal cual y analizar una; que lo haga por CLI con código directamente al tema y me muestre la previsualización primero»). (1) Analizar: `lib/landings/index.js` `analizar` (la IA elegida, Claude Code o Codex, lee los textos de la página en orden y sus imágenes y escribe `analisis.json`: resumen, producto, público, ángulo, gancho, oferta, secciones en orden con su objetivo, prueba social, garantía, urgencia, CTA, objeciones, fortalezas, debilidades e ideas; `limpiarAnalisis` lo deja limpio), corre al clonar (en los dos modos, sobre la original, sin frenar la copia si falla: `analisisError`) con `analizar` (por defecto sí) y otra vez con POST `/api/landings/:id/analizar` (`analizarDeNuevo`, estado «analizando»). Pantalla: «Analizarla» (y con qué IA) al clonar, el panel «Análisis de la landing» y «Analizar / Analizar otra vez». (2) Subir a Shopify con VISTA PREVIA: `subirLanding` escribe con Shopify CLI en el tema publicado (solo archivos nuevos) `templates/page.<sufijo>.liquid` y la misma como `templates/index.<sufijo>.liquid`, y queda en estado `vista-previa` con `vistaPrevia` = `https://<tienda>/?view=<sufijo>` (se ve en su dominio y nadie la ve sin el enlace); la página se crea recién con «Publicar la página» (`publicarLanding`, por la misma ruta `/trabajos/:id/publicar`): con acceso completo queda publicada; con «solo temas», la indicación. Menú Shopify: «Ver la vista previa en tu tienda» y «Publicar la página». La coordinadora lo cuenta así. Pruebas: probar-landings 33/33 (análisis al clonar y otra vez), probar-shopify 38/38 (vista previa sin página, index.<sufijo>, publicar crea la página; solo temas), probar-oficina-chat 51/51, pantallas OK. 
Antes: `2026-11-20r`: SHOPIFY CON VARIAS TIENDAS (menú Tu contenido › Shopify, `pantallas/shopify/`, `rutas/shopify.js`, `lib/shopify/`). `tiendas.js`: tiendas en `<raíz>/.env.shopify.json` (permisos 600; en .gitignore; `actualizar.js` lo respeta por el patrón `.env.*`; nunca sale por la API: `publica()` quita token, clientId, clientSecret y vence). Tres formas: Client ID + secreto de una app del Dev Dashboard (lo recomendado: desde el 1-ene-2026 Shopify no deja crear apps propias con token fijo; client credentials grant en `/admin/oauth/access_token`, el token dura ~24 h y `renovar()` lo pide de nuevo si vence en <10 min; solo sirve si la app y la tienda son de la misma organización), token `shpat_` (apps viejas) o `shptka_` (Theme Access, solo temas). `api.js`: Shopify CLI `@shopify/cli@5.0.1` instalado solo la primera vez en `app/.cache/shopify-cli` y corrido con el Node de la app (sin shell); la clave va en `SHOPIFY_CLI_THEME_TOKEN`, nunca en argv; `temas`, `bajarTema`, `subirTema` (nuevo sin publicar o encima de uno con `--only --nodelete`), `publicarTema`, `borrarTema`; GraphQL de administración versión 2026-07 (`admin`), `subirArchivo` (videos a Files con stagedUploads). `trabajos.js` (temp/_shopify/trabajos/<id>/): «Pídele a la IA» baja el tema, la IA elegida (Claude Code con Read/Edit/Write en esa carpeta; Codex con los archivos más relacionados pegados y el resto a pedido) edita el código y escribe resumen.json {resumen, admin[]}; verificar() revisa los JSON; la app sube el tema como NUEVO SIN PUBLICAR (vista previa y editor) y el usuario lo publica o lo descarta; las operaciones de la API que proponga quedan pendientes hasta «Aplicar». «Subir a Shopify» (botón en cada landing): plantilla `templates/page.kads-<id>.liquid` ({% layout none %}, `{{`/`{%` escapados, imágenes a assets con asset_url, CSS aparte si pasa 200 KB) en el tema publicado solo con archivos nuevos; enlaces a la tienda original pasan a relativos, con producto elegido van a ese producto y su variante; videos a Files (o el GIF original sin acceso completo, por `data-kc-origen` que ahora pone clonar.js); con acceso completo crea la página publicada. Coordinadora: ve las tiendas y tiene la acción `shopify` {tienda, pedido, motor}. Pruebas: `probar-shopify.mjs` 35/35 (Shopify CLI simulado `server/claude/pruebas/shopify-cli-falso.js`, una carpeta por tienda, y la API simulada: conectar 3 tiendas, renovar el token, editar el tema, aplicar, publicar, descartar, subir landing, coordinadora), probar-landings 31/31, oficina-chat 45/45, telegram 12/12, humo 86/86, pantallas 21/21. La CLI real se instaló y corrió aquí (sin tienda real: no hay red a Shopify ni cuenta). No probado contra una tienda de verdad. 
Antes: `2026-11-20q`: LANDINGS (menú Crear › Landings, `pantallas/landings/`, `rutas/landings.js`, `lib/landings/`). Pegas una URL; modo «Tal cual» (lo hace el CÓDIGO, sin IA, así no hay rechazos por copiar) o «Para mi producto» (la IA elegida en el selector, Claude Code o Codex vía `lanzarSesion({ motor })` —`motor-ia.js` acepta ahora `o.motor`— reescribe los textos con la ficha y la investigación: `nuevos-textos.json` {índice: texto} y `nuevas-imagenes.json` [{id, prompt, aspecto}] máx. 8; las imágenes las hace ChatGPT con `generarConChatGPT` y la foto 1 del producto). `navegador.js`: Chrome sin ventana (el de Remotion, CHROME_PATH o el instalado) con `--dump-dom --virtual-time-budget` para el HTML ya armado por su JavaScript. `clonar.js`: quita scripts (menos JSON-LD), preloads, iframes ocultos y banners de Shopify; junta el CSS (link/style/@import), fuentes locales con font-display:swap; imágenes locales (Shopify CDN en WebP a 240/480/800/1200 con srcset; otras >30 KB a WebP; GIF >60 KB a mp4 en <video>), width/height, la primera grande con fetchpriority=high + preload y el resto lazy; carruseles (Swiper/Slick/Flickity/Splide/Glide/Owl) sin clones, con clase kc-carrusel y ~1 KB de JS de flechas y puntos; enlaces y formularios absolutos a la tienda original; mide en el navegador a 412 y 1366 px qué selectores se usan y el ancho real de cada imagen (`sizes`) y poda el CSS con eso (esbuild lo minifica, va en línea). `medir.js`: Lighthouse móvil con `npx -y lighthouse@12.6.0` (en modo prueba simula 95/62 salvo LANDINGS_LIGHTHOUSE). Guardado en `temp/_landings/<id>/` (landing.json, index.html, assets/; original.html y assets/ en .gitignore). Vista en `/landing/<id>/…` con gzip (bloquea landing.json, original, registro y archivos de la IA), zip en `/api/landings/<id>/descargar`. Medido con la landing de referencia (Amua Vitaldrops, Shopify): original 68 → copia 97 en Lighthouse móvil (FCP 0,9 s, LCP 2,4 s, 624 KB), casi idéntica a la vista; lo que se pierde: el aviso de ventas por JS («Carolina compró») y la barra fija que aparece con el scroll. Pruebas: `probar-landings.mjs` 31/31 (tienda falsa local: tal cual, adaptar con el Claude falso, vista, zip, medir, borrar), humo 86/86, abrir-pantallas 20/20, build. No probado: Codex real ni ChatGPT real para las imágenes (sin cuentas aquí). Pendiente pedido: conectar Shopify CLI con varias tiendas (editar el tema, subir la landing). 
Antes: `2026-11-20p`: TELEGRAM + AUTOEVALUACIÓN. `lib/telegram.js`: bot propio (clave `telegram` = `TELEGRAM_BOT_TOKEN` en claves.js, formato `\d+:…`, prueba con getMe), long polling `getUpdates` (timeout 8 s, bucle `arrancar()` mientras `activo`; arranca solo 3 s después del inicio si estaba prendido, no en `ANUNCIOS_PRUEBA_LIMPIO`), estado en `temp/_telegram/config.json` { activo, codigo, chatId, chatNombre, offset, ultimoVisto, botones }. Vincular: `/start <código>` (o el código solo); otros chats → «privado». Texto → `oficina-chat.enviar`; voz/audio → getFile + `transcribirVoz`; foto/documento/video (≤ 20 MB) → `subirAdjunto` + enviar con adjuntos; 409 → «dame un segundo». `reenviarLoNuevo`: cada mensaje nuevo de la coordinadora (con acciones y entrega) va a Telegram y cada `pendiente` una vez con botón inline `dale:<id>` → callback → enviar «Dale, apruébalo y produce…». Rutas `rutas/telegram.js` (GET/PUT /api/telegram, POST /codigo, /desvincular); Ajustes › Telegram (`ajustes/Telegram.jsx`). Pruebas: TELEGRAM_API_BASE + TELEGRAM_TOKEN_PRUEBA. Autoevaluación: prompt de la coordinadora pide `entrega.criterios` (interés, claridad, credibilidad, valor, conversación, narrativa) y reescribir si el promedio < 8.5; `notaDe()` → `entrega.nota`/`criterios` (Chat.jsx muestra la nota); guiones: `TEXTO_AUTOEVALUACION` al final de la tarea del guion (sin archivo nuevo, solo mejora antes de terminar). .gitignore `temp/_telegram/`. Pruebas: probar-telegram 12/12 (Telegram simulado), probar-oficina-chat 45/45, probar-agregar 35/35, humo 86/86, pantallas 20/20. Límite: no probado con Telegram real ni con la IA real calificándose. 
Antes: `2026-11-20l`: S.E.P POR BM, CUENTA O CAMPAÑA. lib/sep.js: `cuentas()` pide `business{id,name}` de cada cuenta y devuelve `bms` (agrupadas; las sin BM en `sin-bm`, al final) con memo de 10 min por token; `campanas({ cuenta, rango })` (insights `level=campaign`, con gasto, por compras); `informe({ alcance: 'bm'|'cuenta'|'campana', bm, cuenta, campana, … })`: BM = `deMeta` de cada cuenta del BM de a 3 a la vez, juntas, ordenadas por compras (top 80), cada anuncio con `cuenta`, `cuentaNombre` y `moneda`; campaña = insights filtrados por `campaign.id` EQUAL; valida que el BM/cuenta sea del token (400 si no); con monedas distintas `moneda: null`, `mezclaDeMonedas`, totales de dinero y serie de dinero en null. Rutas: `GET /api/sep/campanas`, `GET /api/sep/informe?alcance=&bm=&cuenta=&campana=`. Pantalla: segmento «Ver» (BM completo · Cuenta publicitaria · Campaña), selects de BM, cuenta (filtrada por BM) y campaña; aviso de monedas; tarjetas/tabla con la cuenta en modo BM y el dinero en la moneda de cada anuncio; preferencias en `sep:preferencias`. Simulado: 2 cuentas en «BM Kads» y una sin BM. Pruebas: probar-sep 30/30 (BM agrupado, campañas, filtro por campaña, BM junto con 2 monedas, BM/cuenta ajenos 400), pantallas 20/20, humo 86/86, capturas 1440 y 390 px. 
Antes: `2026-11-20k`: S.E.P CON META. `lib/sep.js` (API de Marketing v21.0, solo lectura; token `META_MARKETING_TOKEN` o, si falta, `META_ADS_TOKEN`; clave nueva `metaAds` en claves.js con su prueba `/me/adaccounts`, y `ClaveMetaAds` + ayuda de 3 pasos en Ajustes › Conexiones): `cuentas()` (/me/adaccounts), `informe({ cuenta, rango 7d|14d|30d|90d, roas, cpa, forzar })` = insights `level=ad` paginados (gasto>0, top 40 por compras) + serie diaria (`time_increment=1`, filtering ad.id IN) + creativo/estado (`?ids=`), compras sin duplicar (primera de omni_purchase › purchase › píxel › onsite), métricas (ROAS, CPA, CTR de enlace, CPM, frecuencia), totales, serie de la cuenta, `cuantos`; caché 30 min en `temp/_sep/` (las reglas se recalculan sin pedir). `decidir()` = el sistema S.E.P (escalar / variar / sostener / probando / pausar, con razones y acciones; umbrales en la nota de la pantalla). `imagenDe(adId)` guarda la imagen para `#/imagenes/nuevo?referencia=/api/sep/imagen/<id>`. Rutas `rutas/sep.js`. Pantalla `pantallas/sep/` (sin «Pronto» en el menú): controles (cuenta, rango, ROAS objetivo, CPA máximo, «Traer de Meta» forzado una vez; preferencias en localStorage `sep:preferencias`), 5 KPIs, 2 gráficas SVG (barras de compras; líneas ingresos/gasto en la misma escala, nunca doble eje; colores validados con validate_palette: #65a30d y #2563eb/#3b82f6), filtros por sugerencia, tarjetas con chispa diaria, «Ver por qué y qué hacer», «Hacer variaciones», «Abrir en Meta», y vista de tabla. Modo prueba: datos simulados (7 anuncios con las 5 sugerencias). Pruebas: `probar-sep.mjs` 23/23 con un Meta simulado (reglas, compras sin duplicar, paginación, serie, imagen, caché, objetivo, forzar, token vencido 401, sin ads_read 403), pantallas 20/20 (con /sep), humo 86/86, capturas oscuro/claro y 390 px. Límite: no probado contra Meta real (no hay token aquí); la sección de oficina «Análisis y optimización» sigue «pronto». 
Antes: `2026-11-18y`: menú «Crear»: Embudo WhatsApp (`#/embudo-whatsapp`), Landings (`#/landings`) y S.E.P (`#/sep`), los tres «Pronto» (`pantallas/proximamente/index.jsx`, exports `EmbudoWhatsapp`, `Landings`, `Sep`; `.nav__item--pronto` con letra de 13 px). Inspiración oculta del menú (la ruta `#/inspiracion` sigue). Las copias instaladas con el comando público solo reciben lo que se publica en kads-studio (`npm run publicar` en la Mac del usuario, con `gh auth login`): la publicación automática sigue pendiente (llave de despliegue `APP_NUBE_LLAVE`); el Mac de Juanquín se reinstaló así el 2026-11-18. pantallas 16/16, humo 86/86. 

---

## Landings con personas, Google y acceso por secciones (2026-11-27l)

Implementación: [PR #243](https://github.com/kalethabh/App-nube/pull/243).
Distribución publicada y verificada (ZIP de 443 MB subido): [v2026-11-27l](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-27l).

Pedidos vigentes: generar también las imágenes de personas, profesionales, testimonios y opiniones de las landings,
con realismo y coherencia; añadir Google y que el administrador elija secciones por persona. Después pidió recomendar
un deploy que mantenga todas las funciones. No canceló las mejoras anteriores.

### Generación de landings

- `landings/personas.js` comparte dirección fotográfica, público de investigación/ficha, variación de adultos/entornos,
  realismo de piel/manos/luz/empaque y escenas acordes al mensaje. No fija todos los productos a mujeres jóvenes.
  Las fotos no reciben los rostros de la plantilla como referencia; las piezas gráficas sí conservan su guía de diseño.
- AMUNA conserva el orden, dimensiones, Inter y datos de la versión k; los combos piden el número exacto de unidades,
  sin personas. Los prompts reciben el copy aprobado de la sección. Añade una foto por reseña real sin foto (máximo 12).
  Se reutiliza esa escena en sus apariciones, con nota visible «Escena ilustrativa generada con IA; no es la persona de la
  reseña». No genera textos de reseñas, nombres, calificaciones ni resultados. Los avatares y tira de fotos de prueba
  social solo incluyen fotos reales. Las fotos subidas se conservan.
- CEN conserva también las fotos de opiniones y genera escenas si faltan; cuidado es una escena profesional ilustrativa
  acorde a la categoría o la foto autorizada real. No inventa identidades ni avales. Garantiza un encargo para las imágenes
  que omitió el director. CEN, AMUNA y adaptación comparten un máximo global de tres trabajos simultáneos, incluso entre varias landings.
- Adaptar URL incluye personas/consultas/opiniones (inventario + lectura de imágenes por el agente + tipo de imagen),
  sin máximo ocho. Agrupa fuentes repetidas. Sustituye img, picture/source, srcset y atributos perezosos; una persona que
  no pudo regenerarse no se rellena con el rostro de otra marca. Tal cual continúa clonando sin alterar fotos.
- Estado por imagen en la app y `imagenes-estado.json`. AMUNA/CEN: Renata puede señalar defectos visibles por ID como
  «revisar»; no desencadena otra generación de pago. Se conservan los archivos y se pide revisión. No emite «landing lista»
  si hay pendientes. El estado global lista sigue por compatibilidad, con un distintivo y detalle de pendientes en la UI.
- Pruebas sin proveedores: público masculino/adulto, combos sin personas, reseñas/procedencia, más de ocho imágenes,
  picture/lazy, deduplicación, tres concurrentes y defectos visuales. No se generaron fotos reales con IA en esta sesión;
  el acabado del proveedor necesita una generación real aprobada.
- Regresión de landings: 107/108 comprobaciones, incluido profesional autorizado en CEN y AMUNA. Único fallo:
  el FFmpeg de esta Mac no tiene codificador libwebp; la app conserva PNG. Humo rápido: 85/86, solo Python del
  sistema 3.9.6 fuera del rango exigido (3.10–3.13). Build de la interfaz correcto. Pruebas unitarias de personas,
  permisos y SQL correctas. Panel de permisos revisado visualmente en escritorio y móvil, sin desborde.
- No se ejecutaron proveedores de generación reales ni se desplegó un servidor; estas pruebas no certifican
  rendimiento en nube ni el acabado de las fotografías finales.

## Embudo independiente, avisos y análisis visual (2026-11-24q)

Implementación: [PR #205](https://github.com/kalethabh/App-nube/pull/205).
Distribución de esta versión: [v2026-11-24q](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24q).

Pedidos de esta entrega: permitir seleccionar títulos y empezar otras secciones mientras una genera;
mejorar fondos conservando Hero 9:16 y resto 4:5; avisar landing lista y publicación confirmada; sustituir
los dos avisos de actualización por un popup central mediano con resumen; análisis de landing por sección
con captura, título y explicación. Esta sección prevalece sobre el bloqueo global anterior del Embudo.

### Generación independiente del Embudo

- El proyecto conserva `trabajos` por ID y `trabajo` como puntero compatible al más reciente. Cada trabajo
  mantiene estados, alcance, mensaje, costo y confirmación independientes. `confirmaciones` conserva la
  idempotencia de tokens anteriores; `duenos` evita que un resultado antiguo sustituya una imagen posterior.
- `activas` usa proyecto+trabajo, no solo proyecto. Hasta dos motores globales; el resto queda en cola.
  Reconciliación y retoma por trabajo. Trabajos de revisión visual anterior conservan prompt/referencias/base;
  la comprobación de retoma usa su revisión original, o versión de proyecto para encargos antiguos sin ella.
- Selecciones, textos manuales, recursos por sección y correcciones se pueden editar durante la generación.
  La entrada confirmada vive inmutable en `trabajo.json`; elegir otro título solo afecta al siguiente encargo
  y la imagen anterior se marca desactualizada. Fondo/estilo/fuente/avatar comunes esperan a que terminen las
  imágenes. Regenerar títulos no bloquea imágenes; sus opciones se añaden preservando la selección actual.
- Presupuestos por token con firma del encargo de sus secciones: cambios ajenos no los invalidan; cambiar su
  propio título, corrección, imagen de referencia, fuente, estilo o avatar sí. Cada confirmación sigue revisando
  motor/modelo/precio. No permite dos trabajos simultáneos sobre la misma sección. Se reserva avatar solo para
  Hero; las otras cotizaciones no se invalidan cuando termina de guardarse ese retrato.
- UI: selección conjunta con casillas, botones por sección, selección de textos habilitada, aviso del texto
  confirmado mientras genera, varios progresos y retoma independientes. No cambia silenciosamente un encargo
  que el usuario aprobó. Embudo registra su actividad para no reiniciar la app a mitad de un trabajo.
- Fondos: acabado editorial, capas tonales discretas, luz local y sombras interiores suaves; bordes siguen
  volviendo al mismo color base. Revisión visual **4** invalida presupuestos anteriores y marca imágenes
  anteriores para regenerar. Formatos conservados y comprobados: 1080×1920 y 1080×1350.

### Landings y notificaciones

- `lib/notificaciones.js` y `/api/notificaciones`: avisos persistentes por hito; GET no marca leído,
  POST `/:id/leer` usa la protección de origen de la app. En pruebas se guarda bajo el puerto aislado;
  en producción bajo `temp/_notificaciones/`. No envía correos, mensajes ni avisos a terceros.
- Landing lista se emite al terminar clonado/adaptación y medición. Publicada se emite después del flujo
  existente `publicarLanding`, solo con página https real y fecha de publicación; no con vista previa o
  instrucciones manuales de una tienda «solo temas». El mismo hito no se duplica al reintentar.
- `NotificacionesLanding` muestra avisos desde otras pantallas, enlace al proyecto o a página publicada y
  cierre que persiste lectura. Son avisos dentro de la app, también pendientes al volver a abrirla.
- La API Admin existente sigue fijada a 2026-07; no se cambia la mutación. Se verificó la documentación de
  [pageCreate](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/pageCreate) y la prueba con CLI/API
  simulados comprueba publicación confirmada, ausencia de aviso en vista previa y acceso solo a temas.

### Análisis visual de landings

- `lib/landings/capturas.js` usa Chrome ya disponible con el motor del editor: capturas WebP de la copia local,
  a 412 px de ancho. Identifica títulos visibles (o imágenes si no hay encabezados), hasta 30 bloques. Captura
  antes de analizar; el modelo recibe IDs, títulos y material visual. Primeras 10 imágenes directas y resto
  disponible a pedido. Se preserva análisis de texto si el navegador o las capturas no están disponibles.
- Captura con scripts deshabilitados y solicitudes restringidas a GET de la propia copia; no accede a la API
  de la app ni ejecuta código de la tienda. No modifica el HTML clonado ni su funcionamiento interactivo.
- IDs de captura válidos y títulos reales vinculan imagen con sección; no se asigna una imagen por índice
  supuesto. Títulos repetidos sin ID inequívoco quedan sin captura. Nunca se usa una imagen de otra sección
  como relleno. Alto limitado a 3200 px por bloque; los recortes parciales se marcan explícitamente.
- El análisis conserva campos antiguos y añade explicación, hipótesis de conversión, mejora y captura.
  La UI muestra captura ampliable + título + objetivo + análisis + mejora. Análisis antiguos sin capturas
  pueden actualizarse con «Analizar otra vez». La captura corresponde a la copia al momento del análisis,
  no a cambios posteriores en la tienda externa. No se usó IA para inventar capturas.

Validación completada: Embudo **58/58** y Chrome con selección/inicio de una segunda sección mientras Hero
está activo; capturas reales de tres secciones de una página de prueba, bloqueo de scripts/API y vinculación;
notificaciones persistentes y resumen; popup GitHub/público, posponer/reabrir, reinicio, avisos y análisis visual
con temas y móvil. Shopify simulado **58/58**. Humo rápido **85/86**: único fallo por Python del sistema 3.9.6 (requiere 3.10–3.13), sin modificar instalaciones del usuario. Landings **43/44**: único fallo del entorno, FFmpeg del sistema
carece del encoder libwebp; el clon conserva PNG en ese caso. Las capturas WebP de Chrome sí funcionan.
No se hicieron generaciones de pago ni se publicó en tiendas reales. Regresión final del Embudo **58/58**
tras el acabado de fondos; capturas de interfaz revisadas (popup central y análisis por sección). La estética final del proveedor de imágenes sigue
requiriendo una generación real aprobada por el usuario dentro de la app.

## Dirección visual, fondos y caja del copy en Embudo (2026-11-24p)

Implementación: [PR #204](https://github.com/kalethabh/App-nube/pull/204).
Distribución: [v2026-11-24p](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24p).

Corrección expresa: «fondo liso» significa acorde al producto, con material gráfico sin saturar; no blanco
literal. Las imágenes deben comunicar su título y subtítulo, con fondos que se unan. Títulos siempre en
MAYÚSCULAS y subtítulos en minúsculas. Estas reglas prevalecen sobre las instrucciones anteriores de blanco
predeterminado y de fondo completamente vacío.

- `lib/embudo/direccion.js`: identidad común con base cromática suave y acento. Usa `investigacion.color`
  cuando es hexadecimal válido; sin ese dato usa categoría documentada de la ficha (no extrae colores de
  la foto ni inventa una investigación). El modelo sigue viendo el empaque real para adaptar su composición.
  No hay una llamada adicional de IA: se conserva la generación paralela con dos motores.
- Fondo automático o personalizado en el editor. La misma base se guarda inmutable en cada trabajo y se
  usa en el prompt y en los bordes normalizados. Los gráficos interiores pueden incluir curvas, trazos,
  formas suaves o diagramas que expliquen el mensaje, con pocos acentos y margen de aire. Se exige que
  terminen o se desvanezcan antes del borde, dejando la base común para unir las cinco piezas.
- Cada prompt recibe la identidad y mapa de títulos/subtítulos de las cinco secciones como contexto de
  continuidad, sin imprimir mensajes de otras secciones. Regla «MEANING BEFORE DECORATION»: visual dominante
  que comunique el mensaje específico, no frasco/modelo genérico. Antojos representa su situación; vasos
  sanguíneos/glucosa solo cuando expliquen el mensaje elegido. Beneficios usa interpretación del mensaje
  por defecto; se conserva la elección visual explícita del usuario.
- `app/compartido/texto-embudo.js` aplica la misma caja en selección y generación, preservando acentos.
  Las opciones fuente, IDs y procedencia de investigación no se alteran. Los manuales se muestran con
  caja normalizada al escribir. Se mantienen palabras, formato 9:16/4:5 y correcciones debajo de imagen.
- Revisión visual **3** en la firma de sección. Al actualizar, blanco heredado pasa a automático y un color
  no blanco heredado se considera personalizado. Se invalidan presupuestos de reglas anteriores y las
  imágenes previas se marcan pendientes de actualizar; no se generan ni cobran imágenes automáticamente.
  La migración se guarda una vez sin cambiar la fecha del proyecto para no releer la investigación en cada
  sondeo. Retomar un trabajo anterior conserva su prompt, referencias, base y formato inmutables.

Validación: integración del Embudo **47/47**, incluida migración de blanco/color personalizado e invalidación
de presupuesto anterior. Interfaz en Chrome local: selección y manuales con caja correcta, paleta automática,
corrección, confirmación/cancelación de costo, oscuro/claro y móvil sin desborde. Extracción literal, caja con
acentos, paleta por marca/categoría y prompt semántico pasan; build pasa. Se verifican dimensiones y píxel
de borde común cromático en las cinco piezas. Las imágenes son de un proveedor simulado, no una validación
estética real del modelo.
No se han pedido generaciones de pago. La coherencia gráfica y exactitud tipográfica del proveedor real se
revisan cuando el usuario decida generar desde la app. No se tocaron la instalación personal ni su Biblioteca.

## Embudo continuo, generación paralela y mensajes propios (2026-11-24n)

Implementación: [PR #202](https://github.com/kalethabh/App-nube/pull/202).
Distribución prevista al cerrar esta entrega: [v2026-11-24n](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24n).

Refina el Embudo de la versión m. Estas decisiones prevalecen sobre sus detalles anteriores:
- Formato fijo por sección: Hero 9:16, resto 4:5. El motor normaliza sin recortar a 1080×1920 y
  1080×1350 con ffmpeg; banda superior/inferior de 8 px en el mismo fondo sólido configurable.
  El prompt exige márgenes seguros, fondo completamente liso, pocas piezas, tipografía sans consistente
  y continuidad entre imágenes. Vista unida sin espacios entre piezas; descargas independientes.
- Generación realmente paralela con máximo global de dos motores del Embudo. Solo Hero espera su
  retrato; el resto puede empezar de inmediato. Cada proceso usa una clave propia dentro del proyecto,
  evitando el bloqueo por anuncio del ejecutor común. ChatGPT respeta la fila compartida y pasa señal.
  Estados por pieza: en-cola/generando/lista/error; overlay en cada imagen, con imagen anterior atenuada.
  Se mantienen presupuesto exacto, versiones, idempotencia, exclusión de solicitudes inciertas y retoma.
- **No se repite el avatar en todas las imágenes.** El retrato aprobado se usa solo en Hero si su recurso
  es «Avatar del Hero»; las otras secciones usan metáfora del enfoque, anatomía educativa, producto,
  contexto u objetos, o demostración con manos. Dolor usa por defecto «Interpretar visualmente el mensaje»;
  en azúcar/circulación se pide vasos sanguíneos y glucosa, sin añadir promesas clínicas ni diagnósticos.
  Nuevo selector de recurso por sección. Hero también puede usar producto u otros recursos sin persona.
  Biblioteca sigue guardando un retrato independiente reutilizable, no la imagen publicitaria completa.
- Títulos originales se extraen literalmente como antes. Se añaden pares manuales persistentes (`extras`,
  tipo manual, origen «Escrito por ti») y `POST /api/embudos/:id/titulos` asíncrono para proponer 3 pares
  nuevos usando la IA elegida y una copia inmutable de investigación/ficha/opciones. No investiga de nuevo,
  no genera imágenes, no cambia la selección. Cada propuesta incluye base de investigación. Estado de
  preparación/error visible; bloquea cambios concurrentes, verifica versión/fuente al aceptar el resultado.
  Actualizar textos conserva manuales; propuestas de IA se conservan si la fuente no cambió, y se retiran
  de las opciones si cambió para evitar seguir usando su evidencia anterior.
- Correcciones y botón Aplicar corrección ahora van **debajo de la imagen**. Se mantienen selección de
  opciones, regeneración de una sección y confirmación de costo. Los trabajos antiguos conservan sus
  referencias/prompts de persona y aspecto originales al retomarlos, para no alterar la huella del proveedor.

Validación de esta entrega: integración del Embudo **39/39**, más interfaz en Chrome local (crear/abrir,
selección persistente, manuales y regeneración de títulos, correcciones bajo imagen, overlay de progreso,
vista unida, cancelar/confirmar costos, temas oscuro/claro y móvil 390 px sin desborde). Extracción/prompt
literal pasa; regresión de investigación Andromeda **17/17**; compilación de interfaz pasa. Se verifican
PNG 1080×1920/1080×1350, píxel de borde común y solapamiento real de dos procesos en simulación. No se han pedido generaciones reales
ni de pago. La coherencia estética y la escritura exacta del modelo requieren revisar una generación real
cuando el usuario decida hacerla desde la app. Las imágenes de las capturas son deliberadamente simuladas.
La comprobación general conserva el fallo ya conocido del equipo: Python 3.9.6 frente a 3.10–3.13; las otras
85 de 86 verificaciones pasan. No se cambiaron Python ni la instalación personal en puerto 4455.

## Embudo visual y avatares en Biblioteca (2026-11-24m)

Implementación: [PR #201](https://github.com/kalethabh/App-nube/pull/201).
Distribución: [v2026-11-24m](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24m).

Pedido: usar las cinco referencias del usuario SOLO como estructura interna, sin mostrarlas ni copiar
sus colores, posición, personas, tipografía o iconos. Secciones: Hero, Punto de dolor, Beneficios,
Ingredientes y Modo de uso. Traer títulos y subtítulos de investigación con selección de alternativas;
cada imagen con un campo de correcciones. Pedido añadido: guardar avatares en Biblioteca para reutilizarlos.

Implementado:
- `#/embudo-whatsapp` ahora abre **Embudo**, sin «Pronto»; `#/embudo-whatsapp/:id` abre un proyecto persistente.
  Es la creación de imágenes del embudo, no una automatización ni envío de mensajes a WhatsApp. Los roles
  futuros de automatización WhatsApp en la oficina siguen sin activarse.
- Estado en `temp/_embudo-e-<id>/embudo.json`, con producto, firma de fuente/foto, versión, opciones,
  elecciones, formato, dirección visual, avatar, correcciones, presupuestos e imágenes por sección.
  Los trabajos guardan entradas inmutables y resultados independientes en `trabajos/j-<id>/`.
- `lib/embudo/textos.js`: extracción determinista de pares literales desde `embudo`, bloques `opcion` de
  los apartados 14.4–14.7, guía visual y formato antiguo. Conserva TODAS las opciones distintas y su origen;
  no mezcla un título con subtítulo de otro concepto ni reescribe con una IA adicional. Si falta un par
  completo, lo marca y bloquea solo esa sección; las demás se pueden generar por separado. Ingredientes
  y uso solo usan datos de la investigación/ficha. La guía antigua suele tener cuatro mensajes: no se
  convierte su hero en una propuesta de ingredientes inventada.
- La tarea y los dos esquemas de investigación aceptan `embudo` con arrays `hero`, `dolor`, `beneficios`,
  `ingredientes`, `uso` (pares de título/subtítulo, elementos y etiqueta), sin invalidar investigaciones
  anteriores. Para futuras investigaciones es la salida explícita de copy de las cinco secciones.
- `lib/embudo/index.js` + rutas `/api/embudos`: crear/listar/editar, actualizar textos, cotizar, confirmar
  generación y descargar. Versiones y presupuesto ligado a entradas, avatar y motor; confirmación
  idempotente por token. No hay generación pagada sin presupuesto confirmado. Detecta cambios en
  investigación/ficha/foto y conserva imágenes anteriores como pendientes de actualizar.
- `produccion/generar-embudo.js`: ChatGPT o el mismo modelo/precio fijo de Anuncios de imagen en kie.ai;
  sin respaldo pagado automático. Una sección por archivo PNG, retrato separado cuando hace falta.
  Correcciones reciben producto, imagen anterior y avatar aprobado; ingredientes no lleva personas.
  El hero generado puede servir de identidad visual a las otras secciones, sin repetir su layout o texto.
- Dos motores del Embudo simultáneos como máximo y fila compartida para ChatGPT. Solicitud marcada con
  creación exclusiva en disco antes de pedir; no repite solicitudes inciertas. Resultados descargados y
  metadatos se reconcilian tras reinicio; las tareas de kie pendientes se retoman con la misma huella.
- **Avatares** (`lib/embudo/avatares.js`): por defecto prepara un retrato adulto ficticio independiente,
  sin texto ni producto, y lo guarda automáticamente como avatar `realista-narrado/protagonista` en la
  Biblioteca existente. Reutilizable en otros embudos y anuncios. Selector para un personaje existente
  (de cualquier estilo) o «Sin personas». El avatar nuevo se cotiza como una imagen adicional, antes de
  generar sus secciones; el guardado local no cuesta, y reutilizar no genera otro retrato. Se puede
  preparar otro avatar explícitamente. Deduplicación del guardado por origen de trabajo, incluso tras
  reinicio. Si falla el guardado en Biblioteca, conserva el retrato y ofrece reintentar el guardado sin
  volver a generar/pagar; mantiene la incidencia visible y bloquea nuevas cotizaciones hasta guardarlo.
- Los ejemplos adjuntos NO se copiaron al repositorio/paquete ni se muestran en la UI; solo se codificó
  su función de contenido. No se generaron imágenes reales ni se tocó la Biblioteca personal en pruebas.

Validación:
- `probar-embudo.mjs`: **30/30**, con proveedor local simulado, puerto 4495, guardia de red y Biblioteca
  aislada. Incluye costo/aprobación, duplicados, selección, cinco PNG, corrección de una sola pieza,
  conservación de versiones, cambios de investigación, recuperación de resultados y del avatar tras
  cierre, guardado en Biblioteca, URL del retrato y reutilización en otro proyecto sin retrato duplicado.
- `probar-embudo-textos.mjs`: extracción literal, deduplicación/IDs, separación de apartados, faltantes y
  construcción del prompt comprobados. `probar-investigacion-andromeda.mjs`: **17/17**.
- Chrome/Playwright: cinco secciones, diez opciones del fixture, cinco campos de corrección; persistencia
  tras recarga; cancelar costo no genera; confirmación/corrección; avatar guardado visible; claro/oscuro
  y móvil 390 px sin desborde ni errores de página. Capturas usan datos e imágenes de simulación.
- Build Vite OK; mantiene el aviso previo de clave `slug` duplicada en el editor.
- Humo rápido: **85/86** con Python de la Mac; única falla previa: Python 3.9.6, fuera del rango 3.10–3.13
  del recortador de host. Con Python 3.12 bundled: 83/86 porque ese entorno no tiene rembg/onnxruntime.
  No se instalaron ni cambiaron dependencias de Python; el Embudo usa Node y no ese recortador.

Para repetir UI: `EMBUDO_UI=1 PLAYWRIGHT_PACKAGE_PATH=<paquete playwright> PLAYWRIGHT_CHROME=<Chrome>
EMBUDO_CAPTURAS=<dir> node app/herramientas/probar-embudo.mjs`. El script pone
`ANUNCIOS_BIBLIOTECA_PRUEBA=1` SOLO en modo prueba: Biblioteca y subidas bajo el directorio de ese puerto,
sin sincronización ni acceso a la Biblioteca del usuario. La ruta de archivos respeta ese directorio;
en producción conserva las rutas habituales. Los fixtures se limpian al terminar.

Límites: no se comprobó calidad visual, fidelidad de caras ni legibilidad de una generación real con
ChatGPT/kie.ai, ni la sincronización remota real de Biblioteca. El usuario los prueba al confirmar el
costo desde su app. No es un envío/automatización WhatsApp ni publica landings/tiendas por sí solo.

