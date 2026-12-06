// LANDINGS · AJUSTES DE VENTA (2026-12-05c, AG-ventas). Kaleth: «calcúlalo sobre lo que de verdad se cobra. Resta la
// comisión de recaudo contraentrega y las devoluciones. Si iComfly ya tiene mi tasa de entrega real por producto, usa
// esa en vez del % fijo. Las dos quedan editables en Ajustes, y el mínimo de 60 % también.» y «el número [de WhatsApp]
// se guarda por tienda/país en Ajustes y la landing lo toma solo».
//
// Se guarda en mis_archivos/ventas/ajustes.json (del usuario, local). Pantalla: Ajustes › Ventas.
//
//   ajustesVentas()                -> { recaudo, devoluciones, margenMinimo, whatsapp: {COP,USD,GTQ}, entregaReal: {producto: %} }
//   guardarAjustesVentas(cambios)  -> ajustesVentas()   (solo lo que se manda; lo demás se conserva)
//   devolucionesDe(nombre)         -> { devoluciones, fuente: 'real' | 'ajustes' }
//
// La app todavía no está conectada a iComfly: la «tasa de entrega real» de cada producto se escribe en Ajustes › Ventas
// (la que muestra iComfly). Cuando un producto la tiene, reemplaza al % fijo de devoluciones.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from '../rutas.js';
import { leerJSON } from '../archivos.js';
import { escribirJSON } from '../productos.js';

const ARCHIVO = () => path.join(process.env.VENTAS_DATOS_DIR || path.join(RAIZ, 'mis_archivos', 'ventas'), 'ajustes.json');

// Valores iniciales (editables): recaudo contraentrega 3 % de lo cobrado; 20 % de pedidos que no se entregan; 60 % mínimo.
export const POR_DEFECTO = Object.freeze({ recaudo: 3, devoluciones: 20, margenMinimo: 60, whatsapp: Object.freeze({ COP: '', USD: '', GTQ: '' }), entregaReal: Object.freeze({}) });

const pct = (v, def, max = 95) => {
  if (v === undefined || v === null || String(v).trim() === '') return def;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 10) / 10 : def;
};
const tel = (v) => {
  const d = String(v || '').replace(/\D/g, '').slice(0, 15);
  return d.length >= 8 ? d : '';
};
export const claveProducto = (nombre) => String(nombre || '').trim().toLowerCase();

function limpiar(x = {}) {
  const w = x.whatsapp && typeof x.whatsapp === 'object' ? x.whatsapp : {};
  const er = {};
  for (const [k, v] of Object.entries(x.entregaReal && typeof x.entregaReal === 'object' ? x.entregaReal : {}).slice(0, 200)) {
    const n = pct(v, null, 100);
    if (claveProducto(k) && n !== null && n > 0) er[claveProducto(k).slice(0, 120)] = n;
  }
  return {
    recaudo: pct(x.recaudo, POR_DEFECTO.recaudo, 50),
    devoluciones: pct(x.devoluciones, POR_DEFECTO.devoluciones, 90),
    margenMinimo: pct(x.margenMinimo, POR_DEFECTO.margenMinimo, 95),
    whatsapp: { COP: tel(w.COP), USD: tel(w.USD), GTQ: tel(w.GTQ) },
    entregaReal: er,
  };
}

export function ajustesVentas() {
  return limpiar(leerJSON(ARCHIVO()) || {});
}

export function guardarAjustesVentas(cambios = {}) {
  const c = cambios && typeof cambios === 'object' ? cambios : {};
  const actual = ajustesVentas();
  const nuevo = limpiar({ ...actual, ...c, whatsapp: { ...actual.whatsapp, ...(c.whatsapp || {}) }, entregaReal: c.entregaReal && typeof c.entregaReal === 'object' ? c.entregaReal : actual.entregaReal });
  fs.mkdirSync(path.dirname(ARCHIVO()), { recursive: true });
  escribirJSON(ARCHIVO(), nuevo);
  return nuevo;
}

/** Las devoluciones de un producto: 100 − su tasa de entrega real (si está en Ajustes) o el % fijo. */
export function devolucionesDe(nombre, a = ajustesVentas()) {
  const real = a.entregaReal[claveProducto(nombre)];
  return real ? { devoluciones: Math.round((100 - real) * 10) / 10, fuente: 'real', entrega: real } : { devoluciones: a.devoluciones, fuente: 'ajustes', entrega: Math.round((100 - a.devoluciones) * 10) / 10 };
}

export const _paraPruebas = { limpiar, ARCHIVO };

// (2026-12-06, AG-ventas) Kaleth: «WhatsApp: tómalo siempre de Ajustes › Ventas según la tienda/país del producto. Si no
// hay ninguno guardado, la landing sale sin botón de WhatsApp». El país sale de la ficha del producto (campo «país» o
// «mercado»); sin país, Colombia (los precios del formulario van en pesos). Nunca se usa el número de otro país.
const PAISES = [
  { moneda: 'USD', pais: 'Ecuador', re: /ecuador|\bec\b/i },
  { moneda: 'GTQ', pais: 'Guatemala', re: /guatemala|\bgt\b/i },
  { moneda: 'COP', pais: 'Colombia', re: /colombia|\bco\b/i },
];
/** { moneda, pais, whatsapp } del producto: el número de Ajustes › Ventas de su país ('' si no hay ninguno guardado). */
export function whatsappDeProducto(producto = {}, a = ajustesVentas()) {
  const texto = `${producto?.pais || ''} ${producto?.mercado || ''}`;
  const p = PAISES.find((x) => x.re.test(texto)) || PAISES[2];
  return { moneda: p.moneda, pais: p.pais, whatsapp: a.whatsapp[p.moneda] || '' };
}
