// El mismo servidor Express y los mismos generadores. Supabase solo transporta los pedidos y conserva el estado.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {supabase,llave,abrir,sellar,esperar,origenPublico,rutaSegura,pedirLocal,idSeguro,LIMITE_ARCHIVO,MB,pesoEnTexto} from './comun.mjs';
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
// (NUBE-009) «Actualizar» en la nube solo publica cuando no queda ninguna generación en marcha. Con trabajos en curso no se rechaza: se queda
// ESPERANDO (202 con cuántos faltan), el motor deja de aceptar generaciones NUEVAS (lo demás —leer, guardar, entrar, cancelar— sigue igual) y publica
// solo al terminar la última. Se puede cancelar. Ya publicada (el enlace aceptó), sigue sin aceptar generaciones hasta que llegue el motor nuevo o
// pasen 20 minutos: si la versión nueva no llegó, este motor vuelve a aceptar todo y lo dice (hay que revisar el despliegue). Si el motor se
// reinicia, la espera no se conserva: arranca sin ella y acepta todo (nunca queda una puerta cerrada sin dueño); quien administra vuelve a
// pedirla. Sin ningún efecto fuera de este proceso: el enlace de despliegue lo usa quien llama (`publicar`) y su dirección no sale en ninguna
// respuesta ni registro.
export const ESPERA_ACTUALIZAR={cadaMs:2000,topeMs:4*3600000,recuerdoMs:1800000,enviadaMs:20*60000};
// Lo que arranca trabajo largo o con costo (los pedidos de escritura de estas rutas). Todo lo demás —guardar un producto, una clave, leer,
// detener, cancelar— pasa. OJO: una ruta que arranque trabajo y falte aquí deja entrar una generación durante la espera o después de publicar;
// alarga la espera y, si sigue corriendo cuando Vercel apaga el motor (que espera como mucho 59 minutos), se corta. Toda ruta nueva que
// arranque trabajo debe sumarse a esta lista (y a su prueba).
const SEGMENTO='[^/]+';
export const GENERACIONES=[
 /^\/api\/anuncios$/,new RegExp(`^/api/anuncios/${SEGMENTO}/(?:producir|continuar|rehacer|recrear|cancion|cantar|escalar|reemplazo|exportar|ganchos|textos-video|editar/ia|imagen/editar|guion/(?:regenerar-linea|cambios|reintentar)|edicion/(?:imagen|musica))$`),
 /^\/api\/cambiar$/,new RegExp(`^/api/cambiar/${SEGMENTO}/(?:producir|proponer|reintentar|cambio)$`),
 /^\/api\/sketch$/,new RegExp(`^/api/sketch/${SEGMENTO}/(?:cambios|fotos|producir|rehacer-fotos|rehacer-clips|reintentar)$`),
 /^\/api\/imagen-ads$/,new RegExp(`^/api/imagen-ads/${SEGMENTO}/(?:generar|continuar|escalar|mas|pulir|regenerar|tamano|titulos|textos|investigacion|por-revisar/${SEGMENTO}/(?:otra-vez|recuperar)|editor/${SEGMENTO}/ia)$`),
 /^\/api\/imagen-ads\/video$/,new RegExp(`^/api/imagen-ads/video/${SEGMENTO}/(?:angulo|elegir)$`),
 /^\/api\/chat-imagenes$/,new RegExp(`^/api/chat-imagenes/${SEGMENTO}/(?:mensajes|autorizar)$`),
 new RegExp(`^/api/embudos/${SEGMENTO}/(?:generar|titulos|landing|conversacion|imagen-landing)$`),new RegExp(`^/api/fabrica/${SEGMENTO}/producir$`),
 /^\/api\/flow\/generar$/,/^\/api\/inspiracion\/replicar-imagen$/,/^\/api\/landings\/crear(?:-con-plantilla|-desde-cero)?$/,
 /^\/api\/videos-propios(?:\/desde-salida)?$/,new RegExp(`^/api/videos-propios/${SEGMENTO}/(?:transcribir|version|continuar)$`),
 /^\/api\/oficina\/chat$/,/^\/mcp\/[^/]+$/,
 new RegExp(`^/api/landings/${SEGMENTO}/(?:analizar|rapida|reto)$`),/^\/api\/landings\/(?:rapida|reto)$/,new RegExp(`^/api/landings/plantillas/${SEGMENTO}/analizar$`),
 new RegExp(`^/api/investigacion/${SEGMENTO}/(?:chat|competencia)$`),/^\/api\/ganadores\/adaptar$/,new RegExp(`^/api/productos/${SEGMENTO}/analizar$`),
 /^\/api\/investigacion\/modos\/(?!corrida\/)[^/]+$/,new RegExp(`^/api/investigacion/modos/corrida/${SEGMENTO}/(?:mockup|reintentar|para-copy|vigilancia/ahora)$`),
];
export function esGeneracionNueva(metodo,ruta) {
 if(!ESCRITURA(String(metodo || 'GET').toUpperCase()))return false;
 const r=String(ruta || '').split('?')[0].toLowerCase().replace(/\/+$/,'');
 return GENERACIONES.some(x=>x.test(r));
}
// «Falta 1 trabajo» / «Faltan 2 trabajos» (el singular y el plural cambian el verbo y el sustantivo).
export const trabajosQueFaltan=n=>n===1?'Falta 1 trabajo':`Faltan ${n} trabajos`;
export const textoEspera=n=>n>0?`${trabajosQueFaltan(n)}. Kads se actualiza sola al terminar.`:'Kads se actualiza sola al terminar.';
export const rechazoPorEspera=n=>({error:`Kads está esperando a que ${n===1?'termine 1 trabajo':n>1?`terminen ${n} trabajos`:'terminen los trabajos en curso'} para actualizarse, y mientras tanto no acepta generaciones nuevas. Vuelve a intentarlo cuando se actualice, o pídele a quien administra que cancele la actualización.`,codigo:'ACTUALIZACION_EN_ESPERA',faltan:n});
export const rechazoPorActualizando=()=>({error:'Kads se está actualizando: la versión nueva ya se pidió a Vercel y en unos minutos estará lista. Mientras tanto no acepta generaciones nuevas, para no cortar ninguna. Vuelve a intentarlo en unos minutos.',codigo:'ACTUALIZANDO'});
const sinVersion=min=>`Vercel recibió el pedido de actualizar, pero la versión nueva no llegó en ${min} minutos. Kads sigue funcionando con la versión de antes y vuelve a aceptar generaciones. Revisa el despliegue en Vercel y, si hace falta, pide la actualización otra vez.`;
// El estado de «Actualizar»: `contar()` dice cuántos trabajos faltan (0 = ninguno, null = la app no contestó) y `publicar()` hace la publicación
// de verdad y devuelve {ok,codigo,mensaje,…}; con codigo «OCUPADO» no se publicó porque aún había trabajo (se sigue esperando). Una publicación
// aceptada deja el estado «enviada» hasta `enviadaMs` (20 minutos): si en ese tiempo no llega el motor nuevo, este motor la da por perdida,
// vuelve a aceptar generaciones y muestra un fallo. El tiempo se mide con `ahora()` cada vez que se consulta (sin temporizador aparte).
export function crearActualizacion({contar,publicar,ahora=Date.now,cadaMs=ESPERA_ACTUALIZAR.cadaMs,topeMs=ESPERA_ACTUALIZAR.topeMs,recuerdoMs=ESPERA_ACTUALIZAR.recuerdoMs,enviadaMs=ESPERA_ACTUALIZAR.enviadaMs}) {
 let espera=null,fallo=null,pidiendo=null,enviada=null;const resp=(status,cuerpo)=>({status,cuerpo});
 const caerFallo=(r,e)=>{fallo={ok:false,codigo:r.codigo || 'FALLA',mensaje:r.mensaje,cuando:ahora()};if(e?.timer)clearTimeout(e.timer);if(espera===e)espera=null;};
 // ¿Sigue «enviada»? Pasado el tope, ya no: queda el fallo y todo se acepta otra vez.
 const sigueEnviada=()=>{
  if(!enviada)return false;
  if(ahora()-enviada.desde<enviadaMs)return true;
  enviada=null;caerFallo({codigo:'VERSION_NO_LLEGO',mensaje:sinVersion(Math.round(enviadaMs/60000))});return false;
 };
 async function intentar(e,asincrono) {
  e.publicando=true;let r;
  try{r=await publicar();}catch{r={ok:false,codigo:'FALLA',mensaje:'No pude publicar la actualización. Kads sigue funcionando; vuelve a intentarlo.'};}
  e.publicando=false;
  if(r.ok){if(espera===e)espera=null;enviada={desde:ahora()};return {final:true,r};}
  if(r.codigo==='OCUPADO' && espera===e)return {final:false};
  if(asincrono)caerFallo(r,e);else if(espera===e)espera=null;
  return {final:true,r};
 }
 function programar(e){
  e.timer=setTimeout(async()=>{
   if(espera!==e)return;
   if(ahora()-e.desde>topeMs){caerFallo({codigo:'ESPERA_AGOTADA',mensaje:`Pasaron ${Math.round(topeMs/3600000)} horas y todavía había trabajos en curso, así que no actualicé. Kads vuelve a aceptar generaciones; pide la actualización de nuevo cuando termine.`},e);return;}
   let n=null;try{n=await contar();}catch{n=null;}
   if(espera!==e)return;
   if(Number.isInteger(n)){e.faltan=n;if(n===0){const x=await intentar(e,true);if(x.final)return;}}
   if(espera===e)programar(e);
  },cadaMs);
  e.timer.unref?.();
 }
 // `marca.cancelado`: cancelar mientras se hace la primera cuenta anula este pedido (nunca publica después de haber dicho «no había nada»).
 async function pedirNueva(marca) {
  fallo=null;
  let n=null;try{n=await contar();}catch{n=null;}
  if(marca.cancelado)return resp(409,{ok:false,codigo:'CANCELADA',mensaje:'La actualización se canceló antes de empezar.'});
  if(!Number.isInteger(n))return resp(409,{ok:false,codigo:'SIN_CUENTA',mensaje:'No pude saber cuántos trabajos hay en marcha. Vuelve a intentarlo en un momento.'});
  const e=espera={desde:ahora(),faltan:n,publicando:false,timer:null};
  if(n===0){const x=await intentar(e,false);if(x.final)return resp(x.r.ok?200:409,x.r);}
  if(espera===e)programar(e);
  return resp(202,{ok:true,esperando:espera?.faltan ?? n,mensaje:textoEspera(espera?.faltan ?? n)});
 }
 return {
  // Dos clics o dos pestañas a la vez comparten UN solo pedido: la segunda recibe lo mismo, sin otra espera ni otra publicación.
  async pedir() {
   if(sigueEnviada())return resp(409,{ok:false,codigo:'EN_CURSO',mensaje:'La actualización ya está en curso.'});
   if(pidiendo)return pidiendo.p;
   if(espera?.publicando)return resp(409,{ok:false,codigo:'EN_CURSO',mensaje:'La actualización ya se está enviando a Vercel.'});
   if(espera)return resp(202,{ok:true,esperando:espera.faltan,mensaje:textoEspera(espera.faltan),yaEsperaba:true});
   const marca={cancelado:false},q={marca},p=pedirNueva(marca).finally(()=>{if(pidiendo===q)pidiendo=null;});q.p=p;pidiendo=q;return p;
  },
  async cancelar() {
   if(sigueEnviada() || espera?.publicando)return resp(409,{ok:false,codigo:'EN_CURSO',mensaje:'La actualización ya salió hacia Vercel y no se puede cancelar.'});
   if(espera){clearTimeout(espera.timer);espera=null;fallo=null;return resp(200,{ok:true,cancelada:true,mensaje:'Cancelaste la actualización. Kads vuelve a aceptar generaciones.'});}
   if(pidiendo){pidiendo.marca.cancelado=true;fallo=null;return resp(200,{ok:true,cancelada:true,mensaje:'Cancelaste la actualización. Kads vuelve a aceptar generaciones.'});}
   const habia=Boolean(fallo);fallo=null;return resp(200,{ok:true,cancelada:false,mensaje:habia?'Listo, quité el aviso.':'No había ninguna actualización esperando.'});
  },
  // ¿Se rechaza este pedido? Solo una generación nueva y solo mientras se espera, se envía o se aguarda el motor nuevo.
  rechaza(metodo,ruta) {
   if(!esGeneracionNueva(metodo,ruta))return null;
   if(sigueEnviada())return rechazoPorActualizando();
   return espera?rechazoPorEspera(espera.faltan):null;
  },
  // Lo que ve la pantalla (va dentro de /api/estado, en `servidor.actualizacion`): esperando, enviada, un fallo reciente, o nada.
  estado() {
   if(sigueEnviada())return {estado:'enviada',mensaje:'Kads se está actualizando.',desde:new Date(enviada.desde).toISOString()};
   if(espera)return {estado:espera.publicando?'publicando':'esperando',faltan:espera.faltan,mensaje:textoEspera(espera.faltan),desde:new Date(espera.desde).toISOString()};
   if(fallo && ahora()-fallo.cuando<recuerdoMs)return {estado:'fallo',codigo:fallo.codigo,mensaje:fallo.mensaje,cuando:new Date(fallo.cuando).toISOString()};
   return null;
  },
  // Al apagar el motor: la espera se suelta sin publicar (un motor que se va no debe lanzar un despliegue).
  parar() {if(espera){clearTimeout(espera.timer);espera=null;}if(pidiendo)pidiendo.marca.cancelado=true;},
  enEspera:()=>Boolean(espera),
  // ¿El enlace ya aceptó y se espera al motor nuevo (dentro de los 20 minutos)? Es lo que la pantalla ve como «reinicio pedido».
  enviada:sigueEnviada,
 };
}
// Publica una versión: solo con la app libre, con los datos guardados y VOLVIENDO a contar justo antes de llamar al enlace (guardar puede tardar y
// en ese rato pudo empezar algo). Cada falla dice qué pasó (con un `codigo`) y deja a Kads funcionando; la dirección del enlace no sale en ningún texto.
export async function publicarVersion({contar,vaciar,enlace,fetcher=fetch}) {
 const ocupado={ok:false,codigo:'OCUPADO',mensaje:'Espera a que terminen las generaciones antes de actualizar.'};
 if(await contar()!==0)return ocupado;
 let hook;try{hook=new URL(enlace || 'https://no-configurado.invalid');}catch{hook=null;}
 if(!hook || hook.protocol!=='https:' || hook.hostname!=='api.vercel.com' || !hook.pathname.startsWith('/v1/integrations/deploy/'))return {ok:false,codigo:'SIN_ENLACE',mensaje:'Configura el Deploy Hook de producción de Vercel antes de actualizar.'};
 try{await vaciar();}catch{return {ok:false,codigo:'SIN_GUARDAR',mensaje:'No pude guardar tus datos antes de actualizar, así que no actualicé. Kads sigue funcionando; vuelve a intentarlo.'};}
 if(await contar()!==0)return ocupado;
 let d;try{d=await fetcher(hook,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000)});}catch{return {ok:false,codigo:'ENLACE_SIN_RESPUESTA',mensaje:'Vercel no contestó al enlace de despliegue, así que no actualicé. Kads sigue funcionando; vuelve a intentarlo en unos minutos.'};}
 await d.body?.cancel?.().catch(()=>{});
 if(!d.ok)return {ok:false,codigo:'ENLACE_RECHAZADO',mensaje:'Vercel no aceptó la actualización. Kads sigue funcionando; revisa el Deploy Hook en Vercel.'};
 return {ok:true,mensaje:'Vercel está actualizando Kads. Conservamos los datos y esperamos el nuevo motor.',reinicia:true,cambios:['Actualización del despliegue desde GitHub.']};
}
// Las cabeceras con que un pedido sellado llega a la app: las suyas, sin las de conexión y sin ninguna «x-kads-» (esas solo las pone el motor).
function cabecerasHaciaLaApp(entrada,{origen,urlLocal,control}) {
 const headers=new Headers(entrada.headers);headers.set('host',new URL(origen).host);headers.set('x-forwarded-proto','https');
 headers.delete('content-length');headers.delete('connection');headers.delete('accept-encoding');
 // (PRE-003) La dirección real que la puerta selló y el código de control de este arranque, solo en las rutas que cuentan intentos; cualquier «x-kads-» del pedido se borra primero.
 for(const k of [...headers.keys()])if(k.startsWith('x-kads-'))headers.delete(k);
 if(control && net.isIP(entrada.ip) && /^\/api\/acceso\/(?:entrar|registro|codigo|verificar)$/.test(new URL(`${urlLocal}${entrada.ruta}`).pathname))headers.set('x-kads-ip',entrada.ip),headers.set('x-kads-control',control);
 return headers;
}
/**
 * (NUBE-009) El rechazo de una generación mientras «Actualizar» espera NO se adelanta al permiso: antes de decir «faltan N trabajos» (o «se está
 * actualizando») se le pregunta a la app, con las mismas cabeceras y la misma ruta, si esta persona pasaría su ingreso y su permiso (la app
 * contesta 204 a un «sondeo» con el código de control, justo después de sus porteros y antes de cualquier ruta: no hace nada más). Quien no tiene
 * sesión o permiso recibe lo que diga la app (401, 403…), sin el número; si la app no contesta, un 503 corto, también sin el número.
 */
