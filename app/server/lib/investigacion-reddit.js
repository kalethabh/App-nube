// LA VOZ DEL CLIENTE EN REDDIT DE UN PRODUCTO (2026-12-04, AG-investigacion): el puente entre lib/apify-reddit.js (Apify)
// y la investigación de mercado, la competencia y los pasos de marca propia. Vive en temp/_productos/<id>/investigacion/reddit/
// (plan.json, voz.json, voz.md).
//
//   dirReddit(id) / relReddit(id)
//   await proponerPlan(id, { plan?, pais?, topeUsd? })  -> { clave, plan, costo, origen: 'usuario'|'ia'|'app' }
//        (con `plan` solo lo limpia y estima; sin él, la IA lo propone en ~1 minuto, sin internet ni costo)
//   textoParaTarea(id, resultado)   lo que se le dice a la sesión: leer voz.md, o buscar Reddit con la web y decirlo
//   resumen(id)                     { hay, fecha, hilos, comentarios, costoUsd } | null
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { leerJSON } from './archivos.js';
import { prohibidasComunes, textoClaude } from './claude.js';
import { lanzarSesion } from './colas.js';
import { PRODUCTOS, ErrorApp, escribirJSON, leerProducto, leerFicha, relProducto } from './productos.js';
import * as apify from './apify-reddit.js';
import * as fuentesApify from './apify-fuentes.js';
import { saldoApify } from './claves.js';

export const dirReddit = (id) => path.join(PRODUCTOS, id, 'investigacion', 'reddit');
export const relReddit = (id) => `${relProducto(id)}/investigacion/reddit`;

let proponerConIA = null;
/** Solo para las pruebas: reemplaza la sesión de la IA que propone el plan. */
export function _paraPruebas({ ia } = {}) {
  proponerConIA = ia || null;
}

async function planConIA(id, { pais }) {
  const p = leerProducto(id);
  const ficha = leerFicha(id);
  const rel = relProducto(id);
  const archivo = `${relReddit(id)}/plan-propuesto.json`;
  const salida = path.join(dirReddit(id), 'plan-propuesto.json');
  fs.mkdirSync(dirReddit(id), { recursive: true });
  fs.rmSync(salida, { force: true });
  const datos = { nombre: ficha?.nombre || p?.nombre || '', que_es: ficha?.queEs || p?.descripcion || '', oferta: ficha?.oferta || '' };
  const prompt = textoClaude('tarea-reddit-plan', {
    datos: JSON.stringify(datos, null, 2),
    fotos: (p?.fotos || []).slice(0, 2).map((f) => `  - ${rel}/${f}`).join('\n') || '  (sin fotos)',
    pais: pais || 'Colombia',
    archivo,
  });
  const r = await lanzarSesion({
    tipo: 'ficha',
    uuid: crypto.randomUUID(),
    prompt,
    herramientas: ['Read', 'Write'],
    permitidas: [`Read(./${rel}/**)`, `Write(./${archivo})`],
    prohibidas: prohibidasComunes({ terminal: false }),
    registro: path.join(dirReddit(id), 'plan.log'),
    timeoutMs: 4 * 60000,
    maxTurnos: 8,
    correcciones: 1,
    verificar: async () => {
      const d = leerJSON(salida);
      const n = apify.normalizarPlan(d || {});
      return n.terminos.es.length + n.terminos.en.length ? { ok: true } : { ok: false, errores: ['Faltan "terminos" con frases en "es" y "en".'] };
    },
  });
  return r?.ok ? leerJSON(salida) : null;
}

