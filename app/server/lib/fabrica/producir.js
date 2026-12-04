// LA FÁBRICA · «PRODUCIR»: convierte recomendaciones del plan en anuncios, reutilizando lo que ya existe. Nunca cobra:
// cada anuncio arranca escribiendo su guion (con tu cuenta de Claude o ChatGPT) y después pide tu sí con su costo,
// como siempre. Y antes de crear nada, la Fábrica pide tu sí con el costo estimado de lo que elegiste
// (`confirmo: true` + `costoVisto`, como la huella del «Dale» de la Oficina).
//
//   nuevo        crearAnuncio (Nuevo anuncio) con el estilo, el ángulo, el gancho y el avatar en el pedido
//   sketch       crearSketch (Sketch de comedia) con las mismas indicaciones
//   escalar      escalarAnuncio (Escalar este video ganador) sobre el anuncio de origen
//   mas-ganchos  pedirGanchos (Más ganchos) sobre el anuncio de origen
//   reciclar     editarAnuncio (Editar este anuncio) con OTRO estilo: el mismo guion re-envasado (G1, G2)
//   estatico     un lote nuevo de Anuncios de imagen (borrador, lib/imagen-ads/desde-fabrica.js): se arranca en su
//                pantalla con «Arrancar ahora», que pide tu sí con el costo
//   variar-estatico  «Escalar este ganador» sobre tu estático que ya funciona (G1): abre su lote con la ventana lista
// Si el estilo pide ajustes que la Fábrica no sabe (p. ej. el fondo de Zack D Films), abre Nuevo anuncio con todo lo
// demás listo, para que los completes; tampoco cobra.
//
//   producir(plan, ids, { confirmo, costoVisto }, deps) -> { hechos: [{ id, slug?, slugs?, ir?, error? }], total }
import { ErrorApp } from '../productos.js';
import { anotar, leerProductoFabrica } from './datos.js';

const r2 = (n) => Math.round(n * 100) / 100;

/** El pedido que lleva el guion: lo que la Fábrica decidió, en una línea que la IA respeta. */
export function pedidoDe(r) {
  const partes = [`Fábrica (${r.etapa}, ${r.formato})`, r.angulo ? `Ángulo: ${r.angulo}` : '', r.gancho ? `Gancho: ${r.gancho}` : '', r.avatar ? `Avatar: ${r.avatar}` : '', r.formato === 'Demostración' ? 'Con el producto en mano' : '', r.nota || ''];
  return partes.filter(Boolean).join('. ').replace(/\s+/g, ' ').slice(0, 600);
}

const enc = encodeURIComponent;
const irNuevo = (r) => `/nuevo?${new URLSearchParams({ producto: r.producto, estilo: r.estilo, pedido: pedidoDe(r) })}`;

async function depsReales() {
  const an = await import('../anuncios-nuevos.js');
  const g = await import('../ganchos.js');
  const sk = await import('../sketch.js');
  const img = await import('../imagen-ads/desde-fabrica.js');
  return {
    estatico: img.producirEstatico,
    crearAnuncio: an.crearAnuncio,
    obligatorios: an.AJUSTES_OBLIGATORIOS,
    escalarAnuncio: an.escalarAnuncio,
    editarAnuncio: an.editarAnuncio,
    pedirGanchos: g.pedirGanchos,
    crearSketch: sk.crearSketch,
  };
}

async function una(r, d) {
  switch (r.accion) {
    case 'nuevo': {
      if ((d.obligatorios(r.estilo) || []).length) return { ir: irNuevo(r), completar: true };
      return { slug: d.crearAnuncio({ productoId: r.producto, estilo: r.estilo, pedido: pedidoDe(r) }).slug };
    }
    case 'sketch':
      return { slug: d.crearSketch({ productoId: r.producto, indicaciones: pedidoDe(r) }).slug };
    case 'escalar':
      return { slugs: d.escalarAnuncio(r.origen, { cuantos: r.cantidad || 1 }).slugs };
    case 'mas-ganchos':
      d.pedirGanchos(r.origen, { cuantos: Math.max(2, r.cantidad || 2) });
      return { slug: r.origen, ir: `/anuncio/${enc(r.origen)}` };
    case 'reciclar': {
      const pedido = `Recicla este guion ganador en formato ${r.estiloNombre}: el mismo mensaje, la misma problemática y el mismo ángulo, re-envasado en otro formato. ${pedidoDe(r)}`;
      return { slug: (await d.editarAnuncio(r.origen, { pedido, estilo: r.estilo, detener: false })).slug };
    }
    case 'estatico':
    case 'variar-estatico':
      return d.estatico(r);
    default:
      throw new ErrorApp(400, 'No sé producir esa recomendación.');
  }
}

/**
 * Produce las recomendaciones `ids` del último plan del producto. Sin `confirmo` (o si el costo cambió), no crea nada y
 * responde 428 con el costo, para que la pantalla pida el sí.
 */
export async function producir(productoId, ids, { confirmo = false, costoVisto = null } = {}, deps = null) {
  const fab = leerProductoFabrica(productoId);
  const plan = fab.ultimoPlan;
  if (!plan?.recomendaciones?.length) throw new ErrorApp(409, 'Este producto todavía no tiene plan. Ármalo primero.');
  const pedidas = (Array.isArray(ids) && ids.length ? ids : plan.recomendaciones.filter((r) => !r.fueraDeTope).map((r) => r.id)).map(String);
  const elegidas = plan.recomendaciones.filter((r) => pedidas.includes(r.id));
  if (!elegidas.length) throw new ErrorApp(404, 'No encuentro esas recomendaciones en el plan de esta semana.');
  const yaHechas = elegidas.filter((r) => fab.producidas?.[r.id]);
  const porHacer = elegidas.filter((r) => !fab.producidas?.[r.id]);
  if (!porHacer.length) throw new ErrorApp(409, yaHechas.length === 1 ? 'Esa recomendación ya se mandó a producir.' : 'Esas recomendaciones ya se mandaron a producir.');
  const total = r2(porHacer.reduce((s, r) => s + (Number(r.costo?.usd) || 0), 0));
  if (confirmo !== true || Number(costoVisto) !== total) {
    throw new ErrorApp(428, `Esto cuesta unos US$${total}. Los anuncios nuevos te piden el sí otra vez al aprobar su guion; «Más ganchos» se produce directo con este sí; los lotes de imagen se arrancan con su costo en su pantalla. Confirma para crearlos.`, { costo: total, cuantas: porHacer.length });
  }
  const d = deps || (await depsReales());
  const hechos = [];
  const producidas = { ...(fab.producidas || {}) };
  for (const r of porHacer) {
    try {
      const res = await una(r, d);
      hechos.push({ id: r.id, ...res });
      // (un estático queda hecho con su lote; escalar un ganador solo abre la ventana, no se marca)
      if (res.slug || res.slugs || (res.lote && !res.escalar)) producidas[r.id] = { fecha: new Date().toISOString(), accion: r.accion, origen: r.origen || null, ...res };
    } catch (e) {
      hechos.push({ id: r.id, error: e?.status ? e.message : 'No se pudo crear. Vuelve a intentar.' });
    }
  }
  anotar(productoId, 'producidas', producidas);
  return { hechos, total, yaHechas: yaHechas.map((r) => r.id) };
}
