# Kads Studio (App-nube): índice del contexto

Última actualización: 2026-12-01 · VERSION en `main`: `2026-12-01h` (el PR #263 de Oficina, abierto, trae `2026-12-01i`).

Lee este archivo siempre. Después, solo el archivo de la sección que vas a tocar. `CONTEXTO-PROYECTO.md` quedó congelado como copia de consulta: no lo leas entero ni le escribas.

## Qué es

App local (Node + Express en `app/server/`, React + Vite en `app/src/`, http://127.0.0.1:4455) que crea anuncios de video e imagen con IA, landings y embudos de WhatsApp para e-commerce. Motor de producción en `produccion/` y `remotion/`; estilos en `.claude/skills/`. Imágenes, videos y música de kie.ai; voz de ElevenLabs. El usuario no es programador.

- Repositorio privado `kalethabh/App-nube` (rama `main`). En la Mac del usuario vive en `~/Anuncios con IA` y se abre con «Abrir Anuncios con IA.command».
- Las copias instaladas de otras personas se publican en el repositorio público `kalethabh/kads-studio` (`npm run publicar`) y se actualizan con el botón «Actualizar».
- Claude Code o ChatGPT/Codex, con la cuenta del usuario, escriben guiones y revisan. Las claves están en `.env`, que nunca se lee ni se sube.

## Estado general

- **Ventas (lo más activo, 2026-12-01a a h):** landing completa → conversación de WhatsApp con todas sus fotos y videos; carrusel de la landing al Embudo sin pagar; plantillas de landing propias con archivos y datos en JavaScript; clonar una landing para un producto y crear desde cero con la base SCION.
- **Plataforma:** cuentas locales sin Supabase (2026-11-30b; acceso por correo, aprobado por el usuario). El despliegue en la nube (Contabo, Vercel + Supabase) está en pausa por decisión del usuario.
- **Diseño:** tema «Ciudad creativa» (estilo videojuego) predeterminado, versión clara del mismo diseño y logo vectorial (2026-11-23b y 2026-11-24l). El agente `diseno` prepara una identidad de marca nueva (encargo E2).
- **Imágenes:** anuncios de imagen con plantillas dibujadas por la app, Nuevos y Variantes, Inspiración (Meta, botón de Chrome y TrendTrack).
- **Video:** 13 estilos más «Agregar», Clonar, Más ganchos, Cambiar producto y Sketch; el editor tiene audio tipo CapCut, censura, Editar con IA y exportación por tramos.
- **Oficina:** agentes dentro de la app; el PR #263 (Landings trabajando, votos y Estado de la IA en vivo) está abierto.
- **Desarrollo:** desde el 2026-12-01 hay un equipo de agentes (`.claude/agents/dev/`) con un chat AG por agente, coordinados desde un chat central.

## Decisiones vigentes

- **Ramas y PRs:** cada cambio sale de `main` actualizado en su propia rama (los chats AG usan `ag/<agente>/<tema>`), pasa por `qa` y se abre como PR hacia `main`. Los chats AG **no fusionan**: fusiona el usuario o el chat central. Nunca push a `main` ni push forzado; GraphQL no funciona en las sesiones (usar `gh api`).
- **Contexto:** cada chat de sección escribe solo `contexto/<seccion>.md`. `indice.md`, `CAMBIOS.md` y `VERSION` los escribe solo AG-contexto, al cerrar el día, después de que se fusionen los PRs.
- **VERSION:** la fecha con una sola letra (`2026-12-01i`), nunca con números. Después de cambiarla: `npm run publicar`.
- **Probar sin gastar:** `ANUNCIOS_MODO_PRUEBA=1` (kie.ai y ElevenLabs simulados) y la prueba de humo (`HUMO_FORZAR=1 node app/herramientas/prueba-humo.mjs`). Nada que cobre sin mostrar el costo y recibir un sí.
- **Guardado:** la app sube a GitHub cada 2 minutos lo liviano (por eso `temp/` en `main` trae anuncios del usuario: no tocarlos). Los medios siguen Ajustes → Guardado (local, Drive o carpeta sincronizada).
- **Lo del usuario:** `mis_archivos/` es suyo y `mis_archivos/biblioteca/` es otro repositorio (no correr git ahí). Nunca leer `.env` ni guardar claves o anuncios personales en el contexto.
- **Diseño:** se conserva la apariencia actual hasta que el usuario elija la nueva identidad (E2).
- **Pausas del usuario:** no tocar Supabase, Effi ni Contabo hasta que él lo retome (2026-11-29).
- **Instrucción permanente (2026-11-11):** «Sube siempre el contexto para continuar en cualquier lado».

## Pendientes principales

1. Fusionar el PR #269 (equipo de agentes) y después este PR (contexto dividido). — `contexto`
2. PR #263 abierto: Landings trabajando, votos propios y Estado de la IA en vivo (`2026-12-01i`). — `oficina`
3. E2: auditoría de pantallas y 3 identidades de marca. — `diseno`
4. Ofrecer modelos parecidos cuando uno falla varias veces, con la diferencia de precio. — `motor-produccion`
5. «Estado de la IA» en tiempo real (kie.ai, ElevenLabs, Claude/ChatGPT); confirmar qué cubre el #263. — `oficina` / `plataforma`
6. Confirmar en la Mac: subtítulos en «Mejor calidad», primer sketch completo con Claude real y la lista blanca de IP de kie.ai. — `motor-produccion` / `video-creativo`
7. S.E.P fase 2: llenar solo el corte del día con los pedidos de iComfly. — `sep`
8. Piloto de variaciones fieles de imagen (modos explícitos), recomendado en el diagnóstico de agentes. — `oficina` / `imagenes`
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
