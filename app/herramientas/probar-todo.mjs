// Una sola orden para las pruebas que ya existen (BASE-001, parte «correr pruebas»; T01 del plano de la nube).
//
//   npm run probar -- <grupo>            (o: node app/herramientas/probar-todo.mjs <grupo>)
//
// Grupos:
//   rapido      pocos minutos, sin navegador ni Docker; es lo que se corre antes de cada cambio
//   seguridad   acceso, cuentas, permisos, claves y aislamiento
//   nube        guardado en la nube, archivado y el motor en contenedor
//   completo    todas las pruebas, tengan el grupo que tengan (las que no declaran grupo van solo aquí)
//
// Opciones:
//   --lista               solo muestra qué pruebas entran, sin correrlas
//   --solo a,b            solo las pruebas cuyo nombre contenga alguno de esos textos
//   --excluir a,b         saca las pruebas cuyo nombre contenga alguno de esos textos
//   --limite <segundos>   tiempo máximo de cada prueba (por defecto el de su fila, o 180)
//   --detalle             muestra la salida completa de cada prueba (por defecto, solo la de las que fallan)
//   --informe <archivo>   deja el resultado en JSON
//   --carpeta <dir>       busca también pruebas en otra carpeta (la usa la prueba del propio corredor)
//
// Cómo se decide qué entra a cada grupo:
//   · Cada prueba nueva declara su grupo en un comentario en su PRIMERA línea, por ejemplo
//         // grupos: rapido seguridad
//     y entra sola, sin tocar este archivo. Sin ese comentario (y sin fila en TABLA) va solo a «completo».
//   · Las pruebas que ya existían no se editaron: su grupo, sus argumentos y su variable de entorno están en TABLA.
//
// Cómo corre cada prueba (sin gastar nada):
//   · ANUNCIOS_MODO_PRUEBA=1 y el puerto PUERTO=4471 (rango 4471-4479). Una a una, nunca en paralelo.
//   · Una GUARDIA DE RED en cada proceso de la prueba y en sus hijos de Node: solo deja conectar a esta misma
//     computadora (127.x, ::1, localhost, sockets de archivo). Si algo intenta salir a internet (un proveedor real),
//     la conexión se corta en el acto y la prueba cuenta como fallada aunque ella misma haya atrapado el error.
//   · No lee ni crea .env: las pruebas que necesitan claves usan las falsas que ellas mismas ponen.
//
// Resultado de cada prueba: OK, FALLA (hace salir 1), CONOCIDA (falla y está en CONOCIDAS con su motivo; no hace
// salir 1) u OMITIDA (le falta algo del entorno, con el motivo a la vista). Sale con 0 si ninguna falla sin estar en
// CONOCIDAS, con 1 si alguna falla y con 2 si la orden está mal escrita.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const GRUPOS = ['rapido', 'seguridad', 'nube'];
const TODOS = [...GRUPOS, 'completo'];
const PUERTO = 4471; // rango permitido para estas pruebas: 4471-4479 (el humo usa también PUERTO + 1)
const LIMITE_POR_DEFECTO = 180;

// ---------------------------------------------------------------- lo que hay que declarar a mano

