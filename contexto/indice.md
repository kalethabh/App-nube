# Kads Studio (App-nube): índice del contexto

Última actualización: 2026-12-02 · VERSION en `main`: `2026-12-01h` (sin cambiar: lo fusionado desde entonces está en «Sin publicar todavía» de `CAMBIOS.md`).

Lee este archivo siempre. Después, solo el archivo de la sección que vas a tocar. `CONTEXTO-PROYECTO.md` quedó congelado como copia de consulta: no lo leas entero ni le escribas.

## Qué es

App local (Node + Express en `app/server/`, React + Vite en `app/src/`, http://127.0.0.1:4455) que crea anuncios de video e imagen con IA, landings y embudos de WhatsApp para e-commerce. Motor de producción en `produccion/` y `remotion/`; estilos en `.claude/skills/`. Imágenes, videos y música de kie.ai; voz de ElevenLabs. El usuario no es programador.

- Repositorio privado `kalethabh/App-nube` (rama `main`). En la Mac del usuario vive en `~/Anuncios con IA` y se abre con «Abrir Anuncios con IA.command».
- Las copias instaladas de otras personas se publican en el repositorio público `kalethabh/kads-studio` (`npm run publicar`) y se actualizan con el botón «Actualizar».
- Claude Code o ChatGPT/Codex, con la cuenta del usuario, escriben guiones y revisan. Las claves están en `.env`, que nunca se lee ni se sube.

## Estado general

- **Diseño (rediseño con la marca A · Corte, 2026-12-02):** fase 1 identidad (#271), fase 2 sistema de diseño (#273), fase 3 el marco con el menú de 11 entradas (#282), fase 4 grupo «Crear» (#292: menos texto, una acción principal por pantalla, estados vacíos, Ajustes agrupado y página para entrar en Corte), fase 4 grupo «Tu contenido» (#299: Mis anuncios, En marcha, Productos, Biblioteca y Carpetas) y fase 4 grupo «Resultados» (#304: colores de la marca en Meta Ads S.E.P sin cambiar textos ni funcionamiento; Oficina sin restos de la Ciudad creativa y escena clara en blanco hueso y grafito). **La fase 4 quedó cerrada.** Sigue el encargo de la Oficina en torre: primero 3 propuestas con capturas, sin construir nada hasta que el usuario elija.
- **Datos y guardado:** papelera recuperable (#279), 30 días con tope de 5 GB y vaciado solo con copia verificada y su clic (#289), aviso al 80 % (#291), y carpetas como filtro ligadas a un producto (#294).
- **Oficina:** Landings trabajando, votos propios primero y Estado de la IA en vivo (#263); aprobar valida la acción completa (#278) y el «Dale» lleva la huella de la oferta mostrada (#295). El costo del video, que viene en rango, se lee por su máximo (#300).
- **Motor y video:** modelos parecidos con su precio cuando uno falla varias veces (#287), título «En marcha» (#293) y skills de entrevista y podcast recortadas a 40 KB (#288).
- **Imágenes:** contrato de intención, «solo títulos», variación fiel y explorar ideas (#283). Estilos del formulario en su propia hoja (#301) y, sin productos, el botón «Crear mi producto» abre el paso «Tu producto» de Nuevo anuncio (#302).
- **Cuenta B (estrategia):** cerebro de copy v1 (#275), investigación con costo confirmado y evidencia (#277) y ventanas 3/5/14 del S.E.P (#280). Abiertos: método de copy (#290) e investigación como la hace el usuario (#286).
- **Plataforma:** paquete público sin trabajo interno (#272) y entorno de la nube para pruebas (#281). La página para entrar carga las fuentes de la marca (#296) y el conector de Claude aprueba con huella, como el «Dale» (#298). Cuentas locales con código al correo y panel Usuarios. Kads se queda local en la Mac (decisión del 2026-12-02): sin Vercel, Supabase ni Google; la investigación de Vercel para retomarla está en `contexto/plataforma.md`.
- **Ventas (2026-12-01a a h):** landing completa → WhatsApp con todas sus fotos y videos; plantillas propias; clonar una landing para un producto y crear desde cero con SCION.
- **Desarrollo:** equipo de agentes y chats AG (#269, #274), contexto por secciones (#270) y dos cuentas en paralelo (#284, #285; `contexto/trabajo-en-paralelo.md`).

## Decisiones vigentes

- **Ramas y PRs:** cada cambio sale de `main` actualizado en `ag/<agente>/<tema>` con su commit `[RESERVA]`, pasa por `qa` y se abre como PR «[AG-<agente>] <tema>». El hilo fusiona solo si `qa` dice «listo», las pruebas pasan en modo prueba, no hay conflictos y no toca `.env`, `VERSION` ni la publicación. Se pregunta antes solo por decisiones del usuario (diseño que no vio, gastos, reglas de negocio). GitHub borra la rama sola al fusionar el PR; los hilos no pueden borrar ramas. Nunca push a `main` ni forzado; GraphQL no funciona (usar `gh api`).
- **Dos cuentas:** la A (app y producción) lleva plataforma, video-creativo, motor-produccion, diseno, imagenes, ventas, oficina, datos-guardado y contexto; la B (estrategia) lleva investigacion, copy y sep. Antes de tocar algo: `node app/herramientas/quien-trabaja.mjs --chequear <archivos>`.
- **Contexto:** cada hilo de sección escribe solo `contexto/<seccion>.md`. `indice.md`, `CAMBIOS.md` y `VERSION` los escribe solo AG-contexto, después de que se fusionen los PRs.
- **VERSION:** la fecha con una sola letra (`2026-12-02a`), nunca con números, y solo cuando el usuario pida publicar. Después: `npm run publicar`.
- **Probar sin gastar:** `ANUNCIOS_MODO_PRUEBA=1` (kie.ai y ElevenLabs simulados) y la prueba de humo (`HUMO_FORZAR=1 node app/herramientas/prueba-humo.mjs`). Nada que cobre sin mostrar el costo y recibir un sí. En la nube, antes de probar: `bash app/inicio/preparar-nube.sh` (`--revisar` solo dice qué falta); qué instala y cómo correr cada prueba, en `PRUEBAS-EN-LA-NUBE.md`.
- **Guardado:** la app sube a GitHub cada 2 minutos lo liviano (por eso `temp/` en `main` trae anuncios del usuario: no tocarlos). Los medios siguen Ajustes → Guardado (local, Drive o carpeta sincronizada).
- **Lo del usuario:** `mis_archivos/` es suyo y `mis_archivos/biblioteca/` es otro repositorio (no correr git ahí). Nunca leer `.env` ni guardar claves o anuncios personales en el contexto.
- **Diseño:** marca A · Corte (Bricolage Grotesque + Geist; negro, blanco y lima #9DF626) con el punto «en vivo»; esquinas de 0 a 4 px (solo avatares y puntos redondos). Temas oscuro (predeterminado) y claro; se retiró la Ciudad creativa. Menú de 11 entradas + «Crear anuncio».
- **Productos:** se crean solo desde Nuevo anuncio. Crear productos sin pasar por un anuncio queda para después (decisión del usuario, 2026-12-02).
- **Pausas del usuario:** no tocar Supabase, Effi ni Contabo hasta que él lo retome (2026-11-29). Desde el 2026-12-02, Kads se queda local en la Mac: nada de Vercel, Supabase ni Google, no crear cuentas ni gastar; no borrar `deploy/` ni `vercel.json`.
- **Instrucción permanente (2026-11-11):** «Sube siempre el contexto para continuar en cualquier lado».

## Pendientes principales

1. Oficina en torre, paso 1: solo 3 propuestas con capturas; no se construye nada hasta que el usuario elija. — `diseno` / `oficina`
2. El resto de Ajustes en la marca Corte (Saldo, Shopify, Aprendizajes), según `contexto/diseno.md`. — `diseno`
3. Revisar en la Mac la página para entrar con las fuentes de la marca (#296). — `plataforma`
4. Conectar el método de copy del usuario (#290) en imágenes, landings y embudo cuando la cuenta B lo entregue. — `imagenes` / `ventas`
5. Pantallas de Investigación: solo recibieron un toque ligero en la fase 4. — `investigacion` (cuenta B)
6. Confirmar en la Mac: subtítulos en «Mejor calidad», primer sketch completo con Claude real y la lista blanca de IP de kie.ai. — `motor-produccion` / `video-creativo`
7. S.E.P fase 2: llenar solo el corte del día con los pedidos de iComfly. — `sep` (cuenta B)
8. P0 de la Oficina: estado por entregas aceptadas y marcar los votos ajenos. — `oficina`
9. Alimentar `mis_archivos/estructuras/` y las referencias de diseño por estilo desde TrendTrack, con un botón en la app. — `video-creativo`
10. Publicar en iComfly los flujos de WhatsApp exportados (hoy queda el JSON/CSV para importar). — `ventas`

## Secciones

| Archivo | Dueño | Qué cubre |
|---|---|---|
| `contexto/general.md` | `contexto` | Cómo se trabaja, cómo está armada la app, estado para retomar, validaciones generales y cómo retomar |
| `contexto/diseno.md` | `diseno` | Marca, temas, logo, rediseños |
| `contexto/video-creativo.md` | `video-creativo` | Nuevo anuncio, estilos, guiones, Agregar, Clonar |
| `contexto/motor-produccion.md` | `motor-produccion` | Generar, montar, exportar, Editor |
| `contexto/imagenes.md` | `imagenes` | Anuncios de imagen, plantillas, Inspiración |
| `contexto/investigacion.md` | `investigacion` | Investigación de mercado, TrendTrack |
| `contexto/ventas.md` | `ventas` | Landings, Embudo de WhatsApp, Shopify (y las entradas del S.E.P hasta 2026-12-02) |
| `contexto/copy.md` | `copy` | Cerebro de copy: títulos y textos que venden en imagen, landing y embudo |
| `contexto/sep.md` | `sep` | S.E.P: testeo, escalado y optimización de campañas de Meta |
| `contexto/oficina.md` | `oficina` | Oficina virtual y agentes de la app |
| `contexto/datos-guardado.md` | `datos-guardado` | Productos, Biblioteca, Carpetas, guardado y nube |
| `contexto/plataforma.md` | `plataforma` | Arranque, Ajustes, cuentas, Actualizar, instaladores, despliegue |
| `contexto/contexto.md` | `contexto` | Registro de los encargos de AG-contexto |
| `contexto/trabajo-en-paralelo.md` | `contexto` | Reglas para trabajar con dos cuentas de Claude sin cruzarse |
| `contexto/chats-ag.md` | central | Arranque de cada chat AG y los encargos |
| `contexto/historial/` | `contexto` | Entradas de más de un mes, solo consulta |

## Cómo retomar desde otra conversación

Pega: «Continúa el proyecto Kads Studio de https://github.com/kalethabh/App-nube. Lee `AGENTS.md`, `CLAUDE.md` y `contexto/indice.md` en `main`, y solo el `contexto/<seccion>.md` de lo que vas a tocar. Mi siguiente tarea es: …».
