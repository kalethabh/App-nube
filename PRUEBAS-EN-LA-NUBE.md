# Pruebas en la nube (Claude Code en la web)

Para que cualquier hilo de Claude Code en la nube pueda correr **todas** las pruebas de Kads Studio en modo prueba (sin
gastar saldo), el contenedor necesita lo mismo que instala el lanzador en la Mac. Un solo comando lo deja listo:

```bash
bash app/inicio/preparar-nube.sh
```

La primera vez tarda unos 3 a 5 minutos; después, unos segundos (se salta lo que ya está). `--rapido` omite el modelo
de recorte y el Python del sketch; `--revisar` solo dice qué falta, sin instalar nada.

## Qué instala

| Qué | Para qué | Dónde queda |
|---|---|---|
| Node.js 24 (la misma versión que la Mac) | El modo prueba corta la salida a internet con `NODE_USE_ENV_PROXY`, que solo trae Node 24 | `/opt/kads-node24`, primero en el PATH (`~/.bashrc`) |
| Python con rembg, onnxruntime, Pillow y NumPy | Recortar anfitriones (podcast, entrevista), iconos y productos | paquetes de pip del sistema |
| Modelo de recorte `birefnet-general-lite` | Que la primera prueba que recorta no lo baje en medio | `~/.rembg/models` |
| Python del sketch (`faster-whisper`) | Montaje y revisión del Sketch de comedia | `.venv-sketch/` |
| `npm ci` en `remotion/` y `app/`, y `npm run build` | El servidor, la interfaz (`app/dist`) y el armado de videos | `node_modules/`, `app/dist/` |
| Navegador del armado de videos | Remotion: `remotion.media` está bloqueado en la nube, así que se baja la misma versión del CDN de Google; si tampoco se puede, se usa el de Playwright del contenedor | `remotion/node_modules/.remotion/` |
| Fotos de prueba **simuladas** | Las referencias de Mayaverra (`mis_archivos/biblioteca/referencias/mayaverra/mv-XX.jpg`) y cualquier otra foto de `mis_archivos/` que pidan las fichas de las skills | `mis_archivos/biblioteca/…`, con un `LEEME-SIMULADAS.txt` |

Las fotos simuladas son cuadros de color con el nombre de la referencia: sirven para que las pruebas encuentren los
archivos, no se parecen a las reales. Solo se crean en la nube (`CLAUDE_CODE_REMOTE=true` o la carpeta `/root/.ccr`; `KADS_PREPARAR_NUBE=1` lo fuerza), solo en rutas que git ignora y si
`mis_archivos/biblioteca/` no es el repositorio real del usuario. Esa carpeta está en `.gitignore`: nunca se suben.

El script nunca lee ni escribe `.env`, no genera nada que cobre y no toca `VERSION`.

## Cómo dejarlo automático en cada hilo nuevo

En el proyecto: **Project settings → Cloud environment → Add cloud environment**, y en **Setup script** pega:

```bash
cd App-nube 2>/dev/null || cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)"; bash app/inicio/preparar-nube.sh --rapido || true
```

(`--rapido` para que cada hilo arranque más rápido; el modelo de recorte se baja solo si una prueba lo necesita).
Sin ese paso, el primer hilo que vaya a probar corre `bash app/inicio/preparar-nube.sh` a mano.

## Después de prepararlo

```bash
export PATH="/opt/kads-node24/bin:$PATH"     # o abre una terminal nueva
HUMO_FORZAR=1 node app/herramientas/prueba-humo.mjs
```

La prueba de humo deja anuncios de prueba en `temp/` y `output/`: bórralos (`git status`) antes de hacer commit.
