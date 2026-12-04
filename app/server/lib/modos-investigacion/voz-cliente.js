// EL MODO «VOZ DEL CLIENTE» (2026-12-04, AG-investigacion): el dolor y el deseo masivo (cuántas personas lo dicen y qué
// tan fuerte), el ranking de dolores, deseos y objeciones agrupados por tema, el mapa de lenguaje (palabras exactas,
// el «antes» y el «después», emociones, jerga por país y palabras que NO usan) y las frases textuales con su link.
// La IA lo escribe en resultado.json → "voz"; la app comprueba que cada cita tenga su link (y que los de Reddit, Amazon,
// YouTube y TikTok estén en lo leído con Apify cuando esa fuente se leyó), y después le sella la fecha y los votos o
// likes reales y marca como hipótesis lo de hace más de 2 años.
//
//   erroresVoz(r, voz)     lo que falta o está mal (para que la IA lo corrija)
//   sellarVoz(r, voz)      el resultado con fechas y likes reales, hipótesis marcadas y listas ordenadas
//   intensidadDe(x)        1 a 10 (acepta «alta», «media», «baja» de los resultados de antes)
//   puntaje(x)             frecuencia × intensidad, lo que ordena el ranking
import { datoDeVoz, fuenteDeUrl, NOMBRES } from '../apify-fuentes.js';

export const LISTAS = [
  ['dolores', 'Dolores'],
  ['deseos', 'Deseos'],
  ['objeciones', 'Objeciones'],
  ['ya_probo', 'Lo que ya probó'],
];
const MIN = { dolores: 3, deseos: 2, objeciones: 1 };
const CON_TEMA = ['dolores', 'deseos', 'objeciones'];
const MESES_HIPOTESIS = 24;
const CITAS_MASIVO = 3;

const txt = (x) => (typeof x === 'string' ? x.trim() : '');
const esUrl = (u) => /^https?:\/\/\S+$/i.test(txt(u));
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(txt(f)) && Number.isFinite(Date.parse(f));
const citasDe = (x) => (Array.isArray(x?.citas) ? x.citas : []);
const arr = (x) => (Array.isArray(x) ? x : []);

/** La intensidad de 1 a 10 (los resultados de antes la traían como «alta», «media» o «baja»). */
export function intensidadDe(x) {
  const v = x?.intensidad;
  const n = Math.round(Number(v));
  if (Number.isFinite(n) && n >= 1 && n <= 10) return n;
  return { alta: 8, media: 5, baja: 2 }[String(v || '').toLowerCase()] || null;
}
/** Frecuencia × intensidad (sin intensidad, cuenta como 5). */
export const puntaje = (x) => (Number(x?.menciones) || 0) * (intensidadDe(x) || 5);

/** Todas las citas del resultado, con dónde están (para los mensajes). */
export function todasLasCitas(v) {
  const out = [];
  const una = (d, c) => c && typeof c === 'object' && out.push([d, c]);
  for (const k of ['dolor_masivo', 'deseo_masivo']) citasDe(v?.[k]).forEach((c, i) => una(`voz.${k}.citas[${i}]`, c));
  for (const [k] of LISTAS) arr(v?.[k]).forEach((x, i) => citasDe(x).forEach((c, j) => una(`voz.${k}[${i}].citas[${j}]`, c)));
  arr(v?.lenguaje).forEach((x, i) => una(`voz.lenguaje[${i}].ejemplo`, x?.ejemplo));
  for (const k of ['antes', 'despues']) arr(v?.antes_despues?.[k]).forEach((x, i) => una(`voz.antes_despues.${k}[${i}].ejemplo`, x?.ejemplo));
  arr(v?.emociones).forEach((x, i) => una(`voz.emociones[${i}].ejemplo`, x?.ejemplo));
  arr(v?.jerga).forEach((x, i) => una(`voz.jerga[${i}].ejemplo`, x?.ejemplo));
  return out;
}

/** Las fuentes que sí se leyeron con Apify en esta corrida (sus links tienen que estar en lo leído). */
const leidas = (voz) => {
  if (!voz?.hilos?.length) return new Set();
  if (!voz.fuentes) return new Set(['reddit']); // la voz de antes: solo Reddit
  return new Set(Object.entries(voz.fuentes).filter(([, x]) => x?.estado === 'ok').map(([f]) => f));
};

