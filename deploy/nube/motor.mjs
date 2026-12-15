// El mismo servidor Express y los mismos generadores. Supabase solo transporta los pedidos y conserva el estado.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {supabase,llave,abrir,sellar,esperar,origenPublico,rutaSegura,pedirLocal,idSeguro} from './comun.mjs';
import {crearEstado} from './estado.mjs';
import {clavePase} from '../../app/server/lib/landings/pase.js';
const ESCRITURA=m=>!['GET','HEAD','OPTIONS'].includes(m);
// (NUBE-008) Revisión de vida: GET /vida en el puerto interno 8080, sin pasar por la app. Responde 200 si el ciclo del supervisor avanzó
// en el último minuto y 503 si no. Esperar el turno o restaurar los datos cuenta como avanzar (un pulso mientras no entra al ciclo
// principal); una vez en el ciclo principal solo cuentan sus vueltas, así que un ciclo atascado se nota aunque el proceso siga vivo.
// Vercel la consulta cada 30 s y reinicia tras 6 fallas seguidas (vercel.json): 1 minuto + 3 minutos = los 4 minutos de NUBE-008.
export const VIDA={puerto:8080,ruta:'/vida',maximoMs:60000};
// También mira que la app conteste (/__kads_motor, cada 15 s con 5 s de espera): si pasa un minuto seguido sin una sola respuesta, 503; una
// respuesta reinicia la cuenta. No cuenta antes de que el supervisor la arranque, y mientras arranca o se reinicia por «Actualizar» solo
// vale hasta su propio tope (exentarApp): pasado el tope, la falta de respuesta cuenta.
export const TOPE_ARRANQUE_APP_MS=200000,TOPE_ACTUALIZAR_MS=600000,TOMAR_MS=20000;
export function crearVida({ahora=Date.now,maximoMs=VIDA.maximoMs}={}) {
 let ultimo=ahora(),ultimaApp=0,exentaHasta=0,vigilada=false;
 return {
  marcar(){ultimo=ahora();},
  appRespondio(){ultimaApp=ahora();vigilada=true;},
  exentarApp(ms){const t=ahora();vigilada=true;if(ms>0){ultimaApp=t;exentaHasta=t+ms;}else exentaHasta=0;},
  vive(){const t=ahora();if(t-ultimo>maximoMs)return false;return !vigilada || t<exentaHasta || t-ultimaApp<=maximoMs;},
 };
}
export function servirVida(vida,{puerto=VIDA.puerto,ruta=VIDA.ruta}={}) {
 const servidor=http.createServer((req,res)=>{
  const aqui=String(req.url || '').split('?')[0];
  if(aqui!==ruta || !['GET','HEAD'].includes(req.method || 'GET')){res.statusCode=404;res.end();return;}
  const vive=vida.vive();
  res.statusCode=vive?200:503;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({ok:vive}));
 });
 // Sin el puerto, el motor sigue: la consulta de Vercel fallaría y lo reiniciaría, que es lo que se ve.
 servidor.on('error',e=>console.error(`[nube] La revisión de vida no pudo abrir el puerto ${puerto} (${e.code || 'error'}).`));
 return new Promise(r=>{servidor.once('listening',()=>r(servidor));servidor.once('error',()=>r(null));servidor.listen(puerto);});
}
const entero=(v,min,max,porOmision)=>{const n=Number(v);return Number.isInteger(n) && n>=min && n<=max?n:porOmision;};
// La revisión de vida se abre UNA vez por proceso: arrancar.mjs la levanta antes de copiar la imagen (que puede tardar) y iniciarMotor
// usa esa misma (el mismo servidor y la misma `vida`; el puerto no se suelta ni se abre dos veces). Mientras no entra al ciclo principal
// un pulso la mantiene en 200: durante la copia, solo hasta `topeCopiaMs` (una copia colgada sin fin termina en 503 y Vercel reinicia);
// después, sin tope (esperar turno o restaurar 20 minutos no es estar trabado).
// KADS_VIDA_MS y KADS_TOPE_COPIA_MS solo acortan los 60 s y los 10 minutos (pruebas); KADS_PUERTO_VIDA cambia el puerto (pruebas).
export const TOPE_COPIA_MS=600000;
let abierta=null;
export async function abrirVida() {
 if(abierta)return abierta;
 const maximoMs=entero(process.env.KADS_VIDA_MS,1000,VIDA.maximoMs,VIDA.maximoMs),cadaMs=Math.min(5000,Math.floor(maximoMs/4));
 const topeCopiaMs=entero(process.env.KADS_TOPE_COPIA_MS,1000,TOPE_COPIA_MS,TOPE_COPIA_MS);
 const vida=crearVida({maximoMs}),t0=Date.now();
 const estado={copiando:true,enCiclo:false};
 const pulso=setInterval(()=>{if(estado.enCiclo || estado.copiando && Date.now()-t0>topeCopiaMs)return;vida.marcar();},cadaMs);
 const servidor=await servirVida(vida,{puerto:entero(process.env.KADS_PUERTO_VIDA,1,65535,VIDA.puerto)});
 return abierta={vida,servidor,cadaMs,maximoMs,pulso,copiaTerminada(){estado.copiando=false;vida.marcar();},entrarEnCiclo(){estado.enCiclo=true;vida.marcar();}};
}
export async function ejecutarPedido({pedido,sb,key,dueno,cerca,estado,urlLocal,origen,fetcher=pedirLocal,desplegar,estaActualizando=()=>false,control}) {
 const contestar=(dato,final=true)=>sb.rpc('kads_motor_contestar',{p_dueno:dueno,p_cerca:cerca,p_id:pedido.id,p_sobre:sellar(dato,key),p_final:final});
 let entrada;
 try {
  entrada=abrir(pedido.sobre,key);rutaSegura(entrada.ruta);
  if(entrada.actualizar){const d=await desplegar();await contestar({status:d.ok?200:409,headers:[['content-type','application/json']],body:Buffer.from(JSON.stringify(d)).toString('base64')});return;}
  const headers=new Headers(entrada.headers);headers.set('host',new URL(origen).host);headers.set('x-forwarded-proto','https');
  headers.delete('content-length');headers.delete('connection');headers.delete('accept-encoding');
  // (PRE-003) La dirección real que la puerta selló y el código de control de este arranque, solo en las rutas que cuentan intentos; cualquier «x-kads-» del pedido se borra primero.
  for(const k of [...headers.keys()])if(k.startsWith('x-kads-'))headers.delete(k);
  if(control && net.isIP(entrada.ip) && /^\/api\/acceso\/(?:entrar|registro|codigo|verificar)$/.test(new URL(`${urlLocal}${entrada.ruta}`).pathname))headers.set('x-kads-ip',entrada.ip),headers.set('x-kads-control',control);
  let body=entrada.body?Buffer.from(entrada.body,'base64'):undefined;
  if(entrada.objeto)body=await sb.stream('kads-transferencias',entrada.objeto);
  const r=await fetcher(`${urlLocal}${entrada.ruta}`,{method:entrada.metodo,headers,body:ESCRITURA(entrada.metodo)?body:undefined,...(entrada.objeto?{duplex:'half'}:{}),redirect:'manual',signal:AbortSignal.timeout(780000)});
  const hs=[...r.headers].filter(([k])=>!['set-cookie','connection','transfer-encoding','content-encoding','content-length'].includes(k));
  for(const v of r.headers.getSetCookie?.() || [])hs.push(['set-cookie',v]);
  const tipo=r.headers.get('content-type') || '';
  if(tipo.includes('text/event-stream')) {
   await contestar({status:r.status,headers:hs,stream:true},false);
   let n=0;const inicio=Date.now();
   for await(const b of r.body) {
    const ok=await sb.rpc('kads_motor_tramo',{p_dueno:dueno,p_cerca:cerca,p_id:pedido.id,p_n:n++,p_sobre:sellar({body:Buffer.from(b).toString('base64')},key)});
    if(!ok || Date.now()-inicio>60000){await r.body.cancel?.().catch(()=>{});break;}
   }
   await contestar({status:r.status,headers:hs,stream:true,fin:true});return;
  }
  let respuesta={status:r.status,headers:hs};
  const largo=Number(r.headers.get('content-length'));
  if(!/text\/html/.test(tipo) && (!largo || largo>512*1024) && r.body) {
   const temporal=await fs.mkdtemp(path.join(os.tmpdir(),'kads-entrega-')),f=path.join(temporal,'archivo');
   try{await pipeline(Readable.fromWeb(r.body),createWriteStream(f));const st=await fs.stat(f),obj=`salidas/${pedido.id}`;
    if(st.size>512*1024){await sb.putStream('kads-transferencias',obj,createReadStream(f),st.size,tipo);respuesta={...respuesta,objeto:obj,tipo};}
    else respuesta.body=(await fs.readFile(f)).toString('base64');
   }finally{await fs.rm(temporal,{recursive:true,force:true});}
  }else respuesta.body=Buffer.from(await r.arrayBuffer()).toString('base64');
  if(entrada.ruta==='/api/estado' && estaActualizando() && respuesta.body){const d=JSON.parse(Buffer.from(respuesta.body,'base64'));d.servidor={...d.servidor,reinicioPedido:true};respuesta.body=Buffer.from(JSON.stringify(d)).toString('base64');}
  if(ESCRITURA(entrada.metodo))await estado.guardar();
  if(!await contestar(respuesta))throw new Error('Se perdió el turno del motor.');
 }catch(e){await contestar({status:503,headers:[['content-type','application/json']],body:Buffer.from(JSON.stringify({error:'El pedido no pudo completarse. Revisa su estado antes de repetirlo.',revisar:true})).toString('base64')}).catch(()=>{});}
 finally{if(entrada?.objeto)await sb.borrar('kads-transferencias',[entrada.objeto]).catch(()=>{});}
}
export async function iniciarMotor() {
 if(!process.env.KADS_SUPABASE_ANON)throw new Error('El motor en nube requiere el acceso con cuentas de Kads.');
 // La revisión de vida contesta desde el primer segundo (arrancar.mjs ya la abrió antes de copiar la imagen), también mientras espera el turno o restaura.
 const abierto=await abrirVida(),{vida,pulso,cadaMs,maximoMs}=abierto;abierto.copiaTerminada();
 const sb=supabase(),key=llave(),origen=origenPublico(),dueno=crypto.randomUUID();
 const raiz=path.resolve(process.env.KADS_RAIZ || path.join(path.dirname(fileURLToPath(import.meta.url)),'../..'));
 const hogar=process.env.KADS_HOME;
 let cerca=null,vence=0,hijo=null,saliendo=false,actualizando=false;
 const matar=()=>{if(hijo?.pid)try{process.kill(-hijo.pid,'SIGKILL');}catch{};};
 // Nunca se escribe el estado ni se atiende con dos motores a la vez, incluso durante un redeploy.
 async function renovar(){if(cerca!==null && Date.now()>vence)throw new Error('Turno vencido.');const f=await sb.rpc('kads_motor_arrendar',{p_dueno:dueno});if(f===null || cerca!==null && Number(f)!==Number(cerca))throw new Error('Otro motor tiene el turno.');cerca=f;vence=Date.now()+70000;}
 while(cerca===null){vida.marcar();try{await renovar();}catch{await esperar(5000);}}
 // (NUBE-007) La fase se anota apenas hay turno («preparando») y al quedar atendiendo («listo»). Si una anotación falla, el latido la repite;
 // quien no tiene el turno vigente no puede anotar nada (la base lo rechaza).
 let faseDeseada='preparando',faseAnotada=null,anotando=null;
 const anotarFase=()=>{
  if(anotando)return anotando;
  const p=(async()=>{try{while(faseDeseada!==faseAnotada){const f=faseDeseada;if(!await sb.rpc('kads_motor_fase',{p_dueno:dueno,p_cerca:cerca,p_fase:f}))break;faseAnotada=f;}}catch{console.error('[nube] No se pudo anotar la fase del motor; se reintentará.');}})().finally(()=>{if(anotando===p)anotando=null;});
  return anotando=p;
 };
 // `renovando`: las renovaciones en vuelo; salir() las espera todas antes de soltar el turno (una que llega después lo volvería a tomar).
 // Puede haber más de una: si una se cuelga, la siguiente salva el turno.
 const renovando=new Set();
 const latido=setInterval(()=>{const r=renovar().then(()=>anotarFase(),()=>{if(Date.now()>vence){matar();process.exit(1);}}).finally(()=>renovando.delete(r));renovando.add(r);},15000);
 anotarFase();
 // (NUBE-005) El respaldo sube lo liviano y publica primero; los archivos grandes van en una fila aparte. Antes de apagar o actualizar se llama a vaciar().
 const base=crearEstado({raiz,hogar,key,segundoPlano:true,almacen:{put:(n,b)=>sb.put('kads-motor',n,b),get:n=>sb.get('kads-motor',n),listar:c=>sb.listar('kads-motor',c),borrar:ns=>sb.borrar('kads-motor',ns)},
  publicar:async objeto=>{if(!await sb.rpc('kads_motor_guardar',{p_dueno:dueno,p_cerca:cerca,p_objeto:objeto}))throw new Error('No se pudo confirmar el respaldo.');},
  leerActual:async()=> (await sb.tabla('kads_motor_estado','id=eq.1&select=objeto'))?.[0]?.objeto});
 // (NUBE-005) La hora hasta la que el respaldo ya cubre lo escrito (informe().cubreDesde) va en un archivo FUERA de lo respaldado
 // (carpeta del supervisor, que la app solo lee): produccion/marca-pedido.js espera a que sea posterior a la marca de cada pedido de pago.
 const carpetaHora=await fs.mkdtemp(path.join(os.tmpdir(),'kads-respaldo-'));await fs.chmod(carpetaHora,0o755);
 const archivoHora=path.join(carpetaHora,'hora.json');let horaEscrita=0;
 async function anotarHora(){const c=base.informe().cubreDesde;if(!c || c<=horaEscrita)return;const t=`${archivoHora}.tmp`;await fs.writeFile(t,JSON.stringify({cubreDesde:c,escrito:Date.now()}),{mode:0o644});await fs.rename(t,archivoHora);horaEscrita=c;}
 // Después de cada guardado, salga bien o mal (un fallo no retrocede la hora: solo cuenta lo que sí se publicó).
 const conHora=fn=>async()=>{try{return await fn();}finally{await anotarHora().catch(()=>{});}};
 const estado={...base,guardar:conHora(base.guardar),vaciar:conHora(base.vaciar)};
 try{await estado.restaurar();await anotarHora().catch(()=>{});}catch{clearInterval(latido);clearInterval(pulso);throw new Error('No se pudo restaurar el estado. El motor no arrancó para proteger tus datos.');}
 // (NUBE-007) Cuánto pesan los datos activos, para avisar al dueño. Solo se anota si cambió; sin respaldo publicado aún, la base dice que no y se repite.
 let medido=null;
 const medir=async()=>{try{const b=Math.round(base.informe().bytesActivos);if(!Number.isFinite(b) || b===medido)return;if(await sb.rpc('kads_motor_medir',{p_dueno:dueno,p_cerca:cerca,p_bytes:b}))medido=b;}catch{console.error('[nube] No se pudo anotar el peso de los datos; se reintentará.');}};
 medir();const pesar=setInterval(medir,60000);
 const urlLocal=`http://127.0.0.1:${process.env.PUERTO || '4455'}`;
 if(process.getuid?.()===0){const {execFileSync}=await import('node:child_process');execFileSync('chown',['-R','10001:10001',raiz,...(hogar?[hogar]:[])]);}
 const control=crypto.randomBytes(32).toString('hex');
 const entorno={...process.env,HOME:hogar || process.env.HOME,KADS_NUBE:'1',KADS_RESPALDO_HORA:archivoHora,KADS_CONTROL_MOTOR:control,KADS_PASE_CLAVE:clavePase(key),AIA_SUPERVISADO:'1',ANUNCIOS_DOMINIO:new URL(origen).host,KADS_URL_PUBLICA:origen};
 for(const k of ['KADS_CIFRADO','KADS_SUPABASE_SERVICE_ROLE','VERCEL_OIDC_TOKEN','KADS_DEPLOY_HOOK'])delete entorno[k];
 for(const k of Object.keys(entorno))if(k.startsWith('VERCEL_'))delete entorno[k];
 hijo=spawn(process.execPath,['app/server/index.js'],{cwd:raiz,detached:true,stdio:'inherit',...(process.getuid?.()===0?{uid:10001,gid:10001}:{}),env:entorno});
 hijo.once('exit',()=>{if(!saliendo)process.exit(1);});
 vida.exentarApp(TOPE_ARRANQUE_APP_MS); // arrancando: su silencio no cuenta, hasta su tope
 // El host del servidor sigue protegido aunque la prueba interna use loopback.
 for(let i=0;i<180;i++){try{await fetch(urlLocal+'/entrar',{redirect:'manual',signal:AbortSignal.timeout(1000)});break;}catch{if(i===179)throw new Error('El motor no arrancó.');await esperar(1000);}}
 // (NUBE-008) Con la app arriba, el supervisor le pregunta cada 15 s (5 s de espera), FUERA del ciclo principal: una app congelada no se nota en
 // las vueltas del supervisor. Cualquier respuesta cuenta (una app ocupada que contesta tarde está viva); no contesta durante 1 minuto = /vida 503.
 vida.appRespondio();vida.exentarApp(0);
 let preguntando=false;
 const vigiaApp=setInterval(async()=>{
  if(preguntando)return;preguntando=true;
  try{const r=await pedirLocal(urlLocal+'/__kads_motor',{headers:{'x-kads-control':control},signal:AbortSignal.timeout(Math.min(5000,Math.max(300,Math.floor(maximoMs/3))))});await r.arrayBuffer();if(r.status<500)vida.appRespondio();}catch{/* sin respuesta: la cuenta sigue */}finally{preguntando=false;}
 },Math.min(15000,Math.floor(maximoMs/4)));
 let guardando=false;
 const respaldo=setInterval(async()=>{if(guardando)return;guardando=true;try{await estado.guardar();}catch{console.error('[nube] Respaldo pendiente; se reintentará.');}finally{guardando=false;}},5000);
 // Versiones viejas y bloques sin uso: a los 10 minutos de arrancar y luego cada 6 horas, para no llenar Storage.
 const podar=async()=>{try{const r=await estado.limpiar();if(r)console.log(`[nube] Respaldo podado: ${r.versionesBorradas} versiones y ${r.bloquesBorrados} bloques sin uso.`);}catch{console.error('[nube] Poda del respaldo pendiente; se reintentará.');}};
 const poda1=setTimeout(podar,600000),poda=setInterval(podar,21600000);
 const limpieza=setInterval(async()=>{try{
  const antes=encodeURIComponent(new Date(Date.now()-86400000).toISOString());
  const viejos=await sb.tabla('kads_motor_pedidos',`vence=lt.${antes}&select=id&limit=100`);
  const subidas=await sb.tabla('kads_motor_subidas',`vence=lt.${antes}&select=id,objeto&limit=100`);
  await sb.borrar('kads-transferencias',[...viejos.map(x=>`salidas/${x.id}`),...subidas.map(x=>x.objeto)]);
  for(const x of viejos)await sb.tabla('kads_motor_pedidos',`id=eq.${x.id}`,{method:'DELETE'});
  for(const x of subidas)await sb.tabla('kads_motor_subidas',`id=eq.${x.id}`,{method:'DELETE'});
 }catch{console.error('[nube] Limpieza temporal pendiente.');}},60000);
 const activos=new Set(),escrituras=new Set();
 async function desplegar(){
  if(actualizando)return {ok:false,mensaje:'La actualización ya está en curso.'};
  const r=await pedirLocal(urlLocal+'/__kads_motor',{headers:{'x-kads-control':control},signal:AbortSignal.timeout(3000)});
  if(!r.ok || (await r.json()).ocupado)return {ok:false,mensaje:'Espera a que terminen las generaciones antes de actualizar.'};
  const hook=new URL(process.env.KADS_DEPLOY_HOOK || 'https://no-configurado.invalid');
  if(hook.protocol!=='https:' || hook.hostname!=='api.vercel.com' || !hook.pathname.startsWith('/v1/integrations/deploy/'))return {ok:false,mensaje:'Configura el Deploy Hook de producción de Vercel antes de actualizar.'};
  await estado.vaciar();const d=await fetch(hook,{method:'POST',signal:AbortSignal.timeout(15000)});
  if(!d.ok)return {ok:false,mensaje:'Vercel no aceptó la actualización. Revisa el despliegue.'};
  actualizando=true;vida.exentarApp(TOPE_ACTUALIZAR_MS);return {ok:true,mensaje:'Vercel está actualizando Kads. Conservamos los datos y esperamos el nuevo motor.',reinicia:true,cambios:['Actualización del despliegue desde GitHub.']};
 }
 async function salir(){
  if(saliendo)return;saliendo=true;const limite=Date.now()+3540000;
  while(Date.now()<limite){
   const r=await pedirLocal(urlLocal+'/__kads_motor',{headers:{'x-kads-control':control},signal:AbortSignal.timeout(3000)}).catch(()=>null);
   if(r?.ok && !(await r.json()).ocupado && escrituras.size===0)break;
   await esperar(1000);
  }
  clearInterval(respaldo);clearInterval(limpieza);clearTimeout(poda1);clearInterval(poda);clearInterval(pesar);
  // (NUBE-005) Si el último guardado falla, el turno se suelta y el motor sale igual (con código 1): quedarse con el turno solo retrasaría al motor nuevo.
  let fallo=null;try{await estado.vaciar();}catch{fallo=true;console.error('[nube] No se pudo guardar todo al apagar; se suelta el turno igual.');}
  // La app se cierra ya (lo que escribiera después del guardado final se perdería). El latido se detiene y sus renovaciones en vuelo terminan ANTES de soltar: si alguna llegara después, el motor que se apaga volvería a tomar el turno.
  matar();clearInterval(latido);await Promise.allSettled([...renovando]);
  try{await sb.rpc('kads_motor_soltar',{p_dueno:dueno,p_cerca:cerca});}catch{console.error('[nube] No se pudo soltar el turno; vence solo.');}
  clearInterval(latido);await fs.rm(carpetaHora,{recursive:true,force:true}).catch(()=>{});process.exit(fallo?1:0);
 }
 process.once('SIGTERM',()=>salir().catch(()=>{matar();process.exit(1);}));process.once('SIGINT',()=>salir().catch(()=>{matar();process.exit(1);}));
 console.log('[nube] Motor preparado; proveedores y modelos de la app conservados.');

 // Pedir trabajo (y revisar pedidos sin dueño) con su propio límite: la petición se corta de verdad a los 20 s (KADS_TOMAR_MS solo puede acortarlos; pruebas).
 const sbTomar=supabase({fetcher:(u,o)=>fetch(u,{...o,signal:AbortSignal.timeout(entero(process.env.KADS_TOMAR_MS,500,TOMAR_MS,TOMAR_MS))})});
 const tomarPedido=()=>sbTomar.rpc('kads_motor_tomar',{p_dueno:dueno,p_cerca:cerca});
 // Un pedido que Supabase entregó (lo dejó «trabajando» con nuestro turno) pero cuya respuesta se perdió en el corte no está en `enMarcha`: nadie lo
 // ejecuta, y repetirlo podría cobrar dos veces. Se marca «incierto» (la puerta le contesta «revisa su estado antes de repetirlo»); nunca se ejecuta.
 // Se revisa en cada vuelta (cada 2 s como mucho) hasta 30 s después del último fallo: una petición cortada puede llegar tarde a la base.
 const enMarcha=new Set();let reconciliar=false,reconciliarHasta=0,ultimaRevision=0,fallosTomar=0;
 async function reconciliarPedidos(){
  ultimaRevision=Date.now();
  try{
   const filas=await sbTomar.tabla('kads_motor_pedidos',`estado=eq.trabajando&cerca=eq.${Number(cerca)}&select=id`);
   for(const f of filas || []){
    if(!idSeguro(f.id) || enMarcha.has(f.id))continue;
    await sbTomar.tabla('kads_motor_pedidos',`id=eq.${f.id}&estado=eq.trabajando&cerca=eq.${Number(cerca)}`,{method:'PATCH',body:{estado:'incierto'}});
    console.error('[nube] Un pedido quedó sin dueño tras un corte; se marcó «por revisar» y no se ejecutó.');
   }
   if(Date.now()>=reconciliarHasta)reconciliar=false;
  }catch{/* se intenta de nuevo en la vuelta siguiente */}
 }
 faseDeseada='listo';anotarFase();abierto.entrarEnCiclo();
 while(true){
  vida.marcar();
  if(Date.now()>vence){matar();throw new Error('Se perdió el turno del motor.');}
  // Con 16 pedidos en marcha espera a que termine uno, pero da una vuelta cada 5 s: estar ocupado no es estar trabado.
  if(activos.size>=16){await Promise.race([...activos,esperar(cadaMs)]);continue;}
  // (T18-1) Un tropiezo de Supabase al pedir trabajo no apaga el motor: se anota sin datos, se espera 1 s y se sigue; la llamada tiene su propio
  // límite (20 s, bajo el minuto de /vida). Lo único que cierra el motor por este lado es el turno vencido, que se revisa arriba en cada vuelta.
  let p;
  try{
   if(reconciliar && Date.now()-ultimaRevision>=2000)await reconciliarPedidos();
   [p]=await tomarPedido();
   if(fallosTomar){console.error(`[nube] Supabase volvió a responder tras ${fallosTomar} fallos al pedir trabajo.`);fallosTomar=0;}
  }catch(e){
   if(!fallosTomar || fallosTomar%30===0)console.error(`[nube] No se pudo pedir trabajo a Supabase (${e?.status ?? e?.name ?? 'error'}); se reintenta en 1 s.`);
   fallosTomar++;reconciliar=true;reconciliarHasta=Date.now()+30000; // si el corte llegó después de que Supabase entregó un pedido, ese pedido quedó «trabajando» sin dueño real
   await esperar(1000);continue;
  }
  if(!p){await esperar(300);continue;}
  try{
   const metodo=abrir(p.sobre,key).metodo,escritura=ESCRITURA(metodo);
   if(saliendo && escritura){
    await sb.rpc('kads_motor_contestar',{p_dueno:dueno,p_cerca:cerca,p_id:p.id,p_sobre:sellar({status:503,headers:[['content-type','application/json']],body:Buffer.from(JSON.stringify({error:'Kads está actualizando el motor. Espera a que termine.'})).toString('base64')},key),p_final:true});continue;
   }
   enMarcha.add(p.id);
   const trabajo=ejecutarPedido({pedido:p,sb,key,dueno,cerca,estado,urlLocal,origen,desplegar,control,estaActualizando:()=>actualizando}).finally(()=>{activos.delete(trabajo);escrituras.delete(trabajo);enMarcha.delete(p.id);});activos.add(trabajo);if(escritura)escrituras.add(trabajo);
  }catch{console.error('[nube] No se pudo atender un pedido recién tomado; se marcará «por revisar».');reconciliar=true;reconciliarHasta=Date.now()+30000;}
 }
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url))iniciarMotor().catch(()=>{console.error('[nube] No arrancó el motor. Revisa configuración, migración y respaldo.');process.exit(1);});
