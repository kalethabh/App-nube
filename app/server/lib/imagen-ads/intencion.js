// EL CONTRATO DE INTENCIÓN de los anuncios de imagen (2026-12-02, encargo E de AG-imagenes; P0 «la fidelidad debe ser
// un contrato, no una interpretación» de ESTRATEGIA-AGENTES.md).
//
// Tres intenciones, y el pedido explícito del usuario manda sobre cualquier reparto (A/B/C del agente, «vecinas» o
// «conceptos», réplica con otra modelo):
//
//   solo_titulos     «mismo anuncio, solo otros títulos». Quedan FIJOS el producto, la promesa, la escena, la oferta y
//                    la composición; cambia SOLO el texto del titular principal. Necesita el anuncio base.
//   variacion_fiel   el mismo anuncio con otra ejecución (persona, escenario, pose) y otro titular; quedan fijos el
//                    producto, la promesa y la oferta. Todas las piezas son de nivel A (cercanas).
//   explorar_ideas   conceptos nuevos: el reparto A/B/C, «vecinas» o «conceptos» como siempre.
//
// Todas las entradas (formulario, chat de imágenes, la coordinadora de la oficina y el conector) pasan por aquí:
//
//   normalizarIntencion(x)                     'solo_titulos' | 'variacion_fiel' | 'explorar_ideas' | null
//   detectarIntencion(texto)                   la intención que se lee en un pedido en palabras, o null
//   resolverIntencion({ pedido, texto })       { tipo, origen: 'pedido' | 'texto' } | null (el campo explícito gana)
//   aplicarIntencion(brief, intencion)         deja el brief con el camino que cumple el contrato (y brief.intencion)
//   faltaParaIntencion(brief)                  lo que falta para cumplirla (el anuncio base), o null
//   nivelesDeLaIntencion(brief, niveles)       el reparto A/B/C ya corregido por la intención
//   erroresPlanIntencion(plan, brief)          plan.json contra la intención
//   compararSoloTitulos(base, nueva)           V##.json: qué cambió además del titular (vacío = cumple)
//   textoContrato(brief)                       la sección para las tareas de la IA (estrategia, prompts, chat)
import { ErrorApp } from '../productos.js';

export const INTENCIONES = Object.freeze(['solo_titulos', 'variacion_fiel', 'explorar_ideas']);
const ALIAS = { explorar_conceptos: 'explorar_ideas', explorar: 'explorar_ideas', ideas: 'explorar_ideas', solo_titulo: 'solo_titulos', titulos: 'solo_titulos', fiel: 'variacion_fiel', fieles: 'variacion_fiel' };

/** Lo que queda fijo y lo que puede cambiar con cada intención (para el usuario y para las pruebas). */
export const CONTRATO = Object.freeze({
  solo_titulos: { fijos: ['producto', 'promesa', 'escena', 'oferta', 'composicion'], cambia: ['titulo'], nombre: 'Solo títulos' },
  variacion_fiel: { fijos: ['producto', 'promesa', 'oferta'], cambia: ['titulo', 'ejecucion'], nombre: 'Variación fiel' },
  explorar_ideas: { fijos: ['producto'], cambia: ['titulo', 'ejecucion', 'faceta', 'problema', 'contexto', 'formato'], nombre: 'Explorar ideas' },
});

