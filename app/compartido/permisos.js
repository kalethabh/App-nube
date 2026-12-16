// Catálogo único para el panel del dueño, la interfaz y el portero del servidor.
export const SECCIONES = [
 ['inicio','Inicio','/inicio'],['oficina','Oficina virtual (consulta)','/oficina'],['imagenes','Anuncios de imagen','/imagenes'],['chat-imagenes','Chat de imágenes','/chat-imagenes'],['investigacion','Investigación de mercado','/investigacion'],['videos','Estilos, videos, Sketch y Cambiar producto','/estilos'],['embudo','Embudo','/embudo-whatsapp'],['landings','Landings','/landings'],['sep','S.E.P','/sep'],['productos','Productos','/productos'],['anuncios','Anuncios','/anuncios'],['editor','Editor','/editor'],['biblioteca','Biblioteca','/biblioteca'],['carpetas','Carpetas','/carpetas'],['shopify','Shopify','/shopify'],['tablero','Progreso','/tablero'],['saldo','Saldo y costos','/saldo'],['aprendizajes','Aprendizajes','/aprendizajes'],['inspiracion','Inspiración','/inspiracion'],
].map(([id,nombre,ruta])=>({id,nombre,ruta}));
export const IDS_SECCIONES=SECCIONES.map(s=>s.id);
export const GENERADORES=['imagenes','chat-imagenes','videos','embudo','landings','sep'];
export const normalizarSecciones=x=>Array.isArray(x)?[...new Set(x.filter(s=>IDS_SECCIONES.includes(s)))]:[];
// PRE-005: sin la migración de permisos (permisosPreparados:false) quien no es dueño no tiene secciones: se cierra, no se abre.
export const tienePermiso=(cuenta,...secciones)=>Boolean(cuenta && (cuenta.activo===false || cuenta.rol==='owner' || (cuenta.secciones || []).some(s=>secciones.includes(s))));
export function seccionesDePantalla(ruta) {
 const k=String(ruta || '').split('?')[0].replace(/^#/, '').split('/')[1] || 'inicio';
 return ({nuevo:['videos'],estilos:['videos'],sketch:['videos'],cambiar:['videos'],anuncio:['videos','anuncios'],produccion:['videos','anuncios'],entrega:['videos','anuncios'],'embudo-whatsapp':['embudo'],editor:['editor'],'editor-videos':['editor'],whatsapp:['embudo'],ajustes:[],usuarios:[],perfil:[]})[k] || [k];
}

// ---------------------------------------------------------------------------------------------------------------------
// NUBE-012 y NUBE-014 (T16): la etapa abierta de la nube y la IA de textos solo del dueño. Un solo mapa para la interfaz y el servidor.
// En la Mac, en un servidor propio y en las copias instaladas (sin KADS_NUBE ni VERCEL) nada de esto cierra nada.
/** Etapa en la que se abre cada sección (specs/nube.md, NUBE-012). Cada etapa abre también las anteriores. Lo que no está aquí se trata como cerrado. */
export const ETAPA_SECCION = {
 inicio:1,productos:1,biblioteca:1,carpetas:1,saldo:1,aprendizajes:1,
 imagenes:2,
 landings:3,
 videos:4,anuncios:4,editor:4,tablero:4,
 investigacion:5,embudo:5,shopify:5,'chat-imagenes':5,inspiracion:5,sep:5,oficina:5,
};
/** Funciones que viven DENTRO de una sección pero se abren después (Sketch y Clonar video, dentro de «videos»; el conector de Claude;
 *  la Fábrica, que no está en la tabla de etapas y por eso espera a la última). */
export const ETAPA_FUNCION = {'publicar-shopify':5, sketch:5,'clonar-video':5,conector:5,fabrica:5 };
export const ETAPA_MAXIMA = 5;
/** Las secciones que usan la IA de textos con la sesión personal del dueño (ADR-004): en la nube solo las usa el dueño. */
export const SECCIONES_SOLO_DUENO_EN_NUBE = ['imagenes','chat-imagenes','videos','embudo','landings','sep','investigacion','oficina','inspiracion'];
export const CODIGO_SECCION_SIN_ABRIR = 'SECCION_SIN_ABRIR';
export const CODIGO_SOLO_DUENO_EN_NUBE = 'SOLO_DUENO_EN_NUBE';
export const MENSAJE_SECCION_SIN_ABRIR = 'Esta sección todavía no está abierta en la nube. Puedes usarla en la Mac.';
export const MENSAJE_FUNCION_SIN_ABRIR = 'Esta función todavía no está abierta en la nube. Puedes usarla en la Mac.';
export const MENSAJE_SOLO_DUENO_EN_NUBE = 'En la nube, esta sección solo la usa quien administra.';
/** La etapa que vale: un entero de 1 a 5 escrito tal cual («2.5», «abc», «0», «6», vacío o ausente → 1). */
export const etapaValida = (valor) => (/^[1-5]$/.test(String(valor ?? '').trim()) ? Number(String(valor).trim()) : 1);
/** ¿Esto corre en la nube? KADS_NUBE=1 en el motor y VERCEL=1 en la puerta. `env` se lee en cada llamada (nunca al cargar el módulo). */
export const entornoNube = (env = (typeof process !== 'undefined' && process.env) || {}) => {
 const nube = String(env.KADS_NUBE ?? '') === '1' || String(env.VERCEL ?? '') === '1';
 return { nube, etapa: nube ? etapaValida(env.KADS_ETAPA) : null };
};
// Para la interfaz (que no tiene `process`): entornoNube({KADS_NUBE:'1',KADS_ETAPA:yo.etapa}) o directamente {nube:true,etapa:yo.etapa}.
const abierta = (etapa, ent) => !ent?.nube || (Number.isInteger(etapa) && etapa <= (Number.isInteger(ent.etapa) ? ent.etapa : 1));
export const etapaDeSeccion = (id) => ETAPA_SECCION[id] ?? null;
export const seccionAbierta = (id, ent = entornoNube()) => abierta(ETAPA_SECCION[id], ent);
export const funcionAbierta = (id, ent = entornoNube()) => abierta(ETAPA_FUNCION[id], ent);
export const seccionesAbiertas = (ent = entornoNube()) => IDS_SECCIONES.filter((id) => seccionAbierta(id, ent));
export const esSoloDuenoEnNube = (id) => SECCIONES_SOLO_DUENO_EN_NUBE.includes(id);
/** Qué ve una persona de una sección: 'abierta' | 'sin-abrir' (etapa posterior, también para el dueño) | 'solo-dueno' (IA de textos en la nube, para quien no es dueño). */
export function estadoSeccion(cuenta, id, ent = entornoNube()) {
 if (!ent?.nube) return 'abierta';
 if (!(id in ETAPA_SECCION ? seccionAbierta(id, ent) : funcionAbierta(id, ent))) return 'sin-abrir';
 if (cuenta?.rol !== 'owner' && esSoloDuenoEnNube(id)) return 'solo-dueno';
 return 'abierta';
}
/** Como `estadoSeccion`, para una pantalla de la interfaz (`#/landings`): la primera de sus secciones que se pueda usar; si ninguna, el motivo de la primera. */
export function estadoPantalla(cuenta, ruta, ent = entornoNube()) {
 const ids = seccionesDePantalla(ruta);
 if (!ent?.nube || !ids.length) return 'abierta';
 const estados = ids.map((id) => estadoSeccion(cuenta, id, ent));
 const k = String(ruta || '').split('?')[0].replace(/^#/, '').split('/')[1] || 'inicio';
 if (ETAPA_FUNCION[k] && !funcionAbierta(k, ent)) return 'sin-abrir'; // la pantalla «sketch» es una función de «videos»
 return estados.find((e) => e === 'abierta') || estados.find((e) => e === 'sin-abrir') || estados[0];
}
