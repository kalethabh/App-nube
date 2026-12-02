#!/bin/bash
# Kads Studio: deja un contenedor de Claude Code en la nube (Linux) listo para correr TODAS las pruebas en modo prueba.
# No es para la Mac ni para Windows del usuario: ahí lo hace el lanzador «Abrir Anuncios con IA».
#
#   bash app/inicio/preparar-nube.sh                 todo (unos 3 a 5 minutos la primera vez; después, segundos)
#   bash app/inicio/preparar-nube.sh --rapido        sin el modelo de recorte (~220 MB) ni el Python del sketch (~200 MB)
#   bash app/inicio/preparar-nube.sh --revisar       solo dice qué está y qué falta, sin instalar nada
#
# Qué deja listo (cada paso se salta si ya está):
#   1. Node.js 24 (el mismo de la Mac, AIA_NODE_VERSION de programas-mac.sh): el modo prueba lo necesita por
#      NODE_USE_ENV_PROXY. Queda en /opt/kads-node24 y primero en el PATH (~/.bashrc y ~/.profile).
#   2. Python con rembg, onnxruntime, Pillow y NumPy (los de programas.js) y, salvo --rapido, el modelo de recorte
#      (birefnet-general-lite, en ~/.rembg/models) y el entorno del sketch (.venv-sketch, con faster-whisper).
#   3. npm ci en remotion/ y app/ y la interfaz armada en app/dist (app/inicio/preparar-app.mjs, como el lanzador).
#   4. El navegador que arma los videos (remotion/node_modules/.remotion). remotion.media está bloqueado en la nube:
#      se baja la MISMA versión del CDN de Google (chrome-for-testing) y, si tampoco se puede, se usa el navegador de
#      Playwright que ya trae el contenedor (/opt/pw-browsers).
#   5. Fotos de prueba SIMULADAS donde faltan las del usuario: las referencias de Mayaverra
#      (mis_archivos/biblioteca/referencias/mayaverra/mv-XX.jpg) y cualquier otra imagen de mis_archivos/ que pidan
#      las fichas de .claude/skills. Solo si mis_archivos/biblioteca/ no es el repositorio real del usuario; cada carpeta
#      lleva un LEEME-SIMULADAS.txt. Solo las rutas que git ignora (mis_archivos/biblioteca/): nunca se suben.
#
# Nunca lee ni escribe .env, no genera nada que cobre y no toca VERSION.
# Si algo no se puede, lo dice y sigue con lo demás; al final muestra el resumen y sale con 1 si quedó algo crítico.
set -u

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ" || exit 1

RAPIDO=0
REVISAR=0
for a in "$@"; do
  case "$a" in
    --rapido) RAPIDO=1 ;;
    --revisar) REVISAR=1 ;;
    -h | --help) sed -n 2,24p "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opción desconocida: $a (usa --rapido, --revisar o --help)"; exit 2 ;;
  esac
done

if [ "$(uname -s)" != "Linux" ]; then
  echo "Este script es solo para el contenedor de la nube (Linux). En tu computador usa «Abrir Anuncios con IA»."
  exit 2
fi
# Las fotos simuladas no deben caer en el computador de nadie: fuera de Claude Code en la nube hay que pedirlo.
EN_NUBE=0
# (CLAUDE_CODE_REMOTE en una sesión; /root/.ccr también existe mientras corre el script de configuración del entorno)
if [ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || [ -d /root/.ccr ] || [ "${KADS_PREPARAR_NUBE:-}" = "1" ]; then EN_NUBE=1; fi

OK=()
AVISOS=()
FALLAS=()
ok() { OK+=("$1"); echo " ✓ $1"; }
aviso() { AVISOS+=("$1"); echo " ! $1"; }
falla() { FALLAS+=("$1"); echo " ✗ $1"; }
paso() { echo; echo "== $1"; }

# ---------------------------------------------------------------------------------------------------- 1. Node.js 24
NODE_VERSION="$(sed -n 's/^AIA_NODE_VERSION="\(.*\)"/\1/p' app/inicio/programas-mac.sh | head -1)"
NODE_VERSION="${NODE_VERSION:-24.22.1}"
NODE_DIR="/opt/kads-node24"
[ -w /opt ] || NODE_DIR="$HOME/.local/kads-node24"
LINEA_PATH="export PATH=\"$NODE_DIR/bin:\$PATH\"  # kads-studio: Node 24 para el modo prueba (app/inicio/preparar-nube.sh)"

node_mayor() { "$1" -p 'process.versions.node.split(".")[0]' 2>/dev/null; }

paso "Node.js $NODE_VERSION"
if [ "$(node_mayor "$NODE_DIR/bin/node")" = "24" ]; then
  ok "Node.js $("$NODE_DIR/bin/node" -v) en $NODE_DIR"
elif [ $REVISAR = 1 ]; then
  falla "Falta Node.js 24 (en el PATH está $(node -v 2>/dev/null || echo 'ninguno'))"
else
  case "$(uname -m)" in
    x86_64) ARQ=x64 ;;
    aarch64 | arm64) ARQ=arm64 ;;
    *) ARQ="" ;;
  esac
  TMP="$(mktemp -d)"
  ARCH="node-v$NODE_VERSION-linux-$ARQ.tar.xz"
  if [ -n "$ARQ" ] &&
    curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/$ARCH" -o "$TMP/$ARCH" &&
    curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" -o "$TMP/SHASUMS256.txt" &&
    (cd "$TMP" && grep " $ARCH\$" SHASUMS256.txt | sha256sum -c --status) &&
    mkdir -p "$NODE_DIR" && tar -xJf "$TMP/$ARCH" -C "$NODE_DIR" --strip-components=1 &&
    [ "$(node_mayor "$NODE_DIR/bin/node")" = "24" ]; then
    ok "Node.js $("$NODE_DIR/bin/node" -v) instalado en $NODE_DIR (huella sha256 comprobada)"
  else
    falla "No se pudo instalar Node.js $NODE_VERSION desde nodejs.org"
  fi
  rm -rf "$TMP"
