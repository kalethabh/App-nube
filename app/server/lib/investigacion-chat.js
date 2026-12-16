// (2026-11-29e) EL CHAT AL FINAL DE LA INVESTIGACIÓN DE MERCADO. Pedido del usuario: «en la parte final, debajo de la
// investigación de mercado, un chat al cual pueda seguir preguntándole, subiéndole imágenes de referencia, para que me dé
// los titulares (títulos, subtítulos y contenido para los ads)».
//
// Uno por producto, en temp/_productos/<id>/investigacion/: chat.json (los mensajes), chat-adjuntos/<id>/ (lo que le pasas,
// lib/adjuntos-chat.js) y chat-contexto.md (lo que lee la IA: la investigación con lo resaltado primero, la competencia y
// sus ganchos validados, la ficha, lo de venta y las reglas de titulares de la app). Contesta tu IA (Claude o ChatGPT,
// lib/motor-ia.js), de una vez por mensaje, con { respuesta, propuestas: [{ angulo, titulo, subtitulo, contenido }] }.
//
//   chat(id) · enviar(id, texto, adjuntos) · borrar(id) · subirAdjunto(id, bytes, nombre) · rutaAdjunto(id, adj, archivo)
//   calificar(id, mensaje, i, { gusta, porque })
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { RAIZ } from './rutas.js';
import { leerJSON } from './archivos.js';
import { PRODUCTOS, ErrorApp, escribirJSON, idValido, leerProducto, leerFicha } from './productos.js';
import { guardarAdjunto, metaDe, rutaDe } from './adjuntos-chat.js';
import { registrarOcupado } from './version.js';
import { entornoNube } from '../../compartido/permisos.js';

const TOPE_MENSAJES = 200;
const MAX_ADJUNTOS = 6;
const MAX_PROPUESTAS = 15;
const ahora = () => new Date().toISOString();
const limpio = (t, n = 4000) => String(t ?? '').replace(/\r/g, '').trim().slice(0, n);

const dir = (id) => path.join(PRODUCTOS, id, 'investigacion');
const rutaChat = (id) => path.join(dir(id), 'chat.json');
const dirAdjuntos = (id) => path.join(dir(id), 'chat-adjuntos');
const rel = (abs) => path.relative(RAIZ, abs).replace(/\\/g, '/');
const pensando = new Set(); // los productos que están contestando
// (NUBE-009) Solo en la nube: la IA contestando en el chat de investigación cuenta como trabajo en marcha para «Actualizar» y para apagar el motor (la Mac no cambia).
registrarOcupado(() => (entornoNube().nube && pensando.size ? 'La IA está contestando en el chat de investigación: actualiza cuando termine.' : null));

function validar(id) {
  if (!idValido(id) || !leerProducto(id)) throw new ErrorApp(404, 'No encuentro ese producto.');
}
const leerChat = (id) => {
  const c = leerJSON(rutaChat(id));
  return { mensajes: Array.isArray(c?.mensajes) ? c.mensajes : [] };
};
function guardarChat(id, c) {
  fs.mkdirSync(dir(id), { recursive: true });
  escribirJSON(rutaChat(id), { mensajes: c.mensajes.slice(-TOPE_MENSAJES) });
}

const urlAdjunto = (id, m) => `/archivos/investigacion-chat/${id}/${m.id}/${m.archivo}`;
const paraLaPantalla = (id, m) => ({ id: m.id, nombre: m.nombre, tipo: m.tipo, url: urlAdjunto(id, m) });
export const rutaAdjunto = (id, adj, archivo) => (idValido(id) ? rutaDe(dirAdjuntos(id), adj, archivo) : null);

/** Un archivo para el chat: imagen de referencia, PDF, Word o texto (sin videos). */
export async function subirAdjunto(id, bytes, nombre = '') {
  validar(id);
  return paraLaPantalla(id, await guardarAdjunto(dirAdjuntos(id), bytes, nombre, { videos: false }));
}

/** GET: los mensajes (con sus adjuntos listos para mostrar) y si está contestando. */
export function chat(id) {
  validar(id);
  const c = leerChat(id);
  const mensajes = c.mensajes.map((m) => {
    const x = { ...m };
    if (Array.isArray(m.adjuntos)) x.adjuntos = m.adjuntos.map((a) => metaDe(dirAdjuntos(id), a)).filter(Boolean).map((a) => paraLaPantalla(id, a));
    return x;
  });
  return { mensajes, pensando: pensando.has(id) };
}

export function borrar(id) {
  validar(id);
  if (pensando.has(id)) throw new ErrorApp(409, 'Espera a que termine de contestar.');
  fs.rmSync(rutaChat(id), { force: true });
  fs.rmSync(dirAdjuntos(id), { recursive: true, force: true });
  return chat(id);
}

// ---------------------------------------------------------------- lo que lee la IA

