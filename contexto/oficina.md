# Contexto · Oficina

Dueño: `oficina`. Alcance: La oficina virtual y los agentes que trabajan dentro de la app.
Lo escribe solo el chat AG-oficina. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## 2026-12-04 · Cada piso con su acomodo y los objetos de su oficio (rama `ag/oficina/objetos-por-piso`, espera visto bueno de Kaleth)

- Pedido de Kaleth (en cola, al aprobar el #320): que cada piso tenga objetos propios de su oficio para que no se vean
  todos iguales a Video. Solo código, sin generar ni gastar.
- Hecho: `pisos.js` da a cada piso sus propios puestos (`deskSpots`) y su alfombra; las personas se sientan solas frente a
  su escritorio (`configPiso` calcula `positions` desde `deskSpots`) y las lámparas del techo siguen los puestos
  (`video-studio.js`). Imagen: puestos en islas de 2 al fondo y adelante un estudio de foto grande (fondo continuo contra la
  pared izquierda, mesa giratoria con productos, 2 cámaras, softboxes, carro con la pantalla de la toma, mesa de producto
  con flores y telas, cámara sobre rieles y estante de productos). Investigación: una fila de 5 al fondo y adelante la sala
  de guerra (3 pizarras con gráficas y notas, mesa grande con hojas, portátiles y lupa), biblioteca y tablero de pistas.
  Landing: puestos en L, pantalla grande de la landing en la pared izquierda con un cursor que la recorre, banco de pruebas
  y la misma página en celular, tableta y computador. WhatsApp: isla central de 6, pared de 16 celulares con su
  conversación, globo de chat en neón con los puntos «escribiendo», globos de mensajes colgando y sofá. Análisis: sala de
  control (5 puestos frente a una pared entera de 10 pantallas de métricas con una cinta de cifras que corre), mesa de
  informes, embudo de resultados hecho de discos. Coordinación: sala de juntas con paredes de vidrio, mesa larga de 9
  sillas, teléfono de conferencia, pantalla grande, tablero de planeación y lámparas colgantes.
- Video sin cfg sigue idéntico (comparación malla por malla, sin diferencias).
- `probar-oficina-v3.cjs`: la respuesta simulada trae `configurada: true`, para que la bienvenida de la primera vez no
  tape la prueba en una copia sin nombres puestos.
- Pruebas: `node app/herramientas/probar-oficina-v3.cjs` → 23/23 (modo prueba, SwiftShader). Capturas en
  `/mnt/project-files/oficina-v3/objetos/`. Muestra actualizada: https://claude.ai/artifact/NWkxAomfZcNRPqAbWz8B79.
- Límites: probado solo con SwiftShader; desde la torre los pisos siguen con la oficina sencilla (el acomodo nuevo se ve
  al entrar); en Imagen, al enfocar a quien se sienta de frente, la cámara mira por detrás de las pantallas de la otra
  mitad de la isla.

## 2026-12-04 · Interiores de los otros 7 pisos al nivel de Video (#320, fusionado el 2026-12-04)

- Pedido de Kaleth (paso 4 del pedido de la Oficina v3): los interiores de los otros 7 pisos con el mismo nivel de
  detalle que Video, cada uno con sus agentes y objetos de su oficio. Solo código, sin generar ni gastar.
- Hecho: `video-studio.js` acepta `createVideoStudio(parent, cfg)` (equipo, colores del piso, pantallas por puesto,
  puestos y zonas propias; sin cfg es Video idéntico, mismas 91 mallas). Pantallas nuevas: `gallery`, `research`, `web`,
  `chat`, `flow`, `chart`, `doc`. `agents.js`: `createAgents(parent, {team, profiles, positions})` y `profilesFor` (colores
  del piso y peinado según `genero` de la app). `pisos.js` (nuevo) trae lo de cada piso:
  Lobby (mostrador con logo y punto en vivo, 2 recepcionistas no elegibles, sala de espera, directorio de pisos,
  torniquetes, lámparas de doble altura); Imagen (set de foto con fondo continuo y mesa giratoria animada, mesa de
  pruebas con mesa de luz, pared de anuncios impresos); Investigación (biblioteca, tablero de pistas con hilos rojos,
  mapa, cajas de archivo, isla de síntesis, rincón de lectura); Landing (banco de pruebas con teléfonos/tableta/portátil,
  pizarras de bocetos con ruedas, pared del navegador y tablero de tareas); WhatsApp (estación de 8 teléfonos, tablero del
  flujo con un mensaje que lo recorre, mesa de soporte con auriculares, aro de luz); Análisis (pared de 6 tableros, mesa
  de informes, pizarra con la curva de resultados, impresora); Coordinación (escritorio de Valentina con su botón «Dale»,
  mesa de reuniones de 6, pared de los 8 pisos con su color, sofá junto a la terraza).
- `escena.js`: cada piso arma su interior detallado la primera vez que entras; en la torre se sigue viendo la oficina
  sencilla (para que la vista general no pese más) y solo el piso que miras se anima. Las 2 luces cálidas se mueven al
  piso visto (sin luces nuevas). Por piso: trabajando → teclea, revisando → explica, te necesita/error → espera; quien
  termina algo celebra y la entrega del piso tira confeti si lo estás mirando. Tocar a una persona o su pantalla en otro
  piso abre su panel y la cámara va a su puesto (`agente(appId, piso)`). `depurar()` da `detalle`, `gente`, `fasesPiso`.
- Probado (simulado, SwiftShader): `node app/herramientas/probar-oficina-v3.cjs` → 23/23 (5 nuevas: Imagen por dentro con
  sus 6, fases de Isabella y Martín, elegir a Isabella, los demás pisos con su gente, volver a la torre). Página de muestra
  con botón «Pedir un lote de imágenes». Capturas en `/mnt/project-files/oficina-v3/interiores/`.
- Límites: no probado en la GPU de la Mac. El primer ingreso a un piso tarda un instante (lo arma). Las personas de
  los pisos son las mismas del paquete con colores y peinado del piso, no sus hojas dibujadas.

## 2026-12-04 · Oficina v3 (Three.js de ChatGPT) dentro de la app, con datos reales (rama `ag/oficina/oficina-v3`, espera visto bueno de Kaleth)

- Pedido de Kaleth (02:00 UTC): aprobó como base la «Oficina final» hecha en ChatGPT (zip con dist/, README y
  especificación); reemplaza la torre de bloques. Solo código, sin generar ni gastar. 1) meterla en la pantalla Oficina
  respetando su estructura, con Three.js local; 2) cambiar su encargo de demostración por los encargos, votos, «Dale» y
  «Te necesita» reales, conservando los paneles del #317; 3) personajes más grandes en la vista general; 4) después,
  los interiores de los otros 7 pisos al nivel de Video. Primero Video conectado, con capturas y página antes de fusionar.
- Hecho: `app/src/pantallas/oficina/torre3d/` con `common.js`, `tower.js`, `video-studio.js`, `agents.js` y
  `software-renderer.js` del paquete (cambios marcados «(Kads)»: varios pisos en rojo a la vez y destellos
  `flashFloor`; personas de los pisos un 18 % más grandes, `AMBIENT_SCALE`; en los pisos, quien trabaja teclea y los demás
  quedan quietos; en Video, `phases` deja trabajar a varios a la vez y los marcadores aceptan un Set). `escena.js` es su
  app.js sin la interfaz HTML ni la demo: cámara, calidad automática, día/noche, tocar y pasar, ascensor con cola de
  viajes y el adaptador `datos(aEscena(...))`. `TorreV3.jsx` la monta en la Oficina (carga aparte, chunk ~93 KB + three),
  con las etiquetas de piso del #317 acomodadas por la escena, Esc, flechas de piso y zoom. `index.jsx` usa TorreV3 en
  lugar de Torre (Torre.jsx y el arte dibujado siguen en el repo, sin uso). `Chat.jsx` lanza `kads:oficina-voto`.
- Reglas de la escena con datos reales: un piso «quieto» (todos libres o pronto) donde alguien empieza a trabajar → el
  ascensor sube el encargo del lobby (una espera de aprobación, un error o el relevo dentro de la cadena no cuentan); trabajando/revisando/te necesita → en Video teclea/explica/espera; piso con
  `necesita` o `falla` → late en rojo; alguien termina (`hechos` sube) → en Video celebra; el piso vuelve a quedar quieto
  con más cosas hechas que al empezar → entrega: el ascensor va a Coordinación (y confeti en Video); Valentina con un pendiente menos («Dale») → Coordinación destella en
  lima; voto de imagen → Imagen destella lima o rojo. Tocar un piso abre su panel (cadena); tocar un agente, su panel
  (con hoja); Video entra al estudio y el agente elegido se enfoca en su puesto; los otros pisos se abren por dentro.