fi
if [ "$(node_mayor "$NODE_DIR/bin/node")" = "24" ]; then
  export PATH="$NODE_DIR/bin:$PATH"
  if [ $REVISAR = 0 ]; then
    for f in "$HOME/.bashrc" "$HOME/.profile"; do
      grep -qF "$NODE_DIR/bin" "$f" 2>/dev/null || echo "$LINEA_PATH" >>"$f"
    done
  fi
  if grep -qF "$NODE_DIR/bin" "$HOME/.bashrc" 2>/dev/null; then
    ok "Node 24 queda primero en el PATH de las terminales nuevas (~/.bashrc)"
  else
    aviso "Node 24 no está en ~/.bashrc: antes de las pruebas corre  export PATH=\"$NODE_DIR/bin:\$PATH\""
  fi
fi

# ---------------------------------------------------------------------------------------------------- 2. Python
paso "Python y sus paquetes"
PY="$(command -v python3 || command -v python || true)"
PAQUETES="$(sed -n 's/^AIA_PAQUETES_PYTHON="\(.*\)"/\1/p' app/inicio/programas-mac.sh | head -1)"
PAQUETES="${PAQUETES:-rembg onnxruntime pillow numpy}"
faltan_py() { "$PY" produccion/recortar-host.py --verificar 2>/dev/null | "$PY" -c 'import json,sys; print(" ".join(json.load(sys.stdin)["faltan"]))' 2>/dev/null || echo "?"; }
if [ -z "$PY" ]; then
  falla "No hay Python 3 en el contenedor"
