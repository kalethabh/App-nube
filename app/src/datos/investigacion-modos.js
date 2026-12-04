// Los modos nuevos de la Investigación (rutas/investigacion-modos.js): radares, mecanismo y oferta, nombre y empaque,
// vigilancia de competidores. Cada uno es una «corrida» con su entregable.
import { pedirNuevo, useDatos } from './api.js';

const BASE = '/api/investigacion/modos';
const enc = encodeURIComponent;

export const apiModos = {
  /** { modos: [{ modo, titulo, paso, corto, porProducto, creditos, tarda, disponible }], corridas: [...], motor } */
  lista: (producto, modo) => pedirNuevo(`${BASE}${producto || modo ? `?${new URLSearchParams({ ...(producto ? { producto } : {}), ...(modo ? { modo } : {}) })}` : ''}`),
  /** Guarda la voz del cliente como hallazgos del producto («Para el copy»). */
  paraCopy: (cid, producto) => pedirNuevo(`${BASE}/corrida/${enc(cid)}/para-copy`, { metodo: 'POST', cuerpo: { producto } }),
  costo: (modo, opciones = {}) => pedirNuevo(`${BASE}/${enc(modo)}/costo?${new URLSearchParams(opciones)}`),
  /** Gasta créditos de TrendTrack: sin `confirmoCreditos` el servidor responde 428 con el costo. */
  lanzar: (modo, { producto = null, opciones = {}, confirmoCreditos = false } = {}) => pedirNuevo(`${BASE}/${enc(modo)}`, { metodo: 'POST', cuerpo: { producto, opciones, confirmoCreditos } }),
  corrida: (cid) => pedirNuevo(`${BASE}/corrida/${enc(cid)}`),
  reintentar: (cid) => pedirNuevo(`${BASE}/corrida/${enc(cid)}/reintentar`, { metodo: 'POST', cuerpo: { confirmoCreditos: true } }),
  costoMockup: () => pedirNuevo(`${BASE}/mockup/costo`),
  /** kie.ai: sin `confirmoCosto` responde 428 */
  mockup: (cid, nombre, titulo, confirmoCosto = false) => pedirNuevo(`${BASE}/corrida/${enc(cid)}/mockup`, { metodo: 'POST', cuerpo: { nombre, titulo, confirmoCosto } }),
  vigilancia: (cid, cuerpo) => pedirNuevo(`${BASE}/corrida/${enc(cid)}/vigilancia`, { metodo: 'PUT', cuerpo }),
  vigilarAhora: (cid) => pedirNuevo(`${BASE}/corrida/${enc(cid)}/vigilancia/ahora`, { metodo: 'POST', cuerpo: { confirmoCreditos: true } }),
  urlMockup: (cid, archivo) => `${BASE}/corrida/${enc(cid)}/mockups/${enc(archivo)}`,
};

export const claveModos = (producto) => `investigacion-modos:${producto || 'general'}`;
export const useModos = (producto, opciones) => useDatos(claveModos(producto), () => apiModos.lista(producto), opciones);
export const useCorrida = (cid, opciones) => useDatos(cid ? `investigacion-modos:corrida:${cid}` : null, () => apiModos.corrida(cid), opciones);