- Pruebas: `vite build` OK; `node app/herramientas/probar-oficina-v3.cjs <capturas>` (servidor en modo prueba,
  /api/oficina simulado) 18/18 (incluye espera y relevo sin ascensor). qa: primera vuelta «no listo» por viajes de más y
  entrega que no llegaba con los datos reales; corregido. Página de muestra: `diseno/herramientas/oficina-v3/` (`armar.mjs` arma un HTML de un
  solo archivo, 656 KB, con la escena y el adaptador reales y un encargo que se mueve con botones), publicada en
  https://claude.ai/artifact/NWkxAomfZcNRPqAbWz8B79. Capturas en la carpeta del proyecto `oficina-v3/`.
- Límites: probado en Chromium con SwiftShader (sin GPU), no en la Mac; el 3D de Video es el de ChatGPT, no se parece a
  las hojas dibujadas del #317 (la hoja del panel sigue siendo la dibujada). Votos: solo un destello, no hay más estado.
- Pendiente: visto bueno de Kaleth con capturas; después los interiores de Imagen, Investigación, Landing, WhatsApp,
  Análisis, Coordinación y Lobby al nivel de Video (hoy son los simplificados del paquete).

## 2026-12-03 (noche, 2) · Caras realistas de los agentes (rama `ag/oficina/caras`, espera visto bueno de Kaleth)

- Pedido de Kaleth (17:20 UTC): cambiar las caritas de emoji (Tu empresa, panel del agente, En vivo) por un recorte en
  círculo de la cara de su hoja de personaje; todo en el mismo estilo realista. El #317 (torre en la app) quedó fusionado.
- Hecho: `diseno/herramientas/caras-agentes.py` (OpenCV, sin gastar) recorta la cara de frente de cada
  `app/public/oficina/torre/hoja-<id>.webp` → `app/public/oficina/caras/<id>.webp` (256 px, 35). `Cara.jsx` las muestra
  (si falta la foto, el emoji de antes) y `caras.css` las pone en círculo con el anillo de su color. Usos: Avatar
  (Tu empresa, panel), caras de cada departamento, En vivo, cabecera del chat, «Nombres y personajes» (sin la galería de
  emojis; Mujer/Hombre dice «Cuerpo en la vista 3D») y el aviso flotante de la coordinadora (`marco/AvisoCoordinadora.jsx`).
  Si se agrega un agente, hay que hacerle hoja y correr el script.
- Pruebas: build OK; probar-oficina 22/22; probar-oficina-produccion 10/10; probar-diseno «Todo bien». qa y AG-diseno «listo».
- Capturas: `diseno/capturas/oficina-torre/caras/`.

## 2026-12-03 (noche) · La torre con arte DENTRO de la Oficina de la app (rama `ag/oficina/torre`, espera visto bueno de Kaleth)

- Lo que pidió Kaleth (16:37 UTC): meter la torre en la app ya con estos pisos; lo que sobra o se parece en los dibujos
  (personas de más, parecidos, Lucía de espaldas, Samuel tapado) se corrige después con edición puntual de la imagen,
  mostrándole el costo antes.
- Hecho: `app/src/pantallas/oficina/Torre.jsx` + `torre.css` + `torre/datos.js` (copia de `aEscena`) + `torre/geometria.js`
  (copia de las medidas; rutas a `app/public/oficina/torre/`, con el arte, máscaras, bucles y las 35 hojas `hoja-<id>.webp`).
  La torre es lo predeterminado; «Ver en 3D» / «Ver la torre» en las vistas de abajo (localStorage `oficina:motor`).
  Los paneles de siempre (departamento, agente con su hoja de personaje, chat) mandan; tocar un piso = `elegirDepartamento`.
  En la torre: «En vivo» con 2 líneas (`compacta`), sin minimapa ni vistas de cámara, sin la leyenda de líneas; recorrido
  propio (`pasosDelRecorrido(..., torre)`, por título); la cabecera se mide (prop `arriba`).
- Bucles: kie.ai devolvía «524 generate task timeout» (su servidor). `arte-torre.mjs` ahora espera 1 min y reintenta hasta
  3 veces. Llegaron Video v3 e Imagen v2 (ya en la app); faltan Análisis v2 y WhatsApp v2 (US$0,54 máx., dentro de lo aprobado):
  esos pisos se ven quietos hasta que lleguen (`CON_BUCLE` en `torre/geometria.js`; al llegar, `armar-torre-arte.mjs` y copiar).
- Pruebas (modo prueba): build OK; probar-oficina 22/22; probar-oficina-produccion OK; probar-oficina-chat 64/0;
  probar-diseno «Todo bien». qa «listo». AG-diseno «listo» tras arreglar recorrido, cabecera a 1280 y panel del agente.
- Capturas: `diseno/capturas/oficina-torre/app/` (antes 3D / después torre, piso, agente; y `1280/`), con
  `diseno/herramientas/capturar-torre-app.mjs`.
- Pendiente: visto bueno de Kaleth con capturas → fusionar; 2 bucles; plan de edición puntual de los dibujos con costo.
  Opcionales de diseño no hechos: cápsula con transform, desenfoque sin transición de filter, etiquetas Mateo/Julián que se
  tocan a 1280; el orden de pisos no sigue «Diseñar».

## 2026-12-03 (tarde) · Oficina en torre CON ARTE: todos los pisos con arte (rama `ag/oficina/torre`)

Kaleth aprobó la muestra y pidió: hojas que no se parezcan, cada piso hecho con las hojas de SU gente, el resto de pisos
y bucles, y verlo todo junto. Gastos aprobados por él y corridos en su Mac: 34 hojas (US$2,04) y luego 10 hojas `-v2` +
8 pisos + 8 bucles (US$3,24 máx.). Total del arte: unos US$5,8.

- **Arte nuevo en `arte/muestra/`:** `personaje-<id>.jpg` (34) y `personaje-<id>-v2.jpg` (10 rehechas con edad, barba,
  gafas, peinado, contextura y piel explícitas: `RASGOS` en `arte-torre.mjs`), `piso-<id>.jpg` + `piso-<id>-bucle.mp4`
  para coordinacion, analisis, whatsapp, landing, investigacion, imagen, lobby y `video-v2` (reemplaza a `piso-video`).
  Cada piso se generó con piso-video + las hojas de sus agentes como referencia (`pisoResto`); el lobby con piso-video y
  torre-noche. En el repo van en JPG q92 (los PNG pesan 7 MB).
- **Capa viva:** `geometria.js` da arte a los 8 pisos: la pantalla de la pared es común (misma cámara), pero la gente
  NO: `PUESTOS` se midió piso por piso comparando cada cara con su hoja (punto en el pecho; la fila de atrás sobre la
  cabeza). Quien no salió en el dibujo no lleva etiqueta en el arte y en el panel dice «No sale en el dibujo»; las
  copias repetidas quedan sin etiqueta. Etiquetas chicas para todos (el que trabaja: borde lima y %; el detalle va en la
  pantalla de la pared y en el panel). Panel: «Así avanza un encargo» sale de los pasos de ese piso (oculto si hay uno),
  «Chat con Valentina» (era «Chat del piso» y mostraba el chat general), «Próximamente» en vez de «en obra». `HOJAS`
  usa la `-v2` si existe. El lobby oculta la pantalla y dice cuántos encargos van en camino. `armar-torre-arte.mjs`
  toma todo `piso-*` y `personaje-*` de muestra. `mascara.py`: umbral sacado de la luz real del borde (viñeta de
  Investigación), borde más recortado y sin la sombra de la losa (quedaba un borde blanco rasgado). Revisión de
  AG-diseno: sus 5 bloqueos se arreglaron (etiquetas sobre la persona equivocada, flujo de video en todos los pisos,
  chat del piso, borde blanco, capturas y README viejos).
- **Para mostrar:** `grabar-torre-arte.cjs --solo-pisos` → `arte/pisos-todos.jpg` (los 8 pisos en la página, oscuro);
  `python3 diseno/herramientas/todo-junto-torre.py` → `arte/todo-junto.jpg` (torre noche y día, 8 pisos, 35 hojas con *
  en las rehechas). `recorrido.mp4` regrabado.
- **Límites honestos del arte:** los monitores siguen de espaldas a la cámara (copiaron la distribución de la
  referencia), así que lo de cada puesto va en etiqueta; en Análisis, Landing e Imagen se colaron objetos de Video
  (claqueta, cámara con trípode, luces); Landing y Análisis tienen casi la misma distribución; no salieron Julián
  (Video), Isabella y Martín (Imagen) ni Matías (Análisis), y hay caras repetidas. Arreglarlo cuesta regenerar esos pisos
  (`--solo-plan` y su sí).
