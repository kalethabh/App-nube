import { GENERADORES,tienePermiso,ETAPA_SECCION,entornoNube,seccionAbierta,funcionAbierta,esSoloDuenoEnNube,CODIGO_SECCION_SIN_ABRIR,CODIGO_SOLO_DUENO_EN_NUBE,MENSAJE_SECCION_SIN_ABRIR,MENSAJE_FUNCION_SIN_ABRIR,MENSAJE_SOLO_DUENO_EN_NUBE } from '../../compartido/permisos.js';
import { rutaParaPermisos } from '../../compartido/ruta-normal.js';
const cualquierGenerador=[...GENERADORES,'editor'];
/** null = recurso común de la interfaz; [] = solo el dueño. Lo desconocido se deniega. */
export function seccionesDeSolicitud(ruta,metodo='GET') {
 // Express enruta sin distinguir mayúsculas y acepta la barra final: el permiso se decide sobre la ruta normal (PRE-001).
 ruta=rutaParaPermisos(ruta);if(ruta===null)return [];
 const lectura=['GET','HEAD'].includes(metodo);
 if(ruta==='/api/acceso/yo' || ruta==='/api/acceso/salir')return null;
 if(/^\/(assets\/|favicon\.)/.test(ruta) || ruta==='/' || ruta==='/index.html')return null;
 if(lectura && /^\/api\/(estado|ajustes|salud|ia\/estado|claude\/estado|imagenes\/motor)(\/|$)/.test(ruta))return null;
 if(/^\/api\/(acceso\/usuarios|acceso\/configuracion|acceso\/permisos\.sql|actualizar|claves|ia|claude|github|guardado|conector|telegram|_nube|anuncios-github|abrir-carpeta|flow)(\/|$)/.test(ruta) || ruta==='/usuarios')return [];
 if(!lectura && /^\/api\/shopify\/(tiendas|conexiones)(\/|$)/.test(ruta))return []; // las mismas escrituras que lib/acceso.js reserva al dueño (con la ruta normal, también cuando llegan con otras mayúsculas)
 if(/^\/api\/oficina(\/|$)/.test(ruta) && !lectura)return [];
 if(/^\/api\/generaciones\/[^/]+\/borrar$/.test(ruta))return ({imagenes:['imagenes'],videos:['videos','anuncios'],embudo:['embudo'],landings:['landings'],sketch:['videos'],cambiar:['videos']})[ruta.split('/')[3]] || [];
 if(lectura && ruta==='/api/shopify/tiendas')return ['shopify','landings','sep'];
 if(/^\/api\/productos(\/|$)/.test(ruta))return lectura?['productos',...cualquierGenerador]:['productos'];
 if(/^\/api\/investigacion(\/|$)/.test(ruta))return lectura?['investigacion',...GENERADORES]:['investigacion'];
 if(/^\/api\/biblioteca(\/|$)/.test(ruta))return lectura?['biblioteca',...cualquierGenerador]:['biblioteca'];
 if(/^\/api\/(material|referencias)(\/|$)/.test(ruta))return ['biblioteca',...cualquierGenerador];
 if(lectura && /^\/api\/(conductores|tablero)(\/|$)/.test(ruta))return ['tablero','videos','anuncios','editor'];
 if(/^\/api\/(estilos|subestilos|voces|videos-propios|cambiar|sketch|conductores|produccion)(\/|$)/.test(ruta) || ruta.startsWith('/subestilos/'))return ['videos'];
 if(/^\/api\/anuncios(\/|$)/.test(ruta)) {
  if(/\/(editor|editar|edicion|exportar|version-principal)(\/|$)/.test(ruta))return ['editor'];
  return lectura?['videos','anuncios','editor','tablero']:ruta==='/api/anuncios'?['videos']:['videos','anuncios'];
 }
 if(/^\/api\/entrega\//.test(ruta))return ['videos','anuncios'];
 if(/^\/api\/editor(\/|$)/.test(ruta))return ['editor'];
 if(/^\/api\/(dashboard)(\/|$)/.test(ruta))return ['inicio'];
 if(/^\/api\/organizar-productos(\/|$)/.test(ruta))return ['productos'];
 if(/^\/api\/funcionan(\/|$)/.test(ruta))return ['aprendizajes','imagenes'];
 if(/^\/api\/(inversion|saldo|costo)(\/|$)/.test(ruta))return ['saldo'];
 if(/^\/api\/notificaciones(\/|$)/.test(ruta) || ruta.startsWith('/landing/'))return ['landings'];
 const k=ruta.split('/')[2];
 const m={'imagen-ads':'imagenes','chat-imagenes':'chat-imagenes',embudos:'embudo',landings:'landings',sep:'sep',carpetas:'carpetas',shopify:'shopify',oficina:'oficina',tablero:'tablero',aprendizajes:'aprendizajes',inspiracion:'inspiracion'};
 if(ruta.startsWith('/api/') && m[k])return [m[k]];
 if(ruta.startsWith('/archivos/')) {
  const media=ruta.replace('/archivos/miniatura/','/archivos/').split('/')[2];
  return ({'investigacion-chat':['investigacion'],'imagen-ads':['imagenes'],'video-imagenes':['imagenes'],oficina:['oficina'],biblioteca:['biblioteca',...cualquierGenerador],referencia:['biblioteca',...cualquierGenerador],subida:cualquierGenerador,producto:['productos',...cualquierGenerador],productos:['productos',...cualquierGenerador],anuncio:['videos','anuncios','editor'],salida:['videos','anuncios','editor'],muestra:['videos'],cambio:['videos'],sketch:['videos'],funcionan:['aprendizajes','imagenes']})[media] || [];
 }
 return [];
}
/** PRE-005: el archivo que el dueño corre en Supabase y el aviso con su código (api.md: 403 PERMISOS_SIN_PREPARAR). */
export const SQL_PERMISOS='deploy/supabase-permisos-google.sql';
export const CODIGO_PERMISOS_SIN_PREPARAR='PERMISOS_SIN_PREPARAR';
export const MENSAJE_PERMISOS_SIN_PREPARAR=`Falta preparar la base de datos: corre ${SQL_PERMISOS} en Supabase.`;
/** ¿Se niega esta solicitud porque falta la migración de permisos? (solo a quien no es dueño y solo en una sección: salir y lo común siguen). */
export function permisosSinPreparar(cuenta,ruta,metodo) {
 if(!cuenta || cuenta.rol==='owner' || cuenta.permisosPreparados!==false)return false;
 return seccionesDeSolicitud(ruta,metodo)!==null;
}
export function puedeSolicitud(cuenta,ruta,metodo,env=process.env) {
 if(negacionNube(cuenta,ruta,metodo,env))return false; // NUBE-012 y NUBE-014: en la nube, ni el dueño entra a lo cerrado
 if(cuenta.rol==='owner')return true;
 const requerida=seccionesDeSolicitud(ruta,metodo);
 if(requerida===null)return true;
 // PRE-005: sin la migración de permisos, quien no es dueño no entra a ninguna sección (antes se abría de más).
 if(cuenta.permisosPreparados===false)return false;
 return tienePermiso({...cuenta,activo:true},...requerida);
}

// ---------------------------------------------------------------------------------------------------------------------
// NUBE-014, segunda parte: rutas de secciones que SÍ puede usar el equipo (productos, anuncios, editor…) pero que lanzan la IA de textos
// (Claude o Codex, o las imágenes con ChatGPT) con la sesión personal del dueño. En la nube solo las usa el dueño (403 SOLO_DUENO_EN_NUBE); el equipo
// conserva ver y editar lo demás. UNA sola lista, con el motivo. Si una ruta solo A VECES lanza IA, está aquí (se cierra entera).
// La barrera de probar-etapas.mjs recorre el código de cada ruta y falla si una abierta al equipo llega a lanzar IA sin estar aquí (o sin estar
// revisada como «sin IA» en esa misma prueba).
const ANUNCIO = '\\/api\\/anuncios\\/[^/]+';
export const RUTAS_CON_IA_DE_TEXTOS = [
 { metodos: ['POST'], ruta: /^\/api\/productos\/[^/]+\/analizar$/, motivo: 'La IA mira el producto y escribe su ficha (lib/productos.js, correrAnalisis).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/editar\\/ia$`), motivo: 'Una sesión de IA arma los cambios del editor (rutas/editar-ia.js).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/textos\\/ia$`), motivo: 'La IA escribe los textos del anuncio (rutas/seguimiento.js).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/seguimiento\\/ia$`), motivo: 'La IA analiza el seguimiento y propone cambios (rutas/seguimiento.js).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/imagen\\/sugerir$`), motivo: 'La IA mira la imagen y escribe el pedido de cambio (rutas/editar-imagen.js).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/rechazo-imagen\\/sugerir$`), motivo: 'La IA describe lo que salió mal en la imagen (lib/rechazo-imagen.js).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/ganchos$`), motivo: 'La IA escribe más ganchos (lib/ganchos.js).' },
 { metodos: ['POST'], ruta: /^\/api\/shopify\/trabajos$/, motivo: 'La IA adapta el tema de la tienda (lib/shopify/trabajos.js, trabajarTema).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/(recrear|escalar|editar|cantar)$`), motivo: 'Cada una abre una sesión de IA que reescribe el guion o la letra (lib/anuncios-nuevos.js, lanzar; cantar arranca la producción).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/guion\\/(cambios|reintentar|se-ve|broll-escena|regenerar-linea)$`), motivo: 'La IA reescribe el guion, una línea o lo que se ve en una escena (lib/anuncios-nuevos.js).' },
 { metodos: ['PUT'], ruta: new RegExp(`^${ANUNCIO}\\/guion\\/lineas$`), motivo: 'SOLO A VECES usa IA: si el cambio toca lo que se ve, la IA reescribe el guion (lib/anuncios-nuevos.js, editarLineas). Se cierra entera.' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/(producir|continuar|cancion)$`), motivo: 'Arranca o retoma la producción: sus pasos abren sesiones de IA y hacen las imágenes con la cuenta de ChatGPT si el dueño la eligió (lib/conductor.js, ctx.claude; produccion/generar-imagenes.js).' },
 { metodos: ['POST'], ruta: new RegExp(`^${ANUNCIO}\\/(rehacer|reemplazo|reemplazo\\/original)$`), motivo: 'Vuelve a generar una parte con IA (prompt nuevo y, con ChatGPT elegido, la imagen; rutas/editor.js, correrRehacer). SOLO A VECES usa IA: «reemplazo/original» también pasa por la misma cola. Se cierran enteras.' },
];
/** ¿Esta solicitud lanza la IA de textos con la sesión del dueño? (ruta normal; se mira sobre la ruta ya normalizada). */
export function rutaConIADeTextos(ruta,metodo='GET') {
 ruta=rutaParaPermisos(ruta);if(ruta===null)return null;
 return RUTAS_CON_IA_DE_TEXTOS.find(x=>x.metodos.includes(String(metodo).toUpperCase()) && x.ruta.test(ruta)) || null;
}