export function normalizarIntencion(x) {
  const t = String(x ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (INTENCIONES.includes(t)) return t;
  return ALIAS[t] || null;
}

// ---------------------------------------------------------------- el pedido en palabras

const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const T = '(?:titul(?:o|os|ar|ares)|headlines?)';
const RE_SOLO_TITULOS = [
  new RegExp(`\\bsolo\\s+(?:(?:cambia(?:r|le|me)?|cambiando|con|varia(?:r|le)?|pon(?:le|er)?|dame|hazme)\\s+)?(?:(?:el|los|un|unos|otros?|nuevos?|distintos?|\\d+)\\s+)*${T}\\b`),
  new RegExp(`\\bcambia(?:r|le|me)?\\s+(?:solo|solamente|unicamente)\\s+(?:el|los)\\s+${T}\\b`),
  new RegExp(`\\b(?:mismo|misma|igual|identic[oa])\\s+(?:anuncio|imagen|creativo|diseno)\\b.{0,60}\\b(?:otros?|nuevos?|distintos?|diferentes?)\\s+(?:${T}|textos)\\b`),
  new RegExp(`\\b(?:otros?|nuevos?|distintos?|diferentes?)\\s+${T}\\b.{0,60}\\b(?:mismo|misma|igual|sin\\s+cambiar)\\b`),
];
// si el pedido nombra otra parte del anuncio (oferta, precio, botón, persona, fondo…), no es «solo títulos»: es una
// edición (la ruta de siempre)
const RE_OTRA_PARTE = /\b(?:oferta|precio|cta|boton|modelo|persona|mujer|hombre|fondo|color(?:es)?|logo|sello|frasco|producto|escena|pose|ropa|tipografia|letra|fuente)\b/;
// …ni si cambia CÓMO se ve el titular (color, negrita, tamaño, lugar) o quita el resto del texto: también es una edición
// de la imagen, no títulos nuevos (2.ª revisión de qa: «cambia solo el titular a rojo» pedía 3 imágenes nuevas)
const RE_ESTILO_TITULAR = new RegExp(
  `\\b(?:rojo|roja|azul|verde|amarillo|amarilla|blanco|blanca|negro|negra|gris|dorado|dorada|morado|morada|rosado|rosada|rosa|naranja|beige|celeste|fucsia|violeta|lila|turquesa|plateado|plateada|marron|cafe|coral|negrita|cursiva|italica|subrayad[oa]|mayusculas?|minusculas?|grande|pequen[oa]|chic[oa]|grues[oa]|delgad[oa]|tamano|arriba|abajo|centrad[oa]|izquierda|derecha|sombra|borde|contorno|resaltad[oa]|agranda|achica|mueve|sube|baja)\\b` +
    `|${T}\\s+(?:a|en|mas|menos|sin|con)\\b(?!\\s+(?:la\\s+)?(?:v\\d|imagen\\s+v?\\d|pieza))` +
    `|\\bsin\\s+(?:mas|otro|el\\s+resto\\s+del?)\\s+texto`
    + `|\\bdeja(?:r|me)?\\s+solo\\b|\\bquede\\s+solo\\b|\\bnada\\s+mas\\b|\\bsin\\s+(?:subtitulos?|beneficios|lo\\s+demas|el\\s+resto)\\b|\\bde\\s+(?:lugar|posicion|sitio|ubicacion)\\b|\\bal\\s+(?:centro|medio|lado)\\b|\\bque\\s+(?:no\\s+)?se\\s+(?:lea|vea)\\b`
);
// …y además tiene que pedir TEXTO NUEVO (3.ª revisión de qa: la lista de ediciones nunca cierra del todo, así que «solo
// títulos» exige una señal positiva): títulos citados, otros/nuevos/distintos junto al título, una cantidad, «por …» o
// cambiar el título de una imagen nombrada (V02, la imagen 2, la pieza). «Deja solo el titular» o «cambia solo el
// titular de lugar» no la tienen: van al editor.
const RE_TEXTO_NUEVO = [
  /[«"“][^»"”]{3,}[»"”]/,
  new RegExp(`\\b(?:otros?|nuevos?|distintos?|diferentes?)\\s+(?:\\d+\\s+)?${T}\\b`),
  new RegExp(`\\b${T}\\s+(?:nuevos?|distintos?|diferentes?)\\b`),
  new RegExp(`\\b\\d+\\s+${T}\\b`),
  new RegExp(`\\b${T}\\s+por\\b`),
  new RegExp(`\\bcambi\\w*\\b.{0,30}\\b${T}\\s+(?:de|a|en)\\s+(?:la\\s+|las\\s+)?(?:v\\d|imagen(?:es)?\\s+v?\\d|pieza)`),
];
const RE_EXPLORAR = [/\bexplor/, /\bideas?\s+(?:nuevas?|distintas?|diferentes?)/, /\bconceptos?\s+(?:nuevos?|distintos?|diferentes?)/, /\b(?:otros?|nuevos?|distintos?)\s+(?:angulos|enfoques|conceptos)\b/, /\bprueba\s+(?:otros?|nuevos?)\s+(?:angulos|conceptos)/];
const RE_FIEL = [/\bvariaci(?:o|on)(?:es)?\s+fiel/, /\b(?:muy\s+)?fiel(?:es)?\s+al\s+(?:anuncio|original|ganador|disen)/, /\b(?:muy|bien)\s+parecid/, /\bcasi\s+igual/, /\bigualit/, /\bmismo\s+(?:anuncio|diseno|estilo)\s+(?:con\s+)?otr[ao]s?\s+(?:modelo|persona|escena|escenario|pose)/];

/** La intención que se lee en un pedido en palabras. «Solo títulos» primero: es la más estricta. */
export function detectarIntencion(texto) {
  const t = sinTildes(texto);
  if (!t.trim()) return null;
  const sinCitas = t.replace(/[«"“][^»"”]*[»"”]/g, ' ');
  if (RE_SOLO_TITULOS.some((r) => r.test(t)) && RE_TEXTO_NUEVO.some((r) => r.test(t)) && !RE_OTRA_PARTE.test(sinCitas) && !RE_ESTILO_TITULAR.test(sinCitas)) return 'solo_titulos';
  if (RE_EXPLORAR.some((r) => r.test(t))) return 'explorar_ideas';
  if (RE_FIEL.some((r) => r.test(t))) return 'variacion_fiel';
  return null;
}

/** El campo explícito (botón, acción de la coordinadora, conector) gana; si no, lo que se lee en el texto. */
export function resolverIntencion({ pedido = null, texto = '' } = {}) {
  // (también acepta la intención ya resuelta: { tipo, origen })
  if (pedido && typeof pedido === 'object') {
    const t = normalizarIntencion(pedido.tipo);
    if (t) return { tipo: t, origen: ['pedido', 'texto'].includes(pedido.origen) ? pedido.origen : 'pedido' };
    pedido = null;
  }
  const p = normalizarIntencion(pedido);
  if (p) return { tipo: p, origen: 'pedido' };
  const d = detectarIntencion(texto);
  return d ? { tipo: d, origen: 'texto' } : null;
}

// ---------------------------------------------------------------- el brief

const intencionDe = (brief) => normalizarIntencion(brief?.intencion?.tipo);
export const esSoloTitulos = (brief) => intencionDe(brief) === 'solo_titulos';
export const esFielPorIntencion = (brief) => ['solo_titulos', 'variacion_fiel'].includes(intencionDe(brief));

/**
 * Deja el brief en el camino que cumple la intención y la anota en brief.intencion. Devuelve la lista de lo que se
 * cambió del pedido (avisos para el usuario). Lanza 400 si la intención no existe.
 */
export function aplicarIntencion(brief, intencion) {
  if (!intencion) return [];
  const r = typeof intencion === 'string' ? { tipo: normalizarIntencion(intencion), origen: 'pedido' } : { tipo: normalizarIntencion(intencion.tipo), origen: intencion.origen || 'pedido' };
  if (!r.tipo) throw new ErrorApp(400, 'Esa intención no existe: «solo títulos», «variación fiel» o «explorar ideas».');
  const avisos = [];
  const quitar = (k, aviso) => {
    if (brief[k] === undefined) return;
    delete brief[k];
    if (aviso) avisos.push(aviso);
  };
  if (r.tipo === 'solo_titulos') {
    // el anuncio base se conserva entero: sin agente, sin réplica (cambia la modelo), sin vecinas/conceptos, sin
    // formatos nuevos; el camino rápido arma cada pieza desde la base con otro titular (app_rapido 'solo_titulos')
    if (brief.agente) avisos.push('Pediste solo otros títulos: no se reparte en A/B/C; todas conservan el anuncio base.');
    if (brief.variacion && brief.variacion !== 'fieles') avisos.push(`Pediste solo otros títulos: «${brief.variacion}» no aplica.`);
    if (brief.replicar) avisos.push('Pediste solo otros títulos: no se cambia la modelo, el escenario ni la pose.');
    for (const k of ['agente', 'replicar', 'variacion', 'desde0', 'plantillas', 'desdePlantillas', 'plantillasReferencia', 'estructuras', 'sugeridas', 'historial', 'validados']) quitar(k);
    Object.assign(brief, { modo: 'variantes', fiel: true, rapido: true });
  } else if (r.tipo === 'variacion_fiel') {
    if (brief.variacion && brief.variacion !== 'fieles') {
      avisos.push(`Pediste una variación fiel: «${brief.variacion}» se cambia por «fieles».`);
      for (const k of ['sugeridas', 'historial']) quitar(k);
    }
    for (const k of ['desde0', 'plantillas', 'desdePlantillas', 'plantillasReferencia', 'estructuras', 'validados']) quitar(k);
    brief.modo = 'variantes';
    brief.fiel = true;
    if (!brief.agente) Object.assign(brief, { variacion: 'fieles', replicar: true, rapido: true });
  }
  const c = CONTRATO[r.tipo];
  brief.intencion = { tipo: r.tipo, origen: r.origen, fijos: [...c.fijos], cambia: [...c.cambia] };
  if (avisos.length) brief.intencion.avisos = avisos;
  return avisos;
}

/** Lo que falta para cumplir la intención (en palabras del usuario), o null. */
export function faltaParaIntencion(brief) {
  const t = intencionDe(brief);
  if ((t === 'solo_titulos' || t === 'variacion_fiel') && !(brief.referencias || []).length)
    return t === 'solo_titulos' ? 'Para cambiar solo los títulos necesito el anuncio base: súbelo o elígelo.' : 'Para una variación fiel necesito el anuncio base: súbelo o elígelo.';
  return null;
}

/** El reparto A/B/C corregido: con «solo títulos» o «variación fiel», todas A. */
export function nivelesDeLaIntencion(brief, niveles) {
  return esFielPorIntencion(brief) ? niveles.map(() => 'A') : niveles;
}

/** plan.json contra la intención (la app lo revisa y pide rehacerlo si falla). */
export function erroresPlanIntencion(plan, brief) {
  const t = intencionDe(brief);
  if (!t || t === 'explorar_ideas') return [];
  const errores = [];
  const vs = Array.isArray(plan?.variaciones) ? plan.variaciones : [];
  const nombre = CONTRATO[t].nombre;
  for (const x of vs) {
    if (x?.nivel && x.nivel !== 'A') errores.push(`plan.json → ${x.id}: el usuario pidió «${nombre}»: todas son de nivel A (cercanas), nunca B ni C.`);
    const vars = Array.isArray(x?.variables) ? x.variables : Array.isArray(x?.variables_cambiadas) ? x.variables_cambiadas : [];
    const prohibidas = vars.filter((v) => !CONTRATO[t].cambia.includes(String(v)));
    if (prohibidas.length) errores.push(`plan.json → ${x.id}: con «${nombre}» no puede cambiar ${prohibidas.join(', ')} (solo ${CONTRATO[t].cambia.join(' y ')}).`);
    if (x?.fuente && x.fuente !== 'referencia') errores.push(`plan.json → ${x.id}: con «${nombre}» cada pieza sale del anuncio base ("fuente": "referencia").`);
  }
  return errores;
}

// ---------------------------------------------------------------- «solo títulos»: qué cambió además del titular

const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const RE_TITULAR = /headline|titular|title|hook|gancho/i;

/** El índice de la capa del titular principal (la marcada como titular, o la primera). */
export function indiceTitular(ad) {
  const capas = Array.isArray(ad?.text_layers) ? ad.text_layers : [];
  const i = capas.findIndex((t) => RE_TITULAR.test(`${t?.reference_function || ''} ${t?.block_id || ''}`) && !/sub|value|propuesta|supporting/i.test(`${t?.reference_function || ''} ${t?.block_id || ''}`));
  return i >= 0 ? i : capas.length ? 0 : -1;
}

/**
 * Compara una pieza con el anuncio base. Con «solo títulos» solo puede cambiar el TEXTO del titular principal: el
 * producto, la promesa (los demás textos), la escena, la oferta y la composición (lugar y estilo de cada capa,
 * identidad, elementos obligatorios) quedan idénticos. Devuelve la lista de lo que se rompió (vacía = cumple).
 */
export function compararSoloTitulos(base, nueva) {
  const errores = [];
  if (!base || !nueva) return ['No encuentro el anuncio base o la pieza para comparar.'];
  const cb = Array.isArray(base.text_layers) ? base.text_layers : [];
  const cn = Array.isArray(nueva.text_layers) ? nueva.text_layers : [];
  const ib = indiceTitular(base);
  const tb = norm(cb[ib]?.text);
  const tn = norm(cn[ib]?.text);
  if (cb.length !== cn.length) errores.push('composición: cambió la cantidad de textos (solo puede cambiar el titular).');
  if (!tn) errores.push('titular: falta el titular nuevo.');
  for (let i = 0; i < Math.min(cb.length, cn.length); i++) {
    for (const k of ['reference_function', 'reference_position', 'text_style', 'block_id']) {
      if (norm(cb[i]?.[k]) !== norm(cn[i]?.[k])) errores.push(`composición: cambió «${k}» del texto ${i + 1}.`);
    }
    if (i !== ib && norm(cb[i]?.text) !== norm(cn[i]?.text)) {
      const que = /offer|oferta|price|precio/i.test(`${cb[i]?.reference_function || ''}`) ? 'oferta' : 'promesa';
      errores.push(`${que}: cambió el texto «${norm(cb[i]?.text).slice(0, 60)}» (solo puede cambiar el titular).`);
    }
  }
  // la escena: la misma descripción, salvo el titular citado en ella
  const vb = norm(base.visual_prompt).split(tb).join('§');
  const vn = norm(nueva.visual_prompt).split(tn).join('§');
  if (tb && vb !== vn) errores.push('escena: cambió la descripción de la imagen.');
  else if (!tb && norm(base.visual_prompt) !== norm(nueva.visual_prompt)) errores.push('escena: cambió la descripción de la imagen.');
  const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  if (!igual(base.global_identity, nueva.global_identity)) errores.push('composición: cambió la identidad visual (colores o tipografía).');
  if (!igual(base.mandatory_visual_elements, nueva.mandatory_visual_elements)) errores.push('producto: cambiaron los elementos obligatorios (el producto).');
  if (!igual(base.product, nueva.product) || !igual(base.product_identity, nueva.product_identity)) errores.push('producto: cambió la descripción del producto.');
  if (!igual(base.app_rapido, nueva.app_rapido)) errores.push('composición: cambió la forma de armar la imagen.');
  return [...new Set(errores)];
}

// ---------------------------------------------------------------- las tareas de la IA

/** La sección del contrato para las tareas de la IA (estrategia, prompts, revisión y chat). '' si no hay intención. */
export function textoContrato(brief) {
  const t = intencionDe(brief);
  if (!t) return '';
  if (t === 'solo_titulos')
    return `
## CONTRATO DEL USUARIO: «solo títulos» (manda sobre la skill, el reparto A/B/C, «vecinas» y «conceptos»)
El usuario pidió el MISMO anuncio con otros títulos. Quedan FIJOS: el producto, la promesa (todos los demás textos), la escena, la oferta y la composición del anuncio base. Lo ÚNICO que cambia es el texto del titular principal. No cambies la persona, el escenario, la pose, los colores, los bloques ni su lugar. La app compara cada pieza con el anuncio base y rechaza cualquier otro cambio.
`;
  if (t === 'variacion_fiel')
    return `
## CONTRATO DEL USUARIO: «variación fiel» (manda sobre la skill y el reparto A/B/C)
Todas las variaciones son de nivel A (cercanas): el mismo producto, la misma promesa y la misma oferta del anuncio base; cambian solo la ejecución (persona, escenario, pose, encuadre) y la redacción del titular. Nunca otra faceta, otro problema, otro contexto ni otro formato.
`;
  return `
## Lo que pidió el usuario: «explorar ideas»
Conceptos nuevos con el reparto de siempre (A/B/C, vecinas o conceptos), conservando el producto real.
`;
}
