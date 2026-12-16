# Investigación

Dueño: `investigacion` (cuenta B) · Alcance: investigación de mercado de un producto, competencia con TrendTrack, voz del cliente con Reddit y radares · Última revisión: 2026-12-15

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/investigacion/`.

## Estado actual

- **Aislamiento de las sesiones con internet (T04, rama `ag/plataforma/nube-ola-1`, sin fusionar):** cada sesión corre en una carpeta propia de su tarea, con copia de los datos del producto pedido. No puede leer la ruta de otro producto, y al terminar o fallar borra su carpeta. Código: `app/server/lib/modos-investigacion/aislada.js`, `index.js`, `investigacion.js`, `competencia.js`. Evidencia: `probar-ia-con-internet` sin fallas.
- **Probado en simulación (modo prueba, sin gasto):** todo lo de abajo. Pruebas que pasaban al 2026-12-04: `probar-reddit-fijo` 32/32, `probar-apify-reddit` 43/43, `probar-apify-reddit-app` 14/14, `probar-voz-cliente` 71/71, `probar-modos-investigacion` 48/48, `probar-investigacion-para-copy` 30/30, `probar-investigacion-andromeda` 17/17, `probar-investigacion-chat` 31/31, `probar-investigacion-costo` 40/40, `probar-voz-auto` 27/27 y `vite build`.
- **Sin probar con servicios reales:** Apify, TrendTrack, kie.ai y una sesión real de la IA (no se sabe si Claude llena bien `hallazgos` y `para_el_copy`; la revisión pide corregir hasta 3 veces).
- **Probado en la Mac:** nada de esta sección consta en el historial.

## Cómo funciona

- **Investigación de un producto:** `lib/investigacion.js`, `lib/investigacion-lanzar.js` (qué se lanza), `lib/investigacion-politica.js` (costo, vigencia, evidencia), `lib/competencia.js` (TrendTrack), rutas en `rutas/investigacion.js`, pantalla `pantallas/investigacion/Informe.jsx` y `MercadoApp.jsx`. Tarea: `claude/tarea-investigacion-mercado.md`; método: `.claude/skills/investigacion-mercado/SKILL.md` (sección 2b y 3b).
- **Costo y reuso:** la competencia solo corre con `conCompetencia: true` y `confirmoCreditos: true` (sin el sí responde 428 con el estimado de 450 a 650 créditos). Una investigación de menos de 30 días y del mismo país se reutiliza; «Actualizar investigación» (`actualizar: true`) rehace todo. Vigencia por producto en `investigacion/politica.json` (1 a 365 días).
- **Evidencia para copy:** `hallazgos[]` (dolor, deseo, objeción, frase; sin fuente o fecha válida queda `hipotesis`; más de 2 años, `ANTIGUEDAD_MAX_DIAS = 730`, también). Bloque `para_el_copy`: `paraCopyDe(productoId)` o `GET /api/investigacion/:id/para-copy` (`lib/investigacion-para-copy.js`). Investigaciones viejas sin el bloque salen con `origen: 'respaldo'` y todo en hipótesis.
- **Reddit fijo con Apify:** `lib/apify-reddit.js` (actor `fatihtahta~reddit-scraper-search-fast`, US$0,00149 por resultado, precio revisado 2026-12-04; tope por corrida en `temp/_investigacion/apify.json`, por defecto US$1), `lib/investigacion-reddit.js`, tarea `claude/tarea-reddit-plan.md`. Entra en cada investigación con un solo sí (investigación + Reddit). En modo prueba nunca sale a internet: `ANUNCIOS_APIFY_SIMULADO=resultados|sin-saldo|falla|vacio`. Sin Reddit, el informe avisa y ofrece «Leer Reddit ahora» (`soloVoz`).
- **Voz del cliente:** solo dentro del informe de cada producto, pestaña 1.ª de «En la app» (`MercadoApp.jsx`; ocultas «Resumen ejecutivo», «Ficha del producto», «Barrido por plataformas» y «Fuentes» con `SECCIONES_OCULTAS`; siguen en JSON, PDF y «Para el copy»). Amazon, YouTube y TikTok están ocultos con `FUENTES_OCULTAS` en `VozCliente.jsx` (`lib/apify-fuentes.js` y el modo `voz-cliente` siguen enteros). Mandar a «Para el copy»: `lib/voz-para-copy.js`.
- **Radares y pasos de marca propia:** `lib/modos-investigacion/` (`modos.js`, `index.js`, `temu.js`, `promesas.js`, `aislada.js`), rutas `rutas/investigacion-modos.js`, tarea `claude/tarea-modo-investigacion.md`, entregable `pantallas/investigacion/Entregable.jsx`. Material del curso, privado, en `.claude/skills/_externo/ecomm-x/`: fuera de `paquete-compartir.mjs` y de `instalar/.github/workflows/publicar-solo.yml`; nunca se nombra el curso. Datos en `temp/_investigacion/modos/<cid>/`.
- **Conceptos para Meta (Andromeda):** sección 15 del JSON; `erroresAndromeda` se exige solo a investigaciones nuevas; botón «Agregar conceptos para Meta (Andromeda)».
- **Chat de la investigación:** `lib/investigacion-chat.js`, `ChatInvestigacion.jsx`, tarea `claude/tarea-investigacion-chat.md`.
- **TrendTrack por el conector de claude.ai:** `lib/trendtrack-conector.js` acepta todas las formas del nombre (`mcp__claude_ai_<nombre>__<herramienta>`, hoy «Trendtrack»). «Mejores anuncios» (`lib/ganadores.js`, 1,5 créditos por anuncio, caché de 12 h) es de `imagenes`.
- **Permisos de la IA con internet (2026-12-14):** las tres sesiones usan `prohibidasConInternet()` (`claude.js`): sin Glob ni Grep, solo leen los archivos que la tarea nombra. Si una tarea nueva necesita un archivo, hay que darle su ruta exacta. Prueba: `probar-ia-con-internet.mjs`.

## Decisiones vigentes

- Sin el sí del usuario no se llama a TrendTrack ni a Apify (2026-12-02, encargo E8; 2026-12-04).
- Reddit es la única fuente de voz del cliente por ahora, sin casillas (usuario, 2026-12-04, antes de fusionar #335). «Voz del cliente» ya no es pestaña suelta de la portada; la portada queda con Productos y Radares.
- Valentina (Oficina) y el conector solo lanzan la investigación de mercado, nunca la competencia (2026-12-02).
- Valores por defecto mientras el usuario no diga otra cosa: dolores = menciones e intensidad, fuentes de máximo 2 años, 5 ángulos, jerga del país (2026-12-02; se cambian en `ANTIGUEDAD_MAX_DIAS`, `MIN_PARA_COPY` y la tarea).
- «Mismo objetivo» de reuso = mismo producto y país (no hay campo de objetivo).
- Cada sesión con internet corre aislada en su carpeta y no lee otros productos (T04, plano de la nube).

## Pendientes

1. Primera corrida real con Apify con el sí del usuario: ver costo real contra el estimado, que traiga votos y fechas y que los links abran (`investigacion`, con el usuario).
2. Primera sesión real de la IA con `hallazgos` y `para_el_copy` (`investigacion`).
3. Probar TrendTrack y kie.ai reales con los radares; los nombres del conector de Kalodata son suposición (`KALODATA` en `competencia.js`) (`investigacion`).
4. Revisar los precios de los actores (`REVISADO` en `apify-fuentes.js`, `ACTOR.precioResultado`); fechas de YouTube son aproximadas (`investigacion`).
5. La llamada a Apify es síncrona (máx. 300 s): con muchas búsquedas puede cortarse y sigue con la web (`investigacion`).
6. Búsquedas sueltas de voz ya hechas siguen en `temp/_investigacion/modos/` pero no tienen dónde verse en la app (`investigacion`, si el usuario lo quiere).
7. Unificar «Mejores anuncios» con la confirmación de costos (decisión del usuario; dueño `imagenes`).
8. La vigilancia diaria de competidores necesita la app abierta a la hora elegida (`ANUNCIOS_SIN_VIGILANCIA=1` la apaga).
9. La pantalla no muestra el bloque «Para el copy» completo (va en el markdown y la ruta) (`investigacion`, si el usuario lo quiere).
10. Antes de la etapa 5 del plano: revisar los pendientes de Inspiración en `masterplan/backlog.md`. Quien: `imagenes` e `investigacion`.

## Cómo probar

Todo en modo prueba, desde la carpeta del proyecto:

- `node app/herramientas/probar-ia-con-internet.mjs` (T04)
- `node app/herramientas/probar-reddit-fijo.mjs`
- `node app/herramientas/probar-apify-reddit.mjs` y `probar-apify-reddit-app.mjs`
- `node app/herramientas/probar-voz-cliente.mjs`
- `node app/herramientas/probar-modos-investigacion.mjs`
- `node app/herramientas/probar-investigacion-para-copy.mjs`, `probar-investigacion-costo.mjs`, `probar-investigacion-chat.mjs`, `probar-investigacion-andromeda.mjs`
- `probar-inspiracion.mjs` (apaga `ANUNCIOS_MODO_PRUEBA` solo en su proceso) y `vite build`.

## Historial

- `contexto/historial/investigacion/2026-12.md`: T04 (2026-12-15).
- `contexto/historial/investigacion/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
