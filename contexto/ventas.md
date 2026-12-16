# Ventas

Dueño: `ventas` (cuenta A) · Alcance: Landings, Embudo de WhatsApp, Shopify y Telegram (el S.E.P está en `contexto/sep.md`) · Última revisión: 2026-12-15

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/ventas/`.

## Estado actual

Todo se probó en modo prueba (`ANUNCIOS_MODO_PRUEBA=1`, IA, ChatGPT, Shopify, Meta y Telegram simulados). Nada se ha visto con servicios reales en la Mac.

- **Descargas de páginas ajenas (T03 y T17, rama `ag/plataforma/nube-ola-1`, sin fusionar):** un solo cliente de descarga (`app/server/lib/descarga-segura.js`). Resuelve el nombre, rechaza direcciones privadas, locales y de metadatos (IPv4 e IPv6), repite la revisión en cada redirección y reemplaza el filtro de `productos.js`. T17 lo aplica a imágenes y tiendas. Evidencia: T03 76 bien, 0 mal; T17 52 bien, 0 mal.
- **Páginas ajenas en un navegador protegido (T13, misma rama):** Chrome corre sin `--no-sandbox`, con la red pasando por un proxy local (`landings/proxy-navegador.js`) que usa la descarga segura, también en redirecciones, scripts y subrecursos. Si la nube no admite la protección, clonar responde 409 `FUNCION_CERRADA_EN_NUBE` sin abrir nada. Evidencia: 49 bien, 0 mal.
- **Excepción temporal a PRE-009 (D-063):** las capturas de landings en la Mac usan el lanzador de Remotion, como hoy; en la nube quedan apagadas si la landing trae programas.
- **Landings, dos pestañas** («Clonar tal cual» y «Plantilla ganadora»). Probado en simulación: formulario, textos por grupos con revisor, imágenes a la vez, panel «Cómo va tu landing», WhatsApp por país, fin de oferta a 7 días. Sin probar en la Mac: tiempos reales de los agentes, Shopify real, clonada con tienda real, «Reintentar».
- **Plantilla del Reto de eCom Society** (PR #345, 29 bloques, con Shopify de 4 pasos): probada en simulación, sin ChatGPT ni Shopify reales.
- **Plantilla de copy** (6 secciones, 2026-12-03): lista; espera que la cuenta B deje `temp/_productos/<id>/copy/paquete.json`. Las investigaciones viejas salen con «[falta dato: tiempo]».
- **Clonar para producto, plantilla propia y SCION:** probado en simulación; la red de la nube bloquea SCION, no se hizo con el sitio real.
- **Embudo de WhatsApp:** imágenes de 5 secciones y avatares (PR #201, #202, #204, #205, probado en simulación), conversación escrita por IA y exportable (TXT, JSON, CSV), y fotos y videos de la landing repartidos en la conversación. Sin probar: generación real de imágenes, IA real eligiendo medios, importar en una herramienta de WhatsApp real.
- **Shopify** (varias tiendas, cuentas, países, copiar entre tiendas): probado con CLI y API simulados; nunca contra una tienda real. **Telegram:** bot probado con Telegram simulado.
- **Landings con personas, Google y acceso por secciones** (PR #243, 2026-11-27l): AMUNA y CEN con fotos de personas ilustrativas; hoy ocultas en la pantalla.

## Cómo funciona

- `app/server/lib/descarga-segura.js`: el único cliente de descarga de direcciones escritas por personas (T03, T17).
- `app/server/lib/landings/navegador.js`, `proxy-navegador.js`, `medir.js`, `capturas.js`: navegador protegido y medición (T13).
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
- **Prototipo aparte `kads-landings`** (fuera de este repositorio, en la Mac del dueño): método de Landings para la nube; ver `docs/METODO-LANDINGS.md` de ese proyecto.
- **Aislamiento (2026-12-14):** toda landing se sirve con CSP `sandbox` (`rutas/landings.js`), sin acceso a la app. Al clonar, la página ajena se abre con `htmlArmadoAislado` (`navegador.js`): nunca por `file://`.

## Decisiones vigentes

