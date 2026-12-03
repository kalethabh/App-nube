# Trabajo en paralelo con dos cuentas de Claude

Desde el 2026-12-02 el usuario desarrolla Kads Studio con **dos cuentas de Claude a la vez**, cada una con su propio proyecto de Claude Code (coordinador + hilos) sobre este mismo repositorio. Lo único que comparten es GitHub, así que estas reglas viven aquí y cada hilo las sigue.

## 1. Cada agente vive en una sola cuenta

| Cuenta A (proyecto «AG»): producción y app | Cuenta B (proyecto «AG-B»): estrategia |
|---|---|
| `plataforma`, `video-creativo`, `motor-produccion`, `diseno`, `imagenes`, `ventas`, `oficina`, `datos-guardado`, `contexto` | `investigacion`, `copy`, `sep` |

Decisión del usuario (2026-12-02): la cuenta B hace la **estrategia**. Investiga el mercado como lo hace el usuario, escribe el copy ganador desde esa investigación (también como lo hace él) y decide qué escalar con el S.E.P. La cuenta A **construye y conecta**: la app, el video, el motor, el diseño y las pantallas que usan ese copy (imágenes, landings y embudo).

La frontera entre las dos:
- La cuenta B es dueña del **qué se dice y por qué**: `app/server/lib/copy/`, las tareas de IA de estrategia, investigación y copy (`app/server/claude/tarea-copy*.md`, `tarea-investigacion-*.md`, `tarea-imagen-ads-estrategia.md`), sus skills (`.claude/skills/investigacion-*`) y los manuales de método (`estructuras/mayaverra-manual.md` y los que escriba). También `lib/investigacion*.js`, `lib/sep*.js` y sus pantallas.
- La cuenta A es dueña del **cómo se ve y se produce**: las pantallas, la generación de imágenes y videos, y el código que llama al cerebro de copy dentro de imagen-ads, landings y embudo.
- Si B cambia lo que entrega el cerebro de copy (su contrato), lo anota en `contexto/copy.md` y en su PR para que A lo conecte. Si A necesita algo nuevo del copy, lo pide en su PR para `copy`.

Una cuenta no abre hilos de agentes de la otra. Si un agente cambia de cuenta, se cambia esta tabla primero (en `main`).

## 2. Antes de empezar cualquier encargo

1. `git checkout main && git pull`.
2. `node app/herramientas/quien-trabaja.mjs --chequear <carpetas y archivos que vas a tocar>`.
   - «Libre» → sigue.
   - «CHOCA» → no empieces. Di con quién chocas y espera, o pide que el encargo se parta.
3. Crea tu rama `ag/<agente>/<tema-corto>` y **reserva antes de programar**:
   ```
   git commit --allow-empty -m "[RESERVA] AG-<agente> · cuenta <A|B> · toca: <carpeta/>, <archivo>"
   git push -u origin ag/<agente>/<tema-corto>
   ```
   Desde ese momento la otra cuenta ve tu trabajo al correr `quien-trabaja.mjs`.

## 3. Archivos compartidos (los toca solo su dueño)

Estos archivos los usan todas las secciones. Si tu encargo necesita cambiarlos, **no lo hagas**: anótalo como pendiente en tu PR para el dueño.

| Archivo | Dueño |
|---|---|
| `package.json`, `package-lock.json`, `app/package.json`, `app/package-lock.json` | `plataforma` (cuenta A) |
| `app/server/lib/rutas.js`, `app/server/index.js`, `app/src/App.jsx`, `app/src/datos/rutas.js` | `plataforma` (cuenta A), salvo una línea para registrar una pantalla o ruta nueva |
| `app/src/estilos/`, `app/src/componentes/`, `app/src/marco/` | `diseno` (cuenta A) |
| `CLAUDE.md`, `AGENTS.md`, `contexto/indice.md`, `CAMBIOS.md`, `VERSION`, esta guía | `contexto` (cuenta A) |

Excepción: registrar una ruta o pantalla nueva es una sola línea y se permite; si dos PRs abiertos la tocan, el segundo resuelve el choque conservando las dos líneas.

## 4. Mientras trabajas

- Cada rato largo de trabajo, `git fetch origin main` y `git merge origin/main` en tu rama: los choques pequeños se resuelven temprano.
- Tu contexto va solo en `contexto/<tu-seccion>.md`.
- Si descubres que necesitas un archivo que reservó otra rama, detente y avísalo en tu reporte.

## 5. Para fusionar

1. `git merge origin/main` en tu rama y vuelve a correr tus pruebas en modo prueba.
2. `qa` dice «listo».
3. Fusiona (o deja el PR para el usuario, según lo que haya autorizado esa cuenta).
4. **La rama se borra sola:** GitHub la borra al fusionar el PR (opción del repositorio activada). Los hilos no pueden borrar ramas: si queda alguna vieja, la borra el usuario. Una rama ya fusionada no sale en `quien-trabaja.mjs`.

## 6. Cada mañana y cada noche

- Cada coordinador corre `node app/herramientas/quien-trabaja.mjs` antes de arrancar hilos nuevos y se lo resume al usuario.
- Solo la cuenta A cierra el día con AG-contexto (índice, `CAMBIOS.md`, `VERSION`).

## 7. Cuando una cuenta hace trabajo de la otra

- Desde el 2026-12-03 (Kaleth): cuando la cuenta B está quieta, la cuenta A puede hacer sus tareas (investigacion, copy, sep), siempre con `quien-trabaja.mjs --chequear` y su commit `[RESERVA]` para no chocar.
- Registro: el **#286** («Investigación como la hace el usuario», de la cuenta B) lo fusionó la **cuenta A** el 2026-12-03 desde el hilo «AG-investigacion sumar paquetes Ecomm X», con el visto bueno de Kaleth (qa «listo», sin conflictos, pruebas pasando), para construir encima los modos de Ecomm X. La cuenta B no tiene que volver a fusionarlo.