export function erroresVoz(r, voz = null) {
  const e = [];
  const v = r?.voz;
  if (!v || typeof v !== 'object') return ['Falta "voz" (dolor_masivo, deseo_masivo, dolores, deseos, objeciones, ya_probo, lenguaje, antes_despues, emociones, jerga, no_usan).'];
  for (const k of ['dolor_masivo', 'deseo_masivo']) {
    if (!txt(v[k]?.texto)) e.push(`Falta "voz.${k}.texto" (en una frase, con las palabras de la gente).`);
    else {
      if (!(Number(v[k].menciones) > 0)) e.push(`"voz.${k}.menciones": cuántas personas distintas lo dicen en lo leído (un número).`);
      if (!intensidadDe(v[k])) e.push(`"voz.${k}.intensidad": qué tan fuerte lo dicen, de 1 a 10.`);
      if (citasDe(v[k]).length < CITAS_MASIVO) e.push(`"voz.${k}" lleva ${CITAS_MASIVO} frases reales en "citas" (frase, fuente, fecha).`);
    }
  }
  for (const [k, n] of Object.entries(MIN)) {
    const l = arr(v[k]).filter((x) => txt(x?.texto));
    if (l.length < n) e.push(`"voz.${k}" lleva al menos ${n}, cada uno con "texto", "tema", "menciones", "intensidad" (1 a 10) y sus "citas".`);
  }
  for (const [k] of LISTAS)
    arr(v[k]).forEach((x, i) => {
      if (!txt(x?.texto)) return;
      if (!citasDe(x).length) e.push(`"voz.${k}[${i}]" («${txt(x.texto).slice(0, 60)}») no trae citas: pon al menos una real o quítalo.`);
      if (CON_TEMA.includes(k) && !txt(x.tema)) e.push(`"voz.${k}[${i}].tema": el tema que lo agrupa (ej. «Cómo se ve», «Dinero», «Confianza»).`);
      if (CON_TEMA.includes(k) && !intensidadDe(x)) e.push(`"voz.${k}[${i}].intensidad": de 1 a 10.`);
    });
  const lenguaje = arr(v.lenguaje).filter((x) => txt(x?.palabra));
  if (lenguaje.length < 8) e.push('"voz.lenguaje" lleva al menos 8 palabras o expresiones exactas de la gente, cada una con "menciones", "significado" y un "ejemplo" real (frase, fuente, fecha).');
  const ad = v.antes_despues || {};
  if (arr(ad.antes).filter((x) => txt(x?.expresion)).length < 2 || arr(ad.despues).filter((x) => txt(x?.expresion)).length < 2) e.push('"voz.antes_despues" lleva "antes" y "despues": al menos 2 expresiones cada uno, como la gente describe su vida con el problema y cómo quiere verse o sentirse.');
  if (arr(v.emociones).filter((x) => txt(x?.emocion)).length < 2) e.push('"voz.emociones" lleva al menos 2 emociones con sus "menciones" (vergüenza, frustración, miedo…).');
  if (arr(v.no_usan).filter((x) => txt(x?.palabra)).length < 3) e.push('"voz.no_usan" lleva al menos 3 palabras de marca que la gente NO usa, con lo que dice en su lugar ("dicen").');
  const citas = todasLasCitas(v);
  const sinFuente = citas.filter(([, c]) => !txt(c?.frase) || !esUrl(c?.fuente));
  if (sinFuente.length) e.push(`Estas citas no traen "frase" o un link en "fuente": ${sinFuente.slice(0, 6).map(([d]) => d).join(', ')}. Sin link no es cita.`);
  const sinFecha = citas.filter(([, c]) => esUrl(c?.fuente) && !esFecha(c?.fecha));
  if (sinFecha.length) e.push(`Estas citas no traen "fecha" AAAA-MM-DD (la de la publicación): ${sinFecha.slice(0, 6).map(([d]) => d).join(', ')}. Si no la sabes, búscala o quita la cita.`);
  const conApify = leidas(voz);
  if (conApify.size) {
    const inventadas = citas.filter(([, c]) => conApify.has(fuenteDeUrl(c?.fuente)) && !datoDeVoz(voz, c.fuente));
    if (inventadas.length) e.push(`Estas citas traen un link de ${[...conApify].map((f) => NOMBRES[f]).join(', ')} que no está en lo leído (voz.md): ${inventadas.slice(0, 6).map(([d]) => d).join(', ')}. Copia el link exacto de voz.md.`);
    const deLoLeido = citas.filter(([, c]) => datoDeVoz(voz, c?.fuente)).length;
    const minimo = Math.min(5, voz.hilos.length);
    if (deLoLeido < minimo) e.push(`Saca al menos ${minimo} citas de lo leído con Apify (voz.md), con su link exacto.`);
  }
  return e;
}

