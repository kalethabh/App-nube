# Kads Studio (App-nube): índice del contexto

Última actualización: 2026-12-14 · VERSION en `main`: `2026-12-01h` (lo fusionado desde entonces está en «Sin publicar todavía» de `CAMBIOS.md`).

Lee este archivo siempre. Después, solo la ficha de la sección que vas a tocar. Las fichas son el estado actual (menos de 10 KB); el detalle con fechas está en `contexto/historial/` y se busca con Grep. `CONTEXTO-PROYECTO.md` quedó congelado: no lo leas entero ni le escribas.

## Qué es

App (Node + Express en `app/server/`, React + Vite en `app/src/`, hoy local en http://127.0.0.1:4455) que crea anuncios de video e imagen con IA, landings y embudos de WhatsApp para e-commerce. Motor de producción en `produccion/` y `remotion/`; estilos en `.claude/skills/`. Hoy las imágenes, los videos y la música salen de kie.ai y la voz de ElevenLabs. El usuario no es programador.

- Repositorio privado `kalethabh/App-nube` (rama `main`). En la Mac vive en `~/Anuncios con IA`.
- Las copias de otras personas se publican en el repositorio público `kalethabh/kads-studio` (`npm run publicar`).
- Las claves están en `.env`, que nunca se lee ni se sube.

## Estado general

- **Rumbo nuevo (2026-12-12 a 14):** Kads pasa a la nube con Vercel + Supabase, por etapas: se despliega lo que ya funcione para probarlo. Supabase de Kads: organización gratis, separada de Control EFFI (D-071). APIMart reemplaza a kie.ai. Reemplaza la decisión del 2026-12-02 de quedarse solo en la Mac. Detalle en `contexto/plataforma.md`.
- **Landings:** existe un prototipo aparte, `kads-landings` (fuera de este repo, en `~/Proyectos/kads-landings` de la Mac), con el flujo que se pasará a la sección Landings en la nube. Ver `contexto/ventas.md`.
- **Contexto (2026-12-14):** las secciones pasaron de bitácora a fichas de estado cortas; lo anterior quedó completo en `contexto/historial/`. `copy`, `diseno` y `oficina` siguen como bitácora hasta que se cierren sus ramas abiertas.
- **Diseño:** marca A · Corte; fases 1 a 4 terminadas (#271 a #304). Sigue la Oficina en torre: 3 propuestas con capturas antes de construir.
- **Datos y guardado:** papelera recuperable con tope de 5 GB (#279, #289, #291) y carpetas ligadas a un producto (#294).
- **Oficina:** Landings trabajando, votos y Estado de la IA en vivo (#263, #278, #295, #300).
- **Motor y video:** modelos parecidos con su precio cuando uno falla (#287); skills de entrevista y podcast a 40 KB (#288).
- **Imágenes:** contrato de intención y estilos del formulario en su propia hoja (#283, #301, #302).
- **Cuenta B (estrategia):** cerebro de copy v1 (#275), investigación con costo confirmado (#277), ventanas 3/5/14 del S.E.P (#280). Abiertos: método de copy (#290) e investigación como la hace el usuario (#286).
- **Ventas:** landing → WhatsApp con sus fotos y videos, plantillas propias, clonar y crear desde cero con SCION (2026-12-01 a 06, hasta #350).

## Decisiones vigentes

- **Nube (2026-12-14):** Vercel + Supabase (Pro), desplegando por etapas. El Supabase de `centro-control-klickshoppe` (Effi) no se toca. No crear otras cuentas ni gastar sin preguntar.
- **Proveedor de generación (2026-12-12/13):** APIMart en lugar de kie.ai. En la nube la generación va por APIMart incluido en Kads; «Sign in with ChatGPT» no sirve para varios usuarios. Modelos de texto (Claude, GPT, Grok, Gemini) por el AI Gateway de Vercel.
- **Flujos (2026-12-12):** lienzo de bloques para crear agentes con cualquier IA; será el motor de la Oficina y la Fábrica. Va después de que la generación, el costo y la aprobación funcionen en la nube.
- **Ramas y PRs:** cada cambio sale de `main` actualizado en `ag/<agente>/<tema>` con su commit `[RESERVA]`, pasa por `qa` y se abre como PR «[AG-<agente>] <tema>». Se fusiona solo si `qa` dice «listo», las pruebas pasan en modo prueba, no hay conflictos y no toca `.env`, `VERSION` ni la publicación. Nunca push a `main` ni forzado; GraphQL no funciona (usar `gh api`).
- **Dos cuentas:** la A (app y producción) lleva plataforma, video-creativo, motor-produccion, diseno, imagenes, ventas, oficina, datos-guardado y contexto; la B (estrategia) lleva investigacion, copy y sep. Antes de tocar algo: `node app/herramientas/quien-trabaja.mjs --chequear <archivos>`.
- **Contexto:** la ficha `contexto/<seccion>.md` se reescribe (máx. 10 KB) y el detalle va a `contexto/historial/<seccion>/AAAA-MM.md`. `node app/herramientas/revisar-contexto.mjs` lo vigila. `indice.md`, `CAMBIOS.md` y `VERSION` los escribe solo AG-contexto.
- **VERSION:** la fecha con una sola letra (`2026-12-14a`), nunca con números, y solo cuando el usuario pida publicar. Después: `npm run publicar`.
- **Probar sin gastar:** `ANUNCIOS_MODO_PRUEBA=1` y la prueba de humo (`HUMO_FORZAR=1 node app/herramientas/prueba-humo.mjs`). Nada que cobre sin mostrar el costo y recibir un sí. En la nube: `bash app/inicio/preparar-nube.sh` y `PRUEBAS-EN-LA-NUBE.md`.
- **Guardado:** la app sube a GitHub cada 2 minutos lo liviano (`temp/` en `main` trae anuncios del usuario: no tocarlos).
- **Lo del usuario:** `mis_archivos/` es suyo y `mis_archivos/biblioteca/` es otro repositorio (`biblioteca-anuncios`; no correr git ahí). Nunca leer `.env` ni guardar claves o anuncios personales en el contexto.
- **Diseño:** marca A · Corte (Bricolage Grotesque + Geist; negro, blanco y lima #9DF626), esquinas de 0 a 4 px, temas oscuro y claro, menú de 11 entradas + «Crear anuncio».
- **Productos:** también se crean sin anuncio con «Nuevo producto» (2026-12-03; reemplaza «solo desde Nuevo anuncio»).
- **Instrucción permanente (2026-11-11):** «Sube siempre el contexto para continuar en cualquier lado».

## Pendientes principales

1. Plan de deploy por etapas en Vercel + Supabase: qué sale primero y qué cuentas usa (falta confirmar el proyecto de Supabase y el plan de Vercel). — `plataforma`
2. Cliente de APIMart que reemplace `produccion/kie-client.js` y revisión de `produccion/catalogo-modelos.json`. — `motor-produccion`
3. Unificar el cerebro del negocio (reglas de imagen, landing y producto) en `mis_archivos/biblioteca/aprendizajes/`, y que kads-landings lo lea de ahí. — `datos-guardado`
4. Pasar el flujo de kads-landings a la sección Landings de la nube. — `ventas`
5. Convertir a ficha `copy.md`, `diseno.md` y `oficina.md` cuando se cierren sus ramas abiertas. — `contexto`
6. Oficina en torre: 3 propuestas con capturas antes de construir. — `diseno` / `oficina`
7. Conectar el método de copy del usuario (#290) en imágenes, landings y embudo. — `imagenes` / `ventas`
8. Confirmar en la Mac: subtítulos en «Mejor calidad», primer sketch con Claude real y la lista blanca de IP de kie.ai. — `motor-produccion` / `video-creativo`
9. S.E.P fase 2: el corte del día con los pedidos de iComfly. — `sep` (cuenta B)
10. Publicar en iComfly los flujos de WhatsApp exportados. — `ventas`

## Secciones

| Archivo | Dueño | Qué cubre |
|---|---|---|
| `contexto/general.md` | `contexto` | Cómo se trabaja, cómo está armada la app y cómo retomar |
| `contexto/diseno.md` | `diseno` | Marca, temas, logo, rediseños (bitácora, falta convertir) |
| `contexto/video-creativo.md` | `video-creativo` | Nuevo anuncio, estilos, guiones, Agregar, Clonar |
| `contexto/motor-produccion.md` | `motor-produccion` | Generar, montar, exportar, Editor, proveedores |
| `contexto/imagenes.md` | `imagenes` | Anuncios de imagen, plantillas, Inspiración |
| `contexto/investigacion.md` | `investigacion` | Investigación de mercado, TrendTrack |
| `contexto/ventas.md` | `ventas` | Landings, Embudo de WhatsApp, Shopify, kads-landings |
| `contexto/copy.md` | `copy` | Cerebro de copy (bitácora, falta convertir) |
| `contexto/sep.md` | `sep` | S.E.P: campañas de Meta |
| `contexto/oficina.md` | `oficina` | Oficina virtual y agentes de la app (bitácora, falta convertir) |
| `contexto/datos-guardado.md` | `datos-guardado` | Productos, Biblioteca, Carpetas, guardado y nube |
| `contexto/plataforma.md` | `plataforma` | Arranque, Ajustes, cuentas, instaladores, deploy en la nube |
| `contexto/contexto.md` | `contexto` | Registro de los encargos de AG-contexto |
| `contexto/trabajo-en-paralelo.md` | `contexto` | Reglas para dos cuentas de Claude |
| `contexto/chats-ag.md` | central | Arranque de cada chat AG y formato de encargo |
| `contexto/historial/` | todos | El detalle con fechas de cada sección; se busca con Grep |

## Cómo retomar desde otra conversación

Pega: «Continúa el proyecto Kads Studio de https://github.com/kalethabh/App-nube. Lee `AGENTS.md`, `CLAUDE.md` y `contexto/indice.md` en `main`, y solo la ficha `contexto/<seccion>.md` de lo que vas a tocar. Mi siguiente tarea es: …».
