// INVESTIGACIÓN DE MERCADO de un producto (sección «Investigación de mercado», 2026-11-15). Se hace UNA vez por
// producto, solo con su foto: la IA sigue la skill .claude/skills/investigacion-mercado (busca en internet: es la única
// sesión de la app con WebSearch y WebFetch) y deja temp/_productos/<id>/investigacion/investigacion.json, que la
// pantalla muestra con gráficas. El usuario RESALTA lo que le importa (resaltados.json) y los lotes de «Anuncios de
// imagen» de ese producto la usan sola (aMarkdown -> entrada/investigacion.md del lote, con lo resaltado primero).
//
//   estado(id)                      -> { producto, tarea, investigacion, resaltados }
//   listar()                        -> [{ id, nombre, foto, estado, fecha, veredicto, pais }]
//   investigar(id, { pais })        lanza la sesión (no espera) -> { tarea }
//   guardarResaltados(id, lista)    -> lista limpia
//   resumenDe(id)                   -> { fecha, pais } | null   (para saber si un producto ya la tiene)
//   aMarkdown(id)                   -> el texto que lee la estrategia de un lote, o null
//
// La skill es la «Investigación de mercado profunda»: su PDF (portada, 14 secciones, guía visual de 4 mensajes y
// fuentes) llega como JSON de bloques y la pantalla lo dibuja con el mismo diseño (Documento.jsx).
//
// Solo con Claude: la sesión de ChatGPT de la app trabaja sin internet.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { esDeEstaApp } from './rutas.js';
import { leerJSON, existe, listar as listarDir } from './archivos.js';
import { sesionActiva, prohibidasComunes, prohibidasConInternet, textoClaude, leerYValidar } from './claude.js';
import { lanzarSesion } from './colas.js';
import { motorElegido, nombreIA } from './motor-ia.js';
import { PRODUCTOS, ErrorApp, escribirJSON, idValido, leerProducto, leerFicha, relProducto, urlFoto, errorPublico } from './productos.js';
import { POR_ID as PLANTILLA_POR_ID, PLANTILLAS_ANGULO, limpiarTextos, plantillasParaLaIA } from './imagen-ads/catalogo-plantillas.js';
import { DIR_APRENDIZAJES } from './aprendizajes.js';
import { pedirSincronizacion } from './biblioteca.js';
import { erroresEvidencia, evidenciaDe as evidenciaDeDoc, leerVigenciaDias, vigencia as calcularVigencia } from './investigacion-politica.js';
import { erroresParaCopy, paraCopyDe as paraCopyDeDoc, paraCopyATexto } from './investigacion-para-copy.js';
import * as reddit from './investigacion-reddit.js';
import { FORMATO_VOZ } from './modos-investigacion/index.js';
import { lanzarAislada, limpiarAisladasViejas } from './modos-investigacion/aislada.js';
import { erroresVoz, sellarVoz } from './modos-investigacion/voz-cliente.js';
import { datoDeVoz } from './apify-fuentes.js';
// (2026-12-04) la voz del cliente que el usuario mandó a «Para el copy» desde la pestaña Voz del cliente
import { vozDelProducto, sumarVozAEvidencia, sumarVozAParaCopy, vozATexto } from './modos-investigacion/voz-para-copy.js';
import { erroresConVoz, sellarConVoz, leerVoz, hayClave as hayClaveApify, leerTope as leerTopeApify } from './apify-reddit.js';
import { registrarOcupado } from './version.js';
import { entornoNube } from '../../compartido/permisos.js';

export const SKILL = 'investigacion-mercado';
const dir = (id) => path.join(PRODUCTOS, id, 'investigacion');
const rutaInv = (id) => path.join(dir(id), 'investigacion.json');
const rutaTarea = (id) => path.join(dir(id), 'tarea.json');
const rutaResaltados = (id) => path.join(dir(id), 'resaltados.json');
const ahora = () => new Date().toISOString();
const leerTarea = (id) => leerJSON(rutaTarea(id));
const guardarTarea = (id, t) => escribirJSON(rutaTarea(id), { ...t, actualizado: ahora() });
const enMarcha = new Map();
// (NUBE-009) Solo en la nube: la investigación de un producto cuenta como trabajo en marcha para «Actualizar» y para apagar el motor (la Mac no cambia).
registrarOcupado(() => (entornoNube().nube && enMarcha.size ? 'Hay una investigación de producto en curso: actualiza cuando termine.' : null));

const numeroDeFoto = (f) => Number(String(f).match(/(\d+)\./)?.[1]);

// Dos formatos: "documento" (el de ahora: el contenido del PDF de la skill, que la app dibuja igual) y el de la
// primera versión (datos sueltos con gráficas; las investigaciones ya hechas se siguen viendo así).
const TIPOS_DE_BLOQUE = ['parrafo', 'subtitulo', 'vinetas', 'numerada', 'tabla', 'ficha', 'caja', 'cita', 'propuesta', 'opcion', 'franja', 'nota', 'guia-visual'];

function validarInvestigacion(id) {
  const crudo = leerJSON(rutaInv(id));
  if (crudo?.formato !== 'documento') return leerYValidar(rutaInv(id), 'investigacion-mercado');
  const v = leerYValidar(rutaInv(id), 'investigacion-documento');
  if (!v.ok) return v;
  const errores = [];
  let guia = 0;
  v.datos.secciones.forEach((sec, i) =>
    (sec.bloques || []).forEach((b, k) => {
      const donde = `secciones[${i}].bloques[${k}]`;
      if (!TIPOS_DE_BLOQUE.includes(b?.tipo)) errores.push(`${donde}.tipo: "${b?.tipo}" no existe (valen ${TIPOS_DE_BLOQUE.join(', ')})`);
      if (b?.tipo === 'guia-visual') guia++;
      if (b?.tipo === 'tabla' && !(Array.isArray(b.columnas) && Array.isArray(b.filas) && b.filas.every((f) => Array.isArray(f) && f.length === b.columnas.length))) errores.push(`${donde}: cada fila de la tabla lleva una celda por columna`);
      if (b?.tipo === 'ficha' && !(Array.isArray(b.filas) && b.filas.every((f) => Array.isArray(f) && f.length === 2))) errores.push(`${donde}: cada fila de la ficha es [dato, valor]`);
      if (['vinetas', 'numerada'].includes(b?.tipo) && !(Array.isArray(b.items) && b.items.length)) errores.push(`${donde}.items: falta la lista`);
      if (['parrafo', 'subtitulo', 'cita', 'nota'].includes(b?.tipo) && !(typeof b.texto === 'string' && b.texto.trim())) errores.push(`${donde}.texto: falta`);
    })
  );
  if (guia !== 1) errores.push('Falta el bloque { "tipo": "guia-visual" } al final de la sección 14 (uno solo).');
  return errores.length ? { ok: false, errores: errores.slice(0, 15) } : v;
}

