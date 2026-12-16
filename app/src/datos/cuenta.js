import { pedirNuevo,useDatos } from './api.js';
import { tienePermiso as permisoDeLaCuenta,seccionesDePantalla as seccionesDeRuta,estadoSeccion,estadoPantalla,etapaValida,ETAPA_SECCION,ETAPA_FUNCION,MENSAJE_SECCION_SIN_ABRIR,MENSAJE_FUNCION_SIN_ABRIR,MENSAJE_SOLO_DUENO_EN_NUBE } from '../../compartido/permisos.js';
export { SECCIONES,etapaDeSeccion,esSoloDuenoEnNube,MENSAJE_FUNCION_SIN_ABRIR } from '../../compartido/permisos.js';
export function useCuenta(){return useDatos('cuenta-acceso',()=>pedirNuevo('/api/acceso/yo'),{cadaMs:15000}).datos;}

// ---------------------------------------------------------------- la etapa abierta de la nube (NUBE-012 y NUBE-014, T19)
// En la Mac, en un servidor propio y en las copias instaladas nada de esto cambia nada: `nube` es false y todo se ve como siempre.

/** La puerta de Vercel marca sus páginas (deploy/nube/puerta.mjs). Sirve si la respuesta de la cuenta llega sin su etapa. */
const paginaDeLaNube = () => typeof document !== 'undefined' && Boolean(document.querySelector('meta[name="kads-nube"][content="1"]'));

/** { nube, etapa } de esta cuenta (GET /api/acceso/yo trae `etapa` solo en la nube). Si no se puede leer, la etapa es la 1. */
export function entornoDe(cuenta) {
  const nube = Boolean(cuenta) && ('etapa' in cuenta || paginaDeLaNube());
  return { nube, etapa: nube ? etapaValida(cuenta.etapa) : null };
}

/** ¿Se está usando Kads en la nube? Con la página de la puerta se sabe al instante; con la cuenta, en cuanto llega (la Mac y las copias instaladas: siempre false). */
export const enLaNube = (cuenta) => entornoDe(cuenta).nube || paginaDeLaNube();

/** ¿Esta cuenta puede usar ya esta sección o función en la nube? En la Mac, siempre sí (sus permisos se miran aparte). */
export const abiertaEnNube = (cuenta, id) => estadoSeccion(cuenta, id, entornoDe(cuenta)) === 'abierta';

/** Las secciones de una pantalla. Sketch es una función dentro de «videos»: va nombrada para que espere a su propia etapa. */
export function seccionesDePantalla(ruta) {
  const ids = seccionesDeRuta(ruta);
  return /^#?\/sketch(\/|\?|$)/.test(String(ruta || '')) ? [...ids, 'sketch'] : ids;
}

/**
 * Lo mismo de siempre (con alguna de estas secciones basta; sin secciones, solo quien administra) y, en la nube, además
 * tiene que haber llegado su etapa. Las funciones nombradas (Sketch, Fábrica) tienen que estar abiertas todas.
 */
export function tienePermiso(cuenta, ...ids) {
  if (!permisoDeLaCuenta(cuenta, ...ids)) return false;
  if (!ids.length || !entornoDe(cuenta).nube) return true;
  if (ids.some((id) => id in ETAPA_FUNCION && !abiertaEnNube(cuenta, id))) return false;
  const secciones = ids.filter((id) => !(id in ETAPA_FUNCION));
  return !secciones.length || secciones.some((id) => id in ETAPA_SECCION && permisoDeLaCuenta(cuenta, id) && abiertaEnNube(cuenta, id));
}

/** null si la pantalla se puede abrir; si está cerrada en la nube, el texto que se muestra en su lugar (masterplan/EXPERIENCE.md). */
export function avisoDeCierre(cuenta, camino) {
  const ent = entornoDe(cuenta);
  if (!ent.nube) return null;
  const ruta = String(camino || '');
  if (/^\/landings\/tiendas(\/|$)/.test(ruta) && abiertaEnNube(cuenta, 'landings') && !abiertaEnNube(cuenta, 'shopify')) return MENSAJE_FUNCION_SIN_ABRIR;
  const estado = estadoPantalla(cuenta, ruta === '/ganadores' ? '/inspiracion' : ruta, ent);
  if (estado === 'abierta') return null;
  if (estado === 'solo-dueno') return MENSAJE_SOLO_DUENO_EN_NUBE;
  return ruta.split('/')[1] in ETAPA_FUNCION ? MENSAJE_FUNCION_SIN_ABRIR : MENSAJE_SECCION_SIN_ABRIR;
}
