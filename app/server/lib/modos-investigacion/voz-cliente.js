// EL MODO «VOZ DEL CLIENTE» (2026-12-04, AG-investigacion): los dolores y deseos que más se repiten, el dolor masivo y el
// deseo masivo, las objeciones y las palabras exactas con que la gente cuenta su problema. La IA lo escribe en
// resultado.json → "voz"; la app comprueba que cada cita tenga su link (y que los de Reddit estén en lo leído con Apify),
// y después le sella la fecha y los votos reales y marca como hipótesis lo de hace más de 2 años.
//
//   erroresVoz(r, voz)     lo que falta o está mal (para que la IA lo corrija)
//   sellarVoz(r, voz)      el resultado con fechas y votos reales, hipótesis marcadas y listas ordenadas por menciones
import { datoDeUrl } from '../apify-reddit.js';

export const LISTAS = [
  ['dolores', 'Dolores'],
  ['deseos', 'Deseos'],
  ['objeciones', 'Objeciones'],
  ['ya_probo', 'Lo que ya probó'],
];
const MIN = { dolores: 3, deseos: 2 };
const MESES_HIPOTESIS = 24;

const txt = (x) => (typeof x === 'string' ? x.trim() : '');
const esUrl = (u) => /^https?:\/\/\S+$/i.test(txt(u));
// cualquier link de Reddit (www., old., m., new., np. o redd.it): si hay voz leída, tiene que estar ahí
const deReddit = (u) => /^https?:\/\/(([a-z0-9-]+\.)*reddit\.com|redd\.it)\//i.test(txt(u));
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(txt(f)) && Number.isFinite(Date.parse(f));
const citasDe = (x) => (Array.isArray(x?.citas) ? x.citas : []);

/** Todas las citas del resultado, con dónde están (para los mensajes). */
function todasLasCitas(v) {
  const out = [];
  for (const k of ['dolor_masivo', 'deseo_masivo']) citasDe(v?.[k]).forEach((c, i) => out.push([`voz.${k}.citas[${i}]`, c]));
  for (const [k] of LISTAS) (Array.isArray(v?.[k]) ? v[k] : []).forEach((x, i) => citasDe(x).forEach((c, j) => out.push([`voz.${k}[${i}].citas[${j}]`, c])));
  (Array.isArray(v?.lenguaje) ? v.lenguaje : []).forEach((x, i) => {
    if (x?.ejemplo && typeof x.ejemplo === 'object') out.push([`voz.lenguaje[${i}].ejemplo`, x.ejemplo]);
  });
  return out;
}

