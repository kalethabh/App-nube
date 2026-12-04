// LA FÁBRICA · LO QUE LEE DE META (solo lectura, nunca escribe en Meta).
//
// La lectura la hace AG-sep: `resumenParaFabrica()` de lib/sep-ventanas.js. Desde el 2026-12-04 (método de Juan
// Diego) su versión 2 suma, por anuncio, `lectura` (los 2 días completos desde el último cambio, `lectura.v2`, que es
// lo que decide), `familias` (interacción e intención: problema de creativo o de oferta), `cpaEsperado` y una
// `decision` con los tipos nuevos (esperando, escalar-vertical, escalar-horizontal, renovar, bajar-50, apagar,
// sostener, cost-cap). Sin la versión 2, la Fábrica decide como antes (5 y 14 días). En modo prueba usa sus propios
// datos simulados con los campos de la versión 2; fuera del modo prueba, sin lectura, no inventa números.
//
//   leerMeta({ cuenta, campanas, umbralFatiga, escenario, avatares }) -> { disponible, simulado, version, fecha, anuncios, campanas, producto, icomfly, motivo? }
//     `avatares`: los públicos candidatos de la investigación y `avataresUsados` el que ya está en uso, para que el S.E.P
//     proponga el escalado horizontal (producto.horizontal); `producto` { id, nombre } para el link de su botón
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
// los 2 días de lectura (contrato v2): por defecto, los mismos números de la ventana de 3 días del escenario
const lectura2 = (v, { completa = true, desdeDias = 4, cambio = 'presupuesto' } = {}) => {
  const imp = Math.round(v.gasto * 85);
  const clics = Math.round(imp * (v.ctr / 100));
  return {
    desde: new Date(Date.now() - desdeDias * 86400000).toISOString().slice(0, 10),
    dias: completa ? 2 : 1,
    completa,
    cambio: { que: cambio, cuando: new Date(Date.now() - desdeDias * 86400000).toISOString(), fuente: 'meta' },
    v2: { gasto: v.gasto, compras: v.compras, cpa: v.compras ? Math.round((v.gasto / v.compras) * 100) / 100 : null, ctr: v.ctr, cpm: 18, cpc: clics ? Math.round((v.gasto / clics) * 100) / 100 : null, retencion3s: v.retencion3s ?? null, pagosIniciados: Math.max(v.compras, Math.round(v.carritos * 0.6)), carritos: v.carritos, conversaciones: 0, vistasPagina: v.vistasPagina, impresiones: imp, clics },
  };
};
const anuncio = (id, nombre, { dias = 20, frecuencia7 = 1.6, decision = 'sostener', retencion3s = 30, v3, v5, v14, v2 = null, lectura = {}, problema = null }) => ({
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
  lectura: lectura2({ ...(v2 || v3), retencion3s }, lectura),
  familias: problema === 'creativo' ? { interaccion: 'mala', intencion: 'buena', problema } : problema === 'oferta' ? { interaccion: 'buena', intencion: 'mala', problema } : { interaccion: 'buena', intencion: 'buena', problema: null },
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
  // --- contrato v2 (método de Juan Diego, 2026-12-04) ---
  // un ganador del S.E.P (escalar vertical) con frecuencia 2,3 y sin variación hecha: K16 «reemplazo listo»
  reemplazo: [anuncio('sim-61', 'UGC testimonio ganador', { dias: 18, frecuencia7: 2.3, decision: 'escalar-vertical', v3: { gasto: 40, compras: 4, ctr: 2.0, vistasPagina: 120, carritos: 12 }, v5: { gasto: 70, compras: 6, ctr: 2.0, vistasPagina: 200, carritos: 20 }, v14: { gasto: 180, compras: 15, ctr: 2.1, vistasPagina: 520, carritos: 50 } })],
  // el S.E.P ve un problema de creativo (interacción mala, intención buena) y pide renovar
  creativo: [anuncio('sim-71', 'Pixar viejo', { dias: 25, decision: 'renovar', problema: 'creativo', retencion3s: 14, v3: { gasto: 50, compras: 2, ctr: 0.6, vistasPagina: 60, carritos: 6 }, v5: { gasto: 80, compras: 3, ctr: 0.6, vistasPagina: 100, carritos: 9 }, v14: { gasto: 220, compras: 11, ctr: 0.8, vistasPagina: 300, carritos: 28 } })],
  // el S.E.P ve un problema de oferta (interacción buena, intención mala): aviso sin gasto
  oferta: [anuncio('sim-81', 'Sketch con clics', { dias: 15, decision: 'revisar-oferta', problema: 'oferta', retencion3s: 38, v3: { gasto: 40, compras: 2, ctr: 2.8, vistasPagina: 400, carritos: 6 }, v5: { gasto: 70, compras: 4, ctr: 2.8, vistasPagina: 650, carritos: 10 }, v14: { gasto: 200, compras: 12, ctr: 2.7, vistasPagina: 1500, carritos: 26 } })],
  // ganador estable y el S.E.P pide abrir conjuntos nuevos, uno por avatar (escalar horizontal)
  horizontal: [anuncio('sim-91', 'Podcast ganador', { dias: 20, frecuencia7: 1.5, decision: 'escalar-vertical', v3: { gasto: 30, compras: 3, ctr: 2.2, vistasPagina: 90, carritos: 9 }, v5: { gasto: 50, compras: 5, ctr: 2.2, vistasPagina: 150, carritos: 15 }, v14: { gasto: 140, compras: 14, ctr: 2.1, vistasPagina: 420, carritos: 40 } })],
  // cambio de presupuesto hace 1 día: esperando la lectura de 2 días (no se decide nada con él)
  esperando: [
    anuncio('sim-101', 'Recién cambiado', { dias: 20, frecuencia7: 3.2, decision: 'esperando', lectura: { completa: false, desdeDias: 1 }, v3: { gasto: 60, compras: 1, ctr: 1.0, vistasPagina: 100, carritos: 5 }, v5: { gasto: 90, compras: 2, ctr: 1.0, vistasPagina: 160, carritos: 8 }, v14: { gasto: 200, compras: 10, ctr: 1.2, vistasPagina: 400, carritos: 25 } }),
    anuncio('sim-102', 'Estable', { dias: 30, frecuencia7: 1.8, v3: { gasto: 30, compras: 2, ctr: 1.6, vistasPagina: 80, carritos: 6 }, v5: { gasto: 50, compras: 3, ctr: 1.6, vistasPagina: 130, carritos: 10 }, v14: { gasto: 140, compras: 10, ctr: 1.6, vistasPagina: 380, carritos: 28 } }),
  ],
};

/**
 * Lo que la Fábrica sabe de Meta para un producto. Sin campañas elegidas no se lee nada (K7).
 * `escenario` solo vale en modo prueba (para las pruebas y las capturas).
 */
/** Lo que AG-sep propone por producto en el escenario simulado (escalar horizontal: un conjunto por avatar). */
function productoSimulado(escenario, avatares = []) {
  if (escenario !== 'horizontal') return null;
  const lista = (avatares.length ? avatares : ['Mamá ocupada', 'Adulto mayor activo']).slice(0, 2);
  return { horizontal: { proponer: true, conjuntos: lista.map((avatar) => ({ avatar, videos: 3, link: null })), texto: `Abre ${lista.length} conjuntos nuevos, uno por público, con 3 videos nuevos cada uno.` }, costCap: [] };
}

export async function leerMeta({ cuenta = null, campanas = [], umbralFatiga = 2.5, escenario = null, avatares = [], avataresUsados = [], producto = null } = {}) {
  if (!campanas.length) return { disponible: false, motivo: 'sin-campanas', anuncios: [] };
  if (modoPrueba() && escenario && SIMULADOS[escenario]) {
    return { disponible: true, simulado: true, version: 2, reglas: { modo: 'jd', diasLectura: 2, ventanasContexto: [3, 5, 14], umbralFatiga }, fecha: new Date().toISOString(), anuncios: SIMULADOS[escenario].map((a) => ({ ...a, fatiga: a.frecuencia7 > umbralFatiga })), campanas: [], producto: productoSimulado(escenario, avatares), icomfly: { conectado: false } };
  }
  const sep = await moduloSep();
  if (sep) {
    const r = await sep.resumenParaFabrica({ cuenta, campanas, umbralFatiga, avatares, avataresUsados, producto });
    return { disponible: true, simulado: Boolean(r?.simulado), version: r?.version || 1, reglas: r?.reglas || null, fecha: r?.fecha || new Date().toISOString(), anuncios: Array.isArray(r?.anuncios) ? r.anuncios : [], campanas: r?.campanas || [], producto: r?.producto || null, icomfly: r?.icomfly || { conectado: false } };
  }
  return { disponible: false, motivo: 'sin-lectura', anuncios: [] };
}
