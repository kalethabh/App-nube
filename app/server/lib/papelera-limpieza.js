// LIMPIEZA DE LA PAPELERA (2026-12-02, regla del usuario): lo borrado se guarda 30 días y la papelera tiene un tope de
// 5 GB. Pasados los 30 días, o si se pasa del tope (entonces primero lo más viejo), se PROPONE vaciar, pero SOLO lo que
// ya tiene copia verificada en la carpeta de la nube. Lo que no tiene copia nunca se vacía solo: la pantalla avisa.
// Nada se borra sin que el usuario lo vea y lo confirme en la pantalla de la papelera (POST /api/papelera/vaciar).
//
// «Tiene copia» = el elemento tiene al menos un archivo que no viaja por GitHub y todos ellos existen en la carpeta de la nube, en el
// mismo lugar donde el guardado lo copia (guardado.js: videosDeClips / videosDeCarpetas), con el mismo tamaño y sha256.
// Las imágenes y los .json de la biblioteca viajan por GitHub y no se exigen; las fotos de una carpeta sí. Un avatar, una música o
// una imagen de la biblioteca no tienen nada que copiar en la nube: cuentan como «sin copia» y no se vacían solos.
import fs from 'node:fs';
import path from 'node:path';
import { huellaAsync } from './archivo-nube.js';