/** El plan de la búsqueda y su costo, sin gastar nada. */
export async function proponerPlan(id, { plan = null, pais = null, topeUsd = null, extras = [] } = {}) {
  if (!leerProducto(id)) throw new ErrorApp(404, 'No encuentro ese producto.');
  let origen = 'usuario';
  let elegido = plan && typeof plan === 'object' ? plan : null;
  if (!elegido) {
    // el último plan que el usuario confirmó para este producto, si lo hay
    const guardado = leerJSON(path.join(dirReddit(id), 'plan.json'));
    if (guardado) [elegido, origen] = [guardado, 'guardado'];
  }
  if (!elegido && apify.hayClave()) {
    try {
      elegido = await (proponerConIA || planConIA)(id, { pais });
      origen = 'ia';
    } catch (e) {
      console.error('[investigacion-reddit] plan', e?.message || e);
    }
  }
  if (!elegido || !apify.estimar(elegido).busquedas) {
    const ficha = leerFicha(id);
    const p = leerProducto(id);
    elegido = apify.planPorDefecto({ nombre: ficha?.nombre || p?.nombre, queEs: ficha?.queEs || p?.descripcion });
    origen = 'app';
  }
  const limpio = apify.normalizarPlan(elegido);
  let saldo = null;
  if (apify.hayClave()) {
    try {
      const r = await saldoApify();
      if (r?.ok) saldo = { restanteUsd: r.restanteUsd ?? null, limiteUsd: r.limiteUsd ?? null, plan: r.plan ?? null };
    } catch {
      /* el saldo es informativo */
    }
  }
  const costo = apify.estimar(limpio, topeUsd);
  // (2026-12-04) el total con las casillas marcadas (Amazon, YouTube, TikTok): «Ajustar a mi tope» deja a Reddit lo que sobra
  const total = estimarTodo(limpio, { extras, pais, topeUsd });
  const espacio = Math.max(0.05, costo.topeUsd - (total.extras?.costoUsd || 0));
  const ajustado = total.pasaTope ? apify.ajustarAlTope(limpio, espacio) : null;
  const ajustadoTotal = ajustado ? estimarTodo(ajustado, { extras, pais, topeUsd }) : null;
  // lo que sumaría cada casilla (para mostrarlo junto a ella antes de marcarla)
  const precios = estimarTodo(limpio, { extras: EXTRAS, pais, topeUsd }).porFuente;
  return { clave: apify.hayClave(), saldo, plan: limpio, costo, total, precios, extras: extrasLimpios(extras), ...(ajustado && !ajustadoTotal.pasaTope ? { ajustado: { plan: ajustado, costo: apify.estimar(ajustado, costo.topeUsd), total: ajustadoTotal } } : {}), origen, porQue: typeof elegido?.por_que === 'string' ? elegido.por_que.slice(0, 300) : '' };
}

/** Guarda el plan que el usuario confirmó (para proponerlo igual la próxima vez). */
export function guardarPlan(id, plan) {
  fs.mkdirSync(dirReddit(id), { recursive: true });
  escribirJSON(path.join(dirReddit(id), 'plan.json'), apify.normalizarPlan(plan));
}

/** La lectura de Reddit dentro de la investigación (no lanza: si falla, la investigación sigue con la búsqueda web). */
export async function leerParaInvestigacion(id, { plan, topeUsd }) {
  guardarPlan(id, plan);
  // la voz de una lectura anterior no se mezcla con la nueva
  for (const f of ['voz.json', 'voz.md']) fs.rmSync(path.join(dirReddit(id), f), { force: true });
  try {
    return await apify.leer({ plan, dir: dirReddit(id), topeUsd });
  } catch (e) {
    return { estado: 'falla', motivo: `No pude leer Reddit (${String(e?.message || e).slice(0, 120)}).` };
  }
}

const MOTIVO_SIN = {
  'no-pedido': 'esta vez no se pidió leer Reddit con Apify',
  'sin-clave': 'no hay clave de Apify en Ajustes',
  reutilizada: 'se reutilizó la investigación vigente',
};

/** Lo que va en la tarea de la IA sobre Reddit. */
export function textoParaTarea(id, resultado, { formatoVoz = '' } = {}) {
  const voz = resultado?.estado === 'ok' ? apify.leerVoz(dirReddit(id)) : null;
  const extras = resultado?.extras?.estado === 'ok' ? fuentesApify.leerVoz(dirFuentes(id)) : null;
  const lineaExtras = extras?.hilos?.length
    ? `- **Además, Amazon, YouTube o TikTok leídos con Apify**: \`${relFuentes(id)}/voz.md\` (${Object.entries(extras.fuentes || {}).map(([f, x]) => `${fuentesApify.NOMBRES[f]}: ${x.estado === 'ok' ? `${x.hilos} y ${x.comentarios} comentarios o reseñas` : `no se pudo (${x.motivo || x.estado})`}`).join(' · ')}). Léelo también: mismas reglas de link, fecha y frase tal cual.`
    : '';
  if (voz?.hilos?.length || extras?.hilos?.length) {
    const fuenteVoz = voz?.hilos?.length ? `${relReddit(id)}/voz.md` : `${relFuentes(id)}/voz.md`;
    return [
      ...(voz?.hilos?.length ? [] : [`- Reddit con Apify no trajo nada esta vez (${resultado?.motivo || resultado?.estado}): busca Reddit con la web como dice la skill.`]),
      ...(lineaExtras ? [lineaExtras] : []),
      ...(formatoVoz ? vozEnElInforme(fuenteVoz, formatoVoz) : []),
      ...(voz?.hilos?.length ? textoReddit(id, voz, resultado) : []),
    ].join('\n');
  }
  const motivo = resultado?.motivo || MOTIVO_SIN[resultado?.estado] || 'no se pudo leer Reddit con Apify';
  return `- Esta vez NO hay lectura de Reddit con Apify (${motivo.replace(/\.$/, '')}). Busca Reddit y foros con WebSearch y WebFetch como dice la skill, y en la nota metodológica (caja "nota") di: «Voz del cliente: búsqueda web (sin Apify: ${motivo.replace(/\.$/, '')})». NO escribas el bloque "voz": la app avisa arriba del informe que falta Reddit.`;
}

