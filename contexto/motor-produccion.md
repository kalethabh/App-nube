# Motor de producción

Dueño: `motor-produccion` (cuenta A) · Alcance: generar, montar, exportar, Producción, Progreso, Entrega y el Editor · Última revisión: 2026-12-15

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/motor-produccion/`.

## Estado actual

- **Proveedor:** kie.ai sigue para video y música. APIMart (decidido el 2026-12-12/13) pasa a fase futura por D-047: cobra aparte y no cabe en el presupuesto de costo cero. ElevenLabs sigue para voz.
- **En la nube (rama `ag/plataforma/nube-ola-1`, sin fusionar):**
  - T08: con `KADS_NUBE=1` y sin `.env`, el motor toma las claves del entorno (`produccion/config.js`). Sin archivo de evidencia; prueba nueva `probar-nube-sin-env.mjs`.
  - T14: marca de pago antes de cada imagen que cobra (`produccion/marca-pedido.js`, `kie-client.js`, `deploy/nube/motor.mjs`). Evidencia: `probar-marca-pedido` sin fallas.
  - T52: en la nube nada corre solo antes de su etapa; lo importado de la Mac queda en pausa hasta que el dueño lo mire. Evidencia en `masterplan/evidencia/T52.txt`.
- **Probado en simulación** (kie y ElevenLabs simulados): causas de fallo y reintentos, modelos parecidos tras fallos, «Terminar después», editar un anuncio, cantar un anuncio narrado, rescate de imágenes rechazadas, exportar por tramos (en Linux), audio del Editor (en Linux con Playwright).
- **Medido en Linux (no en la Mac):** exportar por tramos (anuncio de 38,6 s: primera vez 69 s, cambiar un texto 19 s, solo sonido 11 s) y audio con FFT.
- **Sin probar:** VideoToolbox en una Mac real, Windows, podcast/entrevista y continuidad exportados por tramos, transcripción real con ElevenLabs, Omni Flash 1.1 en real, un anuncio real con «Mi ChatGPT» para imágenes, la oferta de modelos parecidos con un fallo real, una censura real en un video exportado en la Mac.
- **Memoria en la nube:** el video llegó a 5,0 GB de pico con el motor de 8 GiB. Con 4 GB el kernel mató Chrome en el render y el render quedó colgado (medido en Linux, 2026-12-14).

## Cómo funciona

- **Generación (kie.ai):** `produccion/kie-client.js` (consultas con tiempo máximo de 30 s, descarga 5 min; `crearTarea` sin corte para no pagar dos veces), `produccion/catalogo-modelos.json` (`porPieza`: `omni`, `omni11`, `kling`, `grok15`, `pixverse`, `grok`), `produccion/generar-imagenes.js`, `generar-videos.js`, `estimar-costo.js`, `produccion/config.js` (clips en 1080p, `RESOLUCION_VIDEO=720p` vuelve a 720p).
- **Marca de pago (T14, T53):** `produccion/marca-pedido.js` guarda una marca antes de cada pedido que cobra. Si queda duda, la pieza va a «Por revisar» y no se repite sola. Solo en la nube (D-068).
- **Modelo por escena:** campo `modelo_video` en cada toma o B-roll; `cascadaDelTrabajo` (motor, `modelos-elegidos.js`) lo pone primero y sigue la cascada de Ajustes › Modelos. Por defecto Omni Flash 1.2 (cobra por segundo, clips de 3 a 15 s).
- **Fallos y modelos parecidos:** `produccion/fallos-modelos.js` anota cada pedido fallido en `video/fallos-modelos.json`; `app/server/lib/modelos-parecidos.js` ofrece 2 modelos con la diferencia de precio tras 2 fallos; `GET/POST /api/anuncios/:slug/modelos-parecidos` (`rutas/produccion.js`); pantalla en `pantallas/produccion/Lateral.jsx`. El sí del usuario solo escribe `modelo_video`; no cobra hasta «Continuar». `procesos.clasificarFallo` ignora las frases fijas del motor.
- **Rescate de imágenes rechazadas:** `lib/rechazo-imagen.js` y `rescatarRechazadas` en `conductor.correr` reescriben la imagen y repiten hasta 4 veces (`ANUNCIOS_SIN_RESCATE_CONTENIDO=1` lo apaga); en anuncios de imagen, `familias/imagen-ads.js` hasta 3.
- **Imágenes con ChatGPT:** `lib/motor-imagenes.js` (config `motorImagenesVideo`, por defecto `kie`). En la nube, las imágenes de las etapas 2 y 3 son de ChatGPT del dueño (D-070); kie entra en la etapa 4.
- **Nube (T52):** `app/server/lib/tareas-automaticas.js` (nuevo) y `conductor.js` no arrancan trabajos automáticos antes de la etapa abierta; lo importado queda esperando al dueño.
- **Editar, cantar, después:** `editarAnuncio` en `anuncios-nuevos.js` (POST `/api/anuncios/:slug/editar`); `lib/cambiar-audio.js` + `familias/cambiar-audio.js` (narrado pasa a cantado en una copia con los mismos clips); `lib/para-despues.js` (`temp/<slug>/app/despues.json`).
- **Editor:** `app/src/pantallas/editor/` (`index.jsx`, `PanelAudio.jsx`, `LineaDeTiempo.jsx`, `PincelCensura.jsx`, `HerramientasLienzo.jsx`, `cortes.js`), modelo en `remotion/src/edicion/capas.mjs`, servidor en `rutas/editor.js`, `rutas/editar-ia.js`, `lib/seguir-zona.js`. Censuras, volumen por tramo y clip, audios propios, congelar, fundido, encuadre por pieza.
- **Exportar:** `produccion/exportar-edicion.js` y `exportar-tramos.js`: tramos de 120 cuadros con huella en `temp/<slug>/app/exportes/.tramos/`; solo se rehace lo que cambió; `EXPORTAR_SIN_TRAMOS=1` fuerza el export entero. Si hay una exportación limpia con la misma huella, se reutiliza. En Mac usa VideoToolbox.
- **Guardar versión:** «Guardar» escribe `temp/<slug>/app/version-principal.json`; esa versión es la principal en Anuncios, entrega y tablero. Eliminar mueve el anuncio a `temp/_descartados/` (`lib/papelera.js`).

## Decisiones vigentes

- Nunca se genera nada que cobre sin mostrar el costo y recibir un sí. Cambiar de modelo tras fallos no cobra: solo al «Continuar».
- En la nube, la marca de pago y «Por revisar» valen solo allí (D-068); la Mac y las copias instaladas siguen como hoy.
- Lo que venga a medias de la Mac queda en pausa en la nube hasta que el dueño lo revise (D-066).
- Las imágenes de las etapas 2 y 3 salen del ChatGPT del dueño; kie entra en la etapa 4 (D-070).
- APIMart queda en fase futura (D-047). Kads en la nube se hace con lo ya pagado (D-045).
- 2026-12-02 (usuario): Omni Flash 1.1 entra a `porPieza` como `omni11` para tener 2 opciones tras fallos.
- 2026-11-16 (usuario): si ChatGPT llega a su límite en imágenes de videos, seguir con kie para no frenar.
- 2026-11-13: Omni Flash 1.2 es el modelo de video por defecto; el musical sigue hasta 10 s.
- 2026-11-21: imágenes rechazadas por política se reescriben solas (hasta 4 vueltas).
- 2026-11-17: el Editor no muestra avisos de «Deshacer» al borrar; se usa Cmd/Ctrl+Z.
- Las caídas de calidad (cara que cambia, producto doble) son de `video-creativo`, no del motor: no se inventan prompts nuevos (regla 2).

## Pendientes

1. **Plano de la nube:** T27 (un video a la vez, sin quedarse colgado), T28 y T29 (marca de pago también para la voz y la música), T30 (ver y resolver tomas de video «Por revisar»), T37 (manifiestos que no quedan a medias), T41 (Remotion y dependencias sin avisos graves). Quien: `motor-produccion`.
2. **Memoria del motor:** que el armado lea el límite real del contenedor y que un render que pierde Chrome falle y reintente; repetir la prueba con 4 GB antes de bajar el tamaño (`plataforma`, luego `motor-produccion`).
3. Antes de la etapa 4: pasar a procesos aparte o con tope de 1 minuto los trabajos que frenan la app (`oficina-chat.js`, `ganchos.js`, `clonar.js`, `material-propio.js`); y que pedir una pieza en el Editor no libere el anuncio sin preguntar (`masterplan/backlog.md`).
4. Probar en la Mac con un fallo real la oferta de modelos parecidos (hoy solo en la tarjeta «Se trabó» de Producción).
5. Probar en una Mac real la exportación por tramos con VideoToolbox, y exportar por tramos podcast, entrevista y continuidad.
6. Probar una transcripción real con ElevenLabs y un anuncio real con «Mi ChatGPT».
7. Editar solo la voz hablada (mismo texto) y solo la música, por la vía de «Cambiar solo el audio».
8. «ChatGPT no quiso hacer esta imagen» (HTTP 400) se reintenta 3 veces antes de pasar a kie; y `estrategia` se detiene si la IA escribe más de 4 beneficios (`imagenes`).
9. Límites conocidos del Editor: un texto que sigue dos apariciones lejanas solo se alarga en los bordes del conjunto; el pincel de censura pierde zonas con acercamientos fuertes u objetos que salen y vuelven.

## Cómo probar

Todo en modo prueba, sin gastar:

- `node app/herramientas/probar-nube-sin-env.mjs` (T08) y `probar-marca-pedido.mjs` (T14).
- `node app/herramientas/probar-automaticas-nube.mjs` (T52).
- `node app/herramientas/probar-causas-fallo.mjs`
- `node produccion/pruebas/probar-modelos-parecidos.js`
- `RESOLUCION_VIDEO=720p node produccion/pruebas/probar-modelos.js`
- `node produccion/pruebas/probar-estimar-costo.js` y `probar-integracion-kads.js`
- `node app/herramientas/probar-exportar-tramos.mjs`, `probar-editar.mjs`, `probar-despues.mjs`
- `node produccion/pruebas/probar-imagenes-chatgpt.js`
- Prueba de humo: `HUMO_FORZAR=1 prueba-humo.mjs` (`HUMO_POLITICA=1` para el rescate de imágenes; `HUMO_SIN_ANUNCIO=1` sin anuncio).
- Interfaz: `cd app && npx vite build`. Correr las pruebas con interfaz desde una copia fuera de carpetas ocultas (`.claude/worktrees`).

## Historial

- `contexto/historial/motor-produccion/2026-12.md`: T08, T14 y T52 (2026-12-15).
- `contexto/historial/motor-produccion/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