- (2026-12-14) No agregar `allow-same-origin` a las landings ni abrir HTML ajeno como archivo local. Dentro del aislamiento `localStorage` no funciona: una clonada que lo use sin protegerse puede fallar en la vista previa.
- (D-055) El embudo va en la etapa 5 del plano: no está pegado a la landing, es otra sección con su propio generador de pago. Publicar en Shopify también.
- (D-069) Publicar en Shopify desde una landing es función de la etapa 5 también en el servidor.
- (D-060) Los medios de ganadores y de la biblioteca de Meta pasan a T33, antes de la etapa 5: sirven video por partes y su sección abre al final.
- (D-042, D-065) En la nube, la IA de textos dentro de estas secciones es solo del dueño; el equipo ve y edita.
- (2026-12-06) WhatsApp siempre de Ajustes › Ventas según el país de la ficha (Ecuador USD, Guatemala GTQ, si no Colombia COP); sin número, la landing sale sin botón y se avisa. Fin de oferta 7 días. La moneda de la landing sigue en COP.
- (2026-12-05d) Solo dos pestañas en Landings; lo viejo queda oculto con `ANTIGUAS = false`. Meta de 10 minutos. Shopify solo cuando el usuario lo pida; publicar solo con «publícalo».
- (2026-12-05c) Margen sobre lo que de verdad se cobra (con devoluciones, recaudo, costo y envío); avisa si baja del mínimo, no frena.
- (2026-12-05, PR #345) El diseño del Reto sale siempre de sus archivos sin editarlos; la app solo llena `datos.json`. Títulos en 28 letras, sin promesas de salud. Reseñas y videos de muestra marcados y se quitan con un botón.
- (2026-11-27l, PR #243) Las reseñas, nombres y avales no se inventan: solo reseñas reales; las fotos de personas se marcan como escena ilustrativa.
- (2026-11-24n y p, PR #202 y #204) Embudo: Hero 9:16 y las demás 4:5; hasta 2 motores a la vez; «Fondo liso» del color del producto; títulos en MAYÚSCULAS.
- (2026-12-01) El Embudo usa todas las fotos y videos de la landing terminada, sin generar ni pagar. La conversación no se escribe sola (usa la IA del dueño).
- (2026-12-01a) Conversación de WhatsApp exportable; no hay conexión directa ni se envían mensajes.

## Pendientes

1. El dueño: ver el panel «Cómo va tu landing» y medir el tiempo real de una landing en la Mac (agentes y ChatGPT reales).
2. Etapa 3 del plano (T26): una landing real en la nube, con el dueño y `plataforma`.
3. Dueño y `ventas`: probar el paso 4 de Shopify del Reto y la clonada con una tienda real.
4. `ventas` (cuando la app esté en la nube): pasar el flujo de `kads-landings` a Landings. Con la cuenta personal de ChatGPT salen 11 a 12 imágenes por hora.
5. Cuenta B (`copy`): dejar `paquete.json` del cerebro de copy; después rehacer las investigaciones con el método nuevo (con tiempos).
6. `ventas`: la moneda de la landing debería seguir al país (hoy COP aunque el WhatsApp sea de Ecuador o Guatemala).
7. `ventas`: «Reintentar» tras un fallo en «cambios» del paso 3 rehace el copy sin el pedido.
8. `ventas`: publicar la conversación en iComfly con aprobación y bajar todos los medios en un ZIP.
9. `ventas`: probar con SCION real y una plantilla HTML real del dueño (la nube no llega a ese sitio).
10. `ventas`: probar Telegram real y el Embudo con generaciones reales.
11. Plano de la nube: T33 (descargas seguras en ganadores, conector y S.E.P; quien: `plataforma`). Tiendas que solo aceptan un navegador real ya no se clonan: reconsiderar con el proxy de T13.

## Cómo probar

Todas con `ANUNCIOS_MODO_PRUEBA=1`, una por una (en paralelo se pisan `temp/`):

- `node app/herramientas/probar-descarga-segura.mjs` y `probar-descargas-restantes.mjs` (T03, T17)
- `node app/herramientas/probar-navegador-protegido.mjs` (T13)
- `node app/herramientas/probar-landings-rapidas.mjs` (52/52 el 2026-12-06; `RAPIDAS_AGUAJE=1`, `RAPIDAS_CAPTURAS=<carpeta>`)
- `node app/herramientas/probar-landings-reto.mjs` (68/68), `probar-landings.mjs` (109/109), `probar-plantillas-landing.mjs` (49/49), `probar-plantilla-copy.mjs` (10/10)
- `probar-embudo.mjs` (59/59), `probar-embudo-conversacion.mjs` (20/20), `probar-embudo-landing.mjs` (23/23), `probar-embudo-medios.mjs` (25/25)
- `probar-shopify.mjs` (58/58), `probar-telegram.mjs` (12/12)
- `probar-clonar-aislado.mjs`, `probar-medir-landing.mjs`
- Build de Vite sin errores.

Fallos conocidos del equipo de pruebas: Python 3.9.6 fuera del rango 3.10–3.13 y FFmpeg sin `libwebp`.

## Historial

- `contexto/historial/ventas/2026-12.md`: T03, T13 y T17 (2026-12-15).
- `contexto/historial/ventas/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
