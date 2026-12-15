# Acuerdos generales

Dueño: `contexto` (cuenta A) · Alcance: lo que vale para todas las secciones: cómo se trabaja, cómo está armada la app, validaciones generales y cómo retomar · Última revisión: 2026-12-14

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/general/`.

## Estado actual

- **Qué es:** la app «Kads Studio by Kalethabh» (antes «Anuncios con IA»; base de un curso, autor original Diego Dávila) más funciones de IA-VID-AUTOMATIC. Repositorio privado `kalethabh/App-nube`, rama `main`. En la Mac está en `~/Anuncios con IA` y corre en http://127.0.0.1:4455.
- **Rumbo nuevo (2026-12-12/13/14):** pasa a la nube (Vercel Pro + Supabase gratis en organización aparte, D-071) y APIMart reemplazará a kie.ai. Detalle y pendientes en `contexto/plataforma.md` y `contexto/motor-produccion.md`. Mientras tanto, todo lo de abajo que nombra kie.ai sigue siendo lo que corre hoy.
- **Equipo de agentes (2026-12-01):** 11 subagentes de desarrollo en `.claude/agents/dev/` (arquitecto, diseno, video-creativo, motor-produccion, imagenes, investigacion, ventas, oficina, datos-guardado, plataforma, qa, contexto; después se sumaron copy y sep). Un chat «AG-<agente>» por agente, ramas `ag/<agente>/<tema>`. Dos cuentas de Claude en paralelo: la guía está en `contexto/trabajo-en-paralelo.md`.
- **Probado en la Mac:** la app local y su uso diario. **Probado en simulación:** casi todo lo demás (ver «Validaciones generales»). Los agentes de desarrollo no se probaron dentro de Claude Code más allá de revisar que existen sus rutas.
- Estados vigentes de cada sección: `contexto/indice.md`.

## Cómo está armada la app

- `app/server/` (Express): `lib/anuncios-nuevos.js` (estilos y guion), `lib/conductor.js` (producción paso a paso), `lib/familias/*.js`, `lib/motor-ia.js`, `lib/claude.js`, `lib/codex*.js`, `lib/colas.js`. Las `rutas/*.js` se cargan solas, en orden alfabético.
- `app/src/` (React + Vite; `npm run build` deja `app/dist`). Marca y diseño: ver `contexto/diseno.md`.
- `produccion/`: el motor. `remotion/` arma el video. `.claude/skills/`: una skill por estilo.
- Servicios hoy: Claude Code o ChatGPT/Codex con la cuenta del usuario escriben guiones y revisan (se elige en Ajustes › Conexiones); kie.ai hace imágenes, video y música; ElevenLabs hace voz y transcripciones. Las claves viven en `.env`, que nunca se lee ni se sube (`.claude/settings.json` lo niega).
- Otros repositorios del usuario: `biblioteca-anuncios` (en `mis_archivos/biblioteca/`, no correr git ahí), `anuncios-ia-videos` (anuncios terminados por producto), IA-VID-AUTOMATIC.
- Sistema S.E.P (2026-11-24): pantalla con objetivos, corte del día y copiloto que solo aconseja; código en `app/server/lib/sep-plan.js` y `app/src/pantallas/sep/`; detalle en `contexto/sep.md`.
- Costos a la vista: costo antes de producir, «Gastos de este anuncio» y saldo con semáforo (`lib/costo-anuncio.js`). Errores de kie.ai o ElevenLabs se explican en palabras (`procesos.causaDeFallo`).
- Versión: `VERSION` es siempre fecha + una letra (`2026-12-01g`), nunca números. Los cambios llegan a la Mac con el botón Actualizar (baja `main`).

## Cómo se trabaja (acordado)

1. Empezar del `main` más reciente en una rama de trabajo; no asumir que una rama vieja ya tiene lo último.
2. Probar sin gastar: modo prueba (`PUERTO=4477 ANUNCIOS_MODO_PRUEBA=1 node app/inicio/arrancar.mjs`, kie.ai y ElevenLabs simulados), capturas con Playwright y prueba de humo. Después borrar solo lo que dejó la prueba en `temp/` y `output/`, nunca los anuncios del usuario. No correr la app de prueba sobre la carpeta de trabajo sin carpeta aparte.
3. Flujo de PRs autorizado: abrir el PR y unirlo a `main` sin preguntar (`gh api … /merge`, `merge_method=merge`; GraphQL no funciona), y luego `git pull origin main`. No forzar push. No agregar `temp/` al publicar.
4. La app guarda sola en GitHub cada 2 minutos («Guardado automático»); por eso `temp/` en `main` trae los anuncios del usuario: no tocarlos.
5. Nada que cobre (imágenes, video, música) sin mostrar antes el costo y esperar un sí. Si una toma sale mal, no inventar un prompt nuevo: preguntar y rehacer con `npm run rehacer`.
6. Contexto: cada chat de sección escribe solo `contexto/<seccion>.md`; AG-contexto actualiza `indice.md`, `CAMBIOS.md` y `VERSION`. Regla permanente del usuario (2026-11-11): «Sube siempre el contexto para continuar en cualquier lado»; no decir que está publicado hasta comprobar que está en `main`.
7. Responder siempre en español sencillo: el usuario no es programador.
8. Decisiones del informe de revisión técnica (2026-11-16, PR #68) hechas a propósito sin tocar: tope de presupuesto por anuncio, firma de las actualizaciones, sacar `temp/` del repositorio y los experimentos de contexto/skills/aprendizajes (medirlos antes con anuncios aprobados).

## Validaciones generales

- Última referencia completa del humo con render y MP4 (2026-11-16, PR #68): 220/220 en modo prueba, Claude falso. Humo rápido actual: 86/86 (`HUMO_SIN_ANUNCIO=1`). Humo de CI en Linux/Docker con Node 24: 148/148 (PR #248 y #256).
- Con Codex falso el humo dio 151/155 (PR #33); los fallos eran paquetes de Python del entorno y una consulta de npm bloqueada.
- Las pruebas con simuladores no confirman inicio de sesión real, generaciones de pago ni que Drive haya terminado de subir. Los diálogos nativos de Mac y Windows solo tienen pruebas simuladas.
- Pruebas viejas de precios (`probar-estimar-costo.js`, `probar-modelos.js`) importan primero `pruebas/a-720p.js` porque la app usa 1080p por defecto.
- En la nube de desarrollo hay un script de preparación: `app/inicio/preparar-nube.sh` (ver `PRUEBAS-EN-LA-NUBE.md`).

## Decisiones vigentes

- Preferencia de diseño (2026-11-23): apariencia tipo videojuego con ciudad costera, manteniendo identidad Kads, funciones, datos y decisiones de producción. Detalle en `contexto/diseno.md`.
- La actualización funcional del paquete 2026-11-10 y la carpeta de guardado configurable (PR #33 y #34) están integradas; Claude/ChatGPT se eligen en Ajustes.
- Clips y MP4 en 1080p por defecto; los modelos que solo aceptan 720p usan esa resolución. No se paga dos veces la misma imagen.
- El despliegue en servidor por Contabo o solo local de antes ya no es el rumbo; vale el rumbo nuevo a la nube (arriba y en `contexto/plataforma.md`).

## Pendientes

1. Que `plataforma` y `motor-produccion` avancen el despliegue en la nube y el cliente de APIMart. Quien: cuenta A.
2. Ofrecer modelos parecidos cuando uno falle varias veces, con diferencia de precio y cambio en un clic (`produccion/config.js`, `produccion/catalogo-modelos.json`). Quien: `motor-produccion`; sin petición de trabajo aún.
3. «Estado de la IA» en tiempo real (modelos, ElevenLabs, Claude/ChatGPT, con fallas y desde cuándo). Quien: `plataforma`; hay una base en Salud de plataformas.
4. Piloto de variaciones fieles de `ESTRATEGIA-AGENTES.md`: prioridad recomendada, sin implementar. Quien: `video-creativo`.
5. Confirmar en la Mac: subtítulos en «Mejor calidad», primer sketch completo con Claude real. Quien: usuario.
6. Mantener `indice.md` con los 10 pendientes más importantes al cierre de cada día. Quien: AG-contexto.

## Cómo retomar

Abrir la carpeta del proyecto y pegar:

> Continúa el proyecto Kads Studio de https://github.com/kalethabh/App-nube. Lee primero AGENTS.md, CLAUDE.md y contexto/indice.md en la rama main, y solo el contexto/<seccion>.md de lo que vas a tocar. Conserva el diseño actual y actualiza/sube el contexto al terminar. Mi siguiente tarea es: [escribir aquí].

Para actualizar y abrir en la Mac, sin anuncios en producción: `cd "$HOME/Anuncios con IA" && git pull --ff-only origin main && bash "./Abrir Anuncios con IA.command"`. Si Git marca conflicto, revisar el mensaje y conservar los cambios; no usar `reset --hard` ni forzar push. `CONTEXTO-PROYECTO.md` está congelado: buscarlo con Grep.

## Historial

- `contexto/historial/general/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
