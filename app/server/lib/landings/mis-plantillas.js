// MIS PLANTILLAS DE LANDING (2026-12-01). Pedido: «el generador de landing page en base a una plantilla debe realizarlo
// tal cual, aprendiendo muy bien los textos», y «debe aprender y aplicar las estrategias por medio de los HTML que se
// proporcionarán».
//
// Una plantilla propia es un HTML que da el usuario (subido o pegado) o una landing que ya clonó. Vive en
// temp/_landings/_plantillas/<id>/:
//   plantilla.json   { id, nombre, origen, creado, estado, avisos, piezas, analisis, analisisError }
//   original.html    el HTML tal como llegó: NUNCA se toca (de aquí sale cada landing nueva)
//   index.html       la misma copia, para verla y capturarla (/landing/plantilla/<id>/index.html)
//   assets/          sus imágenes (si vino de una landing clonada)
//   …                (2026-12-01) o TODOS sus archivos en sus rutas (styles.css, datos.js, carrusel/01.webp…), si se
//                    subió la carpeta entera o se guardó desde una landing que dibuja su contenido con JavaScript
//   textos.json      sus textos en orden: lo que la IA aprende y reescribe con el mismo papel y el mismo largo
//   analisis.json    el análisis de la IA, con lo que la plantilla ENSEÑA: la fórmula de cada sección, el estilo de
//                    sus textos y estrategias reutilizables (las usan todas las landings que se adaptan después)
//
// Crear con ella (index.js · crearConPlantilla): se copia original.html tal cual y solo cambian los textos y las imágenes
// del producto; al final se comprueba que la estructura (etiquetas, clases e ids, en orden) quedó idéntica.
//
//   listarPlantillas() · leerPlantilla(id) · guardarPlantilla({ nombre, html }) · plantillaDesdeLanding({ landingId, nombre })
//   analizarPlantilla(id, { motor }) · borrarPlantilla(id) · carpetaPlantilla(id) · estrategiasAprendidas() · huella(html)
//   subirArchivo(id, ruta, bytes) · archivosDeDatos(carpeta, html) · INTERNOS (lo que no se copia a la landing)
//
// (2026-12-01) PLANTILLAS QUE SE DIBUJAN CON JAVASCRIPT (la landing de SCION): el HTML trae poco y el resto sale de un
// archivo de datos (combos, precios, reseñas, preguntas, pasos, imágenes del carrusel…). Esos .js locales se leen con
// textos-js.js: sus textos se aprenden y se reescriben, sus precios y sus imágenes también; el código no se toca.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from 'node-html-parser';
import { TEMP, PUERTO } from '../rutas.js';
import { leerJSON } from '../archivos.js';
import { escribirJSON, ErrorApp } from '../productos.js';
import { motorElegido } from '../motor-ia.js';
import { analizarPagina, leer as leerLanding, carpetaDe as carpetaLanding, _paraPruebas } from './index.js';
import { vincularCapturas } from './capturas.js';
import { textosHumanos, preciosDe, imagenesDe, tipoDeArchivo } from './textos-js.js';
import { AGENTE } from './navegador.js';
import { descargar } from '../descarga-segura.js';
import { registrarOcupado } from '../version.js';
import { entornoNube } from '../../../compartido/permisos.js';

const DIR = path.join(TEMP, '_landings', '_plantillas');
const RE_ID = /^[a-z0-9-]{3,80}$/;
export const MAX_HTML = 3 * 1024 * 1024;
export const MAX_ARCHIVO = 15 * 1024 * 1024;
const MAX_ARCHIVOS = 400;
// los archivos propios de la app dentro de la carpeta (no son de la plantilla: no se copian a la landing ni se sirven)
export const INTERNOS = new Set(['plantilla.json', 'analisis.json', 'textos.json', 'original.html', 'index.html', 'registro-analisis.log', 'analisis-capturas']);
const EXT_OK = /\.(html?|css|js|mjs|json|svg|webp|png|jpe?g|gif|avif|ico|woff2?|ttf|otf|mp4|webm)$/i;
const enCurso = new Set();
// (NUBE-009) Solo en la nube: analizar una plantilla de landing cuenta como trabajo en marcha para «Actualizar» y para apagar el motor (la Mac no cambia).
registrarOcupado(() => (entornoNube().nube && enCurso.size ? 'Se está analizando una plantilla de landing: actualiza cuando termine.' : null));