// ---------------------------------------------------------------- Conceptos para Meta (Andromeda), 2026-11-18

export const TITULO_ANDROMEDA = 'Conceptos para Meta (Andromeda)';
const esAndromeda = (sec) => /andromeda/i.test(String(sec?.titulo || ''));
/** ¿La investigación ya trae la sección de Andromeda? */
export const tieneAndromeda = (inv) => inv?.formato === 'documento' && (inv.secciones || []).some(esAndromeda) && anunciosDe(inv).length >= MIN_ANUNCIOS;

/** Lo que le falta a la sección de Andromeda (la tabla de facetas y la matriz de 6 conceptos o más). */
export function erroresAndromeda(inv) {
  const sec = (inv?.secciones || []).find(esAndromeda);
  if (!sec) return [`Falta la sección «${TITULO_ANDROMEDA}» al final de "secciones" (sección 3b de la skill).`];
  const tablas = (sec.bloques || []).filter((b) => b?.tipo === 'tabla');
  const conColumna = (re) => tablas.find((t) => (t.columnas || []).some((c) => re.test(String(c))));
  const errores = [];
  if (!conColumna(/faceta/i)) errores.push(`«${TITULO_ANDROMEDA}»: falta la tabla de facetas (Persona base / Faceta / Dolor en sus palabras / Escenario visual).`);
  const matriz = tablas.find((t) => (t.columnas || []).some((c) => /hook/i.test(String(c))) && (t.columnas || []).some((c) => /formato/i.test(String(c))));
  if (!matriz || (matriz.filas || []).length < 6) errores.push(`«${TITULO_ANDROMEDA}»: la matriz de conceptos (# / Faceta / Problema / Contexto / Formato / Hook) lleva 8 filas.`);
  if (!conColumna(/momento/i)) errores.push(`«${TITULO_ANDROMEDA}»: falta la tabla de momentos y contexto.`);
  return errores;
}

// ---------------------------------------------------------------- los textos de las plantillas de imagen (2026-11-18)
// La investigación deja escritos los textos de las plantillas de «Ángulos ganadores» (`anuncios_imagen`), uno por
// concepto de la matriz de Andromeda: los lotes de imágenes del producto los usan tal cual. El usuario los corrige en la
// pantalla y cada corrección queda como aprendizaje (aprendizajes/investigacion-textos.md) para las siguientes.

export const MIN_ANUNCIOS = 10;
// (las pruebas lo apuntan a una carpeta temporal con ANUNCIOS_APRENDIZAJE_TEXTOS)
const APRENDIZAJE_TEXTOS = process.env.ANUNCIOS_APRENDIZAJE_TEXTOS || path.join(DIR_APRENDIZAJES, 'investigacion-textos.md');

/** Los textos de anuncios de una investigación, limpios: [{ indice, plantilla, concepto, angulo, faceta, textos, editado? }]
 *  (indice: su lugar en anuncios_imagen, el que usa la pantalla para corregirlo). */
export function anunciosDe(inv) {
  return (Array.isArray(inv?.anuncios_imagen) ? inv.anuncios_imagen : [])
    .map((a, indice) => ({ a, indice }))
    .filter(({ a }) => PLANTILLA_POR_ID.has(a?.plantilla))
    .map(({ a, indice }) => ({
      indice,
      plantilla: a.plantilla,
      concepto: Number.isInteger(a.concepto) ? a.concepto : null,
      angulo: txt(a.angulo).slice(0, 40),
      faceta: txt(a.faceta).slice(0, 80),
      contexto: txt(a.contexto).slice(0, 80),
      textos: limpiarTextos(a.plantilla, a.textos) || {},
      ...(a.editado ? { editado: a.editado } : {}),
    }));
}

/** Lo que le falta a `anuncios_imagen` (en las investigaciones nuevas y al agregar los conceptos para Meta). */
export function erroresAnuncios(inv) {
  const l = Array.isArray(inv?.anuncios_imagen) ? inv.anuncios_imagen : [];
  const errores = [];
  if (l.length < MIN_ANUNCIOS) errores.push(`"anuncios_imagen": van de ${MIN_ANUNCIOS} a 16 textos de plantillas (hay ${l.length}).`);
  l.forEach((a, i) => {
    const p = PLANTILLA_POR_ID.get(a?.plantilla);
    if (!p || !PLANTILLAS_ANGULO.includes(a.plantilla)) errores.push(`anuncios_imagen[${i}].plantilla: "${a?.plantilla}" no es una de las plantillas de ángulo de la lista.`);
    else if (!a.textos || typeof a.textos !== 'object') errores.push(`anuncios_imagen[${i}].textos: falta.`);
    else {
      const faltan = p.campos.filter((c) => c.clave !== 'legal' && (a.textos[c.clave] === undefined || a.textos[c.clave] === '' || (Array.isArray(a.textos[c.clave]) && !a.textos[c.clave].length)));
      if (faltan.length > 1) errores.push(`anuncios_imagen[${i}] (${a.plantilla}): faltan ${faltan.map((c) => c.clave).join(', ')}.`);
    }
  });
  if (new Set(l.map((a) => a?.plantilla)).size < Math.min(6, l.length)) errores.push('"anuncios_imagen": usa al menos 6 plantillas distintas.');
  // la matriz creativa de Andromeda: cada texto es un CONCEPTO distinto (cambia al menos 2 de faceta, ángulo, momento
  // y plantilla respecto de cada uno de los demás); si solo cambia una cosa, para Meta es el mismo anuncio
  const clave = (a, k) => String(a?.[k] || '').trim().toLowerCase();
  const ejes = ['faceta', 'angulo', 'contexto', 'plantilla'];
  if (l.some((a) => !clave(a, 'faceta') || !clave(a, 'contexto'))) errores.push('"anuncios_imagen": cada texto lleva su "faceta" y su "contexto" (el momento), de la matriz de conceptos.');
  const parecidos = [];
  l.forEach((a, i) => l.forEach((b, j) => {
    if (j > i && ejes.filter((k) => clave(a, k) !== clave(b, k)).length < 2) parecidos.push(`${i} y ${j}`);
  }));
  if (parecidos.length) errores.push(`"anuncios_imagen": ${parecidos.slice(0, 5).join(', ')} son el mismo concepto (cambian menos de 2 de faceta, ángulo, contexto y plantilla). Matriz creativa: cada uno distinto en al menos 2.`);
  return errores.slice(0, 10);
}

