# Contexto · Motor de producción

Dueño: `motor-produccion`. Alcance: Generar, montar, exportar, Producción, Progreso, Entrega y el Editor.
Lo escribe solo el chat AG-motor-produccion. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## 2026-12-03 · Causas de fallos y trabas en las generaciones (rama `ag/motor-produccion/causas-generaciones`)

- Pedido: «revisa por qué fallan o se traban las generaciones en la bitácora (generaciones.md) y arregla las 3 causas más repetidas».
- Lo que dice la bitácora (31 KB, 7 al 21 de noviembre): casi todo lo que hubo que rehacer es de CALIDAD, no del motor: la cara
  del personaje cambia o se mezcla con otro dentro de un clip (5 de 9 clips rehechos), el producto sale dos veces o con la
  etiqueta deforme, el «antes» sale con cuerpo de «después», y el filtro de Gemini Omni rechaza por «menores», «IP protegida» o
  cuerpo sin cara (Kling lo acepta, a 1,8 veces el precio). Eso ya lo detecta `revisar-clips`, lo anota el supervisor y llega al guion
  por `aprendizajes.js`; no se arregla en el motor sin inventar prompts (regla 2), así que queda para `video-creativo`.
- Lo que sí es del motor y se vio en los registros y en el código (3 causas, arregladas):
  1. **Cualquier fallo de `producir.js` se leía como «rechazo por contenido».** Su cierre fijo decía «Si el motivo es un rechazo por
     contenido…» y `procesos.clasificarFallo` lo casaba: la tarjeta decía «El modelo de video rechazó una escena» aunque la causa
     fuera otra (visto en `aguaje-complex-3-en-1-musical-20261120-1209`: las imágenes se detuvieron y los videos esperaban). Ahora
     `clasificarFallo` ignora las frases fijas del motor (`FRASES_FIJAS_DEL_MOTOR`) y el cierre de `producir.js` ya no usa esas palabras.
  2. **Consultas a kie sin tiempo máximo.** `consultarTarea`, `consultarCreditos`, `descargar` (kie) y las consultas de ElevenLabs
     podían esperar 5 minutos una conexión muerta (cambio de wifi, Mac dormida); la racha tolerada de errores es de 3 minutos, así que
     un solo cuelgue ya hacía fallar el clip. Ahora se cortan a los 30 s (la descarga a los 5 min) y cuentan como error pasajero:
     se reintentan solos. Solo GET: no crean ni cobran nada. `crearTarea` NO se toca (cortarla podría pagar dos veces).
  3. **Un tiempo agotado no se leía como corte de red** (`TimeoutError`, «aborted due to timeout»): ahora cae en `red` y se
     reintenta solo sin que el usuario toque «Continuar».
- Prueba nueva: `node app/herramientas/probar-causas-fallo.mjs` (4/4: el cierre fijo ya no es «contenido», uno real sigue siéndolo,
  la red y el tiempo agotado, y una consulta a un servidor que no contesta se corta a los 300 ms). Siguen pasando
  `probar-modelos.js` (1075), `probar-modelos-parecidos.js` (12/12) y `probar-creacion-incierta.js` (4/4).
- Límites: simulado en la nube, sin kie real; la prueba de humo completa no corre aquí (faltan las dependencias de la app).
  Pendiente para otros agentes: `imagenes`: «ChatGPT no quiso hacer esta imagen» (HTTP 400) se reintenta 3 veces antes de pasar a
  kie, y `estrategia` se detiene si la IA escribe más de 4 beneficios (`producto.json → beneficios: tiene más de 4`).

## 2026-12-02 · La pestaña «En marcha» se titula «En marcha» (rama `ag/motor-produccion/titulo-en-marcha`)

- Pedido: «la pantalla "En marcha" se sigue titulando "Mis anuncios" por dentro; que su título y su texto digan "En
  marcha" y expliquen en una línea qué se ve ahí. Solo el texto; no toques el estilo».
- `app/src/pantallas/tablero/Portada.jsx`: título «En marcha» y la línea «Lo que se está haciendo ahora, lo que te
  necesita para seguir y lo último que quedó listo.» (más «Lo que te necesita va primero.» si hay algo). Las cifras,
  el collage y los estilos quedan igual. El comentario de cabecera de `tablero/index.jsx` dice dónde vive ahora.
- No tocado: `App.jsx` (de plataforma; la ruta ya se llamaba «En marcha» en la pestaña y las migas).
- Pruebas: `cd app && npx vite build` pasa; revisión de qa.

## 2026-12-02 · Modelos parecidos cuando uno falla varias veces + pruebas del motor al día (rama `ag/motor-produccion/modelos-parecidos`)

Pedido: «pon al día las pruebas desactualizadas del motor y, cuando un modelo falle varias veces, ofrece 2 modelos
parecidos con la diferencia de precio, sin cambiar de modelo ni cobrar sin mi sí».

- **Lo que anota el motor:** `produccion/fallos-modelos.js` + `generar-videos.js` (en `generarConCascada` y
  `generarBloqueR`): cada pedido que kie dice que falló se anota por clip y modelo en `video/fallos-modelos.json`,
  sumando corridas. El clip que sale se borra; sin pendientes, el archivo se borra. «Sigue en kie», «pagada sin bajar»
  y «creación incierta» no cuentan (no son fallos del modelo).
- **La oferta:** `app/server/lib/modelos-parecidos.js`. Con `VECES_PARA_OFRECER` = 2 pedidos fallidos o más en un clip
  (tomas y B-roll; no ganchos ni pasos de continuidad), hasta `CUANTOS` = 2 modelos de `porPieza` que puedan hacer ese
  clip (`motivoParaSaltar`: imagen final, referencias; duración; si la pieza habla, que genere el diálogo), sin los
  que ya fallaron ni el que ya va primero. Orden: los que hablan igual que el que falló, después el precio más cercano.
  Cada uno con créditos, US$ y diferencia contra el modelo con que «Continuar» lo volvería a pedir (el primero de su
  cascada que lo puede hacer; no el último en fallar). La tarjeta dice cuántas veces falló cada modelo.
  No cuentan la clave, el saldo ni el límite de velocidad de kie (`NO_ES_DEL_MODELO`), y un clip cuya última creación
  se perdió queda con `incierta`: sin oferta (pedir otro podría pagar dos).
- **El sí:** `GET/POST /api/anuncios/:slug/modelos-parecidos` (`rutas/produccion.js`). El POST pide `{ archivo, modelo,
  creditos }` con el precio visto; se niega si el precio cambió, si el anuncio corre o está en la fila, si el clip
  tiene `<clip>.kie-pendiente.json` (cambiar de modelo lo pediría otra vez: se pagarían dos) o si el modelo no estaba
  en la oferta. Solo escribe `"modelo_video"` en esa toma o B-roll (el campo de Agregar: `cascadaDelTrabajo` lo pone
  primero) y lo anota en `app/modelos-parecidos.json`. No genera ni cobra: el clip se pide al «Continuar».
