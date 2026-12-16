// LA CARPETA PROPIA DE UNA SESIÓN DE IA CON INTERNET (PRE-006, cierra SEG-020).
// Una sesión que lee páginas de otros puede recibir órdenes escondidas. Aunque ya no busca archivos (sin Glob ni Grep),
// corriendo en la raíz de la app podía abrir el producto de otro si conocía su ruta exacta. Por eso cada sesión con
// internet corre en una carpeta temporal suya (fuera de la app) con COPIA de lo que su tarea necesita: la carpeta del
// producto pedido, la skill que usa y el método. Del resultado solo vuelve a la app UN archivo, el que la tarea debe
// escribir.
//
//   lanzarAislada(lanzar, sesion, { carpetas, archivos, salida })   -> lo mismo que devuelve `lanzar(sesion)`
//        carpetas / archivos: rutas relativas a la raíz de la app que se copian (se copian solo archivos normales: un
//                             enlace simbólico nunca se sigue ni se copia)
//        salida:              el único archivo que vuelve (ruta relativa a la raíz de la app)
//        sin `aislar` útil o con ChatGPT (Codex no usa esta carpeta: la app le da solo lo que dicen las reglas) la sesión
//        corre como siempre
//   limpiarAisladasViejas()      al arrancar: borra las carpetas que dejó una app cerrada de golpe (no las de otra app viva)
//   carpetaDeAisladas()          dónde viven (por puerto: una app de prueba no toca las de otra)
//
// Junto a cada carpeta (no dentro: la IA no escribe ahí) va <uuid>.dueno.json: { pid, salida }. Mientras la sesión corre,
// su dueño lo vuelve a escribir cada 30 s (latido). Una carpeta es de otra app viva solo si su pid vive Y el latido es
// reciente: un pid reciclado por el sistema no deja la carpeta para siempre (sin latido, a los 2 minutos se borra).
// Antes de borrar una vieja se rescata su archivo de salida si es más nuevo que el de la app.
//
// La carpeta de una sesión se llama como su uuid: si la app se cierra y la investigación se retoma, vuelve a ser la misma
// ruta y Claude encuentra su conversación (--resume).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { RAIZ, PUERTO } from '../rutas.js';
import { motorElegido } from '../motor-ia.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOPE_ARCHIVO = 80 * 1024 * 1024; // un archivo copiado
const TOPE_TOTAL = 600 * 1024 * 1024; // todo lo copiado
const TOPE_SALIDA = 25 * 1024 * 1024; // el archivo que vuelve
const CADA_MS = 30000; // mientras corre, el resultado a medias vuelve a la app (si la app se cierra, no se pierde)
const TRAS_AVANCE_MS = 3000;
const LATIDO_VIVO_MS = 2 * 60000; // un latido más viejo que esto = el dueño ya no está
const WIN = process.platform === 'win32';
// lo que nunca se copia: registros de la app, claves y sesiones
const NO_SE_COPIA = /^(registro|node_modules|\.git|\.env.*|credentials.*|auth\.json|config\.toml)$/i;

const activas = new Set(); // nombres de carpeta en uso en ESTE proceso

/** Donde viven las carpetas de las sesiones: en la carpeta temporal del sistema (fuera de la app), una por puerto. */
export const carpetaDeAisladas = () => path.join(os.tmpdir(), `kads-sesiones-${PUERTO}`);

/**
 * Comprueba (y crea si falta) la carpeta base: tiene que ser una carpeta de verdad (no un enlace), del mismo usuario y
 * solo suya (0700). Si no, tira un error claro: otro usuario podría haber dejado ahí algo para que la IA lo lea.
 */