// Las pruebas que ya existían, sin editarlas. Campos de cada fila (todos opcionales):
//   grupos   los grupos a los que además pertenece (completo es de todas)
//   args     argumentos para el archivo (los que hacen la prueba sin cuenta y sin gastar)
//   env      variables de entorno extra
//   limite   segundos máximos
//   requiere 'docker' (solo dentro de un contenedor) | 'navegador' (el paquete playwright) | 'navegador+app' (además la
//            app arrancada en modo prueba: el corredor la arranca en PUERTO y le pasa PUERTO_PANTALLAS) | 'pglite'
//            (el paquete PGlite, con PGLITE_PACKAGE_PATH)
//   puertoFijo  el puerto que la prueba trae escrito y no se puede cambiar sin editarla (si cae fuera de 4471-4479)
// Una fila de aquí no manda sobre el comentario `// grupos:` del archivo, si lo trae.
const TABLA = {
  // --- sin servidor, de unidad ---
  'probar-permisos.mjs': { grupos: ['rapido', 'seguridad'] },
  'probar-permisos-sql.mjs': { grupos: ['seguridad'], requiere: 'pglite' },
  'probar-costo-imagen.mjs': { grupos: ['rapido'] },
  'probar-precios-resolucion.mjs': { grupos: ['rapido'] },
  'probar-embudo-textos.mjs': { grupos: ['rapido'] },
  'probar-medir-landing.mjs': { grupos: ['rapido'] },
  'probar-personas-landings.mjs': { grupos: ['rapido'] },
  'probar-capturas-landing.mjs': { grupos: ['rapido'] },
  'probar-shopify-carpetas.mjs': { grupos: ['rapido'] },
  'probar-notificaciones-landings.mjs': { grupos: ['rapido'] },
  'probar-titulos-imagen.mjs': { grupos: ['rapido'] },
  'probar-copy.mjs': { grupos: ['rapido'] },
  'probar-plantilla-copy.mjs': { grupos: ['rapido'] },
  'probar-sep.mjs': { grupos: ['rapido'] },
  'probar-sep-metodo.mjs': { grupos: ['rapido'] },
  'probar-sep-ventanas.mjs': { grupos: ['rapido'] },
  'probar-conector.mjs': {
    patron: /trendtrack/,
    motivo: 'sus 32 comprobaciones pasan, pero la app trata de bajar de medias.trendtrack.io (un proveedor real) la imagen de referencia de una estructura que no está en disco (imagen-ads/estructuras.js, asegurarReferencia); esta carpeta no trae esas imágenes (mis_archivos/ no se versiona) y la guardia de modo prueba corta la llamada, que además tarda unos 35 s.',
  },
  'probar-fabrica.mjs': {
    patron: /No encuentro ese producto/,
    motivo: 'la parte «Producir» usa el producto real vitaldrops-d183, que no existe en temp/_productos de esta carpeta ni de la principal (idValido pide su producto.json): es un dato de otro computador.',
  },
  'probar-imagen-ads.mjs': {
    patron: /producto-muestra\.png/,
    motivo: 'su sección 11 copia app/muestras/plantillas/producto-muestra.png, que no está en git ni en la carpeta principal; además la app trata de bajar de medias.trendtrack.io (proveedor real) una imagen de referencia que falta en disco y la guardia la corta. El resto (155 de 156) pasa.',
  },
  'probar-codex.mjs': {
    patron: /cada tarea-\*\.md de app\/server\/claude tiene su entrada/,
    motivo: 'el desfase está en unidad-falso.mjs: material-esperado.json no tiene entrada para tarea-investigacion-andromeda, -chat, -mercado, -trendtrack, -voz, tarea-modo-investigacion y tarea-reddit-plan (4 de 5 pruebas de unidad bien, 473 casos bien y 1 mal).',
  },
  'probar-oficina.mjs': { grupos: ['rapido'] },
  'probar-oficina-aprobaciones.mjs': { grupos: ['rapido'] },
  'probar-oficina-produccion.mjs': { grupos: ['rapido'] },
  'probar-causas-fallo.mjs': { grupos: ['rapido'] },
  'probar-salud.mjs': { grupos: ['rapido'] },
  'probar-estado-ia.mjs': { grupos: ['rapido'] },
  'probar-interfaz-firma.mjs': { grupos: ['rapido'] },
  'probar-logo-producto.mjs': { grupos: ['rapido'] },
  'probar-carpetas-producto.mjs': { grupos: ['rapido'] },
  'probar-unir-productos.mjs': { grupos: ['rapido'] },
  'probar-borrar-generaciones.mjs': { grupos: ['rapido'] },
  'probar-material.mjs': { grupos: ['rapido'] },
  'probar-portadas.mjs': { grupos: ['rapido'] },
  'probar-voces-hosts.mjs': { grupos: ['rapido'] },
  'probar-skills-recortadas.mjs': { grupos: ['rapido'] },
  'probar-plantillas-referencia.mjs': { grupos: ['rapido'] },
  'probar-investigacion-andromeda.mjs': { grupos: ['rapido'] },
  'probar-investigacion-costo.mjs': { grupos: ['rapido'] },
  'probar-investigacion-para-copy.mjs': { grupos: ['rapido'] },
  'probar-ia-con-internet.mjs': { grupos: ['rapido', 'seguridad'] },
  'probar-funciona-subir.mjs': { grupos: ['rapido'] },
  'probar-apify-clave.mjs': { grupos: ['rapido', 'seguridad'] },
  'probar-cambiar-cuenta.mjs': { grupos: ['rapido', 'seguridad'] },
  'probar-clonar-aislado.mjs': { grupos: ['seguridad'], requiere: 'navegador-de-la-app' },
  'probar-almacenamiento.mjs': { grupos: ['rapido', 'nube'] },
  'probar-archivo-nube.mjs': { grupos: ['nube'] },
  'probar-nube.mjs': { grupos: ['nube'] },
  'probar-papelera.mjs': { grupos: ['nube'] },
  'probar-papelera-limpieza.mjs': { grupos: ['nube'] },
  // --- con la app en modo prueba (la arrancan ellas) ---
  'probar-acceso.mjs': { grupos: ['seguridad'] },
  'probar-cuentas.mjs': { grupos: ['seguridad'] },
  'probar-cuentas-locales.mjs': { grupos: ['seguridad'] },
  'probar-conector.mjs': { grupos: ['seguridad'] },
  'probar-fuentes-entrar.mjs': { grupos: ['seguridad'] },
  'probar-extension-chrome.mjs': { grupos: ['seguridad'], requiere: 'navegador', args: [String(PUERTO)] },
  'probar-nube-ver.mjs': { grupos: ['nube'], puertoFijo: 4482 },
  'probar-nube-motor.mjs': { grupos: ['nube'], requiere: 'docker' },
  'probar-nube-cliente.mjs': { grupos: ['nube'], requiere: 'navegador' },
  'probar-papelera-app.mjs': { grupos: ['nube'] },
  'probar-inspiracion.mjs': { puertoFijo: 4493 },
  // --- con navegador (necesitan el paquete playwright) ---
  'probar-embudo-ui.mjs': { requiere: 'navegador', env: { EMBUDO_UI: '1' } },
  'probar-avisos-actualizaciones-ui.mjs': { requiere: 'navegador' },
  'probar-carpetas-generacion.mjs': { requiere: 'navegador' },
  'probar-embudo-landing.mjs': { requiere: 'navegador' },
  'probar-embudo-medios.mjs': { requiere: 'navegador' },
  'probar-flow.mjs': { requiere: 'navegador' },
  'probar-landings.mjs': { requiere: 'navegador' },
  'probar-landings-rapidas.mjs': { requiere: 'navegador' },
  'probar-carpetas-productos-ui.cjs': { requiere: 'navegador+app' },
  'probar-conexiones-faltantes.cjs': { requiere: 'navegador+app' },
  'probar-diseno.cjs': { requiere: 'navegador+app' },
  'probar-escalar-video.cjs': { requiere: 'navegador+app' },
  'probar-estilo-como-paso.cjs': { requiere: 'navegador+app' },
  'probar-logo-producto-ui.cjs': { requiere: 'navegador+app' },
  'probar-oficina-v3.cjs': { requiere: 'navegador+app' },
  // --- pesadas: producen medios con ffmpeg o Remotion ---
  'probar-agregar.mjs': { limite: 600 },
  'probar-video-imagenes.mjs': { limite: 300 },
  'probar-exportar-tramos.mjs': { limite: 300 },
  'probar-imagen-ads.mjs': { limite: 600 },
  // --- Codex: solo lo que no usa cuenta ni gasta (--contrato y --tareas --home-usuario usan la cuenta de ChatGPT) ---
  'probar-codex.mjs': { args: ['--unidad'], limite: 300 },
  // --- el humo, sin producir el anuncio (el completo hace un MP4 y ocupa disco) ---
  'prueba-humo.mjs': { env: { HUMO_SIN_ANUNCIO: '1' }, limite: 600 },
};

