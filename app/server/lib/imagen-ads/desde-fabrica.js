// ESTÁTICOS DESDE LA FÁBRICA (2026-12-04, AG-imagenes; plan aprobado en /arquitecto/fabrica-plan.md, paso 3).
//
// La Fábrica recomienda estáticos (Foto casera en MOFU, oferta/precio/urgencia en BOFU). «Producir» los manda acá y
// NUNCA cobra: deja el lote listo para que tú lo arranques con su costo, como siempre.
//
//   estatico          un lote NUEVO de Anuncios de imagen (borrador): el agente desde la investigación del producto,
//                     con la etapa, el formato, el ángulo, el gancho y el avatar de la Fábrica en «Información
//                     adicional» (los lee la estrategia) y en brief.fabrica (la pantalla del lote los muestra). La
//                     pantalla del lote enseña «Arrancar ahora», que pide tu sí con el costo.
//   variar-estatico   «Escalar este ganador» (escalar.js) sobre tu estático marcado con «Me funciona»: abre su lote con
//                     la ventana de escalar lista (?escalar=V03&cantidad=N); ahí ves qué cambia y el costo, y confirmas.
//
//   ganadorEstatico(productoId)              -> { lote, v, pieza, titulo } el último estático ganador que se puede
//                                               escalar (marcado «Me funciona», de esta app, empezado, sin plantillas)
//   pedidoFabrica(rec)                        el texto para «Información adicional»
//   crearLoteDesdeFabrica(rec)                -> { lote, ir }  (borrador: no se paga nada)
//   producirEstatico(rec)                     -> { lote, ir, escalar? }  lo que usa lib/fabrica/producir.js
import { ErrorApp } from '../productos.js';
import { R, carpetaDe, guardarJSON, MAXIMO_VARIACIONES } from './disco.js';
import { crearLote, esLoteDeEstaApp, leerBrief, productosConFoto } from './lotes.js';
import { MAXIMO_ESCALAR, planEscalar } from './escalar.js';

const enc = encodeURIComponent;
const corto = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** El texto que lleva el lote: lo que decidió la Fábrica, para que la estrategia lo respete. */
export function pedidoFabrica(rec = {}) {
  const partes = [
    `Pedido de la Fábrica (${rec.etapa || 'sin etapa'}): ${corto(rec.formato, 160) || 'anuncio estático'}.`,
    rec.angulo ? `Ángulo de venta: ${corto(rec.angulo, 300)}.` : '',
    rec.gancho ? `Gancho: ${corto(rec.gancho, 300)}.` : '',
    rec.avatar ? `Avatar: ${corto(rec.avatar, 120)}.` : '',
    rec.porque ? `Por qué: ${corto(rec.porque, 300)}` : '',
  ];
  return partes.filter(Boolean).join(' ').slice(0, 1500);
}

/** Lo de la Fábrica que se guarda en el brief (la pantalla del lote lo muestra). */
const fabricaDelBrief = (rec) => ({
  id: String(rec.id || ''),
  etapa: rec.etapa || null,
  formato: corto(rec.formato, 160),
  angulo: corto(rec.angulo, 300),
  gancho: corto(rec.gancho, 300),
  avatar: corto(rec.avatar, 120) || null,
  regla: rec.regla || null,
  porque: corto(rec.porque, 300),
});

/** El último estático ganador del producto que se puede escalar, o null. */
export async function ganadorEstatico(productoId, deps = null) {
  const d = deps || (await depsReales());
  for (const x of d.listarFunciona({ tipo: 'imagen', productoId })) {
    const lote = x?.origen?.lote;
    const pieza = String(x?.origen?.pieza || '');
    const v = pieza.split('_')[0];
    if (!lote || !/^V\d{2,3}$/.test(v)) continue;
    try {
      if (!d.esLoteDeEstaApp(lote) || !d.leerConductor(lote)) continue;
      const carpeta = carpetaDe(lote);
      const brief = leerBrief(carpeta);
      if (!brief || brief.plantillas) continue;
      d.planEscalar(carpeta, brief, { v, cantidad: 1 }); // valida: imagen lista, plan armado
      return { lote, v, pieza, titulo: corto(x.titulo || brief.titulo, 160) };
    } catch {
      /* ese no se puede escalar: el siguiente */
    }
  }
  return null;
}

async function depsReales() {
  const f = await import('../funcionan.js');
  const c = await import('../conductor.js');
  return { listarFunciona: f.listar, leerConductor: c.leerConductor, esLoteDeEstaApp, planEscalar };
}

/** Un lote nuevo (borrador) desde una recomendación de la Fábrica. No cobra nada. */
export function crearLoteDesdeFabrica(rec = {}) {
  const p = productosConFoto().find((x) => x.id === rec.producto);
  if (!p) throw new ErrorApp(409, 'No encuentro ese producto con foto en esta app: revisa que tenga una foto en Productos.');
  const d = p.ultimoLote?.datos || {};
  const cantidad = Math.max(1, Math.min(MAXIMO_VARIACIONES, Math.round(Number(rec.cantidad) || 1)));
  const conInvestigacion = Boolean(p.investigacion);
  const { lote, brief } = crearLote({
    productoId: p.id,
    fotoProducto: p.fotoSugerida,
    datos: { nombre: p.nombre, publico: d.publico || '', pais: d.pais || p.investigacion?.pais || 'Colombia', idioma: 'es', adicional: pedidoFabrica(rec) },
    cantidad,
    formatos: ['1:1'], // el costo que mostró la Fábrica es por imagen cuadrada
    modo: 'nuevos',
    intencion: 'explorar_ideas',
    // el agente trabaja desde la investigación (la Fábrica no arranca sin ella, K8); si no estuviera, «Desde 0»
    ...(conInvestigacion ? { agente: 'variaciones', rapido: false } : { desde0: true, rapido: false }),
  });
  brief.fabrica = fabricaDelBrief(rec);
  guardarJSON(R.brief(carpetaDe(lote)), brief);
  return { lote, ir: `/imagenes/${enc(lote)}` };
}

/** Lo que hace «Producir» de la Fábrica con una recomendación de estático. */
export async function producirEstatico(rec = {}, deps = null) {
  if (rec.tipo !== 'estatico') throw new ErrorApp(400, 'Esa recomendación no es un estático.');
  if (rec.accion === 'variar-estatico') {
    const n = Math.max(1, Math.min(MAXIMO_ESCALAR, Math.round(Number(rec.cantidad) || 1)));
    const g = rec.origen && rec.origenV ? { lote: rec.origen, v: rec.origenV } : null;
    let vale = false;
    if (g) {
      try {
        const dd = deps || (await depsReales());
        if (dd.esLoteDeEstaApp(g.lote) && dd.leerConductor(g.lote)) {
          const carpeta = carpetaDe(g.lote);
          dd.planEscalar(carpeta, leerBrief(carpeta), { v: g.v, cantidad: n });
          vale = true;
        }
      } catch {
        vale = false;
      }
    }
    // el ganador ya no se puede escalar (lo borraste, está creándose…): un lote nuevo con lo mismo
    if (vale) return { lote: g.lote, escalar: g.v, ir: `/imagenes/${enc(g.lote)}?${new URLSearchParams({ escalar: g.v, cantidad: String(n), fabrica: String(rec.id || '') })}` };
  }
  return crearLoteDesdeFabrica(rec);
}