/** (2026-12-04) Lo que la voz leída tiene que alimentar en el informe: el bloque "voz" y las citas con link en las secciones. */
function vozEnElInforme(fuenteVoz, formatoVoz) {
  return [
    `- **La voz del cliente es parte fija del informe.** Al nivel de "secciones" escribe también el bloque "voz" (formato abajo), sacado de lo leído con Apify (\`${fuenteVoz}\` y los demás voz.md de arriba): el dolor masivo, el deseo masivo, el ranking de dolores, deseos y objeciones por tema, lo que ya probó y el mapa de lenguaje («cómo lo dice la gente»: palabras exactas, antes y después, emociones, jerga por país y lo que NO dicen). "menciones" = cuántas personas distintas lo dicen en lo leído; "intensidad" de 1 a 10. Cada cita lleva la frase TAL CUAL, su link exacto (copiado de voz.md) y su fecha; si está en inglés, la frase original y su "traduccion". La app comprueba cada link y pone ella los votos.`,
    '- Con esa misma voz alimenta las secciones del informe: en «Avatar principal» (cómo habla, qué le duele y qué quiere), «Puntos de dolor en las reseñas» (el dolor masivo y los dolores), «Los 5 resultados deseados» (el deseo masivo) y donde respondas objeciones, pon bloques `{ "tipo": "cita", "estilo": "dolor|deseo", "texto": "la frase tal cual", "fuente": "el link exacto de voz.md", "fecha": "AAAA-MM-DD" }`. Mínimo 2 citas con link leído en «Avatar principal» y 2 en «Puntos de dolor en las reseñas». El dolor masivo y el deseo masivo del avatar (para_el_copy.avatar y claves) son los mismos de "voz".',
    `- Formato del bloque "voz" (va al mismo nivel que "secciones", después de "secciones"):\n\`\`\`json\n{${formatoVoz.replace(/^,\s*/, '')}\n}\n\`\`\``,
  ];
}

function textoReddit(id, voz, resultado) {
  return [
    `- **La voz del cliente en Reddit, leída de verdad con Apify** (${voz.hilos.length} hilos y ${resultado?.comentarios ?? 0} comentarios, publicados desde el ${voz.desde}): \`${relReddit(id)}/voz.md\`. Léela ENTERA antes de buscar en la web: es tu fuente principal para los dolores, deseos, objeciones y frases textuales.`,
    '  - Cada hallazgo que salga de ahí lleva en "fuente" el link EXACTO del hilo o comentario (cópialo de voz.md), su "fecha" y sus "votos" (número). Nunca inventes un link ni una frase: si no está en voz.md, no es de Reddit. La app comprueba cada link contra lo leído.',
    '  - Las frases textuales («frase») van tal como las escribió la gente (en su idioma; si están en inglés, deja la frase en inglés y pon la traducción en la sección del informe). Prioriza los dolores por votos y por cuántos hilos los repiten, y saca de ahí la jerga para «Para el copy».',
    '  - En la nota metodológica (caja "nota" del Resumen ejecutivo o de Fuentes) di: «Voz del cliente: N hilos y M comentarios de Reddit leídos con Apify el AAAA-MM-DD (últimos X meses), más búsqueda web».',
  ];
}

/** Lo que quedó de la última lectura de este producto. */
export function resumen(id) {
  const v = apify.leerVoz(dirReddit(id));
  if (!v) return null;
  return { hay: Boolean(v.hilos?.length), fecha: v.fecha, desde: v.desde, hilos: v.hilos?.length || 0, comentarios: (v.hilos || []).reduce((n, h) => n + (h.comentarios?.length || 0), 0), costoUsd: v.costoUsd ?? null };
}

/** Una línea para otras tareas (la competencia y los pasos de marca propia) si el producto ya tiene voz de Reddit. */
export function lineaContexto(id) {
  const r = resumen(id);
  if (!r?.hay) return '';
  return `- La voz del cliente en Reddit de este producto (leída con Apify el ${String(r.fecha).slice(0, 10)}: ${r.hilos} hilos, ${r.comentarios} comentarios, con link, fecha y votos): \`${relReddit(id)}/voz.md\`. Úsala cuando necesites la voz del cliente (dolores, objeciones, frases); cita el link tal cual y nunca inventes uno.`;
}