- **Pedido de Kaleth (14:10 UTC):** rehacer 6 hojas (Tomás, Samuel, Sebastián, Emiliano, Alejandro y Mateo, `-v3` con
  `RASGOS3`) y los pisos donde faltó gente: `arte-torre.mjs --rehacer` (Video `-v3`, Imagen y Análisis `-v2`, cada
  persona nombrada con sus rasgos y una sola vez; Imagen y Análisis toman la cámara de Investigación para no colar
  objetos de video), US$1,35 máx., aprobado en la tarjeta; lo corre él en su Mac. WhatsApp no se rehace: con las hojas
  v3 sus caras ya no coinciden (rehacerlo, US$0,33, queda a su decisión). Hecho ya (sin costo): la miniatura de lo que
  hace cada agente va en una etiqueta flotante encima de su cabeza (`.pu.flota`) y la pantalla dibujada de la pared ya
  no se usa. Llegó (14:34 UTC): 6 hojas `-v3` y pisos `video-v3`, `imagen-v2`, `analisis-v2`; ya salen todos los
  agentes en los 3 (Lucía de espaldas; sobra una persona en Video y otra en Análisis, sin etiqueta). `PUESTOS`
  medidos de nuevo, `ARCHIVO` y `HOJAS` (`V3`) apuntan a lo nuevo, `armar-torre-arte.mjs` descarta los pisos viejos.
  Los 3 bucles nuevos NO llegaron a la carpeta de Kaleth: esos pisos se ven quietos hasta que se generen.
- **Siguiente:** visto bueno de Kaleth → paso 2, integrarlo en la Oficina de la app.

## 2026-12-03 · Oficina en torre CON ARTE: muestra generada + capa viva (rama `ag/oficina/torre`)

Kaleth cambió el rumbo (el 3D con figuras en código se veía básico): arte detallado generado con kie.ai + una capa viva
encima, conservando panel del piso, chat, «Dale», contadores, datos reales, recorrido y calidad automática. Esto
REEMPLAZA la elección entre vidrio e industrial.

- **Arte (gasto aprobado por Kaleth, US$0,51):** `diseno/herramientas/arte-torre.mjs` (`--solo-plan` muestra piezas y
  costo; `--si` genera y se niega con `ANUNCIOS_MODO_PRUEBA=1`; lo que ya existe no se vuelve a pagar). Se corrió en la Mac
  de Kaleth (Claude Code no deja gastar a una sesión automática: él pegó la orden). 5 piezas, 102 créditos, sin
  reintentos: `diseno/capturas/oficina-torre/arte/muestra/` torre-noche/torre-dia (2752x1536, la de día hecha desde la de
  noche, misma cámara), piso-video (quieto), piso-video-bucle.mp4 (6 s, cuadro inicial = final; `.gitignore` tiene una
  excepción solo para los mp4 de esa carpeta) y personaje-andres (hoja: frente, perfil y trabajando; referencia del piso).
- **Capa viva:** `diseno/herramientas/torre-arte/` (`main.js`, `arte.css`, `geometria.js`, `mascara.py`) +
  `armar-torre-arte.mjs` → `arte/sitio/index.html` con `sitio/arte/` (WebP ~200 KB por imagen, bucle WebM/MP4 sin audio
  ~200 KB, máscara) + `grabar-torre-arte.cjs` → `arte/{torre,piso,personaje,decision}-{oscuro,claro}.jpg` y
  `arte/recorrido.mp4` (22 s: cápsula a Coordinación, «Dale» con huella, cápsula baja a Video, zoom al piso, bucle,
  hoja de Andrés). Reusa `torre3d/datos.js`, `escenario.js` y el HUD de `pagina.css`.
