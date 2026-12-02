// PAPELERA RECUPERABLE (2026-12-02): lo que borras de la Biblioteca (avatares, música, imágenes, clips) y de Carpetas
// (una carpeta entera o un archivo suyo) no se borra: se mueve aquí y se puede devolver a su lugar con un clic.
//
//   temp/_papelera/<id>/elemento.json   { id, tipo, nombre, detalle, fecha, bytes, piezas: [{ origen, guardado }] }
//   temp/_papelera/<id>/piezas/<n>      los archivos o carpetas tal cual estaban
//
// origen es la ruta relativa a la carpeta de la app (mis_archivos/biblioteca/clips/pixar/x.mp4, temp/_carpetas/a-1f2e).
// La papelera es de este computador: no se sube a GitHub (.gitignore). Nada se borra solo: solo «Borrar para siempre»
// (con confirmación) la vacía. Cuántos días guardarla es una decisión pendiente del usuario (ver contexto).
//
//   crearPapelera({ dir, raiz }) -> { enviar, listar, restaurar, borrarParaSiempre }   (para probar con carpetas aisladas)
//   papelera                       la de la app (temp/_papelera, raíz = la carpeta de la app)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { RAIZ, TEMP, PUERTO_DE_PRUEBA } from './rutas.js';

const ID = /^[0-9]{8}-[0-9]{6}-[a-f0-9]{6}$/;
const PAUSA = new Int32Array(new SharedArrayBuffer(4));
const error = (status, mensaje) => Object.assign(new Error(mensaje), { status });

const dentro = (base, ruta) => {
  const rel = path.relative(base, ruta);
  return Boolean(rel) && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
};
const leerJSON = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return null;
  }
};

function pesoDe(ruta) {
  try {
    const st = fs.lstatSync(ruta);
    if (!st.isDirectory()) return st.size;
    return fs.readdirSync(ruta).reduce((t, n) => t + pesoDe(path.join(ruta, n)), 0);
  } catch {
    return 0;
  }
}