export const carpetaPlantilla = (id) => {
  if (!RE_ID.test(String(id || ''))) throw new ErrorApp(404, 'No encuentro esa plantilla.');
  return path.join(DIR, id);
};
const archivoDe = (id) => path.join(carpetaPlantilla(id), 'plantilla.json');
const guardar = (id, cambios) => {
  const p = { ...(leerJSON(archivoDe(id)) || {}), ...cambios, actualizado: new Date().toISOString() };
  escribirJSON(archivoDe(id), p);
  return p;
};
const aviso = (id, texto) => {
  const p = leerJSON(archivoDe(id)) || {};
  guardar(id, { progreso: [...(p.progreso || []), texto].slice(-8) });
};

export function leerPlantilla(id) {
  const p = leerJSON(archivoDe(id));
  if (!p) throw new ErrorApp(404, 'No encuentro esa plantilla.');
  return { ...p, trabajando: enCurso.has(id) };
}

export function listarPlantillas() {
  if (!fs.existsSync(DIR)) return { plantillas: [] };
  const plantillas = fs
    .readdirSync(DIR)
    .filter((d) => RE_ID.test(d))
    .map((d) => leerJSON(path.join(DIR, d, 'plantilla.json')))
    .filter(Boolean)
    .map((p) => ({ ...p, trabajando: enCurso.has(p.id) }))
    .sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
  return { plantillas };
}

export function borrarPlantilla(id) {
  if (enCurso.has(id)) throw new ErrorApp(409, 'Esa plantilla se está analizando: espera a que termine.');
  fs.rmSync(carpetaPlantilla(id), { recursive: true, force: true });
  return listarPlantillas();
}

// ---------------------------------------------------------------- la huella: para comprobar que se copió tal cual

const leerHtml = (html) => parse(html, { comment: true, blockTextElements: { script: true, noscript: true, style: true, pre: true, textarea: true } });

/** La estructura de la página: cada elemento (etiqueta, id y clases) en orden. Sin textos ni direcciones de imágenes. */
export function huella(html) {
  const out = [];
  const recorrer = (n) => {
    for (const h of n.childNodes || []) {
      if (h.nodeType !== 1) continue;
      if (h.getAttribute?.('data-nota-ia') !== undefined) continue; // la nota «imagen ilustrativa» que suma la app
      out.push(`${h.tagName.toLowerCase()}${h.id ? `#${h.id}` : ''}${(h.getAttribute('class') || '').trim() ? `.${h.getAttribute('class').trim().split(/\s+/).join('.')}` : ''}`);
      recorrer(h);
    }
  };
  recorrer(leerHtml(html));
  return out;
}

/** Compara la plantilla con la landing hecha con ella. */
export function compararConPlantilla(original, final) {
  const a = huella(original);
  const b = huella(final);
  let distintos = Math.abs(a.length - b.length);
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) distintos++;
  return { identica: distintos === 0, elementos: a.length, distintos };
}

// ---------------------------------------------------------------- guardar una plantilla