export async function respuestaDeRechazo({entrada,rechazo,origen,urlLocal,control,fetcher=pedirLocal}) {
 const json=(status,cuerpo)=>({status,headers:[['content-type','application/json']],body:Buffer.from(JSON.stringify(cuerpo)).toString('base64')});
 try {
  rutaSegura(entrada.ruta);
  const headers=cabecerasHaciaLaApp(entrada,{origen,urlLocal,control});
  headers.set('x-kads-sondeo','1');headers.set('x-kads-control',control);
  const r=await fetcher(`${urlLocal}${entrada.ruta}`,{method:entrada.metodo,headers,redirect:'manual',signal:AbortSignal.timeout(5000)});
  if(r.status===204){await r.arrayBuffer().catch(()=>{});return json(409,rechazo);}
  const hs=[...r.headers].filter(([k])=>!['set-cookie','connection','transfer-encoding','content-encoding','content-length'].includes(k));
  for(const v of r.headers.getSetCookie?.() || [])hs.push(['set-cookie',v]);
  const buf=Buffer.from(await r.arrayBuffer());
  return {status:r.status,headers:hs,body:buf.subarray(0,64*1024).toString('base64')};
 } catch { return json(503,{error:'Kads no pudo comprobar tu acceso en este momento. Vuelve a intentarlo en unos segundos.'}); }
}