// ---------------------------------------------------------------------------------------------------------------------
// NUBE-012 y NUBE-014 (T16). Solo en la nube (KADS_NUBE=1 o VERCEL=1); en la Mac, en un servidor propio y en las copias instaladas
// nada de esto cambia. KADS_ETAPA se lee en cada pedido: sin valor o inválida, solo la etapa 1.
const abiertoId = (id, ent) => (id in ETAPA_SECCION ? seccionAbierta(id, ent) : funcionAbierta(id, ent));
const sinAbrir = (ids) => ({ status: 403, codigo: CODIGO_SECCION_SIN_ABRIR, error: ids.every((id) => id in ETAPA_SECCION) ? MENSAJE_SECCION_SIN_ABRIR : MENSAJE_FUNCION_SIN_ABRIR });
const soloDueno = () => ({ status: 403, codigo: CODIGO_SOLO_DUENO_EN_NUBE, error: MENSAJE_SOLO_DUENO_EN_NUBE });
/** Lo que además de sus secciones debe estar abierto para atender esta ruta: una función dentro de «videos» (Sketch), la Fábrica, y las
 *  rutas que solo son del dueño pero pertenecen a una sección (escrituras de Oficina y de las tiendas Shopify, Ganadores de Inspiración…). */
export function cierresDeSolicitud(ruta,metodo='GET') {
 ruta=rutaParaPermisos(ruta);if(ruta===null)return [];
 const lectura=['GET','HEAD'].includes(metodo);
 if(/^\/mcp(\/|$)/.test(ruta))return ['conector'];
 if(/^\/(api|archivos)\/sketch(\/|$)/.test(ruta) || ruta==='/api/generaciones/sketch/borrar')return ['sketch'];
 if(/^\/api\/fabrica(\/|$)/.test(ruta))return ['fabrica'];
 if(/^\/api\/ganadores(\/|$)/.test(ruta))return ['inspiracion'];
 if(/^\/api\/oficina(\/|$)/.test(ruta))return ['oficina'];
 if(!lectura && /^\/api\/shopify\/(tiendas|conexiones)(\/|$)/.test(ruta))return ['shopify'];
 if(/^\/archivos\/chat-imagenes(\/|$)/.test(ruta))return ['chat-imagenes'];
 return [];
}
// Un grupo es «cualquiera de estas»; la solicitud necesita que todos sus grupos se puedan usar.
function negacionDeGrupos(cuenta,grupos,ent) {
 for(const g of grupos) {
  if(!g.length)continue; // un grupo vacío (acción sin tipo conocido) lo sigue negando puedeAccion, como siempre
  const abiertas=g.filter(id=>seccionAbierta(id,ent));
  if(!abiertas.length)return sinAbrir(g);
 }
 if(cuenta?.rol==='owner' || !cuenta)return null;
 for(const g of grupos) {
  if(!g.length)continue;
  const abiertas=g.filter(id=>seccionAbierta(id,ent)),usables=abiertas.filter(id=>!esSoloDuenoEnNube(id));
  if(!usables.length)return soloDueno();
  if(!tienePermiso({...cuenta,activo:true},...usables))return tienePermiso({...cuenta,activo:true},...abiertas)?soloDueno():null; // sin marcar a nadie de las usables: el aviso de siempre
 }
 return null;
}
const AJUSTES_DE_SECCION=/^\/api\/landings\/ajustes(\/|$)/;
/** null = se atiende como siempre; si no, { status, codigo, error } (403 SECCION_SIN_ABRIR o 403 SOLO_DUENO_EN_NUBE). */
export function negacionNube(cuenta,ruta,metodo,env=process.env) {
 const ent=entornoNube(env);if(!ent.nube)return null;
 const normal=rutaParaPermisos(ruta);if(normal===null)return null;
 const requerida=seccionesDeSolicitud(normal,metodo);
 if(requerida===null)return null; // lo común de la interfaz, Ajustes, Usuarios, Actualizar, cuentas y /api/nube/ no dependen de la etapa
 // «Ajustes › Ventas» guarda el WhatsApp de las landings en /api/landings/ajustes: es de Ajustes, que sigue abierto para el dueño en cualquier etapa.
 if(AJUSTES_DE_SECCION.test(normal))return cuenta?.rol==='owner'?null:soloDueno();
 const cierres=cierresDeSolicitud(normal,metodo).filter(id=>!abiertoId(id,ent));
 if(cierres.length)return sinAbrir(cierres);
 if(!requerida.length)return null;
 const grupos=negacionDeGrupos(cuenta,[requerida],ent);
 if(grupos)return grupos;
 // lo del equipo que lanza la IA del dueño: aunque la sección sea suya y la tenga marcada
 if(cuenta && cuenta.rol!=='owner' && rutaConIADeTextos(normal,metodo))return soloDueno();
 return null;
}
/** Las dos entradas que no pasan por el ingreso con cuenta (llevan su propia llave): el conector de Claude (/mcp/…) y el botón de Chrome de
 *  Inspiración. Antes de la etapa 5, en la nube: el conector no existe (404, aunque la clave sea buena) y la importación responde 403. */
