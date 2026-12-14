# Video creativo

Dueño: `video-creativo` (cuenta A) · Alcance: Nuevo anuncio, estilos, subestilos, guiones, Agregar, Clonar, Cambiar producto, Sketch, Escalar y la Fábrica · Última revisión: 2026-12-14

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/video-creativo/`.

## Estado actual

- **Probado en simulación (modo prueba, IA y proveedores falsos):** Fábrica (`probar-fabrica.mjs` 99/99), Escalar video ganador (`probar-escalar-video.cjs` 28/28), estilo como paso 2 (`probar-estilo-como-paso.cjs` 27/27), skills recortadas (`probar-skills-recortadas.mjs` 32/32), humo `HUMO_FORZAR=1 prueba-humo.mjs` 250/250.
- **Sin probar con IA real:** guiones de Escalar, guion con las skills de entrevista y podcast recortadas, el flujo de crear producto con el subestilo ya elegido, calidad del análisis de Agregar y Clonar, y cada modelo por escena.
- **Sin probar con la cuenta real de Meta:** la Fábrica usa datos simulados (`act_100200300`); falta verla con la rama del S.E.P ya fusionada. En la Mac no se ha probado nada de esta ficha.
- Por decisión de 2026-12-12/13 el proveedor de imágenes, video y música cambia a APIMart; el detalle está en `contexto/motor-produccion.md`.

## Cómo funciona

- **Nuevo anuncio** (`app/src/pantallas/nuevo/`): 1 Tu producto, 2 Estilo (`GaleriaEstilos.jsx`), 3 Guion (ajustes y guion son dos páginas). URL `paso=estilo|ajustes|guion`. `#/estilos` solo redirige a `#/nuevo?paso=estilo`.
- **Estilos y ajustes:** `app/server/lib/estilos.js`, `lib/anuncios-nuevos.js` (`ESTILOS`, `AJUSTES`, `crearAnuncio`, `recrearAnuncio`, `editarAnuncio`, `escalarAnuncio`, `editarLineas`), skills en `.claude/skills/anuncios-*/`, tareas en `app/server/claude/estilos/`.
- **Agregar:** sube un video y un pedido; `anuncios-agregar/SKILL.md` escribe `referencia/adn.md`, `guion-clonado.md` y `app/plan.json`. Con varias personas que hablan, el original manda (regla de oro: si hablan en cámara, en el tuyo también). Modelo por escena con `modelo_video`/`modelo_porque`.
- **Clonar:** `lib/clonar.js` y `anuncios-clonacion/SKILL.md`; análisis en `analizar-referencia.mjs` (fotogramas a 720 px, tiras de movimiento, medidas de luz y ritmo).
- **Guion:** esquema `esquemas/guion.json`; investigación de mercado y estructura recomendada van en la tarea (`lib/estructuras.js`, `recursos/estructuras/catalogo.json`, 23 estructuras). Con guion propio no se escribe otro. Edición a mano con «lo que se ve», B-roll y partes nuevas (`HojaGuion`, `BrollDelGuion`).
- **Voz del narrador:** `lib/voz-auto.js`, `produccion/medir-voz.js`; «Que la elija la app» es la primera opción.
- **Calidad al detalle:** en voz en off, `brief.correccionImagenes` revisa y rehace una vez las imágenes antes de pagar los videos (`ANUNCIOS_SIN_CORRECCION_IMAGENES=1` lo apaga).
- **Escalar video ganador:** `lib/escalar-video.js`, rutas `GET/POST /api/anuncios/:slug/escalar` en `rutas/guion.js`; 1 a 5 variaciones, el original guarda `app/escalado.json`. No aplica a cantados.
- **Fábrica:** `app/server/lib/fabrica/`, `rutas/fabrica.js`, `app/src/pantallas/fabrica/`. Reglas de Juan Diego en `.claude/skills/_externo/ecomm-x/sistema-creativo/reglas-fabrica.json`; reglas de Kaleth K1-K14 en `#/fabrica/ajustes` (`temp/_fabrica/ajustes.json`). Lee el S.E.P (`resumenParaFabrica` en `lib/sep-ventanas.js`, #328) en solo lectura.
- **Material propio y carpetas:** `lib/material-propio.js`, `imagen_propia`; carpetas en `lib/carpetas.js` y `#/carpetas`.
- **Skills grandes:** entrevista y podcast tienen archivos `apoyo/` (`materialPropio` en `anuncios-nuevos.js` los pasa a ChatGPT).

## Decisiones vigentes

- 2026-12-04 (usuario, K13/K14): K13 = menos de 1 compra por 3 carritos en 2 días y 14 → situación S3; K14 «vende estable» = 50/30/20 reciclando el ganador. K11 (virales o genéricos) sigue pendiente.
- 2026-12-04, método de Juan Diego: decide la lectura de 2 días (3, 5 y 14 días solo de contexto); lo sin 2 días completos espera. K15: variar un ganador = re-envasar primero. K16: aviso si no hay variación antes de frecuencia 2,5. K17: Clonar conserva velocidad de voz, una referencia por escena y avatar del país de venta. Rama `ag/video-creativo/fabrica-metodo-jd`.
- 2026-12-04: la Fábrica siempre muestra el costo y pide el sí (`confirmo` + `costoVisto`); sin investigación no arranca (K8); nivel 4 de sofisticación avisa sin gasto.
- 2026-12-03: los cantados no se escalan (su gancho es la canción). Rama `ag/video-creativo/escalar-video`.
- 2026-12-02: el estilo es el paso 2 de Nuevo anuncio. Rama `ag/video-creativo/estilo-como-paso`.
- 2026-11-17: la app no suaviza el ángulo ni el antes y después, pero nunca escribe prompts para engañar filtros; si un modelo rechaza, pasa la cascada.
- 2026-11-16: elección de estructura = la de la referencia si es una variante; desde cero, la que recomiende la investigación.
- 2026-11-21 (usuario): calidad «Corregir sola» en imágenes de voz en off.

## Pendientes

1. **Usuario:** aprobar las capturas de Escalar y del estilo como paso antes de fusionar (flujo nuevo); decidir K11.
2. **`video-creativo`:** probar con una IA real un guion escalado, uno con las skills recortadas y crear un producto con subestilo ya elegido.
3. **`video-creativo`:** si el recorte de skills sale bien, hacer lo mismo con las otras skills grandes.
4. **`video-creativo`:** probar la Fábrica con la rama del S.E.P fusionada y con la cuenta real.
5. **`imagenes`:** `desde-fabrica.js` para crear los estáticos sin pasar por el formulario.
6. **`plataforma` / `datos-guardado`:** conectar iComfly (K9 `sumarIcomfly` y K1 `fatigaDias` se guardan pero aún no se usan).
7. **`video-creativo`:** en cantados verificar que `modelo_video` llega a las tomas que escribe la sesión visual del musical.
8. **`video-creativo`:** botón en la app para alimentar `mis_archivos/estructuras/` y tendencias de diseño desde TrendTrack; tendencias de los demás estilos.
9. **`video-creativo`:** K16 solo cuenta variaciones hechas desde la Fábrica, no las manuales desde la entrega.
10. **`diseno`:** en celular la pantalla Nuevo anuncio se sale de ancho por filas de chips (menor, de antes).

## Cómo probar

Todo en modo prueba:
- `node app/herramientas/probar-fabrica.mjs`
- `node app/herramientas/probar-skills-recortadas.mjs`
- `node app/herramientas/probar-agregar.mjs` (`AGREGAR_UGC=1` para UGC)
- `node app/herramientas/probar-voz-auto.mjs`, `probar-carpetas.mjs`, `probar-material`
- `probar-escalar-video.cjs` y `probar-estilo-como-paso.cjs` (Playwright)
- `HUMO_FORZAR=1 prueba-humo.mjs`, y `HUMO_CORRECCION=1` para la corrección de imágenes
- Capturas en `diseno/capturas/escalar-video/` y `diseno/capturas/estilos-como-paso/`.

## Historial

- `contexto/historial/video-creativo/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