// (T54, D-072) Lo que el motor hace con Supabase cuando nadie lo usa, pensado para el plan gratis (5 GB de descarga al mes; una hora quieto debe
// bajar menos de 5 MB, ver app/herramientas/probar-plan-gratis.mjs). Cada cifra de aquí la usa iniciarMotor y la prueba de la hora quieta.
//   · Pedir trabajo (kads_motor_tomar) con espera progresiva: cuanto más tiempo sin pedidos, más espaciadas las preguntas. Llega un pedido y vuelve a
//     preguntar cada 0,3 s; la primera pantalla tras un rato quieto espera como mucho 2 s más (el peor caso, nunca el normal).
//   · La limpieza de lo temporal cada 5 minutos (antes cada minuto) y la poda solo si hubo algo nuevo que podar (ver crearPlanPoda).
// El turno se renueva cada 15 s (vence a los 90): no se toca, de eso dependen NUBE-008 y T18.
export const REPOSO={
 renovarMs:15000,medirMs:60000,respaldoMs:5000,
 limpiezaMs:300000,graciaMs:600000, // lo vencido hace más de 10 minutos; con los 12 del pedido, nada pasa de unos 27 minutos
 podaPrimeraMs:600000,podaCadaMs:21600000,podaSinCambiosMs:86400000,
 // [hasta cuántos ms sin ningún pedido, espera entre pregunta y pregunta]
 sondeo:[[30000,300],[120000,1000],[Infinity,2000]],
};
export const ESPERA_MAXIMA_SONDEO_MS=REPOSO.sondeo.at(-1)[1];
export function crearSondeo({ahora=Date.now,tramos=REPOSO.sondeo}={}) {
 let desde=ahora();
 return {
  // Llegó un pedido: a preguntar rápido otra vez.
  hubo(){desde=ahora();},
  // Cuánto esperar antes de volver a preguntar, según cuánto lleva todo quieto.
  espera(){const quieto=ahora()-desde;for(const [hasta,ms] of tramos)if(quieto<hasta)return ms;return tramos.at(-1)[1];},
 };
}
// ¿Toca podar el respaldo? Podar revisa lo que cada versión conserva (puede ser mucho). La PRIMERA poda tras encender corre siempre (como antes de T54: quita lo
// que quedó de apagados anteriores); después, solo si desde la última poda se publicó algo, o pasó un día encendido.
export function crearPlanPoda({ahora=Date.now,sinCambiosMs=REPOSO.podaSinCambiosMs}={}) {
 let publicadas=0,ultima=ahora(),primeraHecha=false;
 return {publicada(){publicadas++;},toca(){return !primeraHecha || publicadas>0 || ahora()-ultima>=sinCambiosMs;},hecha(antes){primeraHecha=true;publicadas=Math.max(0,publicadas-antes);ultima=ahora();},cuenta:()=>publicadas};
}
// (T54) Lo temporal se borra pronto. La puerta borra cada entrega apenas la lee; esto recoge lo que se quedó (pedido que nadie leyó, subida que
// nunca se usó) cuando lleva vencido más de `graciaMs`. Las filas de pedidos ya entregados (vaciadas por la puerta) y de subidas ya usadas se quedan hasta
// aquí a propósito: son el contador de los límites por minuto. El archivo se borra ANTES que la fila: si no se pudo borrar, la fila queda y se reintenta
// en la vuelta siguiente. Devuelve cuántos pedidos y subidas quitó.
export function crearLimpiezaTemporal({sb,ahora=Date.now,graciaMs=REPOSO.graciaMs,lote=100}) {
 return async function limpiarTemporales() {
  let pedidos=0,subidas=0;
  for(let vuelta=0;vuelta<50;vuelta++) {
   const antes=encodeURIComponent(new Date(ahora()-graciaMs).toISOString());
   const viejos=await sb.tabla('kads_motor_pedidos',`vence=lt.${antes}&select=id&limit=${lote}`);
   const sueltas=await sb.tabla('kads_motor_subidas',`vence=lt.${antes}&select=id,objeto&limit=${lote}`);
   await sb.borrar('kads-transferencias',[...viejos.map(x=>`salidas/${x.id}`),...sueltas.map(x=>x.objeto)]);
   // Un solo borrado por lote (id=in.(…)): con muchas filas, una petición por fila gastaba tiempo y descarga. Los archivos ya se borraron arriba; si eso falló, esto no llega a correr.
   if(viejos.length)await sb.tabla('kads_motor_pedidos',`id=in.(${viejos.map(x=>x.id).join(',')})`,{method:'DELETE'});
   if(sueltas.length)await sb.tabla('kads_motor_subidas',`id=in.(${sueltas.map(x=>x.id).join(',')})`,{method:'DELETE'});
   pedidos+=viejos.length;subidas+=sueltas.length;
   if(viejos.length<lote && sueltas.length<lote)break;
  }
  return {pedidos,subidas};
 };
}
// (T54, D-072) Una salida (lo que la app contesta) de más de 50 MB no puede viajar por Supabase gratis: el pedido termina con un mensaje claro, no con un «revisa su estado».
class SalidaGrande extends Error {constructor(bytes){super('salida demasiado grande');this.bytes=bytes;}}
export const textoSalidaGrande=bytes=>`Esta respuesta pesa ${bytes?pesoEnTexto(bytes):`más de ${LIMITE_ARCHIVO/MB} MB`} y el plan gratis de Supabase solo entrega archivos de hasta ${LIMITE_ARCHIVO/MB} MB, así que no se puede descargar desde la nube. Lo que pediste ya se hizo; el archivo sigue guardado en Kads. Hazlo más liviano o úsalo desde Kads en tu Mac.`;
export async function ejecutarPedido({pedido,sb,key,dueno,cerca,estado,urlLocal,origen,fetcher=pedirLocal,desplegar,estaActualizando=()=>false,control,actualizacion=null}) {
 const contestar=(dato,final=true)=>sb.rpc('kads_motor_contestar',{p_dueno:dueno,p_cerca:cerca,p_id:pedido.id,p_sobre:sellar(dato,key),p_final:final});
 let entrada;
 try {
  entrada=abrir(pedido.sobre,key);rutaSegura(entrada.ruta);
  if(entrada.actualizar) {
   // (NUBE-009) Con `actualizacion` (el motor de verdad): pedir con espera o cancelar. Sin ella, publicar de una vez como antes.
   const d=actualizacion?await (entrada.actualizar==='cancelar'?actualizacion.cancelar():actualizacion.pedir()):await desplegar().then(r=>({status:r.ok?200:409,cuerpo:r}));
   await contestar({status:d.status,headers:[['content-type','application/json']],body:Buffer.from(JSON.stringify(d.cuerpo)).toString('base64')});return;
  }
  const headers=cabecerasHaciaLaApp(entrada,{origen,urlLocal,control});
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
   if(largo>LIMITE_ARCHIVO){await r.body.cancel?.().catch(()=>{});throw new SalidaGrande(largo);}
   const temporal=await fs.mkdtemp(path.join(os.tmpdir(),'kads-entrega-')),f=path.join(temporal,'archivo');
   try{
    // Sin tamaño anunciado, se corta apenas pasa del límite: no se llena el disco con algo que no puede viajar.
    let n=0;const tope=new Transform({transform(c,_e,cb){n+=c.length;cb(n>LIMITE_ARCHIVO?new SalidaGrande(null):null,c);}});
    await pipeline(Readable.fromWeb(r.body),tope,createWriteStream(f));const st=await fs.stat(f),obj=`salidas/${pedido.id}`;
    if(st.size>512*1024){await sb.putStream('kads-transferencias',obj,createReadStream(f),st.size,tipo);respuesta={...respuesta,objeto:obj,tipo};}
    else respuesta.body=(await fs.readFile(f)).toString('base64');
   }finally{await fs.rm(temporal,{recursive:true,force:true});}
  }else respuesta.body=Buffer.from(await r.arrayBuffer()).toString('base64');
  // /api/estado lleva además `servidor.actualizacion` (esperando o fallo de «Actualizar», NUBE-009) cuando lo hay.
  const hayActualizacion=actualizacion?.estado() ?? null;
  if(entrada.ruta==='/api/estado' && respuesta.status===200 && (estaActualizando() || hayActualizacion) && respuesta.body){
   try{const d=JSON.parse(Buffer.from(respuesta.body,'base64'));d.servidor={...d.servidor,...(estaActualizando()?{reinicioPedido:true}:{}),...(hayActualizacion?{actualizacion:hayActualizacion}:{})};respuesta.body=Buffer.from(JSON.stringify(d)).toString('base64');}catch{/* no era JSON: se deja como vino */}
  }
  if(ESCRITURA(entrada.metodo))await estado.guardar();
  if(!await contestar(respuesta))throw new Error('Se perdió el turno del motor.');
 }catch(e){
  const grande=e instanceof SalidaGrande,cuerpo=grande?{error:textoSalidaGrande(e.bytes),codigo:'ARCHIVO_MUY_GRANDE',limite:LIMITE_ARCHIVO}:{error:'El pedido no pudo completarse. Revisa su estado antes de repetirlo.',revisar:true};
  await contestar({status:grande?413:503,headers:[['content-type','application/json']],body:Buffer.from(JSON.stringify(cuerpo)).toString('base64')}).catch(()=>{});
 }
 finally{
  // La subida ya se usó: su archivo se borra apenas se procesa. La FILA de kads_motor_subidas NO se borra: ya queda «usada» (no sirve otra vez) y es el
  // contador del límite de 30 subidas por minuto (SEG-002); la limpieza borra archivo y fila cuando vence, que es cuando el enlace firmado tampoco sirve.
  if(entrada?.objeto)await sb.borrar('kads-transferencias',[entrada.objeto]).catch(()=>{});
 }
}
export async function iniciarMotor() {
 if(!process.env.KADS_SUPABASE_ANON)throw new Error('El motor en nube requiere el acceso con cuentas de Kads.');
 // La revisión de vida contesta desde el primer segundo (arrancar.mjs ya la abrió antes de copiar la imagen), también mientras espera el turno o restaura.
 const abierto=await abrirVida(),{vida,pulso,cadaMs,maximoMs}=abierto;abierto.copiaTerminada();
 const sb=supabase(),key=llave(),origen=origenPublico(),dueno=crypto.randomUUID();
 const raiz=path.resolve(process.env.KADS_RAIZ || path.join(path.dirname(fileURLToPath(import.meta.url)),'../..'));
 const hogar=process.env.KADS_HOME;
 let cerca=null,vence=0,hijo=null,saliendo=false,appMuerta=false;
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
 const latido=setInterval(()=>{const r=renovar().then(()=>anotarFase(),()=>{if(Date.now()>vence){matar();process.exit(1);}}).finally(()=>renovando.delete(r));renovando.add(r);},REPOSO.renovarMs);
 anotarFase();
 // (NUBE-005) El respaldo sube lo liviano y publica primero; los archivos grandes van en una fila aparte. Antes de apagar o actualizar se llama a vaciar().
 const planPoda=crearPlanPoda();
 const base=crearEstado({raiz,hogar,key,segundoPlano:true,almacen:{put:(n,b)=>sb.put('kads-motor',n,b),get:n=>sb.get('kads-motor',n),listar:c=>sb.listar('kads-motor',c),borrar:ns=>sb.borrar('kads-motor',ns)},
  publicar:async objeto=>{if(!await sb.rpc('kads_motor_guardar',{p_dueno:dueno,p_cerca:cerca,p_objeto:objeto}))throw new Error('No se pudo confirmar el respaldo.');planPoda.publicada();},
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
 medir();const pesar=setInterval(medir,REPOSO.medirMs);
 const urlLocal=`http://127.0.0.1:${process.env.PUERTO || '4455'}`;
 if(process.getuid?.()===0){const {execFileSync}=await import('node:child_process');execFileSync('chown',['-R','10001:10001',raiz,...(hogar?[hogar]:[])]);}
 const control=crypto.randomBytes(32).toString('hex');
 const entorno={...process.env,HOME:hogar || process.env.HOME,KADS_NUBE:'1',KADS_RESPALDO_HORA:archivoHora,KADS_CONTROL_MOTOR:control,KADS_PASE_CLAVE:clavePase(key),AIA_SUPERVISADO:'1',ANUNCIOS_DOMINIO:new URL(origen).host,KADS_URL_PUBLICA:origen};
 for(const k of ['KADS_CIFRADO','KADS_SUPABASE_SERVICE_ROLE','VERCEL_OIDC_TOKEN','KADS_DEPLOY_HOOK'])delete entorno[k];
 for(const k of Object.keys(entorno))if(k.startsWith('VERCEL_'))delete entorno[k];
 hijo=spawn(process.execPath,['app/server/index.js'],{cwd:raiz,detached:true,stdio:'inherit',...(process.getuid?.()===0?{uid:10001,gid:10001}:{}),env:entorno});
 hijo.once('exit',()=>{appMuerta=true;if(!saliendo)process.exit(1);}); // `appMuerta`: salir() deja de esperarla si se cae mientras el motor se apaga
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
 const respaldo=setInterval(async()=>{if(guardando)return;guardando=true;try{await estado.guardar();}catch{console.error('[nube] Respaldo pendiente; se reintentará.');}finally{guardando=false;}},REPOSO.respaldoMs);
 // Versiones viejas y bloques sin uso: a los 10 minutos de arrancar y luego cada 6 horas, pero solo si desde la última poda se publicó algo
 // (o ya pasó un día encendido): podar revisa lo que conserva cada versión y, con el motor quieto, no hay nada nuevo que podar (T54).
 const podar=async()=>{
  if(!planPoda.toca())return;
  const antes=planPoda.cuenta();
  try{const r=await estado.limpiar();planPoda.hecha(antes);if(r)console.log(`[nube] Respaldo podado: ${r.versionesBorradas} versiones y ${r.bloquesBorrados} bloques sin uso.`);}catch{console.error('[nube] Poda del respaldo pendiente; se reintentará.');}
 };
 const poda1=setTimeout(podar,REPOSO.podaPrimeraMs),poda=setInterval(podar,REPOSO.podaCadaMs);
 // Lo temporal (pedidos que nadie leyó, subidas sin usar) se borra cada 5 minutos, a los 10 de vencer (T54); la puerta ya borra cada entrega al leerla.
 const limpiarTemporales=crearLimpiezaTemporal({sb});
 const limpieza=setInterval(async()=>{try{await limpiarTemporales();}catch{console.error('[nube] Limpieza temporal pendiente.');}},REPOSO.limpiezaMs);
 const activos=new Set(),escrituras=new Set();
 // (NUBE-009) Cuántos trabajos faltan según la app: `faltan` si lo informa, 1 si solo dice «ocupado», 0 si está libre; null si no contestó.
 async function contarTrabajos(){
  try{
   const r=await pedirLocal(urlLocal+'/__kads_motor',{headers:{'x-kads-control':control},signal:AbortSignal.timeout(3000)});
   if(!r.ok)return null;const d=await r.json();
   if(Number.isInteger(d.faltan) && d.faltan>=0)return d.faltan;
   return d.ocupado?1:0;
  }catch{return null;}
 }
 // Publica ahora (ver publicarVersion). Si el enlace acepta, la pantalla verá «reinicio pedido» y la exención de /vida corre por su tope.
 async function desplegar(){
  if(actualizacion.enviada())return {ok:false,codigo:'EN_CURSO',mensaje:'La actualización ya está en curso.'};
  const r=await publicarVersion({contar:contarTrabajos,vaciar:()=>estado.vaciar(),enlace:process.env.KADS_DEPLOY_HOOK});
  if(r.ok)vida.exentarApp(TOPE_ACTUALIZAR_MS);
  return r;
 }
 const actualizacion=crearActualizacion({contar:contarTrabajos,publicar:desplegar,cadaMs:entero(process.env.KADS_ACTUALIZAR_MS,50,ESPERA_ACTUALIZAR.cadaMs,ESPERA_ACTUALIZAR.cadaMs),enviadaMs:entero(process.env.KADS_TOPE_ENVIADA_MS,500,ESPERA_ACTUALIZAR.enviadaMs,ESPERA_ACTUALIZAR.enviadaMs)}); // KADS_ACTUALIZAR_MS y KADS_TOPE_ENVIADA_MS solo acortan los 2 s y los 20 minutos (pruebas)
 // (NUBE-009) Cuánto aguanta salir() sin ninguna respuesta buena de la app antes de dejar de esperar sus trabajos (KADS_SIN_APP_MS solo puede acortarlo; pruebas).
 const SIN_APP_MS=entero(process.env.KADS_SIN_APP_MS,200,120000,120000);
 async function salir(){
  if(saliendo)return;saliendo=true;const limite=Date.now()+3540000;
  actualizacion.parar(); // un motor que se apaga no lanza un despliegue: la espera se suelta sin publicar (NUBE-009)
  // Espera los trabajos de la app (con la app sana, hasta 59 min). Pero una app que ya no existe o que lleva SIN_APP_MS seguidos sin una sola
  // respuesta buena no va a terminar nada: se deja de esperar (y de esperar escrituras: nadie las va a contestar) para no retener el turno.
  let ultimaBuena=Date.now(),appPerdida=false;
  while(Date.now()<limite){
   if(appMuerta){appPerdida=true;console.error('[nube] La app ya no está; el motor se apaga sin esperar sus trabajos.');break;}
   const n=await contarTrabajos();
   if(n!==null){ultimaBuena=Date.now();if(n===0 && escrituras.size===0)break;}
   else if(Date.now()-ultimaBuena>=SIN_APP_MS){appPerdida=true;console.error('[nube] La app no contesta; el motor se apaga sin esperar sus trabajos.');break;}
   await esperar(1000);
  }
  // Una app perdida se cierra ANTES de guardar (congelada podría despertar y escribir a mitad del guardado). Con la app sana, como siempre: guardar y luego cerrarla.
  if(appPerdida)matar();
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
 // (T54) Espera progresiva entre pregunta y pregunta mientras no llega ningún pedido (ver REPOSO). KADS_SONDEO_MS fija una espera única (solo pruebas).
 const fija=entero(process.env.KADS_SONDEO_MS,50,60000,0),sondeo=crearSondeo(fija?{tramos:[[Infinity,fija]]}:{});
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
  // Sin pedido: espera 0,3 s si hubo trabajo hace poco y hasta 2 s si lleva rato quieto. Con una revisión de pedidos sin dueño pendiente, siempre 0,3 s.
  if(!p){await esperar(reconciliar?300:sondeo.espera());continue;}
  sondeo.hubo();
  try{
   const entrante=abrir(p.sobre,key),metodo=entrante.metodo,escritura=ESCRITURA(metodo);
   // (NUBE-009) Mientras «Actualizar» espera, una generación nueva se rechaza diciendo por qué; lo demás (lecturas, guardados, cancelar) sigue.
   const porEspera=!entrante.actualizar && !saliendo?actualizacion.rechaza(metodo,entrante.ruta):null;
   if(porEspera){
    // (NUBE-009) Primero el permiso: quien no tiene sesión o acceso recibe su 401 o 403, no el número de trabajos.
    const rechazo=await respuestaDeRechazo({entrada:entrante,rechazo:porEspera,origen,urlLocal,control});
    await sb.rpc('kads_motor_contestar',{p_dueno:dueno,p_cerca:cerca,p_id:p.id,p_sobre:sellar(rechazo,key),p_final:true});continue;
   }
   if(saliendo && escritura){
    await sb.rpc('kads_motor_contestar',{p_dueno:dueno,p_cerca:cerca,p_id:p.id,p_sobre:sellar({status:503,headers:[['content-type','application/json']],body:Buffer.from(JSON.stringify({error:'Kads está actualizando el motor. Espera a que termine.'})).toString('base64')},key),p_final:true});continue;
   }
   enMarcha.add(p.id);
   const trabajo=ejecutarPedido({pedido:p,sb,key,dueno,cerca,estado,urlLocal,origen,desplegar,control,estaActualizando:()=>actualizacion.enviada(),actualizacion}).finally(()=>{activos.delete(trabajo);escrituras.delete(trabajo);enMarcha.delete(p.id);});activos.add(trabajo);if(escritura)escrituras.add(trabajo);
  }catch{console.error('[nube] No se pudo atender un pedido recién tomado; se marcará «por revisar».');reconciliar=true;reconciliarHasta=Date.now()+30000;}
 }
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url))iniciarMotor().catch(()=>{console.error('[nube] No arrancó el motor. Revisa configuración, migración y respaldo.');process.exit(1);});