async function armarContexto(id) {
  const partes = [];
  const p = leerProducto(id) || {};
  partes.push(`# ${p.nombre || id}`);
  const ficha = leerFicha(id);
  if (ficha) partes.push(`## La ficha del producto\n${JSON.stringify(ficha, null, 2).slice(0, 12000)}`);
  try {
    const inv = await import('./investigacion.js');
    const md = inv.aMarkdown(id);
    if (md) partes.push(`## LA INVESTIGACIÓN DE MERCADO\n${md}`);
  } catch (e) {
    console.error('[investigacion-chat] investigación', e?.message || e);
  }
  try {
    const comp = await import('./competencia.js');
    const md = comp.aMarkdown(id);
    if (md) partes.push(`## LA COMPETENCIA\n${md}`);
    const ganchos = comp.ganchosValidados(id, 30);
    if (ganchos.length) partes.push(`## Ganchos validados de la competencia (los menos saturados primero; adáptalos, no los copies)\n${ganchos.map((g) => `- ${g.gancho}${g.categoria ? ` · ${g.categoria}` : ''}${g.saturacion ? ` · saturación ${g.saturacion}` : ''}`).join('\n')}`);
  } catch (e) {
    console.error('[investigacion-chat] competencia', e?.message || e);
  }
  try {
    const { textoTitulosMayaverra } = await import('./imagen-ads/titulares.js');
    const { textoVenta, REGLAS_CONVERSION } = await import('./imagen-ads/sesiones.js');
    const { ajustesDe } = await import('./imagen-ads/ajustes-producto.js');
    const venta = ajustesDe(id);
    const brief = { venta: venta && Object.keys(venta).length ? venta : null };
    partes.push(`## Reglas de titulares de la app (para títulos y subtítulos de anuncios de imagen)${textoTitulosMayaverra(brief)}${textoVenta(brief)}\n${REGLAS_CONVERSION}`);
  } catch (e) {
    console.error('[investigacion-chat] reglas', e?.message || e);
  }
  const archivo = path.join(dir(id), 'chat-contexto.md');
  fs.mkdirSync(dir(id), { recursive: true });
  fs.writeFileSync(archivo, partes.join('\n\n'));
  return archivo;
}

function adjuntoParaLaIA(id, m) {
  if (m.tipo === 'documento') return `«${m.nombre}» (documento, su texto en ${rel(path.join(dirAdjuntos(id), m.id, 'texto.md'))})`;
  return `«${m.nombre}» (${m.tipo === 'imagen' ? 'IMAGEN de referencia' : m.tipo}, en ${rel(path.join(dirAdjuntos(id), m.id, m.archivo))})`;
}

function historia(id, mensajes) {
  const recientes = mensajes.slice(-14);
  return recientes
    .map((m, k) => {
      const adj = (m.adjuntos || []).map((a) => metaDe(dirAdjuntos(id), a)).filter(Boolean);
      // los archivos de los últimos mensajes van con su ruta (para abrirlos); los viejos, solo el nombre
      const ver = adj.length ? ` [adjuntó: ${adj.map((x) => (k >= recientes.length - 4 ? adjuntoParaLaIA(id, x) : `«${x.nombre}»`)).join('; ')}]` : '';
      const props = m.propuestas?.length ? ` [le diste ${m.propuestas.length} propuestas: ${m.propuestas.map((x) => `«${x.titulo}»`).join(', ').slice(0, 600)}]` : '';
      const notas = (m.propuestas || []).filter((x) => x.voto).map((x) => `«${x.titulo}»: ${x.voto === 'si' ? 'le gustó' : `no le gustó${x.porque ? ` (${x.porque})` : ''}`}`);
      return `${m.de === 'tu' ? 'USUARIO' : 'TÚ'}: ${m.texto}${ver}${props}${notas.length ? ` [opinó: ${notas.join('; ')}]` : ''}`;
    })
    .join('\n');
}

function limpiarPropuestas(lista) {
  return (Array.isArray(lista) ? lista : [])
    .filter((x) => x && typeof x === 'object')
    .map((x) => ({ angulo: limpio(x.angulo, 120), titulo: limpio(x.titulo, 200), subtitulo: limpio(x.subtitulo, 400), contenido: limpio(x.contenido, 3000) }))
    .filter((x) => x.titulo && (x.subtitulo || x.contenido))
    .slice(0, MAX_PROPUESTAS);
}