- **Cómo encaja:** `geometria.js` tiene los contornos de cada piso medidos sobre las líneas lima de la torre (si se
  regenera con otra cámara hay que volver a medir) y, por piso con arte, la pantalla de la pared y el centro del monitor
  de cada agente. En este arte los monitores miran a la gente, así que cada puesto lleva una etiqueta sobre el respaldo
  del monitor y la miniatura grande va en la pantalla de la pared. En oscuro el fondo de estudio del piso se quita con
  una máscara (va dentro de la página: con file:// el navegador no aplica máscaras de otro archivo). El arte del piso se
  carga solo al entrar o pasar el mouse. Calidad: alta (bucle, paralaje e inclinación), media (sin inclinación), baja
  (sin video ni paralaje); baja sola si va a menos de 28 fps.
- **Límites:** solo Video tiene arte por dentro; los otros pisos hacen zoom a la torre con aviso. En el piso de Video la
  gente no coincide con los géneros de los agentes (solo Andrés tiene hoja). «Dale» solo despeja la espera sobre el
  escenario de prueba. Probado en Chrome del contenedor, no en la Mac.
- **Siguiente:** revisión de AG-diseno → Kaleth. Si le gusta: plan con `--solo-plan` del resto (6 pisos + sus bucles +
  hojas de los agentes; monitores mirando a la cámara) y esperar su sí. Paso 2: integrarlo en la Oficina de la app.

## 2026-12-02 · Oficina en torre, paso 1 rehecho en 3D real: 2 variantes (rama `ag/oficina/torre`)

Kaleth no eligió ninguna de las 3 propuestas planas: pidió 3D real (Three.js, el motor de la Oficina de hoy), con
materiales de verdad, luz y sombras, bloom en lo activo, cámara que gira, sube y baja y entra a un piso, personajes 3D
originales con ropa y herramienta de su oficio (quieto, trabajando, caminando, celebrando), cápsula de luz por el ascensor,
pantallas con miniatura, paso y %, partículas al terminar, pulso rojo cuando algo falla o te necesita, contadores reales y
calidad automática. Se conserva la estructura: un piso por departamento, lobby, ascensor, chat del piso y el flujo.

- **Hecho (no toca la app):** `diseno/capturas/oficina-torre/propuestas-3d/{vidrio,industrial}/` con `torre.html`
  (autocontenida, ~1,3 MB con fuentes, instantánea real de `/api/oficina` y portadas), `recorrido.mp4` de 22 s y 6
  capturas cada una (torre, piso y personaje, en oscuro y claro). Código en `diseno/herramientas/torre3d/`
  (`main.js` escena, cámara, HUD, cápsulas, partículas y calidad; `torre.js` las dos torres y los muebles; `personaje.js`
  personajes por código con pivotes; `datos.js` convierte `/api/oficina` en pisos/agentes/contadores; `escenario.js`
  trabajos de prueba encima de la respuesta real) + `armar-torre3d.mjs`, `grabar-torre3d.cjs` (video cuadro a cuadro +
  ffmpeg) y `servir-torre3d.mjs` (la conecta a la app en vivo, con `--escenario` opcional).
- **Datos:** en modo prueba no hay nada produciéndose; lo que se ve trabajando es el escenario de prueba (dicho en la
  página: «Instantánea de la app · escenario de prueba»). Nombres, roles, puestos, hechos, portadas y chat son reales.
- **Límites:** el rendimiento se probó solo en Chrome sin GPU (SwiftShader) del contenedor, que entra en «baja»; no se
  midió en un portátil real. Los personajes son de primitivas animadas por código (sin modelos ni esqueleto).
- **Pendiente:** revisión de AG-diseno y que Kaleth elija una variante. Paso 2: integrarla en `Oficina3D.jsx` sin
  cambiar la lógica (Valentina, encargos, votos, estados, «Dale» con huella, costo antes de gastar, bienvenida),
  `probar-oficina` pasando, qa «listo» y capturas antes/después.

## 2026-12-02 · Oficina en torre, paso 1: 3 propuestas sin construir (rama `ag/oficina/torre`)

Kaleth pidió rehacer la Oficina por completo como una torre en corte (un piso por departamento, lobby abajo, personajes
originales nuevos, ascensor para los encargos, acercarse a un piso con su chat), con marca Corte y bien en oscuro y claro.
Se conservan hablar con Valentina, encargos, votos, el estado de cada trabajo, «Dale» con huella, el costo antes de gastar
y la bienvenida de nombres (solo cambia la piel).

- **Hecho:** 3 maquetas HTML (no tocan la app) en `diseno/capturas/oficina-torre/propuestas/` con 18 capturas: 1 maqueta
  isométrica, 2 corte con personajes redondeados, 3 torre de líneas con personajes planos. Generador
  `diseno/herramientas/armar-torre.mjs` (+ `torre/*.js`) y `capturar-torre.cjs`. AG-diseno las revisó; se corrigieron los
  encimados, los emojis del voto, las pantallas cian y el parecido de los personajes con juguetes o juegos conocidos.
- **Pendiente:** que Kaleth elija una. Paso 2: construirla liviana (sin tarjeta gráfica potente), `probar-oficina` pasando,
  qa «listo» y capturas antes/después antes de fusionar.

## 2026-12-02 · El costo del video viene en rango: la oferta usa el máximo (rama `ag/oficina/costo-rango`)

Fallo encontrado al probar el conector: `costoDelAnuncio` devuelve `dolares` como rango `{ min, max }`, no como número. `Number(c.dolares)` daba NaN en `actualDe` (aprobar un video) y en la oferta del guion de `seguimiento()`: la oferta del video se quedaba «calculando» para siempre (o mostraba US$NaN) y no se podía aprobar.

- **Nuevo `dolaresMaximos(c)`** en `lib/oficina-aprobaciones.js`: toma el máximo del rango (igual que el conector en `ag/plataforma/conector-huella`), acepta también un número, y devuelve `null` (= todavía calculando) si no hay un máximo válido. Lo usan `actualDe` y la oferta del guion en `oficina-chat.js`, que ahora dice «Producirlo sale como máximo US$X».
- **Pruebas (ANUNCIOS_MODO_PRUEBA=1):** `probar-oficina-aprobaciones.mjs` 46/46 (4 nuevas: rango → máximo, número tal cual, sin máximo válido → null y nunca NaN, un video ofrecido por su máximo se aprueba con ese máximo); `probar-oficina-chat.mjs` 64/64 (nueva: ningún mensaje dice NaN y los pendientes tienen costo numérico; como la oferta del video ya aparece, la parte de los dos lotes cancela antes los videos que esperaban, para contar solo sus lotes); `probar-oficina.mjs` 22/22; `npm run build` correcto.
- **Cancelar no se pisa:** como la oferta del video ahora sí se guarda, `seguimiento()` ya no aplica un cambio a un encargo que cambió de estado mientras calculaba el costo (hasta 90 s): si lo cancelaste o aprobaste en ese rato, se respeta (observación de qa).
- **Límites:** el costo real con proveedores no se calculó (modo prueba).

## 2026-12-02 · «Dale» con huella: aprueba exactamente lo que se mostró (rama `ag/oficina/dale-con-huella`)

Pedido del usuario (pendiente de la fase 3): que el «Dale» de Valentina mande `aprobar: { id, huella }` del encargo pendiente; si la huella no coincide (cambió el costo, el encargo o hay otro pendiente), no se ejecuta y Valentina vuelve a preguntar. Construye encima del PR #278.

- **La huella es la de la oferta, no solo la del encargo.** `huellaDeOferta(e, encargos)` en `lib/oficina-aprobaciones.js` = id + versión del encargo (la huella de #278) + costo máximo + los ids de los otros que esperan tu sí. `pendientesDe()` la pone en `GET /api/oficina/chat` → `pendientes[].huella`. Cambia si cambia el encargo, el costo (aunque el guion sea el mismo) o si aparece o se va otro pendiente.
- **`aprobar(id, { huella, exigir })`**: con `exigir` (botón, Telegram y «dale» escrito) una huella que no coincide (o que falta) no produce y devuelve `textoOtraVez()`: con varios pendientes, «Algo cambió desde que lo viste… Tengo N cosas esperando tu sí: 1) … ¿Cuál produzco?»; con uno, «Algo cambió desde que lo viste, así que no lo arranqué. Ahora X sale US$Y. ¿Le doy?». Lo repetido sigue respondiendo «ya se está produciendo» antes de mirar la huella (no cobra dos veces). La aprobación anotada guarda `huella` (la oferta que aprobaste) y `version` (la del encargo).
- **Los cuatro «Dale»:** el de la Oficina (`Chat.jsx`, sin cambios: ya mandaba `p.huella`); la **tarjeta flotante** (`marco/AvisoCoordinadora.jsx`) ahora manda `aprobar: { id, huella }` y, si hay más de uno esperando, no muestra un «Dale» suelto sino «Elegir (N esperan tu sí)», que abre el chat con un «Dale» por cada uno (solo texto y lógica, sin estilos); **Telegram** (`lib/telegram.js`): el botón lleva `dale:<huella>` y la app guarda `dales: { huella: id }`; si la oferta cambia sale un botón nuevo y el viejo ya no aprueba (los botones de antes, con el id, preguntan otra vez); el **«dale» escrito**: `enviar()` guarda en tu mensaje `vio: { id: huella }` de lo que esperaba tu sí al mandarlo, y el «producir» de la IA solo pasa con esa huella (si mientras pensaba cambió el costo o apareció otro, vuelve a preguntar).
- **Pruebas (ANUNCIOS_MODO_PRUEBA=1, sin gastar):** `probar-oficina-aprobaciones.mjs` 42/42 (10 nuevas: huella de 16 letras que cambia con versión, costo y otros; «dale» con dos pendientes y la huella de cuando había uno → pregunta cuál; con la huella de ahora aprueba ese y el otro espera; el «Dale» del otro de la pantalla anterior vuelve a preguntar; «dale» después de que cambió el costo → pregunta con el costo nuevo y con el botón nuevo sí; «dale» repetido por botón y por chat → «ya se está produciendo», una sola producción y una sola aprobación anotada; «dale» escrito sin huella no produce), `probar-oficina-chat.mjs` 63/63 (2 nuevas con la app: el costo cambia → cambia la huella; el botón viejo no arranca y Valentina pregunta con el costo de ahora), `probar-telegram.mjs` 14/14 (el botón lleva la huella), `probar-oficina.mjs` 22/22, `probar-oficina-produccion.mjs` 10/10, `npm run build` correcto. Se arreglaron dos pruebas de chat que fallaban con un chat real de más de 80 mensajes (contaban por largo o tomaban el primer «Ya están tus» de otro lote).
- **Límites:** la tarjeta flotante y Telegram se probaron por código y con las pruebas de servidor (no se abrió la tarjeta en un navegador). El conector de Claude (`lib/conector.js`, plataforma) sigue con su `costo_confirmado` sin huella. Un «Dale» a dos pendientes muy seguido desde la misma lista puede hacer que el segundo pregunte otra vez (la lista cambió al irse el primero): es seguro, solo pide un toque más.
- **Siguiente paso:** huella en el conector (plataforma) y la P0 «estado ligado a entregas aceptadas».

## 2026-12-02 · Aprobar antes de gastar: validar la acción completa (P0, rama `ag/oficina/validar-acciones`)

Pedido (hilo AG-oficina, P0 «validar la acción completa antes de ejecutarla» de `ESTRATEGIA-AGENTES.md`): que ninguna acción gaste sin una aprobación ligada a esa versión exacta del encargo y su costo máximo, que un «dale» con varios pendientes pida elegir y que repetir o recuperar una tarea no cobre dos veces. La fidelidad «solo títulos» es de AG-imagenes (no se tocó `lib/imagen-ads/`).

- **Nuevo `lib/oficina-aprobaciones.js`.** Cuando la coordinadora dice un costo, el encargo guarda su **huella** (imágenes: el `brief.json` entero del lote; video: el contenido de `manifiesto.json`, `app/letras.json`, `app/guion.json`, `cancion/peticion.json` más estilo, producto y duración) y su `costoMax` (`oferta()`). `aprobar()` recalcula (`actualDe`: solo lee): si la huella cambió o el costo pasa del máximo, NO produce, guarda la oferta nueva y te pregunta otra vez; si no se pudo calcular, tampoco. Un pendiente de antes (sin huella) se confirma otra vez. Cada aprobación queda en `encargo.aprobacion` y en `temp/_oficina/aprobaciones.json` (encargo, huella, costo máximo, origen `boton`/`chat`/`sin-costo`, mensaje y fecha).
- **Un solo arranque.** El encargo pasa a `aprobando` en el mismo instante (sin esperas entre leer y guardar) con `aprobandoPor` (pid y arranque del proceso): un segundo «dale» responde «ya estoy arrancando» o «ya se está produciendo». Además `producir()` de `oficina-chat.js` tiene un candado por lote/anuncio (también protege al conector de Claude, que llama a `producir`).
- **Reinicio.** `recuperar()` corre en cada vuelta del seguimiento: lo que quedó `aprobando` de un proceso que ya no existe (o de hace más de 30 min) pasa a `produciendo` si ya tiene conductor (no se repite) o vuelve a `espera-si` con un aviso («no arrancó nada ni se cobró»). Nunca produce solo. Lo que el proceso vivo está aprobando no se toca.
- **«Dale» con varios pendientes.** `decideElDale()`: con más de uno esperando, el «producir» de la IA solo pasa si TU mensaje nombra ese pendiente (por título sin tildes, o su id) y ningún otro; si no, la coordinadora contesta solo «Tengo N cosas esperando tu sí: 1) … ¿Cuál produzco?» (lo que dijo la IA, «va, arranco», se descarta). Dos pendientes con el mismo título: pide elegir. El botón «Dale» de la Oficina (`Chat.jsx`) manda `aprobar: { id, huella }` en `POST /api/oficina/chat`: lo aprueba la app con la versión que viste, sin pasar por la IA, y no se lleva lo que estabas escribiendo ni tus adjuntos. `GET /api/oficina/chat` trae `pendientes[].huella` y el costo máximo.
- **Cada acción con lo obligatorio.** `validarAccion()` revisa cada acción del chat contra `ESQUEMAS` (campos obligatorios y tipos) antes de hacer nada; una incompleta o desconocida no se hace y sale «No la hice: falta …».
- **Pruebas (modo prueba, sin gastar):** `probar-oficina-aprobaciones.mjs` 32/32 (nueva, sin app: dos costos pendientes, versión cambiada, precio que sube, botón viejo, dos «dale» a la vez, reinicio a mitad de un lote, esquemas), `probar-oficina-chat.mjs` 61/61 (7 casos nuevos con la app de prueba: «dale» con dos lotes pide elegir y no arranca ninguno, botón con huella vieja no arranca, botón aprueba ese y el otro sigue esperando, el mismo botón dos veces a la vez arranca una vez, repetido después «ya se está produciendo» con una sola aprobación anotada, con uno solo nombrarlo basta), `probar-oficina.mjs` 22/22, `probar-oficina-produccion.mjs` 10/10, `npm run build` correcto. En la nube hace falta `npm ci` en `app/` y en `remotion/` antes del build.
- **Límites:** el «Dale» de la tarjeta flotante (`app/src/marco/AvisoCoordinadora.jsx`) y el de Telegram (`lib/telegram.js`) siguen mandando el texto con el título (pasa por la regla de nombrar uno; con dos títulos iguales pide elegir): falta que manden `aprobar: { id, huella }` (marco es de AG-diseno; Telegram, de ventas/plataforma). Las herramientas `producir_anuncio`/`generar_imagenes` del conector (`lib/conector.js`, plataforma) siguen con su `costo_confirmado`, ahora con el candado contra doble arranque, pero sin huella. Que el conductor no repita piezas ya aceptadas al retomarse es del motor (no se cambió); aquí se garantiza que la oficina no vuelve a arrancar ni a cobrar lo que ya arrancó. La huella del video puede pedir confirmar otra vez si el guion se reescribe (es lo buscado).
- **Siguiente paso:** revisar el PR; después, los dos botones «Dale» que faltan (marco y Telegram) y la P0 «estado ligado a entregas aceptadas».