function baseSegura() {
  const base = carpetaDeAisladas();
  try {
    fs.mkdirSync(base, { recursive: true, mode: 0o700 });
    let st = fs.lstatSync(base);
    if (!WIN && st.isDirectory() && (st.mode & 0o777) !== 0o700 && (!process.getuid || st.uid === process.getuid())) {
      fs.chmodSync(base, 0o700); // la creamos nosotros pero el umask la dejó distinta
      st = fs.lstatSync(base);
    }
    if (!st.isDirectory() || st.isSymbolicLink()) throw new Error('no es una carpeta de verdad (es un enlace u otra cosa)');
    if (!WIN) {
      if (process.getuid && st.uid !== process.getuid()) throw new Error('es de otro usuario');
      if ((st.mode & 0o777) !== 0o700) throw new Error(`sus permisos son ${(st.mode & 0o777).toString(8)} y tienen que ser 700`);
    }
  } catch (e) {
    throw new Error(`La carpeta temporal de las investigaciones (${base}) no es segura: ${e.message}. Bórrala o cámbiale el dueño y los permisos (700) y vuelve a intentar.`);
  }
  return base;
}

const posix = (s) => String(s).replace(/\\/g, '/');

/** Una ruta relativa limpia ('a/b/c'), o tira error: ni absolutas, ni «..», ni vacías. */
function relLimpia(rel) {
  const p = posix(rel).replace(/^(\.\/)+/, '');
  const partes = p.split('/').filter((x) => x && x !== '.');
  if (!partes.length || p.startsWith('/') || /^[A-Za-z]:/.test(p) || partes.includes('..') || /[\u0000-\u001f]/.test(p)) throw new Error(`Carpeta aislada: ruta no válida «${rel}».`);
  return partes.join('/');
}

/** La regla de Claude para NO leer nada de la raíz de la app por ruta absoluta (//ruta en Mac, //c/ruta en Windows). */
export function reglaDeRaiz(raiz = RAIZ) {
  const r = posix(path.resolve(raiz));
  const win = /^([A-Za-z]):\/(.*)$/.exec(r);
  return `Read(//${win ? `${win[1].toLowerCase()}/${win[2]}` : r.replace(/^\/+/, '')}/**)`;
}

function dentro(hijo, padre) {
  const rel = path.relative(padre, hijo);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/** Copia una carpeta: solo archivos normales (nunca enlaces), sin registros ni claves. Suma lo copiado en `cuenta`. */
function copiarCarpeta(origen, destino, cuenta) {
  let st;
  try {
    st = fs.lstatSync(origen);
  } catch {
    return; // no existe: la sesión lo dirá como siempre
  }
  if (!st.isDirectory()) return;
  fs.mkdirSync(destino, { recursive: true });
  for (const e of fs.readdirSync(origen, { withFileTypes: true })) {
    if (NO_SE_COPIA.test(e.name)) continue;
    const o = path.join(origen, e.name);
    const d = path.join(destino, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) copiarCarpeta(o, d, cuenta);
    else if (e.isFile()) copiarArchivo(o, d, cuenta);
  }
}

function copiarArchivo(origen, destino, cuenta) {
  let st;
  try {
    st = fs.lstatSync(origen);
  } catch {
    return;
  }
  if (!st.isFile()) return; // un enlace o algo raro: no
  if (st.size > TOPE_ARCHIVO) return;
  cuenta.bytes += st.size;
  if (cuenta.bytes > TOPE_TOTAL) throw new Error('Carpeta aislada: lo que hay que copiar para esta tarea pesa demasiado.');
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.copyFileSync(origen, destino, fs.constants.COPYFILE_FICLONE);
}

const huella = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Trae a la app el archivo que la tarea escribió (si cambió desde que se copió). Nunca otro archivo. */
function traerSalida({ cwd, salida, inicial, soloSiMasNuevo = false }) {
  const origen = path.join(cwd, ...salida.split('/'));
  let st;
  try {
    st = fs.lstatSync(origen);
  } catch {
    return false;
  }
  if (!st.isFile() || st.size > TOPE_SALIDA) return false; // un enlace o una carpeta no vuelve
  let buf;
  try {
    if (!dentro(fs.realpathSync(origen), fs.realpathSync(cwd))) return false;
    buf = fs.readFileSync(origen);
  } catch {
    return false;
  }
  if (inicial && huella(buf) === inicial) return false; // no lo tocó
  const destino = path.join(RAIZ, ...salida.split('/'));
  if (soloSiMasNuevo) {
    try {
      if (fs.statSync(destino).mtimeMs >= st.mtimeMs) return false; // el de la app ya es igual o más nuevo
    } catch {
      /* la app no lo tiene: se rescata */
    }
  }
  const tmp = `${destino}.${process.pid}.aislada.tmp`;
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, destino);
  return true;
}