else
  F="$(faltan_py)"
  if [ -z "$F" ]; then
    ok "Python $("$PY" -c 'import platform;print(platform.python_version())') con $PAQUETES"
  elif [ $REVISAR = 1 ]; then
    falla "A Python le faltan: $F"
  else
    # shellcheck disable=SC2086
    "$PY" -m pip install -q --disable-pip-version-check $PAQUETES 2>/dev/null ||
      "$PY" -m pip install -q --disable-pip-version-check --break-system-packages $PAQUETES 2>/dev/null ||
      "$PY" -m pip install -q --disable-pip-version-check --user --break-system-packages $PAQUETES
    F="$(faltan_py)"
    if [ -z "$F" ]; then ok "Python con $PAQUETES (instalados con pip)"; else falla "A Python le siguen faltando: $F"; fi
  fi

  # el modelo de recorte que usa recortar-host.py (se baja de GitHub la primera vez que se recorta)
  MODELO_EN_CACHE="$("$PY" produccion/recortar-host.py --verificar 2>/dev/null | "$PY" -c 'import json,sys; m=json.load(sys.stdin).get("modelo") or {}; print("si" if m.get("en_cache") else "no")' 2>/dev/null)"
  if [ "$MODELO_EN_CACHE" = "si" ]; then
    ok "Modelo de recorte de rembg en caché"
  elif [ $RAPIDO = 1 ] || [ $REVISAR = 1 ]; then
    aviso "Sin el modelo de recorte de rembg (~220 MB): se baja solo la primera vez que una prueba recorta"
  else
    MODELO="$(sed -n 's/^MODELO *= *"\([^"]*\)".*/\1/p' produccion/recortar-host.py | head -1)"
    MODELO="${MODELO:-birefnet-general-lite}"
    if "$PY" -c "from rembg import new_session; new_session('$MODELO')" >/dev/null 2>&1; then
      ok "Modelo de recorte $MODELO bajado a ~/.rembg/models"
    else
      aviso "No se pudo bajar el modelo de recorte $MODELO (se intenta otra vez al recortar)"
    fi
  fi

  # el Python propio del sketch (faster-whisper)
  if [ -x .venv-sketch/bin/python ] && .venv-sketch/bin/python -c 'import faster_whisper, PIL, numpy' 2>/dev/null; then
    ok "Entorno del sketch (.venv-sketch) listo"
  elif [ $RAPIDO = 1 ] || [ $REVISAR = 1 ]; then
    aviso "Sin el entorno del sketch (.venv-sketch): node produccion/sketch-entorno.js --instalar"
  elif node produccion/sketch-entorno.js --instalar >/dev/null 2>&1; then
    ok "Entorno del sketch (.venv-sketch) instalado"
  else
    aviso "No se pudo instalar el entorno del sketch (node produccion/sketch-entorno.js --instalar)"
  fi
fi

# ---------------------------------------------------------------------------------------------------- 3. dependencias y build
paso "Dependencias de remotion/ y app/ y la interfaz (app/dist)"
listo_app() {
  [ -f remotion/node_modules/remotion/package.json ] && [ -f app/node_modules/express/package.json ] && [ -f app/dist/index.html ]
}
if [ $REVISAR = 1 ]; then
  if listo_app; then ok "remotion/node_modules, app/node_modules y app/dist están"; else falla "Faltan dependencias o app/dist: node app/inicio/preparar-app.mjs"; fi
else
  # preparar-app.mjs también intenta bajar el navegador de remotion.media; en la nube falla y lo resuelve el paso 4
  SALIDA="$(node app/inicio/preparar-app.mjs 2>&1)"
  CODIGO=$?
  if [ $CODIGO = 0 ] && listo_app; then
    ok "npm ci en remotion/ y app/ con Node $(node -v), y la interfaz armada en app/dist"
  else
    echo "$SALIDA" | tail -15
    falla "preparar-app.mjs no dejó todo listo (código $CODIGO)"
  fi
fi

# ---------------------------------------------------------------------------------------------------- 4. navegador de Remotion
paso "Navegador que arma los videos (Remotion)"
NAV_DIR="remotion/node_modules/.remotion/chrome-headless-shell"
estado_nav() {
  [ -d remotion/node_modules/@remotion/renderer ] || { echo "sin-remotion"; return; }
  (cd remotion && node -e '
    const f = require(require("path").resolve("node_modules/@remotion/renderer/dist/browser/BrowserFetcher.js"));
    const fs = require("fs");
    const r = f.getRevisionInfo("headless-shell");
    const v = f.readVersionFile("headless-shell");
    console.log(r.local && fs.existsSync(r.executablePath) && v === f.TESTED_VERSION ? "listo" : "falta");
  ' 2>/dev/null) || echo "falta"
}
E="$(estado_nav)"
if [ "$E" = "listo" ]; then
  ok "Navegador de Remotion listo ($NAV_DIR)"
elif [ "$E" = "sin-remotion" ]; then
  falla "No está remotion/node_modules: el navegador se instala después de las dependencias"
elif [ $REVISAR = 1 ]; then
  falla "Falta el navegador de Remotion ($NAV_DIR)"
else
  # a) la misma versión que espera Remotion, desde el CDN de Google (remotion.media está bloqueado en la nube)
  # (KADS_NUBE_SIN_CDN=1 salta este intento: así se prueba el respaldo de Playwright)
  if [ "${KADS_NUBE_SIN_CDN:-}" != "1" ] && (cd remotion && node -e '
      const f = require(require("path").resolve("node_modules/@remotion/renderer/dist/browser/BrowserFetcher.js"));
      f.downloadBrowser({ version: f.TESTED_VERSION, chromeMode: "headless-shell", logLevel: "error", indent: false, onProgress: () => {} })
        .then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
    ') && [ "$(estado_nav)" = "listo" ]; then
    ok "Navegador de Remotion bajado del CDN de Google (chrome-for-testing, la versión que pide Remotion)"
  else
    # b) el que trae el contenedor para Playwright, enlazado donde Remotion lo busca
    PW="$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64 2>/dev/null | sort -V | tail -1)"
    VER="$(cd remotion && node -p 'require(require("path").resolve("node_modules/@remotion/renderer/dist/browser/BrowserFetcher.js")).TESTED_VERSION' 2>/dev/null)"
    if [ -n "$PW" ] && [ -x "$PW/chrome-headless-shell" ] && [ -n "$VER" ]; then
      rm -rf "$NAV_DIR/linux64"
      mkdir -p "$NAV_DIR/linux64"
      ln -s "$PW" "$NAV_DIR/linux64/chrome-headless-shell-linux64"
      printf '%s' "$VER" >"$NAV_DIR/VERSION"
      if [ "$(estado_nav)" = "listo" ]; then
        aviso "Navegador de Remotion: se usa el de Playwright ($("$PW/chrome-headless-shell" --version 2>/dev/null)), no la versión exacta de Remotion"
      else
        falla "No se pudo dejar el navegador de Remotion"
      fi
    else
      falla "No se pudo bajar el navegador de Remotion y no hay uno de Playwright en /opt/pw-browsers"
    fi
  fi
fi

# ---------------------------------------------------------------------------------------------------- 5. fotos simuladas
paso "Fotos de prueba simuladas (donde faltan las del usuario)"
BIB="mis_archivos/biblioteca"
if [ -e "$BIB/.git" ]; then
  ok "$BIB es el repositorio real del usuario: no se simula nada"
else
  # todas las imágenes de mis_archivos/ que piden las fichas de las skills y que no están
  FALTAN="$(node -e '
    const fs = require("fs"), path = require("path");
    const vistas = new Set();
    const recorrer = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) { if (e.name !== "node_modules") recorrer(p); continue; }
        if (!e.name.endsWith(".json")) continue;
        const t = fs.readFileSync(p, "utf8");
        for (const m of t.matchAll(/"(mis_archivos\/[^"]+\.(?:jpe?g|png|webp))"/gi)) vistas.add(m[1]);
      }
    };
    recorrer(".claude/skills");
    console.log([...vistas].filter((r) => !fs.existsSync(r)).sort().join("\n"));
  ')"
  # solo las que git ignora (mis_archivos/biblioteca/): una foto falsa nunca debe poder subirse con un git add
  FALTAN="$(printf '%s\n' "$FALTAN" | grep . | git check-ignore --stdin 2>/dev/null || true)"
  N="$(printf '%s' "$FALTAN" | grep -c . || true)"
  if [ "$N" = "0" ]; then
    ok "No falta ninguna foto de las fichas"
  elif [ $REVISAR = 1 ]; then
    falla "Faltan $N fotos de mis_archivos/ (las simula este script sin --revisar)"
  elif [ $EN_NUBE = 0 ]; then
    aviso "Faltan $N fotos de mis_archivos/, pero esto no parece la nube de Claude Code: no se simulan (KADS_PREPARAR_NUBE=1 para forzarlo)"
  elif printf '%s\n' "$FALTAN" | "$PY" -c '
import sys, os
from PIL import Image, ImageDraw
for ruta in filter(None, (l.strip() for l in sys.stdin)):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    nombre = os.path.splitext(os.path.basename(ruta))[0]
    # un tono distinto por foto (así dos referencias no se ven iguales en las comparaciones)
    h = sum(map(ord, nombre)) % 255
    img = Image.new("RGB", (1080, 1080), (40 + h % 80, 40 + (h * 3) % 80, 40 + (h * 7) % 80))
    d = ImageDraw.Draw(img)
    d.rectangle([60, 60, 1020, 1020], outline=(157, 246, 38), width=8)
    d.text((100, 480), "REFERENCIA SIMULADA", fill=(255, 255, 255))
    d.text((100, 540), nombre + "  (solo para pruebas en la nube)", fill=(157, 246, 38))
    ext = os.path.splitext(ruta)[1].lower()
    img.save(ruta, "PNG" if ext == ".png" else "WEBP" if ext == ".webp" else "JPEG", quality=85)
    leeme = os.path.join(os.path.dirname(ruta), "LEEME-SIMULADAS.txt")
    if not os.path.exists(leeme):
        open(leeme, "w").write("Fotos SIMULADAS por app/inicio/preparar-nube.sh para correr las pruebas en la nube.\nNo son las del usuario y no se suben (mis_archivos/biblioteca/ está en .gitignore).\n")
'; then
    ok "$N fotos simuladas creadas (cada carpeta con LEEME-SIMULADAS.txt)"
  else
    falla "No se pudieron crear las $N fotos simuladas (hace falta Python con Pillow)"
  fi
fi

# ---------------------------------------------------------------------------------------------------- resumen
echo
echo "== Resumen"
echo " Listo: ${#OK[@]} · Avisos: ${#AVISOS[@]} · Fallas: ${#FALLAS[@]}"
for a in "${AVISOS[@]}"; do echo "  ! $a"; done
for f in "${FALLAS[@]}"; do echo "  ✗ $f"; done
echo
if [ ${#FALLAS[@]} -gt 0 ]; then exit 1; fi
echo " Para probar: export PATH=\"$NODE_DIR/bin:\$PATH\" (o abre una terminal nueva) y, por ejemplo,"
echo "   HUMO_FORZAR=1 node app/herramientas/prueba-humo.mjs"
exit 0