- **Pantalla:** en la tarjeta «Se trabó» de Producción (`Lateral.jsx` → `ModelosParecidos`, `index.jsx`,
  `produccion.css` con `prod-parecidos__*`; componentes existentes). Cada opción con su precio y diferencia; «Usar
  este» abre la confirmación con lo que se cobra al seguir y «Sí, usar … y continuar». Sin elegir, «Continuar» sigue
  con el mismo modelo.
- **Omni Flash 1.1** entró a `porPieza` (`omni11`) para que haya 2 opciones cuando Omni 1.2 y Kling fallan en una toma
  narrada (si no, solo queda Grok Imagine 1.5). Aprobado por el usuario el 2026-12-02. El 1.1 no se ha probado en
  real desde 2026-11-13.
- **Pruebas que estaban desactualizadas:** `probar-modelos.js` (7 fallas: la cascada esperada no conocía
  `modelo_video` de Agregar; ahora usa `conModeloPedido`) → 1075/1075. `probar-integracion-kads.js` (la capa de voz
  ahora trae `censuras` y `nivel`) → 7/7. `probar-estimar-costo.js` ya pasaba (175/175).
- **Prueba nueva:** `produccion/pruebas/probar-modelos-parecidos.js` (12/12; corre una copia del motor con un `.env`
  falso en una carpeta aparte, así no depende del `.env` real): el motor de verdad contra el kie
  simulado con Omni y Kling fallando anota los fallos; la oferta; los que no sirven; la tarea pendiente; el sí con
  precio; y al seguir el clip sale con Grok Imagine 1.5 con un solo pedido.