const RE_RELATIVA = /^(?!https?:|\/\/|data:|blob:|#|mailto:|tel:|javascript:)/i;

/** Lo que tiene la plantilla: textos, imágenes, secciones y los archivos locales que no vinieron. */
function piezasDe(html, carpeta) {
  const raiz = leerHtml(html);
  const { textosDe } = _paraPruebas;
  const textos = textosDe(raiz).map((t) => t.texto);
  const imagenes = raiz.querySelectorAll('img').map((i) => i.getAttribute('src') || i.getAttribute('data-src') || '').filter(Boolean);
  const locales = [
    ...imagenes,
    ...raiz.querySelectorAll('link[rel~="stylesheet"]').map((l) => l.getAttribute('href') || ''),
    ...raiz.querySelectorAll('script[src]').map((s) => s.getAttribute('src') || ''),
  ].filter((u) => u && RE_RELATIVA.test(u.trim()));
  const faltan = [...new Set(locales.map((u) => u.trim().split(/[?#]/)[0]))].filter((u) => {
    const f = path.resolve(carpeta, u.replace(/^\/+/, ''));
    return !f.startsWith(carpeta + path.sep) || !fs.existsSync(f);
  });
  const secciones = raiz.querySelectorAll('section,[data-seccion],.shopify-section').length;
  const datos = archivosDeDatos(carpeta, html);
  const textosDatos = datos.flatMap((d) => d.textos.map((t) => t.valor));
  // las imágenes que nombran los archivos de datos y que no vinieron
  const faltanDatos = datos.flatMap((d) => d.imagenes.map((x) => String(x.valor).trim().split(/[?#]/)[0])).filter((u) => RE_RELATIVA.test(u) && !fs.existsSync(path.resolve(carpeta, u.replace(/^\/+/, ''))));
  const todasFaltan = [...new Set([...faltan, ...faltanDatos])];
  return { textos: [...textos, ...textosDatos], piezas: { textos: textos.length + textosDatos.length, textosHtml: textos.length, imagenes: imagenes.length + datos.reduce((n, d) => n + d.imagenes.length, 0), secciones, faltan: todasFaltan.slice(0, 40), nFaltan: todasFaltan.length, scripts: raiz.querySelectorAll('script').length, datos: datos.map((d) => ({ archivo: d.archivo, tipo: d.tipo, textos: d.textos.length, precios: d.precios.length, imagenes: d.imagenes.length })) } };
}

/**
 * Los .js LOCALES de la página (sus <script src> relativos que existen en la carpeta) que tienen textos para personas:
 * [{ archivo, tipo: 'datos'|'interfaz', codigo, textos, precios, imagenes }]. Los de datos primero.
 */
export function archivosDeDatos(carpeta, html) {
  const raiz = leerHtml(html);
  const out = [];
  for (const sc of raiz.querySelectorAll('script[src]')) {
    const src = String(sc.getAttribute('src') || '').trim();
    if (!src || !RE_RELATIVA.test(src)) continue;
    const archivo = src.split(/[?#]/)[0].replace(/^\.?\/+/, '');
    const f = path.resolve(carpeta, archivo);
    if (!f.startsWith(carpeta + path.sep) || !fs.existsSync(f) || fs.statSync(f).size > 600 * 1024) continue;
    const codigo = fs.readFileSync(f, 'utf8');
    const tipo = tipoDeArchivo(codigo);
    if (!tipo || out.some((x) => x.archivo === archivo)) continue;
    out.push({ archivo, tipo, codigo, textos: textosHumanos(codigo), precios: preciosDe(codigo), imagenes: imagenesDe(codigo) });
  }
  return out.sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'datos' ? -1 : 1));
}

const slug = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'plantilla';

async function nueva({ nombre, html, origen, copiarAssets = null, analizar = true, motor = null, localizar = null }) {
  const n = String(nombre || '').trim().slice(0, 80);
  const texto = typeof html === 'string' ? html : '';
  if (!texto.trim()) throw new ErrorApp(400, 'Sube o pega el HTML de la plantilla.');
  if (Buffer.byteLength(texto) > MAX_HTML) throw new ErrorApp(413, 'Ese HTML pesa más de 3 MB. Quita las imágenes incrustadas (base64) o súbelo desde una landing clonada.');
  if (!/<(html|body)[\s>]/i.test(texto)) throw new ErrorApp(400, 'Eso no parece una página HTML completa (falta <html> o <body>).');
  const id = `${slug(n)}-${crypto.randomBytes(3).toString('hex')}`;
  const carpeta = carpetaPlantilla(id);
  fs.mkdirSync(carpeta, { recursive: true });
  if (copiarAssets && fs.existsSync(copiarAssets)) fs.cpSync(copiarAssets, path.join(carpeta, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'original.html'), texto);
  fs.writeFileSync(path.join(carpeta, 'index.html'), texto);
  if (localizar) await localizar(carpeta);
  const { textos, piezas } = piezasDe(texto, carpeta);
  if (!textos.length && origen.tipo !== 'carpeta') {
    fs.rmSync(carpeta, { recursive: true, force: true });
    throw new ErrorApp(400, 'Esa página no tiene textos visibles que aprender.');
  }
  escribirJSON(path.join(carpeta, 'textos.json'), textos.map((t, k) => ({ id: k, texto: t })));
  const avisos = avisosDe(piezas);
  let m = motor;
  if (!['claude', 'codex'].includes(m)) {
    try {
      m = motorElegido() || 'claude';
    } catch {
      m = 'claude';
    }
  }
  guardar(id, { id, nombre: n || 'Mi plantilla', origen, motor: m, creado: new Date().toISOString(), estado: 'lista', avisos, piezas, analisis: null, analisisError: null, progreso: [] });
  if (analizar !== false) analizarPlantilla(id);
  return leerPlantilla(id);
}

function avisosDe(piezas) {
  const avisos = [];
  if (piezas.nFaltan || piezas.faltan.length) avisos.push(`${piezas.nFaltan || piezas.faltan.length} archivos que usa la página no vinieron (${piezas.faltan.slice(0, 3).join(', ')}${piezas.faltan.length > 3 ? '…' : ''}). Se verán vacíos: sube la carpeta entera de la landing o créala desde una landing clonada.`);
  for (const d of piezas.datos || []) avisos.push(`${d.archivo}: ${d.textos} textos${d.precios ? `, ${d.precios} precios` : ''}${d.imagenes ? ` y ${d.imagenes} imágenes` : ''} que dibuja con JavaScript. ${d.tipo === 'datos' ? 'Es su archivo de datos: se reescribe para cada producto (el código no se toca).' : 'Es código que dibuja la página: sus textos de interfaz no se tocan (solo cambian las fotos que nombra).'}`);
  if (piezas.scripts) avisos.push(`Tiene ${piezas.scripts} scripts: se conservan tal cual en las landings que crees con ella.`);
  return avisos;
}

/** (2026-12-01) Un archivo más de la plantilla (su CSS, sus scripts, sus imágenes…) en su ruta: al subir la carpeta entera. */
export function subirArchivo(id, ruta, bytes) {
  const p = leerPlantilla(id);
  if (p.trabajando || p.estado === 'analizando') throw new ErrorApp(409, 'Esa plantilla se está analizando: espera a que termine.');
  const r = String(ruta || '').replace(/\\/g, '/').replace(/^\.?\/+/, '').trim();
  if (!r || r.split('/').some((x) => !x || x === '..' || x.startsWith('.')) || r.length > 300) throw new ErrorApp(400, 'Esa ruta de archivo no sirve.');
  if (!EXT_OK.test(r)) throw new ErrorApp(415, `No guardo ese tipo de archivo (${path.extname(r) || 'sin extensión'}).`);
  if (INTERNOS.has(r.split('/')[0])) throw new ErrorApp(400, `«${r}» es un nombre que usa la app: cámbiale el nombre.`);
  if (!Buffer.isBuffer(bytes) || !bytes.length) throw new ErrorApp(400, 'El archivo vino vacío.');
  if (bytes.length > MAX_ARCHIVO) throw new ErrorApp(413, 'Ese archivo pesa más de 15 MB.');
  const carpeta = carpetaPlantilla(id);
  const f = path.resolve(carpeta, r);
  if (!f.startsWith(carpeta + path.sep)) throw new ErrorApp(400, 'Esa ruta de archivo no sirve.');
  const hay = contarArchivos(carpeta);
  if (hay >= MAX_ARCHIVOS && !fs.existsSync(f)) throw new ErrorApp(413, `Una plantilla puede tener hasta ${MAX_ARCHIVOS} archivos.`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, bytes);
  const html = fs.readFileSync(path.join(carpeta, 'original.html'), 'utf8');
  const { textos, piezas } = piezasDe(html, carpeta);
  escribirJSON(path.join(carpeta, 'textos.json'), textos.map((t, k) => ({ id: k, texto: t })));
  return guardar(id, { piezas, avisos: avisosDe(piezas), origen: { ...(p.origen || {}), tipo: 'carpeta' } });
}

function contarArchivos(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) n += e.isDirectory() ? contarArchivos(path.join(dir, e.name)) : 1;
  return n;
}

/** Un HTML subido o pegado: { nombre, html, analizar? }. */
export function guardarPlantilla({ nombre, html, analizar = true, motor = null, carpeta = false } = {}) {
  // (2026-12-01) carpeta: el HTML de una carpeta entera; sus demás archivos llegan después con subirArchivo()
  return nueva({ nombre, html, origen: { tipo: carpeta ? 'carpeta' : 'html' }, analizar, motor });
}

const bajar = async (url) => {
  // (PRE-002) por el cliente seguro: nada de la red interna, ni por redirección
  const r = await descargar(url, { headers: { 'User-Agent': AGENTE }, tope: MAX_ARCHIVO, tiempoMs: 30000 });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.cuerpo;
};

/**
 * (2026-12-01) Una landing clonada en modo fiel deja los scripts de la tienda con su dirección completa. Si son de la
 * MISMA página (su archivo de datos, el script que la dibuja), se bajan a la plantilla en su misma ruta (así sus rutas
 * relativas siguen sirviendo), junto con las imágenes que nombran. -> el HTML con esos scripts locales
 */
async function localizarScripts(html, base, carpeta) {
  const origen = new URL(base);
  const raiz = leerHtml(html);
  const avisos = [];
  const scripts = raiz.querySelectorAll('script[src]').filter((s) => {
    try {
      const u = new URL(s.getAttribute('src'), base);
      return u.origin === origen.origin && /\.m?js$/i.test(u.pathname);
    } catch {
      return false;
    }
  });
  let cambio = false;
  for (const s of scripts) {
    const u = new URL(s.getAttribute('src'), base);
    const ruta = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    const f = path.resolve(carpeta, ruta);
    if (!ruta || !f.startsWith(carpeta + path.sep) || INTERNOS.has(ruta.split('/')[0])) continue;
    try {
      const b = await bajar(u.href);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, b);
      s.setAttribute('src', ruta);
      cambio = true;
      // las imágenes que nombra (las del carrusel, las de las reseñas…), en su misma ruta
      for (const im of imagenesDe(b.toString('utf8'))) {
        try {
          const iu = new URL(String(im.valor).trim(), base);
          if (iu.origin !== origen.origin) continue;
          const ir = decodeURIComponent(iu.pathname).replace(/^\/+/, '');
          const fi = path.resolve(carpeta, ir);
          if (!ir || !fi.startsWith(carpeta + path.sep) || fs.existsSync(fi) || INTERNOS.has(ir.split('/')[0])) continue;
          fs.mkdirSync(path.dirname(fi), { recursive: true });
          fs.writeFileSync(fi, await bajar(iu.href));
        } catch {
          /* esa imagen queda faltando (se avisa) */
        }
      }
    } catch (e) {
      avisos.push(`No pude bajar ${ruta} (${e.message}): queda apuntando a la página original.`);
    }
  }
  return { html: cambio ? raiz.toString() : html, avisos };
}

/** Una landing que ya clonaste, con sus imágenes: { landingId, nombre? }. */
export async function plantillaDesdeLanding({ landingId, nombre = '', analizar = true, motor = null, aunArmandose = false } = {}) {
  const l = leerLanding(landingId);
  // aunArmandose: «Clonar para mi producto» la pasa a plantilla en medio de su propio trabajo (index.js)
  if (!aunArmandose && (l.trabajando || l.estado === 'trabajando')) throw new ErrorApp(409, 'Esa landing se está armando: espera a que termine.');
  return desdeCarpetaClonada({ carpeta: carpetaLanding(l.id), url: l.url, nombre: nombre || l.titulo, origen: { tipo: 'landing', landingId: l.id, url: l.url || null }, analizar, motor: motor || l.motor });
}

/** Una copia clonada (index.html + assets/) a plantilla: baja sus scripts del mismo sitio y lo que nombran. */
async function desdeCarpetaClonada({ carpeta, url, nombre, origen, analizar = true, motor = null }) {
  const l = { url, titulo: nombre, motor, id: origen.landingId || null };
  const html = fs.existsSync(path.join(carpeta, 'index.html')) ? fs.readFileSync(path.join(carpeta, 'index.html'), 'utf8') : '';
  if (!html) throw new ErrorApp(409, 'Esa landing todavía no tiene su copia.');
  // sus scripts de la misma página, a la plantilla (sus textos se reescriben para cada producto)
  let final = html;
  let extra = [];
  const pendientes = [];
  if (l.url) {
    const tmp = fs.mkdtempSync(path.join(TEMP, '_plantilla-'));
    try {
      const r = await localizarScripts(html, l.url, tmp);
      final = r.html;
      extra = r.avisos;
      for (const e of fs.readdirSync(tmp)) pendientes.push(e);
      const p = await nueva({ nombre: nombre || l.titulo, html: final, origen, copiarAssets: path.join(carpeta, 'assets'), analizar: false, motor: motor || l.motor, localizar: (destino) => { for (const e of pendientes) fs.cpSync(path.join(tmp, e), path.join(destino, e), { recursive: true }); } });
      if (extra.length) guardar(p.id, { avisos: [...extra, ...(p.avisos || [])] });
      if (analizar !== false) analizarPlantilla(p.id);
      return leerPlantilla(p.id);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  return nueva({ nombre: nombre || l.titulo, html: final, origen: { ...origen, url: null }, copiarAssets: path.join(carpeta, 'assets'), analizar, motor: motor || l.motor });
}

// ---------------------------------------------------------------- la plantilla BASE (2026-12-01h)
// «Crear desde cero» siempre parte de la landing gris de SCION que dio el usuario. No viene en el repositorio (es su
// página): la primera vez la app la clona por su dirección, la guarda como plantilla (con su archivo de datos) y la
// estudia; las siguientes la reutiliza. Se puede cambiar con ANUNCIOS_PLANTILLA_BASE_URL (las pruebas usan una local).
export const PLANTILLA_BASE = { url: process.env.ANUNCIOS_PLANTILLA_BASE_URL || 'https://scion-cuidado-diario.kad-ads-3396.chatgpt.site/', nombre: 'SCION (base)' };
let preparandoBase = null;

/** La plantilla base ya guardada (o null). */
export function plantillaBase() {
  const p = listarPlantillas().plantillas.find((x) => x.base === true);
  return p && fs.existsSync(path.join(DIR, p.id, 'original.html')) ? leerPlantilla(p.id) : null;
}

/** Espera a que una plantilla termine de analizarse (hasta 20 minutos). */
export async function esperarPlantilla(id, maxMs = 20 * 60 * 1000) {
  const fin = Date.now() + maxMs;
  while (enCurso.has(id) && Date.now() < fin) await new Promise((ok) => setTimeout(ok, 1000));
  return leerPlantilla(id);
}

/** La base lista para usar: la clona y la aprende la primera vez. avanzar(texto) cuenta lo que pasa. */
export function asegurarPlantillaBase({ motor = null, avanzar = () => {} } = {}) {
  const hay = plantillaBase();
  if (hay) return esperarPlantilla(hay.id);
  if (!preparandoBase) {
    preparandoBase = (async () => {
      const tmp = fs.mkdtempSync(path.join(TEMP, '_base-'));
      try {
        avanzar(`Preparando la plantilla base ${PLANTILLA_BASE.nombre} (solo la primera vez): la copio tal cual…`);
        const { clonarLanding } = await import('./clonar.js');
        await clonarLanding({ url: PLANTILLA_BASE.url, carpeta: tmp, fiel: true, alAvanzar: () => {} });
        const p = await desdeCarpetaClonada({ carpeta: tmp, url: PLANTILLA_BASE.url, nombre: PLANTILLA_BASE.nombre, origen: { tipo: 'base', url: PLANTILLA_BASE.url }, analizar: false, motor });
        guardar(p.id, { base: true });
        avanzar('Estudiando cómo están escritos sus textos (fórmulas, tono y estrategias)…');
        analizarPlantilla(p.id, { motor });
        return await esperarPlantilla(p.id);
      } catch (e) {
        throw new ErrorApp(502, `No pude traer la plantilla base (${PLANTILLA_BASE.url}): ${e?.publico || e?.message || 'sin respuesta'}. Revisa tu internet y prueba de nuevo.`);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
        preparandoBase = null;
      }
    })();
  }
  return preparandoBase;
}

// ---------------------------------------------------------------- aprender de ella (IA)

const T = (x, n = 400) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
const L = (x, n = 15, largo = 300) => (Array.isArray(x) ? x.map((y) => T(y, largo)).filter(Boolean).slice(0, n) : []);

/** Lo que la plantilla enseña (además del análisis de siempre), limpio. */
export function limpiarAprendizaje(c = {}) {
  const e = c?.estilo && typeof c.estilo === 'object' ? c.estilo : {};
  return {
    estilo: { tono: T(e.tono), persona: T(e.persona, 120), titulares: T(e.titulares), frases: T(e.frases), recursos: L(e.recursos, 10, 160) },
    vocabulario: L(c?.vocabulario, 25, 80),
    estrategias: L(c?.estrategias, 15),
    formulas: (Array.isArray(c?.secciones) ? c.secciones : []).map((s) => ({ titulo: T(s?.titulo, 200), formula: T(s?.formula), ejemplo: T(s?.ejemplo, 300) })).filter((s) => s.formula).slice(0, 30),
  };
}

const ESQUEMA_APRENDER = `,
  "estilo": { "tono": "cómo suena (cercano, experto, urgente…) con un ejemplo", "persona": "tú, usted o vos; primera o tercera persona", "titulares": "largo y forma de los titulares (palabras, mayúsculas, preguntas, números)", "frases": "largo y ritmo de los párrafos y viñetas", "recursos": ["emojis, negritas, signos, comparaciones, preguntas retóricas… los que use"] },
  "vocabulario": ["palabras y frases de venta que repite y conviene reutilizar"],
  "estrategias": ["reglas reutilizables en otras landings, en la forma «para <objetivo>, <haz esto> (como en <dónde de esta página>)»"]`;

export function analizarPlantilla(id, { motor } = {}) {
  const p = leerPlantilla(id);
  if (enCurso.has(id)) throw new ErrorApp(409, 'Ya la estoy analizando.');
  const m = ['claude', 'codex'].includes(motor) ? motor : p.motor || 'claude';
  guardar(id, { estado: 'analizando', motor: m, analisisError: null, progreso: [] }); // (NUBE-009) antes de marcarla: si esto falla, no queda «en curso» para siempre
  enCurso.add(id);
  (async () => {
    try {
      const carpeta = carpetaPlantilla(id);
      const { analisis, crudo, capturas, visual } = await analizarPagina({
        carpeta,
        id,
        url: `http://127.0.0.1:${PUERTO}/landing/plantilla/${encodeURIComponent(id)}/index.html`,
        motor: m,
        avanzar: (t) => aviso(id, t),
        textosExtra: archivosDeDatos(carpeta, fs.readFileSync(path.join(carpeta, 'original.html'), 'utf8')).filter((d) => d.tipo === 'datos').flatMap((d) => d.textos.map((t) => t.valor)),
        conScripts: true,
        origen: 'El usuario dio esta página como PLANTILLA: sus landings nuevas copiarán su diseño tal cual, y la app tiene que aprender cómo están escritos sus textos y qué estrategias de venta usa para aplicarlos a otros productos.',
        aprender: ESQUEMA_APRENDER,
      });
      const aprendizaje = limpiarAprendizaje(crudo);
      // la fórmula y el ejemplo de cada sección, junto a ella (limpiarAnalisis no los guarda)
      const crudas = Array.isArray(crudo?.secciones) ? crudo.secciones : [];
      const secciones = vincularCapturas(analisis.secciones.map((s, k) => ({ ...s, formula: T(crudas[k]?.formula), ejemplo: T(crudas[k]?.ejemplo, 300) })), capturas);
      guardar(id, { estado: 'lista', analisis: { ...analisis, secciones, ...aprendizaje, capturasError: visual.error || null, fecha: new Date().toISOString() }, analisisError: null });
      aviso(id, `Aprendida: ${secciones.length} secciones, ${aprendizaje.formulas.length} fórmulas y ${aprendizaje.estrategias.length} estrategias.`);
    } catch (e) {
      console.error('[plantillas]', id, e);
      guardar(id, { estado: 'lista', analisisError: e?.publico || 'No se pudo analizar. Toca «Analizar» para probar de nuevo.' });
    } finally {
      enCurso.delete(id);
    }
  })();
  return leerPlantilla(id);
}

/**
 * Las estrategias aprendidas de TODAS las plantillas analizadas (las más nuevas primero, sin repetir), en texto para un
 * prompt. `excepto` deja fuera una (cuando ya va entera en el prompt). '' si todavía no hay.
 */
export function estrategiasAprendidas({ excepto = null, max = 25 } = {}) {
  const vistas = new Set();
  const lineas = [];
  for (const p of listarPlantillas().plantillas) {
    if (p.id === excepto) continue;
    for (const e of p.analisis?.estrategias || []) {
      const k = e.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      if (!k || vistas.has(k)) continue;
      vistas.add(k);
      lineas.push(`- ${e} (de «${p.nombre}»)`);
      if (lineas.length >= max) return lineas.join('\n');
    }
  }
  return lineas.join('\n');
}

/** Lo que va al prompt de quien escribe la landing con esta plantilla: cómo está escrita y por qué vende. */
export function contextoDePlantilla(id) {
  const p = leerPlantilla(id);
  const a = p.analisis;
  if (!a) return '';
  const secciones = (a.secciones || []).map((s, k) => `${k + 1}. [${s.tipo || 'sección'}] «${s.titulo}» · objetivo: ${s.objetivo || '—'}${s.formula ? ` · fórmula: ${s.formula}` : ''}${s.ejemplo ? ` · ejemplo: «${s.ejemplo}»` : ''}`).join('\n');
  const e = a.estilo || {};
  return `CÓMO ESTÁ ESCRITA LA PLANTILLA «${p.nombre}» (lo aprendió la app al analizarla; aplícalo):
Estrategia: ${a.resumen}
Ángulo: ${a.angulo || '—'} · Gancho: ${a.gancho || '—'} · Oferta: ${a.oferta || '—'}
Secciones en orden, con su objetivo y la fórmula de su texto:
${secciones}
Estilo: tono ${e.tono || '—'}; ${e.persona || ''}; titulares: ${e.titulares || '—'}; frases: ${e.frases || '—'}${e.recursos?.length ? `; recursos: ${e.recursos.join(', ')}` : ''}.
${a.vocabulario?.length ? `Vocabulario de venta que usa: ${a.vocabulario.join(', ')}.\n` : ''}${a.estrategias?.length ? `Sus estrategias:\n${a.estrategias.map((x) => `- ${x}`).join('\n')}\n` : ''}${a.objeciones?.length ? `Objeciones que responde: ${a.objeciones.join(' · ')}\n` : ''}`;
}