export function erroresVoz(r, voz = null) {
  const e = [];
  const v = r?.voz;
  if (!v || typeof v !== 'object') return ['Falta "voz" (dolor_masivo, deseo_masivo, dolores, deseos, objeciones, ya_probo, lenguaje).'];
  for (const k of ['dolor_masivo', 'deseo_masivo']) {
    if (!txt(v[k]?.texto)) e.push(`Falta "voz.${k}.texto" (en una frase, con las palabras de la gente).`);
    else if (!citasDe(v[k]).length) e.push(`"voz.${k}" lleva al menos una cita real en "citas" (frase, fuente, fecha).`);
  }
  for (const [k, n] of Object.entries(MIN)) {
    const l = Array.isArray(v[k]) ? v[k].filter((x) => txt(x?.texto)) : [];
    if (l.length < n) e.push(`"voz.${k}" lleva al menos ${n}, cada uno con "texto", "menciones" y sus "citas".`);
  }
  for (const [k] of LISTAS) (Array.isArray(v[k]) ? v[k] : []).forEach((x, i) => {
    if (txt(x?.texto) && !citasDe(x).length) e.push(`"voz.${k}[${i}]" («${txt(x.texto).slice(0, 60)}») no trae citas: pon al menos una real o quítalo.`);
  });
  const lenguaje = Array.isArray(v.lenguaje) ? v.lenguaje.filter((x) => txt(x?.palabra)) : [];
  if (lenguaje.length < 5) e.push('"voz.lenguaje" lleva al menos 5 palabras o expresiones de la gente, cada una con "significado" y un "ejemplo" real (frase, fuente, fecha).');
  const citas = todasLasCitas(v);
  const sinFuente = citas.filter(([, c]) => !txt(c?.frase) || !esUrl(c?.fuente));
  if (sinFuente.length) e.push(`Estas citas no traen "frase" o un link en "fuente": ${sinFuente.slice(0, 6).map(([d]) => d).join(', ')}. Sin link no es cita.`);
  const sinFecha = citas.filter(([, c]) => esUrl(c?.fuente) && !esFecha(c?.fecha));
  if (sinFecha.length) e.push(`Estas citas no traen "fecha" AAAA-MM-DD (la de la publicación): ${sinFecha.slice(0, 6).map(([d]) => d).join(', ')}. Si no la sabes, búscala o quita la cita.`);
  if (voz?.hilos?.length) {
    const inventadas = citas.filter(([, c]) => deReddit(c?.fuente) && !datoDeUrl(voz, c.fuente));
    if (inventadas.length) e.push(`Estas citas traen un link de Reddit que no está en lo leído (voz.md): ${inventadas.slice(0, 6).map(([d]) => d).join(', ')}. Copia el link exacto de voz.md.`);
    const leidas = citas.filter(([, c]) => datoDeUrl(voz, c?.fuente)).length;
    const minimo = Math.min(5, voz.hilos.length);
    if (leidas < minimo) e.push(`Saca al menos ${minimo} citas de la voz de Reddit leída (voz.md), con su link exacto.`);
  }
  return e;
}

const mesesDesde = (fecha, hoy) => {
  const t = Date.parse(fecha);
  return Number.isFinite(t) ? (hoy - t) / (30.44 * 24 * 3600 * 1000) : null;
};

/** La app manda en las fechas y los votos: los de Reddit salen de lo leído; lo viejo queda como hipótesis. */
export function sellarVoz(r, voz = null, { hoy = Date.now() } = {}) {
  if (!r?.voz) return r;
  let deApify = 0;
  let total = 0;
  const sellar = (c) => {
    if (!c || typeof c !== 'object') return c;
    total++;
    const d = datoDeUrl(voz, c.fuente);
    const out = { ...c };
    // los votos solo los pone la app (de lo leído con Apify); los que escribió la IA no se muestran
    delete out.votos;
    delete out.origen;
    if (d) {
      deApify++;
      Object.assign(out, { fuente: d.url, fecha: d.fecha, origen: 'reddit-apify' }, Number.isInteger(d.votos) ? { votos: d.votos } : {});
    }
    const m = mesesDesde(out.fecha, hoy);
    // sin fecha legible no se sabe si es de hace 2 años: cuenta como hipótesis
    out.hipotesis = m == null || m > MESES_HIPOTESIS;
    return out;
  };
  const item = (x) => (x && typeof x === 'object' ? { ...x, citas: citasDe(x).map(sellar) } : x);
  const porMenciones = (a, b) => (Number(b?.menciones) || 0) - (Number(a?.menciones) || 0);
  const v = { ...r.voz };
  for (const k of ['dolor_masivo', 'deseo_masivo']) if (v[k]) v[k] = item(v[k]);
  for (const [k] of LISTAS) if (Array.isArray(v[k])) v[k] = v[k].map(item).sort(porMenciones);
  if (Array.isArray(v.lenguaje)) v.lenguaje = v.lenguaje.map((x) => (x?.ejemplo && typeof x.ejemplo === 'object' ? { ...x, ejemplo: sellar(x.ejemplo) } : x)).sort(porMenciones);
  v.citas = { total, reddit_apify: deApify };
  return { ...r, voz: v };
}