export function negacionDeEntradaLibre(ruta,env=process.env) {
 const ent=entornoNube(env);if(!ent.nube)return null;
 const normal=rutaParaPermisos(ruta);if(normal===null)return null;
 if(/^\/mcp(\/|$)/.test(normal) && !funcionAbierta('conector',ent))return {status:404,codigo:null,error:'No existe esa ruta.'};
 if(/^\/api\/inspiracion\/importar(\/|$)/.test(normal) && !seccionAbierta('inspiracion',ent))return {status:403,codigo:CODIGO_SECCION_SIN_ABRIR,error:MENSAJE_SECCION_SIN_ABRIR};
 return null;
}
/** Los grupos de secciones que necesita una acción entre dos secciones (los mismos de `puedeAccion`). null = no es una acción entre secciones. */
export function gruposDeAccion(ruta,body={}) {
 ruta=rutaParaPermisos(ruta) ?? '';
 if(/^\/api\/imagen-ads\/video(\/|$)/.test(ruta))return [['imagenes'],['videos']];
 if(ruta==='/api/inspiracion/replicar-imagen')return [['inspiracion'],['imagenes']];
 if(ruta==='/api/shopify/landing')return [['shopify'],['landings']];
 if(/^\/api\/embudos\/[^/]+\/landing$/.test(ruta))return [['embudo'],['landings']];
 if(/^\/api\/carpetas\/[^/]+\/desde$/.test(ruta))return [['carpetas'],body?.tipo==='imagen-lote'?['imagenes']:body?.tipo==='video'?['videos','anuncios','editor']:[]];
 return null;
}
const conValor=v=>v!==undefined && v!==null && v!==false && String(v).trim()!=='';
/** Crear un anuncio con el campo de clonar un video, o con «Agregar» (el video del usuario manda): es la función «clonar-video», de la etapa 5.
 *  Se decide mirando el cuerpo, porque la ruta es la misma que la de un anuncio cualquiera. */
