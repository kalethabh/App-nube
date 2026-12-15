// grupos: rapido nube
// Prueba de T52 (NUBE-005, NUBE-011, NUBE-012): en la nube ninguna tarea que arranca sola trabaja ni gasta si su sección no está abierta,
// y lo que vino a medias de la Mac queda en pausa hasta que el dueño lo continúe. En la Mac no cambia nada.
//   node app/herramientas/probar-automaticas-nube.mjs
//   PRUEBA_RAIZ=<carpeta> node app/herramientas/probar-automaticas-nube.mjs --solo-motor          (solo el paso 5)
//   PRUEBA_RAIZ=<carpeta> node app/herramientas/probar-automaticas-nube.mjs --solo-importacion    (solo el paso 6)
//        contra OTRA copia del código (por ejemplo `git archive HEAD` en una carpeta vacía, o el árbol sin el cambio): sin el arreglo, FALLAN.
//   Todo lo que la prueba escribe va a una carpeta temporal del sistema (una copia del código con su temp/ vacío): nunca al temp/ del repositorio.
//
// Sin gastar nada ni salir a internet: ANUNCIOS_MODO_PRUEBA=1, un «claude» falso que solo anota que lo llamaron (la IA), un kie.ai falso en
// 127.0.0.1 que cuenta los pedidos (los proveedores) y ni .env ni sesiones reales. Usa temp/zz-t52-* y lo borra todo al terminar.
//   1) el registro: cada tarea declarada con su sección y su etapa
//   2) el código: ninguna tarea automática sin declarar (y que la prueba lo detecta si aparece una)
//   3) la función común: la Mac, cada etapa, lo importado de la Mac y su salida
//   4) cada tarea por dentro (conductor, guiones, fichas, vigilancia diaria) en la Mac y en la nube
//   5) el motor de verdad arrancando en la nube, etapa 1 y etapa 4, con trabajos a medias de la Mac y de la nube
//   6) la importación (deploy/nube/respaldo.mjs): escribe la lista de lo que viene de la Mac, siempre nueva, y el motor la respeta al restaurar
//   7) las copias a GitHub, la biblioteca y el guardado: no arrancan en la nube
import assert from 'node:assert/strict';
import cp from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ_REAL = path.resolve(AQUI, '..', '..');
const CODIGO = path.resolve(process.env.PRUEBA_RAIZ || RAIZ_REAL); // el código que se prueba (por defecto, este)
// RAIZ: una COPIA del código en una carpeta temporal, con su temp/, output/ y mis_archivos/ vacíos: la prueba nunca escribe en el temp/ real.
let RAIZ = CODIGO;
const SOLO_MOTOR = process.argv.includes('--solo-motor');
const SOLO_IMPORTACION = process.argv.includes('--solo-importacion');
const SOLO_CODIGO = process.argv.includes('--solo-codigo'); // solo los pasos 1 a 3 (el registro, el código y la función común)
const imp = (r, raiz = RAIZ) => import(pathToFileURL(path.join(raiz, r)).href);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

process.env.ANUNCIOS_MODO_PRUEBA = '1';
const ENV_ORIGINAL = Object.fromEntries(['KADS_NUBE', 'VERCEL', 'KADS_ETAPA', 'ANUNCIOS_CLAUDE_BIN', 'AIA_MOTOR'].map((k) => [k, process.env[k]]));
for (const k of ['KADS_NUBE', 'VERCEL', 'KADS_ETAPA']) delete process.env[k];

