// MIS PLANTILLAS DE LANDING (2026-12-01). Pedido: «el generador de landing page en base a una plantilla debe realizarlo
// tal cual, aprendiendo muy bien los textos», y «debe aprender y aplicar las estrategias por medio de los HTML que se
// proporcionarán».
//
// Una plantilla propia es un HTML que da el usuario (subido o pegado) o una landing que ya clonó. Vive en
// temp/_landings/_plantillas/<id>/:
//   plantilla.json   { id, nombre, origen, creado, estado, avisos, piezas, analisis, analisisError }
//   original.html    el HTML tal como llegó: NUNCA se toca (de aquí sale cada landing nueva)
//   index.html       la misma copia, para verla y capturarla (/landing/plantilla/<id>/index.html)
//   assets/          sus imágenes (solo si vino de una landing clonada)
//   textos.json      sus textos en orden: lo que la IA aprende y reescribe con el mismo papel y el mismo largo
//   analisis.json    el análisis de la IA, con lo que la plantilla ENSEÑA: la fórmula de cada sección, el estilo de
//                    sus textos y estrategias reutilizables (las usan todas las landings que se adaptan después)
//
// Crear con ella (index.js · crearConPlantilla): se copia original.html tal cual y solo cambian los textos y las imágenes
// del producto; al final se comprueba que la estructura (etiquetas, clases e ids, en orden) quedó idéntica.
//
//   listarPlantillas() · leerPlantilla(id) · guardarPlantilla({ nombre, html }) · plantillaDesdeLanding({ landingId, nombre })
//   analizarPlantilla(id, { motor }) · borrarPlantilla(id) · carpetaPlantilla(id) · estrategiasAprendidas() · huella(html)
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

const DIR = path.join(TEMP, '_landings', '_plantillas');
const RE_ID = /^[a-z0-9-]{3,80}$/;
export const MAX_HTML = 3 * 1024 * 1024;
const enCurso = new Set();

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
  return { textos, piezas: { textos: textos.length, imagenes: imagenes.length, secciones, faltan: faltan.slice(0, 40), scripts: raiz.querySelectorAll('script').length } };
}

const slug = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'plantilla';

function nueva({ nombre, html, origen, copiarAssets = null, analizar = true, motor = null }) {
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
  const { textos, piezas } = piezasDe(texto, carpeta);
  if (!textos.length) {
    fs.rmSync(carpeta, { recursive: true, force: true });
    throw new ErrorApp(400, 'Esa página no tiene textos visibles que aprender.');
  }
  escribirJSON(path.join(carpeta, 'textos.json'), textos.map((t, k) => ({ id: k, texto: t })));
  const avisos = [];
  if (piezas.faltan.length) avisos.push(`${piezas.faltan.length} archivos locales que usa el HTML no vinieron (${piezas.faltan.slice(0, 3).join(', ')}${piezas.faltan.length > 3 ? '…' : ''}). Se verán vacíos: usa direcciones completas (https://…) o crea la plantilla desde una landing clonada.`);
  if (piezas.scripts) avisos.push(`Tiene ${piezas.scripts} scripts: se conservan tal cual en las landings que crees con ella.`);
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

/** Un HTML subido o pegado: { nombre, html, analizar? }. */
export function guardarPlantilla({ nombre, html, analizar = true, motor = null } = {}) {
  return nueva({ nombre, html, origen: { tipo: 'html' }, analizar, motor });
}

/** Una landing que ya clonaste, con sus imágenes: { landingId, nombre? }. */
export function plantillaDesdeLanding({ landingId, nombre = '', analizar = true, motor = null } = {}) {
  const l = leerLanding(landingId);
  if (l.trabajando || l.estado === 'trabajando') throw new ErrorApp(409, 'Esa landing se está armando: espera a que termine.');
  const carpeta = carpetaLanding(l.id);
  const html = fs.existsSync(path.join(carpeta, 'index.html')) ? fs.readFileSync(path.join(carpeta, 'index.html'), 'utf8') : '';
  if (!html) throw new ErrorApp(409, 'Esa landing todavía no tiene su copia.');
  return nueva({ nombre: nombre || l.titulo, html, origen: { tipo: 'landing', landingId: l.id, url: l.url || null }, copiarAssets: path.join(carpeta, 'assets'), analizar, motor: motor || l.motor });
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
  enCurso.add(id);
  guardar(id, { estado: 'analizando', motor: m, analisisError: null, progreso: [] });
  (async () => {
    try {
      const carpeta = carpetaPlantilla(id);
      const { analisis, crudo, capturas, visual } = await analizarPagina({
        carpeta,
        id,
        url: `http://127.0.0.1:${PUERTO}/landing/plantilla/${encodeURIComponent(id)}/index.html`,
        motor: m,
        avanzar: (t) => aviso(id, t),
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
