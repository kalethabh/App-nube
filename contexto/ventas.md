# Ventas

Dueño: `ventas` (cuenta A) · Alcance: Landings, Embudo de WhatsApp, Shopify y Telegram (el S.E.P está en `contexto/sep.md`) · Última revisión: 2026-12-14

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/ventas/`.

## Estado actual

Todo se probó en modo prueba (`ANUNCIOS_MODO_PRUEBA=1`, IA, ChatGPT, Shopify, Meta y Telegram simulados). Nada se ha visto con servicios reales en la Mac.

- **Landings, dos pestañas** («Clonar tal cual» y «Plantilla ganadora», 2026-12-05d/06). Probado en simulación: formulario (producto, precios 1/2/3 unidades, URL al clonar), textos por grupos en paralelo con revisor, imágenes a la vez, panel «Cómo va tu landing», WhatsApp por país de Ajustes › Ventas, fin de oferta a 7 días editable. Sin probar en la Mac: tiempos y frases reales de los agentes, Shopify real, clonada con tienda real, falla de un grupo y «Reintentar» (solo leído en el código).
- **Plantilla del Reto de eCom Society** (PR #345, 29 bloques, con Shopify de 4 pasos): probada en simulación, sin ChatGPT ni Shopify reales.
- **Plantilla de copy** (6 secciones, 2026-12-03): lista; espera que la cuenta B deje `temp/_productos/<id>/copy/paquete.json`. Las investigaciones viejas salen con «[falta dato: tiempo]».
- **Clonar para producto, plantilla propia y SCION**: probado en simulación; la red de la nube bloquea SCION, no se hizo con el sitio real.
- **Embudo de WhatsApp**: imágenes de 5 secciones y avatares (PR #201, #202, #204, #205, probado en simulación), conversación escrita por IA y exportable (TXT, JSON, CSV), y fotos y videos de la landing repartidos en la conversación. Sin probar: generación real de imágenes, IA real eligiendo medios, importar en una herramienta de WhatsApp real.
- **Shopify** (varias tiendas, cuentas, países, copiar entre tiendas, «Con mi cuenta»): probado con CLI y API simulados; nunca contra una tienda real.
- **Telegram**: bot probado con Telegram simulado.
- **Landings con personas, Google y acceso por secciones** (PR #243, 2026-11-27l): AMUNA y CEN con fotos de personas ilustrativas; hoy ocultas en la pantalla.

## Cómo funciona

- `app/server/lib/landings/index.js`: crear, clonar, adaptar, `crearRapida`, `crearConReto`, `accionReto`, `carruselAlEmbudo`. Landing en `temp/_landings/<id>/`.
- `app/server/lib/landings/plantilla-reto.js`: llena `datos.json` del Reto y corre `armar.py` y `exportar_galeria.py`. Skill de terceros en `.claude/skills/_externo/ecom-society/` (fuera del paquete público).
- `app/server/lib/landings/shopify-reto.js`: paso 4, producto activo y tema nuevo sin publicar. Publicar solo con `confirmo: true`.
- `app/server/lib/landings/copy-reto.js`: revisa el copy del Reto (aparte de `lib/copy`, que es de la cuenta B).
- `app/server/lib/landings/ajustes-ventas.js`: Ajustes › Ventas (recaudo 3 %, devoluciones 20 %, margen mínimo 60 %, WhatsApp por país, tasa de entrega por producto). Datos en `mis_archivos/ventas/ajustes.json`.
- `app/server/lib/landings/como-va.js`: panel «Cómo va tu landing».
- `app/server/lib/landings/plantilla-copy.js`: plantilla de 6 secciones; lee `paquete.json` del cerebro de copy.
- `app/server/lib/landings/mis-plantillas.js`, `textos-js.js`, `plantillas/amuna/`, `plantillas/cen/`: plantillas propias, textos en JavaScript, AMUNA y CEN.
- `app/server/lib/landings/medios.js`, `carrusel.js`: fotos y videos de la landing para el Embudo.
- `app/server/lib/embudo/` (`conversacion.js`, `medios.js`, `landing.js`, `textos.js`, `avatares.js`, `direccion.js`) y `app/produccion/generar-embudo.js`: Embudo. Pantallas en `app/src/pantallas/embudo/` y `app/src/pantallas/landings/` (`Rapida.jsx`, `Reto.jsx`).
- `app/server/lib/shopify/` (`tiendas.js`, `api.js`, `trabajos.js`): tiendas en `.env.shopify.json` (nunca sale por la API).
- `app/server/lib/telegram.js`: bot propio con estado en `temp/_telegram/config.json`.
- **Prototipo aparte `kads-landings`** (2026-12-12/13): vive en la Mac de Kaleth, `~/Proyectos/kads-landings`, fuera de este repositorio. Es el prototipo de Landings para la nube: Claude escribe textos, `ANALISIS-IMAGENES.md` y el encargo; Codex genera las imágenes con la cuenta de ChatGPT de Kaleth en tandas de 5, con revisión independiente; un script arma el HTML. Su método, con las correcciones de Kaleth hechas reglas, está en `kads-landings/docs/METODO-LANDINGS.md`. Plantillas usadas: Biora y SCION; la primera imagen de la galería de toda landing sigue la estructura de la de Biora.

- **Aislamiento (2026-12-14):** toda landing se sirve con CSP `sandbox` (`rutas/landings.js`), sin acceso a la app. Al clonar, la página ajena se abre con `htmlArmadoAislado` (`navegador.js`): nunca por `file://`. La velocidad se mide sin consola (`medir.js`).