/** (2026-11-29e) Anota líneas («- fecha · producto · …») en los aprendizajes de textos (lo usa el chat de la investigación
 * con «Me gusta» / «No me gusta, porque…»). */
export function anotarAprendizajeTexto(lineas) {
  const l = (Array.isArray(lineas) ? lineas : [lineas]).map((x) => String(x || '').replace(/[\r\n]+/g, ' ').trim()).filter(Boolean);
  if (!l.length) return;
  fs.mkdirSync(path.dirname(APRENDIZAJE_TEXTOS), { recursive: true });
  if (!existe(APRENDIZAJE_TEXTOS)) fs.writeFileSync(APRENDIZAJE_TEXTOS, '# Cómo quiere el usuario los textos de los anuncios de imagen\n\nLo anota la app cada vez que el usuario corrige o califica un texto.\n\n');
  fs.appendFileSync(APRENDIZAJE_TEXTOS, `${l.map((x) => (x.startsWith('- ') ? x : `- ${x}`)).join('\n')}\n`);
  if (!process.env.ANUNCIOS_APRENDIZAJE_TEXTOS) pedirSincronizacion();
}

/** Lo último que corrigió el usuario en los textos (para la tarea de la IA): el texto del archivo, o ''. */
export function aprendizajesDeTextos(max = 30) {
  try {
    const lineas = fs.readFileSync(APRENDIZAJE_TEXTOS, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('- '));
    return lineas.slice(-max).join('\n');
  } catch {
    return '';
  }
}

const aTexto = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'object' ? Object.values(x || {}).filter(Boolean).join(' → ') : x)).join(' · ') : typeof v === 'string' ? v : String(v ?? ''));

/** PUT /api/investigacion/:id/anuncios/:i { textos }: guarda la corrección y la anota como aprendizaje. */
export function editarAnuncio(id, indice, textos) {
  if (!idValido(id)) throw new ErrorApp(404, 'No encuentro ese producto.');
  if (leerTarea(id)?.estado === 'investigando') throw new ErrorApp(409, 'Espera a que termine la investigación.');
  const crudo = leerJSON(rutaInv(id));
  const lista = Array.isArray(crudo?.anuncios_imagen) ? crudo.anuncios_imagen : null;
  const i = Number(indice);
  if (!lista || !Number.isInteger(i) || !lista[i]) throw new ErrorApp(404, 'No encuentro ese texto.');
  const a = lista[i];
  const antes = limpiarTextos(a.plantilla, a.textos) || {};
  const nuevos = { ...antes, ...(limpiarTextos(a.plantilla, textos) || {}) };
  const cambios = PLANTILLA_POR_ID.get(a.plantilla).campos.filter((c) => aTexto(antes[c.clave]) !== aTexto(nuevos[c.clave]));
  if (!cambios.length) return anunciosDe(crudo).find((x) => x.indice === i) || null;
  lista[i] = { ...a, textos: nuevos, ...(a.original ? {} : { original: antes }), editado: ahora() };
  escribirJSON(rutaInv(id), crudo);
  // el aprendizaje: qué escribió la IA y cómo lo quiere el usuario (para las próximas investigaciones)
  try {
    fs.mkdirSync(path.dirname(APRENDIZAJE_TEXTOS), { recursive: true });
    if (!existe(APRENDIZAJE_TEXTOS)) fs.writeFileSync(APRENDIZAJE_TEXTOS, '# Cómo quiere el usuario los textos de los anuncios de imagen\n\nLo anota la app cada vez que el usuario corrige un texto que escribió la investigación de mercado (pantalla de la investigación). Lo leen las investigaciones siguientes.\n\n');
    const producto = crudo.producto || id;
    const lineas = cambios.map((c) => `- ${new Date().toISOString().slice(0, 10)} · ${producto} · ${PLANTILLA_POR_ID.get(a.plantilla).nombre} · ${c.etiqueta}: «${aTexto(antes[c.clave]).slice(0, 200)}» → «${aTexto(nuevos[c.clave]).slice(0, 200)}»`);
    fs.appendFileSync(APRENDIZAJE_TEXTOS, `${lineas.join('\n')}\n`);
    if (!process.env.ANUNCIOS_APRENDIZAJE_TEXTOS) pedirSincronizacion();
  } catch (e) {
    console.error('[investigacion] no pude anotar el aprendizaje', e.message);
  }
  return anunciosDe(crudo).find((x) => x.indice === i) || null;
}

/** Lo de la tarea de la IA sobre los textos de las plantillas (con lo que el usuario ya corrigió antes). */
function marcasDeTextos() {
  const a = aprendizajesDeTextos();
  return {
    plantillas: plantillasParaLaIA(),
    aprendizajes: a ? `Lo que el usuario corrigió antes en estos textos (escríbelos como él los quiere: mismo tono, largo y forma):\n${a}` : 'Todavía no hay correcciones del usuario.',
  };
}

function leerInvestigacion(id) {
  const v = existe(rutaInv(id)) ? validarInvestigacion(id) : null;
  return v?.ok ? v.datos : null;
}

export function resumenDe(id) {
  if (!idValido(id) || !existe(rutaInv(id))) return null;
  const t = leerTarea(id);
  if (t?.estado === 'investigando') return null;
  const inv = leerInvestigacion(id);
  // propuestas: las plantillas de los textos que dejó la investigación (el formulario las usa si no eliges otras)
  return inv ? { fecha: t?.fin || null, pais: inv.pais || null, propuestas: anunciosDe(inv).map((x) => x.plantilla) } : null;
}

const vistaDeTarea = (t) =>
  t
    ? { estado: t.estado, modo: t.modo || null, progreso: (t.progreso || []).slice(-12), error: t.error || null, limite: Boolean(t.limite), reinicio: t.reinicio || null, inicio: t.inicio || null, fin: t.fin || null, pais: t.pais || null, reddit: t.reddit || (t.redditPedido ? { estado: 'leyendo' } : null) }
    : { estado: 'sin', progreso: [], error: null };

/** Cuándo terminó la investigación hecha y de qué país (para saber si sigue vigente): { fin, pais } o { fin: null }. */
export function estadoVigente(id) {
  if (!idValido(id) || !existe(rutaInv(id))) return { fin: null };
  const t = leerTarea(id);
  if (t?.estado === 'investigando') return { fin: null };
  const inv = leerInvestigacion(id);
  return inv ? { fin: t?.fin || null, pais: inv.pais || t?.pais || null } : { fin: null };
}

