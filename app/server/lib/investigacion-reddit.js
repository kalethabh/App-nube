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
export async function proponerPlan(id, { plan = null, pais = null, topeUsd = null } = {}) {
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
  const ajustado = costo.pasaTope ? apify.ajustarAlTope(limpio, costo.topeUsd) : null;
  return { clave: apify.hayClave(), saldo, plan: limpio, costo, ...(ajustado ? { ajustado: { plan: ajustado, costo: apify.estimar(ajustado, costo.topeUsd) } } : {}), origen, porQue: typeof elegido?.por_que === 'string' ? elegido.por_que.slice(0, 300) : '' };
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
export function textoParaTarea(id, resultado) {
  const voz = resultado?.estado === 'ok' ? apify.leerVoz(dirReddit(id)) : null;
  if (voz?.hilos?.length) {
    return [
      `- **La voz del cliente en Reddit, leída de verdad con Apify** (${voz.hilos.length} hilos y ${resultado.comentarios} comentarios, publicados desde el ${voz.desde}): \`${relReddit(id)}/voz.md\`. Léela ENTERA antes de buscar en la web: es tu fuente principal para los dolores, deseos, objeciones y frases textuales.`,
      '  - Cada hallazgo que salga de ahí lleva en "fuente" el link EXACTO del hilo o comentario (cópialo de voz.md), su "fecha" y sus "votos" (número). Nunca inventes un link ni una frase: si no está en voz.md, no es de Reddit. La app comprueba cada link contra lo leído.',
      '  - Las frases textuales («frase») van tal como las escribió la gente (en su idioma; si están en inglés, deja la frase en inglés y pon la traducción en la sección del informe). Prioriza los dolores por votos y por cuántos hilos los repiten, y saca de ahí la jerga para «Para el copy».',
      '  - En la nota metodológica (caja "nota" del Resumen ejecutivo o de Fuentes) di: «Voz del cliente: N hilos y M comentarios de Reddit leídos con Apify el AAAA-MM-DD (últimos X meses), más búsqueda web».',
    ].join('\n');
  }
  const motivo = resultado?.motivo || MOTIVO_SIN[resultado?.estado] || 'no se pudo leer Reddit con Apify';
  return `- Esta vez NO hay lectura de Reddit con Apify (${motivo.replace(/\.$/, '')}). Busca Reddit y foros con WebSearch y WebFetch como dice la skill, y en la nota metodológica (caja "nota") di: «Voz del cliente: búsqueda web (sin Apify: ${motivo.replace(/\.$/, '')})».`;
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
