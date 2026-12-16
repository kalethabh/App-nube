import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {supabase,llave,sellar,abrir,esperar,rutaSegura,idSeguro,origenPublico,LIMITE_ARCHIVO,textoArchivoGrande} from './comun.mjs';
import {puedeSolicitud,negacionNube,negacionDeEntradaLibre,MENSAJE_PERMISOS_SIN_PREPARAR,CODIGO_PERMISOS_SIN_PREPARAR} from '../../app/server/lib/permisos.js';
import {clavePase,leerPase} from '../../app/server/lib/landings/pase.js';
import {normalizarUrl} from '../../app/compartido/ruta-normal.js';
import {aplicarCabeceras,politicaDeHtml,esHttps,origenDeSubidas} from '../../app/compartido/cabeceras.js';
import {estadoDelMotor,paginaEstado,TEXTOS,mensajeDe} from './pagina-estado.mjs';
export const ENTREGA_VACIA={sobre:'',respuesta:null}; // lo que queda de un pedido ya entregado (ver soltarEntrega)
const LIBRE=/^\/(entrar(?:\?|$)|favicon\.|api\/acceso\/(?:entrar|registro|google(?:\/callback)?|salir)(?:\?|$)|mcp\/[a-zA-Z0-9_-]+(?:\?|$)|api\/inspiracion\/importar(?:\?|$))/;
const HOP=new Set(['host','connection','transfer-encoding','content-length','forwarded','x-forwarded-host','x-forwarded-proto','x-forwarded-for','x-vercel-id','x-kads-cuerpo']);
function cabeceras(req){return Object.entries(req.headers).filter(([k])=>!HOP.has(k) && !k.startsWith('x-vercel-') && !k.startsWith('x-kads-')).map(([k,v])=>[k,Array.isArray(v)?v.join(','):String(v)]);}
// (PRE-003) La dirección real de quien pide, la que Vercel pone en x-real-ip: una sola dirección válida o nada. Va DENTRO del pedido
// cifrado; el motor la pasa a la app con su código de control. Ninguna cabecera «x-kads-» de internet llega al motor (cabeceras()).
const direccionReal=req=>{const v=req.headers['x-real-ip'];return typeof v==='string' && net.isIP(v.trim())?v.trim():undefined;};
// Lo que la base contesta cuando algo NO existe (función, tabla o columna); los mismos criterios que faltaEnBase de lib/acceso.js.
const faltaEnBase=(estado,dato)=>estado===404 || ['PGRST202','PGRST205','42883','42P01','42703'].includes(String(dato?.code || ''));
export function sesion(req){const m=String(req.headers.cookie || '').match(/(?:^|;\s*)kads_sesion=([^;]*)/);try{return m?decodeURIComponent(m[1]):null;}catch{return null;}}
function json(res,st,d){res.statusCode=st;res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');res.end(JSON.stringify(d));}
// (T54, SEG-004) Sin una persona verificada (una sesión que Supabase reconoce; la sola presencia de una cookie no cuenta) el cuerpo de un pedido tiene como máximo
// 16 KB: lo que entra a la cola lo descarga el motor, y con 30 pedidos por minuto de 1 MB cualquiera podía gastar los 5 GB de descarga del mes en hora y media.
export const LIMITE_SIN_CUENTA=16*1024;
async function cuerpo(req,max=1024*1024){const a=[];let n=0;for await(const b of req){n+=b.length;if(n>max)throw Object.assign(new Error('Usa la subida directa para archivos grandes.'),{status:413});a.push(b);}return Buffer.concat(a);}
// La interfaz ya construida (app/dist), por si Vercel no la publica como estática: los archivos bajo el «root»
// de un Daemon no se publican, y el del motor es la raíz del repositorio. Sin pasar por la cola ni por el motor.
const TIPOS={'.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.json':'application/json','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.mp3':'audio/mpeg','.mp4':'video/mp4','.webm':'video/webm','.txt':'text/plain; charset=utf-8','.wasm':'application/wasm'};
export function servirEstatico(req,res,carpeta) {
 if(!carpeta || !['GET','HEAD'].includes(req.method || 'GET'))return false;
 let rel;try{rel=decodeURIComponent(String(req.url || '/').split('?')[0]);}catch{return false;}
 if(rel==='/' || rel==='/index.html' || rel.startsWith('/api/') || rel.includes('\\') || rel.includes('\0') || rel.split('/').some(x=>x==='..' || x.startsWith('.')))return false;
 const tipo=TIPOS[path.extname(rel).toLowerCase()];if(!tipo)return false;
 const base=path.resolve(carpeta),f=path.resolve(base,'.'+rel);if(!f.startsWith(base+path.sep))return false;
 let st;try{st=fs.statSync(f);}catch{return false;}
 if(!st.isFile())return false;
 res.statusCode=200;res.setHeader('Content-Type',tipo);res.setHeader('Content-Length',String(st.size));
 res.setHeader('Cache-Control',rel.startsWith('/assets/')?'public, max-age=31536000, immutable':'public, max-age=300');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='HEAD'){res.end();return true;}
 fs.createReadStream(f).on('error',()=>res.destroy()).pipe(res);return true;
}
const ESTATICOS=process.env.KADS_ESTATICOS || path.join(process.cwd(),'app','dist');
export function crearPuerta({sb=supabase(),key=llave(),origen=origenPublico(),fetcher=fetch,dormir=esperar,ahora=Date.now,estaticos=ESTATICOS,env=process.env,nube}={}) {
 // `nube:true` la trata como nube sin mirar el entorno: lo pasa api/puerta.mjs, la única llamada real (no depende de VERCEL=1). Sin él, se decide por
 // el entorno (KADS_NUBE=1 o VERCEL=1), como siempre; así las pruebas de otras cosas no cierran secciones por accidente.
 const cache=new Map(),pase=clavePase(key),sinFuncion=new WeakSet();
 async function identidad(req){
  const token=sesion(req);if(!token)return null;
  const hash=crypto.createHash('sha256').update(token).digest('hex'),c=cache.get(hash);if(c && c.hasta>ahora())return c.u;
  const r=await fetcher(`${process.env.KADS_SUPABASE_URL}/auth/v1/user`,{headers:{apikey:process.env.KADS_SUPABASE_ANON,Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
  const u=r.ok?await r.json():null;if(cache.size>1000)cache.clear();cache.set(hash,{u,hasta:ahora()+15000});return u;
 }
 async function usuario(req){
  const token=sesion(req),u=await identidad(req);if(!u?.id)return null;
  const llamar=funcion=>fetcher(`${process.env.KADS_SUPABASE_URL}/rest/v1/rpc/${funcion}`,{method:'POST',headers:{apikey:process.env.KADS_SUPABASE_ANON,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(10000)});
  const permiso=await llamar('kads_mi_acceso');
  if(!permiso.ok) {
   // PRE-005: si FALTA la función de permisos (no si la base falló un momento), el dueño se reconoce por su rol para poder actualizar;
   // cualquier otra persona queda fuera y se le dice qué SQL falta.
   if(!faltaEnBase(permiso.status,await permiso.json().catch(()=>null)))return null;
   sinFuncion.add(req);
   const viejo=await llamar('kads_mi_rol');if(!viejo.ok)return null;
   const fila=await viejo.json().catch(()=>null),rol=Array.isArray(fila)?fila[0]?.rol:fila?.rol;
   recordarAprobada(token,rol==='owner');
   return rol==='owner'?{...u,acceso:{rol:'owner',secciones:[],permisosPreparados:false}}:null;
  }
  const dato=await permiso.json(),rol=Array.isArray(dato)?dato[0]?.rol:dato?.rol;
  recordarAprobada(token,['owner','socio','empleado'].includes(rol));
  return ['owner','socio','empleado'].includes(rol)?{...u,acceso:Array.isArray(dato)?dato[0]:dato}:null;
 }
 // (SEG-004) ¿Es una cuenta APROBADA? Se recuerda 15 s, como la identidad, para no sumar una consulta por pedido. Solo decide cuánto puede mandar cada quien
 // (el tope del cuerpo y los pedidos por minuto); los permisos de cada sección los sigue mirando la app en cada pedido.
 // Solo se recuerda lo que Supabase contestó bien (lo anota usuario()). Si la consulta falla, no se recuerda nada y vale el último «sí» de esa sesión hasta 60 s:
 // un tropiezo de Supabase no le baja el cupo a quien está trabajando ni tumba su pedido. Sin un «sí» reciente, rige el cupo bajo.
 const aprobadas=new Map(),huellaDe=token=>crypto.createHash('sha256').update(token).digest('hex');
 function recordarAprobada(token,si){if(aprobadas.size>1000)aprobadas.clear();aprobadas.set(huellaDe(token),{si,desde:ahora()});}
 async function esAprobada(req){
  const token=sesion(req);if(!token)return false;
  const leer=ms=>{const c=aprobadas.get(huellaDe(token));return c && ahora()-c.desde<ms?c:null;};
  if(leer(15000))return leer(15000).si;
  try{await usuario(req);}catch{/* falla momentánea: decide lo último que se supo */}
  return leer(15000)?.si ?? leer(60000)?.si===true;
 }
 // El motivo de un 403 por falta de cuenta o de dueño: si es porque falta el SQL de permisos, lo dice.
 const negado=(res,req,error)=>sinFuncion.has(req)?json(res,403,{error:`${error} ${MENSAJE_PERMISOS_SIN_PREPARAR}`,codigo:CODIGO_PERMISOS_SIN_PREPARAR}):json(res,403,{error});
// (NUBE-007) El turno del motor, con su fase. Si la base aún no tiene las columnas del segundo SQL (400), se lee solo `vence`: la fila
 // llega sin fase y estadoDelMotor la trata como «sin datos» (turno vigente: se atiende como siempre).
 async function leerLider(){
  try{return (await sb.tabla('kads_motor_lider','id=eq.1&select=vence,fase,fase_desde,fallas,ultima_falla'))?.[0];}
  catch(e){if(e?.status!==400)throw e;return (await sb.tabla('kads_motor_lider','id=eq.1&select=vence'))?.[0];}
 }
 // (T54, D-072) Una entrega ya leída no se queda en Supabase: se borran el archivo de la salida (si lo hubo) y los tramos, y la fila del pedido se VACÍA
 // (sin sobre ni respuesta). La fila NO se borra: kads_motor_encolar cuenta esas filas del último minuto para el límite de pedidos por minuto, y borrarlas
 // dejaba pasar pedidos sin tope (SEG-001). La limpieza del motor la quita cuando vence. Una fila vaciada no vuelve a tomarse (solo se toman las
 // «pendiente») ni se marca «incierto» por un reinicio (eso solo pasa con las «trabajando» de otro turno, y una vaciada ya no tiene nada que repetir).
 // El archivo se borra primero: si no se pudo, la fila queda entera y la limpieza sabe qué archivo falta borrar.
 async function soltarEntrega(id,objeto){
  try{
   if(objeto)await sb.borrar('kads-transferencias',[objeto]);
   await sb.tabla('kads_motor_tramos',`pedido=eq.${id}`,{method:'DELETE'});
   await sb.tabla('kads_motor_pedidos',`id=eq.${id}&estado=neq.pendiente`,{method:'PATCH',body:ENTREGA_VACIA});
  }catch{/* la limpieza del motor lo recoge */}
 }
 // (SEG-004) El rechazo de un cuerpo de más de 16 KB sin persona verificada. Se responde sin llamar a kads_motor_encolar. Si hay una cookie de renovación (no prueba nada, pero dice
 // que la sesión pudo vencer), el mensaje y el código piden renovarla y reenviar: kads-nube.js lo hace solo, con el mismo texto que ya tenía la pantalla. Nada se ejecutó, así que reenviar es seguro.
 // Con una sesión buena pero sin cuenta aprobada (alguien recién registrado) no hay nada que renovar: se le dice que falta la aprobación.
 function cuerpoSinCuenta(res,req,verificada=false) {
  if(verificada)return json(res,413,{error:'Para enviar algo de más de 16 KB tu cuenta tiene que estar aprobada, y no pude confirmarlo. Pídele al administrador que la apruebe; si ya lo está, intenta de nuevo en un momento.',codigo:'CUENTA_SIN_APROBAR',limite:LIMITE_SIN_CUENTA});
  const renovable=/(?:^|;\s*)kads_refresco=[^;]+/.test(String(req.headers.cookie || ''));
  // (no se cierra la conexión: Node descarta el resto del cuerpo sin leerlo a la cola, y cerrarla con datos sin leer haría que el navegador perdiera este mensaje)
  return json(res,413,renovable
   ?{error:'Tu sesión venció y hay que renovarla antes de enviar esto (pesa más de 16 KB). Se renueva sola: vuelve a enviarlo y no pierdes lo que escribiste.',codigo:'SESION_POR_RENOVAR',limite:LIMITE_SIN_CUENTA}
   :{error:'Para enviar algo de más de 16 KB tienes que entrar a Kads con tu cuenta. Entra de nuevo y vuelve a intentarlo.',codigo:'CUERPO_SIN_CUENTA',limite:LIMITE_SIN_CUENTA});
 }
 // GET /api/nube/estado: 120 por minuto y dirección, contados aquí (cada instancia de la puerta cuenta lo suyo).
 const consultas=new Map();
 function esperaPorLimite(req){
  const clave=direccionReal(req) || req.socket?.remoteAddress || 'sin-ip',t=ahora(),v=consultas.get(clave);
  if(!v || t-v.inicio>=60000){if(consultas.size>5000)consultas.clear();consultas.set(clave,{inicio:t,n:1});return 0;}
  v.n++;return v.n>120?Math.max(1,Math.ceil((v.inicio+60000-t)/1000)):0;
 }
 // Quien no es dueño ve solo `estado`; el dueño, además desde cuándo, el último respaldo, la última copia fuera de Supabase y el peso en GB.
 async function estadoNube(req,res){
  if(!['GET','HEAD'].includes(req.method || 'GET')){res.setHeader('Allow','GET, HEAD');return json(res,405,{error:'Usa GET.'});}
  const espera=esperaPorLimite(req);
  if(espera){res.setHeader('Retry-After',String(espera));return json(res,429,{error:'Demasiadas consultas. Prueba de nuevo en un momento.',codigo:'DEMASIADAS_CONSULTAS'});}
  let lider,pesos=null,dueno=false;
  try{
   lider=await leerLider();
   if(sesion(req)){try{dueno=(await usuario(req))?.acceso?.rol==='owner';}catch{dueno=false;}}
   if(dueno){
    try{pesos=(await sb.tabla('kads_motor_estado','id=eq.1&select=actualizado,copia_externa,bytes_activos'))?.[0] || null;}
    catch(e){if(e?.status!==400)throw e;pesos=(await sb.tabla('kads_motor_estado','id=eq.1&select=actualizado'))?.[0] || null;}
   }
  }catch{return json(res,503,{error:'No se pudo consultar el estado de Kads. Intenta de nuevo en unos segundos.'});}
  const e=estadoDelMotor(lider,ahora());
  if(e.legado)return json(res,503,{error:'Falta preparar la base de datos: corre supabase-motor-2.sql en Supabase.',codigo:'SQL_SIN_PREPARAR'});
  if(!dueno)return json(res,200,{estado:e.estado});
  const iso=v=>{const t=Date.parse(v);return Number.isFinite(t)?new Date(t).toISOString():null;},bytes=pesos?.bytes_activos;
  return json(res,200,{estado:e.estado,desde:e.desde,respaldo:iso(pesos?.actualizado),copiaExterna:iso(pesos?.copia_externa),gb:bytes===null || bytes===undefined || !Number.isFinite(Number(bytes))?null:Math.floor(Number(bytes)/1024**3*1000)/1000});
 }
 return async function puerta(req,res){
  let ruta;
  // (PRE-004) Las cabeceras de protección en TODA respuesta de la puerta (la entrada, archivos, JSON, errores). Lo que conteste el
  // motor (su política propia, la de las landings aisladas, los adjuntos con sandbox) reemplaza estas al copiarse más abajo: no se duplica.
  // HSTS solo si la conexión llegó por HTTPS (Vercel lo avisa en x-forwarded-proto).
  // La puerta es siempre la nube: suma a connect-src el origen exacto de Supabase para las subidas directas (kads-nube.js), si KADS_SUPABASE_URL es https.
  aplicarCabeceras(res,{https:esHttps(req),origenSubidas:origenDeSubidas({KADS_NUBE:'1',KADS_SUPABASE_URL:process.env.KADS_SUPABASE_URL})});
  try {
   // La ruta normal (PRE-001, app/compartido/ruta-normal.js): sin «//», «/./», «..» ni letras en %XX, y con las partes fijas del
   // comienzo en minúscula. Lo que se encola al motor y lo que miran las reglas de abajo es esa ruta; `gate` es la misma
   // en minúsculas y sin barra final (con su consulta) y solo sirve para decidir. Una codificación inválida es un 400.
   const normal=normalizarUrl(req.url || '/');
   if(!normal.ok)return json(res,400,{error:normal.motivo});
   ruta=rutaSegura(normal.url);
   // Lo interno del motor (/__kads_…) no se atiende desde internet, venga como venga escrito.
   if(/^\/__kads_/i.test(normal.ruta))return json(res,404,{error:'No existe.'});
   const gate=normal.ruta+(ruta.includes('?')?ruta.slice(ruta.indexOf('?')):'');
   // El dominio de producción es fijo; un Host o cabecera de proxy no puede alterar el callback de Google.
   if(req.headers.host && req.headers.host!==new URL(origen).host)return json(res,421,{error:'Usa la dirección de producción de Kads.'});
   // (NUBE-012) Antes de la etapa 5 el conector de Claude no existe (404, aunque la clave sea buena) y el botón de Chrome de Inspiración tampoco
   // abre: ninguno de los dos pasa por el ingreso, así que se cierran aquí, antes de encolar nada. KADS_ETAPA se lee en cada pedido.
   const envPuerta=nube===true?{...env,KADS_NUBE:'1'}:env;
   const entrada=negacionDeEntradaLibre(gate,envPuerta);
   if(entrada)return json(res,entrada.status,{error:entrada.error,...(entrada.codigo?{codigo:entrada.codigo}:{})});
   if(normal.ruta==='/api/nube/estado')return await estadoNube(req,res);
   if(servirEstatico({method:req.method,url:ruta},res,estaticos))return;
   const metodo=req.method || 'GET',escritura=!['GET','HEAD','OPTIONS'].includes(metodo);
   if(escritura && (req.headers.origin && req.headers.origin!==origen || req.headers['sec-fetch-site']==='cross-site') && !/^\/(mcp\/|api\/inspiracion\/importar)/.test(gate))return json(res,403,{error:'Solo desde Kads.'});
   if(normal.ruta==='/api/nube/subida') {
    if(metodo!=='POST')return json(res,405,{error:'Usa POST.'});
    const u=await usuario(req);if(!u)return negado(res,req,'Entra con una cuenta aprobada.');
    const d=JSON.parse((await cuerpo(req,16384)).toString()),destinoNormal=normalizarUrl(d.ruta);
    if(!destinoNormal.ok)return json(res,400,{error:destinoNormal.motivo});
    const destino=rutaSegura(destinoNormal.url);
    if(!destinoNormal.ruta.startsWith('/api/') || destinoNormal.ruta.startsWith('/api/nube/') || !['POST','PUT','PATCH'].includes(d.metodo))return json(res,400,{error:'Subida inválida.'});
    const cuentaSubida={...u.acceso,activo:true},rutaSubida=destino.split('?')[0],deNube=negacionNube(cuentaSubida,rutaSubida,d.metodo,envPuerta);
    if(deNube)return json(res,deNube.status,{error:deNube.error,codigo:deNube.codigo}); // NUBE-012 / NUBE-014: etapa cerrada o IA de textos solo del dueño
    if(!puedeSolicitud(cuentaSubida,rutaSubida,d.metodo,envPuerta))return json(res,403,{error:'No tienes permiso para subir archivos en esa sección.'});
    // (T54, D-072) El plan gratis de Supabase guarda archivos de hasta 50 MB: se rechaza aquí, antes de pedir ninguna subida (el navegador ya lo revisó antes de enviar).
    if(!Number.isSafeInteger(d.bytes) || d.bytes<1)return json(res,400,{error:'Subida inválida.'});
    if(d.bytes>LIMITE_ARCHIVO)return json(res,413,{error:textoArchivoGrande(d.bytes),codigo:'ARCHIVO_MUY_GRANDE',limite:LIMITE_ARCHIVO});
    const id=crypto.randomUUID(),obj=`entradas/${id}`;
    await sb.rpc('kads_motor_nueva_subida',{p_id:id,p_usuario:u.id,p_ruta:destino,p_metodo:d.metodo,p_objeto:obj});
    return json(res,200,{id,url:await sb.subirFirmado('kads-transferencias',obj)});
   }
   // Los enlaces MCP/importación conservan su portero propio dentro del motor.
   // Una landing aislada no manda la cookie: sus archivos entran con su pase firmado.
   const conPase=!escritura && Boolean(leerPase(ruta,pase)?.vale);
   if(!LIBRE.test(gate) && !conPase && !sesion(req) && !/(?:^|;\s*)kads_refresco=[^;]+/.test(String(req.headers.cookie || ''))) {
    if(gate.startsWith('/api/') || gate.startsWith('/archivos/'))return json(res,401,{error:'Entra en Kads.'});
    res.statusCode=303;res.setHeader('Location','/entrar');res.end();return;
   }
   // (D-075) La nube se actualiza sola cuando se fusiona en `main`: no hay botón. Quien pide «Actualizar» (solo el administrador; los demás, su 403) recibe
   // un 409 claro y no se encola nada. Las demás rutas de actualizar (ZIP local) siguen cerradas en la nube.
   if(escritura && (/^\/api\/actualizar(?:\/|\?|$)/.test(gate) || gate==='/api/github/actualizar')) {
    const u=await usuario(req);if(u?.acceso?.rol!=='owner')return negado(res,req,'Solo el administrador actualiza Kads.');
    return json(res,409,{error:['/api/actualizar/publica','/api/github/actualizar','/api/actualizar/cancelar'].includes(gate)?'La nube se actualiza sola cuando se fusiona un cambio en main; no hace falta pulsar nada.':'En la nube no se actualiza con un ZIP: se actualiza sola desde main. Los ZIP locales se conservan para Mac y Contabo.',codigo:'SE_ACTUALIZA_SOLA'});
   }
   // (NUBE-007) Si el motor no está «listo» (apagado, restaurando o con una falla) no se encola nada: el pedido esperaría sin respuesta.
   // Una página con lo que pasa y qué hacer, o un JSON con el mismo texto y un `codigo`.
   const turno=estadoDelMotor(await leerLider(),ahora());
   if(turno.estado!=='listo'){
    const texto=TEXTOS[turno.estado];
    if(metodo==='GET' && String(req.headers.accept || '').includes('text/html') && !gate.startsWith('/api/')){
     const aviso=paginaEstado(turno.estado);
     res.statusCode=503;res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/html; charset=utf-8');
     res.setHeader('Content-Security-Policy',politicaDeHtml(aviso)); // sus estilos van dentro: se permiten por su huella, no con unsafe-inline
     res.end(aviso);return;
    }
    if(turno.estado==='preparando')res.setHeader('Retry-After','10');
    return json(res,503,{error:mensajeDe(turno.estado),codigo:texto.codigo});
   }
   let body,objeto;
   const persona=await identidad(req); // la misma consulta (guardada 15 s) que ya se hacía después; ahora antes de leer el cuerpo
   const aprobada=Boolean(persona?.id) && await esAprobada(req);
   if(req.headers['x-kads-cuerpo']) {
    const id=String(req.headers['x-kads-cuerpo']);if(!idSeguro(id))return json(res,400,{error:'Subida inválida.'});
    const u=await usuario(req);if(!u)return negado(res,req,'Entra con una cuenta aprobada.');
    objeto=await sb.rpc('kads_motor_usar_subida',{p_id:id,p_usuario:u.id,p_ruta:ruta,p_metodo:metodo});
    if(!objeto)return json(res,400,{error:'La subida venció, ya fue usada o pertenece a otro pedido.'});
   }else if(escritura) {
    // Más de 16 KB exige una cuenta APROBADA, no solo una sesión: registrarse no abre la descarga del mes.
    const verificada=Boolean(persona?.id),largo=req.headers['content-length'],tope=aprobada?1024*1024:LIMITE_SIN_CUENTA;
    // Sin Content-Length (chunked) no se sabe de antemano: cuerpo() corta al pasar del tope. Con él, ni se empieza a leer.
    if(!aprobada && Number(largo)>tope)return cuerpoSinCuenta(res,req,verificada);
    try{body=(await cuerpo(req,tope)).toString('base64');}catch(e){if(!aprobada && e?.status===413)return cuerpoSinCuenta(res,req,verificada);throw e;}
   }
   const id=crypto.randomUUID(),cliente=crypto.createHmac('sha256',key).update(aprobada?persona.id:String(req.headers['x-real-ip'] || req.socket?.remoteAddress || 'sin-ip')).digest('hex');
   // 600 por minuto solo para cuentas aprobadas. A las demás, 30 contados por dirección: registrar varias cuentas no suma.
   await sb.rpc('kads_motor_encolar',{p_id:id,p_cliente:cliente,p_sobre:sellar({ruta,metodo,headers:cabeceras(req),body,objeto,ip:direccionReal(req)},key),p_limite:aprobada?600:conPase?300:30});
   const inicio=ahora();let n=-1,iniciado=false;
   while(ahora()-inicio<770000 && !res.destroyed){
    const [p]=await sb.tabla('kads_motor_pedidos',`id=eq.${id}&select=estado,respuesta`);
    if(p?.estado==='incierto')return json(res,503,{error:'El motor se reinició durante este pedido. Revisa su estado antes de repetirlo.',revisar:true});
    if(p?.respuesta) {
     const r=abrir(p.respuesta,key);
     if(!iniciado) {
      res.statusCode=r.status;const cookies=[];
      for(const [k,v] of r.headers || []){if(k==='set-cookie')cookies.push(v);else if(!HOP.has(k))res.setHeader(k,v);}
      if(cookies.length)res.setHeader('Set-Cookie',cookies);
      res.setHeader('Cache-Control','private, no-store');iniciado=true;
     }
     if(r.stream) {
      const partes=await sb.tabla('kads_motor_tramos',`pedido=eq.${id}&n=gt.${n}&order=n.asc&limit=100`);
      for(const x of partes){const b=abrir(x.sobre,key);res.write(Buffer.from(b.body,'base64'));n=x.n;}
      if(r.fin && partes.length<100){await soltarEntrega(id,null);res.end();return;}
     }else {
      if(metodo==='HEAD'){await soltarEntrega(id,r.objeto);res.end();return;}
      if(r.objeto) {
       // Ya leída (o fallida a medias: quien pide vuelve a pedir), la salida no se queda en Supabase.
       try{
        const origenArchivo=await fetcher(await sb.firmar('kads-transferencias',r.objeto,60),{signal:AbortSignal.timeout(120000)});
        if(!origenArchivo.ok)throw new Error('No se pudo entregar el archivo.');
        await pipeline(Readable.fromWeb(origenArchivo.body),res);
       }finally{await soltarEntrega(id,r.objeto);}
       return;
      }
      let bytes=Buffer.from(r.body || '','base64');
      if((r.headers || []).some(([k,v])=>k==='content-type' && v.includes('text/html'))) {
       bytes=Buffer.from(bytes.toString().replace(/<head([^>]*)>/i,'<head$1><meta name="kads-nube" content="1"><script src="/kads-nube.js"></script>'));
       res.removeHeader('content-length');res.removeHeader('etag');
      }
      await soltarEntrega(id,null);
      res.end(bytes);return;
     }
    }
    await dormir(p?.respuesta?250:150);
   }
   // (SEG-004) Si el cliente cortó (o pasó el tiempo) y el pedido seguía pendiente, queda cancelado («incierto», el motor ya no lo toma) y se le quita el cuerpo: así no llena la base
   // hasta que la limpieza lo recoja. kads_motor_cancelar solo toca los pendientes: si devuelve true, nadie lo había tomado ni lo tomará. Si el motor ya lo tomó, no se toca.
   if(await sb.rpc('kads_motor_cancelar',{p_id:id}).catch(()=>false)===true)await sb.tabla('kads_motor_pedidos',`id=eq.${id}&estado=eq.incierto`,{method:'PATCH',body:ENTREGA_VACIA}).catch(()=>{});
   if(res.destroyed)return;
   if(!res.headersSent)json(res,504,{error:'El pedido sigue sin respuesta. Revisa su estado antes de repetirlo.'});else res.end();
  }catch(e){if(!res.headersSent)json(res,e.status===413?413:503,{error:e.status===413?e.message:'No se pudo conectar con el motor. Revisa el estado antes de repetir el pedido.'});else res.end();}
 };
}