/** La evidencia (dolores, deseos, objeciones y frases con fuente y fecha) de la investigación de un producto, o null. */
export function evidenciaDe(id) {
  if (!idValido(id)) return null;
  // (2026-12-04) con la voz del cliente mandada a «Para el copy» sumada (o solo ella, si no hay investigación)
  return sumarVozAEvidencia(evidenciaDeDoc(leerInvestigacion(id)), vozDelProducto(id));
}

/** (AG-investigacion) El bloque «para el copy» resuelto (avatar, dolores priorizados, deseos, frases, tiempos, jerga,
 *  ángulos), o null. Lo lee AG-copy; ver lib/investigacion-para-copy.js. */
export function paraCopyDe(id) {
  if (!idValido(id)) return null;
  return sumarVozAParaCopy(paraCopyDeDoc(leerInvestigacion(id)), vozDelProducto(id));
}

export function estado(id) {
  const p = leerProducto(id);
  if (!p) return null;
  const t = leerTarea(id);
  const fotos = (p.fotos || []).map(numeroDeFoto).filter(Number.isInteger);
  return {
    producto: { id, nombre: leerFicha(id)?.nombre || p.nombre || 'Producto sin nombre', foto: fotos.length ? urlFoto(id, fotos[0]) : null },
    tarea: vistaDeTarea(t),
    investigacion: t?.estado === 'investigando' ? null : leerInvestigacion(id),
    resaltados: leerResaltados(id),
    // (E8) cuánto lleva hecha y si sigue vigente (para ofrecer «Actualizar investigación» en vez de repetirla)
    vigencia: calcularVigencia({ ...estadoVigente(id), pedido: estadoVigente(id).pais, dias: leerVigenciaDias(id) }),
    // las plantillas de los textos de anuncios, con sus campos (para editarlos en la pantalla)
    plantillas: Object.fromEntries(PLANTILLAS_ANGULO.map((p) => [p, { id: p, nombre: PLANTILLA_POR_ID.get(p).nombre, campos: PLANTILLA_POR_ID.get(p).campos }])),
    // (2026-12-04) leer Reddit con Apify: si hay clave (nunca su valor), el tope por corrida y la última lectura
    reddit: { clave: hayClaveApify(), topeUsd: leerTopeApify(), ultima: reddit.resumen(id) },
  };
}

export function listar() {
  const salida = [];
  for (const id of listarDir(PRODUCTOS)) {
    if (!idValido(id)) continue;
    const p = leerProducto(id);
    if (!p || !esDeEstaApp(p)) continue;
    const fotos = (p.fotos || []).map(numeroDeFoto).filter(Number.isInteger);
    if (!fotos.length) continue;
    const t = leerTarea(id);
    const inv = t?.estado === 'investigando' ? null : leerInvestigacion(id);
    salida.push({
      id,
      nombre: leerFicha(id)?.nombre || p.nombre || 'Producto sin nombre',
      foto: urlFoto(id, fotos[0]),
      estado: t?.estado === 'investigando' ? 'investigando' : inv ? 'lista' : t?.estado === 'error' ? 'error' : 'sin',
      fecha: inv ? t?.fin || null : null,
      veredicto: inv?.veredicto?.viable || null,
      avatar: inv?.portada?.avatar || null,
      pais: inv?.pais || t?.pais || null,
      resaltados: inv ? leerResaltados(id).length : 0,
      creado: p.creado || null,
    });
  }
  return salida.sort((a, b) => String(b.fecha || b.creado || '').localeCompare(String(a.fecha || a.creado || '')));
}

// ---------------------------------------------------------------- la sesión

/** La sesión corta que agrega la sección de Andromeda a una investigación ya hecha (sin internet, sin rehacer nada). */
function armarSesionAndromeda(id, { pais, retomar }) {
  const rel = relProducto(id);
  const archivo = `${rel}/investigacion/investigacion.json`;
  const prompt = textoClaude('tarea-investigacion-andromeda', {
    ...marcasDeTextos(),
    carpeta: rel,
    pais: pais || leerInvestigacion(id)?.pais || 'Colombia',
    fecha: new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(new Date()),
    archivo,
  });
  return {
    tipo: 'ficha',
    resume: retomar,
    prompt: retomar ? `${prompt}\n\n(La app se cerró mientras trabajabas: mira lo que ya escribiste y termina.)` : prompt,
    herramientas: ['Read', 'Glob', 'Grep', 'Edit'],
    permitidas: [`Read(./${rel}/**)`, `Read(./.claude/skills/${SKILL}/**)`, 'Glob', 'Grep', `Edit(./${archivo})`],
    prohibidas: prohibidasComunes({ terminal: false }),
    fraseInicio: `${nombreIA()} está armando los conceptos para Meta`,
    timeoutMs: 25 * 60000,
    silencioMs: 8 * 60000,
    maxTurnos: 60,
    correcciones: 3,
    verificar: async () => {
      const v = validarInvestigacion(id);
      if (!v.ok) return { ok: false, errores: v.errores.slice(0, 15) };
      const e = [...erroresAndromeda(v.datos), ...erroresAnuncios(v.datos)];
      return e.length ? { ok: false, errores: e } : { ok: true };
    },
  };
}

// (2026-12-04) La voz del cliente es parte fija del informe: con lo leído con Apify, el bloque "voz" (como la pestaña
// Voz del cliente) y citas con link leído en «Avatar principal» y «Puntos de dolor en las reseñas».
const SECCIONES_CON_VOZ = [
  [/avatar principal/i, 'Avatar principal'],
  [/puntos de dolor/i, 'Puntos de dolor en las reseñas'],
];
const MIN_CITAS_SECCION = 2;
/** La voz leída con Apify en esta corrida (Reddit + Amazon, YouTube, TikTok), o null si no se leyó nada. */
const vozLeida = (id, r) => (r?.estado === 'ok' || r?.extras?.estado === 'ok' ? reddit.vozCombinada(id) : null);

export function erroresVozInforme(inv, voz) {
  if (!voz?.hilos?.length) return [];
  const e = erroresVoz({ voz: inv?.voz }, voz);
  for (const [re, nombre] of SECCIONES_CON_VOZ) {
    const sec = (inv?.secciones || []).find((x) => re.test(String(x?.titulo || '')));
    const n = (sec?.bloques || []).filter((b) => b?.tipo === 'cita' && datoDeVoz(voz, b.fuente)).length;
    if (n < MIN_CITAS_SECCION) e.push(`En «${nombre}» van al menos ${MIN_CITAS_SECCION} bloques { "tipo": "cita", "texto": "la frase tal cual", "fuente": "el link exacto de voz.md", "fecha": "AAAA-MM-DD" } con frases de lo leído con Apify (hay ${n}).`);
  }
  return e;
}