// Las que ya fallan sin este corredor, cada una con su motivo COMPROBADO (2026-12-15, en esta misma carpeta de
// trabajo, corriendo el archivo a mano con `node <archivo>`). No se arreglan aquí: solo se anotan para que no tapen una
// falla nueva. `patron` es lo que tiene que aparecer en la salida de la prueba: si falla por OTRA cosa, cuenta como
// falla nueva. Una conocida que empieza a pasar se avisa («ahora pasa») para que se quite de esta lista.
const CONOCIDAS = {
  'probar-funciona-subir.mjs': {
    patron: /b\.webp/,
    motivo: 'el ffmpeg de esta Mac (Homebrew 9.0.2) no trae el codificador WEBP («Default encoder for format webp is probably disabled»), así que la prueba no puede fabricar su imagen b.webp y se cae al leerla. De paso, al fallar deja vacío el temp/_funcionan/lista.json que viene en git (la app descarta los elementos sin imagen): hay que restaurarlo con git.',
  },
  'probar-skills-recortadas.mjs': {
    patron: /aguaje-complex-10x-podcast-20261113-1712[\\/]app[\\/]brief\.json/,
    motivo: 'lee el anuncio real temp/aguaje-complex-10x-podcast-20261113-1712/app/brief.json, que no existe en esta carpeta ni en la principal (es un dato de otro computador).',
  },
  'probar-voces-hosts.mjs': {
    patron: /libavdevice\.dylib/,
    motivo: 'voces-hosts.js llama al ffmpeg que trae Remotion (remotion/node_modules/@remotion/compositor-darwin-arm64/ffmpeg) sin su carpeta de trabajo, y ese programa no encuentra libavdevice.dylib («Library not loaded»); pasa igual al lanzarlo a mano desde la carpeta principal.',
  },
  'probar-oficina.mjs': {
    patron: /status\.claude\.com|api\.kie\.ai|api\.elevenlabs\.io/,
    motivo: 'sus 22 comprobaciones pasan, pero armar la oficina consulta de verdad las páginas de estado (status.claude.com, status.openai.com, status.elevenlabs.io, metastatus.com) y los saldos de kie.ai y ElevenLabs sin simularlos; la guardia de modo prueba corta esas llamadas y por eso cuenta como falla. Sin guardia, esta prueba habla con proveedores reales.',
  },
};