/** Mueve (renombre; entre discos copia y después quita). En Windows reintenta si un archivo está abierto un instante. */
function mover(de, a) {
  fs.mkdirSync(path.dirname(a), { recursive: true });
  for (let i = 0; ; i++) {
    try {
      fs.renameSync(de, a);
      return;
    } catch (e) {
      if (e.code === 'EXDEV') {
        fs.cpSync(de, a, { recursive: true, errorOnExist: true, force: false });
        fs.rmSync(de, { recursive: true, force: true });
        return;
      }
      if (i >= 10 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw error(409, 'No pude moverlo (algún programa lo tiene abierto). Ciérralo y vuelve a intentarlo.');
      Atomics.wait(PAUSA, 0, 0, 60 * (i + 1));
    }
  }
}

export function crearPapelera({ dir, raiz }) {
  const raizReal = () => fs.realpathSync(raiz);
  const carpetaDe = (id) => {
    if (!ID.test(String(id || ''))) throw error(404, 'Eso ya no está en la papelera.');
    const c = path.join(dir, id);
    if (!fs.existsSync(path.join(c, 'elemento.json'))) throw error(404, 'Eso ya no está en la papelera.');
    return c;
  };
  const nuevoId = () => {
    const d = new Date();
    const p = (n, l = 2) => String(n).padStart(l, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${crypto.randomBytes(3).toString('hex')}`;
  };
  /** La ruta absoluta (y segura) de un origen guardado: siempre dentro de la carpeta de la app y fuera de la papelera. */
  const absolutaDe = (rel) => {
    if (typeof rel !== 'string' || !rel || rel.includes('\0') || path.isAbsolute(rel) || rel.split(/[\\/]/).some((p) => !p || p === '.' || p === '..')) throw error(400, 'El registro de la papelera no es válido.');
    const abs = path.join(raizReal(), ...rel.split('/'));
    if (!dentro(raizReal(), abs) || abs === path.resolve(dir) || dentro(path.resolve(dir), abs)) throw error(400, 'El registro de la papelera no es válido.');
    return abs;
  };

  /**
   * Manda a la papelera una o varias rutas que forman UN elemento (un avatar es su carpeta; un clip, su .mp4 + .png + .json).
   * Si algo falla a mitad, lo ya movido vuelve a su lugar. Devuelve el elemento (o null si no había nada que mover).
   */
  function enviar({ tipo, nombre, detalle = '', rutas }) {
    const base = raizReal();
    // la carpeta que la contiene, con sus enlaces resueltos (como la raíz): si la app se abre por un enlace, igual cuadra
    const real = (r) => path.join(fs.realpathSync(path.dirname(path.resolve(r))), path.basename(r));
    const lista = [...new Set((rutas || []).filter((r) => fs.existsSync(r)).map(real))];
    if (!lista.length) return null;
    for (const r of lista) if (!dentro(base, r) || dentro(path.resolve(dir), r) || r === path.resolve(dir)) throw error(400, 'Eso no se puede mandar a la papelera.');
    const id = nuevoId();
    const c = path.join(dir, id);
    fs.mkdirSync(path.join(c, 'piezas'), { recursive: true });
    const bytes = lista.reduce((t, r) => t + pesoDe(r), 0);
    const piezas = lista.map((r, i) => ({ origen: path.relative(base, r).split(path.sep).join('/'), guardado: `${i + 1}-${path.basename(r)}` }));
    const elemento = { id, tipo: String(tipo || 'otro'), nombre: String(nombre || piezas[0].origen).slice(0, 120), detalle: String(detalle || '').slice(0, 200), fecha: new Date().toISOString(), bytes, piezas };
    // El registro va ANTES de mover: si la app se cierra a mitad, la papelera sabe adónde devolver cada pieza.
    fs.writeFileSync(path.join(c, 'elemento.json'), `${JSON.stringify(elemento, null, 2)}\n`);
    const movidas = [];
    try {
      for (const [i, r] of lista.entries()) {
        mover(r, path.join(c, 'piezas', piezas[i].guardado));
        movidas.push(i);
      }
    } catch (e) {
      for (const i of movidas.reverse()) {
        try {
          mover(path.join(c, 'piezas', piezas[i].guardado), lista[i]);
        } catch {
          /* queda en la papelera, con su registro: se puede restaurar a mano desde la pantalla */
        }
      }
      if (!fs.readdirSync(path.join(c, 'piezas')).length) fs.rmSync(c, { recursive: true, force: true });
      throw e;
    }
    return elemento;
  }

  function listar() {
    if (!fs.existsSync(dir)) return { elementos: [], bytes: 0 };
    const elementos = fs
      .readdirSync(dir)
      .filter((d) => ID.test(d))
      .map((d) => leerJSON(path.join(dir, d, 'elemento.json')))
      .filter((e) => e && ID.test(String(e.id)) && Array.isArray(e.piezas))
      .map(({ id, tipo, nombre, detalle, fecha, bytes, piezas }) => ({ id, tipo, nombre, detalle, fecha, bytes: Number(bytes) || 0, piezas: piezas.length, origen: piezas[0]?.origen || '' }))
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    return { elementos, bytes: elementos.reduce((t, e) => t + e.bytes, 0) };
  }

  /** Devuelve todo a su lugar. Si ya hay algo con el mismo nombre allí, no pisa nada y avisa. */
  function restaurar(id) {
    const c = carpetaDe(id);
    const e = leerJSON(path.join(c, 'elemento.json'));
    if (!e || !Array.isArray(e.piezas) || !e.piezas.length) throw error(400, 'El registro de la papelera no es válido.');
    const plan = e.piezas.map((p) => {
      if (typeof p?.guardado !== 'string' || path.basename(p.guardado) !== p.guardado) throw error(400, 'El registro de la papelera no es válido.');
      return { desde: path.join(c, 'piezas', p.guardado), a: absolutaDe(p.origen), origen: p.origen };
    });
    // una pieza que ya volvió en un intento anterior (la app se cerró a mitad) no cuenta como choque
    const pendientes = plan.filter((p) => fs.existsSync(p.desde));
    const ocupadas = pendientes.filter((p) => fs.existsSync(p.a));
    if (ocupadas.length) throw error(409, `Ya hay algo con el mismo nombre en su lugar (${ocupadas[0].origen}). Bórralo o cámbiale el nombre y vuelve a intentarlo.`);
    for (const p of pendientes) mover(p.desde, p.a);
    fs.rmSync(c, { recursive: true, force: true });
    return { ok: true, id: e.id, tipo: e.tipo, nombre: e.nombre, origen: plan.map((p) => p.origen) };
  }

  /** Lo único que borra de verdad: lo pide el usuario, con confirmación en la pantalla. */
  function borrarParaSiempre(id) {
    const c = carpetaDe(id);
    const e = leerJSON(path.join(c, 'elemento.json')) || {};
    fs.rmSync(c, { recursive: true, force: true });
    return { ok: true, id, nombre: e.nombre || id, bytes: Number(e.bytes) || 0 };
  }

  return { enviar, listar, restaurar, borrarParaSiempre, dir };
}

// Las apps de prueba (otro puerto) tienen la suya, para no mezclarse con la del usuario.
export const DIR_PAPELERA = PUERTO_DE_PRUEBA ? path.join(TEMP, `_modo-prueba-${PUERTO_DE_PRUEBA}`, 'papelera') : path.join(TEMP, '_papelera');
export const papelera = crearPapelera({ dir: DIR_PAPELERA, raiz: RAIZ });