const mesesDesde = (fecha, hoy) => {
  const t = Date.parse(fecha);
  return Number.isFinite(t) ? (hoy - t) / (30.44 * 24 * 3600 * 1000) : null;
};

/** La app manda en las fechas y los likes: salen de lo leído con Apify; lo viejo o sin fecha queda como hipótesis. */
export function sellarVoz(r, voz = null, { hoy = Date.now() } = {}) {
  if (!r?.voz) return r;
  const porFuente = {};
  let total = 0;
  const sellar = (c) => {
    if (!c || typeof c !== 'object') return c;
    total++;
    const d = datoDeVoz(voz, c.fuente);
    const out = { ...c };
    // los votos y likes solo los pone la app (de lo leído con Apify); los que escribió la IA no se muestran
    for (const k of ['votos', 'likes', 'origen', 'red', 'fechaAprox', 'estrellas']) delete out[k];
    const red = fuenteDeUrl(out.fuente);
    if (red) out.red = red;
    if (d) {
      porFuente[d.fuente] = (porFuente[d.fuente] || 0) + 1;
      Object.assign(out, { fuente: d.url, fecha: d.fecha, origen: `${d.fuente}-apify`, red: d.fuente }, Number.isInteger(d.votos) ? { votos: d.votos } : {}, d.fechaAprox ? { fechaAprox: true } : {}, d.estrellas ? { estrellas: d.estrellas } : {});
    }
    const m = mesesDesde(out.fecha, hoy);
    // sin fecha legible no se sabe si es de hace 2 años: cuenta como hipótesis
    out.hipotesis = m == null || m > MESES_HIPOTESIS;
    return out;
  };
  const item = (x) => (x && typeof x === 'object' ? { ...x, ...(intensidadDe(x) ? { intensidad: intensidadDe(x) } : {}), citas: citasDe(x).map(sellar) } : x);
  const conEjemplo = (x) => (x?.ejemplo && typeof x.ejemplo === 'object' ? { ...x, ejemplo: sellar(x.ejemplo) } : x);
  const porMenciones = (a, b) => (Number(b?.menciones) || 0) - (Number(a?.menciones) || 0);
  const v = { ...r.voz };
  for (const k of ['dolor_masivo', 'deseo_masivo']) if (v[k]) v[k] = item(v[k]);
  for (const [k] of LISTAS) if (Array.isArray(v[k])) v[k] = v[k].map(item).sort((a, b) => puntaje(b) - puntaje(a));
  if (Array.isArray(v.lenguaje)) v.lenguaje = v.lenguaje.map(conEjemplo).sort(porMenciones);
  if (v.antes_despues && typeof v.antes_despues === 'object') v.antes_despues = { antes: arr(v.antes_despues.antes).map(conEjemplo).sort(porMenciones), despues: arr(v.antes_despues.despues).map(conEjemplo).sort(porMenciones) };
  if (Array.isArray(v.emociones)) v.emociones = v.emociones.map(conEjemplo).sort(porMenciones);
  if (Array.isArray(v.jerga)) v.jerga = v.jerga.map(conEjemplo);
  const apify = Object.values(porFuente).reduce((s, n) => s + n, 0);
  v.citas = { total, apify, por_fuente: porFuente, reddit_apify: porFuente.reddit || 0 };
  return { ...r, voz: v };
}

/** Las frases textuales (sin repetir), de la más votada a la menos, para la lista «Frases reales». */
export function frasesDe(v) {
  const vistas = new Map();
  for (const [, c] of todasLasCitas(v)) {
    const k = `${txt(c?.frase).toLowerCase()}|${txt(c?.fuente)}`;
    if (txt(c?.frase) && !vistas.has(k)) vistas.set(k, c);
  }
  return [...vistas.values()].sort((a, b) => Number(Boolean(a.hipotesis)) - Number(Boolean(b.hipotesis)) || (b.votos ?? -1) - (a.votos ?? -1));
}