function armarSesion(id, { pais, retomar, vozReddit = null }) {
  const p = leerProducto(id);
  const rel = relProducto(id);
  const archivo = `${rel}/investigacion/investigacion.json`;
  const ficha = leerFicha(id);
  const datos = { nombre: ficha?.nombre || p.nombre || '', que_es: ficha?.queEs || p.descripcion || '', pagina: p.url || '', oferta: ficha?.oferta || '' };
  const fotos = (p.fotos || []).slice(0, 4).map((f, i) => `  - ${rel}/${f}${i === 0 ? ' (la principal)' : ''}`).join('\n');
  const prompt = textoClaude('tarea-investigacion-mercado', {
    ...marcasDeTextos(),
    carpeta: rel,
    fotos,
    datos: JSON.stringify(datos, null, 2),
    pais: pais || 'Colombia',
    fecha: new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(new Date()),
    archivo,
    reddit: reddit.textoParaTarea(id, vozReddit, { formatoVoz: FORMATO_VOZ }),
  });
  // (2026-12-04) con voz de Reddit leída con Apify, los hallazgos que citan Reddit tienen que citar un link leído
  const voz = vozReddit?.estado === 'ok' ? leerVoz(reddit.dirReddit(id)) : null;
  const vozTodo = vozLeida(id, vozReddit);
  // como las demás sesiones (sin terminal, sin leer el .env ni el motor), pero CON internet: lo pide la skill
  const prohibidas = prohibidasConInternet();
  return {
    tipo: 'ficha',
    resume: retomar,
    prompt: retomar ? `${prompt}\n\n(La app se cerró mientras trabajabas: mira lo que ya escribiste y termina.)` : prompt,
    herramientas: ['Read', 'Write', 'Edit', 'WebSearch', 'WebFetch'],
    permitidas: [`Read(./${rel}/**)`, `Read(./.claude/skills/${SKILL}/**)`, 'WebSearch', 'WebFetch', `Write(./${archivo})`, `Edit(./${archivo})`],
    prohibidas,
    // (PRE-006) con internet, la sesión corre en su carpeta propia: solo ve este producto y su skill, y solo vuelve su archivo
    aislar: { carpetas: [rel, `.claude/skills/${SKILL}`], salida: archivo },
    fraseInicio: `${nombreIA()} está investigando tu mercado`,
    timeoutMs: 90 * 60000,
    silencioMs: 12 * 60000,
    maxTurnos: 260,
    correcciones: 3,
    verificar: async () => {
      const crudo = leerJSON(rutaInv(id));
      if (crudo && crudo.formato !== 'documento') return { ok: false, errores: ['"formato" tiene que ser "documento" (el formato de la tarea).'] };
      const v = validarInvestigacion(id);
      if (!v.ok) return { ok: false, errores: v.errores.slice(0, 15) };
      const e = [...erroresAndromeda(v.datos), ...erroresAnuncios(v.datos), ...erroresEvidencia(v.datos), ...erroresParaCopy(v.datos), ...erroresConVoz(v.datos, voz), ...erroresVozInforme(crudo, vozTodo)];
      return e.length ? { ok: false, errores: e.slice(0, 20) } : { ok: true };
    },
  };
}

/** (2026-12-04) La sesión corta que le suma a una investigación hecha sin Reddit la voz leída después con Apify. */
function armarSesionVoz(id, { pais, retomar, vozReddit }) {
  const rel = relProducto(id);
  const archivo = `${rel}/investigacion/investigacion.json`;
  const prompt = textoClaude('tarea-investigacion-voz', {
    carpeta: rel,
    pais: pais || leerInvestigacion(id)?.pais || 'Colombia',
    fecha: new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(new Date()),
    archivo,
    reddit: reddit.textoParaTarea(id, vozReddit, { formatoVoz: FORMATO_VOZ }),
  });
  const voz = vozReddit?.estado === 'ok' ? leerVoz(reddit.dirReddit(id)) : null;
  const vozTodo = vozLeida(id, vozReddit);
  return {
    tipo: 'ficha',
    resume: retomar,
    prompt: retomar ? `${prompt}\n\n(La app se cerró mientras trabajabas: mira lo que ya escribiste y termina.)` : prompt,
    herramientas: ['Read', 'Glob', 'Grep', 'Edit'],
    permitidas: [`Read(./${rel}/**)`, `Read(./.claude/skills/${SKILL}/**)`, 'Glob', 'Grep', `Edit(./${archivo})`],
    prohibidas: prohibidasComunes({ terminal: false }),
    fraseInicio: `${nombreIA()} está sumando la voz del cliente a tu investigación`,
    timeoutMs: 25 * 60000,
    silencioMs: 8 * 60000,
    maxTurnos: 80,
    correcciones: 3,
    verificar: async () => {
      const v = validarInvestigacion(id);
      if (!v.ok) return { ok: false, errores: v.errores.slice(0, 15) };
      // (solo lo de la voz: una investigación de antes sin evidencia ni «para el copy» igual puede sumar Reddit)
      const e = [...erroresConVoz(v.datos, voz), ...erroresVozInforme(leerJSON(rutaInv(id)), vozTodo)];
      return e.length ? { ok: false, errores: e.slice(0, 20) } : { ok: true };
    },
  };
}

/** POST /api/investigacion/:id: lanza la investigación (no espera). Con `soloAndromeda`, solo le agrega a la que ya
 *  está hecha la sección «Conceptos para Meta (Andromeda)» (unos minutos, sin internet). */