- **Límites:** todo simulado; falta verlo en la Mac con un fallo real de kie. La oferta solo aparece en la tarjeta de
  error del anuncio (no en la Oficina ni en el Editor).

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-21i`: EDITAR SOLO EL AUDIO: UN ANUNCIO NARRADO PASA A CANTADO CON SUS MISMOS CLIPS (pedido: «que me deje editar cosas específicas y no todo el video; por ejemplo solo el audio: si está con voz narrada y el video de referencia es cantado, que sea cantado y que solo cambie eso»). `lib/cambiar-audio.js`: `motivoParaNoCantar` (solo voz en off terminado, con sus medios: no UGC/hablado ni continuidad), `costoDeCantar` (la canción de Suno) y `cantarAnuncio(origen, { como, voz })`: una COPIA del anuncio (`<producto>-cantado-<estilo>-<fecha>`; los medios con enlace duro, los JSON copiados porque se cambian en su lugar; sin audio/, musica/, qa/, plan de montaje ni lo de app/ salvo guion.json) con `brief.cambioDeAudio` y `familia: cambiar-audio`, y arranca su producción. `familias/cambiar-audio.js` (cargada en `ARCHIVOS_DE_FAMILIAS`; `conductor.familiaDe` y `anuncios-nuevos.familiaDe` la eligen por `brief.cambioDeAudio`): letra (las frases del manifiesto, en orden, son la letra; estilo de Suno con lo que pidió + «clear lead vocals sung in Spanish… short intro»; la voz f/m) · saldo-cancion · cancion · elegir-cancion (la pausa de siempre: `rutas/cancion.js` acepta la familia) · ajustar (recorta la intro y el final largos con ffmpeg —el de Remotion no trae `afade`: fundido con `volume`— y corre las palabras de `audio/cancion.json`; el manifiesto pasa a `modo_audio: musica`) · tiempos · montaje · render · control-final · informe, todos de `musical.js` (`PASOS_REUSABLES`). Manda el audio: cada escena dura lo que su frase cantada. GET/POST `/api/anuncios/:slug/cantar` (rutas/guion.js). Pantalla: «Editar este anuncio» ahora tiene pestañas «Solo el audio: cantado» (cómo quieres que suene, la voz, el costo) y «Otro cambio» (lo de 21h), y los atajos a lo demás puntual (una escena: «Regenerar»; textos, música, cortes: el Editor). Coordinadora: acción `cantar`. Pruebas: prueba de humo completa 248/250 con la sección nueva «Cambiar solo el audio» (13 checks: la letra son las frases, pausa para elegir, termina, modo musica con tiempos por frase, los clips son los mismos inodos, no se pagó ni imagen ni video, sale su video, el original intacto); las 2 fallas son las viejas de Anuncios de imagen. probar-oficina-chat 51/51, probar-editar 9/9, pantalla revisada con Playwright. Pendiente: otra voz hablada (mismo texto) y otra música por la misma vía; las 2 fallas viejas de la prueba de humo de imagen. 
Antes: `2026-11-21h`: EDITAR UN ANUNCIO MIENTRAS SE HACE O YA TERMINADO + IMÁGENES RECHAZADAS POR POLÍTICA SE REESCRIBEN SOLAS. (1) Pedido: «que me permita editar un video mientras se esté haciendo, o después de que termine (le pedí que ya no fuera cantado y me dijo que ya no)». `editarAnuncio(origen, { pedido, estilo, detener })` en `anuncios-nuevos.js` + POST `/api/anuncios/:slug/editar` (rutas/guion.js): una VERSIÓN NUEVA del mismo producto (`brief.editadoDe`, `brief.pedidoEdicion`), con las hojas de personas y lugares copiadas (`copiarHojasDe`), los mismos ajustes y voz; la tarea del guion lleva `textoEditar` (lee el manifiesto, guion.json, letras.json y la petición de la canción del original, que puede leer aunque no tenga manifiesto: `esAnuncioNuevo`) y hace SOLO ese cambio. `estiloParaEditar`: «que ya no sea cantado / narrado / voz en off» en un musical pasa a su visual (crochet, claymation o zack-d-films; la historia musical a estilo-pixar) y de cantado a narrado la letra se vuelve guion de voz en off hablado; «que se cante / jingle» en uno narrado pasa a musical; si no, el mismo (o el que elijas). Si el original se está haciendo, se detiene (`conductor.detener`; lo hecho queda). Pantalla: `EditarAnuncio.jsx` (botón «Editar este anuncio» en la cabecera de la producción, también la de los cantados sin escenas, y en la entrega; ventana con «¿Qué quieres cambiar?», el estilo y «Detener el que se está haciendo») que lleva al guion nuevo; la lista y el detalle traen `estiloApp` (el estilo de la app; en un cantado `estilo` es el visual). La coordinadora tiene la acción `editar` (nunca dice que ya no se puede). Arreglado de paso: `Recrear` (y Editar) navegaban con `ir(enlace…)` y daban «No encuentro esta pantalla»; ahora `ir(rutas…)`. (2) Pedido: «si una imagen falla por política, que la vuelva a regenerar hasta que dé: que no se quede sin generar». VIDEOS: `lib/rechazo-imagen.js` (lo de `rutas/rechazo-imagen.js` pasó ahí: `rechazadasEnLaUltimaCorrida(slug, paso)` lee el registro del paso que corrió, `sugerirDescripcion`, `guardar`) y `rescatarRechazadas`: en `conductor.correr`, si `generar-imagenes.js` o `producir.js` termina con clase `contenido`, la IA reescribe cada imagen rechazada (la misma escena sin lo que frena; desde el 3.er intento, más neutra), se guarda en el manifiesto y se vuelve a correr, hasta 4 vueltas (`app/rescates-contenido.json`); solo si ni así sale queda la tarjeta de antes. `ANUNCIOS_SIN_RESCATE_CONTENIDO=1` lo apaga. ANUNCIOS DE IMAGEN: `planificador.aplicarResultado` pone el cuadrado rechazado por contenido (primera imagen) en fase `reescribiendo` (en pantalla «ajustando»); `familias/imagen-ads.js` `reescribirRechazada` (sesión `imagen-ads-rechazo`: edita SOLO lo que se ve del `<V>.json`, los textos iguales; el rechazado queda en `<V>.rechazado-<n>.json`) y `terminarRescate` lo pide otra vez con orden propia `g-r<n>` (el motor recuerda pieza|orden), hasta `RESCATES_POR_CONTENIDO` = 3; sirve en todos los modos (rápido, replicar, variaciones). Pruebas: el kie simulado y el motor falso rechazan los prompts con la marca `SIM-PROHIBIDO`, y las IA falsas la quitan. Pruebas: prueba de humo completa 235/237 con `HUMO_POLITICA=1` (la toma 2 rechazada se reescribió sola y el video terminó; las 2 fallas de Anuncios de imagen —«nada se rehace solo…» y «Copiar prompt…»— salen igual SIN estos cambios: ya estaban), probar-imagen-ads 175/175 (nuevo: 7c y el rescate en el planificador), produccion/pruebas/probar-imagen-ads 173, `probar-editar.mjs` 9/9 (nuevo) + Playwright (la ventana y el paso al guion nuevo), probar-despues 8/8, probar-oficina-chat 51/51, humo rápido 86/86. Pendiente: mirar esas 2 fallas viejas de la prueba de humo de Anuncios de imagen. 
Antes: `2026-11-21g`: «TERMINAR DESPUÉS» (pedido: «si quiero terminar después un video en progreso, que me salga continuar o terminar después, y no se mantenga la alerta de que me necesita»). `lib/para-despues.js` + `rutas/para-despues.js` (POST/DELETE `/api/anuncios/:slug/despues`, solo desde la app): guarda `temp/<slug>/app/despues.json` ({ fecha }); `despues.json` entra en `ARCHIVOS_DEL_RESUMEN` y el resumen trae `paraDespues` (fecha o null; también en GET /api/anuncios). Se borra solo apenas lo vuelves a tocar: `conductor.continuar` e `iniciarProduccion`, y `reintentarGuion`, `aprobarGuion` y `pedirCambios` llaman `retomar(slug)`, así que si se vuelve a frenar te avisa de nuevo. `useEnProduccion` saca lo pospuesto de `necesitan` y `guiones` y lo pone en `paraDespues` (la píldora roja, el menú, Inicio y el tablero ya no lo cuentan); la oficina (`oficina.js`, `oficina-produccion.js`: estado «pausado», `paraDespues`) tampoco. Tablero: botón «Terminar después» en cada tarjeta de «Te necesitan» (`BotonDespues` en `TeNecesitan.jsx`, también en los guiones por aprobar y en «elegir la canción») y la sección nueva «Para después» (`ParaDespues.jsx`: «Continuar», o «Ver el guion», y la campana «Volver a avisarme»). En la producción, la tarjeta del alto trae «Terminar después» (`despues` en `Lateral.jsx`) y, ya pospuesto, sale en ámbar «Lo dejaste para después» con «Continuar». `refrescar(prefijo)` en `datos/api.js`: invalida y avisa (evento `kads:refrescar`) para que cada pantalla abierta con esa clave la pida ya. Pruebas: `probar-despues.mjs` 8/8 (nuevo: posponer, la oficina deja de contarlos, seguridad, volver a avisar y continuar lo saca), Playwright (la píldora baja al instante, «Continuar» desde «Para después», celular), probar-oficina 11/11, probar-oficina-produccion 10/10, humo rápido 86/86. 
Antes: `2026-11-19m`: VOCES DEL PODCAST: paso `voces-hosts` (familias/hablado.js, solo podcast, después de `videos`; en modo prueba se salta salvo ANUNCIOS_PRUEBA_VOCES_HOSTS=1) con lib/voces-hosts.js: `elegirVocesHosts` (dos voces distintas de la cuenta según `generoDelHost`; `brief.opciones.vocesHosts` si el usuario eligió; quedan en app/hablado/voces-hosts.json) y `ponerVoces` (ElevenLabs speech-to-speech `eleven_multilingual_sts_v2`, el original en app/hablado/voz-original/, salta reacciones, tu video y lo ya hecho por hash; mux con `-t` del largo). estilos/podcast.md pide caras y voces distintas. tarea-guion.md: CTA de recomendación en videos de prueba social (todos los estilos). probar-voces-hosts 9/9 (ElevenLabs simulado). 
Antes: `2026-11-19k`: ARREGLO PRODUCCIÓN: `detalleAnuncio` manda `tomas[].llevaImagenInicial` (prompt_imagen_inicial, frame_inicial o imagen_propia) y produccion/modelo.js solo crea la pieza «imagen de inicio» si la lleva (los bloques R de Agregar no: antes quedaban «En espera» y «faltan N»). OJO: el Mac del usuario guarda sus anuncios en la rama `correcciones-revision` (ahí se pueden mirar sus archivos livianos). 

---

### Exportar del editor por tramos: solo se rehace lo que cambió (2026-11-17, versión 2026-11-17o)

Pedido: «necesito descargar más rápido los creativos del editor a los que les hago pequeños ajustes». Rama
`exportar-por-tramos` (sin PR). Antes cada exportación volvía a dibujar todos los cuadros con Remotion.

- **Cómo funciona** (`produccion/exportar-edicion.js`, `produccion/exportar-tramos.js`): el video se divide en tramos
  fijos de 120 cuadros (0, 120, 240…; un resto de menos de 1 s va pegado al último). Cada tramo se guarda en
  `temp/<slug>/app/exportes/.tramos/<calidad>/<huella>.mp4` (carpeta con punto: el respaldo a Drive la salta; en
  `.gitignore`). Los que faltan se dibujan TODOS en un solo `renderMedia` con `frameRange` de varios rangos, mudo, con
  `-force_key_frames` cada 120 cuadros (`ffmpegOverride`, `-forced-idr 1` en x264, `-bf 0` en VideoToolbox) y se cortan
  con `ffmpeg -ss … -c copy -frames:v`. Se juntan con el concat de ffmpeg por copia directa (antes se comprueba que
  todos tengan el mismo formato y extradata, y después que el total de cuadros sea el del montaje). ffmpeg/ffprobe:
  los de Remotion (`RenderInternals.getExecutablePath`, tienen concat/mp4/aac) o los del sistema. Si algo falla:
  export entero como antes (`EXPORTAR_SIN_TRAMOS=1` o `--sin-tramos` lo fuerzan; `EXPORTAR_TRAMOS_DETALLE=1` muestra
  la huella de cada tramo).
- **Huella de cada tramo** (`huellasDeTramos`): lo general (código de `remotion/src` + `exportar-edicion.js` +
  `exportar-tramos.js`, VERSION, versión de Remotion, calidad, codificador y ajustes, color, estilo de subtítulos, la
  parte del plan que no va por tiempos, y cualquier campo de la edición o de las capas que la cuenta no conoce) más lo
  que se ve dentro del tramo: tomas/B-roll/pasos con su ventana en cuadros (la misma cuenta de `Anuncio.jsx`) y su
  transición, cada texto/imagen/tapa y cada bloque de subtítulos en sus cuadros exactos (`cuadrosEntre`, la misma
  comparación `t = cuadro / fps` de las capas), los fundidos, y tamaño+fecha de cada archivo que leen. Lo que solo
  suena (`volumenClip`, `volumenDb`, `mudo`, `audioDeformado`, `plan.audio`, `plan.musica`, voz, música, pitidos, tus
  audios) no entra. Podcast/entrevista (`plan.escena`): todo el plan es general.
- **Sonido aparte** (`huellaDeSonido`, `sonido-<huella>.aac`): la primera vez sale en el mismo render
  (`separateAudioTo`); después, si solo cambió el sonido, una pasada «solo sonido» (`contexto.soloSonido`:
  `remotion/src/edicion/soloSonido.jsx` cambia cada `OffthreadVideo` de `Anuncio.jsx`/`Escena.jsx` por un `<Audio>`
  con las mismas opciones; sin eso la pasada tardaba lo mismo que el video). OJO: `renderMedia` usa las props de
  `composition.props`, por eso la pasada lleva `{ ...composicion, props: propsSonido }`. El AAC se copia tal cual al MP4.
- **Control final por tramos** (`medirPorTramos`): mide solo los tramos nuevos (guardado en `<huella>.json`) y las
  uniones que los tocan (±1,3 s, `union-<a>-<b>.json`); si casi todo es nuevo mide el video entero y lo reparte. Los
  congelados se juntan entre tramos y uniones. Si la revisión pide exportar otra vez, se borran solo los tramos con el
  defecto.
- **Mac:** `hardwareAcceleration: 'if-possible'` + `videoBitrate` 12M (1080) / 6M (720) solo en darwin (en Linux y
  Windows Remotion pediría NVENC). Si VideoToolbox falla, se rehace todo con x264 (los tramos no se mezclan: el
  codificador va en la huella).
- **Limpieza:** `podarCache` deja lo de este video y lo más reciente (máx. 2× los tramos + 4, mínimo 24 archivos, y
  500 MB); se va con el anuncio al eliminarlo (la papelera mueve la carpeta).
- **Pantalla:** el avance lleva `nota` y `tramos` (`app/server/rutas/editor.js` los guarda en el trabajo) y
  `ModalExportar.jsx` muestra la nota («Rehaciendo 2 de 10 tramos (lo demás ya estaba)», «Solo cambió el sonido:
  armando en segundos»).
- **Medido** en un anuncio sintético de 38,6 s (copia del UGC de VITALABH con clips testsrc2 + un seno por toma), 720p,
  4 núcleos, Linux: (a) primera vez 69 s (antes 83 s; otra corrida entera en las mismas condiciones, 66 s); (b) cambiar un
  texto de 18–21 s 19 s (antes 65 s: rehízo 2 de 10 tramos); (c) silenciar una palabra 11 s (antes 68 s: 0 tramos, solo
  el sonido); (d) igual otra vez: instantáneo (como antes). Contra el render entero: mismos 1158 cuadros y 38,6 s, SSIM
  0,9968 de promedio (mínimo 0,991, en una transición; en las uniones 0,991–0,994; un cuadro corrido da 0,94), PSNR 46,8
  dB, y el sonido idéntico muestra a muestra (voz por tomas 260–560 Hz, música 110 Hz, pitido de 1000 Hz y la voz callada
  en la censura). En 1080p (mismo anuncio): primera vez 91 s, cambiar un texto 26 s (2 de 10 tramos), 1080x1920 y 1158 cuadros.
- **Pruebas:** `node app/herramientas/probar-exportar-tramos.mjs` (67 comprobaciones: qué tramos cambian con cada
  ajuste, la medición por tramos con un congelado que cruza una unión, la poda); `vite build`; prueba de humo sin
  anuncio 85/85; `probar-imagen-ads.mjs` 147/147; una exportación pedida por la app (modo prueba) mostró la nota.
- **No probado:** VideoToolbox en una Mac real (bitrate, `-bf 0`, cuadros clave forzados); Windows; anuncios de
  podcast/entrevista y de continuidad exportados por tramos (la cuenta está, sin prueba de punta a punta).

### Editor: el audio como en CapCut y lo básico que faltaba (2026-11-17, versión 2026-11-17k)

Pedido: «Implementa todo lo básico de CapCut, que me permita editar el audio así como censurar, por ejemplo: "Lo que diga
AMUA mutearlo"». Rama `editor-audio-capcut`.

- **Inventario antes de empezar.** Ya había: dividir/recortar/mover/borrar tomas y B-roll, velocidad y deslizar, tu
  video en lugar de un clip, textos e imágenes (también siguiendo un texto del video), música por tramos con fundidos,
  volumen y silencio globales de voz y música, subtítulos, difuminado y pincel de censura, mover/escalar, Editar con IA
  (con `ed.censuras`, pero solo se veían como «N censuras» y se borraban todas juntas), deshacer/rehacer. Faltaba:
  censurar sin la IA, ver y editar las censuras, silenciar un tramo, volumen por parte de la voz y fundidos de la voz,
  volumen por clip, audios propios, transcribir tus videos, duplicar, congelar, color por clip y fundido del video.
  Se dejó fuera (no pedido o riesgoso): reversa, keyframes de volumen, subir el volumen por encima del 100 %, mover la
  voz, varias pistas de audio separadas (los audios que se pisan se dibujan en filas dentro de una sola pista).
- **Modelo (`remotion/src/edicion/capas.mjs`, `completarEdicion` acepta todo `edicion.json` de antes):**
  - `ed.voz.tramos`: `null` (como venía) o `[{ id, desde, hasta, volumen 0–1, fadeIn, fadeOut }]` de 0 al final, sin
    huecos (`tramosVoz`). `datosNivelVoz(plan, ed)` → `{ tramos: [[a, b, vol, fi, fo]], censuras: [[a, b]] }` (datos,
    viajan en las props del render) y `nivelVoz(t, datos)` → 0–1. Voz aparte: `AnuncioEditado` multiplica el volumen
    de la voz por `nivelVoz`. Voz en los clips: `planAjustado` pone `plan.audio.nivelVoz` y lo aplican
    `Anuncio.jsx → Clip` y **también `Escena.jsx → ClipEscena`** (antes las censuras no callaban en podcast/entrevista).
  - `ed.censuras` (ya existía): también los tramos silenciados a mano (`palabra: ''`, modo `silencio`).
  - `ed.audios`: `[{ id, archivo: 'app/edicion/audios/aud-<id>.<ext>', nombre, duracion, desde, hasta, entrada, volumen,
    fadeIn, fadeOut }]` (`ARCHIVO_AUDIO`, `audiosDeEdicion`); `AnuncioEditado → AudiosPropios`.
  - `ed.clips[pieza].volumen` (0–1) y `.color = { brillo, contraste, saturacion }` (`colorLimpio`, `filtroDeColor`):
    `planAjustado → conAjustesDeClip` pone `volumenClip` y `filtro` (CSS) en tomas, B-roll, continuidad y piezas de
    escena; los usan `Clip`, `piezasDeContinuidad` y `ClipEscena`. `queSePuedeConElClip` suma `volumen` y `color`
    (siempre en clips; la pantalla oculta el volumen si el clip va mudo).
  - `ed.tomas[].congelado`: la parte se ve quieta en su cuadro de entrada (`Freeze` en `Clip`, sin sonido, tipo B).
  - `ed.fundido = { entrada, salida }` (s, máx. `FUNDIDO_MAX` = 5): `AnuncioEditado → FundidoNegro`.
  - El buscador de lo que se dice se movió de `rutas/editar-ia.js` a capas: `normalPalabra`, `buscarDichas` (sin
    tildes/mayúsculas, parecido, partida en dos, con sufijo, y ahora también «a mua» buscada contra «amua»),
    `palabrasDeLaVoz(plan, ed)` (montaje + correcciones), `censurasDe`. `editar-ia.js` los reexporta.
- **Operaciones puras (`pantallas/editor/cortes.js`)**, todas por `cambiar` (deshacer): pistas nuevas `voz` (dividir,
  correr el borde entre partes, «borrar» = volumen 0), `censuras` (recortar, mover, borrar) y `audios` (dividir,
  recortar con `entrada`, mover, borrar); `ajustarTramoVoz`, `fundidoVoz`, `agregarCensuras` (la que pisa otra la
  reemplaza con el modo nuevo), `quitarCensurasEn`, `modoCensura`, `silenciarTramo` (1,5 s desde el cursor),
  `agregarAudio`, `ajustarAudio`, `ajustarClip`, `duplicar` (textos, imágenes, audios), `congelar` (1,5 s, solo donde las
  tomas se cortan; lo congelado se descuenta del final de la escena). `huella()` cuenta las pistas nuevas.
- **Pantalla:** `PanelAudio.jsx` (pestaña Audio: buscar + «Silenciar todas»/«Pitido en todas», la transcripción
  clicable, silenciar un tramo, fundidos de la voz, tus audios, «Transcribir la voz (unos centavos)»);
  `pedido-voz.js` (`pedidoDeVoz`: «Lo que diga AMUA mutearlo» se resuelve en el navegador sin la IA; si habla de la
  pantalla, de escenas o textos va a la IA); `LineaDeTiempo.jsx` (la voz en partes con su envolvente, censuras
  tachadas encima, pistas Censuras y Audio con +, soltar audios); `PanelCambios.jsx` (paneles de la parte de la voz,
  la censura y el audio; volumen, brillo, contraste, saturación y «Congelar imagen aquí» del clip; «Duplicar»; sección
  «Fundido a negro»; «Censurar» en Sonido lleva a la pestaña Audio); `index.jsx` (acciones, Ctrl D, el pitido se pide
  al servidor antes de usarlo). Tokens nuevos `--pista-censuras` y `--pista-audios`.
- **Servidor:** `rutas/editor.js` `POST /api/anuncios/:slug/edicion/audio` (hasta 40 MB, `app/edicion/audios/`) y
  `POST …/edicion/pitido` (`ponerPitido`, también al guardar con censuras de pitido); `rutas/editar-ia.js` usa el
  buscador compartido y fuerza `silencio` si el pedido dice mutear/silenciar/callar (`pideSilencio`); el prompt lo
  dice explícito. `rutas/video-propio.js` `POST /api/videos-propios/:slug/transcribir` corre
  `node produccion/video-propio.js temp/<slug> --transcribir` (`transcribirVoz`: Scribe sobre `voz-original.mp3` una
  sola vez, caché en `app/video-propio/palabras.json`; `palabrasEnElVideo` lleva las palabras a cada versión cortada,
  así deshacer/rehacer cortes las conserva).
- **Exportación (`produccion/exportar-edicion.js`):** enlaza los audios propios (los que faltan se avisan y no van);
  el control final no marca como defecto el negro del fundido ni lo quieto de una toma congelada.
- **Pruebas:** build de Vite correcto; prueba de humo `HUMO_SIN_ANUNCIO=1` **85/85** (3 revisiones nuevas del audio;
  corrida desde una copia de la carpeta sin «.claude» en la ruta: en el worktree `send` no sirve `index.html` porque la
  ruta tiene un punto, y daba «La app arranca» en falso igual antes del cambio); `probar-imagen-ads` **147/147**;
  33 pruebas puras de cortes/capas/`pedidoDeVoz`; los 10 `edicion.json` guardados en `temp/` dan el mismo plan que
  antes. **Anuncio de prueba** UGC (6 clips testsrc2 con un tono por clip, 260–560 Hz, música 110 Hz) en la interfaz
  real con Playwright: buscar «TRES» (4 veces) → Silenciar todas, pitido en «frasco», «Lo que diga ATRÁS mutearlo» por
  Editar con IA (gratis), dividir la voz en 20 s y silenciar la segunda parte, deshacer/rehacer, subir un efecto (1500
  Hz), censura a pitido y vuelta a silencio, panel del clip con volumen y color; sin errores en la página. **Exportación
  real** (720) con además el clip 2 al 50 %, el clip 4 en blanco y negro y fundido a negro de 1 s: control final
  limpio, y medido con FFT: las 3 palabras silenciadas a −61/−95/−85 dB (voz normal −18 dB), la segunda parte de la voz
  a −133 dB, el pitido de «frasco» a −31 dB solo ahí, el efecto a −18 dB solo de 2 a 4 s, el clip 2 a −5,9 dB, la
  música sigue (−40 dB), saturación 0,4 en el clip 4 y luz 4 en el último cuadro. Video propio: «Lo que diga AMUA
  mutearlo» con palabras de prueba, y «Transcribir» sin clave responde «Falta tu clave de ElevenLabs» (sin cobrar).
- **No probado:** una transcripción real con ElevenLabs (cuesta; probado con palabras falsas en la caché), el
  arrastre fino de bordes de censuras y audios con el mouse (probado por las operaciones puras y los botones), un
  podcast/entrevista exportado con censuras, y en la Mac.

### Exportar del editor más rápido (2026-11-17, versión 2026-11-17j1)

- Medido con un anuncio sintético de 38,6 s a 720 (4 núcleos): armar 2 s, dibujar 66 s, control 8 s. El dibujo manda.
- `produccion/exportar-edicion.js`: `concurrenciaSegunMemoria` usaba `os.freemem()`, que en macOS casi siempre da 1-2 GB
  (no cuenta la memoria que el sistema libera), así que en la Mac exportaba de a 1 cuadro. Ahora en darwin usa
  max(freemem, 60 % de la total) y el techo es 0,75 × núcleos (máx. 8); `renderConReintentos` sigue bajando a la mitad
  y a 1 si falta memoria. `x264Preset: 'veryfast'` (mismo CRF 21: −10 % de tiempo, archivo algo más liviano).
- Reutilizar: `huellaDe(props, {calidad, sinMusica, conSonido}, publico)` = sha1 de las props del render, VERSION y
  cada archivo de la carpeta pública (tamaño y fecha). Se guarda en `qa/control-editado-N.json` (`huella`, `bytes`). Si
  hay una exportación limpia con la misma huella y su MP4 sigue igual, se copia como la nueva N y se avisa `@@listo`
  con `reutilizado: true`, sin armar ni dibujar.
- Resultado: 76 → 57 s (3 a la vez en 4 núcleos); repetir con los mismos cambios: 0,1 s. El control final (8 s) se
  mantiene. `.claude/worktrees/` va al .gitignore (copias de los agentes; el guardado automático no las sube).

### Alargar un texto que sigue al video (2026-11-17, versión 2026-11-17i)

- Problema: un texto, imagen o censura con `sigue` alargado en la línea de tiempo no se veía en la parte alargada,
  porque `lugaresSeguidos` solo devuelve lugar donde el lector vio el texto (más los márgenes de 0,4/0,5 s).
- `capas.mjs`: `lugaresSeguidos(sigue, t, ventana)` con `ventana = { inicio, fin }` del elemento; sin lugar y sin
  `siempre`, `quietoEnLosBordes` lo deja quieto en el último punto (después de la última aparición, hasta `fin`) o en el
  primero (antes de la primera, desde `inicio`); entre dos apariciones no inventa nada. `AnuncioEditado.jsx`: lo pasan
  `TextoSeguido` e `ImagenEnPantalla` (vista previa y exportación iguales).
- Límite: si UN solo texto sigue dos apariciones lejanas (seg. 184 y 236), alargar solo cubre los bordes del conjunto
  (antes de la primera y después de la última). Pruebas: cuenta a mano, build, humo 82/82, imagen 147/147.

### Mover todo libremente en el editor (2026-11-17, versión 2026-11-17h)

- **Encuadre por pieza** (`remotion/src/edicion/capas.mjs`): `ed.encuadres['toma-3'|'broll-2'] = { x, y, zoom }`;
  `planAjustado → conEncuadres` lo pone en cada toma/B-roll (las tomas cortadas llevan `pieza` del plan original) y
  `Anuncio.jsx → Clip` lo aplica con `translate(%) scale()`. `piezaEnTiempo(plan, t)` dice qué se ve (el B-roll encima
  manda). No aplica a continuidad ni a podcast/entrevista (su video va fijo).
- **Mouse** (`pantallas/editor/arrastrar.js`): donde no hay capa, arrastrar mueve el encuadre; el clic lo maneja el
  editor (`stopPropagation` y `player.toggle()` si no se movió) porque el Player reproducía 200 ms después de soltar.
  Se ignoran el pincel, la barra de avance y los botones. Ctrl/⌘ + rueda = zoom. Textos sin topes (y 0–1), imágenes
  −0,1–1,1, subtítulos altura hasta 0,95 y lado ±0,45. Lo que sigue a algo (`sigue`, censuras) guarda `dx`, `dy` en su
  estilo y `AnuncioEditado.jsx` los suma a cada lugar. Íconos y textos de escena (`fijo`): `ed.ajustesEscena[e<n>]`,
  `planAjustado` pone `idEditor` y `mover`, `Escena.jsx` los envuelve con `data-capa` y el corrimiento.
- `HerramientasLienzo.jsx`: acercar, alejar y centrar el video de la escena. Tras «Censurar» con el pincel se vuelve a
  dibujar el cuadro actual.
- **Pruebas (modo prueba):** arrastrar movió el video (queda negro el borde libre), Ctrl+rueda lo acercó, centrar lo
  restableció, el clic sigue reproduciendo/pausando, la censura del pincel se arrastró (dx/dy guardados) y el plan de
  exportación lleva el encuadre. Compilación correcta. **No probado:** mover íconos de un podcast o entrevista real y
  un MP4 exportado con encuadre (es la misma composición que la vista previa).

### Editor: barra de herramientas junto al video (2026-11-17, versión 2026-11-17g)

- `pantallas/editor/HerramientasLienzo.jsx`: barra vertical a la derecha de la vista previa (vidrio, separadores,
  indicador lima del activo). Zona segura Meta/TikTok (menú; `GuiasLienzo`, que reemplaza a `ZonaMeta`), cuadrícula
  de tercios con centro, pincel para censurar (antes un chip abajo), guardar el cuadro actual
  (`GET /api/anuncios/:slug/cuadro?t=` en `rutas/seguimiento.js`, JPG del video sin las capas del editor) y velocidad de
  la vista previa (`playbackRate` del Player). Los atajos de teclado ya tenían su botón en la barra de arriba.
- Pruebas (modo prueba): capturas del editor con TikTok, cuadrícula y 1,5×; el cuadro se descarga como JPG.
  Compilación correcta.
- Pendiente si el usuario lo pide: pulir otras pantallas con el mismo criterio.

### Pincel para censurar en el editor (2026-11-17, versión 2026-11-17f)

- `pantallas/editor/PincelCensura.jsx`: chip «Pincel para censurar» en el Transporte; pausa, un `<canvas>` encima de la
  vista previa (grosor Fino/Medio/Grueso) y su barra (Borrar, Cancelar, Censurar) va debajo del video, en el lugar de
  «Edita con tus palabras». Con lo pintado (su rectángulo) llama a `POST /api/anuncios/:slug/censura/seguir`
  `{ t, x, y, w, h }` y agrega un texto `caja: true` con `sigue.pistas = [apariciones]` → se dibuja con el
  `Difuminado` (la censura difuminada de la versión 2026-11-17a).
- Servidor: `rutas/seguimiento.js` (exporta `videoDe`/`aLinea`, agrega `aOriginal` y `escenaDe`) y
  `lib/seguir-zona.js`: ffmpeg (el de Remotion: sin `fps` ni `rawvideo`, así que `scale` + `-r 10` + PNG gris por
  `image2pipe`, leídos con un decodificador PNG propio) y seguimiento por correlación (NCC) alrededor de la posición
  anterior, en las dos direcciones, dentro de la escena (corta en un cambio de plano o si lo pierde). Plantilla que se
  adapta de a poco; zona lisa → queda fija en la escena; posiciones suavizadas.
- Pruebas: video sintético con un «logo» que se mueve: lo siguió de 0 a 6 s con pocos píxeles de error en ~0,35 s;
  en el editor (modo prueba) se pintó, se censuró y el difuminado lo siguió a los 0,3, 2, 4 y 5,5 s. Compilación correcta.
- Límites: no sigue cambios grandes de tamaño (acercamientos fuertes) ni objetos que salen y vuelven a entrar; en
  esos casos se ajusta la capa en la línea de tiempo o se pinta de nuevo.

### Eliminar anuncios y marcarlos como ganadores (2026-11-17, versión 2026-11-17e)

- `componentes/AccionesAnuncio.jsx` (trofeo `BotonFunciona` tipo video + Eliminar con confirmación) debajo de cada
  miniatura en `pantallas/editor-videos` y en la rejilla local de `pantallas/anuncios`.
- `lib/papelera.js` + `rutas/papelera.js` (`POST /api/anuncios/:slug/eliminar`): mueve `temp/<slug>` a
  `temp/_descartados/<slug>` y sus archivos de `output/` a `temp/_descartados/<slug>/output/`. Se niega si el anuncio
  está produciéndose o en la fila. Para recuperarlo: mover la carpeta de vuelta.
- Prueba (modo prueba, copia de un video propio): trofeo marcado, Eliminar con confirmación, la tarjeta desaparece y
  la carpeta y el MP4 quedan en `_descartados`. Compilación correcta.

### Editor sin avisos de «Deshacer» al borrar (2026-11-17, versión 2026-11-17d)

- Pedido del usuario: al borrar no debe salir el aviso con el botón Deshacer; se deshace con Cmd/Ctrl+Z o la flecha
  de la barra. En `app/src/pantallas/editor/index.jsx` se quitaron los avisos de borrar texto/escena, quitar la
  música, quitar un tramo del video, volver al clip original y volver al anuncio entregado. El historial (deshacer y
  rehacer) no cambió. Compilación correcta.

### Censura difuminada en el editor (2026-11-17, versión 2026-11-17a)

- «Tapar» de Editar con IA (`rutas/editar-ia.js`, acción `tapar`) ya no es una caja sólida por defecto. En
  `remotion/src/edicion/capas.mjs` las tapas (`caja: true`) llevan `difuminar` salvo `solido: true`, y
  `AnuncioEditado.jsx → Difuminado` dibuja un `backdrop-filter: blur()` un poco más grande que el texto seguido, con
  una máscara de degradados (bordes que se desvanecen, sin tinte gris). Desenfoque ≈ 0,38 × alto del texto.
  `editor/index.jsx` pone `solido: true` solo si la IA devolvió un color (el usuario pidió una caja de color). Las tapas
  guardadas de antes pasan solas a difuminado.
- **Prueba:** cuadro de Remotion (`remotion still`, el mismo Chrome que exporta) con textos grandes y chicos sobre
  fondos con contraste: ilegibles y sin recuadro visible; compilación de la app correcta.
- **Falta confirmar en la Mac:** una censura real en un video exportado.

### Editar con IA en el editor (2026-11-17, versión 2026-11-17b)

- Campo «Edita con tus palabras» debajo de la vista previa (`app/src/pantallas/editor/EditarConIA.jsx`), que llama a
  `POST /api/anuncios/:slug/editar/ia { pedido, estado }` (`app/server/rutas/editar-ia.js`). La IA elegida
  (`lanzarSesion` de `motor-ia.js`) solo escribe `acciones` (`censurar` · `texto` · `tapar` · `quitar`); el servidor
  calcula los tiempos: palabras de `plan.subtitulos[].palabras` (más las corregidas) con `buscarDichas` (sin tildes,
  distancia ≤ 1 en palabras de 5+ letras, palabra partida en dos, margen 0,04 s); textos de pantalla con `pistasDe`
  (exportada de `seguimiento.js`); escenas con `escenasDe` (tomas y B-roll de `tomasDeEdicion`/`brollsDeEdicion`, o
  los bloques de un video propio).
- Cuadros de escenas solo si `pideQuitarEscenas(pedido)`: el ffmpeg de Remotion viene recortado (sin pad, hstack ni
  video crudo), así que cada cuadro sale como PNG por la tubería (270×480), y con más de 24 escenas se juntan en hojas
  de 2×2 armadas en memoria (`leerPng`/`escribirPng` con zlib). Hasta 160 escenas.
- La pantalla aplica todo en un paso del historial (`acciones.aplicarIA(r, pistas, ed)`, calculado sobre el estado de
  ahora para contar lo que entró): censuras a `ed.censuras`, textos y cajas con `cambiosParaSeguir` (caja = texto nuevo con
  `caja: true` y fondo; se dibuja sin letra), tomas y B-roll con `operar(... 'borrar')` del último al primero. En videos
  propios: `quitarTramoApi` por tramo (los que se tocan, juntos), un paso por tramo. Con `necesitaLeer` lee los textos
  de la pantalla y vuelve a pedirlo solo.
- Modelo (`capas.mjs`): `censuras: [{ id, desde, hasta, modo: 'pitido'|'silencio', palabra }]`, `limpiarCensuras`,
  `enCensura`, `ARCHIVO_PITIDO = 'app/edicion/pitido.mp3'`. Voz aparte: `AnuncioEditado` le baja el volumen a 0 en esos
  tramos y suma `<Pitidos>`. Voz dentro de los clips: `planAjustado` pone `plan.audio.silencios` y `Clip` (Anuncio.jsx)
  calla ahí. `pitido.mp3` (1 kHz, 4 s) en `recursos/efectos-transiciones/`: el servidor lo copia al anuncio para la vista
  previa y `exportar-edicion.js` lo enlaza al exportar. Falta la familia `escena` (podcast/entrevista).
- Pruebas: `buscarDichas` y `pideQuitarEscenas` a mano; hoja 2×2 con clips sintéticos; en Chromium con un anuncio de
  prueba (clips sintéticos, la respuesta de la IA simulada con datos reales de las palabras): censura y 2 textos
  guardados, Ctrl+Z los quita juntos; exportación real a MP4: en 10,85 s solo suena 1 kHz (la voz calla) y antes y
  después vuelve la voz; «VITALABH» sigue a su texto y la caja negra tapa el otro. Imagen 147/147, humo rápido 82/82.
  Sin IA conectada en la nube no se probó una respuesta real de Claude o ChatGPT.

### Imágenes de los videos con ChatGPT (2026-11-16, versión 2026-11-16j)

Pedido: «en Videos, música e imágenes de los videos, la opción de usar GPT para crear imágenes en vez de kie». Decisión
del usuario: si se acaba el uso de ChatGPT, seguir con kie (se cobra) para no frenar el anuncio.

- `lib/motor-imagenes.js`: `motorImagenesVideo()` / `elegirMotorImagenesVideo()` (config `motorImagenesVideo`, por
  defecto `kie`; en modo prueba siempre kie) y `entornoImagenesVideo()`; `procesos.entornoDelMotor` lo agrega al
  motor (`AIA_IMAGENES_VIDEO=chatgpt` + `AIA_CHATGPT_IMAGENES`). Ruta: `PUT /api/imagenes/motor { motorVideo }`.
- `produccion/generar-imagenes.js`: `intentarConChatGPT()` antes de la cascada de kie (2 intentos, 3 a la vez);
  `limite`/`sinSesion` → `ctx.chatgptCaido` y el resto con kie; contenido/fallo → esa imagen con kie. Iconos y fondo
  transparente, siempre kie. La URL para las referencias en kie se sube después (subir no cobra).
- `estimar-costo.js → costoImagenes`: con `AIA_IMAGENES_VIDEO=chatgpt` las imágenes cuentan 0 (`deChatGPT`); la app
  lo pasa al estimar y entra en la firma de la caché. Medido: claymation de Aguaje US$4,36 → US$3,36.
- UI: `ImagenesDeVideos` (ChatGPTImagenes.jsx) en el bloque de kie de Conexiones; «Mi ChatGPT» se habilita con
  ChatGPT conectado.
- Pruebas: `produccion/pruebas/probar-imagenes-chatgpt.js` 4/4 (ChatGPT simulado + kie simulado: sale con ChatGPT
  sin pedir a kie; límite → kie y sigue; icono → kie; sin elegir → kie). 175/175, 398, 147/147, humo rápido 82/82.
- **Falta en la Mac:** un anuncio real con «Mi ChatGPT» (calidad y tiempo: cada imagen es un `codex exec`).

### Avance de los videos en el reloj de «Falta» (2026-11-13, PR pendiente)

- En la producción, mientras se generan los videos, el reloj de «Falta» lleva un aro que se llena y la línea
  «Videos: X de N listos · Y % · Z generándose» (`app/src/pantallas/produccion/Mando.jsx`, `RelojAvance`). El avance
  es por clips terminados: kie.ai no da el porcentaje de cada clip.

### Editor: imágenes propias y mover con el mouse (2026-11-13, PR pendiente)

- «Agregar imagen en el cursor» (pestaña Textos) o soltar un PNG/JPG/WEBP/GIF en la ventana: se sube a
  `temp/<slug>/app/edicion/imagenes/` (`POST /api/anuncios/:slug/edicion/imagen`) y va en `textosNuevos` con
  `archivo`, `ancho`, `x`, `y` (centro). Se mueve, recorta y borra en la pista de textos como un texto.
- En la vista previa, textos e imágenes se arrastran con el mouse (`app/src/pantallas/editor/arrastrar.js`; la
  composición marca cada uno con `data-capa`). El elegido lleva un marco; un toque no pausa ni reproduce.
- Se dibuja en `AnuncioEditado.jsx` (`ImagenEnPantalla`) y la exportación enlaza las imágenes a la carpeta pública
  (`produccion/exportar-edicion.js`). Probado en una copia con el anuncio de Aguaje: subir, arrastrar (imagen y
  texto), Deshacer y exportar a 720 (las imágenes salen en su lugar).
- Los subtítulos también se arrastran (`data-capa="sub:<bloque>"` en `subtitulos/estilos.jsx`, con su contenido como
  rectángulo). La casilla «Mover solo el subtítulo que arrastro» (se recuerda en el navegador) elige: apagada mueve
  todos (`subtitulos.altura` y el nuevo `subtitulos.lado`); prendida, solo ese (`lugaresSubtitulos[bloque]`, que manda
  sobre los de todos). Hay «Hacia los lados» y botones para volverlos a su lugar. Con «Una palabra gigante» el arrastre
  arranca desde el 30 %, su piso. Probado: arrastrar todos, uno solo y exportar (cada uno sale en su lugar).

### Omni Flash 1.2 por defecto (2026-11-13, PR pendiente)

- El modelo de video por defecto pasó de `google/gemini-omni-flash-1-1` a `google/gemini-omni-flash-1-2` (motor,
  catálogo de Ajustes › Modelos, UGC, podcast/entrevista, respaldos de Grok/PixVerse y el sketch). El 1.1 queda en
  `MODELOS_VIDEO` para los registros viejos.
- Lo que se aprovecha: cobra por segundo (720p 9 cr/s, 1080p 10; un clip de 10 s a 1080p = 100 cr, antes 126) y se
  pide el largo exacto redondeado al entero (antes los tramos 4/6/8/10); clips de 3 a 15 s (`duracionMaxConFinal: 10`
  con imagen inicial y final: tomas B y pasos de continuidad, que pasan de 4 a 3 s de mínimo); tomas habladas (H) y
  bloques UGC hasta 15 s (`DURACIONES_H` = 3..15); hasta 6 referencias (antes 7).
- `duracionPara`/`creditosClip` reciben `conFinal`; generar-videos, la estimación y continuidad lo pasan.
- No se tocó: el musical (sus tomas siguen hasta 10 s), la edición de video (`video_list`) ni el «Extend» de la 1.2
  (pendientes para «Rehacer»). Las skills dicen que hasta 10 s es lo probado y 15 s es posible.
- Pruebas: `RESOLUCION_VIDEO=720p node produccion/pruebas/probar-modelos.js` (220), `probar-estimar-costo.js`
  (175), `probar-integracion-kads.js` (7, también a 1080p) y `probar-imagen-ads.js` (173). Sin un anuncio real todavía.

### Editor: «Guardar» deja tu versión como la del anuncio (2026-11-13, PR pendiente)

- Botón «Guardar» junto a «Descargar video»: arma el video con los cambios (la misma exportación, completa a 1080p,
  `guardar: true`) y al terminar escribe `temp/<slug>/app/version-principal.json` ({ archivo, n, guardado }). No
  descarga nada. Si el último video armado ya tiene lo que se ve, solo lo marca (al instante).
- `lib/anuncios.js` (versionesDe): mientras ese archivo exista en output/, esa versión es la principal («Tu versión
  guardada»): la que muestran Anuncios, la entrega, el tablero y la producción. La entregada sigue como «Completa».
- `POST /api/anuncios/:slug/version-principal { archivo | null }` (null = vuelve la original; botón ↺ del editor).
- El indicador de autoguardado del editor dice «Cambios guardados». Probado en una copia: guardar (2 min a 1080p),
  volver al original, guardar de nuevo al instante y la entrega reproduciendo la guardada.