export const DIAS_EN_PAPELERA = 30;
export const TOPE_BYTES = 5 * 1024 ** 3;
const DIA_MS = 86400000;
// Lo que NO exige copia en la nube porque viaja por GitHub (se decide por el LUGAR, no solo por la extensión): dentro de la
// biblioteca todo menos los videos (el .gitignore de su repositorio solo excluye mp4/mov/webm) y el carpeta.json de una
// carpeta. Todo lo demás (por ejemplo las fotos de temp/_carpetas/<id>/imagenes/, que el .gitignore deja solo en este
// computador) necesita su copia verificada, y hoy el guardado no copia esas fotos: la carpeta cuenta «sin copia».
const VIDEO_BIBLIOTECA = /\.(mp4|mov|webm|m4v)$/i;
const exentoDeCopia = (rel) =>
  (/^mis_archivos\/biblioteca\//.test(rel) && !VIDEO_BIBLIOTECA.test(rel)) || /^temp\/_carpetas\/[^/]+\/carpeta\.json$/.test(rel);

/** De dónde sale en la carpeta de la nube un archivo de la app (null = no se copia allí). */
export function destinoEnNube(origenRel) {
  const o = String(origenRel || '').replace(/\\/g, '/');
  let m = o.match(/^mis_archivos\/biblioteca\/clips\/([^/]+)\/([^/]+)$/);
  if (m) return `biblioteca/clips/${m[1]}/${m[2]}`;
  m = o.match(/^temp\/_carpetas\/([^/]+)\/videos\/([^/]+)$/);
  if (m) return `carpetas/${m[1]}/videos/${m[2]}`;
  return null;
}

function archivosDe(ruta, rel, out = []) {
  let st;
  try {
    st = fs.lstatSync(ruta);
  } catch {
    return out;
  }
  if (st.isDirectory()) for (const n of fs.readdirSync(ruta)) archivosDe(path.join(ruta, n), `${rel}/${n}`, out);
  else if (st.isFile()) out.push({ abs: ruta, rel });
  return out;
}

export function crearLimpieza({ papelera, carpetaNube, dias = DIAS_EN_PAPELERA, tope = TOPE_BYTES, ahora = () => Date.now() }) {
  const cache = new Map(); // «ruta|tam|mtime|ruta nube|tam|mtime» -> true: el sha256 de archivos grandes no se repite
  const firma = (a, b) => `${a.abs}|${a.st.size}|${a.st.mtimeMs}|${b.abs}|${b.st.size}|${b.st.mtimeMs}`;

  async function copiaVerificada(origen, destino) {
    let sa;
    let sb;
    try {
      sa = fs.statSync(origen);
      sb = fs.statSync(destino);
    } catch {
      return false;
    }
    if (!sa.isFile() || !sb.isFile() || sa.size !== sb.size) return false;
    const clave = firma({ abs: origen, st: sa }, { abs: destino, st: sb });
    if (cache.get(clave)) return true;
    const [x, y] = [await huellaAsync(origen), await huellaAsync(destino)];
    const igual = x.bytes === y.bytes && x.sha256 === y.sha256;
    if (igual) cache.set(clave, true);
    return igual;
  }

  /** ¿Todo lo pesado de este elemento tiene copia verificada en la nube? */
  async function tieneCopia(id) {
    const base = carpetaNube();
    if (!base) return false;
    const c = path.join(papelera.dir, id);
    let e;
    try {
      e = JSON.parse(fs.readFileSync(path.join(c, 'elemento.json'), 'utf8'));
    } catch {
      return false;
    }
    const medios = [];
    for (const p of e.piezas || []) {
      if (typeof p?.guardado !== 'string' || path.basename(p.guardado) !== p.guardado) return false;
      // origen de la pieza + lo que cuelga de ella (una carpeta entera trae sus subcarpetas)
      for (const f of archivosDe(path.join(c, 'piezas', p.guardado), String(p.origen), [])) {
        if (!exentoDeCopia(f.rel)) medios.push(f);
      }
    }
    if (!medios.length) return false;
    for (const f of medios) {
      const d = destinoEnNube(f.rel);
      if (!d || !(await copiaVerificada(f.abs, path.join(base, ...d.split('/'))))) return false;
    }
    return true;
  }

  /** Cada elemento con su copia, cuándo vence y si hoy se propone vaciar (y por qué). */
  async function plan() {
    const { elementos, bytes } = papelera.listar();
    const t = ahora();
    const lista = [];
    for (const e of elementos) {
      const quedaMs = new Date(e.fecha).getTime() + dias * DIA_MS - t;
      lista.push({ ...e, copia: await tieneCopia(e.id), venceEn: Math.ceil(quedaMs / DIA_MS), aVaciar: null });
    }
    for (const e of lista) if (e.copia && e.venceEn <= 0) e.aVaciar = 'vencido';
    // pasado del tope: lo más viejo con copia, hasta bajar del tope
    let total = bytes - lista.filter((e) => e.aVaciar).reduce((s, e) => s + e.bytes, 0);
    const porTope = [];
    if (total > tope) {
      for (const e of [...lista].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))) {
        if (total <= tope) break;
        if (e.copia && !e.aVaciar) {
          e.aVaciar = 'tope';
          porTope.push(e.id);
          total -= e.bytes;
        }
      }
    }
    const sinCopiaVencidos = lista.filter((e) => !e.copia && e.venceEn <= 0).length;
    const pasadoDelTope = total > tope;
    return {
      elementos: lista,
      bytes,
      dias,
      tope,
      pasadoDelTope,
      aVaciar: lista.filter((e) => e.aVaciar).map((e) => e.id),
      bytesAVaciar: lista.filter((e) => e.aVaciar).reduce((s, e) => s + e.bytes, 0),
      sinCopiaVencidos,
      sinCopia: lista.filter((e) => !e.copia).length,
      nube: Boolean(carpetaNube()),
    };
  }

  /** Vacía solo lo que el plan de HOY propone (se vuelve a calcular: nada se borra por una lista vieja). */
  async function vaciar(ids) {
    const p = await plan();
    const propuestos = new Set(p.aVaciar);
    const hechos = [];
    const omitidos = [];
    for (const id of new Set(ids || [])) {
      if (!propuestos.has(id)) {
        omitidos.push(id);
        continue;
      }
      papelera.borrarParaSiempre(id);
      hechos.push(id);
    }
    return { ok: true, vaciados: hechos.length, omitidos, ids: hechos };
  }

  return { plan, vaciar, tieneCopia };
}
