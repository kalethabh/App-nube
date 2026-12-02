# Trabajo en paralelo con dos cuentas de Claude

Desde el 2026-12-02 el usuario desarrolla Kads Studio con **dos cuentas de Claude a la vez**, cada una con su propio proyecto de Claude Code (coordinador + hilos) sobre este mismo repositorio. Lo único que comparten es GitHub, así que estas reglas viven aquí y cada hilo las sigue.

## 1. Cada agente vive en una sola cuenta

| Cuenta A (proyecto «AG») | Cuenta B (proyecto «AG-B») |
|---|---|
| `diseno`, `copy`, `imagenes`, `ventas`, `sep`, `oficina`, `contexto` | `investigacion`, `datos-guardado`, `plataforma`, `video-creativo`, `motor-produccion` |

La cuenta A lleva la cadena de venta (diseño → copy → imágenes → landings y embudo → S.E.P), que va en orden y depende de sí misma. La cuenta B lleva las secciones que avanzan solas. Una cuenta no abre hilos de agentes de la otra. Si un agente cambia de cuenta, se cambia esta tabla primero (en `main`).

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
| `package.json`, `package-lock.json`, `app/package.json`, `app/package-lock.json` | `plataforma` (cuenta B) |
| `app/server/lib/rutas.js`, `app/server/index.js`, `app/src/App.jsx`, `app/src/datos/rutas.js` | `plataforma` (cuenta B), salvo una línea para registrar una pantalla o ruta nueva |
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
4. **Borra la rama después de fusionar.** Así `quien-trabaja.mjs` solo muestra lo que de verdad está en curso.

## 6. Cada mañana y cada noche

- Cada coordinador corre `node app/herramientas/quien-trabaja.mjs` antes de arrancar hilos nuevos y se lo resume al usuario.
- Solo la cuenta A cierra el día con AG-contexto (índice, `CAMBIOS.md`, `VERSION`).
