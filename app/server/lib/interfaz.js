// ¿La interfaz armada (app/dist) es la de los archivos que hay en disco? Si algo trajo pantallas nuevas sin volver a
// armarla (el guardado automático junta lo de GitHub cada 2 minutos, o un git pull a mano), la app seguiría
// mostrando la versión vieja aunque Ajustes diga la nueva. Aquí se nota eso y se vuelve a armar sola, en segundo
// plano; /api/estado cuenta cuándo se armó por última vez y la página ofrece recargar (marco/BandaVersionNueva.jsx).
//
// (2026-12-04) Antes bastaba con que un archivo de app/src fuera más nuevo que dist/index.html. En una Mac con
// archivos de fecha «del futuro» (un zip descomprimido en otro huso horario, o el reloj movido) eso era cierto
// siempre: la app se volvía a armar cada 30 s y la página pedía recargar una y otra vez. Ahora, después de cada
// armado se anota la firma de los archivos (nombre, tamaño y fecha de cada uno) en dist/.firma-fuentes.json, y la
// interfaz solo está vieja si esa firma cambió. Sin firma anotada (la armó el lanzador), se usa la regla de las
// fechas sin contar las del futuro, y si sale al día se anota la firma de ese momento.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { APP } from './rutas.js';
import { entornoNube } from '../../compartido/permisos.js';

let DIST_INDEX = path.join(APP, 'dist', 'index.html');
let REGISTRO = path.join(APP, 'dist', '.firma-fuentes.json');
let FUENTES_RAIZ = APP;
let FUENTES = [path.join(APP, 'src'), path.join(APP, 'index.html'), path.join(APP, 'public'), path.join(APP, 'vite.config.js')];

/** Solo para las pruebas: otra carpeta en vez de app/. La app nunca llama a esto. */
export function _paraPruebas(raiz) {
  FUENTES_RAIZ = raiz;
  DIST_INDEX = path.join(raiz, 'dist', 'index.html');
  REGISTRO = path.join(raiz, 'dist', '.firma-fuentes.json');
  FUENTES = [path.join(raiz, 'src'), path.join(raiz, 'index.html'), path.join(raiz, 'public'), path.join(raiz, 'vite.config.js')];
}

// lo que pase de ahora en más de 2 minutos es una fecha «del futuro»: no sirve para saber si algo cambió
const MARGEN_FUTURO_MS = 120000;

function recorrer(p, lineas, estado, hondo = 0) {
  let st;
  try {
    st = fs.statSync(p);
  } catch {
    return;
  }
  if (!st.isDirectory()) {
    lineas.push(`${path.relative(FUENTES_RAIZ, p)}|${st.size}|${Math.round(st.mtimeMs)}`);
    if (st.mtimeMs <= estado.ahora + MARGEN_FUTURO_MS) estado.max = Math.max(estado.max, st.mtimeMs);
    else estado.futuros++;
    return;
  }
  if (hondo > 8) return;
  let entradas = [];
  try {
    entradas = fs.readdirSync(p);
  } catch {
    return;
  }
  for (const e of entradas.sort()) if (!e.startsWith('.')) recorrer(path.join(p, e), lineas, estado, hondo + 1);
}

/** { firma, max, futuros }: la firma de todos los archivos de la interfaz, la fecha más nueva (sin las del futuro) y cuántos tienen fecha del futuro. */
export function leerFuentes() {
  const lineas = [];
  const estado = { ahora: Date.now(), max: 0, futuros: 0 };
  for (const f of FUENTES) recorrer(f, lineas, estado);
  return { firma: crypto.createHash('sha1').update(lineas.join('\n')).digest('hex'), max: estado.max, futuros: estado.futuros };
}

function leerRegistro() {
  try {
    return JSON.parse(fs.readFileSync(REGISTRO, 'utf8'));
  } catch {
    return null;
  }
}
function anotarRegistro(firma) {
  try {
    fs.writeFileSync(REGISTRO, JSON.stringify({ firma, armada: Math.round(armadaEn()) }));
  } catch {
    /* sin dist: no pasa nada, se usa la regla de las fechas */
  }
}

function armadaEn() {
  try {
    return fs.statSync(DIST_INDEX).mtimeMs;
  } catch {
    return 0;
  }
}

let armando = null; // la promesa del armado en curso
let fallo = null; // { huella, salida }: no se reintenta hasta que cambien los archivos

/** true si hay pantallas en disco que no están en la interfaz armada. */
export function interfazVieja() {
  const armada = armadaEn();
  if (!(armada > 0)) return false;
  const { firma, max } = leerFuentes();
  const reg = leerRegistro();
  if (reg && reg.armada === Math.round(armada) && reg.firma) return reg.firma !== firma;
  // sin firma de este armado (lo hizo el lanzador): las fechas, sin contar las del futuro
  const vieja = max > armada + 1000;
  if (!vieja) anotarRegistro(firma);
  return vieja;
}

/** Vuelve a armar la interfaz (uno a la vez). Devuelve true si quedó armada. */
export function rearmarInterfaz() {
  if (armando) return armando;
  const huella = leerFuentes().firma;
  armando = new Promise((ok) => {
    let salida = '';
    let p;
    try {
      p = spawn('npm', ['run', 'build'], { cwd: FUENTES_RAIZ, windowsHide: true, shell: process.platform === 'win32' });
    } catch (e) {
      fallo = { huella, salida: String(e?.message || e) };
      return ok(false);
    }
    const t = setTimeout(() => p.kill(), 300000);
    p.stdout.on('data', (d) => (salida += d));
    p.stderr.on('data', (d) => (salida += d));
    const fin = (codigo) => {
      clearTimeout(t);
      const bien = codigo === 0;
      fallo = bien ? null : { huella, salida: salida.slice(-1500) };
      // la firma de lo que había al empezar: si algo cambió mientras se armaba, la próxima mirada lo nota
      if (bien) anotarRegistro(huella);
      if (!bien) console.error('  [interfaz] no se pudo volver a armar:', salida.slice(-400));
      ok(bien);
    };
    p.on('error', () => fin(1));
    p.on('close', fin);
  }).finally(() => {
    armando = null;
  });
  return armando;
}

/** Para /api/estado: cuándo se armó (cambia al volver a armarla), si se está armando y si falló. */
export function estadoInterfaz() {
  return { armada: Math.round(armadaEn()), armando: !!armando, error: !!fallo };
}

/**
 * Mira cada 30 s si hay pantallas nuevas sin armar y las arma. Solo con la interfaz armada (no en --dev). En la nube no
 * (NUBE-017): la imagen ya la trae armada, pero al copiarla cambian las fechas, parecia vieja y volver a armarla dejaba la
 * portada sin archivos un rato en cada encendido. -> true si quedo mirando
 */
export function vigilarInterfaz() {
  if (entornoNube().nube) return false;
  const mirar = () => {
    if (armando || !interfazVieja()) return;
    if (fallo && fallo.huella === leerFuentes().firma) return; // ya falló con estos mismos archivos
    console.log('  [interfaz] hay pantallas nuevas: armándolas...');
    rearmarInterfaz();
  };
  setTimeout(mirar, 5000).unref?.();
  setInterval(mirar, 30000).unref?.();
  return true;
}