// ---------------------------------------------------------------- guardia de red

// Se carga en cada proceso de Node de la prueba (NODE_OPTIONS=--import=data:...), también en los que ella lance.
const CODIGO_GUARDIA = `
import net from 'node:net';
import fs from 'node:fs';
const registro = process.env.PROBAR_BLOQUEOS;
const local = (h) => !h || /^(localhost|.*\\.localhost|127\\.\\d+\\.\\d+\\.\\d+|\\[?::1\\]?|0\\.0\\.0\\.0|::|\\[::\\]|::ffff:127\\.\\d+\\.\\d+\\.\\d+)$/i.test(String(h));
const bloquear = (destino) => {
  try { if (registro) fs.appendFileSync(registro, destino + '\\n'); } catch {}
  return new Error('[probar] Salida bloqueada a ' + destino + ': las pruebas corren en modo prueba y no llaman a proveedores reales.');
};
const original = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const viene = Array.isArray(args[0]);
  let o = viene ? args[0][0] : args[0];
  let host, ruta, puerto;
  if (o && typeof o === 'object') { host = o.host; ruta = o.path; puerto = o.port; }
  else if (typeof o === 'number' || (typeof o === 'string' && /^\\d+$/.test(o))) { puerto = o; host = typeof args[1] === 'string' ? args[1] : undefined; }
  else ruta = o;
  if (ruta || local(host)) return original.apply(this, args);
  const destino = host + (puerto ? ':' + puerto : '');
  // Un nombre inventado que la prueba resuelve ella misma (opción lookup) vale si lo que resuelve es esta computadora.
  if (o && typeof o === 'object' && typeof o.lookup === 'function') {
    const resolver = o.lookup;
    const nuevo = { ...o, lookup: (nombre, opciones, cb) => {
      if (typeof opciones === 'function') { cb = opciones; opciones = {}; }
      resolver(nombre, opciones, (err, dir, fam) => {
        if (err) return cb(err, dir, fam);
        const dirs = Array.isArray(dir) ? dir.map((d) => d.address) : [dir];
        if (dirs.every(local)) return cb(err, dir, fam);
        cb(bloquear(destino + ' (' + dirs.join(',') + ')'));
      });
    } };
    if (viene) args[0][0] = nuevo; else args[0] = nuevo; // (la lista normalizada de Node lleva una marca interna: se cambia en su sitio)
    return original.apply(this, args);
  }
  throw bloquear(destino);
};
`;

function opcionesDeNode(registro) {
  const guardia = `--import=data:text/javascript,${encodeURIComponent(CODIGO_GUARDIA)}`;
  return { NODE_OPTIONS: [process.env.NODE_OPTIONS, guardia].filter(Boolean).join(' '), PROBAR_BLOQUEOS: registro };
}

// ---------------------------------------------------------------- descubrir pruebas