export function cierresDeCuerpo(ruta,body={}) {
 const normal=rutaParaPermisos(ruta) ?? '',b=body && typeof body==='object'?body:{};
 // subir o publicar en Shopify desde una landing va por una ruta de Landings: es la función «publicar-shopify», de la etapa 5
 if(/^\/api\/landings\/[^/]+\/(reto|rapida)$/.test(normal))return ['shopify','publicar'].includes(b.accion)?['publicar-shopify']:[];
 if(normal!=='/api/anuncios')return [];
 const r=b.respuestas && typeof b.respuestas==='object'?b.respuestas:{};
 return b.estilo==='agregar' || conValor(r.clonar) || conValor(b.letraOriginal)?['clonar-video']:[];
}
export function negacionAccionNube(cuenta,ruta,body={},env=process.env) {
 const ent=entornoNube(env);if(!ent.nube)return null;
 const cerradas=cierresDeCuerpo(ruta,body).filter(id=>!abiertoId(id,ent));
 if(cerradas.length)return sinAbrir(cerradas);
 const grupos=gruposDeAccion(ruta,body);
 return grupos?negacionDeGrupos(cuenta,grupos,ent):null;
}

// Las acciones que trasladan o crean contenido entre dos secciones necesitan ambos accesos.
export function puedeAccion(cuenta,ruta,body={},env=process.env) {
 if(negacionAccionNube(cuenta,ruta,body,env))return false;
 if(!cuenta || cuenta.rol==='owner')return true;
 if(permisosSinPreparar(cuenta,ruta,'POST'))return false;
 const grupos=gruposDeAccion(ruta,body);
 if(!grupos)return true;
 return grupos.every(g=>tienePermiso({...cuenta,activo:true},...g));
}
export function porteroAcciones(req,res,next) {
 if(!['GET','HEAD','OPTIONS'].includes(req.method)) {
  const nube=negacionAccionNube(req.cuenta,req.path,req.body);
  if(nube)return res.status(nube.status).json({error:nube.error,codigo:nube.codigo});
 }
 if(!['GET','HEAD','OPTIONS'].includes(req.method) && !puedeAccion(req.cuenta,req.path,req.body)) {
  if(permisosSinPreparar(req.cuenta,req.path,req.method))return res.status(403).json({error:MENSAJE_PERMISOS_SIN_PREPARAR,codigo:CODIGO_PERMISOS_SIN_PREPARAR});
  return res.status(403).json({error:'Esta acción necesita permiso para las dos secciones que utiliza. Pide acceso al administrador.'});
 }
 next();
}
