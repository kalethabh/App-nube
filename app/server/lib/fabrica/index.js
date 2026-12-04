// LA FÁBRICA (2026-12-04, AG-video-creativo; plan aprobado de AG-arquitecto en /arquitecto/fabrica-plan.md).
// Por cada producto: lee cómo van sus anuncios en Meta (solo lectura), su investigación y lo que ya se hizo, aplica SOLO
// las reglas del método de Juan Diego Libreros más las reglas de Kaleth, y entrega el plan de la semana con «Producir».
//
//   resumen()                              -> { productos: [{ id, nombre, foto, atendido, situacion, plan? }], reglas }
//   detalle(productoId, { escenario })     -> { diagnostico, plan, fabrica, campanasSugeridas }
//   armar(productoId, { escenario, pedido }) -> arma y guarda el plan de la semana (pedido: { tipo: 'horizontal', avatar })
//   reglas()                               -> { juanDiego, kaleth, ajustes, estilos }
import { listarProductos } from '../productos.js';
import { leerAjustes, reglasJD, describirReglasKaleth, ESTILOS_FABRICA } from './reglas.js';
import { leerProductoFabrica, anotar, recordarGanadores } from './datos.js';
import { juntarDatos, diagnosticar } from './diagnostico.js';
import { armarPlan } from './plan.js';
import { costoDe } from './costos.js';
import { campanasDeCuenta, sugerirCampanas } from './meta.js';

export function reglas() {
  const a = leerAjustes();
  return { juanDiego: reglasJD(), kaleth: describirReglasKaleth(a), ajustes: a, estilos: ESTILOS_FABRICA };
}

export function resumen() {
  const productos = listarProductos().map((p) => {
    const f = leerProductoFabrica(p.id);
    return {
      id: p.id,
      nombre: p.nombre,
      foto: p.foto || null,
      atendido: Boolean(f.campanas.length || f.sinCampanas || f.temporada),
      temporada: f.temporada,
      situacion: f.ultimoPlan?.situacion || null,
      situacionTexto: f.ultimoPlan?.situacionTexto || null,
      semana: f.ultimoPlan?.semana || null,
      recomendaciones: f.ultimoPlan?.recomendaciones?.length || 0,
      revision: f.ultimaRevision?.fecha || null,
    };
  });
  return { productos };
}

export async function detalle(productoId, { escenario = null } = {}) {
  const datos = await juntarDatos(productoId, { escenario });
  const diag = diagnosticar(datos, leerAjustes());
  if (!diag.bloqueo) recordarGanadores(productoId, diag.ganadores);
  let campanas = [];
  let sugeridas = [];
  if (datos.fabrica.cuenta) {
    try {
      campanas = await campanasDeCuenta(datos.fabrica.cuenta);
      sugeridas = sugerirCampanas(datos.producto.nombre, campanas);
    } catch (e) {
      campanas = [];
    }
  }
  return { diagnostico: diag, plan: datos.fabrica.ultimoPlan, fabrica: { ...datos.fabrica, ultimoPlan: undefined }, campanas, sugeridas, meta: { disponible: datos.meta.disponible, simulado: Boolean(datos.meta.simulado), anuncios: (datos.meta.anuncios || []).map(vistaAnuncio) } };
}

const vistaAnuncio = (a) => ({ id: a.id, nombre: a.nombre, campana: a.campana, dias: a.dias?.anuncio ?? null, frecuencia7: a.frecuencia7, fatiga: Boolean(a.fatiga), decision: a.decision?.tipo || null, nuevo: Boolean(a.nuevo), retencion3s: a.retencion3s ?? null, lectura: a.lectura ? { desde: a.lectura.desde, completa: Boolean(a.lectura.completa), cambio: a.lectura.cambio?.que || null } : null, problema: a.familias?.problema || null, v2: a.lectura?.v2 || null, v3: a.ventanas?.v3 || null, v5: a.ventanas?.v5 || null, v14: a.ventanas?.v14 || null });

export async function armar(productoId, { escenario = null, pedido = null } = {}) {
  const datos = await juntarDatos(productoId, { escenario });
  const a = leerAjustes();
  const diag = diagnosticar(datos, a);
  if (!diag.bloqueo) recordarGanadores(productoId, diag.ganadores);
  const plan = await armarPlan(diag, a, { costoDe, pedido });
  if (pedido?.tipo === 'horizontal' && pedido.avatar) plan.pedido = { tipo: 'horizontal', avatar: String(pedido.avatar).slice(0, 80) };
  // lo ya producido de la misma semana se conserva marcado
  const previas = leerProductoFabrica(productoId).producidas || {};
  for (const r of plan.recomendaciones) if (previas[r.id]) r.producida = previas[r.id];
  anotar(productoId, 'ultimoPlan', plan);
  return { plan, diagnostico: diag };
}