// ---------------------------------------------------------------- (2026-12-04) Reddit fijo + Amazon, YouTube y TikTok opcionales
// Reddit entra solo en cada investigación de producto; Amazon, YouTube y TikTok son casillas apagadas por defecto en la
// misma confirmación. Todo cabe en el mismo tope por corrida (el de Ajustes, temp/_investigacion/apify.json).

export const EXTRAS = ['amazon', 'youtube', 'tiktok'];
export const dirFuentes = (id) => path.join(PRODUCTOS, id, 'investigacion', 'fuentes');
export const relFuentes = (id) => `${relProducto(id)}/investigacion/fuentes`;

/** Las casillas marcadas, limpias (solo amazon, youtube y tiktok). */
export const extrasLimpios = (x) => EXTRAS.filter((f) => (Array.isArray(x) ? x : String(x || '').split(',')).map((s) => String(s).trim().toLowerCase()).includes(f));

/** El plan de las fuentes extra, sacado del de Reddit: sus 2 primeros términos por idioma, el periodo y el país. */
export function planExtras(planReddit, extras, pais) {
  const p = apify.normalizarPlan(planReddit || {});
  return fuentesApify.normalizarPlan({ fuentes: extrasLimpios(extras), terminos: { es: p.terminos.es.slice(0, 2), en: p.terminos.en.slice(0, 2) }, meses: p.meses <= 6 ? 6 : p.meses <= 12 ? 12 : 24, pais: pais || 'Colombia' });
}

/** El costo de toda la lectura (Reddit + las casillas marcadas) contra el tope por corrida. */
export function estimarTodo(planReddit, { extras = [], pais = null, topeUsd = null } = {}) {
  const reddit = apify.estimar(planReddit, topeUsd);
  const lista = extrasLimpios(extras);
  const ex = lista.length ? fuentesApify.estimar(planExtras(planReddit, lista, pais), 1000) : null;
  const costoUsd = Math.round((reddit.costoUsd + (ex?.costoUsd || 0)) * 100) / 100;
  const porFuente = { reddit: { costoUsd: reddit.costoUsd, resultados: reddit.maxResultados, detalle: `${reddit.busquedas} búsqueda${reddit.busquedas === 1 ? '' : 's'}` }, ...(ex?.fuentes || {}) };
  return {
    reddit,
    extras: ex,
    porFuente,
    costoUsd,
    topeUsd: reddit.topeUsd,
    pasaTope: costoUsd > reddit.topeUsd + 1e-9,
    vacio: reddit.vacio,
    texto: `${Object.keys(porFuente).map((f) => fuentesApify.NOMBRES[f]).join(', ')}: como máximo ${apify.dolares(costoUsd)} de tu saldo de Apify (tu tope por corrida es ${apify.dolares(reddit.topeUsd)}).`,
  };
}

/** Lee Amazon, YouTube y TikTok (lo marcado) y deja su voz en investigacion/fuentes/. No lanza. */
export async function leerExtras(id, { plan, extras, pais, topeUsd }) {
  const lista = extrasLimpios(extras);
  for (const f of ['voz.json', 'voz.md']) fs.rmSync(path.join(dirFuentes(id), f), { force: true });
  if (!lista.length) return null;
  try {
    return await fuentesApify.leer({ plan: planExtras(plan, lista, pais), dir: dirFuentes(id), topeUsd: Math.max(0.1, Number(topeUsd) || 0.1) });
  } catch (e) {
    const motivo = `No pude leer ${lista.map((f) => fuentesApify.NOMBRES[f]).join(', ')} (${String(e?.message || e).slice(0, 120)}).`;
    return { estado: 'falla', motivo, fuentes: Object.fromEntries(lista.map((f) => [f, { estado: 'falla', motivo }])), costoUsd: 0 };
  }
}

/** La voz leída (Reddit + extras) en el formato de la Voz del cliente, para revisar el bloque "voz" del informe. */
export function vozCombinada(id) {
  const r = apify.leerVoz(dirReddit(id));
  const x = fuentesApify.leerVoz(dirFuentes(id));
  const fuentes = { reddit: r?.hilos?.length ? { estado: 'ok', hilos: r.hilos.length } : { estado: 'sin-leer' }, ...(x?.fuentes || {}) };
  const hilos = [...(r?.hilos || []).map((h) => ({ ...h, fuente: 'reddit' })), ...(x?.hilos || [])];
  return hilos.length ? { fecha: r?.fecha || x?.fecha, desde: r?.desde || x?.desde, fuentes, hilos } : null;
}