function grupoDeclarado(archivo) {
  let primera = '';
  try {
    const lineas = fs.readFileSync(archivo, 'utf8').split(/\r?\n/, 2);
    primera = lineas[0].startsWith('#!') ? lineas[1] || '' : lineas[0]; // la primera línea (o la segunda si la primera es #!)
  } catch { /* se informa al correrla */ }
  const m = /^\s*\/\/\s*grupos?\s*:\s*(.*?)\s*$/i.exec(primera);
  if (!m) return null;
  return m[1].split(/[\s,]+/).filter(Boolean).map((g) => g.toLowerCase());
}

export function descubrir(carpetas) {
  const pruebas = [];
  const errores = [];
  for (const dir of carpetas) {
    let nombres = [];
    try { nombres = fs.readdirSync(dir); } catch { continue; }
    for (const nombre of nombres.sort()) {
      if (!/^(probar-.+|prueba-humo)\.(mjs|cjs)$/.test(nombre)) continue;
      if (nombre === 'probar-todo.mjs') continue;
      const archivo = path.join(dir, nombre);
      const fila = TABLA[nombre] || {};
      const declarados = grupoDeclarado(archivo);
      const grupos = declarados ?? fila.grupos ?? [];
      for (const g of grupos) {
        if (!TODOS.includes(g)) errores.push(`${nombre}: el grupo «${g}» no existe (hay: ${TODOS.join(', ')}).`);
      }
      pruebas.push({
        nombre, archivo,
        grupos: [...new Set([...grupos.filter((g) => TODOS.includes(g)), 'completo'])],
        declarado: Boolean(declarados),
        args: fila.args || [], env: fila.env || {}, limite: fila.limite, requiere: fila.requiere || '', puertoFijo: fila.puertoFijo,
      });
    }
  }
  return { pruebas, errores };
}

// ---------------------------------------------------------------- entorno

function resolverPlaywright() {
  const rutas = [path.join(RAIZ, 'app'), path.join(RAIZ, 'remotion'), RAIZ];
  if (process.env.PLAYWRIGHT_PACKAGE_PATH && fs.existsSync(process.env.PLAYWRIGHT_PACKAGE_PATH)) return process.env.PLAYWRIGHT_PACKAGE_PATH;
  for (const r of rutas) {
    try { return path.dirname(createRequire(path.join(r, 'x.js')).resolve('playwright/package.json')); } catch { /* sigue */ }
  }
  return '';
}

// Por qué no se puede correr (o '' si se puede).
const SIN_INTERFAZ = 'la app no arranca sin la interfaz armada (falta app/dist): corre «npm run build» dentro de app/ y vuelve a probar';
const hayInterfaz = () => fs.existsSync(path.join(RAIZ, 'app', 'dist', 'index.html'));

function faltante(p) {
  const req = p.requiere;
  if (req === 'docker' && !fs.existsSync('/.dockerenv')) return 'solo corre dentro de un contenedor (Docker); aquí no hay /.dockerenv';
  if (req.startsWith('navegador') && !resolverPlaywright()) return 'falta el paquete «playwright» (ni PLAYWRIGHT_PACKAGE_PATH ni app/node_modules lo tienen) y no se instala nada desde aquí';
  if (req === 'pglite' && !(process.env.PGLITE_PACKAGE_PATH && fs.existsSync(path.join(process.env.PGLITE_PACKAGE_PATH, 'dist', 'index.js')))) return 'falta el paquete PGlite (PGLITE_PACKAGE_PATH no apunta a uno) y no se instala nada desde aquí';
  if (declaraPuerto(p) && !hayInterfaz()) return SIN_INTERFAZ; // sin esto cada prueba esperaría 30-60 s a una app que no va a arrancar
  if (req === 'navegador-de-la-app' && !fs.existsSync(path.join(RAIZ, 'app', 'node_modules', 'playwright-core'))) return 'falta playwright-core, el navegador de la app';
  return '';
}

// ¿La prueba arranca la app (y por eso lee PUERTO)? Se ve en su código, así una prueba nueva no necesita declararlo.
function usaPuerto(p) {
  if (p.requiere.endsWith('+app')) return true;
  try {
    return /process\.env\.PUERTO\)?\s*\|\||['"\/]server['"\/][^\n]{0,30}index\.js|arrancar\.mjs|process\.argv\[2\]/.test(fs.readFileSync(p.archivo, 'utf8'));
  } catch { return false; }
}