---

## 2026-12-02 · Landings trabajando, votos propios primero y Estado de la IA (PR #263)

Pedido (hilo «Arreglar Oficina y estado de la IA»): quitar «Próximamente» de Landings en la Oficina, corregir el orden de los votos para que las referencias propias queden arriba y agregar un «Estado de la IA» en tiempo real con la opción de otro modelo cuando uno falla varias veces. Rama `claude/project-thread-hbw36n`, PR [#263](https://github.com/kalethabh/App-nube/pull/263) (sin fusionar todavía). La versión la pone AG-contexto al cerrar el día.

- **Landings ya no es «Próximamente».** `lib/oficina-produccion.js` lee `temp/_landings/*/landing.json` (`trabajoDeLanding`, `estacionDeLanding`): el estado (`trabajando`, `analizando`, `midiendo`, `lista`, `error`) y la última línea de `progreso` dicen la estación (investigación → copy → conversión → diseño → desarrollo → pruebas). La copia «tal cual» salta textos e imágenes; las imágenes que fallaron cuentan como correcciones de Diseño. Los 6 agentes de Landings tienen su descripción real (`lib/oficina.js`) y la sala ya no sale punteada; el recorrido «Cómo funciona» tiene un paso de Landings y otro del Estado de la IA. WhatsApp ya trabaja (2026-12-01a); Análisis sigue «en construcción».
- **Votos del semáforo.** `oficina-votos.js deEste()` invertía la lista ya juntada y dejaba arriba los votos de OTROS productos: con el tope de 8/5, las referencias propias se cortaban. Ahora van primero las del mismo producto y después las demás, cada grupo de la más nueva a la más vieja.
- **Estado de la IA.** `lib/ia/fallas.js` (en memoria, última media hora) cuenta cómo termina cada sesión de Claude o ChatGPT (`motor-ia.js lanzarSesion` la anota; cancelada, ocupada o sin IA no cuentan). `lib/estado-ia.js` junta eso con Salud de plataformas y `modelosDeKie()` (ahora con los ids de kie): IA que escribe, kie.ai y sus modelos (marcados los elegidos en Ajustes › Modelos) y ElevenLabs. Propuestas: si la IA elegida falla **3 veces seguidas** o su página la da caída, propone la otra (si no está conectada en la PC, manda a Ajustes › Conexiones); si el modelo principal de una categoría viene con reintentos (la regla de siempre: 2 o más piezas en 2 h, la mitad con reintentos y la última también), propone otra opción de la misma categoría que no esté fallando, la recomendada primero, con su costo. Nada cambia solo: el usuario toca «Usar …». Cambiar el modelo vale para lo que empiece desde ahora. Rutas: `GET /api/oficina/estado-ia`, `GET /api/oficina/estado-ia/en-vivo` (SSE, se recalcula con cada revisión de salud y cada sesión que termina), `POST /api/oficina/estado-ia/cambiar` (solo desde la app). Pantalla: chip «IA funcionando / con fallas · N propuestas» arriba en la Oficina y panel lateral `EstadoIA.jsx`.
- **Pruebas:** `probar-estado-ia.mjs` 15/15 (nuevo, app de prueba en el puerto 4987, páginas de estado simuladas), `probar-oficina.mjs` 22/22 (con landing y orden de votos), `probar-oficina-produccion.mjs` 10/10, `probar-oficina-chat.mjs` 54/54, `probar-salud.mjs` 17/17, `npm run build` correcto. Probado en el navegador (modo prueba, 1440×900): el chip y el panel se ven, y «Usar Grok Imagine 1.5» dejó la opción en Ajustes y quitó esa propuesta.
- **Límites:** las fallas de la IA viven en memoria (se pierden al reiniciar). El cambio de IA usa `elegirMotor`: si la IA está escribiendo algo, responde que esperes. No se probó con una caída real de Claude ni con ChatGPT instalado (el caso «listo» para cambiar de IA solo se ve si Codex está conectado en esa PC).
- **Siguiente paso:** revisar el PR; después, si se quiere, que la coordinadora avise en el chat cuando aparece una propuesta.

---

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-28a`: OFICINA VIRTUAL CON EL DISEÑO DE LA APP. El usuario pidió «Rediseña completamente la oficina virtual acorde al diseño general de la app» y eligió «3D, pero con el diseño de la app». Nuevo `app/src/pantallas/oficina/paleta3d.js`: `paletaDeEscena(tema)` lee con getComputedStyle `--acento`, `--acento-fondo` (el neón), `--cian`, `--ok`, `--aviso`, `--error`, `--neutro`, `--ciudad-*` y `--fuente-titulo`, y arma estados, eventos, losa, tapiz, cojines, cielo, fachada, suelo y luz por modo (dia/noche/neon). `Oficina3D.jsx`: `let P` (la paleta), `usarPaleta(tema)` reescribe `LIMA`, `MARCA` y `COLOR_EVENTO`. `COLOR_ESTACION`, los letreros (Bricolage, placa de tinta y sombra corrida), `texturaLogo` (dibuja `/kads-icono.svg` con filo de neón), el chat, la tapicería y los cojines (antes oliva), `aplicarModo` (cielo, niebla, fachada y suelo) y las líneas en reposo (`P.neutro`) salen de P. Recibe la prop `tema` y `index.jsx` lo monta con `key={temaApp}` (se rearma al cambiar el tema). `oficina.css`: todos los colores son tokens. Bloque `--of-tinta`, `--of-panel`, `--of-panel-borde`, `--of-sombra`, `--of-radio`, `--of-sobre-color` en `:root` (claro con sombra lila). Se quitó el forzado a oscuro de `.of--pro` y se borraron `.of-boton*`. Globos, etiquetas, zonas, íconos, toast, escena y minimapa van con el estilo Ciudad. Los parches `.of-`/`.o3-` de `tema-juego.css` salieron (viven en oficina.css). En la barra de arriba, el recorrido y el departamento se usan `Boton` y `Logo` (también en el plano de Diseñar). El aviso de IA caída va dentro de `.of-marca` y salieron los chips por IA. Servidor: `lib/oficina.js` cambia el lima de la coordinación y la sala por `DORADO` `#ffc774`, y `sinLima()` convierte también lo guardado. Se cambió el respaldo en `AvisoCoordinadora.jsx`, `EquipoTrabajando.jsx` y `COLORES` de Diseñar. Pruebas: `probar-oficina.mjs` 14/14 (3 nuevas: sin lima en los archivos de la oficina, sin forzado a oscuro con `paletaDeEscena`, sin parches en `tema-juego.css`); `probar-oficina-produccion.mjs` 10/10; `probar-oficina-chat.mjs` 51/51; `probar-diseno-juego.cjs` completo (se corrigió su expectativa vieja: desde 24l la portada también sale en claro); humo rápido 86/86; build. Capturas a 1440 en juego y claro, a 390 en juego y con el chat abierto en claro: se leen bien. Límite: no se probó el tema oscuro en captura (usa el acento lima del oscuro, que es el de la app en ese tema). 
Antes: `2026-11-24d`: LA COORDINADORA COPIA ENTRE TIENDAS POR CHAT (pedido: «que la coordinadora también pueda copiar entre tiendas por chat»). `oficina-chat.js`: acción `copiar-tienda` { origen, destinos: [ids] | "todas", que: partes | tema | producto, archivos, producto, tema } → `crearCopia` (todo queda para revisar en el menú Shopify); la acción `shopify` acepta `tiendas: [ids]` (el mismo pedido en varias, `crearTrabajos`); la coordinadora ve la cuenta y el país de cada tienda para elegirlas. Pruebas: probar-shopify 51/51 (la coordinadora copia una sección a las demás tiendas), probar-oficina-chat 51/51. 
Antes: `2026-11-21b`: LA COORDINADORA CLONA UN VIDEO TAL CUAL. Pedido: «cuando le diga que replique tal cual un video o lo clone, que no lo haga en base a los estilos que ya tenemos, sino de ese video, misma estructura». `oficina-chat.js`: la acción `crear-anuncio` ahora acepta `estilo: "agregar"` (solo con `video`): `respuestas.clonar = subido:<id>|<nombre>` (como la pantalla), `respuestas.pedido` = lo que pidió (o «el mismo video, tal cual…»); título «Igual a tu video de …». Su tarea dice: si pide replicarlo tal cual, clonarlo o «igual a este» SIN nombrar un estilo → «agregar» (mismo look y estructura del video, sin más preguntas); si nombra un estilo, ese estilo con el video. Claude falso: sin «zack» en el pedido, «agregar». Pruebas: oficina-chat 46/46 (1 nueva), probar-agregar 35/35, humo 86/86. 
Antes: `2026-11-20u`: PEGAR EN EL CHAT DE LA COORDINADORA. Pedido: «que en el chat con la coordinadora me permita pegar». El chat ya aceptaba archivos pegados, pero el texto se cortaba en 2000 caracteres (un prompt o documento largo llegaba recortado) y las imágenes que el navegador da solo como `clipboardData.items` (una captura, una imagen copiada de una página) no entraban. `pantallas/oficina/Chat.jsx pegar()`: archivos de `files` o de `items` (kind file; las sin nombre se llaman `pegado-<n>.png`); un texto de más de `LARGO_PEGADO` = 1500 caracteres, o que ya no cabe en `LARGO_MENSAJE` = 2000, va como documento adjunto `.md` (nombre con su primera línea), entero, con un aviso; también se puede pegar con el foco en cualquier parte del panel. Sirve igual en la burbuja flotante (AvisoCoordinadora usa el mismo Chat). `telegram.js`: un texto de más de 2000 caracteres llega como documento `texto-de-telegram.md`. Pruebas: Playwright (pegar un prompt de 10.000 caracteres → documento; pegar una imagen como item → adjunto; enviar → la coordinadora recibe documento e imagen; sin errores), probar-telegram 13/13 (1 nueva), oficina-chat 45/45, humo 86/86. 
Antes: `2026-11-20o`: OFICINA CON PERSONAJES REALES, CIUDAD Y «PRESENTAR». Personajes: `app/public/oficina/personajes/*.glb` (10 del Ultimate Animated Character Pack de Quaternius, CC0; CREDITOS.txt; copia de github.com/Yametech12/ghostname-3d-assets), cargados con GLTFLoader + SkeletonUtils.clone por agente (`MODELOS` por género, `numeroDe(id)`), escala 0,78, pose `SitDown` fijada al final y guardada en `p.q.base` (cada cuadro: `quaternion = base * offset`; NO acumular: Torso no tiene pista y se doblaba), piel recoloreada (material `Skin` viene casi negro) con `PIELES`; la cadera se lleva al asiento (x silla, y 0,6, z silla − 0,12, más cerca del teclado); mientras carga queda el muñeco de piezas (se esconde al cargar). Posturas: `POSES` (giros de UpperArm/LowerArm calculados con el modelo para teclado, mouse, barbilla, celular, taza, estirarse, nuca, gesto, cabeza, victoria, reloj), `gestoDe(enEst, t, fase, id)` (trabajo/revisión/error/espera/rutinas de libre) y `posturaDeHuesos` (+ tecleo, Head, Torso inclinado al trabajar); celular y taza en `FistR`/`FistL`. Ciudad: `ciudad(ANCHO, zMin, zMax)` (cajas fusionadas con textura de ventanas y `emissiveMap` de luces; de noche emisivo 0,9), persianas en los muros, `lamparaColgante` cada dos estaciones. «Presentar»: vista `presentar` (Hud: botón; index: cierra paneles, `of--presentando` esconde HUD/minimapa/actividad/lateral, `TarjetaEscena`), `armarPresentacion()` (general, coordinadora, por departamento: toma del departamento + primer plano de su 2.º agente, cierre), `avanzarPresentacion(dt)` (cámara interpolada; en primer plano la cámara se calcula delante de la cara con el giro final `GIRO_SALUDO` = 2,4 y el agente pasa a `saludo`: gira la silla, levanta la cabeza y saluda), `minDistance` 0,5 y `maxPolarAngle` 1,55 solo mientras presenta; `onEscena`/`onFinPresentacion`; `raiz.__o3.irAToma(k)` congela una toma (solo pruebas). .gitignore: `temp/_sep/`, `temp/_oficina/adjuntos/`, `temp/_oficina/investigaciones/`. Pruebas: oficina 11/11, producción 10/10, humo 86/86, pantallas 20/20, capturas (personajes sentados, posturas, ciudad de día y de noche, tomas de Presentar con el saludo de frente). Límite: el modelo es estilo «low poly» (no hiperreal); el dibujado en el Mac no se midió (35 personajes con esqueleto). 
Antes: `2026-11-20n`: el intervalo de `seguimiento()` (oficina-chat.js) no corre en las apps de prueba de las herramientas (`ANUNCIOS_PRUEBA_LIMPIO=1`) salvo con `OFICINA_SEGUIMIENTO_MS` (probar-oficina-chat lo pone): probar-agregar dejaba un encargo adoptado en `temp/_oficina/chat.json`. probar-oficina-chat 44/44. 
Antes: `2026-11-20m`: CANTADOS CON VIDEO DE REFERENCIA. oficina-chat.js `letraDelVideo(meta)`: ffmpeg (comprobarFfmpeg) → mp3 16 kHz → ElevenLabs Scribe `scribe_v1`; guarda `temp/_oficina/adjuntos/<id>/transcripcion.txt` (no se paga dos veces); modo prueba: texto fijo. En `crear-anuncio` con `video`: los de `faseGuion: 'letras'` (musical, historias-musicales) NO llevan `respuestas.clonar` (clonar no aplica a cantados) y exigen la letra (si no hay, error claro); los demás clonan como antes; todos mandan `letraOriginal`. anuncios-nuevos.js: `crearAnuncio` guarda `brief.letraOriginal` (≤ 8000) y `textoPedido` agrega «La letra / Lo que se dice del video original» con la regla: si pidió copiar tal cual, OPCIÓN 1 = letra palabra por palabra cambiando solo producto/marca (letras.json exige ≥ 2 opciones); si no, base de estructura. Prompt de la coordinadora: los cantados también funcionan con video y son animados. Pruebas: probar-oficina-chat 44/44 (musical con video: letraOriginal sin clonar, transcripción guardada, la tarea del guion con la letra y OPCIÓN 1), probar-agregar 35/35, humo 86/86. Límite: la transcripción real de un video cantado no se probó aquí (sin ElevenLabs). 
Antes: `2026-11-20j`: LA COORDINADORA FLOTANTE + APROBAR DESDE EL CHAT. `marco/AvisoCoordinadora.jsx` (+ `aviso-coordinadora.css`), montado en App.jsx en todas las rutas menos `/oficina`: lee `/api/oficina/chat` cada 8 s (misma clave `oficina:chat`), número = mensajes de la coordinadora después del último visto (`localStorage` `coordinadora:visto`; la primera vez lo viejo cuenta como leído) + `pendientes`; tarjeta con el mensaje nuevo (12 s, o fija si hay algo esperando el sí) con «Dale · US$» (manda «Dale, apruébalo y produce …» al chat) y «Ver primero»/«Responder»; la burbuja abre `Chat.jsx` dentro de `.avc__panel.of--pro`. Servidor: `chat()` devuelve `coordinadora` (`oficina.js` `coordinadora()`: nombre/avatar elegidos); `seguimiento()` adopta como encargo (`adoptado: true`) cualquier anuncio de video con `estado: 'guion'`, `etapa: 'aprobar'`, sin conductor y de las últimas 24 h, así avisa el costo y produce con el sí; el prompt cuenta como sí «está bien / apruébalo / me gusta…» y pide preguntar cuál si hay varias. Pruebas: Playwright con el chat simulado (sin aviso → llega un aviso con costo → número 2 + tarjeta con «Dale» → abrir deja 0; en /oficina no sale), probar-oficina-chat 41/41, oficina 11/11, humo 86/86, pantallas 20/20. Límite: la adopción de un guion hecho fuera del chat hasta «¿le doy?» no se pudo probar entera (el Claude falso no termina guiones sin la muestra local). 
Antes: `2026-11-20i`: PROGRESO CON LOS AGENTES: `tablero/EquipoTrabajando.jsx` («Tu equipo trabajando ahora», en Progreso debajo de «En producción» y también con la lista de anuncios vacía) lee `/api/oficina` → `produccion.departamentos[].trabajos` (cada 6 s, la misma clave `oficina` que la oficina) y muestra los que están activo/te-necesita/pausado/error, menos los videos con conductor (href `/produccion`, ya en «En producción») y los guiones por aprobar (ya en «Te necesitan»). Tarjeta: departamento (color), estado, título, agente + estación actual + estado del paso + detalle, cadena de estaciones (hecho/trabajando animado/error/esperando, «hechas/total»), error y cuándo. Estilos `.tb-eq*` en tablero.css. Pruebas: Playwright con /api/oficina simulado (3 tarjetas, el video en producción no se repite; claro y oscuro), pantallas 20/20, humo 86/86, producción 10/10. 
Antes: `2026-11-20h`: COORDINADORA CLONA VIDEOS + DICTAR POR VOZ. oficina-chat.js: `crear-anuncio` acepta `video` (id de un adjunto tipo video) y `conservar_gancho`: el archivo se enlaza/copia a `temp/_referencias/<id>.<ext>` y va como `respuestas.clonar = 'subido:<id>|<nombre>'` + `clonar_gancho` (lib/clonar.js lo analiza antes del guion, como «Clonar un video»); el prompt le dice que lo use cuando pide «uno igual / replica la estructura» y que proponga en una frase lo obligatorio que falte (o lo elija si dice «decide tú»). `transcribirVoz` + `POST /api/oficina/chat/voz` (audio crudo ≤ 25 MB → ElevenLabs Scribe `scribe_v1`, `spa`; en modo prueba un texto fijo). Adjuntos del chat hasta 400 MB. Chat.jsx: `useDictado` (Web Speech `SpeechRecognition`/`webkitSpeechRecognition`, continuo con resultados parciales, idioma del navegador o es-CO; sin él o con error `network`, MediaRecorder → /voz), botón micrófono (`.of-chat__mic`, rojo latiendo mientras escucha). Pruebas: probar-oficina-chat 41/41 (video adjunto → anuncio Zack 1:50 que clona, archivo en _referencias, /voz y audio vacío 400), Playwright con micrófono simulado (grabar → transcribir → texto en la caja), humo 86/86, pantallas 20/20. Límite: el dictado del navegador real (Web Speech) no se puede probar aquí (Chromium sin servicio de voz); se probó el respaldo grabado. 
Antes: `2026-11-20g`: CHAT LEGIBLE EN MODO CLARO: en oficina.css los paneles de vidrio oscuro (`.of--pro .of-equipo/.of-panel/.of-chat`) redefinen por dentro `--superficie-*`, `--borde-*` y `--texto-*` con valores oscuros (antes heredaban los del tema claro: burbujas `--superficie-2` blancas con letra blanca). lib/oficina.js: el lote de imágenes frenado lleva `detalle` = mensaje del paso con error del conductor (`motivoDelLote`), y Hud.jsx lo muestra en «En vivo» («…se frenó: <motivo>»). Pruebas: oficina 11/11, producción 10/10, humo 86/86, pantallas 20/20, capturas del chat en claro y oscuro. 
Antes: `2026-11-20e`: LA COORDINADORA COMO ASISTENTE + OFICINA ANIMADA. `lib/oficina-chat.js`: adjuntos (`subirAdjunto`, `POST /api/oficina/chat/adjuntos` binario con `x-nombre`, `GET /archivos/oficina/adjuntos/:id/:archivo`; viven en `temp/_oficina/adjuntos/<id>/` con meta.json; imágenes normalizadas, PDF tal cual, Word/texto con `texto.md`; video guardado pero la IA no lo ve); `enviar(texto, adjuntos)`; la IA corre con `Read` limitado a esa carpeta (maxTurnos 12) y el prompt pide tono humano corto. `chat.json` suma `encargos` ({ id, tipo video|imagenes, slug|lote, estado escribiendo|espera-si|produciendo|pausado|error|listo|cancelado, costo }). Acciones nuevas: `imagenes` (lote con `agente: 'variaciones'`, referencia = imagen adjunta o desde la investigación; con costo > 0 queda `espera-si` y se agrega «¿Le doy?»; con costo 0 arranca), `producir` (solo un encargo `espera-si`: video → `aprobarYProducir`, imágenes → recalcula el costo y `iniciarProduccion`), `seguir`, `cancelar`, y `entrega` { titulo, texto } (contenido que escribe ella). `seguimiento()` cada 15 s (`OFICINA_SEGUIMIENTO_MS`, `OFICINA_SIN_SEGUIMIENTO`): guion listo → `costoDelAnuncio` y mensaje con costo («¿le doy?»), guion con error, producción lista/frenada/pausada → mensajes marcados `aviso: true`. `chat()` devuelve `pendientes`. Chat.jsx: clip, pegar, arrastrar, miniaturas, tarjeta de entrega (copiar/descargar) y barra «Dale». Oficina3D: posturas nuevas (inclinarse, girar la silla, revisar con la mano en la barbilla, tamborilear), rutinas de los libres (`i0(id)`: celular y taza en las manos, estirarse, charlar, manos en la nuca, mirar), tarjetas de luz que suben del monitor de quien trabaja (efecto `tarjeta`), puntos que corren por la línea solo si un trabajo real pasa por ese paso, polvo y robot aspiradora. index.jsx: `modo` sale de `useTema()` (claro = día) y el botón llama `elegirTema`; ya no usa `oficina:modo`. `pedirNuevo` acepta `encabezados`. Pruebas: probar-oficina-chat 36/36 (adjuntos, imágenes con su sí, «dale», seguimiento hasta «Ya están tus…», 10 variaciones, «dale» sin nada esperando, aviso de guion trabado), probar-oficina 11/11, producción 10/10, humo 86/86, pantallas 20/20. Límite: el camino del video hasta «¿le doy?» con costo no se pudo probar entero aquí (el Claude falso no termina el guion sin la muestra local `befen-regulador-apetito`); la IA real con archivos tampoco se probó aquí. 
Antes: `2026-11-20a`: EMPRESA DIGITAL (prompt maestro + imagen de referencia del usuario). Servidor: lib/oficina-produccion.js (`DEPARTAMENTOS` con sus estaciones; `produccion()` arma por departamento los trabajos con `estaciones` {id: hecho|trabajando|revisando|corrigiendo|error|pendiente|esperando}, `actual`, `correcciones` y `error` SOLO desde lo registrado: conductor.json de los anuncios (`estacionDelPaso`, `rehechos`), conductor + imagen-ads/estado.json de los lotes (tandas prompts/ajuste/revision, piezas con ronda o revision.ok false), tarea de investigación y competencia; landing/whatsapp/analisis `pronto`; `_paraPruebas`). lib/oficina.js: AGENTES con `dep`/`estacion` (los 7 de siempre + 28 de estación, nombres y género configurables), `enEstacion` por agente, `produccion` en /api/oficina, planta nueva `FIJAS` (6 departamentos, coordinación, sala; LUGARES 12; `planta: 2` en la config: los lugares de la planta anterior se ignoran). Pantalla: Oficina3D reescrita (`LUGAR` nuevo; `armarDepartamento` con estaciones en fila, `lineaDeProduccion`, panel con pantalla real en video e imagen; `armarCoordinacion`, `armarCentroK`, `armarSalaK`; `fusionar`/`fusionarHijos` juntan mallas por material para dibujar rápido; agentes sentados con posturas por estado y mezcla suave; íconos CSS2D `.o3-icono`; `revisarProduccion` compara cada sondeo con el anterior y llama `lanzar(de, a, 'pasa'|'devuelve'|'error')` y `terminar`; efectos: `onda`, `chispas`, `destello`, brillo del logo; props `produccion`, `onDepartamento`, `onLinea`, `onEvento`, `resaltar`; modo día por defecto). Departamento.jsx: `PanelDepartamento`, `PanelLinea`, `EstacionDeAgente`. index.jsx: «Tu empresa» por departamento, aviso `.of-toast`, eventos en «En vivo». Se quitaron la caminata sin motivo y las charlas decorativas (el prompt pide no simular actividad). Pruebas: probar-oficina-produccion 10/10 (nueva), probar-oficina 11/11, probar-oficina-chat 24/24, pantallas 20/20, humo 86/86; Playwright con una secuencia pasa → devuelve → termina. Pendiente honesto: landing/whatsapp/análisis sin motor (no hay herramientas); no hay un motor de tareas nuevo: las cadenas muestran los conductores que ya existen. 
Antes: `2026-11-20`: OFICINA VIVA Y A PANTALLA COMPLETA: index.jsx con `.of--pro` / `.of-escenario` (alto medido con `--alto-escenario`), HUD de vidrio (`.of-hud-arriba`, `.of-lateral` ocultable, `.of-actividad`, `.of-abajo-derecha`) y pantallas chicas en columna (≤900 px). Hud.jsx: `Recorrido` + `pasosDelRecorrido` (12 pasos; localStorage `oficina:recorrido-visto`), `Minimapa` (LUGAR exportado de Oficina3D, posiciones por `onPosiciones` cada 0,5 s), `Actividad` (necesita/ahora/hechos + charlas por `onCharla`), `Vistas`. Oficina3D: props `foco` ({ zona, n }), `vista` ('general'|'arriba'|'cine' con autoRotate), `modo` ('noche'|'dia', localStorage `oficina:modo`), `desplazar` (setViewOffset para centrar con el panel), `onPosiciones`, `onCharla`; caminar por puertas (`rutaHacia`, `puerta`, `zonaDe`, `p.ruta`); conversaciones (`charlaEntre` exportada, `empezarCharla` cada 7 s, máx. 2, `.o3-dice` en la etiqueta, gestos al hablar); bloom (EffectComposer + UnrealBloomPass + OutputPass) que se apaga solo si hay menos de 24 fps en los primeros 5 s; cámara más lejos si la pantalla es angosta. Chat acepta `inicial` («Pedirle algo a X»). DEPLOY SIN CLAUDE DE ESCRITORIO: los agentes usan Claude Code (la terminal, `claude`), no la app de escritorio; en un servidor (DESPLEGAR.md) se entra con `sudo -u kads -i claude` (cuenta Pro/Max) o se usa ChatGPT/Codex. 
Antes: `2026-11-19t`: PERSONAJES Y VISTAS DE LA OFICINA: Oficina3D.jsx `agente()` reescrito (torso con LatheGeometry por género, `rodillaI/D` y `codoI/D` en `partes`, ojos que parpadean `partes.ojos`, pelo por género y `i % 3`, audífonos en video y lentes en calidad/investigación); `genero` ('mujer'|'hombre') en AGENTES de lib/oficina.js (por defecto por agente), guardado con `guardarAgentes` y elegido en «Nombres y personajes». Detalles: `detallesDe(tipo, …)` al final de `armarZona`, escritorio con mouse/cuaderno/cajonera, helpers papelera, lamparaPie, cuadro, impresora, dispensador, archivador, pizarraBlanca, estantePared, softbox, audifonos. Paredes: `pared`/`vidrio`/listones marcados `userData.muro`; `desvanecerMuros(dt)` baja su opacidad a 0,12 cuando están del lado de la cámara respecto de su sala (`userData.zona`) o de la planta (materiales clonados; `needsUpdate` al cambiar `transparent`). `raiz.__o3` = { camara, controles, personajes } solo para capturas de prueba. probar-oficina 9/9, probar-oficina-chat 24/24. 
Antes: `2026-11-19r`: OFICINA CON EL DISEÑO DEL USUARIO (Oficina3D.jsx reescrita: `LUGAR` = 13 lugares de la planta, 0-3 fondo, 4/5 lados, 6-8 adelante, 9-12 la fila nueva que agranda el piso; `armarZona(id, tipo…)` por tipo, `ARMADO` para los tipos de las salas propias, `armarCafe`, `armarSala`, `armarCentro` con el logo K; tipo `pronto` en construcción; `reales`: pantallas que cargan `vista` (TextureLoader / VideoTexture) de `ahora[].vista` o `hechos[0].vista`). lib/oficina.js: `FIJAS` (agentes, café, sala, landings, embudo-whatsapp, sep con `pronto`), `TIPOS`, `zonasDe`, `guardarZonas` (config `oficina.zonas` y `oficina.propias`; 400 si dos en el mismo lugar), `ultimoMedio` (`_ultimoMedio` para pruebas; vista de anuncios en video/ e img/, de lotes en img/ por /archivos/imagen-ads, finales en output/), `iasConProblemas` (salud() con tope de 1,5 s; `USAN` servicio → agentes) → `ias` y `agentes[].caida`. `PUT /api/oficina/zonas`. Pantalla `oficina/Disenar.jsx` (plano, mover/intercambiar, nombre, color, tipo, nueva/borrar; carga solo al abrir porque la oficina se refresca cada 5 s). probar-oficina 8/8, probar-oficina-chat 23/23. CHAT CON LA COORDINADORA Y 👍/👎 QUE ENSEÑA: lib/oficina-chat.js (`enviar` guarda el mensaje en temp/_oficina/chat.json y contesta en segundo plano con `lanzarSesion` de motor-ia, «TAREA: coordinadora de la oficina», escribe temp/_oficina/respuesta-<id>.json { respuesta, acciones }; acciones validadas y ejecutadas por el servidor: `crear-anuncio` (hasta 5, `crearAnuncio` con `pedido` → `brief.pedido` → `textoPedido` en la tarea del guion; solo el guion, nada se produce), `investigar`, `recrear`, `regla`; `chat()` trae el estado en vivo de cada anuncio creado; `AJUSTES_OBLIGATORIOS(estilo)` exportada de anuncios-nuevos.js para que pregunte lo obligatorio). `opinar({ slug, voto, partes, texto, paraTodos })` → `agregarRegla` (lib/aprendizajes.js: línea en <carpeta del estilo>.md o general.md, sin repetir) + temp/_oficina/aprendido.json por agente (PARTES: guion→guion, imagenes→arte, clips/voz→video, edicion→edicion) + temp/<slug>/app/opinion.json. Rutas en rutas/oficina.js: GET/POST/DELETE /api/oficina/chat, GET/POST /api/anuncios/:slug/opinion. `oficina()` suma `opiniones` y `semana` por agente. Pantallas: oficina/Chat.jsx (botón «Hablar con <coordinadora>», reemplaza la columna derecha), Panel con «Lo que aprendió esta semana» y 👍/👎; entrega/Opinion.jsx («¿Cómo quedó?» con partes). claude-falso responde la coordinadora («anuncio» crea UGC, «regla:» anota). probar-oficina-chat (app de prueba en 4492, restaura aprendizajes y chat). 
Antes: `2026-11-19q`: OFICINA VIRTUAL: `#/oficina` (pantallas/oficina: index.jsx con la bienvenida de nombres, lista y panel; Oficina3D.jsx en Three.js 0.180 —dependencia nueva de app/, la instala npm ci al actualizar—: escena hecha a mano, OrbitControls, CSS2DRenderer para las etiquetas). Servidor: lib/oficina.js (`AGENTES`, `agenteDelPaso` reparte cada paso de producción por su id, `oficina()` arma ahora/necesita/hechos de anuncios, lotes de imagen e investigaciones; nombres en app/config.json `oficina.agentes`) y rutas/oficina.js (GET /api/oficina, PUT /api/oficina/agentes). probar-oficina 4/4; abrir-pantallas incluye /oficina. 

---

## Diagnóstico y estrategia de agentes (2026-11-23)

Documentación y validación: [PR #186](https://github.com/kalethabh/App-nube/pull/186).

Pedido: analizar los agentes y preparar una estructura para mejorar coordinación y resultados. Entregado
`ESTRATEGIA-AGENTES.md`: auditoría del código en `da9d67f`, responsabilidades, contratos de encargo/tarea,
flujo de aprobación y revisión, memoria, eficiencia, fases y criterios de aceptación. Es una **propuesta de
implementación**, no un cambio funcional ya instalado. No cambia VERSION, diseño, motor ni campañas.

Hallazgos: 35 roles visuales (coordinación 1, video 6, investigación 5, imagen 6, landing 6, WhatsApp 6,
análisis 5), no 35 ejecuciones autónomas. Las cadenas de landing/WhatsApp/análisis figuran «pronto» en la
oficina; la función de landings sí existe por separado. Parte del estado se infiere por archivos/palabras.
`oficina-votos.js:deEste` concatena propios/ajenos y luego invierte todo: los ajenos quedan primero
(reproducción sintética confirmada). El agente A/B/C pide cambios amplios para B/C; separar esto de «solo
títulos» y de variación fiel. La validación del chat y las garantías de ejecución existen, pero están
repartidas; se propone un contrato central versionado y validación completa antes de acciones.

Validación sin gasto en checkout de desarrollo: `probar-oficina-produccion.mjs` **10/10** y
`probar-oficina-chat.mjs` **51/51** (286 s, puerto 4497, modo prueba, motor/proveedores simulados,
`ANUNCIOS_NO_RETOMAR=1`). Las pruebas limpiaron sus fixtures; git solo muestra documentación nueva/modificada.
No se revisaron anuncios personales ni métricas de venta y no se midieron proveedores reales. Pasar estas
pruebas confirma la base actual, no valida todavía las mejoras propuestas.

Siguiente paso recomendado: implementar el piloto de variaciones fieles de imagen: modos explícitos,
restricciones conservadas en chat/formulario, selección de títulos cuando se pida, orden de votos y
encargo versionado; después aprobación ligada al plan, recuperación/idempotencia y estados por entregas
aceptadas. No activar los 17 roles futuros ni crear 35 sesiones. Metas de rapidez/calidad del documento
son hipótesis que exigen línea base y piloto; cualquier prueba pagada necesita su costo y aprobación.

