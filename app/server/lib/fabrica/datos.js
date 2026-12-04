// LA FÁBRICA · LO QUE GUARDA DE CADA PRODUCTO, en <dir>/productos/<productoId>.json (no toca productos.js):
//   { productoId, cuenta, campanas: [ids], sinCampanas, temporada, ultimoPlan, ultimaRevision, producidas: { recId: {...} } }
//
//   leerProductoFabrica(id)          -> los datos (con los de por defecto)
//   guardarProductoFabrica(id, cambios) -> valida (cuenta, campañas, sinCampanas, temporada) y guarda
//   anotar(id, campo, valor)         -> guarda un campo interno (ultimoPlan, ultimaRevision, producidas)
import fs from 'node:fs';
import path from 'node:path';
import { leerJSON } from '../archivos.js';
import { escribirJSON, ErrorApp, idValido } from '../productos.js';
import { dirFabrica } from './reglas.js';

const ruta = (id) => path.join(dirFabrica(), 'productos', `${id}.json`);
const BASE = { cuenta: null, campanas: [], sinCampanas: false, temporada: false, ultimoPlan: null, ultimaRevision: null, producidas: {} };

export function leerProductoFabrica(id) {
  if (!idValido(id)) throw new ErrorApp(404, 'No encuentro ese producto.');
  return { ...BASE, ...(leerJSON(ruta(id)) || {}), productoId: id };
}

function escribir(id, d) {
  fs.mkdirSync(path.dirname(ruta(id)), { recursive: true });
  escribirJSON(ruta(id), { ...d, actualizado: new Date().toISOString() });
}

/** Lo que Kaleth elige en la pantalla: la cuenta y las campañas de este producto (K7) y la temporada (K10). */
export function guardarProductoFabrica(id, cambios = {}) {
  const d = leerProductoFabrica(id);
  const c = cambios && typeof cambios === 'object' ? cambios : {};
  if ('cuenta' in c) {
    if (c.cuenta !== null && !/^act_\d{1,30}$/.test(String(c.cuenta))) throw new ErrorApp(400, 'Esa cuenta publicitaria no es válida.');
    d.cuenta = c.cuenta;
  }
  if ('campanas' in c) {
    if (!Array.isArray(c.campanas) || c.campanas.length > 50 || !c.campanas.every((x) => /^[\w-]{1,40}$/.test(String(x)))) throw new ErrorApp(400, 'Esas campañas no son válidas.');
    d.campanas = [...new Set(c.campanas.map(String))];
    if (d.campanas.length) d.sinCampanas = false;
  }
  if ('sinCampanas' in c) {
    d.sinCampanas = Boolean(c.sinCampanas);
    if (d.sinCampanas) d.campanas = [];
  }
  if ('temporada' in c) d.temporada = Boolean(c.temporada);
  escribir(id, d);
  return d;
}

/** K16: la primera vez que se vio cada ganador (desde ahí se cuenta si ya tiene una variación hecha). */
export function recordarGanadores(productoId, ganadores = []) {
  const vistos = { ...(leerProductoFabrica(productoId).ganadoresVistos || {}) };
  let cambio = false;
  for (const g of ganadores) {
    if (g?.id && !vistos[g.id]) {
      vistos[g.id] = new Date().toISOString().slice(0, 10);
      cambio = true;
    }
  }
  if (cambio) anotar(productoId, 'ganadoresVistos', vistos);
  return vistos;
}

export function anotar(id, campo, valor) {
  const d = leerProductoFabrica(id);
  d[campo] = valor;
  escribir(id, d);
  return d;
}