async function responder(id) {
  pensando.add(id);
  let texto = '';
  let propuestas = [];
  const salida = path.join(dir(id), `respuesta-${crypto.randomBytes(4).toString('hex')}.json`);
  try {
    const contexto = await armarContexto(id);
    const { textoClaude } = await import('./claude.js');
    const { lanzarSesion, prohibidasComunes } = await import('./motor-ia.js');
    const inv = await import('./investigacion.js');
    const aprendidos = inv.aprendizajesDeTextos(25);
    const c = leerChat(id);
    const p = leerProducto(id) || {};
    const prompt = textoClaude('tarea-investigacion-chat', {
      producto: p.nombre || id,
      contexto: rel(contexto),
      historia: historia(id, c.mensajes),
      salida: rel(salida),
      aprendizajes: aprendidos ? `\n## Cómo quiere el usuario los textos (lo que corrigió y calificó antes: escríbelos así)\n${aprendidos}` : '',
    });
    let r = { ok: false };
    try {
      r = await lanzarSesion({
        tipo: 'guion',
        uuid: crypto.randomUUID(),
        prompt,
        herramientas: ['Read', 'Write'],
        permitidas: [`Write(./${rel(salida)})`, `Edit(./${rel(salida)})`, `Read(./${rel(contexto)})`, `Read(./${rel(dirAdjuntos(id))}/**)`],
        prohibidas: prohibidasComunes({ terminal: false }),
        registro: path.join(dir(id), 'registro', 'chat.log'),
        timeoutMs: 6 * 60000,
        maxTurnos: 14,
        correcciones: 1,
        verificar: async () => {
          const d = leerJSON(salida);
          return typeof d?.respuesta === 'string' && d.respuesta.trim() && Array.isArray(d.propuestas ?? [])
            ? { ok: true }
            : { ok: false, errores: [`Escribe ${rel(salida)} con { "respuesta": "…", "propuestas": [ { "angulo", "titulo", "subtitulo", "contenido" } ] }.`] };
        },
      });
    } catch (e) {
      r = { ok: false, error: e.message };
    }
    const d = leerJSON(salida);
    texto = limpio(d?.respuesta, 4000);
    propuestas = limpiarPropuestas(d?.propuestas);
    if (!texto) {
      const { nombreIA } = await import('./motor-ia.js');
      texto = r?.sinMotor
        ? 'Todavía no elegiste tu IA: ve a Ajustes › Conexiones y vuelve a escribirme.'
        : r?.limite
          ? `Se acabó el uso de tu plan de ${nombreIA(r.motor)} por ahora. Escríbeme cuando se renueve.`
          : 'No pude contestar esta vez. ¿Me lo escribes de nuevo?';
    }
  } catch (e) {
    console.error('[investigacion-chat]', e);
    texto = 'Algo falló de mi lado. ¿Me lo escribes de nuevo?';
  } finally {
    fs.rmSync(salida, { force: true });
    const c = leerChat(id);
    c.mensajes.push({ id: crypto.randomBytes(5).toString('hex'), de: 'ia', texto, ...(propuestas.length ? { propuestas } : {}), fecha: ahora() });
    guardarChat(id, c);
    pensando.delete(id);
  }
}

/** POST: guarda tu mensaje y lanza la respuesta (no espera). 409 si todavía está contestando. */
export function enviar(id, texto, adjuntos = []) {
  validar(id);
  const t = limpio(texto, 4000);
  const adj = (Array.isArray(adjuntos) ? adjuntos : []).slice(0, MAX_ADJUNTOS).map(String).filter((a) => metaDe(dirAdjuntos(id), a));
  if (!t && !adj.length) throw new ErrorApp(400, 'Escribe algo o adjunta una imagen.');
  if (pensando.has(id)) throw new ErrorApp(409, 'Espera a que termine de contestar.');
  const c = leerChat(id);
  c.mensajes.push({ id: crypto.randomBytes(5).toString('hex'), de: 'tu', texto: t || (adj.length ? 'Mira esto.' : ''), ...(adj.length ? { adjuntos: adj } : {}), fecha: ahora() });
  guardarChat(id, c);
  // (NUBE-009) pase lo que pase al contestar, el marcador se suelta: si no, «Actualizar» esperaría para siempre
  responder(id).catch((e) => console.error('[investigacion-chat]', e)).finally(() => pensando.delete(id));
  return chat(id);
}

/** PUT: «Me gusta» / «No me gusta, porque…» de una propuesta: queda en el chat y en los aprendizajes de los textos. */
export async function calificar(id, mensaje, indice, { gusta, porque = '' } = {}) {
  validar(id);
  const c = leerChat(id);
  const m = c.mensajes.find((x) => x.id === String(mensaje) && x.de === 'ia');
  const p = m?.propuestas?.[Number(indice)];
  if (!p) throw new ErrorApp(404, 'No encuentro esa propuesta.');
  const motivo = limpio(porque, 300);
  if (gusta === false && !motivo) throw new ErrorApp(400, 'Cuéntame por qué no te gusta (así aprendo).');
  p.voto = gusta ? 'si' : 'no';
  if (motivo) p.porque = motivo;
  else delete p.porque;
  guardarChat(id, c);
  try {
    const inv = await import('./investigacion.js');
    const nombre = leerProducto(id)?.nombre || id;
    inv.anotarAprendizajeTexto(`${ahora().slice(0, 10)} · ${nombre} · chat de la investigación · ${gusta ? 'LE GUSTÓ' : `NO le gustó (${motivo})`}: «${p.titulo}» / «${p.subtitulo}»`);
  } catch (e) {
    console.error('[investigacion-chat] aprendizaje', e?.message || e);
  }
  return chat(id);
}
