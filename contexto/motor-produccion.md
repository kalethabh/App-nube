# Motor de producción

Dueño: `motor-produccion` (cuenta A) · Alcance: generar, montar, exportar, Producción, Progreso, Entrega y el Editor · Última revisión: 2026-12-14

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/motor-produccion/`.

## Estado actual

- **Cambio de proveedor decidido, sin implementar (2026-12-12/13):** APIMart reemplaza a kie.ai para imágenes, video y música. Todo lo de abajo que dice «kie» sigue siendo lo que corre hoy.
- **Probado en simulación** (kie y ElevenLabs simulados; nada de esto se vio en la Mac con proveedores reales): causas de fallo y reintentos (2026-12-03), modelos parecidos tras fallos (2026-12-02), «Terminar después», editar un anuncio, cantar un anuncio narrado, rescate de imágenes rechazadas, exportar por tramos (en Linux), audio del Editor (en Linux con Playwright).
- **Probado con medición real en Linux (no en la Mac):** exportar por tramos (anuncio de 38,6 s: primera vez 69 s, cambiar un texto 19 s, solo sonido 11 s) y audio con FFT.
- **Sin probar:** VideoToolbox en una Mac real, Windows, podcast/entrevista y continuidad exportados por tramos, transcripción real con ElevenLabs, Omni Flash 1.1 en real (último uso real 2026-11-13), un anuncio real con «Mi ChatGPT» para imágenes, la oferta de modelos parecidos con un fallo real, una censura real en un video exportado en la Mac.
- Pruebas que pasaban al 2026-12-03: `probar-modelos.js` 1075/1075, `probar-modelos-parecidos.js` 12/12, `probar-causas-fallo.mjs` 4/4, `probar-integracion-kads.js` 7/7, `probar-estimar-costo.js` 175/175.

## Cómo funciona

- **Generación (kie.ai):** `produccion/kie-client.js` (consultas con tiempo máximo de 30 s, descarga 5 min; `crearTarea` sin corte para no pagar dos veces), `produccion/catalogo-modelos.json` (`porPieza`: `omni`, `omni11`, `kling`, `grok15`, `pixverse`, `grok`), `produccion/generar-imagenes.js`, `generar-videos.js`, `estimar-costo.js`, `produccion/config.js` (clips en 1080p, `RESOLUCION_VIDEO=720p` vuelve a 720p).
- **Modelo por escena:** campo `modelo_video` en cada toma o B-roll; `cascadaDelTrabajo` (motor, `modelos-elegidos.js`) lo pone primero, y sigue la cascada de Ajustes › Modelos. Por defecto Omni Flash 1.2 (cobra por segundo, clips de 3 a 15 s).
- **Fallos y modelos parecidos:** `produccion/fallos-modelos.js` anota cada pedido fallido en `video/fallos-modelos.json`; `app/server/lib/modelos-parecidos.js` ofrece 2 modelos con la diferencia de precio tras 2 fallos; `GET/POST /api/anuncios/:slug/modelos-parecidos` (`rutas/produccion.js`); pantalla en `pantallas/produccion/Lateral.jsx`. El sí del usuario solo escribe `modelo_video`; no cobra hasta «Continuar». `procesos.clasificarFallo` ignora las frases fijas del motor.
- **Rescate de imágenes rechazadas:** `lib/rechazo-imagen.js` y `rescatarRechazadas` en `conductor.correr` reescriben la imagen y repiten hasta 4 veces (`ANUNCIOS_SIN_RESCATE_CONTENIDO=1` lo apaga); en anuncios de imagen, `familias/imagen-ads.js` hasta 3.
- **Imágenes con ChatGPT:** `lib/motor-imagenes.js` (config `motorImagenesVideo`, por defecto `kie`); si se acaba el uso de ChatGPT sigue con kie (se cobra).
- **Editar, cantar, después:** `editarAnuncio` en `anuncios-nuevos.js` (POST `/api/anuncios/:slug/editar`); `lib/cambiar-audio.js` + `familias/cambiar-audio.js` (narrado pasa a cantado en una copia con los mismos clips); `lib/para-despues.js` (`temp/<slug>/app/despues.json`).
- **Editor:** `app/src/pantallas/editor/` (`index.jsx`, `PanelAudio.jsx`, `LineaDeTiempo.jsx`, `PincelCensura.jsx`, `HerramientasLienzo.jsx`, `cortes.js`), modelo en `remotion/src/edicion/capas.mjs`, servidor en `rutas/editor.js`, `rutas/editar-ia.js`, `lib/seguir-zona.js`. Censuras, volumen por tramo y clip, audios propios, congelar, fundido, encuadre por pieza.
- **Exportar:** `produccion/exportar-edicion.js` y `exportar-tramos.js`: tramos de 120 cuadros con huella en `temp/<slug>/app/exportes/.tramos/`; solo se rehace lo que cambió; `EXPORTAR_SIN_TRAMOS=1` fuerza el export entero. Si hay una exportación limpia con la misma huella, se reutiliza. En Mac usa VideoToolbox.
- **Guardar versión:** «Guardar» escribe `temp/<slug>/app/version-principal.json`; esa versión es la principal en Anuncios, entrega y tablero. Eliminar mueve el anuncio a `temp/_descartados/` (`lib/papelera.js`).

## Decisiones vigentes

- 2026-12-12/13 (usuario): APIMart reemplaza a kie.ai. Kads pasa a la nube (Vercel + Supabase) por etapas; ver `contexto/plataforma.md`.
- Nunca se genera nada que cobre sin mostrar el costo y recibir un sí. Cambiar de modelo tras fallos no cobra: solo al «Continuar».
- 2026-12-02 (usuario): Omni Flash 1.1 entra a `porPieza` como `omni11` para tener 2 opciones tras fallos.
- 2026-11-16 (usuario): si ChatGPT llega a su límite en imágenes de videos, seguir con kie para no frenar.
- 2026-11-13: Omni Flash 1.2 es el modelo de video por defecto; el musical sigue hasta 10 s.
- 2026-11-21: imágenes rechazadas por política se reescriben solas (hasta 4 vueltas).
- 2026-11-17: el Editor no muestra avisos de «Deshacer» al borrar; se usa Cmd/Ctrl+Z.
- Las caídas de calidad (cara que cambia, producto doble) son de `video-creativo`, no del motor: no se inventan prompts nuevos (regla 2).

## Pendientes

1. **`motor-produccion`:** cliente de APIMart que reemplace `produccion/kie-client.js` y revisión de `produccion/catalogo-modelos.json` (precios, modelos y duraciones de APIMart). Decisión del usuario, aún sin implementar.
2. **`motor-produccion`:** probar en la Mac con un fallo real la oferta de modelos parecidos (hoy solo en la tarjeta «Se trabó» de Producción; no sale en la Oficina ni en el Editor).
3. **`motor-produccion`:** probar en una Mac real la exportación por tramos con VideoToolbox.
4. **`motor-produccion`:** exportar por tramos podcast, entrevista y continuidad (la cuenta está, sin prueba de punta a punta).
5. **`imagenes`:** «ChatGPT no quiso hacer esta imagen» (HTTP 400) se reintenta 3 veces antes de pasar a kie; y `estrategia` se detiene si la IA escribe más de 4 beneficios.
6. **`motor-produccion`:** editar solo la voz hablada (mismo texto) y solo la música, por la misma vía de «Cambiar solo el audio».
7. **`motor-produccion`:** dos fallas viejas de la prueba de humo de Anuncios de imagen («nada se rehace solo…» y «Copiar prompt…»); estado actual sin verificar.
8. **`motor-produccion`:** probar una transcripción real con ElevenLabs y un anuncio real con «Mi ChatGPT».
9. **`motor-produccion`:** un texto que sigue dos apariciones lejanas solo se alarga en los bordes del conjunto (límite conocido).
10. **`motor-produccion`:** seguir zonas con acercamientos fuertes u objetos que salen y vuelven (límite conocido del pincel de censura).

## Cómo probar

Todo en modo prueba, sin gastar:
- `node app/herramientas/probar-causas-fallo.mjs`
- `node produccion/pruebas/probar-modelos-parecidos.js`
- `RESOLUCION_VIDEO=720p node produccion/pruebas/probar-modelos.js`
- `node produccion/pruebas/probar-estimar-costo.js` y `probar-integracion-kads.js`
- `node app/herramientas/probar-exportar-tramos.mjs`, `probar-editar.mjs`, `probar-despues.mjs`
- `node produccion/pruebas/probar-imagenes-chatgpt.js`
- Prueba de humo: `HUMO_FORZAR=1 prueba-humo.mjs` (`HUMO_POLITICA=1` para el rescate de imágenes; `HUMO_SIN_ANUNCIO=1` sin anuncio).
- Interfaz: `cd app && npx vite build`. Correr las pruebas con interfaz desde una copia fuera de carpetas ocultas (`.claude/worktrees`).

## Historial

- `contexto/historial/motor-produccion/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
