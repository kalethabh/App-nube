// LA FÁBRICA · LO QUE LEE DE META (solo lectura, nunca escribe en Meta).
//
// La lectura la hace AG-sep: `resumenParaFabrica()` de lib/sep-ventanas.js (rama ag/sep/datos-fabrica). Mientras no
// esté en main, en modo prueba la Fábrica usa sus propios datos simulados (los mismos campos) y fuera del modo prueba
// dice que falta la lectura de Meta, sin inventar números.
//
//   leerMeta({ cuenta, campanas, umbralFatiga, escenario }) -> { disponible, simulado, fecha, anuncios, campanas, icomfly, motivo? }
//   campanasDeCuenta(cuenta)                                  -> [{ id, nombre }] (para elegir las de cada producto, K7)
//   sugerirCampanas(nombreProducto, campanas)                 -> ids cuyo nombre se parece al del producto
//   SIMULADOS                                                 escenarios de prueba (s1 a s5, fatiga, ganador)
import { modoPrueba } from '../procesos.js';

const sinTildes = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

async function moduloSep() {
  try {
    const m = await import('../sep-ventanas.js');
    return typeof m.resumenParaFabrica === 'function' ? m : null;
  } catch {
    return null;
  }
}

export async function campanasDeCuenta(cuenta) {
  if (!cuenta) return [];
  const { campanas } = await import('../sep.js');
  const r = await campanas({ cuenta, rango: '30d' });
  return (r?.campanas || []).map((c) => ({ id: String(c.id), nombre: String(c.nombre || c.id) }));
}

/** Sugerencia de K7: las campañas cuyo nombre comparte una palabra de 4+ letras con el producto. */
export function sugerirCampanas(nombreProducto, campanas = []) {
  const palabras = sinTildes(nombreProducto).split(/[^a-z0-9]+/).filter((p) => p.length >= 4);
  if (!palabras.length) return [];
  return campanas.filter((c) => palabras.some((p) => sinTildes(c.nombre).includes(p))).map((c) => c.id);
}

// ---------------------------------------------------------------- datos simulados (modo prueba)

const ventana = (dias, { gasto, compras, ctr, vistasPagina, carritos, retencion3s = null }) => ({
  dias,
  gasto,
  compras,
  ingresos: compras * 40,
  roas: gasto ? Math.round(((compras * 40) / gasto) * 100) / 100 : 0,
  cpa: compras ? Math.round((gasto / compras) * 100) / 100 : null,
  ctr,
  impresiones: Math.round(gasto * 85),
  clics: Math.round(gasto * 85 * (ctr / 100)),
  vistasPagina,
  carritos,
  vistas3s: null,
  retencion3s,
});
const anuncio = (id, nombre, { dias = 20, frecuencia7 = 1.6, decision = 'sostener', retencion3s = 30, v3, v5, v14 }) => ({
  id,
  nombre,
  estado: 'ACTIVE',
  tipo: 'VIDEO',
  campanaId: 'c-sim-1',
  campana: 'Producto · Prospección',
  conjuntoId: 'cj-sim-1',
  creado: new Date(Date.now() - dias * 86400000).toISOString(),
  dias: { anuncio: dias, conjunto: dias, campana: dias },
  nuevo: dias < 3 ? { que: 'el anuncio', dias } : null,
  frecuencia7,
  fatiga: frecuencia7 > 2.5,
  ventanas: { v3: ventana(3, v3), v5: ventana(5, v5), v14: ventana(14, v14) },
  retencion3s,
  embudo: { vistasPagina: v14.vistasPagina, carritos: v14.carritos, compras: v14.compras, pedidosConfirmados: null },
  decision: { tipo: decision, razones: [], acciones: [] },
});

/** Escenarios de prueba: cada uno lleva a una situación distinta del método. */
export const SIMULADOS = {
  // S1: nuevo o sin ventas, poca retención
  s1: [anuncio('sim-11', 'Gancho drama 1', { dias: 6, retencion3s: 18, decision: 'probando', v3: { gasto: 12, compras: 0, ctr: 0.9, vistasPagina: 40, carritos: 1 }, v5: { gasto: 20, compras: 0, ctr: 0.9, vistasPagina: 70, carritos: 2 }, v14: { gasto: 24, compras: 0, ctr: 0.9, vistasPagina: 80, carritos: 2 } })],
  // S2: muchas visitas, conversión menor a 1 % y el CPA sube
  s2: [anuncio('sim-21', 'UGC testimonio', { v3: { gasto: 60, compras: 1, ctr: 2.4, vistasPagina: 500, carritos: 30 }, v5: { gasto: 100, compras: 2, ctr: 2.3, vistasPagina: 900, carritos: 50 }, v14: { gasto: 260, compras: 8, ctr: 2.3, vistasPagina: 2400, carritos: 120 } })],
  // S3: muchos carritos y pocas compras
  s3: [anuncio('sim-31', 'Estático oferta', { v3: { gasto: 40, compras: 2, ctr: 1.8, vistasPagina: 120, carritos: 20 }, v5: { gasto: 70, compras: 3, ctr: 1.8, vistasPagina: 200, carritos: 30 }, v14: { gasto: 180, compras: 8, ctr: 1.9, vistasPagina: 500, carritos: 70 } })],
  // S4: vende pero el CPA sube y la frecuencia pasa de 2,5
  s4: [anuncio('sim-41', 'Sketch ganador', { dias: 30, frecuencia7: 3.1, decision: 'variar', v3: { gasto: 60, compras: 2, ctr: 1.2, vistasPagina: 150, carritos: 8 }, v5: { gasto: 100, compras: 3, ctr: 1.3, vistasPagina: 250, carritos: 12 }, v14: { gasto: 280, compras: 14, ctr: 1.6, vistasPagina: 700, carritos: 35 } })],
  // un ganador nuevo (el S.E.P lo marca «escalar») sin fatiga
  ganador: [anuncio('sim-51', 'Pixar mecanismo', { dias: 12, frecuencia7: 1.4, decision: 'escalar', v3: { gasto: 30, compras: 3, ctr: 2.1, vistasPagina: 90, carritos: 9 }, v5: { gasto: 50, compras: 5, ctr: 2.1, vistasPagina: 150, carritos: 15 }, v14: { gasto: 140, compras: 14, ctr: 2.0, vistasPagina: 420, carritos: 40 } })],
};

/**
 * Lo que la Fábrica sabe de Meta para un producto. Sin campañas elegidas no se lee nada (K7).
 * `escenario` solo vale en modo prueba (para las pruebas y las capturas).
 */
export async function leerMeta({ cuenta = null, campanas = [], umbralFatiga = 2.5, escenario = null } = {}) {
  if (!campanas.length) return { disponible: false, motivo: 'sin-campanas', anuncios: [] };
  if (modoPrueba() && escenario && SIMULADOS[escenario]) {
    return { disponible: true, simulado: true, fecha: new Date().toISOString(), anuncios: SIMULADOS[escenario].map((a) => ({ ...a, fatiga: a.frecuencia7 > umbralFatiga })), campanas: [], icomfly: { conectado: false } };
  }
  const sep = await moduloSep();
  if (sep) {
    const r = await sep.resumenParaFabrica({ cuenta, campanas, umbralFatiga });
    return { disponible: true, simulado: Boolean(r?.simulado), fecha: r?.fecha || new Date().toISOString(), anuncios: Array.isArray(r?.anuncios) ? r.anuncios : [], campanas: r?.campanas || [], icomfly: r?.icomfly || { conectado: false } };
  }
  return { disponible: false, motivo: 'sin-lectura', anuncios: [] };
}