// Las pruebas que arrancan la app declaran su puerto así («const PUERTO = Number(process.env.PUERTO) || 4494»): eso sí
// es seguro; el parecido de usaPuerto() puede ser solo una mención. Solo estas se saltan de antemano si falta la interfaz.
function declaraPuerto(p) {
  if (p.requiere.endsWith('+app')) return true;
  try { return /const PUERTO\w* *= *Number\(process\.env\.PUERTO\) *\|\|/.test(fs.readFileSync(p.archivo, 'utf8')); } catch { return false; }
}

function matarArbol(hijo) {
  if (!hijo || !hijo.pid) return;
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-hijo.pid, 'SIGKILL'); // el grupo que creó esta prueba, nada más
  } catch { /* ya terminó */ }
}

function esperarApp(puerto, tope = 60000) {
  const hasta = Date.now() + tope;
  return new Promise((resolve) => {
    const intento = () => {
      const r = http.get({ host: '127.0.0.1', port: puerto, path: '/api/salud', timeout: 2000 }, (res) => { res.resume(); resolve(true); });
      r.on('error', () => (Date.now() > hasta ? resolve(false) : setTimeout(intento, 500)));
      r.on('timeout', () => r.destroy());
    };
    intento();
  });
}

// ---------------------------------------------------------------- correr una prueba

function cola(texto, n = 25) {
  const lineas = texto.replace(/\r/g, '').split('\n').map((l) => (l.includes('data:text/javascript,') ? '    at <guardia de red>' : l));
  while (lineas.length && !lineas[lineas.length - 1].trim()) lineas.pop();
  return lineas.slice(-n).join('\n');
}

function correrArchivo(p, { limiteS, entorno, detalle }) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const hijo = spawn(process.execPath, [p.archivo, ...p.args], {
      cwd: RAIZ, env: entorno, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', windowsHide: true,
    });
    let salida = '';
    const juntar = (b) => {
      salida += b;
      if (salida.length > 4_000_000) salida = salida.slice(-2_000_000);
      if (detalle) process.stdout.write(String(b));
    };
    hijo.stdout.on('data', juntar);
    hijo.stderr.on('data', juntar);
    let vencida = false;
    const reloj = setTimeout(() => { vencida = true; matarArbol(hijo); }, limiteS * 1000);
    hijo.on('error', (e) => { clearTimeout(reloj); resolve({ codigo: -1, salida: `${salida}\nNo se pudo lanzar: ${e.message}`, vencida, ms: Date.now() - t0 }); });
    hijo.on('close', (codigo, senal) => {
      clearTimeout(reloj);
      matarArbol(hijo); // por si dejó la app de prueba viva
      resolve({ codigo: codigo ?? (senal ? 128 : -1), salida, vencida, ms: Date.now() - t0 });
    });
  });
}