export function investigar(id, { pais = null, retomar = false, soloAndromeda = false, soloVoz = false, reddit: pedidoReddit = null } = {}) {
  const p = leerProducto(id);
  if (!p) throw new ErrorApp(404, 'No encuentro ese producto.');
  if (!(p.fotos || []).length) throw new ErrorApp(400, 'Sube la foto del producto para investigarlo.');
  const previa = leerTarea(id);
  // (los conceptos para Meta salen de la investigación hecha, sin internet: también con ChatGPT)
  const soloConceptos = retomar ? previa?.modo === 'andromeda' : soloAndromeda;
  // (2026-12-04) «Leer Reddit ahora»: solo la voz del cliente, sobre la investigación hecha (sin rehacerla)
  const soloLaVoz = retomar ? previa?.modo === 'voz' : soloVoz && !soloConceptos;
  if (!soloConceptos && motorElegido() !== 'claude') throw new ErrorApp(409, 'La investigación de mercado busca en internet y por ahora solo funciona con Claude. Elige Claude en Ajustes › Conexiones.');
  if (enMarcha.has(id) || (previa?.estado === 'investigando' && previa?.uuid && sesionActiva(previa.uuid))) return { tarea: previa?.id || null, yaEstaba: true };
  const paisLimpio = String(pais || '').replace(/[^\p{L} .-]/gu, '').trim().slice(0, 60) || null;
  const modo = soloConceptos ? 'andromeda' : soloLaVoz ? 'voz' : null;
  if (modo === 'voz') {
    if (leerInvestigacion(id)?.formato !== 'documento') throw new ErrorApp(409, 'Primero investiga el producto: la voz del cliente se suma a una investigación hecha.');
    if (!retomar && !pedidoReddit?.plan) throw new ErrorApp(400, 'Falta el plan de la búsqueda en Reddit.');
  }
  if (modo === 'andromeda') {
    const actual = leerInvestigacion(id);
    if (actual?.formato !== 'documento') throw new ErrorApp(409, 'Esta investigación es del formato anterior: vuelve a investigar el producto y ya trae los conceptos para Meta.');
    if (!retomar && tieneAndromeda(actual)) throw new ErrorApp(409, 'Esta investigación ya tiene los conceptos para Meta.');
  }
  const uuid = retomar && previa?.uuid ? previa.uuid : crypto.randomUUID();
  // (2026-12-04) leer Reddit con Apify antes de la sesión: solo llega aquí con el sí del usuario al costo (investigacion-lanzar.js)
  const vozPedida = modo !== 'andromeda' && pedidoReddit?.plan ? { plan: pedidoReddit.plan, topeUsd: pedidoReddit.topeUsd ?? null, pais: paisLimpio || previa?.pais || null } : null;
  const tarea = { id: uuid, uuid, estado: 'investigando', ...(modo ? { modo } : {}), ...(vozPedida ? { redditPedido: vozPedida } : retomar && previa?.reddit ? { reddit: previa.reddit } : !modo ? { reddit: { estado: pedidoReddit?.estado || 'no-pedido', motivo: pedidoReddit?.motivo || null } } : {}), pais: retomar ? previa?.pais || paisLimpio : modo ? previa?.pais || paisLimpio : paisLimpio, progreso: [], intentos: (previa?.intentos || 0) + 1, inicio: ahora(), error: null };
  fs.mkdirSync(path.join(dir(id), 'registro'), { recursive: true });
  guardarTarea(id, tarea);
  const promesa = correr(id, tarea, { retomar })
    .catch((e) => {
      console.error('[investigacion]', e);
      guardarTarea(id, { ...tarea, estado: 'error', fin: ahora(), error: { mensaje: 'Algo salió mal al investigar. Toca «Reintentar».', tipo: 'otro', detalle: String(e.message || e).slice(0, 400) } });
    })
    .finally(() => enMarcha.delete(id));
  enMarcha.set(id, promesa);
  return { tarea: tarea.id };
}

async function correr(id, tarea, { retomar }) {
  const avanzar = (f) => {
    if (!f) return;
    if (tarea.progreso[tarea.progreso.length - 1] !== f) tarea.progreso.push(f);
    tarea.progreso = tarea.progreso.slice(-30);
    guardarTarea(id, tarea);
  };
  // la anterior queda de respaldo hasta que la nueva salga bien (con Andromeda, se copia: la sesión edita la misma)
  const anterior = path.join(dir(id), 'investigacion-anterior.json');
  const andromeda = tarea.modo === 'andromeda';
  const soloVoz = tarea.modo === 'voz';
  if (!retomar && existe(rutaInv(id))) (andromeda || soloVoz ? fs.copyFileSync : fs.renameSync)(rutaInv(id), anterior);
  // (2026-12-04) la voz del cliente en Reddit con Apify (ya confirmada): si falla, sigue con la búsqueda web y lo dice
  if (tarea.redditPedido) {
    avanzar('Leyendo Reddit con Apify (la voz del cliente)…');
    const pedido = tarea.redditPedido;
    const r = await reddit.leerParaInvestigacion(id, pedido);
    tarea.reddit = { estado: r.estado, motivo: r.motivo || null, hilos: r.hilos || 0, comentarios: r.comentarios || 0, costoUsd: r.costoUsd ?? null };
    avanzar(r.estado === 'ok' ? `Reddit leído: ${r.hilos} hilos y ${r.comentarios} comentarios` : `Sin Reddit de Apify (${r.motivo || r.estado}): sigo con la búsqueda web`);
    // (solo Reddit: Amazon, YouTube y TikTok están en la pestaña «Voz del cliente»; se borra lo de una lectura vieja)
    fs.rmSync(path.join(reddit.dirFuentes(id), 'voz.json'), { force: true });
    delete tarea.redditPedido;
    guardarTarea(id, tarea);
  }
  // sin nada leído, «Leer Reddit ahora» no tiene qué sumar: la investigación queda como estaba
  if (soloVoz && !vozLeida(id, tarea.reddit)) {
    fs.rmSync(anterior, { force: true });
    guardarTarea(id, { ...tarea, fin: ahora(), estado: 'lista', error: null, reddit: tarea.reddit });
    anotarVozCliente(id, tarea.reddit);
    return;
  }
  const sesion = andromeda ? armarSesionAndromeda(id, { pais: tarea.pais, retomar }) : soloVoz ? armarSesionVoz(id, { pais: tarea.pais, retomar, vozReddit: tarea.reddit }) : armarSesion(id, { pais: tarea.pais, retomar, vozReddit: tarea.reddit });
  const r = await lanzarAislada(lanzarSesion, { ...sesion, uuid: tarea.uuid, alProgreso: avanzar, registro: path.join(dir(id), 'registro', andromeda ? 'andromeda.log' : soloVoz ? 'voz.log' : 'investigacion.log') });
  const fin = { ...tarea, fin: ahora(), medida: { turnos: r.turnos, duracionMs: r.duracionMs, motor: r.motor || null } };
  if (r.ok && leerInvestigacion(id) && (!andromeda || tieneAndromeda(leerInvestigacion(id)))) {
    fs.rmSync(anterior, { force: true });
    if (!andromeda) anotarVozCliente(id, tarea.reddit);
    guardarTarea(id, { ...fin, estado: 'lista', error: null });
    return;
  }
  // (con Andromeda, si no salió, vuelve la investigación tal como estaba)
  if (existe(rutaInv(id)) && (!leerInvestigacion(id) || ((andromeda || soloVoz) && existe(anterior)))) fs.renameSync(rutaInv(id), path.join(dir(id), 'investigacion-incompleta.json'));
  if (!existe(rutaInv(id)) && existe(anterior)) fs.renameSync(anterior, rutaInv(id));
  guardarTarea(id, { ...fin, estado: 'error', error: errorPublico(r), limite: Boolean(r.limite), reinicio: r.reinicio || null });
}

