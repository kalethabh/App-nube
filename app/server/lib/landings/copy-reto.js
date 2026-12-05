// LAS REGLAS DE LA SKILL «copy» DEL RETO (eCom Society), REVISADAS POR CÓDIGO (2026-12-05, AG-ventas).
// Pedido de Kaleth: el copy bloque por bloque «siguiendo la skill copy (resultado antes que característica, títulos de
// una línea de ~28 letras con 2 opciones en los importantes, palabras textuales de la investigación y de Reddit, sin
// muletillas de IA, reglas de salud y de Meta, sin nombrar otras marcas). Mis títulos de sección mantienen mi fórmula
// «beneficio principal + tiempo + deseo» cuando quepa en una línea».
// La IA escribe con la skill copy completa en su tarea; esto revisa lo que se puede revisar sin leer: si algo falla,
// vuelve a la IA con la lista (como cualquier error de forma). Va aparte de lib/copy (el cerebro de copy de AG-copy).
//
//   revisarCopyReto(datos, { marcas }) -> [errores]      textos de la página (datos.json)
//   revisarTitulos(titulos, datos)       -> [errores]      las 2 opciones de los titulares importantes
//   TITULOS_IMPORTANTES                                    las rutas que llevan 2 opciones

/** Largo máximo de un título de sección en una línea de celular (la skill: «unas 28 letras como máximo»). */
export const LARGO_TITULO = 28;
const TOLERANCIA = 4; // 28 «como máximo» aproximado: hasta 32 pasa; más no cabe en una línea
/** Los titulares importantes: el de la página, los de las secciones que más venden y la garantía. */
export const TITULOS_IMPORTANTES = ['titulo', 'bloque_oscuro.titulo', 'beneficios.titulo', 'garantia.titulo', 'comparacion.titulo'];

const MULETILLAS = [
  /\bdescubre\b/i, /\bel secreto\b/i, /\brevoluciona/i, /\btransforma tu vida\b/i, /\bno es solo\b.*\bes\b/i, /\bsumérgete\b/i,
  /\ben el mundo de hoy\b/i, /\by si te dijera\b/i, /\bllévalo al siguiente nivel\b/i, /\bincreíble\b/i,
];
const SALUD = [/\bcura(r|n|rá|s)?\b/i, /\belimina(r|n|rá|s)?\b/i, /\btrata(r|n|rá)?\b(?! de)/i, /\breemplaza(r)? (tu|el|un) (medicamento|tratamiento)/i, /\bdiagn[oó]stic/i, /\bprevien(e|en)\b|\bprevenir\b/i, /\bque no vuelva\b/i, /\bla pr[oó]xima crisis\b/i, /\b100 ?% efectiv/i];
// Meta: no decirle a la persona lo que tiene («tu gota», «¿sufres de…?»)
const META = [/\b(tu|tus)\s+(diabetes|obesidad|sobrepeso|artritis|gota|crisis|ansiedad|depresi[oó]n|acn[eé]|calvicie|ca[ií]da del cabello|hipertensi[oó]n|presi[oó]n alta|colesterol|[aá]cido [uú]rico|dolor(es)?|enfermedad|insomnio|celulitis|estr[ií]as|manchas|v[aá]rices|hemorroides|grasa)\b/i, /¿\s*sufres de/i];
// donde la skill sí pide el aviso legal completo (una sola vez, en el pie)
const RUTA_LEGAL = /^(pie\.legal|carrusel\.p7)/;

function textos(d, ruta = '', fuera = []) {
  if (typeof d === 'string') fuera.push([ruta, d]);
  else if (Array.isArray(d)) d.forEach((x, i) => textos(x, `${ruta}[${i}]`, fuera));
  else if (d && typeof d === 'object') for (const [k, v] of Object.entries(d)) textos(v, ruta ? `${ruta}.${k}` : k, fuera);
  return fuera;
}
const sinEtiquetas = (s) => s.replace(/<[^>]+>/g, '');
const esTitulo = (ruta) => /(^|\.)titulo(_acento)?$/.test(ruta) && !/^(resenas\.items|lista_resenas|preguntas|desplegables|carrusel)/.test(ruta);
const leerRuta = (d, ruta) => ruta.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), d);