## Decisiones vigentes

- (2026-12-14) No agregar `allow-same-origin` a las landings ni abrir HTML ajeno como archivo local. Dentro del aislamiento `localStorage` no funciona: una clonada que lo use sin protegerse puede fallar en la vista previa.

- (2026-12-06) WhatsApp siempre de Ajustes › Ventas según el país de la ficha (Ecuador USD, Guatemala GTQ, si no Colombia COP); sin número, la landing sale sin botón y se avisa. Fin de oferta 7 días. La moneda de la landing sigue en COP.
- (2026-12-05d) Solo dos pestañas en Landings; lo viejo queda oculto con `ANTIGUAS = false`. Meta de 10 minutos. Shopify solo cuando Kaleth lo pida; publicar solo con «publícalo».
- (2026-12-05c) Margen sobre lo que de verdad se cobra (con devoluciones, recaudo, costo y envío); avisa si baja del mínimo, no frena.
- (2026-12-05, PR #345) El diseño del Reto sale siempre de sus archivos sin editarlos; la app solo llena `datos.json`. Títulos en 28 letras, sin promesas de salud. Reseñas y videos de muestra marcados y se quitan con un botón.
- (2026-11-27l, PR #243) Las reseñas, nombres y avales no se inventan: solo reseñas reales; las fotos de personas se marcan como escena ilustrativa.
- (2026-11-24n, PR #202, prevalece sobre 24m) Embudo: Hero 9:16 y las demás 4:5; hasta 2 motores a la vez; avatar solo en el Hero; correcciones debajo de la imagen.
- (2026-11-24p, PR #204) «Fondo liso» es del color del producto, no blanco; títulos en MAYÚSCULAS y subtítulos en minúsculas.
- (2026-12-01) El Embudo usa todas las fotos y videos de la landing terminada, sin generar ni pagar. La conversación no se escribe sola (usa la IA de Kaleth).
- (2026-12-01a) Conversación de WhatsApp exportable; no hay conexión directa ni se envían mensajes.
- Nada que cobre sin mostrar costo y esperar un sí (regla general de la app).

## Pendientes

1. Kaleth: ver el panel «Cómo va tu landing» y medir el tiempo real de una landing en la Mac (agentes y ChatGPT reales).
2. Kaleth y `ventas`: probar el paso 4 de Shopify del Reto y la clonada con una tienda real.
3. `ventas` (cuando la app esté en la nube): pasar el flujo de `kads-landings` a la sección Landings. La meta de una landing en 20 minutos solo se alcanza por API (APIMart); con la cuenta personal de ChatGPT salen unas 11 a 12 imágenes por hora.
4. Cuenta B (`copy`): dejar `paquete.json` del cerebro de copy; después rehacer las investigaciones con el método nuevo (con tiempos).
5. `ventas`: la moneda de la landing debería seguir al país (hoy COP aunque el WhatsApp sea de Ecuador o Guatemala).
6. `ventas`: «Reintentar» tras un fallo en «cambios» del paso 3 rehace el copy sin el pedido (observación de qa del PR #345).
7. `ventas`: publicar la conversación en iComfly con aprobación y bajar todos los medios en un ZIP.
8. `ventas`: probar con SCION real y una plantilla HTML real de Kaleth (la nube no llega a ese sitio).
9. `ventas`: probar Telegram real y el Embudo con generaciones reales.

## Cómo probar

Todas con `ANUNCIOS_MODO_PRUEBA=1`, una por una (en paralelo se pisan `temp/`):

- `node app/herramientas/probar-landings-rapidas.mjs` (52/52 el 2026-12-06; `RAPIDAS_AGUAJE=1`, `RAPIDAS_CAPTURAS=<carpeta>`)
- `node app/herramientas/probar-landings-reto.mjs` (68/68), `probar-landings.mjs` (109/109), `probar-plantillas-landing.mjs` (49/49), `probar-plantilla-copy.mjs` (10/10)
- `probar-embudo.mjs` (59/59), `probar-embudo-conversacion.mjs` (20/20), `probar-embudo-landing.mjs` (23/23), `probar-embudo-medios.mjs` (25/25)
- `probar-shopify.mjs` (58/58), `probar-telegram.mjs` (12/12)
- `probar-clonar-aislado.mjs`, `probar-medir-landing.mjs`
- Build de Vite sin errores.

Fallos conocidos del equipo de pruebas: Python 3.9.6 fuera del rango 3.10–3.13 y FFmpeg sin `libwebp`.

## Historial

- `contexto/historial/ventas/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