/** (2026-12-04) Deja en la investigación de qué salió la voz del cliente (la app lo escribe, no la IA) y, si fue de
 *  Reddit con Apify, la fecha y los votos reales en cada hallazgo que cita un link leído. */
function anotarVozCliente(id, r) {
  let inv = leerJSON(rutaInv(id));
  if (!inv) return;
  const voz = r?.estado === 'ok' ? leerVoz(reddit.dirReddit(id)) : null;
  if (voz) sellarConVoz(inv, voz);
  // (2026-12-04) el bloque "voz" con fechas y votos reales de lo leído (Reddit + lo que se marcó)
  const todo = vozLeida(id, r);
  if (todo && inv.voz) inv = sellarVoz(inv, todo);
  // y las citas de las secciones (avatar, puntos de dolor…): su fecha y sus votos salen de lo leído, no de la IA
  if (todo) for (const sec of inv.secciones || []) for (const b of sec?.bloques || []) {
    const d = b?.tipo === 'cita' ? datoDeVoz(todo, b.fuente) : null;
    if (!d) continue;
    Object.assign(b, { fuente: d.url, fecha: d.fecha }, Number.isInteger(d.votos) ? { votos: d.votos } : {});
  }
  // lo que pasó con cada fuente (para el aviso de arriba del informe: «Sin Reddit: falta la clave de Apify», «sin saldo»…)
  const extras = r?.extras?.fuentes || {};
  const fuentes = { reddit: { estado: r?.estado || 'no-pedido', motivo: r?.motivo || null, hilos: r?.hilos || 0, comentarios: r?.comentarios || 0 }, ...Object.fromEntries(Object.entries(extras).map(([f, x]) => [f, { estado: x.estado, motivo: x.motivo || null, hilos: x.hilos || 0, comentarios: x.comentarios || 0 }])) };
  inv.voz_cliente = voz
    ? { ...(inv.voz_cliente || {}), fuente: 'reddit-apify', fecha: String(voz.fecha).slice(0, 10), desde: voz.desde, hilos: r.hilos, comentarios: r.comentarios, costoUsd: Math.round(((r.costoUsd || 0) + (r.extras?.costoUsd || 0)) * 100) / 100, fuentes }
    : { fuente: 'busqueda-web', estado: r?.estado || 'no-pedido', motivo: r?.motivo || (r?.estado === 'no-pedido' || !r ? 'No se pidió leer Reddit con Apify.' : r.estado), fuentes, ...(todo ? { fecha: String(todo.fecha).slice(0, 10) } : {}) };
  escribirJSON(rutaInv(id), inv);
}

/** Al arrancar la app: una investigación que quedó a medias (la app se cerró) se marca para reintentar. */
export function cerrarLasCortadas() {
  limpiarAisladasViejas(); // (PRE-006) lo que dejó una app cerrada de golpe
  for (const id of listarDir(PRODUCTOS)) {
    const t = leerTarea(id);
    if (t?.estado === 'investigando' && !enMarcha.has(id) && !(t.uuid && sesionActiva(t.uuid))) {
      guardarTarea(id, { ...t, estado: 'error', fin: ahora(), error: { mensaje: 'La app se cerró mientras investigaba. Toca «Reintentar».', tipo: 'cortada' } });
    }
  }
}

// ---------------------------------------------------------------- lo que resaltó el usuario

function leerResaltados(id) {
  const l = leerJSON(rutaResaltados(id));
  return Array.isArray(l) ? l.filter((x) => x && typeof x.texto === 'string') : [];
}

export function guardarResaltados(id, lista) {
  if (!leerProducto(id)) throw new ErrorApp(404, 'No encuentro ese producto.');
  const vistos = new Set();
  const limpia = (Array.isArray(lista) ? lista : [])
    .map((x) => ({
      id: /^[a-z0-9]{4,16}$/.test(String(x?.id || '')) ? x.id : crypto.randomBytes(4).toString('hex'),
      texto: String(x?.texto || '').replace(/\s+/g, ' ').trim().slice(0, 600),
      seccion: String(x?.seccion || '').slice(0, 60),
      nota: String(x?.nota || '').replace(/\s+/g, ' ').trim().slice(0, 300),
    }))
    .filter((x) => x.texto.length >= 2 && !vistos.has(x.texto) && vistos.add(x.texto))
    .slice(0, 80);
  fs.mkdirSync(dir(id), { recursive: true });
  escribirJSON(rutaResaltados(id), limpia);
  return limpia;
}

// ---------------------------------------------------------------- para los lotes de anuncios de imagen

const lista = (titulo, items) => (items?.length ? `\n## ${titulo}\n${items.map((x) => `- ${x}`).join('\n')}\n` : '');
const txt = (x) => (typeof x === 'string' ? x.trim() : '');

/** La investigación como texto para la estrategia de un lote (lo resaltado por el usuario va primero y manda). */
const sinNegrita = (t) => String(t ?? '').replace(/\*\*/g, '');

/** Un bloque del documento como texto. */
function bloqueATexto(b) {
  const t = sinNegrita;
  switch (b?.tipo) {
    case 'subtitulo':
      return `\n### ${t(b.texto)}`;
    case 'parrafo':
    case 'nota':
      return t(b.texto);
    case 'vinetas':
    case 'numerada':
      return (b.items || []).map((x) => `- ${t(x)}`).join('\n');
    case 'tabla':
      return (b.filas || []).map((f) => `- ${f.map((c, i) => `${t(b.columnas?.[i])}: ${t(c)}`).join(' | ')}`).join('\n');
    case 'ficha':
      return (b.filas || []).map((f) => `- ${t(f[0])}: ${t(f[1])}`).join('\n');
    case 'caja':
      return [b.titulo && `${t(b.titulo)}:`, b.texto && t(b.texto), ...(b.items || []).map((x) => `- ${t(x)}`), b.pie && t(b.pie)].filter(Boolean).join('\n');
    case 'cita':
      return `«${t(b.texto)}»`;
    case 'propuesta':
      return `${t(b.titulo)}\n- Dolor: ${t(b.dolor)}\n- Propuesta: ${t(b.propuesta)}\n- Tiempo: ${t(b.tiempo)}`;
    case 'opcion':
      return `- ${t(b.etiqueta)}: ${t(b.titulo)}${b.subtitulo ? ` — ${t(b.subtitulo)}` : ''}`;
    case 'franja':
      return `${t(b.etiqueta)} ${t(b.texto)}`;
    default:
      return '';
  }
}

