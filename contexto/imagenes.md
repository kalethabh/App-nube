# Imágenes

Dueño: `imagenes` (cuenta A) · Alcance: Anuncios de imagen, plantillas, Chat de imágenes e Inspiración · Última revisión: 2026-12-15

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/imagenes/`.

## Estado actual

Probado en modo prueba (simulado, sin gastar). Sin probar con servicios reales (ChatGPT, Flow, Meta, TrendTrack): la calidad final de las imágenes, los tiempos reales y los selectores de Flow y de la extensión de Chrome. Nada de esto se probó en la Mac del usuario.

- **Anuncios de imagen:** el formulario es `FormularioAgente.jsx` con el agente de variaciones. Modos: con referencia (Variantes: fieles, vecinas o conceptos), desde la investigación, «Desde 0» (6 zonas, 8 formatos) y «Estructuras ganadoras» (fichas de Mayaverra más las propias). Por defecto el lote es rápido (sin estrategia de IA), salvo Desde 0 y el agente.
- **Por revisar (T20, rama `ag/plataforma/nube-ola-1`, sin fusionar):** una imagen dudosa queda «Por revisar» y se recupera sin pagar otra vez. Evidencia: `probar-imagen-por-revisar` 106 bien, 0 mal.
- **Editor de imágenes (T53, misma rama):** cada edición deja una marca de pago y no paga dos veces la misma. Evidencia: `probar-editor-imagen` 36 bien, 0 mal.
- **Escalar este ganador y Estáticos desde la Fábrica:** hechos y probados en simulación. Escalar gasta, así que se fusiona solo con el visto bueno del usuario con capturas.
- **Chat de imágenes:** varias imágenes a la vez, hasta 99 referencias, cambios simples al instante sin turno de la IA, siempre con ChatGPT.
- **Editor, tamaños, «Más imágenes», adjuntos al regenerar, supervisor, plantillas de referencia y «De un video»:** funcionan en modo prueba.
- **Imágenes con Google Flow (cuenta de Gemini):** hecho y probado con una página falsa. Nunca probado contra el Flow real.
- **Inspiración:** fuentes Meta (oficial), Desde Chrome y TrendTrack. Sin probar con token de Meta ni con la Biblioteca real.
- **Nube:** las imágenes de las etapas 2 y 3 salen del ChatGPT del dueño (D-070). Anuncios de imagen en la nube: etapa 2, sin probar.
- **Falta en la Mac:** un lote real de 1 o 2 imágenes con Flow; un lote «Estructuras ganadoras» con ChatGPT; un lote de Estáticos de la Fábrica; revisar con los ojos los montajes de `comparacion/`.

## Cómo funciona

- `app/server/lib/imagen-ads/lotes.js`: crea y reabre lotes (`crearLote`, `agregarPedido`, `agregarTamano`, `prepararValidados`).
- `app/server/lib/imagen-ads/rapido.js`: modo rápido sin IA de texto (copiar, inspirar, replicar, plantilla, solo títulos).
- `app/server/lib/imagen-ads/intencion.js`: contrato de intención; todas las entradas pasan por él.
- `app/server/lib/imagen-ads/sesiones.js`: tareas a la IA (estrategia, prompts, revisión, ajuste).
- `app/server/lib/imagen-ads/variedad.js`: reglas duras de variedad (formatos, ángulos, estilos).
- `app/server/lib/imagen-ads/estructuras.js`, `propias.js`, `propias-disco.js`, `comparacion.js`: estructuras ganadoras (fichas en `.claude/skills/anuncios-imagen-ads/estructuras/`) y las propias en `mis_archivos/biblioteca/estructuras/`.
- `app/server/lib/imagen-ads/escalar.js`: escalar este ganador; `desde-fabrica.js`: estáticos de la Fábrica.
- `app/server/lib/imagen-ads/desde0.js`, `replicar.js`, `mas.js`, `tamanos-viejos.js`, `editor.js`, `piezas.js`, `supervisor.js`, `titulares.js`, `cuerpo.js`, `copy-lote.js`, `ventas.js`, `analisis.js`, `video-imagenes.js`, `plantillas-referencia.js`: piezas de cada modo.
- «Por revisar» y su recuperación: `app/server/rutas/imagen-ads.js`, `produccion/generar-imagen-ads.js`, `app/src/pantallas/imagenes-lote/Variacion.jsx`.
- Marca de pago antes de cada imagen: `produccion/marca-pedido.js` (T14), usada también por el editor (T53).
- `app/server/lib/imagen-ads/chat.js` y `app/server/rutas/chat-imagenes.js`: Chat de imágenes (`temp/_chat-imagenes/<id>/`).
- `app/server/rutas/imagen-ads.js`: rutas del lote. Las fijas (`/estructuras`, `/ventas`, `/tendencias`) van ANTES de `/:lote`.
- `app/server/lib/flow/` y `app/server/rutas/flow.js`: imágenes con Google Flow (perfil en `temp/_flow/perfil`, fuera de git). `motor-imagenes.js` elige el motor: fuera del modo prueba siempre ChatGPT.
- `produccion/imagen-ads.js` y `produccion/generar-imagen-ads.js`: prompts y generación; `npm run rehacer` rehace una pieza con su costo confirmado.
- `app/server/lib/ganadores.js`, `inspiracion.js`, `meta-biblioteca.js`, `desde-chrome.js` y `extension-chrome/`: Inspiración.
- `app/src/pantallas/imagenes/` (formulario, `formulario.css`), `imagenes-lote/`, `imagenes-editor/`, `chat-imagenes/`, `inspiracion/`: pantallas.
- `app/plantillas-referencia/`: 54 plantillas validadas; las fichas internas del catálogo no se muestran.
- `mis_archivos/biblioteca/aprendizajes/imagen-ads.md`: reglas que anota el supervisor.

## Decisiones vigentes

- Solo ChatGPT para imágenes de anuncios (nunca kie en anuncios de imagen). Flow, como motor opcional, con la cuenta de Gemini del usuario (2026-11-27, 2026-11-29).
- En la nube, las imágenes de las etapas 2 y 3 salen del ChatGPT del dueño, no de kie (D-070). La clave de kie entra en la etapa 4, para video y música.
- La marca de pago y «Por revisar» valen solo en la nube (D-068); en la Mac y en las copias instaladas siguen como hoy.
- Solo estructuras de Mayaverra más las del usuario; nada se rehace solo; la prueba real la hace el usuario en su app (2026-11-26).
- Diseño limpio: fondo claro único, INVIMA grande, resultados grandes, texto legible (2026-11-27).
- Títulos con propuesta de valor, tiempo de transformación y deseo central; promesa directa (2026-11-26).
- El pedido explícito manda sobre el reparto A/B/C; en «solo títulos» queda fijo todo salvo el titular. Sin títulos con respaldo no se inventan (2026-12-02).
- Lecciones del producto actual primero; las de otros productos solo llenan lo que falte, hasta la mitad del tope (2026-12-02).
- Inspiración muestra solo creativos validados (30 días o 100.000 de alcance) y nunca las marcas del usuario (2026-11-17).
- Escalar: solo un estático por semana desde la Fábrica; el titular no cambia; el bloque «Tratamiento completo x3 $[precio]» se toma de «Lo de venta» y sin precio no se inventa (2026-12-03, 2026-12-04).
- Con cero productos, el formulario manda a Nuevo anuncio → «Crear mi producto» (2026-12-02).
- Las reglas `.enc-*` viven en `app/src/pantallas/imagenes/formulario.css` (2026-12-02).
- Guardar y descargar: nombre `producto_V03-F17-ugc-selfie-transformacion.png`; el tamaño nuevo queda como versión de la misma pieza (2026-11-26).
- Plantillas con el ángulo del producto; las de oferta quedan ocultas (2026-11-17, 2026-11-18).
- Rama de trabajo propia por cambio; este es el flujo de PRs acordado.

## Pendientes

1. Prueba real en la Mac con Flow: lote de 1 o 2 imágenes; si falla, ver la captura en `temp/_flow/fallos` (usuario, luego `imagenes`).
2. Lote real «Estructuras ganadoras» con ChatGPT y foto limpia del frasco; revisar `comparacion/` y anotar lo aprendido (usuario, luego `imagenes`).
3. Probar un lote real de Escalar este ganador y uno de Estáticos de la Fábrica (usuario).
4. Etapa 2 del plano (T25) con el ChatGPT del dueño y presupuesto aprobado (usuario, con `plataforma`).
5. Google Flow en la nube: comprobar si abre en el motor; si no, ocultarlo antes de la etapa 2 (`imagenes`).
6. «Por revisar» en `editar-ia.js` y `chat-imagenes.js`, y recuperar por número una imagen que se estaba rehaciendo (`imagenes`; `masterplan/backlog.md`).
7. «Continuar» no retoma un lote terminado con pedido pendiente si vino de la Mac: hace falta «Regenerar». Resolver antes de la etapa 2 (`imagenes`).
8. Botón para elegir la intención en el formulario de Variantes y en el chat (`diseno`).
9. Mostrar la intención en el semáforo y en los encargos de la Oficina (`oficina`).
10. Probar Inspiración con token de Meta y la Biblioteca real, y ajustar `leer-tarjeta.js` si Facebook cambia; probar la búsqueda de marcas de TrendTrack con datos reales (usuario).

## Cómo probar

Todas en modo prueba, sin gastar, con `ANUNCIOS_MODO_PRUEBA=1` y un puerto distinto del 4455:

- `node app/herramientas/probar-imagen-ads.mjs` (155/156 el 2026-12-15: la falla es la sección 11, ver `contexto/plataforma.md`)
- `node app/herramientas/probar-imagen-por-revisar.mjs` y `probar-editor-imagen.mjs`
- `node app/herramientas/probar-escalar-ganador.mjs`
- `node app/herramientas/probar-imagen-desde-fabrica.mjs`
- `node app/herramientas/probar-fabrica.mjs`
- `node app/herramientas/probar-contrato-intencion.mjs`
- `node app/herramientas/probar-variaciones-imagen.mjs`
- `node app/herramientas/probar-chat-imagenes.mjs`
- `node app/herramientas/probar-mas-y-tamanos.mjs`
- `node app/herramientas/probar-estructuras-propias.mjs`
- `node app/herramientas/probar-replicar.mjs`
- `node app/herramientas/probar-desde0.mjs`
- `node app/herramientas/probar-plantillas-referencia.mjs`
- `node app/herramientas/probar-flow.mjs`
- `node app/herramientas/probar-inspiracion.mjs`
- `node app/herramientas/probar-video-imagenes.mjs`
- `node app/herramientas/abrir-pantallas.cjs` (pantallas, app de prueba en el puerto 4471)
- `bash app/inicio/preparar-nube.sh --rapido` (humo)
- `npx vite build`

## Historial

- `contexto/historial/imagenes/2026-12.md`: T20, T53 y la decisión de las etapas 2 y 3 (2026-12-15).
- `contexto/historial/imagenes/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