function borrar(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  } catch (e) {
    console.error(`[aislada] no pude borrar ${dir}: ${e.message}`);
  }
}

const rutaDueno = (base, nombre) => path.join(base, `${nombre}.dueno.json`);
const escribirDueno = (base, nombre, salida) => {
  // temporal + rename: otra app que lo lea a la vez nunca lo ve a medias (lo tomaria por una carpeta sin dueno)
  const ruta = rutaDueno(base, nombre);
  fs.writeFileSync(`${ruta}.tmp`, JSON.stringify({ pid: process.pid, salida, latido: Date.now() }), { mode: 0o600 });
  fs.renameSync(`${ruta}.tmp`, ruta);
};
const vivo = (pid) => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM'; // existe pero es de otro usuario
  }
};
const leerDueno = (base, nombre) => {
  try {
    return JSON.parse(fs.readFileSync(rutaDueno(base, nombre), 'utf8'));
  } catch {
    return null;
  }
};
/** true si otra app (otro proceso) sigue usando esa carpeta: su pid vive y su latido es reciente. */
function esDeOtraAppViva(base, nombre) {
  const d = leerDueno(base, nombre);
  if (!d || d.pid === process.pid) return false; // sin dueño conocido, o somos nosotros (y no está en uso aquí)
  let latido = Number(d.latido) || 0;
  try {
    latido = Math.max(latido, fs.statSync(rutaDueno(base, nombre)).mtimeMs);
  } catch {
    /* sin archivo */
  }
  return vivo(d.pid) && Date.now() - latido < LATIDO_VIVO_MS;
}

/**
 * Al arrancar la app: borra lo que dejó una app cerrada de golpe (las carpetas de sesiones de este puerto que no corren
 * ni aquí ni en otra app viva). Antes de borrar una carpeta rescata su archivo de salida si es más nuevo que el de la app.
 * Con la carpeta base insegura no borra nada (lo anota): la sesión que la use dará el error claro.
 */
export function limpiarAisladasViejas() {
  let base;
  try {
    if (!fs.existsSync(carpetaDeAisladas())) return 0;
    base = baseSegura();
  } catch (e) {
    console.error(`[aislada] ${e.message}`);
    return 0;
  }
  let nombres = [];
  try {
    nombres = fs.readdirSync(base);
  } catch {
    return 0;
  }
  let n = 0;
  for (const entrada of nombres) {
    const nombre = entrada.replace(/\.dueno\.json$/, '');
    if (activas.has(nombre) || esDeOtraAppViva(base, nombre)) continue;
    const carpeta = path.join(base, nombre);
    const d = leerDueno(base, nombre);
    try {
      if (d?.salida && fs.lstatSync(carpeta).isDirectory()) traerSalida({ cwd: carpeta, salida: relLimpia(d.salida), inicial: null, soloSiMasNuevo: true });
    } catch (e) {
      if (e.code !== 'ENOENT') console.error(`[aislada] no pude rescatar la salida de ${nombre}: ${e.message}`);
    }
    borrar(carpeta);
    borrar(rutaDueno(base, nombre));
    if (entrada === nombre) n++;
  }
  return n;
}

/**
 * Corre `lanzar(sesion)` con la IA en su carpeta propia. `sesion.aislar` (o `opciones`) dice qué se copia y qué archivo
 * vuelve. Siempre borra la carpeta al terminar, falle o no (y antes trae a la app lo que alcanzó a escribir).
 */
