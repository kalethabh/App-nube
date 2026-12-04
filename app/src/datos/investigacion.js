// La sección «Investigación de mercado» (rutas/investigacion.js): una por producto, solo con su foto.
import { pedirNuevo, useDatos } from './api.js';

const BASE = '/api/investigacion';
const enc = encodeURIComponent;

export const apiInvestigacion = {
  /** { productos: [{ id, nombre, foto, estado: 'sin'|'investigando'|'lista'|'error', fecha, veredicto, pais, resaltados }], motor } */
  lista: () => pedirNuevo(BASE),
  /** { producto, tarea: { estado, progreso, error }, investigacion, resaltados } */
  una: (id) => pedirNuevo(`${BASE}/${enc(id)}`),
  /** La de mercado y, a la vez, la de la competencia en TrendTrack (`competencia`: link o dominio; vacío = la IA la busca). */
  /** (E8) Reutiliza lo vigente; `actualizar` la rehace. La competencia solo con `conCompetencia` Y `confirmoCreditos`. */
  /** (2026-12-04) `reddit`: { plan } con el sí del usuario al costo de Apify (sin él, el servidor no lanza nada). */
  investigar: (id, pais, competencia = '', { actualizar = false, conCompetencia = false, confirmoCreditos = false, reddit = null } = {}) =>
    pedirNuevo(`${BASE}/${enc(id)}`, { metodo: 'POST', cuerpo: { pais: pais || null, competencia: competencia || '', actualizar, conCompetencia, confirmoCreditos, ...(reddit ? { planReddit: reddit.plan, confirmoReddit: true, fuentesExtra: reddit.extras || [], ...(reddit.topeUsd ? { topeReddit: reddit.topeUsd } : {}) } : {}) } }),
  /** (2026-12-04) «Leer Reddit ahora»: solo la voz del cliente (Reddit + lo marcado), sumada a la investigación hecha. */
  leerVoz: (id, pais, reddit) => pedirNuevo(`${BASE}/${enc(id)}`, { metodo: 'POST', cuerpo: { pais: pais || null, soloVoz: true, planReddit: reddit.plan, confirmoReddit: true, fuentesExtra: reddit.extras || [], ...(reddit.topeUsd ? { topeReddit: reddit.topeUsd } : {}) } }),
  /** (2026-12-04) El plan de la búsqueda en Reddit con Apify y su costo, sin gastar: { clave, saldo, plan, costo, ajustado?, origen }
   *  (sin `plan`, la IA lo propone en ~1 minuto). */
  planReddit: (id, { plan = null, pais = '', extras = [], conCompetencia = false, brandtracker = false } = {}) => pedirNuevo(`${BASE}/${enc(id)}/reddit/plan`, { metodo: 'POST', cuerpo: { plan, pais: pais || null, extras, conCompetencia, brandtracker } }),
  /** (2026-12-04) El tope por corrida de Apify (US$0,10 a US$20): { topeUsd } */
  topeApify: (topeUsd) => pedirNuevo(`${BASE}/apify/tope`, { metodo: 'PUT', cuerpo: { topeUsd } }),
  /** { creditos: { min, max, texto }, dias, mercado: { hay, vigente, edadDias }, competencia: {…} } */
  costo: (id, pais = '', brandtracker = false) => pedirNuevo(`${BASE}/${enc(id)}/costo?pais=${enc(pais || '')}&brandtracker=${brandtracker ? 1 : 0}`),
  /** Cambia los días que una investigación sigue vigente (1 a 365). */
  vigencia: (id, dias) => pedirNuevo(`${BASE}/${enc(id)}/vigencia`, { metodo: 'PUT', cuerpo: { dias } }),
  /** Le agrega a la investigación hecha los conceptos para Meta (Andromeda), sin rehacerla (unos minutos). */
  agregarAndromeda: (id) => pedirNuevo(`${BASE}/${enc(id)}`, { metodo: 'POST', cuerpo: { soloAndromeda: true } }),
  /** La investigación competitiva con TrendTrack: { tarea, competencia } */
  competencia: (id) => pedirNuevo(`${BASE}/${enc(id)}/competencia`),
  /** { enlace, producto?, pais?, brandtracker?, retomar? } lanza sus 6 etapas de una vez (gasta créditos de TrendTrack) */
  /** (E8) `cuerpo.confirmoCreditos: true` es el sí del usuario al estimado; sin él el servidor no llama a TrendTrack. */
  competir: (id, cuerpo) => pedirNuevo(`${BASE}/${enc(id)}/competencia`, { metodo: 'POST', cuerpo }),
  /** Corrige un texto de anuncio de la investigación (queda como aprendizaje): { anuncio } */
  editarAnuncio: (id, i, textos) => pedirNuevo(`${BASE}/${enc(id)}/anuncios/${i}`, { metodo: 'PUT', cuerpo: { textos } }),
  resaltar: (id, resaltados) => pedirNuevo(`${BASE}/${enc(id)}/resaltados`, { metodo: 'PUT', cuerpo: { resaltados } }),
  // (2026-11-29e) el chat de titulares al final de la investigación: { mensajes, pensando }
  chat: (id) => pedirNuevo(`${BASE}/${enc(id)}/chat`),
  enviarChat: (id, texto, adjuntos) => pedirNuevo(`${BASE}/${enc(id)}/chat`, { metodo: 'POST', cuerpo: { texto, adjuntos } }),
  borrarChat: (id) => pedirNuevo(`${BASE}/${enc(id)}/chat`, { metodo: 'DELETE' }),
  /** Un archivo para el chat (imagen de referencia, PDF, Word o texto): { id, nombre, tipo, url } */
  adjuntarChat: (id, archivo) => pedirNuevo(`${BASE}/${enc(id)}/chat/adjuntos`, { metodo: 'POST', binario: archivo, encabezados: { 'x-nombre': encodeURIComponent(archivo.name || 'archivo') } }),
  /** «Me gusta» (gusta: true) o «No me gusta, porque…» de una propuesta: queda como aprendizaje de los textos */
  calificarChat: (id, mensaje, i, gusta, porque = '') => pedirNuevo(`${BASE}/${enc(id)}/chat/${enc(mensaje)}/${i}`, { metodo: 'PUT', cuerpo: { gusta, porque } }),
};

export const CLAVE_INVESTIGACIONES = 'investigacion:lista';
export const claveInvestigacion = (id) => `investigacion:${id}`;
export const useInvestigaciones = (opciones) => useDatos(CLAVE_INVESTIGACIONES, apiInvestigacion.lista, opciones);
export const useInvestigacion = (id, opciones) => useDatos(id ? claveInvestigacion(id) : null, () => apiInvestigacion.una(id), opciones);
export const claveChatInvestigacion = (id) => `investigacion:${id}:chat`;
export const useCompetencia = (id, opciones) => useDatos(id ? `investigacion:${id}:competencia` : null, () => apiInvestigacion.competencia(id), opciones);