/** Las reglas de la skill copy que se pueden revisar en el texto. */
export function revisarCopyReto(d, { marcas = [] } = {}) {
  const errores = [];
  const otras = (marcas || []).map((m) => String(m || '').trim()).filter((m) => m.length >= 3);
  for (const [ruta, crudo] of textos(d)) {
    if (/^fotos\//.test(crudo) || /^#[0-9a-f]{3,8}$/i.test(crudo) || /^(marca\.(fuentes|colores)|idioma|whatsapp|barra\.fin)/.test(ruta)) continue;
    const t = sinEtiquetas(crudo).trim();
    if (!t) continue;
    if (esTitulo(ruta) && t.length > LARGO_TITULO + TOLERANCIA) errores.push(`${ruta}: «${t}» tiene ${t.length} letras; los títulos van en una línea de celular (unas ${LARGO_TITULO}).`);
    for (const r of MULETILLAS) if (r.test(t)) errores.push(`${ruta}: «${t.slice(0, 60)}» tiene una muletilla de IA (${r.source.replace(/\\b|\\/g, '')}).`);
    if (!RUTA_LEGAL.test(ruta)) {
      for (const r of SALUD) if (r.test(t)) errores.push(`${ruta}: «${t.slice(0, 60)}» promete un resultado de salud (la skill: «apoya», «ayuda a», «acompaña»).`);
      for (const r of META) if (r.test(t)) errores.push(`${ruta}: «${t.slice(0, 60)}» le dice a la persona lo que tiene (regla de Meta): habla de «el …» o en tercera persona.`);
    }
    if (/[†*]/.test(t) && !RUTA_LEGAL.test(ruta)) errores.push(`${ruta}: sin cruces (†) ni asteriscos (la advertencia va una vez en el pie).`);
    if (/!{2,}|¡{2,}/.test(t)) errores.push(`${ruta}: sin signos de exclamación seguidos.`);
    if (/\b[A-ZÁÉÍÓÚÑ]{4,}(\s+[A-ZÁÉÍÓÚÑ]{4,}){2,}/.test(t) && !/^(barra\.titulo|ofertas|carrusel)/.test(ruta)) errores.push(`${ruta}: sin mayúsculas sostenidas.`);
    for (const m of otras) if (new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(t)) errores.push(`${ruta}: nombra otra marca («${m}»); la skill no las nombra ni para compararse.`);
  }
  return errores.slice(0, 40);
}

/** titulos = [{ ruta, opciones: [a, b], recomendada: 0|1, porque }]: 2 opciones en los importantes y la elegida en datos. */
export function revisarTitulos(titulos, d) {
  const errores = [];
  const lista = Array.isArray(titulos) ? titulos : [];
  for (const ruta of TITULOS_IMPORTANTES) {
    if (typeof leerRuta(d, ruta) !== 'string') continue;
    const t = lista.find((x) => x?.ruta === ruta);
    if (!t) {
      errores.push(`titulos: faltan las 2 opciones de «${ruta}» (con "recomendada" y "porque").`);
      continue;
    }
    const ops = Array.isArray(t.opciones) ? t.opciones.map((o) => String(o || '').trim()) : [];
    if (ops.length !== 2 || ops.some((o) => !o)) errores.push(`titulos «${ruta}»: van exactamente 2 opciones.`);
    else if (ops.some((o) => sinEtiquetas(o).length > LARGO_TITULO + TOLERANCIA)) errores.push(`titulos «${ruta}»: cada opción en una línea (unas ${LARGO_TITULO} letras).`);
    if (![0, 1].includes(t.recomendada)) errores.push(`titulos «${ruta}»: "recomendada" es 0 o 1.`);
    else if (ops[t.recomendada] && leerRuta(d, ruta) !== ops[t.recomendada]) errores.push(`titulos «${ruta}»: en datos va la opción recomendada («${ops[t.recomendada]}»).`);
  }
  return errores;
}

/** Las 2 opciones de cada titular importante, limpias, para la pantalla. */
export function limpiarTitulos(titulos, d) {
  return (Array.isArray(titulos) ? titulos : [])
    .filter((t) => TITULOS_IMPORTANTES.includes(t?.ruta) && typeof leerRuta(d, t.ruta) === 'string')
    .map((t) => {
      const opciones = (t.opciones || []).slice(0, 2).map((o) => String(o || '').trim().slice(0, 120));
      return { ruta: t.ruta, opciones, recomendada: t.recomendada === 1 ? 1 : 0, elegida: Math.max(0, opciones.indexOf(leerRuta(d, t.ruta))), porque: String(t.porque || '').trim().slice(0, 240) };
    });
}

/** Pone el valor en la ruta («beneficios.titulo»). */
export function ponerRuta(d, ruta, valor) {
  const ks = ruta.split('.');
  const padre = ks.slice(0, -1).reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), d);
  if (!padre || typeof padre !== 'object' || typeof padre[ks.at(-1)] !== 'string') return false;
  padre[ks.at(-1)] = valor;
  return true;
}
