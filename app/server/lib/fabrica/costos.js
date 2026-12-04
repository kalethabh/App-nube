// LA FÁBRICA · EL COSTO ESTIMADO de cada recomendación (para el plan y el tope semanal de K4). Es una estimación:
// el costo real lo muestra cada anuncio al aprobar su guion, y nada se cobra sin ese sí.
//
//   costoDe(rec)  -> { usd, fuente: 'motor' | 'tus-anuncios' | 'referencia' | 'imagenes' }
//     estático        el precio por imagen de Anuncios de imagen × la cantidad (0 con ChatGPT o Google Flow);
//                     escalar un estático ganador, además × los tamaños de su lote
//     escalar/reciclar el motor (produccion/estimar-costo.js) sobre el guion del anuncio de origen
//     más ganchos     el motor: lo que cuesta rehacer la toma 1 (imagen y clip) por cada gancho
//     nuevo / sketch  el promedio de lo que te costaron tus anuncios de ese estilo; sin ninguno, una referencia
import path from 'node:path';
import { TEMP } from '../rutas.js';
import { leerJSON, listar } from '../archivos.js';

const r2 = (n) => Math.round(n * 100) / 100;

/** Referencia por estilo (US$) cuando todavía no hay un anuncio tuyo de ese estilo: medida en anuncios de Aguaje. */
export const REFERENCIA_USD = {
  sketch: 4,
  'estilo-pixar': 4.5,
  'zack-d-films': 4.5,
  claymation: 4.4,
  crochet: 4.4,
  'estilo-lego': 4.5,
  'talking-object-pixar': 4,
  musical: 5,
  ugc: 3,
  podcast: 3.5,
  'realista-narrado': 4.5,
};

let memoHistorico = null;
async function historico() {
  if (memoHistorico && Date.now() - memoHistorico.t < 10 * 60000) return memoHistorico.v;
  const v = {};
  try {
    const { resumenDeGasto } = await import('../gasto.js');
    for (const slug of listar(TEMP)) {
      const b = leerJSON(path.join(TEMP, slug, 'app', 'brief.json'));
      if (!b?.estilo) continue;
      const c = leerJSON(path.join(TEMP, slug, 'app', 'conductor.json')) || leerJSON(path.join(TEMP, slug, 'conductor.json'));
      if (c?.modoPrueba) continue;
      const usd = Number(resumenDeGasto(path.join(TEMP, slug))?.dolares) || 0;
      if (usd <= 0) continue;
      (v[b.estilo] ||= []).push(usd);
    }
  } catch {
    /* sin historial */
  }
  const prom = Object.fromEntries(Object.entries(v).map(([k, l]) => [k, r2(l.reduce((s, x) => s + x, 0) / l.length)]));
  memoHistorico = { t: Date.now(), v: prom };
  return prom;
}

async function porImagen() {
  try {
    const { costoDeImagenAds } = await import('../costo-estimado.js');
    const c = await costoDeImagenAds();
    return c ? Number(c.dolaresPorImagen) || 0 : 0.1;
  } catch {
    return 0.1;
  }
}

async function deEstilo(estilo) {
  const h = await historico();
  if (h[estilo]) return { usd: h[estilo], fuente: 'tus-anuncios' };
  return { usd: REFERENCIA_USD[estilo] ?? 4, fuente: 'referencia' };
}

export async function costoDe(rec) {
  const n = Math.max(1, Number(rec.cantidad) || 1);
  if (rec.tipo === 'estatico') {
    // escalar un estático ganador cobra cada variación en los tamaños de SU lote (cuadrado, o cuadrado + vertical)
    let tamanos = 1;
    if (rec.accion === 'variar-estatico' && rec.origen) {
      try {
        const { leerBrief } = await import('../imagen-ads/lotes.js');
        const { carpetaDe } = await import('../imagen-ads/disco.js');
        tamanos = Math.max(1, (leerBrief(carpetaDe(rec.origen))?.formatos || ['1:1']).length);
      } catch {
        tamanos = 1;
      }
    }
    return { usd: r2((await porImagen()) * n * tamanos), fuente: 'imagenes' };
  }
  if (rec.origen && (rec.accion === 'escalar' || rec.accion === 'reciclar')) {
    try {
      const { costoDeUnaVariacion } = await import('../escalar-video.js');
      const c = rec.accion === 'escalar' ? await costoDeUnaVariacion(rec.origen) : null;
      if (c?.disponible && c.dolares > 0) return { usd: r2(c.dolares * n), fuente: 'motor' };
    } catch {
      /* sigue con el promedio */
    }
  }
  if (rec.origen && rec.accion === 'mas-ganchos') {
    try {
      const { costoDePiezas } = await import('../costo-estimado.js');
      const p = await costoDePiezas(rec.origen, { esperarMs: 4000 });
      const t1 = p?.['toma-1'];
      const usd = Number(t1?.conImagen?.dolares ?? (Number(t1?.clip?.dolares || 0) + Number(t1?.imagen?.dolares || 0))) || 0;
      if (usd > 0) return { usd: r2(usd * n), fuente: 'motor' };
    } catch {
      /* sigue con la referencia */
    }
    const e = await deEstilo(rec.estilo);
    return { usd: r2((e.usd / 4) * n), fuente: 'referencia' };
  }
  const e = await deEstilo(rec.estilo);
  return { usd: r2(e.usd * n), fuente: e.fuente };
}