async function correr(p, opciones) {
  const registro = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-')), 'bloqueos.txt');
  // PUERTO solo para las pruebas que arrancan la app: en las de un solo proceso, un PUERTO distinto de 4455 le cambia a
  // lib/rutas.js la carpeta de ajustes y qué anuncios son «de esta app», y la prueba ya no ve lo que ella misma crea.
  const entorno = { ...process.env, ANUNCIOS_MODO_PRUEBA: '1', AIA_PRUEBAS_TRABAJO: opciones.trabajo, ...p.env, ...opcionesDeNode(registro) };
  if (usaPuerto(p)) entorno.PUERTO = String(PUERTO);
  else delete entorno.PUERTO;
  let app = null;
  let r;
  try {
    if (p.requiere.endsWith('+app')) {
      app = spawn(process.execPath, [path.join(RAIZ, 'app', 'server', 'index.js')], {
        cwd: RAIZ, env: { ...entorno, ANUNCIOS_SIN_GUARDADO: '1', OFICINA_SIN_SEGUIMIENTO: '1' }, stdio: 'ignore',
        detached: process.platform !== 'win32', windowsHide: true,
      });
      if (!(await esperarApp(PUERTO))) {
        return { estado: 'FALLA', motivo: `la app de prueba no contestó en el puerto ${PUERTO}`, ms: 0, salida: '' };
      }
      entorno.PUERTO_PANTALLAS = String(PUERTO);
      entorno.NODE_PATH = [resolverPlaywright() && path.dirname(resolverPlaywright()), process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
    } else if (p.requiere === 'navegador') {
      entorno.PLAYWRIGHT_PACKAGE_PATH = resolverPlaywright();
    }
    r = await correrArchivo(p, { limiteS: opciones.limiteS ?? p.limite ?? LIMITE_POR_DEFECTO, entorno, detalle: opciones.detalle });
  } finally {
    matarArbol(app);
  }
  let bloqueos = [];
  try { bloqueos = [...new Set(fs.readFileSync(registro, 'utf8').split('\n').filter(Boolean))]; } catch { /* no hubo */ }
  try { fs.rmSync(path.dirname(registro), { recursive: true, force: true }); } catch { /* temporal propio */ }
  if (bloqueos.length) return { estado: 'FALLA', motivo: `intentó llamar fuera de esta computadora (${bloqueos.join(', ')}); la guardia de modo prueba lo cortó`, ...r };
  const sinInterfaz = r.codigo !== 0 && (/Falta armar la interfaz/.test(r.salida) || (usaPuerto(p) && !hayInterfaz()));
  if (sinInterfaz) return { estado: 'OMITIDA', motivo: SIN_INTERFAZ, ...r };
  if (r.vencida) return { estado: 'FALLA', motivo: `pasó del tiempo máximo y se cortó`, ...r };
  if (r.codigo !== 0) return { estado: 'FALLA', motivo: `salió con código ${r.codigo}`, ...r };
  return { estado: 'OK', motivo: '', ...r };
}

// Lo que git ve cambiado en temp/ y output/ (para avisar si una prueba dejó huellas; no falla nada por esto).
function cambiosEnDatos() {
  const r = spawnSync('git', ['status', '--porcelain', '--', 'temp', 'output'], { cwd: RAIZ, encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : [];
}

// ---------------------------------------------------------------- principal

function leerOrden(argv) {
  const o = { grupo: '', lista: false, solo: [], excluir: [], limiteS: undefined, detalle: false, informe: '', carpetas: [] };
  const lista = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--lista') o.lista = true;
    else if (a === '--detalle') o.detalle = true;
    else if (a === '--solo') o.solo = lista(argv[++i]);
    else if (a === '--excluir') o.excluir = lista(argv[++i]);
    else if (a === '--limite') o.limiteS = Number(argv[++i]) || undefined;
    else if (a === '--informe') o.informe = argv[++i] || '';
    else if (a === '--carpeta') o.carpetas.push(path.resolve(argv[++i] || '.'));
    else if (a === '--ayuda' || a === '-h') o.ayuda = true;
    else if (a.startsWith('--')) o.error = `No conozco la opción ${a}.`;
    else if (!o.grupo) o.grupo = a.toLowerCase();
    else o.error = `Sobra «${a}»: se pide un solo grupo.`;
  }
  return o;
}

const seg = (ms) => `${(ms / 1000).toFixed(1)} s`;

async function principal() {
  const orden = leerOrden(process.argv.slice(2));
  if (orden.ayuda) {
    console.log(`Uso: npm run probar -- <grupo> [--lista] [--solo a,b] [--excluir a,b] [--limite s] [--detalle] [--informe archivo.json]\nGrupos: ${TODOS.join(', ')}`);
    return 0;
  }
  if (orden.error) { console.error(`${orden.error} Grupos: ${TODOS.join(', ')}.`); return 2; }
  const grupo = orden.grupo || 'rapido';
  if (!TODOS.includes(grupo)) { console.error(`No existe el grupo «${grupo}». Los grupos son: ${TODOS.join(', ')}.`); return 2; }

  const { pruebas, errores } = descubrir([AQUI, ...orden.carpetas]);
  if (errores.length) { for (const e of errores) console.error(e); return 2; }
  const coincide = (n, textos) => textos.some((t) => n.includes(t));
  const elegidas = pruebas.filter((p) => p.grupos.includes(grupo) && (!orden.solo.length || coincide(p.nombre, orden.solo)) && !coincide(p.nombre, orden.excluir));
  // Una fila de TABLA o de CONOCIDAS que ya no apunta a un archivo se avisa: se quedó vieja.
  const existentes = new Set(pruebas.map((p) => p.nombre));
  const viejas = [...Object.keys(TABLA), ...Object.keys(CONOCIDAS)].filter((n) => !existentes.has(n));

  if (!elegidas.length) { console.error(`El grupo «${grupo}» no tiene pruebas${orden.solo.length ? ' con ese filtro' : ''}.`); return 2; }

  console.log(`Grupo «${grupo}»: ${elegidas.length} pruebas, una tras otra, en modo prueba (sin gastar nada), puerto ${PUERTO}.`);
  if (orden.lista) {
    for (const p of elegidas) {
      const nota = [p.declarado ? 'grupo declarado en el archivo' : '', p.requiere && `requiere ${p.requiere}`, p.puertoFijo && `puerto fijo ${p.puertoFijo}`, CONOCIDAS[p.nombre] && 'falla conocida'].filter(Boolean).join('; ');
      console.log(`  ${p.nombre.padEnd(44)} [${p.grupos.filter((g) => g !== 'completo').join(' ') || '-'}]${nota ? `  (${nota})` : ''}`);
    }
    return 0;
  }

  const resultados = [];
  const t0 = Date.now();
  const antes = cambiosEnDatos();
  // Carpeta de trabajo propia para las pruebas que piden una (probar-archivo-nube usaba /workspace/work, de un contenedor).
  orden.trabajo = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'probar-trabajo-')); // ruta real: en Mac /var es un enlace a /private/var y probar-archivo-nube se confunde con él
  for (const p of elegidas) {
    const motivoFalta = faltante(p);
    let res;
    if (motivoFalta) res = { estado: 'OMITIDA', motivo: motivoFalta, ms: 0, salida: '' };
    else {
      if (orden.detalle) console.log(`\n=== ${p.nombre} ===`);
      res = await correr(p, orden);
      const conocida = CONOCIDAS[p.nombre];
      if (res.estado === 'FALLA' && conocida && conocida.patron.test(`${res.motivo}\n${res.salida}`)) res = { ...res, estado: 'CONOCIDA', motivo: `${res.motivo}. Conocida: ${conocida.motivo}` };
      else if (res.estado === 'FALLA' && conocida) res = { ...res, motivo: `${res.motivo} (está entre las conocidas, pero esta vez falló por otra cosa)` };
      else if (res.estado === 'OK' && conocida) res = { ...res, aviso: 'ahora pasa: quítala de CONOCIDAS' };
    }
    resultados.push({ nombre: p.nombre, ...res });
    const etiqueta = { OK: 'OK      ', FALLA: 'FALLA   ', CONOCIDA: 'CONOCIDA', OMITIDA: 'OMITIDA' }[res.estado].padEnd(8);
    console.log(`  ${etiqueta} ${p.nombre}${res.ms ? `  (${seg(res.ms)})` : ''}${res.motivo ? `  - ${res.motivo}` : ''}${res.aviso ? `  - ${res.aviso}` : ''}`);
    if (res.estado === 'FALLA' && !orden.detalle) console.log(cola(res.salida).split('\n').map((l) => `      | ${l}`).join('\n'));
  }

  const cuenta = (e) => resultados.filter((r) => r.estado === e).length;
  const fallas = resultados.filter((r) => r.estado === 'FALLA');
  console.log(`\nResumen del grupo «${grupo}» (${seg(Date.now() - t0)}): ${cuenta('OK')} bien, ${fallas.length} fallan, ${cuenta('CONOCIDA')} conocidas, ${cuenta('OMITIDA')} omitidas, de ${resultados.length}.`);
  try { fs.rmSync(orden.trabajo, { recursive: true, force: true }); } catch { /* temporal propio */ }
  const nuevos = cambiosEnDatos().filter((l) => !antes.includes(l));
  if (nuevos.length) console.log(`  Aviso: durante la corrida cambió el repositorio en temp/ u output/ (puede ser una prueba, o otra persona trabajando):\n${nuevos.map((l) => `    ${l}`).join('\n')}`);
  for (const r of resultados.filter((x) => x.aviso)) console.log(`  Aviso: ${r.nombre} ${r.aviso}.`);
  for (const n of viejas) console.log(`  Aviso: «${n}» está en TABLA o CONOCIDAS pero ya no existe como prueba.`);
  if (fallas.length) console.log(`Fallan sin estar entre las conocidas: ${fallas.map((f) => f.nombre).join(', ')}`);
  if (orden.informe) fs.writeFileSync(orden.informe, JSON.stringify({ grupo, resultados: resultados.map(({ salida, ...r }) => ({ ...r, cola: cola(salida || '', 10) })) }, null, 2));
  return fallas.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
}