export async function lanzarAislada(lanzar, sesion, opciones = null) {
  const { aislar, ...pedido } = sesion || {};
  const op = opciones || aislar;
  // Una sesión con internet SIEMPRE se aísla: si alguien olvida decir qué archivo vuelve, no corre (mejor un error que
  // una sesión con internet en la raíz de la app). Las sesiones sin internet no cambian.
  const conInternet = (pedido.permitidas || []).some((x) => x === 'WebFetch' || x === 'WebSearch');
  if (conInternet && !op?.salida) throw new Error('Sesión con internet sin carpeta propia: falta `aislar.salida`.');
  // Con ChatGPT (Codex) no hace falta la carpeta: codex.js no corre en la raíz de la app (su carpeta de trabajo es una
  // aparte y vacía, carpetasCodex().trabajo) y la propia app le lee solo lo que dicen las reglas `Read(...)` de la tarea
  // (traducir() de ia/reglas.js, con la lista de permitidas como lista cerrada). No verificado con una sesión real de Codex.
  if (!op || !op.salida || motorElegido() !== 'claude') return lanzar(pedido);
  if (!UUID.test(String(pedido.uuid || ''))) throw new Error('Carpeta aislada: falta el uuid de la sesión.');
  const salida = relLimpia(op.salida);
  const carpetas = (op.carpetas || []).map(relLimpia);
  const archivos = (op.archivos || []).map(relLimpia);

  const base = baseSegura();
  const nombre = pedido.uuid.toLowerCase();
  const bruta = path.join(base, nombre);
  borrar(bruta);
  escribirDueno(base, nombre, salida);
  activas.add(nombre);
  let cwd = bruta;
  let temporizador = null;
  let tras = null;
  let terminada = false; // un avance que llega tarde no puede volver a crear el archivo del dueno
  try {
    fs.mkdirSync(bruta, { mode: 0o700 });
    cwd = fs.realpathSync(bruta);
    const cuenta = { bytes: 0 };
    for (const c of carpetas) copiarCarpeta(path.join(RAIZ, ...c.split('/')), path.join(cwd, ...c.split('/')), cuenta);
    for (const a of archivos) copiarArchivo(path.join(RAIZ, ...a.split('/')), path.join(cwd, ...a.split('/')), cuenta);
    let inicial = null;
    try {
      inicial = huella(fs.readFileSync(path.join(cwd, ...salida.split('/'))));
    } catch {
      /* todavía no existe */
    }
    const traer = () => {
      if (terminada) return;
      try {
        escribirDueno(base, nombre, salida); // el latido: sigo vivo
        traerSalida({ cwd, salida, inicial });
      } catch (e) {
        console.error(`[aislada] no pude traer ${salida}: ${e.message}`);
      }
    };
    temporizador = setInterval(traer, CADA_MS);
    temporizador.unref?.();
    const alProgresoOriginal = pedido.alProgreso;
    const prohibidas = [...(pedido.prohibidas || [])];
    // por ruta absoluta, nada de la app (además de no estar en la carpeta de trabajo)
    if (!dentro(cwd, RAIZ)) prohibidas.push(reglaDeRaiz());
    const aislado = {
      ...pedido,
      cwd,
      prohibidas,
      alProgreso: (f) => {
        if (!tras && !terminada) {
          tras = setTimeout(() => {
            tras = null;
            traer();
          }, TRAS_AVANCE_MS);
          tras.unref?.();
        }
        if (typeof alProgresoOriginal === 'function') alProgresoOriginal(f);
      },
      // la revisión lee el archivo de la app: primero se trae lo que la IA escribió
      verificar: typeof pedido.verificar === 'function' ? async (...a) => { traer(); return pedido.verificar(...a); } : undefined,
    };
    try {
      return await lanzar(aislado);
    } finally {
      traer();
    }
  } finally {
    terminada = true;
    if (temporizador) clearInterval(temporizador);
    if (tras) clearTimeout(tras);
    borrar(bruta);
    borrar(rutaDueno(base, nombre));
    activas.delete(nombre);
  }
}
