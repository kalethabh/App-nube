# Oficina en torre · paso 1 en 3D real (propuestas, sin construir en la app)

Dos variantes en Three.js (el mismo motor de la Oficina de hoy), con la estructura que se conserva de las propuestas
planas: un piso por departamento (de abajo arriba: Anuncios de video, Anuncios de imagen, Investigación de mercado,
Landing pages, Embudos de WhatsApp, Análisis y optimización, Coordinación con Valentina), el lobby donde entran los
encargos, el ascensor, el chat del piso y el flujo guion → plan → imágenes → producción → edición → revisión.

- `vidrio/`: torre de vidrio moderna (losas grafito, vidrio con reflejos, borde de neón lima en cada losa, ascensor de vidrio).
- `industrial/`: torre industrial de concreto con textura, vigas, ladrillo al fondo, tubos de neón lima y ascensor de jaula de acero.

Cada carpeta tiene `torre.html` (se abre sola en el navegador y se recorre), `recorrido.mp4` (22 s: torre entera →
encargo subiendo por el ascensor como cápsula de luz → entrar al piso → un personaje trabajando de cerca) y capturas
`torre|piso|personaje-oscuro|claro.jpg`.

## Qué es de verdad y qué es de prueba

- Los pisos, los agentes (nombres, roles, puestos), los trabajos terminados, las portadas, los contadores y el chat salen
  de `GET /api/oficina` y `/api/oficina/chat` de la app en modo prueba (instantánea guardada dentro de cada `torre.html`).
- En modo prueba no hay nada produciéndose, así que encima va un **escenario de prueba** (`diseno/herramientas/torre3d/escenario.js`)
  que se repite cada 36 s: un clip de video que avanza «Clip N de 6», un lote de 8 imágenes, una investigación, un embudo,
  la landing que recibe un encargo y un costo de US$4,20 esperando tu «Dale» en Coordinación. La página no sabe nada del
  escenario: lee la misma forma que devuelve la app, así que en el paso 2 funciona igual con trabajos reales.
- Un agente trabaja (manos en el puesto, pantalla encendida con miniatura, paso y %) solo si su trabajo está en marcha; si
  no, se queda quieto y su pantalla dice «Esperando un encargo». El revisor camina entre puestos. El piso que te necesita
  (o donde algo falló) parpadea en rojo; al tocarlo se abre la decisión. Al terminar un trabajo salen partículas y el
  personaje celebra.

## Abrirla conectada a la app en vivo

`node diseno/herramientas/servir-torre3d.mjs --app http://127.0.0.1:4455 [--escenario]` y abrir
`http://127.0.0.1:4480/vidrio` o `/industrial` (lee la app cada 3 s; con `--escenario` le pone encima los trabajos de prueba).

## Calidad automática

Al abrir, la página mira la tarjeta gráfica: sin aceleración (o con una muy básica) arranca en **baja** (sin sombras, sin
brillo, menos edificios y partículas, pantalla a resolución 1x); en portátiles con gráficos integrados, **media**; si no,
**alta**. Si durante 3 s va a menos de 28 cuadros por segundo, baja un nivel sola. El botón «Calidad» la cambia a mano.
URL: `?calidad=alta|media|baja`, `?tema=claro`, `#piso=video`, `#personaje=video`.

## Rehacer

`node diseno/herramientas/armar-torre3d.mjs --api http://127.0.0.1:<puerto de la app en modo prueba>` y
`node diseno/herramientas/grabar-torre3d.cjs [vidrio|industrial]` (el video se arma cuadro a cuadro con ffmpeg).