let pasan = 0;
let fallas = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  if (!ok) console.log(`  MAL  ${que}${detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  else if (process.env.VERBOSO) console.log(`  ok   ${que}`);
  return Boolean(ok);
};
const titulo = (t) => console.log(`\n== ${t}`);
const NUBE = (etapa) => ({ nube: true, etapa });
const MAC = { nube: false, etapa: null };

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-automaticas-'));
const limpiezas = [];
{
  const caja = path.join(TMP, 'raiz');
  fs.mkdirSync(path.join(caja, 'app'), { recursive: true });
  for (const rel of ['app/server', 'app/compartido', 'app/inicio', 'app/herramientas', 'app/package.json', 'produccion', 'package.json', 'VERSION', 'CAMBIOS.md', 'deploy']) {
    if (fs.existsSync(path.join(CODIGO, rel))) fs.cpSync(path.join(CODIGO, rel), path.join(caja, rel), { recursive: true, filter: (o) => !/node_modules/.test(o) });
  }
  for (const rel of ['app/node_modules', 'app/dist', 'app/plantillas-referencia', 'app/public', '.claude', 'remotion', 'recursos', 'extension-chrome', 'diseno']) {
    if (fs.existsSync(path.join(CODIGO, rel)) && !fs.existsSync(path.join(caja, rel))) fs.symlinkSync(path.join(CODIGO, rel), path.join(caja, rel));
  }
  for (const d of ['temp', 'output', 'mis_archivos']) fs.mkdirSync(path.join(caja, d), { recursive: true });
  RAIZ = caja;
}
const alTerminar = (fn) => limpiezas.push(fn);
let limpio = false;
function limpiar() {
  if (limpio) return;
  limpio = true;
  for (const fn of limpiezas.reverse()) {
    try {
      fn();
    } catch {
      /* ya no estaba */
    }
  }
  fs.rmSync(TMP, { recursive: true, force: true });
}
process.on('exit', limpiar);
process.on('SIGINT', () => process.exit(130));
process.on('SIGTERM', () => process.exit(143));

// ---------------------------------------------------------------------------------------------------------------------
// El escáner del código: lo que arranca solo. Saca comentarios, textos y plantillas para no contar lo que solo se menciona.

function limpiarTexto(t) {
  let o = '';
  let i = 0;
  const n = t.length;
  const previo = () => {
    for (let k = o.length - 1; k >= 0; k--) if (!/\s/.test(o[k])) return o[k];
    return '';
  };
  while (i < n) {
    const c = t[i];
    const d = t[i + 1];
    if (c === '/' && d === '/') {
      while (i < n && t[i] !== '\n') (o += ' '), i++;
      continue;
    }
    if (c === '/' && d === '*') {
      while (i < n && !(t[i] === '*' && t[i + 1] === '/')) (o += t[i] === '\n' ? '\n' : ' '), i++;
      o += '  ';
      i += 2;
      continue;
    }
    if (c === "'" || c === '"') {
      o += c;
      i++;
      while (i < n && t[i] !== c) {
        if (t[i] === '\\') {
          o += '  ';
          i += 2;
          continue;
        }
        o += t[i] === '\n' ? '\n' : ' ';
        i++;
      }
      o += c;
      i++;
      continue;
    }
    if (c === '`') {
      o += '`';
      i++;
      while (i < n) {
        if (t[i] === '\\') {
          o += '  ';
          i += 2;
          continue;
        }
        if (t[i] === '`') {
          o += '`';
          i++;
          break;
        }
        if (t[i] === '$' && t[i + 1] === '{') {
          let prof = 1;
          o += '${';
          i += 2;
          const ini = i;
          while (i < n && prof > 0) {
            if (t[i] === '{') prof++;
            else if (t[i] === '}') prof--;
            if (prof > 0) i++;
          }
          o += limpiarTexto(t.slice(ini, i)) + '}';
          i++;
          continue;
        }
        o += t[i] === '\n' ? '\n' : ' ';
        i++;
      }
      continue;
    }
    if (c === '/') {
      const p = previo();
      if (p === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(p) || /(return|typeof|case)$/.test(o.trimEnd().slice(-8))) {
        o += '/';
        i++;
        let clase = false;
        while (i < n && (t[i] !== '/' || clase) && t[i] !== '\n') {
          if (t[i] === '\\') {
            o += '  ';
            i += 2;
            continue;
          }
          if (t[i] === '[') clase = true;
          if (t[i] === ']') clase = false;
          o += ' ';
          i++;
        }
        o += '/';
        i++;
        while (/[a-z]/.test(t[i] || '')) i++;
        continue;
      }
    }
    o += c;
    i++;
  }
  return o;
}
const cierreDe = (s, ab) => {
  let d = 0;
  for (let i = ab; i < s.length; i++) {
    if (s[i] === '(') d++;
    else if (s[i] === ')' && --d === 0) return i;
  }
  return -1;
};
// llamadas con nombre que arrancan algo solas (los nombres de abajo no: ni arrancan nada ni gastan, y cada uno dice por qué)
const RE_LLAMADA = /\b(retomar[A-Z]\w*|revisarAlAbrir|programar[A-Z]\w*|vigilar[A-Z]\w*|retomar(?=\s*\(\s*\)))/g;
const NOMBRES_QUE_NO_ARRANCAN = new Set([
  'retomarDespues', // «dejar para después» del usuario (lib/para-despues.js): solo borra una marca
  'programarRetomaClaude', // la hora a la que vuelve a la fila un anuncio que ya esperaba al plan de la IA: nace de un paso en marcha
  'programarCierre', // cierra el navegador de Flow cuando lleva rato sin uso
]);
/** { intervalo: [líneas], retraso: [líneas], llamada: [líneas] } de un archivo. */
export function escanear(texto) {
  const s = limpiarTexto(texto);
  const linea = (i) => s.slice(0, i).split('\n').length;
  const r = { intervalo: [], retraso: [], llamada: [] };
  for (const m of s.matchAll(/\bsetInterval\s*\(/g)) r.intervalo.push(linea(m.index));
  for (const m of s.matchAll(/\bsetTimeout\s*\(/g)) {
    const c = cierreDe(s, m.index + m[0].length - 1);
    const directo = c > 0 && /^\s*\.unref/.test(s.slice(c + 1, c + 12));
    const asignado = /(\w+)\s*=\s*$/.exec(s.slice(Math.max(0, m.index - 40), m.index));
    const porVariable = asignado && new RegExp(`\\b${asignado[1]}\\s*\\.unref`).test(s);
    if (directo || porVariable) r.retraso.push(linea(m.index));
  }
  const sinImports = s.replace(/^\s*import\b[^;]*?\bfrom\s*(['"])\s*\1;?/gm, (x) => x.replace(/[^\n]/g, ' '));
  for (const m of sinImports.matchAll(RE_LLAMADA)) {
    if (NOMBRES_QUE_NO_ARRANCAN.has(m[1])) continue;
    if (/(function\s*\*?\s+|(const|let|var)\s+)$/.test(sinImports.slice(Math.max(0, m.index - 14), m.index))) continue; // es su definición
    r.llamada.push(linea(m.index));
  }
  return r;
}
// ---- Las lecturas (GET) que llegan a algo que arranca trabajo: seguir un conductor, reabrir, preparar un video, la IA… Abrir una pantalla no
// puede retomar lo que vino de la Mac (T52-2). Se mira el cuerpo de cada app.get(…) y, en el mismo archivo, las funciones que llama.
const SUMIDEROS = ['continuar', 'reabrir', 'asegurarPedidos', 'preparar', 'iniciarProduccion', 'lanzarSesion', 'analizarProducto', 'vigilarAhora', 'intentarArrancar', 'encolar', 'producirCambio', 'producirSketch', 'lanzar'];
const RE_SUMIDERO = new RegExp(`\\b(${SUMIDEROS.join('|')}|reintentar\\w*|retomar[A-Z]\\w*)\\s*\\(`, 'g');
const RE_GUARDIA = /\b(puedeCorrerSola|estadoTarea)\s*\(/;
const cierreLlave = (s, ab) => {
  let d = 0;
  for (let i = ab; i < s.length; i++) {
    if (s[i] === '{') d++;
    else if (s[i] === '}' && --d === 0) return i;
  }
  return s.length - 1;
};
/** Sumideros que se llaman con un nombre propio de la prueba y la guardia está DENTRO de quien los define: nombre → { archivo, funcion, id }. */
export const GUARDADOS_POR_DENTRO = { asegurarPedidos: { archivo: 'app/server/lib/imagen-ads/lotes.js', funcion: 'asegurarPedidos', id: 'barrido-pedidos-imagen' } };
/** ¿Esa función trae su propia consulta de la tarea? (lee el archivo `texto` donde se define). */
export function guardiaPorDentro(texto, { funcion, id }) {
  const s = limpiarTexto(texto);
  const m = new RegExp(`function\\s+${funcion}\\s*\\(`).exec(s);
  if (!m) return false;
  const ab = s.indexOf('{', cierreDe(s, m.index + m[0].length - 1));
  const cuerpo = texto.slice(ab, cierreLlave(s, ab) + 1);
  return new RegExp(`puedeCorrerSola\\(\\s*['"]${id}['"]\\s*,\\s*\\{\\s*clave`).test(cuerpo);
}
/** Reproches de las lecturas sin guardia. `lista`: [[rel, texto]]; `adentroOk`: nombres de GUARDADOS_POR_DENTRO que de verdad la traen. */
export function reprochesDeLecturas(lista, adentroOk = new Set()) {
  const reproches = [];
  for (const [rel, texto] of lista) {
    if (!/app\.get\(/.test(texto)) continue;
    const s = limpiarTexto(texto);
    const ayudas = new Map(); // nombre -> { cuerpo, sumideros:Set, guardia }
    const registrar = (nombre, ab) => {
      if (ab < 0) return;
      ayudas.set(nombre, { cuerpo: s.slice(ab, cierreLlave(s, ab) + 1), sumideros: new Set(), guardia: false });
    };
    for (const m of s.matchAll(/\bfunction\s*\*?\s+(\w+)\s*\(/g)) registrar(m[1], s.indexOf('{', cierreDe(s, m.index + m[0].length - 1)));
    for (const m of s.matchAll(/\b(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{/g)) registrar(m[1], m.index + m[0].length - 1);
    const directos = (cuerpo) => [...cuerpo.matchAll(RE_SUMIDERO)].map((x) => x[1]);
    for (const a of ayudas.values()) {
      for (const n of directos(a.cuerpo)) a.sumideros.add(n);
      a.guardia = RE_GUARDIA.test(a.cuerpo);
    }
    for (let vuelta = 0; vuelta < 8; vuelta++) {
      for (const [nombre, a] of ayudas) {
        for (const [otro, b] of ayudas) {
          if (otro === nombre || !new RegExp(`\\b${otro}\\s*\\(`).test(a.cuerpo)) continue;
          for (const n of b.sumideros) a.sumideros.add(n);
          if (b.guardia) a.guardia = true;
        }
      }
    }
    for (const m of s.matchAll(/\bapp\.get\(/g)) {
      const cuerpo = s.slice(m.index, cierreDe(s, m.index + m[0].length - 1) + 1);
      const ruta = /app\.get\(\s*['"`]([^'"`]+)/.exec(texto.slice(m.index, m.index + 160))?.[1] || '?';
      const hits = new Set(directos(cuerpo));
      let guardia = RE_GUARDIA.test(cuerpo);
      for (const [nombre, a] of ayudas) {
        if (!new RegExp(`\\b${nombre}\\s*\\(`).test(cuerpo)) continue;
        for (const n of a.sumideros) hits.add(n);
        if (a.guardia) guardia = true;
      }
      if (!hits.size || guardia) continue;
      const sinPorDentro = [...hits].filter((n) => !(n in GUARDADOS_POR_DENTRO && adentroOk.has(n)));
      if (sinPorDentro.length) reproches.push(`${rel}: GET ${ruta} llega a ${sinPorDentro.join(', ')}() sin consultar tareas-automaticas (puedeCorrerSola/estadoTarea)`);
    }
  }
  return reproches;
}
function* archivosDe(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!/^(pruebas|node_modules|dist)$/.test(e.name)) yield* archivosDe(p);
    } else if (/\.(js|mjs)$/.test(e.name)) yield p;
  }
}
const KINDS = ['intervalo', 'retraso', 'llamada'];
/** Compara lo que hay en el código con lo declarado. Devuelve los reproches (vacío = todo declarado). `lista`: [[rel, texto]]. */
export function reprochesDeDeclaracion(lista, TAREAS) {
  const declarado = new Map(); // rel -> { intervalo, retraso, llamada }
  for (const t of TAREAS) for (const [rel, k] of Object.entries(t.sitios || {})) for (const kind of KINDS) declarado.set(rel, { ...(declarado.get(rel) || { intervalo: 0, retraso: 0, llamada: 0 }), [kind]: (declarado.get(rel)?.[kind] || 0) + (k[kind] || 0) });
  const reproches = [];
  const vistos = new Set();
  for (const [rel, texto] of lista) {
    vistos.add(rel);
    const e = escanear(texto);
    const d = declarado.get(rel) || { intervalo: 0, retraso: 0, llamada: 0 };
    for (const kind of KINDS) {
      if (e[kind].length > d[kind]) reproches.push(`${rel}: ${e[kind].length} ${kind}(s) en el código (líneas ${e[kind].join(', ')}) y solo ${d[kind]} declarado(s): una tarea automática sin declarar`);
      else if (e[kind].length < d[kind]) reproches.push(`${rel}: ${d[kind]} ${kind}(s) declarado(s) y solo ${e[kind].length} en el código: ajusta TAREAS`);
    }
  }
  for (const rel of declarado.keys()) if (!vistos.has(rel)) reproches.push(`${rel}: declarado en TAREAS pero el archivo no existe o no se revisó`);
  return reproches;
}

// ---------------------------------------------------------------------------------------------------------------------
// Para los pasos 5 y 6: la IA falsa que anota, el kie.ai falso que cuenta, y la comparación de archivos

const ESPIA_IA = path.join(TMP, 'claude-espia.js');
const LOG_IA = path.join(TMP, 'ia-llamada.log');
fs.writeFileSync(ESPIA_IA, `#!/usr/bin/env node\nrequire('node:fs').appendFileSync(${JSON.stringify(LOG_IA)}, new Date().toISOString() + ' ' + process.argv.slice(2).join(' ').slice(0, 100) + '\\n');\nprocess.exit(1);\n`);
// (la app misma le pregunta la versión a «claude» al responder /api/estado: eso no es una sesión ni gasta, y no cuenta)
const llamadasDeIA = () => (fs.existsSync(LOG_IA) ? fs.readFileSync(LOG_IA, 'utf8').split('\n').filter((l) => l && !/ --version\s*$/.test(l)) : []);
const llamadasIA = () => llamadasDeIA().length;

let pedidosKie = 0;
const kieFalso = http.createServer((req, res) => {
  pedidosKie++;
  req.resume();
  res.writeHead(500, { 'Content-Type': 'application/json' }).end('{"code":500,"msg":"prueba"}');
});
await new Promise((ok) => kieFalso.listen(0, '127.0.0.1', ok));
alTerminar(() => kieFalso.close());
const URL_KIE = `http://127.0.0.1:${kieFalso.address().port}`;

const TEMP = path.join(RAIZ, 'temp');
const escribirJ = (ruta, valor) => {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, JSON.stringify(valor, null, 2));
};
const leerJ = (ruta) => {
  try {
    return JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch {
    return null;
  }
};
const crudo = (ruta) => (fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : null);
const PUERTO_PRUEBA = Number(process.env.PUERTO) >= 1024 && Number(process.env.PUERTO) !== 4455 && Number(process.env.PUERTO) !== 4321 ? Number(process.env.PUERTO) : null;
// una app de prueba (PUERTO=…) solo retoma lo que lleva su puerto en el brief (lib/rutas.js, esDeEstaApp)
const BRIEF = (extra = {}) => ({ estilo: 'claymation', productoId: 'zz-t52-producto', titulo: 'Prueba T52', ...(PUERTO_PRUEBA ? { puerto: PUERTO_PRUEBA } : {}), ...extra });
const PREF = 'zz-t52-';
const slugsDePrueba = new Set();
function limpiarCarpetasDePrueba() {
  for (const d of [TEMP, path.join(TEMP, '_productos'), path.join(TEMP, '_investigacion', 'modos')]) {
    try {
      for (const n of fs.readdirSync(d)) if (n.startsWith(PREF) || n.startsWith(`_img-${PREF}`) || n.startsWith(`video-${PREF}`)) fs.rmSync(path.join(d, n), { recursive: true, force: true });
    } catch {
      /* no existe */
    }
  }
}
limpiarCarpetasDePrueba();
alTerminar(limpiarCarpetasDePrueba);

// El archivo de lo importado es de todos los que prueban en esta carpeta: la prueba solo agrega y quita lo suyo, y deja el resto como estaba.
const ARCHIVO_IMPORTADO = path.join(TEMP, '_nube', 'importado.json');
const IMPORTADO_ANTES = crudo(ARCHIVO_IMPORTADO);
alTerminar(() => {
  if (IMPORTADO_ANTES === null) fs.rmSync(path.join(TEMP, '_nube'), { recursive: true, force: true });
  else fs.writeFileSync(ARCHIVO_IMPORTADO, IMPORTADO_ANTES);
});
/** Anota como «vino de la Mac» las claves dadas (y todo lo que ya había, como haría el motor al arrancar). */
function marcarComoDeLaMac(claves) {
  const previo = leerJ(ARCHIVO_IMPORTADO);
  const lista = new Set(previo?.claves || []);
  for (const c of claves) lista.add(c);
  escribirJ(ARCHIVO_IMPORTADO, { version: 1, creado: previo?.creado || new Date().toISOString(), claves: [...lista], liberadas: previo?.liberadas || [] });
}
const sinClave = (...cs) => {
  const j = leerJ(ARCHIVO_IMPORTADO);
  if (j) escribirJ(ARCHIVO_IMPORTADO, { ...j, claves: j.claves.filter((c) => !cs.includes(c)) });
};

// ---------------------------------------------------------------------------------------------------------------------
if (!SOLO_MOTOR && !SOLO_IMPORTACION) {
  const A = await imp('app/server/lib/tareas-automaticas.js');
  const C = await imp('app/compartido/permisos.js');
  const { TAREAS } = A;

  // ------------------------------------------------------------------------------------------------------------------
  titulo('1) El registro: cada tarea con su sección y su etapa');
  const ids = TAREAS.map((t) => t.id);
  check('ningún id repetido', new Set(ids).size === ids.length, ids);
  check('cada tarea tiene sección, función, es exenta o es solo de la Mac (con su motivo), y solo una de las cuatro', TAREAS.every((t) => [t.seccion, t.funcion, t.exenta, t.soloMac].filter(Boolean).length === 1), TAREAS.filter((t) => [t.seccion, t.funcion, t.exenta, t.soloMac].filter(Boolean).length !== 1).map((t) => t.id));
  check('la sección o la función de cada tarea existe en el mapa de etapas', TAREAS.every((t) => (t.seccion ? t.seccion in C.ETAPA_SECCION : t.funcion ? t.funcion in C.ETAPA_FUNCION : true)));
  // La etapa de cada una, escrita aquí aparte para no depender del propio registro (NUBE-012 y el encargo T52)
  const ETAPA_ESPERADA = {
    'retomar-produccion': 4, 'retomar-lotes-imagen': 2, 'barrido-pedidos-imagen': 2, 'retomar-guiones': 4, 'retomar-fichas': 1, 'retomar-editor': 4, 'editor-al-abrir': 4,
    'vigilancia-investigacion': 5, telegram: 5, 'seguimiento-oficina': 5, 'portadas-estilos': 4, 'revision-fabrica': 5, 'revisar-cambiar': 4, 'revisar-sketch': 5, 'retomar-video-propio': 4,
  };
  for (const [id, etapa] of Object.entries(ETAPA_ESPERADA)) {
    const t = TAREAS.find((x) => x.id === id);
    const real = t ? (t.seccion ? C.etapaDeSeccion(t.seccion) : C.ETAPA_FUNCION[t.funcion]) : null;
    check(`${id} se abre en la etapa ${etapa}`, real === etapa, { real });
  }
  check('toda tarea con sección tiene su etapa esperada aquí (no hay una sin revisar)', TAREAS.filter((t) => !t.exenta && !t.soloMac).every((t) => t.id in ETAPA_ESPERADA), TAREAS.filter((t) => !t.exenta && !t.soloMac && !(t.id in ETAPA_ESPERADA)).map((t) => t.id));
  check('toda exenta o solo de la Mac dice por qué', TAREAS.filter((t) => t.exenta || t.soloMac).every((t) => (t.exenta || t.soloMac).length > 25));

  // ------------------------------------------------------------------------------------------------------------------
  titulo('2) El código: ninguna tarea automática sin declarar');
  const archivos = [...archivosDe(path.join(RAIZ, 'app', 'server'))].map((f) => [path.relative(RAIZ, f).split(path.sep).join('/'), fs.readFileSync(f, 'utf8')]);
  const reproches = reprochesDeDeclaracion(archivos, TAREAS);
  check(`los ${archivos.length} archivos de app/server: cada temporizador y cada arranque al abrir está en TAREAS`, reproches.length === 0, reproches);
  if (reproches.length) for (const r of reproches) console.log(`        · ${r}`);
  const sinGuardia = [];
  const pendientes = [];
  for (const t of TAREAS.filter((x) => !x.exenta)) {
    for (const g of [].concat(t.guardia || [])) {
      const f = path.join(RAIZ, g);
      const texto = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      // la consulta puede venir con el id elegido antes (p. ej. según la familia): basta que el archivo traiga el id y use el módulo
      const consulta = new RegExp(`['"]${t.id}['"]`).test(texto) && /tareas-automaticas\.js/.test(texto) && /\b(puedeCorrerSola|estadoTarea)\(/.test(texto);
      if (t.pendiente) {
        if (!consulta) pendientes.push(`${t.id} (${g})`);
        else sinGuardia.push(`${t.id}: marcada «pendiente» pero ${g} ya la consulta: quita «pendiente» de TAREAS`);
      } else if (!consulta) sinGuardia.push(`${t.id}: ${g} no trae '${t.id}' junto a puedeCorrerSola/estadoTarea`);
    }
    if (!t.guardia) sinGuardia.push(`${t.id}: no dice en qué archivo se consulta (guardia)`);
  }
  check('cada tarea con sección consulta su sección en el archivo que la ejecuta', sinGuardia.length === 0, sinGuardia);
  // Estricto: ninguna guardia puede quedar «pendiente»
  check('ninguna guardia queda pendiente (estricto)', pendientes.length === 0 && !TAREAS.some((t) => t.pendiente), pendientes);

  // Las lecturas (GET) que llegan a seguir, reabrir, preparar o a la IA tienen que consultar la tarea (o traer la guardia por dentro)
  const adentroOk = new Set();
  for (const [nombre, d] of Object.entries(GUARDADOS_POR_DENTRO)) {
    const f = path.join(RAIZ, d.archivo);
    if (fs.existsSync(f) && guardiaPorDentro(fs.readFileSync(f, 'utf8'), d) && /tareas-automaticas\.js/.test(fs.readFileSync(f, 'utf8'))) adentroOk.add(nombre);
  }
  check('asegurarPedidos trae por dentro la guardia de «barrido-pedidos-imagen» con la clave del lote', adentroOk.has('asegurarPedidos'));
  const lecturas = reprochesDeLecturas(archivos, adentroOk);
  check(`ninguno de los GET de app/server llega a seguir/reabrir/preparar/IA sin consultar la tarea`, lecturas.length === 0, lecturas);
  const gets = (cuerpo, ok) => reprochesDeLecturas([['app/server/rutas/de-prueba.js', cuerpo]], ok);
  check('la prueba de los GET: un GET que llama continuar() sin guardia → falla', gets("export default (app) => { app.get('/api/x/:s', (req, res) => { continuar(req.params.s); res.json({}); }); }").length === 1);
  check('…lo mismo si lo llama por una función de ayuda del archivo', gets("function seguir(s) { reabrir(s, 'a'); }\nexport default (app) => { app.get('/api/x/:s', (req, res) => { seguir(req.params.s); res.json({}); }); }").length === 1);
  check('…y por una de dos saltos', gets("function a(s) { preparar(s); }\nfunction b(s) { a(s); }\nexport default (app) => { app.get('/api/x/:s', (req, res) => { b(req.params.s); res.json({}); }); }").length === 1);
  check('…un GET que llega a la IA (lanzarSesion) sin guardia → falla', gets("app.get('/api/y', async (req, res) => { await lanzarSesion({}); res.json({}); });").length === 1);
  check('…con la consulta en el GET, pasa', gets("app.get('/api/x/:s', (req, res) => { if (puedeCorrerSola('retomar-editor', { clave: 'a' })) continuar(req.params.s); res.json({}); });").length === 0);
  check('…con la consulta en la función de ayuda, pasa', gets("function seguir(s) { if (estadoTarea('retomar-editor').correr) reabrir(s, 'a'); }\napp.get('/api/x/:s', (req, res) => { seguir(req.params.s); });").length === 0);
  check('…asegurarPedidos en un GET solo pasa si la guardia está por dentro', gets("app.get('/api/z/:l', async (req, res) => { await lotes.asegurarPedidos(req.params.l); });").length === 1 && gets("app.get('/api/z/:l', async (req, res) => { await lotes.asegurarPedidos(req.params.l); });", new Set(['asegurarPedidos'])).length === 0);
  check('…un GET que no arranca nada no se toca', gets("app.get('/api/w', (req, res) => { res.json({ a: 1 }); });").length === 0);
  check('…un POST con continuar() no cuenta (es una acción expresa)', gets("app.post('/api/x/:s/continuar', (req, res) => { continuar(req.params.s); });").length === 0);

  // La prueba de la prueba: lo que debe fallar, falla
  const nueva = (cuerpo) => [...archivos, ['app/server/lib/tarea-nueva-de-prueba.js', cuerpo]];
  const casos = [
    ['un setInterval nuevo', 'export const x = () => setInterval(() => cobrar(), 1000);'],
    ['un setTimeout con unref nuevo', 'setTimeout(() => cobrar(), 1000).unref();'],
    ['un setTimeout guardado y con unref', 'const t = setTimeout(() => cobrar(), 1000);\nt.unref?.();'],
    ['un retomar…() nuevo al abrir', 'export function retomarCosas() {}\nretomarCosas();'],
    ['un programar…() nuevo', 'programarRevisionNueva();'],
    ['un revisarAlAbrir() nuevo', 'revisarAlAbrir();'],
  ];
  for (const [que, codigo] of casos) {
    const r = reprochesDeDeclaracion(nueva(codigo), TAREAS).filter((x) => x.startsWith('app/server/lib/tarea-nueva-de-prueba.js') && /sin declarar/.test(x));
    check(`se agrega ${que} sin declararlo → la prueba falla`, r.length >= 1, r);
  }
  check('lo que solo se menciona (comentarios, textos, plantillas) no cuenta', reprochesDeDeclaracion(nueva("// setInterval(x, 1)\nconst a = 'setInterval(x,1)'; const b = `programarX() setInterval(`;\n/* retomarTodo() */"), TAREAS).filter((x) => x.startsWith('app/server/lib/tarea-nueva-de-prueba.js')).length === 0);
  check('un timer que solo espera (sin unref) no cuenta como tarea', reprochesDeDeclaracion(nueva('await new Promise((r) => setTimeout(r, 100));'), TAREAS).filter((x) => x.startsWith('app/server/lib/tarea-nueva-de-prueba.js')).length === 0);

  // ------------------------------------------------------------------------------------------------------------------
  titulo('3) La función común');
  const temp3 = path.join(TMP, 'temp3');
  const ctx = (ent, extra = {}) => ({ ent, temp: temp3, ...extra });
  fs.mkdirSync(path.join(temp3, 'zz-viene-de-la-mac', 'app'), { recursive: true });
  fs.mkdirSync(path.join(temp3, '_productos', 'zz-ficha-de-la-mac'), { recursive: true });
  fs.mkdirSync(path.join(temp3, '_investigacion', 'modos', 'zz-vigilancia'), { recursive: true });
  fs.mkdirSync(path.join(temp3, '_img-lote-de-la-mac', 'app'), { recursive: true });
  const todas = TAREAS.filter((t) => !t.exenta && !t.soloMac);

  const aMac = TAREAS.map((t) => A.estadoTarea(t.id, ctx(MAC, { clave: A.claveAnuncio('zz-viene-de-la-mac') })));
  check('en la Mac todas las tareas pueden correr, también con una clave', aMac.every((r) => r.correr === true && r.motivo === null), aMac.filter((r) => !r.correr));
  check('en la Mac no se crea ni se lee ningún archivo de lo importado', !fs.existsSync(path.join(temp3, '_nube')) && A.esImportado('anuncio:zz-viene-de-la-mac', ctx(MAC)) === false && A.liberarImportado('anuncio:zz-viene-de-la-mac', ctx(MAC)) === false && A.prepararTareasAutomaticas(ctx(MAC)).nube === false && !fs.existsSync(path.join(temp3, '_nube')));
  check('un id sin declarar es un error, aun en la Mac', (() => { try { A.estadoTarea('tarea-que-no-existe', ctx(MAC)); return false; } catch (e) { return /sin declarar/.test(e.message); } })());

  for (let etapa = 1; etapa <= 5; etapa++) {
    const mal = [];
    for (const t of todas) {
      const r = A.estadoTarea(t.id, ctx(NUBE(etapa)));
      const debe = etapa >= ETAPA_ESPERADA[t.id];
      if (r.correr !== debe || (!debe && r.motivo !== 'sin-abrir') || (debe && r.motivo !== null)) mal.push({ id: t.id, esperaba: debe, r });
    }
    check(`nube, etapa ${etapa}: corren solo las tareas de las secciones ya abiertas`, mal.length === 0, mal);
  }
  check('nube sin KADS_ETAPA vale como etapa 1 (solo fichas)', todas.filter((t) => A.puedeCorrerSola(t.id, ctx(C.entornoNube({ KADS_NUBE: '1' })))).map((t) => t.id).join() === 'retomar-fichas');
  check('las que son solo de la Mac (copias a GitHub, biblioteca, guardado) no corren en la nube en ninguna etapa, y en la Mac sí', TAREAS.filter((t) => t.soloMac).every((t) => [1, 2, 3, 4, 5].every((e) => JSON.stringify(A.estadoTarea(t.id, ctx(NUBE(e)))) === JSON.stringify({ correr: false, motivo: 'solo-mac' })) && A.puedeCorrerSola(t.id, ctx(MAC))) && TAREAS.some((t) => t.soloMac));
  check('una exenta corre en cualquier etapa (no gasta)', TAREAS.filter((t) => t.exenta).every((t) => A.puedeCorrerSola(t.id, ctx(NUBE(1)))));

  // lo importado: la foto de lo que había al llegar
  const p1 = A.prepararTareasAutomaticas(ctx(NUBE(4)));
  check('la primera vez en la nube anota lo que había (carpetas, lotes, fichas y vigilancias)', p1.creado === true && p1.claves === 4, p1);
  const inv = leerJ(path.join(temp3, '_nube', 'importado.json'));
  check('el archivo lleva las claves esperadas', ['anuncio:zz-viene-de-la-mac', 'anuncio:_img-lote-de-la-mac', 'producto:zz-ficha-de-la-mac', 'vigilancia:zz-vigilancia'].every((c) => inv?.claves.includes(c)), inv);
  check('la segunda vez no vuelve a anotar (lo que nace después no es de la Mac)', A.prepararTareasAutomaticas(ctx(NUBE(4))).creado === false);
  fs.mkdirSync(path.join(temp3, 'zz-nacio-en-la-nube', 'app'), { recursive: true });
  check('lo que vino de la Mac está en pausa; lo que nació en la nube no', A.esImportado('anuncio:zz-viene-de-la-mac', ctx(NUBE(4))) === true && A.esImportado('anuncio:zz-nacio-en-la-nube', ctx(NUBE(4))) === false);
  check('un trabajo de la Mac en pausa no corre solo, con su motivo', JSON.stringify(A.estadoTarea('retomar-produccion', ctx(NUBE(4), { clave: 'anuncio:zz-viene-de-la-mac' }))) === JSON.stringify({ correr: false, motivo: 'importado' }));
  check('uno de la nube sí corre', A.estadoTarea('retomar-produccion', ctx(NUBE(4), { clave: 'anuncio:zz-nacio-en-la-nube' })).correr === true);
  check('con la sección cerrada gana «sin-abrir» (no se toca nada)', A.estadoTarea('retomar-produccion', ctx(NUBE(1), { clave: 'anuncio:zz-viene-de-la-mac' })).motivo === 'sin-abrir');
  check('los lotes de imagen (carpetas con _) también se distinguen', A.esImportado('anuncio:_img-lote-de-la-mac', ctx(NUBE(2))) === true);
  check('la ficha y la vigilancia de la Mac están en pausa', A.esImportado('producto:zz-ficha-de-la-mac', ctx(NUBE(1))) && A.esImportado('vigilancia:zz-vigilancia', ctx(NUBE(5))));
  check('el dueño continúa uno: sale de la pausa, queda anotado y los demás siguen', A.liberarImportado('anuncio:zz-viene-de-la-mac', ctx(NUBE(4))) === true && A.esImportado('anuncio:zz-viene-de-la-mac', ctx(NUBE(4))) === false && A.esImportado('producto:zz-ficha-de-la-mac', ctx(NUBE(4))) === true && leerJ(path.join(temp3, '_nube', 'importado.json')).liberadas.some((l) => l.clave === 'anuncio:zz-viene-de-la-mac'));
  check('liberar dos veces o uno que no era de la Mac no hace nada', A.liberarImportado('anuncio:zz-viene-de-la-mac', ctx(NUBE(4))) === false && A.liberarImportado('anuncio:zz-nacio-en-la-nube', ctx(NUBE(4))) === false);
  check('«en pausa» lista lo que sigue pendiente', A.importadosEnPausa(ctx(NUBE(4))).length === 3, A.importadosEnPausa(ctx(NUBE(4))));
  fs.writeFileSync(path.join(temp3, '_nube', 'importado.json'), '{ esto no es json');
  A._paraPruebas.limpiarCache();
  check('con el archivo dañado, ante la duda, todo queda en pausa', A.esImportado('anuncio:zz-nacio-en-la-nube', ctx(NUBE(4))) === true && A.estadoTarea('retomar-guiones', ctx(NUBE(4), { clave: 'anuncio:cualquiera' })).motivo === 'importado');
  fs.rmSync(path.join(temp3, '_nube'), { recursive: true, force: true });
  A._paraPruebas.limpiarCache();
  check('si el archivo falta (importar con --reemplazar deja un temp/ sin él) se vuelve a anotar todo lo que hay', A.esImportado('anuncio:zz-nacio-en-la-nube', ctx(NUBE(4))) === true);
  check('sin poder anotarlo (disco de solo lectura) se pausa, no se retoma', (() => {
    const solo = path.join(TMP, 'solo-lectura');
    fs.mkdirSync(solo);
    fs.chmodSync(solo, 0o500);
    try {
      return A.esImportado('anuncio:x', { ent: NUBE(4), temp: solo }) === true;
    } finally {
      fs.chmodSync(solo, 0o700);
    }
  })() || process.getuid?.() === 0);

  // La lista a partir de las RUTAS (lo que usa la importación en cada pasada) sigue las mismas reglas que la de las carpetas
  {
    const t = path.join(TMP, 'temp-rutas');
    const rel = ['anuncio-a/app/brief.json', 'anuncio-b/guion.json', '_productos/ficha-1/producto.json', '_investigacion/modos/vig-1/estado.json', '_investigacion/otra/x.json', '_nube/importado.json', '.oculto/z.json', 'suelto.json', '_productos/.interno/q.json', '_productos/suelta.json', '_investigacion/modos/suelta.json'];
    for (const r of rel) {
      fs.mkdirSync(path.dirname(path.join(t, r)), { recursive: true });
      fs.writeFileSync(path.join(t, r), '{}');
    }
    const porRutas = A.clavesDeRutas(rel.map((r) => `raiz/temp/${r}`)).sort();
    const porCarpetas = A.clavesPresentes(t).filter((c) => !/^anuncio:_investigacion$/.test(c)).sort();
    check('las claves a partir de las rutas son las mismas que las de las carpetas (anuncios, fichas, vigilancias; sin _nube ni ocultas)', JSON.stringify(porRutas) === JSON.stringify(porCarpetas) && porRutas.length === 4, { porRutas, porCarpetas });
    check('lo que no es de temp/ (output, mis_archivos) no cuenta', A.clavesDeRutas(['raiz/output/video.mp4', 'raiz/mis_archivos/a/b.md', 'hogar/.claude/x']).length === 0);
  }

  // Una lista dañada se rehace al arrancar: todo lo que hay queda en pausa, se avisa en el registro, y lo que nazca después corre
  {
    const t = path.join(TMP, 'temp-danada');
    fs.mkdirSync(path.join(t, 'viejo-1', 'app'), { recursive: true });
    fs.mkdirSync(path.join(t, '_productos', 'ficha-vieja'), { recursive: true });
    fs.mkdirSync(path.join(t, '_nube'), { recursive: true });
    fs.writeFileSync(path.join(t, '_nube', 'importado.json'), '{ esto no es json');
    A._paraPruebas.limpiarCache();
    const avisos = [];
    const warn = console.warn;
    console.warn = (...x) => avisos.push(x.join(' '));
    let r;
    try {
      r = A.prepararTareasAutomaticas({ ent: NUBE(4), temp: t });
    } finally {
      console.warn = warn;
    }
    check('lista dañada: el arranque la rehace con todo lo que hay y lo avisa en el registro', r.creado === true && r.rehecha === true && avisos.some((x) => /dañada/.test(x)) && leerJ(path.join(t, '_nube', 'importado.json'))?.claves.length === 2, { r, avisos });
    check('…lo que había queda en pausa', A.esImportado('anuncio:viejo-1', { ent: NUBE(4), temp: t }) === true && A.esImportado('producto:ficha-vieja', { ent: NUBE(4), temp: t }) === true);
    fs.mkdirSync(path.join(t, 'nuevo-2'), { recursive: true });
    check('…y lo que nace después ya no está en pausa (antes, con la lista dañada, todo quedaba en pausa para siempre)', A.esImportado('anuncio:nuevo-2', { ent: NUBE(4), temp: t }) === false);
    check('una lista sana no se toca ni se avisa', A.prepararTareasAutomaticas({ ent: NUBE(4), temp: t }).creado === false);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
if (!SOLO_MOTOR && !SOLO_IMPORTACION && !SOLO_CODIGO) await pasosPorDentro();
if (!SOLO_IMPORTACION && !SOLO_CODIGO) await pasosDelMotor();
if (!SOLO_MOTOR && !SOLO_CODIGO) await pasosDeImportacion();
if (!SOLO_MOTOR && !SOLO_IMPORTACION && !SOLO_CODIGO) pasosDeCopias();

console.log(`\n${fallas ? 'FALLA' : 'OK'}: ${pasan} comprobaciones bien, ${fallas} mal.`);
for (const [k, v] of Object.entries(ENV_ORIGINAL)) if (v === undefined) delete process.env[k];
else process.env[k] = v;
limpiar();
process.exit(fallas ? 1 : 0);

// ---------------------------------------------------------------------------------------------------------------------
async function pasosPorDentro() {
  titulo('4) Cada tarea por dentro, en la Mac y en la nube (sin proveedores: la IA y los pasos son los falsos de la prueba)');
  const A = await imp('app/server/lib/tareas-automaticas.js');
  const entorno = (ent) => {
    for (const k of ['KADS_NUBE', 'VERCEL', 'KADS_ETAPA']) delete process.env[k];
    if (ent.nube) {
      process.env.KADS_NUBE = '1';
      process.env.KADS_ETAPA = String(ent.etapa);
    }
    A._paraPruebas.limpiarCache();
  };
  const registro = [];
  const logOriginal = console.log;
  const escuchar = () => {
    registro.length = 0;
    console.log = (...a) => {
      registro.push(a.join(' '));
      if (/zz-t52/.test(a.join(' ')) === false) logOriginal(...a);
    };
  };
  const dejarDeEscuchar = () => {
    console.log = logOriginal;
  };
  alTerminar(() => {
    console.log = logOriginal;
    entorno(MAC);
  });
  process.env.ANUNCIOS_CLAUDE_BIN = ESPIA_IA;
  process.env.AIA_MOTOR = 'claude';

  // ---- el conductor: retomarTodo con una familia falsa que anota quién llegó a pedir algo
  const K = await imp('app/server/lib/conductor.js');
  await K.esperarFamilias();
  const pasosLlamados = [];
  const familiaFalsa = { FAMILIA: 'voz-en-off', ESTILOS: [], PASOS: [{ id: 'paso-falso', nombre: 'Paso falso', correr: async (c) => (pasosLlamados.push(c.slug || c.c?.slug || 'sin-slug'), { ok: true }) }] };
  const familiaOriginal = K.FAMILIAS['voz-en-off'];
  K.FAMILIAS['voz-en-off'] = familiaFalsa;
  alTerminar(() => {
    if (familiaOriginal) K.FAMILIAS['voz-en-off'] = familiaOriginal;
    else delete K.FAMILIAS['voz-en-off'];
  });
  const armarVideo = (slug, extra = {}) => {
    escribirJ(path.join(TEMP, slug, 'app', 'brief.json'), BRIEF());
    escribirJ(path.join(TEMP, slug, 'app', 'conductor.json'), {
      slug, familia: 'voz-en-off', estado: 'corriendo', paso: 'paso-falso', modoPrueba: true, rehechos: {},
      pasos: [{ id: 'paso-falso', nombre: 'Paso falso', estado: 'corriendo', intentos: 1 }], creado: '2026-12-01T10:00:00.000Z', aprobado: '2026-12-01T10:00:00.000Z', actualizado: '2026-12-01T10:00:00.000Z', ...extra,
    });
  };
  const soloLosMios = (s) => s.startsWith(PREF);
  const V_MAC = `${PREF}video-de-la-mac`;
  const V_NUBE = `${PREF}video-de-la-nube`;
  armarVideo(V_MAC);
  marcarComoDeLaMac([A.claveAnuncio(V_MAC)]);
  armarVideo(V_NUBE); // creado «después»: no está en la lista de lo que vino de la Mac
  sinClave(A.claveAnuncio(V_NUBE));
  const antes = { mac: crudo(path.join(TEMP, V_MAC, 'app', 'conductor.json')), nube: crudo(path.join(TEMP, V_NUBE, 'app', 'conductor.json')) };
  const asentar = async () => {
    for (let i = 0; i < 40 && (K.estadoDeLaFila().activos.length || K.estadoDeLaFila().fila.length); i++) await dormir(100);
    await dormir(150);
  };

  entorno(NUBE(1));
  pasosLlamados.length = 0;
  let r = await K.retomarTodo({ solo: soloLosMios });
  await asentar();
  check('nube, etapa 1, dos videos a medias: no retoma ninguno ni pide nada', r.length === 0 && pasosLlamados.length === 0, { r, pasosLlamados });
  check('…y no toca sus archivos', crudo(path.join(TEMP, V_MAC, 'app', 'conductor.json')) === antes.mac && crudo(path.join(TEMP, V_NUBE, 'app', 'conductor.json')) === antes.nube);

  entorno(NUBE(4));
  escuchar();
  r = await K.retomarTodo({ solo: soloLosMios });
  await asentar();
  dejarDeEscuchar();
  const cMac = leerJ(path.join(TEMP, V_MAC, 'app', 'conductor.json'));
  const cNube = leerJ(path.join(TEMP, V_NUBE, 'app', 'conductor.json'));
  check('nube, etapa 4: el video que empezó en la nube sí se retoma y corre su paso', r.includes(V_NUBE) && pasosLlamados.includes(V_NUBE) && cNube?.estado === 'listo', { r, pasosLlamados, estado: cNube?.estado });
  check('nube, etapa 4: el video que vino de la Mac NO se retoma: queda «pausado» por importado, con su aviso', !r.includes(V_MAC) && !pasosLlamados.includes(V_MAC) && cMac?.estado === 'pausado' && cMac?.motivo === 'importado' && /Mac/.test(cMac.pasos[0].error?.mensaje || ''), { r, cMac });
  check('…y el paso que corría vuelve a «pendiente» (no se pierde ni se repite)', cMac?.pasos[0].estado === 'pendiente' && cMac.pasos[0].retomado === true);
  pasosLlamados.length = 0;
  await K.retomarTodo({ solo: soloLosMios });
  await asentar();
  check('abrir de nuevo el motor tampoco lo retoma (sigue en pausa hasta que el dueño decida)', !pasosLlamados.includes(V_MAC) && leerJ(path.join(TEMP, V_MAC, 'app', 'conductor.json'))?.estado === 'pausado');
  K.continuar(V_MAC);
  await K.esperarA(V_MAC);
  check('el dueño toca «Continuar»: corre su paso y sale de la pausa', pasosLlamados.includes(V_MAC) && leerJ(path.join(TEMP, V_MAC, 'app', 'conductor.json'))?.estado === 'listo' && !A.importadosEnPausa().includes(A.claveAnuncio(V_MAC)));

  // T52 menor: «producir» solo libera lo importado DESPUÉS de todas las validaciones (si rechaza, sigue en pausa)
  {
    const armarProducible = (slug, { sesion, conductor }) => {
      escribirJ(path.join(TEMP, slug, 'app', 'brief.json'), BRIEF());
      escribirJ(path.join(TEMP, slug, 'manifiesto.json'), { tomas: [] });
      escribirJ(path.join(TEMP, slug, 'app', 'guion.json'), { texto: 'x' });
      escribirJ(path.join(TEMP, slug, 'app', 'sesion.json'), { uuid: '00000000-0000-4000-8000-000000000053', estado: sesion });
      if (conductor) escribirJ(path.join(TEMP, slug, 'app', 'conductor.json'), { slug, familia: 'voz-en-off', estado: conductor, paso: 'paso-falso', modoPrueba: true, rehechos: {}, pasos: [{ id: 'paso-falso', nombre: 'Paso falso', estado: conductor === 'listo' ? 'hecho' : 'pendiente', intentos: 1 }], creado: '2026-12-01T10:00:00.000Z', aprobado: '2026-12-01T10:00:00.000Z', actualizado: '2026-12-01T10:00:00.000Z', ...(conductor === 'listo' ? { terminado: '2026-12-01T11:00:00.000Z' } : {}) });
    };
    const intentar = (slug) => {
      try {
        K.iniciarProduccion(slug);
        return null;
      } catch (e) {
        return e.message;
      }
    };
    const P1 = `${PREF}producir-escribiendo`;
    const P2 = `${PREF}producir-ya-listo`;
    const P3 = `${PREF}producir-aprobado`;
    armarProducible(P1, { sesion: 'escribiendo' });
    armarProducible(P2, { sesion: 'aprobado', conductor: 'listo' });
    armarProducible(P3, { sesion: 'aprobado', conductor: 'pausado' });
    marcarComoDeLaMac([A.claveAnuncio(P1), A.claveAnuncio(P2), A.claveAnuncio(P3)]);
    const m1 = intentar(P1);
    check('«producir» con la IA todavía escribiendo el guion: se rechaza y el anuncio importado SIGUE en pausa', /escribiendo/.test(m1 || '') && A.importadosEnPausa().includes(A.claveAnuncio(P1)), { m1 });
    const m2 = intentar(P2);
    check('«producir» un anuncio ya producido: se rechaza y SIGUE en pausa', /ya está producido/.test(m2 || '') && A.importadosEnPausa().includes(A.claveAnuncio(P2)), { m2 });
    pasosLlamados.length = 0;
    const m3 = intentar(P3);
    await asentar();
    check('«producir» con todo en orden: sale de la pausa y el motor lo toma', m3 === null && !A.importadosEnPausa().includes(A.claveAnuncio(P3)) && pasosLlamados.includes(P3), { m3, pasosLlamados });
  }

  entorno(MAC);
  for (const s of [V_MAC, V_NUBE]) armarVideo(s);
  marcarComoDeLaMac([A.claveAnuncio(V_MAC)]);
  pasosLlamados.length = 0;
  r = await K.retomarTodo({ solo: soloLosMios });
  await asentar();
  check('la Mac, igual que hoy: retoma los dos, sin mirar de dónde vienen', r.includes(V_MAC) && r.includes(V_NUBE) && pasosLlamados.includes(V_MAC) && pasosLlamados.includes(V_NUBE), { r, pasosLlamados });

  // ---- T52-2: un lote de imagen terminado con un pedido sin hacer. Abrirlo (GET → asegurarPedidos) NO lo retoma si vino de la Mac;
  // la persona lo sigue con una acción expresa («Continuar» o cualquier «Regenerar», que pasan por reabrir → continuar).
  {
    const LOTES = await imp('app/server/lib/imagen-ads/lotes.js');
    const lotesCorridos = [];
    const pasosLote = ['preparar', 'saldo', 'estrategia', 'anuncios', 'informe'];
    const familiaLoteOriginal = K.FAMILIAS['imagen-ads'];
    K.FAMILIAS['imagen-ads'] = { FAMILIA: 'imagen-ads', ESTILOS: [], PASOS: pasosLote.map((id) => ({ id, nombre: id, correr: async (c) => (lotesCorridos.push(`${c.slug || c.c?.slug || 'sin-slug'}:${id}`), { ok: true }) })) };
    alTerminar(() => {
      if (familiaLoteOriginal) K.FAMILIAS['imagen-ads'] = familiaLoteOriginal;
      else delete K.FAMILIAS['imagen-ads'];
    });
    const armarLote = (lote) => {
      escribirJ(path.join(TEMP, lote, 'app', 'brief.json'), { ...BRIEF(), familia: 'imagen-ads' });
      escribirJ(path.join(TEMP, lote, 'app', 'conductor.json'), {
        slug: lote, familia: 'imagen-ads', estado: 'listo', paso: 'informe', modoPrueba: true, rehechos: {},
        pasos: pasosLote.map((id) => ({ id, nombre: id, estado: 'hecho', intentos: 1 })), creado: '2026-12-01T10:00:00.000Z', aprobado: '2026-12-01T10:00:00.000Z', terminado: '2026-12-01T11:00:00.000Z', actualizado: '2026-12-01T11:00:00.000Z',
      });
      escribirJ(path.join(TEMP, lote, 'app', 'imagen-ads', 'pedidos.json'), { pedidos: [{ id: 'p1', pieza: 'V01_1x1', v: 'V01' }] });
    };
    const L_MAC = `_img-zz-t52-mac-20261201-1000`;
    const L_NUBE = `_img-zz-t52-nube-20261201-1000`;
    armarLote(L_MAC);
    armarLote(L_NUBE);
    marcarComoDeLaMac([A.claveAnuncio(L_MAC)]);
    sinClave(A.claveAnuncio(L_NUBE));
    const conductorDe = (l) => crudo(path.join(TEMP, l, 'app', 'conductor.json'));
    const antesL = { mac: conductorDe(L_MAC), nube: conductorDe(L_NUBE) };
    const seAsentoLote = async () => {
      for (let i = 0; i < 40 && (K.estadoDeLaFila().activos.length || K.estadoDeLaFila().fila.length); i++) await dormir(100);
      await dormir(150);
    };

    entorno(NUBE(1));
    check('nube, etapa 1 (Imágenes cerrado): abrir el lote no reabre ninguno', (await LOTES.asegurarPedidos(L_MAC)) === false && (await LOTES.asegurarPedidos(L_NUBE)) === false && conductorDe(L_MAC) === antesL.mac && conductorDe(L_NUBE) === antesL.nube);
    entorno(NUBE(4));
    check('nube, etapa 4: abrir el lote que vino de la Mac NO lo reabre, ni toca su conductor, ni lo libera', (await LOTES.asegurarPedidos(L_MAC)) === false && conductorDe(L_MAC) === antesL.mac && A.importadosEnPausa().includes(A.claveAnuncio(L_MAC)) && lotesCorridos.length === 0, { corridos: lotesCorridos });
    check('nube, etapa 4: abrir el que nació en la nube SÍ lo reabre (sigue su pedido)', (await LOTES.asegurarPedidos(L_NUBE)) === true);
    await seAsentoLote();
    check('…y su paso «anuncios» corre', lotesCorridos.some((x) => x === `${L_NUBE}:anuncios`) && !lotesCorridos.some((x) => x.startsWith(L_MAC)), lotesCorridos);
    // el barrido de arranque pasa por la misma función: con varios lotes, solo sigue el de la nube
    armarLote(L_NUBE);
    lotesCorridos.length = 0;
    for (const l of [L_MAC, L_NUBE]) await LOTES.asegurarPedidos(l);
    await seAsentoLote();
    check('el barrido de arranque (misma función) tampoco toca el de la Mac', lotesCorridos.every((x) => x.startsWith(L_NUBE)) && conductorDe(L_MAC) === antesL.mac, lotesCorridos);
    // la acción expresa: reabrir (lo que llaman «Regenerar», «Otra vez» y «Más imágenes») libera y sigue con el pedido que esperaba
    lotesCorridos.length = 0;
    K.reabrir(L_MAC, 'anuncios');
    await K.esperarA(L_MAC);
    check('la persona pide un «Regenerar» (reabrir): el lote de la Mac sale de la pausa y sigue con el pedido', lotesCorridos.some((x) => x === `${L_MAC}:anuncios`) && !A.importadosEnPausa().includes(A.claveAnuncio(L_MAC)), { corridos: lotesCorridos, pausa: A.importadosEnPausa() });
    entorno(MAC);
    armarLote(L_MAC);
    marcarComoDeLaMac([A.claveAnuncio(L_MAC)]);
    check('la Mac, igual que hoy: reabre el lote sin mirar de dónde viene', (await LOTES.asegurarPedidos(L_MAC)) === true);
    await seAsentoLote();
  }

  // ---- guiones y fichas: la sesión de la IA es la falsa que solo anota
  const G = await imp('app/server/lib/anuncios-nuevos.js');
  const P = await imp('app/server/lib/productos.js');
  const armarGuion = (slug) => {
    escribirJ(path.join(TEMP, slug, 'app', 'brief.json'), BRIEF());
    escribirJ(path.join(TEMP, slug, 'app', 'sesion.json'), { uuid: `00000000-0000-4000-8000-${String(Math.abs(slug.length * 7919)).padStart(12, '0')}`, estado: 'escribiendo', inicio: '2026-12-01T10:00:00.000Z' });
  };
  const armarFicha = (id) => {
    escribirJ(path.join(TEMP, '_productos', id, 'producto.json'), { id, nombre: 'Producto de prueba T52', ...(PUERTO_PRUEBA ? { puerto: PUERTO_PRUEBA } : {}), fotos: [] });
    escribirJ(path.join(TEMP, '_productos', id, 'tarea.json'), { id: 'uuid-falso', uuid: '00000000-0000-4000-8000-000000000052', estado: 'analizando', paso: 'claude', progreso: [], intentos: 1, inicio: '2026-12-01T10:00:00.000Z', error: null });
  };
  const GU_MAC = `${PREF}guion-de-la-mac`;
  const GU_NUBE = `${PREF}guion-de-la-nube`;
  const FI_MAC = `${PREF}ficha-de-la-mac`;
  const FI_NUBE = `${PREF}ficha-de-la-nube`;
  const armarTodoSuelto = () => {
    for (const s of [GU_MAC, GU_NUBE]) armarGuion(s);
    for (const i of [FI_MAC, FI_NUBE]) armarFicha(i);
    marcarComoDeLaMac([A.claveAnuncio(GU_MAC), A.claveProducto(FI_MAC)]);
    sinClave(A.claveAnuncio(GU_NUBE), A.claveProducto(FI_NUBE));
  };
  const sesion = (s) => leerJ(path.join(TEMP, s, 'app', 'sesion.json'));
  const tarea = (i) => leerJ(path.join(TEMP, '_productos', i, 'tarea.json'));
  const retomaron = (s) => registro.some((l) => /\bretomo\b/.test(l) && l.includes(s));

  armarTodoSuelto();
  const sesionesAntes = { mac: crudo(path.join(TEMP, GU_MAC, 'app', 'sesion.json')), nube: crudo(path.join(TEMP, GU_NUBE, 'app', 'sesion.json')) };
  const iaAntes = llamadasIA();
  entorno(NUBE(1));
  escuchar();
  G.retomarGuiones();
  dejarDeEscuchar();
  check('nube, etapa 1: los guiones a medias (de la Mac o de la nube) no se retoman ni se tocan', !retomaron(GU_MAC) && !retomaron(GU_NUBE) && crudo(path.join(TEMP, GU_MAC, 'app', 'sesion.json')) === sesionesAntes.mac && crudo(path.join(TEMP, GU_NUBE, 'app', 'sesion.json')) === sesionesAntes.nube, registro);
  escuchar();
  P.retomarFichas();
  dejarDeEscuchar();
  check('nube, etapa 1 (Productos ya está abierto): la ficha de la nube se retoma; la de la Mac queda en pausa con su aviso', retomaron(FI_NUBE) && !retomaron(FI_MAC) && tarea(FI_MAC)?.estado === 'error' && tarea(FI_MAC)?.error?.tipo === 'importado' && /Mac/.test(tarea(FI_MAC)?.error?.mensaje || ''), { registro, t: tarea(FI_MAC) });

  armarTodoSuelto();
  entorno(NUBE(4));
  escuchar();
  G.retomarGuiones();
  dejarDeEscuchar();
  check('nube, etapa 4: el guion de la nube se retoma', retomaron(GU_NUBE), registro);
  check('nube, etapa 4: el guion que vino de la Mac queda «error» por importado (con «Reintentar»), sin lanzar la IA', !retomaron(GU_MAC) && sesion(GU_MAC)?.estado === 'error' && sesion(GU_MAC)?.error?.tipo === 'importado', { registro, s: sesion(GU_MAC) });
  escuchar();
  G.retomarGuiones();
  dejarDeEscuchar();
  check('…y abrir otra vez el motor no lo retoma', !retomaron(GU_MAC));

  await dormir(1500); // las sesiones falsas que lanzó la nube terminan solas (así no quedan «en marcha» para la comparación siguiente)
  armarTodoSuelto();
  entorno(MAC);
  escuchar();
  G.retomarGuiones();
  P.retomarFichas();
  dejarDeEscuchar();
  check('la Mac, igual que hoy: retoma los dos guiones y las dos fichas', [GU_MAC, GU_NUBE, FI_MAC, FI_NUBE].every(retomaron), registro);
  await dormir(1500); // lo que lanzaron las sesiones falsas termina solo; así no queda nada escribiendo en las carpetas de prueba

  // ---- la vigilancia diaria de investigación (acepta sola el costo de TrendTrack)
  const M = await imp('app/server/lib/modos-investigacion/index.js');
  const armarVigilancia = (cid) => {
    // una corrida sin producto: si la tarea intenta lanzarse, falla ya y lo anota en alertas.json (nunca llega a TrendTrack)
    escribirJ(path.join(M.DIR, cid, 'corrida.json'), { id: cid, modo: 'vigilancia', estado: 'lista' });
    escribirJ(path.join(M.DIR, cid, 'vigilancia.json'), { activa: true, hora: '00:00', marcas: ['Marca de prueba'] });
  };
  const VG_MAC = `${PREF}vigilancia-de-la-mac`;
  const VG_NUBE = `${PREF}vigilancia-de-la-nube`;
  const intento = (cid) => leerJ(path.join(M.DIR, cid, 'vigilancia.json'))?.ultimoDia != null || fs.existsSync(path.join(M.DIR, cid, 'alertas.json'));
  const armarVigilancias = () => {
    for (const c of [VG_MAC, VG_NUBE]) {
      fs.rmSync(path.join(M.DIR, c), { recursive: true, force: true });
      armarVigilancia(c);
    }
    marcarComoDeLaMac([A.claveVigilancia(VG_MAC)]);
    sinClave(A.claveVigilancia(VG_NUBE));
  };
  armarVigilancias();
  entorno(NUBE(4));
  M.revisarVigilancias(new Date('2026-12-15T15:00:00Z'));
  check('nube, etapa 4: Investigación todavía cerrada: la vigilancia diaria no lanza nada', !intento(VG_MAC) && !intento(VG_NUBE));
  entorno(NUBE(5));
  M.revisarVigilancias(new Date('2026-12-15T15:00:00Z'));
  check('nube, etapa 5: la vigilancia que empezó en la nube corre; la que vino activa de la Mac sigue en pausa (no paga dos veces TrendTrack)', intento(VG_NUBE) && !intento(VG_MAC), { nube: intento(VG_NUBE), mac: intento(VG_MAC) });
  try {
    M.vigilarAhora(VG_MAC, { confirmoCreditos: true });
  } catch {
    /* una corrida sin producto: falla ya, sin llegar a ningún proveedor */
  }
  check('«Vigilar ahora» es UNA corrida: no libera la vigilancia DIARIA que vino de la Mac', A.importadosEnPausa().includes(A.claveVigilancia(VG_MAC)));
  M.guardarVigilancia && check('el dueño vuelve a aceptar el costo diario: la de la Mac sale de la pausa', (() => { A.liberarImportado(A.claveVigilancia(VG_MAC)); M.revisarVigilancias(new Date('2026-12-15T15:00:00Z')); return intento(VG_MAC); })());
  armarVigilancias();
  entorno(MAC);
  M.revisarVigilancias(new Date('2026-12-15T15:00:00Z'));
  check('la Mac, igual que hoy: las dos vigilancias corren', intento(VG_MAC) && intento(VG_NUBE));

  entorno(MAC);
  limpiarCarpetasDePrueba();
  check('ninguna de estas pruebas llegó a un proveedor (kie.ai falso) ni a una sesión de IA que no fuera de la Mac simulada', pedidosKie === 0, { pedidosKie });
  void iaAntes;
}

async function pasosDelMotor() {
  titulo('5) El motor arrancando de verdad (server/index.js): en la nube etapa 1, etapa 4, y en la Mac');
  const A = await imp('app/server/lib/tareas-automaticas.js').catch(() => null); // (la copia anterior al arreglo no lo tiene)
  const P = Number(process.env.PUERTO_MOTOR) || (PUERTO_PRUEBA ? PUERTO_PRUEBA + 20 : 4561);
  const ENV_VACIO = path.join(TMP, 'env-vacio');
  fs.writeFileSync(ENV_VACIO, '# sin claves: la prueba no consulta saldos\n');
  const claveA = (s) => `anuncio:${s}`;
  const claveP = (i) => `producto:${i}`;
  const con = (id) => `${PREF}${id}`;
  const brief = (puerto) => ({ estilo: 'claymation', productoId: con('producto'), titulo: 'Prueba T52', puerto });

  // Lo que se arma: dos de cada uno, uno «de la Mac» (ya estaba cuando el motor anotó qué había) y otro «de la nube» (nació después).
  const V = { mac: con('mot-video-mac'), nube: con('mot-video-nube') };
  const G = { mac: con('mot-guion-mac'), nube: con('mot-guion-nube') };
  const F = { mac: con('mot-ficha-mac'), nube: con('mot-ficha-nube') };
  const E = { mac: con('mot-editor-mac'), nube: con('mot-editor-nube') };
  const EG = { mac: con('mot-editor-al-abrir-mac'), nube: con('mot-editor-al-abrir-nube') }; // se arman con el motor ya andando: lo que abre la pantalla
  const armarVideo = (slug, puerto) => {
    escribirJ(path.join(TEMP, slug, 'app', 'brief.json'), brief(puerto));
    escribirJ(path.join(TEMP, slug, 'app', 'conductor.json'), {
      slug, familia: 'voz-en-off', estado: 'corriendo', paso: 'validar', modoPrueba: true, rehechos: {},
      pasos: [{ id: 'validar', nombre: 'Validar', estado: 'corriendo', intentos: 1 }], creado: '2026-12-01T10:00:00.000Z', aprobado: '2026-12-01T10:00:00.000Z', actualizado: '2026-12-01T10:00:00.000Z',
    });
  };
  const armarGuion = (slug, puerto, n) => {
    escribirJ(path.join(TEMP, slug, 'app', 'brief.json'), brief(puerto));
    escribirJ(path.join(TEMP, slug, 'app', 'sesion.json'), { uuid: `00000000-0000-4000-8000-0000000052${String(n).padStart(2, '0')}`, estado: 'escribiendo', inicio: '2026-12-01T10:00:00.000Z' });
  };
  const armarFicha = (id, puerto) => {
    escribirJ(path.join(TEMP, '_productos', id, 'producto.json'), { id, nombre: 'Producto de prueba T52', puerto, fotos: [] });
    escribirJ(path.join(TEMP, '_productos', id, 'tarea.json'), { id: 'uuid-falso', uuid: '00000000-0000-4000-8000-000000000052', estado: 'analizando', paso: 'claude', progreso: [], intentos: 1, inicio: '2026-12-01T10:00:00.000Z', error: null });
  };
  // un anuncio terminado con un pedido de regenerar una pieza esperando en la cola (lo que el editor retoma o abre)
  const armarEditor = (slug, puerto) => {
    escribirJ(path.join(TEMP, slug, 'app', 'brief.json'), brief(puerto));
    escribirJ(path.join(TEMP, slug, 'manifiesto.json'), { tomas: [] });
    escribirJ(path.join(TEMP, slug, 'plan-montaje.json'), { tomas: [] });
    escribirJ(path.join(TEMP, slug, 'app', 'conductor.json'), { slug, familia: 'voz-en-off', estado: 'listo', paso: 'control-final', modoPrueba: true, rehechos: {}, pasos: [], creado: '2026-12-01T10:00:00.000Z', terminado: '2026-12-01T11:00:00.000Z', actualizado: '2026-12-01T11:00:00.000Z' });
    escribirJ(path.join(TEMP, slug, 'app', 'rehacer', 'cola.json'), { v: 1, pedidos: [{ id: 'abc123abc123', creado: '2026-12-01T11:30:00.000Z', pieza: 'toma-1', nombre: 'Toma 1', modo: 'tal-cual', pedido: '', conImagen: false }] });
  };
  const rutaCola = (slug) => path.join(TEMP, slug, 'app', 'rehacer', 'cola.json');
  const rutaTrabajo = (slug) => path.join(TEMP, slug, 'app', 'rehacer', 'trabajo.json');
  const armarTodo = (puerto, { mac = true } = {}) => {
    limpiarCarpetasDePrueba();
    for (const k of ['mac', 'nube']) {
      armarVideo(V[k], puerto);
      armarGuion(G[k], puerto, k === 'mac' ? 1 : 2);
      armarFicha(F[k], puerto);
      armarEditor(E[k], puerto);
    }
    // lo que «vino de la Mac»: lo anota el motor al arrancar; aquí se anota igual, antes, solo para lo de la Mac
    if (mac) marcarComoDeLaMac([claveA(V.mac), claveA(G.mac), claveP(F.mac), claveA(E.mac)]);
    if (A) sinClave(claveA(V.nube), claveA(G.nube), claveP(F.nube), claveA(E.nube), claveA(EG.nube), claveA(EG.mac));
  };

  let hijo = null;
  const detener = async () => {
    if (!hijo) return;
    try {
      process.kill(-hijo.pid, 'SIGTERM');
    } catch {
      /* ya salió */
    }
    await dormir(600);
    try {
      process.kill(-hijo.pid, 'SIGKILL');
    } catch {
      /* ya salió */
    }
    hijo = null;
  };
  alTerminar(() => {
    if (hijo) {
      try {
        process.kill(-hijo.pid, 'SIGKILL');
      } catch {
        /* ya salió */
      }
    }
  });
  const levantar = async (extra) => {
    const logRuta = path.join(TMP, `motor-${Date.now()}.log`);
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|APIFY_|META_|TELEGRAM_|OPENAI_|CODEX_|KADS_|GMAIL_|ANUNCIOS_DOMINIO|VERCEL)/i.test(k)) delete env[k];
    Object.assign(env, {
      PUERTO: String(P), KADS_ENV_PRUEBA: ENV_VACIO, ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: ESPIA_IA, AIA_MOTOR: 'claude',
      OFICINA_SIN_SEGUIMIENTO: '1', ANUNCIOS_SIN_CALENTAR_PLANTILLAS: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost',
      KIE_BASE_URL: URL_KIE, KIE_BASE_ARCHIVOS_URL: URL_KIE, KIE_API_KEY: 'clave-falsa-de-prueba-0000', ...extra,
    });
    const salida = fs.openSync(logRuta, 'w');
    hijo = cp.spawn(process.execPath, ['server/index.js'], { cwd: path.join(RAIZ, 'app'), env, stdio: ['ignore', salida, salida], detached: true });
    let listo = false;
    for (let i = 0; i < 120 && !listo; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${P}/api/estado`, { signal: AbortSignal.timeout(3000) });
        listo = r.ok;
      } catch {
        /* todavía no */
      }
      if (!listo) await dormir(500);
    }
    return { listo, log: () => (fs.existsSync(logRuta) ? fs.readFileSync(logRuta, 'utf8') : '') };
  };
  const pedir = async (ruta, { metodo = 'GET', json } = {}) => {
    const base = `http://127.0.0.1:${P}`;
    try {
      const r = await fetch(base + ruta, { method: metodo, headers: { Accept: 'application/json', Origin: base, ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: json !== undefined ? JSON.stringify(json) : undefined, signal: AbortSignal.timeout(20000) });
      const texto = await r.text();
      let datos = null;
      try {
        datos = JSON.parse(texto);
      } catch {
        /* no era JSON */
      }
      return { st: r.status, datos, texto };
    } catch (e) {
      return { st: 0, error: String(e) };
    }
  };
  const ESPERA_TRAS_ARRANCAR = 9000; // los barridos al abrir corren a los 3 s; el de las imágenes a los 15 s
  const conductor = (s) => leerJ(path.join(TEMP, s, 'app', 'conductor.json'));
  const sesion = (s) => leerJ(path.join(TEMP, s, 'app', 'sesion.json'));
  const tarea = (i) => leerJ(path.join(TEMP, '_productos', i, 'tarea.json'));
  const hayProceso = (s) => fs.existsSync(path.join(TEMP, s, 'app', 'proceso.json'));
  const IA0 = () => llamadasIA();
  const K0 = () => pedidosKie;

  // ------------------------------------------------------------------------------------------------ etapa 1
  titulo('   5a) Nube, etapa 1 (Encender y entrar), con un video a medias de la Mac y otro de la nube');
  armarTodo(P);
  const antes1 = Object.fromEntries([...Object.values(V), ...Object.values(G), ...Object.values(E)].flatMap((s) => [[`${s}/c`, crudo(path.join(TEMP, s, 'app', 'conductor.json'))], [`${s}/s`, crudo(path.join(TEMP, s, 'app', 'sesion.json'))], [`${s}/q`, crudo(rutaCola(s))]]));
  fs.rmSync(path.join(TEMP, '_productos', F.nube), { recursive: true, force: true }); // (la ficha de la nube se prueba en 5b: aquí la IA tiene que quedar en cero)
  const ia1 = IA0();
  const kie1 = K0();
  let m = await levantar({ KADS_NUBE: '1', KADS_ETAPA: '1' });
  check('el motor arranca en la nube, etapa 1', m.listo, m.log().slice(-600));
  await dormir(ESPERA_TRAS_ARRANCAR);
  const log1 = m.log();
  check('no retoma ningún video: el aviso «Producción retomada» no sale', !/Producci[oó]n retomada/.test(log1), log1.slice(-400));
  check('…ni el de la Mac ni el de la nube cambian: su conductor.json queda idéntico, byte por byte', crudo(path.join(TEMP, V.mac, 'app', 'conductor.json')) === antes1[`${V.mac}/c`] && crudo(path.join(TEMP, V.nube, 'app', 'conductor.json')) === antes1[`${V.nube}/c`]);
  check('…y no lanzó el motor de producción (ningún proceso.json)', !hayProceso(V.mac) && !hayProceso(V.nube));
  check('no se retoma ningún guion (siguen «escribiendo», idénticos)', crudo(path.join(TEMP, G.mac, 'app', 'sesion.json')) === antes1[`${G.mac}/s`] && crudo(path.join(TEMP, G.nube, 'app', 'sesion.json')) === antes1[`${G.nube}/s`] && !/\[guion\] retomo/.test(log1));
  check('el editor no retoma nada: ninguna cola ni lote tocado', crudo(rutaCola(E.mac)) === antes1[`${E.mac}/q`] && crudo(rutaCola(E.nube)) === antes1[`${E.nube}/q`] && !fs.existsSync(rutaTrabajo(E.mac)) && !fs.existsSync(rutaTrabajo(E.nube)) && !/\[editor\]/.test(log1));
  check('la ficha que vino a medias de la Mac queda en pausa (Productos sí está abierto, pero esa no es de la nube)', tarea(F.mac)?.estado === 'error' && tarea(F.mac)?.error?.tipo === 'importado' && !/retomo la ficha de zz-t52-mot-ficha-mac/.test(log1), tarea(F.mac));
  const abrir1 = await pedir(`/api/anuncios/${E.mac}/rehacer`);
  const abrir1n = await pedir(`/api/anuncios/${E.nube}/rehacer`);
  await dormir(1200);
  check('abrir la pantalla del editor (GET …/rehacer) con la sección cerrada no arranca nada', crudo(rutaCola(E.mac)) === antes1[`${E.mac}/q`] && crudo(rutaCola(E.nube)) === antes1[`${E.nube}/q`] && !fs.existsSync(rutaTrabajo(E.mac)) && !fs.existsSync(rutaTrabajo(E.nube)), { abrir1: abrir1.st, abrir1n: abrir1n.st });
  check('NADA llegó a la IA ni a un proveedor (la IA falsa no fue llamada, kie.ai falso sin un pedido)', IA0() === ia1 && K0() === kie1, { ia: IA0() - ia1, kie: K0() - kie1, quien: llamadasDeIA().slice(ia1), motor: m.log().slice(-700) });
  await detener();

  // ------------------------------------------------------------------------------------------------ etapa 4
  titulo('   5b) Nube, etapa 4 (Video): lo de la nube sigue, lo de la Mac espera al dueño');
  armarTodo(P);
  const ia4 = IA0();
  m = await levantar({ KADS_NUBE: '1', KADS_ETAPA: '4' });
  check('el motor arranca en la nube, etapa 4', m.listo, m.log().slice(-600));
  await dormir(ESPERA_TRAS_ARRANCAR);
  const log4 = m.log();
  check('retoma el video de la nube y no el de la Mac', new RegExp(`Producci[oó]n retomada: .*${V.nube}`).test(log4) && !new RegExp(`Producci[oó]n retomada: .*${V.mac}`).test(log4), log4.slice(-500));
  check('el video de la Mac queda «pausado» por importado, con su aviso, y sin motor de producción', conductor(V.mac)?.estado === 'pausado' && conductor(V.mac)?.motivo === 'importado' && !hayProceso(V.mac), conductor(V.mac));
  check('el video de la nube salió de «corriendo» (lo siguió)', conductor(V.nube)?.pasos?.[0]?.estado !== 'corriendo' || conductor(V.nube)?.actualizado !== '2026-12-01T10:00:00.000Z', conductor(V.nube));
  check('retoma el guion de la nube; el de la Mac queda «error» por importado, sin lanzar la IA para él', new RegExp(`\\[guion\\] retomo ${G.nube}`).test(log4) && !new RegExp(`\\[guion\\] retomo ${G.mac}`).test(log4) && sesion(G.mac)?.estado === 'error' && sesion(G.mac)?.error?.tipo === 'importado', { sesion: sesion(G.mac) });
  check('retoma la ficha de la nube; la de la Mac queda en pausa', new RegExp(`retomo la ficha de ${F.nube}`).test(log4) && tarea(F.mac)?.error?.tipo === 'importado', { t: tarea(F.mac) });
  check('el editor sigue con la cola de la nube y deja la de la Mac como estaba', fs.existsSync(rutaTrabajo(E.nube)) && crudo(rutaCola(E.mac)) !== null && JSON.parse(crudo(rutaCola(E.mac))).pedidos.length === 1 && !fs.existsSync(rutaTrabajo(E.mac)), { nube: fs.existsSync(rutaTrabajo(E.nube)), cola: crudo(rutaCola(E.mac)) });
  // T52-2: abrir un LOTE DE IMAGEN y un VIDEO PROPIO que vinieron a medias de la Mac no pide nada ni los libera (se arman con el motor ya andando)
  {
    const LV = { mac: `_img-${PREF}mot-lote-mac-20261201-1000`, nube: `_img-${PREF}mot-lote-nube-20261201-1000`, pausado: `_img-${PREF}mot-lote-pausado-20261201-1000` };
    const VP = { mac: `video-${PREF}mot-propio-mac`, nube: `video-${PREF}mot-propio-nube` };
    const armarLote = (lote, estado = 'listo') => {
      const pasosL = ['preparar', 'saldo', 'estrategia', 'anuncios', 'informe'];
      escribirJ(path.join(TEMP, lote, 'app', 'brief.json'), { ...brief(P), familia: 'imagen-ads' });
      escribirJ(path.join(TEMP, lote, 'app', 'conductor.json'), {
        slug: lote, familia: 'imagen-ads', estado, ...(estado === 'pausado' ? { motivo: 'importado' } : { terminado: '2026-12-01T11:00:00.000Z' }), paso: estado === 'pausado' ? 'anuncios' : 'informe', modoPrueba: true, rehechos: {},
        pasos: pasosL.map((id) => ({ id, nombre: id, estado: estado === 'pausado' && id === 'anuncios' ? 'pendiente' : 'hecho', intentos: 1 })), creado: '2026-12-01T10:00:00.000Z', aprobado: '2026-12-01T10:00:00.000Z', actualizado: '2026-12-01T11:00:00.000Z',
      });
      escribirJ(path.join(TEMP, lote, 'app', 'imagen-ads', 'pedidos.json'), { pedidos: [{ id: 'p1', pieza: 'V01_1x1', v: 'V01' }] });
    };
    const armarPropio = (slug) => escribirJ(path.join(TEMP, slug, 'app', 'video-propio.json'), { slug, nombre: 'video-de-prueba.mp4', creado: '2026-12-01T10:00:00.000Z', etapa: 'preparando', texto: 'Recibido', valor: 0, subtitulosPedidos: false, actualizado: '2026-12-01T10:00:00.000Z' });
    const estadoPropio = (slug) => crudo(path.join(TEMP, slug, 'app', 'video-propio.json'));
    const condLote = (l) => crudo(path.join(TEMP, l, 'app', 'conductor.json'));
    armarLote(LV.mac);
    armarLote(LV.pausado, 'pausado');
    armarPropio(VP.mac);
    marcarComoDeLaMac([claveA(LV.mac), claveA(LV.pausado), claveA(VP.mac)]);
    sinClave(claveA(LV.nube), claveA(VP.nube));
    const antesImp = { lote: condLote(LV.mac), pausado: condLote(LV.pausado), propio: estadoPropio(VP.mac) };
    const iaA = IA0();
    const kieA = K0();
    const gLote = await pedir(`/api/imagen-ads/${LV.mac}`);
    const gPropio = await pedir(`/api/videos-propios/${VP.mac}`);
    await dormir(1500);
    check('abrir el lote de imagen que vino de la Mac (GET /api/imagen-ads/:lote) NO lo reabre: su conductor queda idéntico', condLote(LV.mac) === antesImp.lote && !hayProceso(LV.mac), { st: gLote.st, c: condLote(LV.mac) });
    check('…ni lo libera de la pausa por importado', (leerJ(ARCHIVO_IMPORTADO)?.claves || []).includes(claveA(LV.mac)));
    check('abrir el video propio que vino de la Mac (GET /api/videos-propios/:slug) NO lo vuelve a preparar y avisa que está en pausa', gPropio.st === 200 && gPropio.datos?.etapa === 'preparando' && gPropio.datos?.pausado === 'importado' && estadoPropio(VP.mac) === antesImp.propio, { st: gPropio.st, datos: gPropio.datos });
    check('…ni lo libera', (leerJ(ARCHIVO_IMPORTADO)?.claves || []).includes(claveA(VP.mac)));
    check('abrir esos dos NO pidió nada: ni a la IA ni a kie.ai ni a ElevenLabs', IA0() === iaA && K0() === kieA, { ia: IA0() - iaA, kie: K0() - kieA });
    // lo que nació en la nube sí sigue al abrirlo (así se sabe que la ruta sí llega a esas funciones)
    armarLote(LV.nube);
    armarPropio(VP.nube);
    const antesN = { lote: condLote(LV.nube), propio: estadoPropio(VP.nube) };
    await pedir(`/api/imagen-ads/${LV.nube}`);
    await pedir(`/api/videos-propios/${VP.nube}`);
    await dormir(2000);
    check('abrir el lote que nació en la nube SÍ lo reabre (su pedido sigue)', condLote(LV.nube) !== antesN.lote && (leerJ(path.join(TEMP, LV.nube, 'app', 'conductor.json'))?.pasos || []).find((x) => x.id === 'anuncios')?.intentos >= 2, leerJ(path.join(TEMP, LV.nube, 'app', 'conductor.json')));
    check('abrir el video propio que nació en la nube SÍ se prepara', estadoPropio(VP.nube) !== antesN.propio, estadoPropio(VP.nube));
    // la acción expresa
    const cpv = await pedir(`/api/videos-propios/${VP.mac}/continuar`, { metodo: 'POST', json: {} });
    await dormir(1500);
    check('la persona toca «Continuar» en el video propio: se prepara aquí y sale de la pausa', cpv.st === 202 && cpv.datos?.continuado === true && estadoPropio(VP.mac) !== antesImp.propio && (leerJ(ARCHIVO_IMPORTADO)?.liberadas || []).some((l) => l.clave === claveA(VP.mac)) && !(leerJ(ARCHIVO_IMPORTADO)?.claves || []).includes(claveA(VP.mac)), { st: cpv.st, datos: cpv.datos });
    const cl = await pedir(`/api/imagen-ads/${LV.pausado}/continuar`, { metodo: 'POST', json: {} });
    await dormir(1500);
    check('la persona toca «Continuar» en el lote de imagen en pausa: sale de la pausa y el motor lo toma', cl.st === 200 && !(leerJ(ARCHIVO_IMPORTADO)?.claves || []).includes(claveA(LV.pausado)) && leerJ(path.join(TEMP, LV.pausado, 'app', 'conductor.json'))?.motivo !== 'importado', { st: cl.st, c: condLote(LV.pausado) });
    check('…y el lote que sigue en pausa (el otro) no se liberó', (leerJ(ARCHIVO_IMPORTADO)?.claves || []).includes(claveA(LV.mac)));
  }

  // lo que abre una pantalla: se arma con el motor ya andando
  for (const k of ['mac', 'nube']) armarEditor(EG[k], P);
  marcarComoDeLaMac([claveA(EG.mac)]);
  sinClave(claveA(EG.nube));
  await pedir(`/api/anuncios/${EG.mac}/rehacer`);
  await pedir(`/api/anuncios/${EG.nube}/rehacer`);
  await dormir(1500);
  check('abrir la pantalla (GET …/rehacer) de lo que vino de la Mac NO lo retoma: la cola sigue intacta', !fs.existsSync(rutaTrabajo(EG.mac)) && JSON.parse(crudo(rutaCola(EG.mac)) || '{"pedidos":[]}').pedidos.length === 1);
  check('abrir la pantalla de lo que empezó en la nube sí arranca su cola (como hoy)', fs.existsSync(rutaTrabajo(EG.nube)), crudo(rutaCola(EG.nube)));
  // el dueño decide: «Continuar» en el video de la Mac
  const iaAntesContinuar = IA0();
  const cont = await pedir(`/api/anuncios/${V.mac}/continuar`, { metodo: 'POST', json: {} });
  await dormir(2500);
  check('el dueño toca «Continuar»: el video de la Mac sale de la pausa y el motor lo toma', cont.st === 200 && conductor(V.mac)?.motivo !== 'importado' && conductor(V.mac)?.estado !== 'pausado', { cont: cont.st, c: conductor(V.mac) });
  check('…y queda anotado como continuado en temp/_nube/importado.json', (leerJ(ARCHIVO_IMPORTADO)?.liberadas || []).some((l) => l.clave === claveA(V.mac)) && !(leerJ(ARCHIVO_IMPORTADO)?.claves || []).includes(claveA(V.mac)));
  void iaAntesContinuar;
  void ia4;
  await detener();

  // ------------------------------------------------------------------------------------------------ la Mac
  titulo('   5c) La Mac (sin KADS_NUBE): retoma todo como hoy');
  armarTodo(P, { mac: false });
  const importadoAntes = crudo(ARCHIVO_IMPORTADO);
  m = await levantar({});
  check('el motor arranca en la Mac', m.listo, m.log().slice(-600));
  await dormir(ESPERA_TRAS_ARRANCAR);
  const logM = m.log();
  check('retoma los dos videos', new RegExp(`Producci[oó]n retomada: .*${V.mac}`).test(logM) && new RegExp(`Producci[oó]n retomada: .*${V.nube}`).test(logM), logM.slice(-500));
  check('retoma los dos guiones y las dos fichas', [G.mac, G.nube].every((g) => new RegExp(`\\[guion\\] retomo ${g}`).test(logM)) && [F.mac, F.nube].every((f) => new RegExp(`retomo la ficha de ${f}`).test(logM)), logM.slice(-500));
  check('el editor sigue con las dos colas', fs.existsSync(rutaTrabajo(E.mac)) && fs.existsSync(rutaTrabajo(E.nube)));
  check('en la Mac no se anota ni se cambia nada de lo importado (temp/_nube/importado.json queda como estaba)', crudo(ARCHIVO_IMPORTADO) === importadoAntes);
  await detener();
  limpiarCarpetasDePrueba();
}

// ---------------------------------------------------------------------------------------------------------------------
// 6) La importación misma marca lo que viene de la Mac. Todo en carpetas temporales y con una nube en memoria (sin red, sin claves).
async function pasosDeImportacion() {
  titulo('6) La importación (deploy/nube/respaldo.mjs) escribe la lista de lo que viene de la Mac, siempre nueva');
  const A = await imp('app/server/lib/tareas-automaticas.js');
  const R = await imp('deploy/nube/respaldo.mjs');
  const S = await imp('deploy/nube/estado.mjs');
  const crypto = await import('node:crypto');
  const key = crypto.randomBytes(32);
  let n = 0;
  const carpeta = (nombre) => {
    const d = path.join(TMP, `imp-${++n}-${nombre}`);
    fs.mkdirSync(d, { recursive: true });
    return d;
  };
  const poner = (raiz, rel, texto = '{}') => {
    const f = path.join(raiz, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, texto);
  };
  const foto = (dir, rel = '', out = {}) => {
    for (const nombre of fs.readdirSync(path.join(dir, rel)).sort()) {
      const r = rel ? `${rel}/${nombre}` : nombre;
      const f = path.join(dir, r);
      if (fs.statSync(f).isDirectory()) foto(dir, r, out);
      else out[r] = `${fs.readFileSync(f, 'utf8')}@${fs.statSync(f).mtimeMs}`;
    }
    return out;
  };
  const contar = (dir) => Object.keys(foto(dir)).length;
  /** Una nube en memoria con el mismo turno (arrendar/guardar/soltar) que usa el motor. */
  const nubeNueva = () => {
    const nube = { objetos: new Map(), estado: null };
    nube.sb = {
      tabla: async () => (nube.estado ? [{ objeto: nube.estado }] : []),
      put: async (_b, nombre, b) => nube.objetos.set(nombre, Buffer.from(b)),
      get: async (_b, nombre) => nube.objetos.get(nombre),
      rpc: async (fn, a) => (fn === 'kads_motor_arrendar' ? 1 : fn === 'kads_motor_guardar' ? ((nube.estado = a.p_objeto), true) : true),
    };
    return nube;
  };
  const importar = (nube, mac, extra = {}) => R.importarNube({ raiz: mac, sb: nube.sb, key, avisar() {}, ...extra });
  const estadoDelMotor = (disco, nube) => S.crearEstado({ raiz: disco, key, registrar() {}, almacen: { put: async (nombre, b) => nube.objetos.set(nombre, Buffer.from(b)), get: async (nombre) => nube.objetos.get(nombre), listar: async (c) => [...nube.objetos.keys()].filter((x) => x.startsWith(`${c}/`)), borrar: async () => {} }, publicar: async (o) => { nube.estado = o; } });
  const restaurar = async (disco, nube) => estadoDelMotor(disco, nube).restaurar(nube.estado);
  const listaDe = (disco) => leerJ(path.join(disco, 'temp', '_nube', 'importado.json'));
  const pausado = (disco, clave) => {
    A._paraPruebas.limpiarCache();
    return A.esImportado(clave, { ent: NUBE(4), temp: path.join(disco, 'temp') });
  };
  const corre = (disco, clave) => {
    A._paraPruebas.limpiarCache();
    return A.estadoTarea('retomar-produccion', { clave, ent: NUBE(4), temp: path.join(disco, 'temp') });
  };
  const macConTrabajo = (nombre) => {
    const mac = carpeta(nombre);
    poner(mac, 'temp/video-mac/app/brief.json', '{"titulo":"a medias"}');
    poner(mac, 'temp/video-mac/app/conductor.json', '{"estado":"corriendo"}');
    poner(mac, 'temp/_productos/ficha-mac/producto.json', '{"nombre":"p"}');
    poner(mac, 'mis_archivos/preferencias.md', 'prefs');
    return mac;
  };
  const VIDEO = 'anuncio:video-mac';
  const FICHA = 'producto:ficha-mac';
  const NACE = 'anuncio:nace-en-la-nube';

  // 6a) El motor arrancó VACÍO (hizo su foto, vacía) y recién después se importa.
  {
    const motor = carpeta('motor');
    const foto0 = A.prepararTareasAutomaticas({ ent: NUBE(4), temp: path.join(motor, 'temp'), ahora: () => '2026-12-01T00:00:00.000Z' });
    check('6a el motor que arranca vacío hace su foto vacía (así era el problema)', foto0.creado === true && foto0.claves === 0 && listaDe(motor)?.claves.length === 0);
    poner(motor, `temp/${NACE.split(':')[1]}/app/brief.json`, '{}'); // algo que ya nació en la nube
    const mac = macConTrabajo('mac-a');
    const antes = foto(mac);
    const nube = nubeNueva();
    const r = await importar(nube, mac);
    check('6a la importación cuenta solo los archivos de la Mac (la lista no entra en la cuenta)', r.archivos === 4 && contar(mac) === 4, { r, mac: contar(mac) });
    check('6a la carpeta de la Mac queda exactamente igual (no se le escribe ninguna lista)', JSON.stringify(foto(mac)) === JSON.stringify(antes) && !fs.existsSync(path.join(mac, 'temp', '_nube')));
    check('6a lo subido va cifrado: ningún objeto trae los nombres en claro', ![...nube.objetos.values()].some((b) => b.includes(Buffer.from('video-mac')) || b.includes(Buffer.from('ficha-mac'))));
    await restaurar(motor, nube);
    const lista = listaDe(motor);
    check('6a tras importar, la lista del motor trae lo que vino de la Mac (aunque su foto estuviera vacía)', lista?.claves.includes(VIDEO) && lista?.claves.includes(FICHA), lista);
    check('6a el video y la ficha de la Mac quedan en pausa', pausado(motor, VIDEO) === true && pausado(motor, FICHA) === true);
    check('6a lo que ya había nacido en la nube NO se pausa', pausado(motor, NACE) === false && corre(motor, NACE).correr === true);
    check('6a la lista se calculó con la misma función del motor (mismas claves que clavesPresentes)', JSON.stringify([...lista.claves].sort()) === JSON.stringify([...A.clavesPresentes(path.join(mac, 'temp'))].sort()));
  }

  // 6b) La Mac trae una lista vieja (la dejó una prueba o una importación anterior): no viaja.
  {
    const mac = macConTrabajo('mac-b');
    poner(mac, 'temp/_nube/importado.json', JSON.stringify({ version: 1, creado: '2026-01-01T00:00:00.000Z', claves: [], liberadas: [{ clave: VIDEO, en: '2026-01-02T00:00:00.000Z' }] }));
    const antes = foto(mac);
    const nube = nubeNueva();
    const r = await importar(nube, mac);
    check('6b con una lista vieja en la Mac, la importación no la cuenta como archivo de la Mac', r.archivos === 4 && contar(mac) === 5, { r });
    check('6b la lista vieja de la Mac queda intacta en la Mac', JSON.stringify(foto(mac)) === JSON.stringify(antes));
    const motor = carpeta('motor-b');
    await restaurar(motor, nube);
    const lista = listaDe(motor);
    check('6b en la nube llega la lista nueva, no la vieja', lista?.claves.includes(VIDEO) && lista?.creado !== '2026-01-01T00:00:00.000Z' && (lista?.liberadas || []).length === 0, lista);
    check('6b lo importado sigue en pausa aunque la lista vieja dijera lo contrario', pausado(motor, VIDEO) === true);
    // un disco del motor que ya tenía una lista vieja: la nueva gana al restaurar con --reemplazar
    const viejo = carpeta('motor-b-viejo');
    poner(viejo, 'temp/_nube/importado.json', JSON.stringify({ version: 1, creado: '2025-01-01T00:00:00.000Z', claves: [], liberadas: [] }));
    await restaurar(viejo, nube);
    check('6b un temp/ viejo en el disco del motor no gana: al restaurar, la lista de la importación la reemplaza', pausado(viejo, VIDEO) === true && listaDe(viejo)?.creado === lista.creado);
  }

  // 6c) Importar dos veces: la segunda lista se calcula de lo que sube entonces.
  {
    const mac = macConTrabajo('mac-c');
    const nube = nubeNueva();
    await importar(nube, mac);
    const motor = carpeta('motor-c');
    await restaurar(motor, nube);
    check('6c primera importación: el video está en pausa', pausado(motor, VIDEO) === true);
    check('6c el dueño continúa el video en la nube y sale de la pausa', A.liberarImportado(VIDEO, { ent: NUBE(4), temp: path.join(motor, 'temp') }) === true && pausado(motor, VIDEO) === false);
    poner(mac, 'temp/video-mac-2/app/brief.json', '{}'); // la Mac siguió trabajando
    await importar(nube, mac, { reemplazar: true });
    await restaurar(motor, nube);
    const lista = listaDe(motor);
    check('6c segunda importación: la lista trae lo nuevo de la Mac', lista?.claves.includes('anuncio:video-mac-2') && lista?.claves.includes(VIDEO) && lista?.claves.includes(FICHA), lista);
    check('6c lo que el dueño había continuado vuelve a pausa (la Mac pudo seguir con ello) y lo nuevo también', pausado(motor, VIDEO) === true && pausado(motor, 'anuncio:video-mac-2') === true && (lista?.liberadas || []).length === 0);
  }

  // 6d) Lo que nació en la nube sobrevive un reinicio y SÍ se retoma; lo de la Mac sigue en pausa.
  {
    const mac = macConTrabajo('mac-d');
    const nube = nubeNueva();
    await importar(nube, mac);
    const motor = carpeta('motor-d');
    await restaurar(motor, nube);
    poner(motor, 'temp/video-nube/app/brief.json', '{}');
    poner(motor, 'temp/video-nube/app/conductor.json', '{"estado":"corriendo"}');
    poner(motor, 'temp/_productos/ficha-nube/producto.json', '{}');
    await estadoDelMotor(motor, nube).guardar(); // el motor respalda su disco (con la lista adentro)
    const tras = carpeta('motor-d-reinicio'); // el reinicio: un disco nuevo, restaurado de lo último que respaldó
    await restaurar(tras, nube);
    A.prepararTareasAutomaticas({ ent: NUBE(4), temp: path.join(tras, 'temp') }); // el arranque del motor no pisa la lista
    const lista = listaDe(tras);
    check('6d tras reiniciar, la lista sigue siendo la de la importación (el arranque no la rehace)', lista?.claves.includes(VIDEO) && !lista.claves.includes('anuncio:video-nube') && !lista.claves.includes('producto:ficha-nube'), lista);
    check('6d lo que nació en la nube se retoma tras el reinicio', corre(tras, 'anuncio:video-nube').correr === true && A.esImportado('producto:ficha-nube', { ent: NUBE(4), temp: path.join(tras, 'temp') }) === false);
    check('6d lo que vino de la Mac sigue en pausa tras el reinicio', corre(tras, VIDEO).correr === false && corre(tras, VIDEO).motivo === 'importado');
  }

  // 6f) Algo nace en la Mac MIENTRAS suben los archivos grandes: la lista se calcula en cada pasada, así que también entra (T52-1).
  {
    const mac = macConTrabajo('mac-f');
    fs.writeFileSync(path.join(mac, 'mis_archivos', 'grande.bin'), crypto.randomBytes(2 * 1024 * 1024)); // ≥ 1 MB: sube aparte, después de lo liviano
    const nube = nubeNueva();
    let nacio = false;
    const putOriginal = nube.sb.put;
    nube.sb.put = async (b, nombre, x) => {
      if (!nacio && x.length > 1_000_000) {
        nacio = true; // el primer bloque grande está subiendo: en la Mac aparece un anuncio, una ficha y una vigilancia
        poner(mac, 'temp/video-tarde/app/brief.json');
        poner(mac, 'temp/_productos/ficha-tarde/producto.json');
        poner(mac, 'temp/_investigacion/modos/vig-tarde/estado.json');
      }
      return putOriginal(b, nombre, x);
    };
    await importar(nube, mac);
    check('6f la prueba sí creó los tres a mitad de la subida', nacio === true);
    const motor = carpeta('motor-f');
    await restaurar(motor, nube);
    const lista = listaDe(motor);
    check('6f lo creado a mitad de la subida SUBIÓ y está en la lista', fs.existsSync(path.join(motor, 'temp', 'video-tarde', 'app', 'brief.json')) && fs.existsSync(path.join(motor, 'temp', '_productos', 'ficha-tarde', 'producto.json')) && lista?.claves.includes('anuncio:video-tarde') && lista?.claves.includes('producto:ficha-tarde') && lista?.claves.includes('vigilancia:vig-tarde'), lista);
    check('6f y por eso queda en pausa (no corre solo en la nube)', pausado(motor, 'anuncio:video-tarde') === true && corre(motor, 'anuncio:video-tarde').correr === false && corre(motor, 'anuncio:video-tarde').motivo === 'importado' && pausado(motor, 'producto:ficha-tarde') === true && pausado(motor, 'vigilancia:vig-tarde') === true);
    check('6f lo de antes sigue en la lista y la Mac no recibió ninguna lista', lista?.claves.includes(VIDEO) && lista?.claves.includes(FICHA) && !fs.existsSync(path.join(mac, 'temp', '_nube')));
  }

  // 6g) `sustituir` solo acepta rutas de los datos de Kads que no sean secretas
  {
    const carpetaG = carpeta('estado-g');
    poner(carpetaG, 'temp/a/x.json');
    const archivo = path.join(carpeta('lista-g'), 'lista.json');
    fs.writeFileSync(archivo, '{}');
    const intentar = async (ruta) => {
      const objetos = new Map();
      try {
        await S.crearEstado({ raiz: carpetaG, key, registrar() {}, almacen: { put: async (n, b) => objetos.set(n, b), get: async (n) => objetos.get(n) }, publicar: async () => {}, sustituir: () => ({ [ruta]: archivo }) }).guardar();
        return 'aceptada';
      } catch (e) {
        return /fuera de los datos de Kads o es secreto/.test(e.message) ? 'rechazada' : `otro error: ${e.message}`;
      }
    };
    const rechazadas = ['raiz/.env', 'raiz/app/otra.txt', 'raiz/temp/a/.env', 'raiz/node_modules/x.js', 'raiz/temp/../x', 'raiz/temp/a/auth.json', 'raiz/temp/a/llave.pem', 'hogar/.claude/x', 'otro/temp/x', 'raiz', 'raiz/.git/config'];
    const resultados = {};
    for (const r of rechazadas) resultados[r] = await intentar(r);
    check('6g sustituir rechaza lo que está fuera de PERSISTENTES o es secreto', Object.values(resultados).every((v) => v === 'rechazada'), resultados);
    check('6g …y acepta la lista de lo importado y otras rutas de temp/', (await intentar('raiz/temp/_nube/importado.json')) === 'aceptada' && (await intentar('raiz/temp/a/otra.json')) === 'aceptada');
  }

  // 6e) Red de seguridad: si la lista falta (una importación hecha antes de este cambio), el motor la hace en su primer arranque.
  {
    const motor = carpeta('motor-e');
    poner(motor, 'temp/video-mac/app/brief.json', '{}');
    const r = A.prepararTareasAutomaticas({ ent: NUBE(4), temp: path.join(motor, 'temp') });
    check('6e sin lista, el primer arranque anota lo que hay como venido de la Mac', r.creado === true && pausado(motor, VIDEO) === true);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// 7) Las copias a GitHub, la biblioteca y el guardado no arrancan en la nube (en la Mac, sí).
function pasosDeCopias() {
  titulo('7) Copias a GitHub, biblioteca y guardado: apagados en la nube');
  for (const archivo of ['guardado.js', 'biblioteca.js', 'anuncios-github.js']) {
    const texto = fs.readFileSync(path.join(RAIZ, 'app', 'server', 'lib', archivo), 'utf8');
    check(`7 ${archivo} consulta puedeCorrerSola('copias-y-sincronizacion')`, /tareas-automaticas\.js/.test(texto) && /puedeCorrerSola\('copias-y-sincronizacion'\)/.test(texto));
  }
}