function documentoAMarkdown(inv, res) {
  const partes = [
    `# Investigación de mercado: ${inv.producto} (${inv.pais})`,
    res.length ? `\n## LO QUE EL USUARIO RESALTÓ (tenlo en cuenta primero: es lo que más le importa)\n${res.map((r) => `- ${r.texto}${r.nota ? ` — nota del usuario: ${r.nota}` : ''}`).join('\n')}` : '',
    inv.voz_cliente ? `\n_Voz del cliente: ${inv.voz_cliente.fuente === 'reddit-apify' ? `${inv.voz_cliente.hilos} hilos y ${inv.voz_cliente.comentarios} comentarios de Reddit leídos con Apify el ${inv.voz_cliente.fecha} (cada hallazgo de ahí trae su link, fecha y votos)` : `búsqueda web (${inv.voz_cliente.motivo || 'sin Apify'})`}._` : '',
    inv.para_el_copy ? `\n## Para el copy (lo que manda al escribir títulos; [id] = hallazgo con fuente)\n${paraCopyATexto(paraCopyDeDoc(inv))}` : '',
    `\n## Lo más importante\n- Deseo central: ${inv.claves.deseo_central}\n- Beneficio principal: ${inv.claves.beneficio_principal}\n- Puntos de dolor:\n${inv.claves.puntos_dolor.map((d) => `  - ${d}`).join('\n')}\n- Avatar: ${inv.portada.avatar}`,
    ...inv.secciones.map((sec, i) => `\n## ${i + 1}. ${sec.titulo}\n${(sec.bloques || []).map(bloqueATexto).filter(Boolean).join('\n')}`),
    anunciosDe(inv).length ? `\n## Textos para las plantillas de imagen (los aprobó el usuario: úsalos tal cual)\n${anunciosDe(inv).map((a) => `- ${PLANTILLA_POR_ID.get(a.plantilla).nombre}${a.faceta ? ` (${a.faceta})` : ''}: ${Object.values(a.textos).map((v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'object' ? Object.values(x).join(' → ') : x)).join(' · ') : v)).filter(Boolean).join(' | ')}`).join('\n')}` : '',
  ];
  return partes.filter(Boolean).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 90000) + '\n';
}

/** La investigación como markdown para las tareas de la IA, con la voz del cliente mandada a «Para el copy» al final
 *  (2026-12-04). Sin investigación pero con voz, solo la voz. */
export function aMarkdown(id) {
  const base = aMarkdownInvestigacion(id);
  const vz = idValido(id) ? vozDelProducto(id) : null;
  if (!vz) return base;
  return base ? `${base.trimEnd()}\n\n${vozATexto(vz)}\n` : `# Voz del cliente: ${leerProducto(id)?.nombre || id}\n\n${vozATexto(vz)}\n`;
}

function aMarkdownInvestigacion(id) {
  const inv = idValido(id) ? leerInvestigacion(id) : null;
  if (!inv) return null;
  const res = leerResaltados(id);
  if (inv.formato === 'documento') return documentoAMarkdown(inv, res);
  const a = inv.avatar || {};
  const e = inv.estrategia || {};
  const partes = [
    `# Investigación de mercado: ${inv.producto}${inv.pais ? ` (${inv.pais})` : ''}`,
    res.length ? `\n## LO QUE EL USUARIO RESALTÓ (tenlo en cuenta primero: es lo que más le importa)\n${res.map((r) => `- ${r.texto}${r.nota ? ` — nota del usuario: ${r.nota}` : ''}`).join('\n')}\n` : '',
    `\n## Deseo central\n${txt(inv.deseo_central?.frase)}\n${Object.entries(inv.deseo_central?.capas || {}).filter(([, v]) => txt(v)).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`,
    `\n## Beneficio principal\n${txt(inv.beneficio_principal)}\n`,
    lista('Puntos de dolor (del más fuerte al menos; intensidad de 1 a 10)', (inv.puntos_dolor || []).map((d) => `${d.dolor} (${d.intensidad}/10)${txt(d.sentimiento) ? ` — siente: ${d.sentimiento}` : ''}${txt(d.solucion_que_piden) ? ` — pide: ${d.solucion_que_piden}` : ''}`)),
    lista('Cómo lo dice el cliente (patrón → ángulo)', (inv.lenguaje || []).map((l) => `${txt(l.patron)} → ${txt(l.angulo)}`)),
    `\n## Avatar\n${[txt(a.nombre), txt(a.edad), txt(a.ocupacion), txt(a.ciudad)].filter(Boolean).join(', ')}\n${txt(a.dolor_masivo) ? `Dolor que no lo deja dormir: ${a.dolor_masivo}\n` : ''}${txt(a.resultado_deseado) ? `Resultado deseado: ${a.resultado_deseado}\n` : ''}`,
    lista('Qué lo hace comprar o dudar', a.puntos_debiles),
    lista('Beneficios en orden de peso', (inv.impulso?.beneficios || []).map((b) => `${txt(b.beneficio)} (${b.peso}/10)`)),
    lista('Resultados deseados', inv.impulso?.resultados_deseados),
    e.posicionamiento ? `\n## Posicionamiento\n${Object.entries(e.posicionamiento).filter(([, v]) => txt(v)).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n` : '',
    txt(e.oferta) ? `\n## Oferta\n${e.oferta}\n` : '',
    lista('Ángulos creativos recomendados', (e.angulos || []).map((x) => `${txt(x.nombre)}: ${txt(x.idea)} (${x.fuerza}/10)`)),
    lista('Objeciones', (e.objeciones || []).map((o) => `${txt(o.objecion)} → ${txt(o.respuesta)}`)),
    lista('Cumplimiento (lo que NO se puede decir)', e.cumplimiento),
    lista('Títulos propuestos para imágenes', (inv.titulos || []).map((t) => `${t.probar_primero ? '[probar primero] ' : ''}${t.titulo}${txt(t.apoyo) ? ` — ${t.apoyo}` : ''}`)),
    lista('Alertas', inv.alertas),
  ];
  return partes.filter(Boolean).join('').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
