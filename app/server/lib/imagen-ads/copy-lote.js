// LOS TÍTULOS DEL LOTE SALEN DEL CEREBRO DE COPY (2026-12-02, encargo E de AG-imagenes; el cerebro es de AG-copy,
// lib/copy). Antes de armar las piezas, la app le pasa al cerebro el producto, la oferta x3 y los hallazgos de la
// investigación (con su id, fuente y fecha) y guarda en el brief las opciones que pasaron el detector:
//
//   brief.copy = { opciones: [{ id, titulo, subtitulo, angulo, respaldo: { hallazgos, explicacion }, instruccion_visual }],
//                  mecanismo, bloque_oferta, fecha }
//              | { opciones: [], faltan: [...], errores: [...] }   (sin investigación o sin precio: se avisa y el lote
//                                                                   usa sus titulares de siempre; nada se inventa)
//
// En modo prueba el cerebro no llama a ninguna IA (simularCopy). Nunca cobra.
//
//   entradaCopyDelLote(brief) -> la entrada del contrato de copy (destino 'imagen')
//   pedirCopyDelLote(carpeta, brief, lote, { escribir }) -> brief.copy (y lo guarda en el brief)
import { leerFicha } from '../productos.js';
import { evidenciaDe } from '../investigacion.js';
import { contextoCreativo } from './angulo-producto.js';
import { R, guardarJSON } from './disco.js';

const corto = (t, n = 200) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** El precio del bloque de oferta («Tratamiento completo x3 $189.900» → «$189.900»), o ''. */
export function precioDeOferta(oferta) {
  const m = /\$\s?[\d.,]{3,}/.exec(String(oferta || ''));
  return m ? m[0].replace(/\s+/g, '') : '';
}

/** La entrada del cerebro de copy con lo que sabe el lote: producto, oferta, país e investigación. */
export function entradaCopyDelLote(brief, { cantidad = null } = {}) {
  const ficha = (brief?.productoId && leerFicha(brief.productoId)) || {};
  let cc = {};
  try {
    cc = (brief?.productoId && contextoCreativo(brief.productoId)) || {};
  } catch {
    cc = {};
  }
  const ev = brief?.productoId ? evidenciaDe(brief.productoId) : null;
  const n = Number(cantidad || brief?.cantidad) || 5;
  return {
    destino: 'imagen',
    cantidad: Math.min(12, Math.max(1, n)),
    pais: corto(brief?.datos?.pais || ficha.pais || 'Colombia', 60),
    producto: {
      nombre: corto(brief?.datos?.nombre || ficha.nombre, 80),
      que_es: corto(ficha.queEs, 300),
      zona: corto((brief?.venta?.cuerpo?.zonas || []).join(' y '), 80),
      resultado: corto(brief?.venta?.cuerpo?.resultado || (cc.resultados || [])[0] || cc.deseo || '', 200),
      mecanismo: '',
      tiempo: corto(brief?.venta?.tiempo || (cc.tiempos || [])[0]?.cuando || '', 80),
      dosis: corto(ficha.comoSeUsa, 200),
    },
    oferta: { precio: precioDeOferta(brief?.venta?.oferta || ficha.oferta), unidades: 3, texto: corto(brief?.venta?.oferta, 120), sellos: brief?.venta?.sellos || [] },
    investigacion: { hallazgos: ev?.hallazgos || [] },
  };
}

/**
 * Le pide los títulos al cerebro de copy y los deja en brief.copy (se guarda el brief). Si ya los tiene, no vuelve a
 * pedirlos. `escribir` es para las pruebas (por defecto, escribirCopy de lib/copy).
 */
export async function pedirCopyDelLote(carpeta, brief, lote, { escribir = null } = {}) {
  if (Array.isArray(brief?.copy?.opciones) && brief.copy.opciones.length) return brief.copy;
  const escribirCopy = escribir || (await import('../copy/index.js')).escribirCopy;
  let r;
  try {
    r = await escribirCopy({ entrada: entradaCopyDelLote(brief), lote, rel: 'app/copy' });
  } catch (e) {
    r = { ok: false, errores: [String(e?.message || e)] };
  }
  const ops = r?.ok && Array.isArray(r.salida?.opciones) ? r.salida.opciones : [];
  brief.copy = ops.length
    ? {
        opciones: ops.map((o) => ({ id: o.id, titulo: corto(o.titulo, 90), subtitulo: corto(o.subtitulo, 160), angulo: o.angulo || '', respaldo: o.respaldo || null, instruccion_visual: o.instruccion_visual || null })),
        mecanismo: corto(r.salida.mecanismo, 300),
        bloque_oferta: r.salida.bloque_oferta || null,
        ...(r.avisos?.length ? { avisos: r.avisos.slice(0, 6) } : {}),
        fecha: new Date().toISOString(),
      }
    : { opciones: [], faltan: r?.faltan || [], errores: (r?.errores || []).slice(0, 6), fecha: new Date().toISOString() };
  guardarJSON(R.brief(carpeta), brief);
  return brief.copy;
}

/**
 * (chat de imágenes, «solo títulos») n títulos nuevos del cerebro de copy que no repitan los `usados`.
 * -> { titulos: [{ titulo, base }], faltan?, errores? }
 */
export async function titulosDelCerebro(carpeta, brief, lote, n, usados = [], { escribir = null } = {}) {
  const escribirCopy = escribir || (await import('../copy/index.js')).escribirCopy;
  const vistos = new Set(usados.map((t) => corto(t).toLowerCase()));
  let r;
  try {
    r = await escribirCopy({ entrada: entradaCopyDelLote(brief, { cantidad: Math.min(12, n + vistos.size + 2) }), lote, rel: 'app/copy-chat' });
  } catch (e) {
    r = { ok: false, errores: [String(e?.message || e)] };
  }
  if (!r?.ok) return { titulos: [], faltan: r?.faltan || [], errores: r?.errores || [] };
  const titulos = [];
  for (const o of r.salida?.opciones || []) {
    const t = corto(o?.titulo, 90);
    if (!t || vistos.has(t.toLowerCase())) continue;
    vistos.add(t.toLowerCase());
    const h = Array.isArray(o?.respaldo?.hallazgos) ? o.respaldo.hallazgos.join(', ') : '';
    titulos.push({ titulo: t, base: `cerebro de copy${h ? ` · hallazgos ${h}` : ''}` });
    if (titulos.length >= n) break;
  }
  return { titulos };
}
