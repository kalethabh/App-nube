// grupos: nube
// T54 (D-071, D-072, D-074): Kads cabe y se mantiene dentro de Supabase Free (1 GB de archivos, 5 GB de descarga al mes, 50 MB por archivo).
// No entra a ninguna cuenta, no usa la red, no lee .env ni claves: todo el Supabase es simulado y todo lo que escribe queda en una carpeta temporal propia.
//
//   node app/herramientas/probar-plan-gratis.mjs                   todas las pruebas, más las de «la prueba se prueba a sí misma» (copias alteradas)
//   node app/herramientas/probar-plan-gratis.mjs --grupo importar  solo un grupo: importar | subidas | temporales | reposo | arranque
//   node app/herramientas/probar-plan-gratis.mjs --raiz <carpeta> --kads-nube <archivo>   revisa otra copia del código (lo usan las copias alteradas)
//
// Los cuatro criterios de la tarea:
//   1) importar: lo elegido pesa más de 700 MB -> no se sube nada y se dice cuánto sobra; por omisión solo los productos; nunca .anuncios-github.
//   2) subidas: un archivo de más de 50 MB se rechaza ANTES de enviarlo (navegador) y otra vez en la puerta; el motor no deja pasar una salida de más de 50 MB.
//   3) temporales: una entrega ya leída se borra al momento y lo que nadie leyó, en menos de 1 hora.
//   4) reposo: el motor encendido una hora sin uso baja de Supabase menos de 5 MB (se mide con un Supabase simulado: cuerpo + una estimación declarada de cabeceras).
//   (arranque: cuánto baja al encender; se mide e informa, no tiene tope aquí)
//
// Cada protección se puede quitar a propósito: la sección final copia el código, le quita UNA protección y comprueba que esta misma prueba falla.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const AQUI=path.dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2);
const valor=n=>{const i=args.indexOf(n);return i>=0?args[i+1]:null;};
const RAIZ=path.resolve(valor('--raiz') || path.join(AQUI,'..','..'));
const NAVEGADOR=path.resolve(valor('--kads-nube') || path.join(RAIZ,'app/public/kads-nube.js'));
const GRUPO=valor('--grupo');
const cargar=r=>import(pathToFileURL(path.join(RAIZ,r)).href);

// ---------- Lo que se declara (y por qué) ----------
// Un MB son 1.048.576 bytes. Los límites son los del plan gratis de Supabase (D-072).
const MB=1024*1024;
const LIMITE_IMPORTAR=700*MB,LIMITE_ARCHIVO=50*MB,TOPE_REPOSO=5*MB;
// Cabeceras de cada respuesta de Supabase: no se pueden medir sin la red, así que se DECLARAN. Las de PostgREST/Storage detrás de su puerta de entrada
// suelen andar entre 600 y 1.000 bytes; se usan 1.000 (el extremo alto) y la prueba también comprueba que con 1.500 sigue cabiendo.
const CABECERAS_ESTIMADAS=1000;
// Lo que tarda cada pregunta a Supabase en ir y volver. Pequeño a propósito: cuanto menos tarda, más preguntas caben en una hora (peor caso).
const LATENCIA_MS=50;

// (realpath: en Mac /var y /tmp son enlaces, y el comando de respaldo solo corre si su ruta es la real)
const tmp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'kads-plan-gratis-')));
let fallas=0;
const ok=t=>console.log(`  ok   ${t}`);
const mal=(t,d)=>{fallas++;console.log(`  FALLA ${t}${d!==undefined?`\n        ${String(typeof d==='string'?d:JSON.stringify(d)).slice(0,500)}`:''}`);};
const afirmar=(c,t,d)=>c?ok(t):mal(t,d);
const titulo=t=>console.log(`\n== ${t}`);
const mbTxt=b=>(b/MB).toFixed(2).replace('.',',');
const escribir=async(base,rel,contenido)=>{const f=path.join(base,rel);await fs.mkdir(path.dirname(f),{recursive:true});await fs.writeFile(f,contenido);};
// Un archivo «hueco»: dice pesar `bytes` sin ocupar el disco (se usa para los bordes de 700 y 50 MB sin escribir cientos de megas).
const hueco=async(base,rel,bytes)=>{const f=path.join(base,rel);await fs.mkdir(path.dirname(f),{recursive:true});const h=await fs.open(f,'w');try{await h.truncate(bytes);}finally{await h.close();}};
const nuevaLlave=()=>crypto.randomBytes(32);
const conServidor=async(manejador,fn)=>{
 const s=http.createServer(manejador);await new Promise(r=>s.listen(0,'127.0.0.1',r));
 try{return await fn(`http://127.0.0.1:${s.address().port}`);}finally{s.closeAllConnections?.();await new Promise(r=>s.close(r));}
};
const correr=(rutaScript,argumentos,env={})=>new Promise(res=>{
 const p=spawn(process.execPath,[rutaScript,...argumentos],{env:{PATH:process.env.PATH,HOME:tmp,...env},stdio:['ignore','pipe','pipe']});
 let o='';p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>o+=d);
 const t=setTimeout(()=>p.kill('SIGKILL'),300000);p.on('close',c=>{clearTimeout(t);res({codigo:c,salida:o});});
});

// =====================================================================================================================
// 1) IMPORTAR: 700 MB, solo los productos, nunca las copias de GitHub
// =====================================================================================================================
async function grupoImportar() {
 titulo('1) Importar: 700 MB, solo los productos por omisión, nunca .anuncios-github');
 const R=await cargar('deploy/nube/respaldo.mjs'),C=await cargar('deploy/nube/comun.mjs'),E=await cargar('deploy/nube/estado.mjs');
 const {descifrar}=C,key=nuevaLlave();
 const RESPALDO=path.join(RAIZ,'deploy/nube/respaldo.mjs');
 afirmar(C.LIMITE_IMPORTAR===LIMITE_IMPORTAR && C.LIMITE_ARCHIVO===LIMITE_ARCHIVO && C.MB===MB,'los límites son 700 MB y 50 MB (1 MB = 1.048.576 bytes)',{importar:C.LIMITE_IMPORTAR,archivo:C.LIMITE_ARCHIVO});

 // Una «Mac» de ejemplo con de todo.
 const mac=path.join(tmp,'mac');
 await escribir(mac,'temp/_productos/p1/producto.json','{"nombre":"A"}');await escribir(mac,'temp/_productos/p1/fotos/1.jpg',crypto.randomBytes(3000));await escribir(mac,'temp/_productos/p2/producto.json','{}');
 await escribir(mac,'temp/anuncio-a/guion.json','{}');await escribir(mac,'temp/_investigacion/modos/v1/m.json','{}');
 await escribir(mac,'mis_archivos/preferencias.md','prefs');await escribir(mac,'mis_archivos/biblioteca/a.txt','b');
 await escribir(mac,'mis_archivos/.anuncios-github/objetos/x.bin','copia de github');await escribir(mac,'mis_archivos/.anuncios-github-cache/y/z.bin','cache de github');
 await escribir(mac,'output/v.mp4','video');await escribir(mac,'.env','CLAVE=inventada-no-subir');
 // (SEG-003) Sesiones y claves que no se suben nunca, con ningún grupo: lo que la IA de la app tampoco puede leer (lista PRIVADO de claude.js).
 const PRIVADAS_DE_EJEMPLO=['temp/_flow/sesion.json','temp/_conector/token.json','temp/_cuentas/cuenta.json','temp/_telegram/bot.json','app/.extension-chrome.json','app/config.json','app/.cache/x.bin','.git/config'];
 for(const f of PRIVADAS_DE_EJEMPLO)await escribir(mac,f,'SECRETO-INVENTADO-no-subir');
 await escribir(mac,'app/.guardado.json','{}');
 const nubeFalsa=()=>{
  const objetos=new Map(),llamadas=[];let estado=null;
  const sb={objetos,llamadas,tabla:async()=>estado?[{objeto:estado}]:[],put:async(b,n,x)=>{objetos.set(n,Buffer.from(x));},get:async(b,n)=>objetos.get(n),
   rpc:async(fn,a)=>{llamadas.push(fn);if(fn==='kads_motor_arrendar')return 1;if(fn==='kads_motor_guardar'){estado=a.p_objeto;return true;}return true;}};
  return sb;
 };
 const rutasDe=(sb,objeto)=>JSON.parse(descifrar(sb.objetos.get(objeto),key,'manifiesto')).entradas.map(e=>e.ruta).sort();
 const alterno=()=>{const llamadas=[];return {llamadas,tabla:async()=>{llamadas.push('tabla');throw new Error('no debía tocar Supabase');},put:async()=>{llamadas.push('put');throw new Error('no debía tocar Supabase');},
  get:async()=>{llamadas.push('get');throw new Error('no debía tocar Supabase');},rpc:async fn=>{llamadas.push(fn);throw new Error('no debía tocar Supabase');}};};

 // Solo los productos (y la lista de lo importado de T52).
 const sb1=nubeFalsa(),avisos=[];
 const r1=await R.importarNube({raiz:mac,sb:sb1,key,incluir:R.POR_DEFECTO_IMPORTAR,avisar:t=>avisos.push(t)});
 const esperadas=['raiz/temp/_nube/importado.json','raiz/temp/_productos/p1/fotos/1.jpg','raiz/temp/_productos/p1/producto.json','raiz/temp/_productos/p2/producto.json'];
 afirmar(JSON.stringify(R.POR_DEFECTO_IMPORTAR)==='["productos"]','por omisión solo se elige «productos»',R.POR_DEFECTO_IMPORTAR);
 afirmar(JSON.stringify(rutasDe(sb1,r1.objeto))===JSON.stringify(esperadas),'con «productos» solo suben los productos y su lista (nada de anuncios, biblioteca ni terminados)',rutasDe(sb1,r1.objeto));
 afirmar(r1.archivos===3 && avisos.some(t=>/Se van a subir 3 archivos \(.* MB, de un máximo de 700 MB\): tus productos\./.test(t)),'dice cuántos archivos y cuánto pesan, antes de subir',avisos);
 // La lista T52 sigue funcionando: dice «producto:<id>» de lo que vino y de nada más.
 const dest=path.join(tmp,'restaurado');
 await E.crearEstado({raiz:dest,key,registrar:()=>{},almacen:{get:async n=>sb1.objetos.get(n)}}).restaurar(r1.objeto);
 const lista=JSON.parse(await fs.readFile(path.join(dest,'temp/_nube/importado.json'),'utf8'));
 afirmar(JSON.stringify(lista.claves)==='["producto:p1","producto:p2"]','la lista de lo importado (T52) nombra solo los productos que vinieron',lista);
 afirmar(![...sb1.objetos.values()].some(b=>/inventada-no-subir|copia de github|cache de github/.test(b.toString('latin1'))),'ni el .env ni lo de GitHub viajan');

 // Nunca .anuncios-github ni su caché, se elija lo que se elija.
 for(const [nombre,incluir] of [['todo lo que se respalda',null],['todos los grupos',Object.keys(R.GRUPOS_IMPORTAR)]]) {
  const sb=nubeFalsa(),r=await R.importarNube({raiz:mac,sb,key,incluir});
  const rutas=rutasDe(sb,r.objeto);
  afirmar(!rutas.some(x=>x.includes('.anuncios-github')) && rutas.includes('raiz/mis_archivos/biblioteca/a.txt') && rutas.includes('raiz/temp/anuncio-a/guion.json') && rutas.includes('raiz/output/v.mp4'),`con ${nombre} sigue sin llevar .anuncios-github ni su caché, y sí lo demás`,rutas);
  const privadas=rutas.filter(x=>/_flow|_conector|_cuentas|_telegram|extension-chrome|app\/config\.json|app\/\.cache|\/\.git(\/|$)/.test(x));
  afirmar(privadas.length===0 && rutas.includes('raiz/app/.guardado.json') && ![...sb.objetos.values()].some(b=>/SECRETO-INVENTADO/.test(b.toString('latin1'))),`con ${nombre} no sale ninguna sesión ni clave (_flow, _conector, _cuentas, _telegram, .extension-chrome.json, config.json, .cache, .git)`,{privadas});
 }
 // ninguna ruta privada sale al pesar con --todo, y la lista es la misma que la de claude.js
 {
  const medida=await E.medirDatos({raiz:mac,permitir:R.armarSeleccion(Object.keys(R.GRUPOS_IMPORTAR))});
  const colada=medida.rutas.filter(x=>/_flow|_conector|_cuentas|_telegram|extension-chrome|app\/config\.json|app\/\.cache|\/\.git(\/|$)/.test(x));
  afirmar(colada.length===0 && medida.rutas.includes('raiz/app/.guardado.json'),'al pesar con todos los grupos (--todo) no cuenta ninguna ruta privada',colada);
  const cliTodo=await correr(RESPALDO,['importar-nube',mac,'--solo-pesar','--todo']);
  afirmar(new RegExp(`^Se subirían ${medida.archivos} archivos `).test(cliTodo.salida),'«--solo-pesar --todo» cuenta lo mismo que el respaldo y no suma lo privado',{salida:cliTodo.salida.split('\n')[0],archivos:medida.archivos});
  const fuenteClaude=await fs.readFile(path.join(RAIZ,'app/server/lib/claude.js'),'utf8');
  const bloque=/const PRIVADO = \[([\s\S]*?)\]\.map/.exec(fuenteClaude)?.[1] || '';
  const delProyecto=[...bloque.matchAll(/'\.\/([^']+)'/g)].map(m=>'raiz/'+m[1].replace(/\/\*\*$/,''));
  const sinCubrir=delProyecto.filter(x=>!R.SIEMPRE_FUERA.some(f=>x===f || x.startsWith(f+'/')));
  afirmar(delProyecto.length>=8 && sinCubrir.length===0,`la lista de rutas privadas de la importación cubre las ${delProyecto.length} del proyecto que claude.js no deja leer a la IA`,{delProyecto,sinCubrir});
 }
 const sb2=nubeFalsa(),r2=await R.importarNube({raiz:mac,sb:sb2,key,incluir:['biblioteca']});
 afirmar(JSON.stringify(rutasDe(sb2,r2.objeto).filter(x=>!x.endsWith('importado.json')))==='["raiz/mis_archivos/biblioteca/a.txt","raiz/mis_archivos/preferencias.md"]','elegir «biblioteca» sube mis_archivos (sin las copias de GitHub)',rutasDe(sb2,r2.objeto));
 let malo=null;try{await R.importarNube({raiz:mac,sb:alterno(),key,incluir:['nada']});}catch(e){malo=e;}
 afirmar(/No conozco «nada»/.test(malo?.message || ''),'un grupo que no existe se dice y no sube nada',malo?.message);
 // El peso de las copias de GitHub no cuenta: 800 MB de caché no hacen que lo demás «no quepa».
 const conCache=path.join(tmp,'con-cache');await escribir(conCache,'temp/_productos/p/producto.json','{}');await escribir(conCache,'mis_archivos/nota.md','n');
 await hueco(conCache,'mis_archivos/.anuncios-github-cache/enorme.bin',800*MB);await hueco(conCache,'mis_archivos/.anuncios-github/enorme.bin',800*MB);
 const pc=await R.pesarImportacion({raiz:conCache,incluir:Object.keys(R.GRUPOS_IMPORTAR)});
 afirmar(pc.cabe && pc.bytes<MB,'1,6 GB de copias de GitHub no cuentan en el peso',{bytes:pc.bytes});

 // El borde de 700 MB.
 const borde=async(nombre,extra)=>{
  const c=path.join(tmp,`borde-${nombre}`);await escribir(c,'temp/_productos/p/producto.json','{"a":1}');
  const chico=(await fs.stat(path.join(c,'temp/_productos/p/producto.json'))).size;
  await hueco(c,'temp/_productos/p/grande.bin',LIMITE_IMPORTAR-chico+extra);
  return c;
 };
 const justo=await borde('justo',0),pasa1=await borde('mas-1',1),pasa112=await borde('mas-112',112*MB);
 const pj=await R.pesarImportacion({raiz:justo,incluir:['productos']});
 afirmar(pj.bytes===LIMITE_IMPORTAR && pj.cabe && pj.sobra===0,'700 MB justos caben',{bytes:pj.bytes,sobra:pj.sobra});
 const p1=await R.pesarImportacion({raiz:pasa1,incluir:['productos']});
 afirmar(p1.bytes===LIMITE_IMPORTAR+1 && !p1.cabe && p1.sobra===1,'700 MB y un byte ya no caben',{bytes:p1.bytes,sobra:p1.sobra});
 for(const [nombre,carpeta,sobran] of [['un byte de más',pasa1,1],['112 MB de más',pasa112,112]]) {
  const sb=alterno();let e=null;try{await R.importarNube({raiz:carpeta,sb,key,incluir:['productos']});}catch(x){e=x;}
  afirmar(e?.codigo==='DEMASIADO_PESO' && sb.llamadas.length===0,`${nombre}: se niega y no toca Supabase (ni siquiera toma el turno)`,{codigo:e?.codigo,llamadas:sb.llamadas});
  afirmar(new RegExp(`sobran ${sobran} MB`).test(e?.message || '') && /700 MB/.test(e?.message || '') && /no subí nada/.test(e?.message || ''),`${nombre}: dice cuánto sobra («sobran ${sobran} MB»), el límite y que no subió nada`,e?.message);
 }
 // El mismo borde, subiendo de verdad (con un tope chico para no escribir 700 MB): justo cabe y sube; un byte menos de tope se niega.
 const real=path.join(tmp,'borde-real');await escribir(real,'temp/_productos/p/producto.json','{"a":1}');await escribir(real,'temp/_productos/p/foto.bin',crypto.randomBytes(1000));
 const exacto=(await R.pesarImportacion({raiz:real,incluir:['productos']})).bytes;
 const sbOk=nubeFalsa(),rOk=await R.importarNube({raiz:real,sb:sbOk,key,incluir:['productos'],limiteBytes:exacto});
 afirmar(rOk.archivos===2 && sbOk.objetos.size>0,'con el tope igual al peso, sube',{archivos:rOk.archivos});
 const sbNo=alterno();let eNo=null;try{await R.importarNube({raiz:real,sb:sbNo,key,incluir:['productos'],limiteBytes:exacto-1});}catch(x){eNo=x;}
 afirmar(eNo?.codigo==='DEMASIADO_PESO' && sbNo.llamadas.length===0,'con el tope un byte menor que el peso, no sube nada',{codigo:eNo?.codigo,llamadas:sbNo.llamadas});

 // Reemplazar avisa que lo anterior sigue ocupando lugar hasta la poda.
 const sbRe=nubeFalsa(),avRe=[];await R.importarNube({raiz:real,sb:sbRe,key,incluir:['productos']});
 await R.importarNube({raiz:real,sb:sbRe,key,incluir:['productos'],reemplazar:true,avisar:t=>avRe.push(t)});
 afirmar(avRe.some(t=>/ocupa lugar/.test(t) && /30 más recientes/.test(t) && /7 días/.test(t)) && !avRe.some(t=>/10 minutos/.test(t)),'al reemplazar avisa, sin prometer 10 minutos, que la versión anterior sigue guardada hasta que la poda la borre (30 más recientes y una por día durante 7 días)',avRe);

 // El comando de verdad: por omisión solo los productos, el peso antes de pedir claves, y sin claves cuando solo se pesa.
 const pesar=await correr(RESPALDO,['importar-nube',mac,'--solo-pesar']);
 afirmar(pesar.codigo===0 && /^Se subirían 3 archivos .*: tus productos\./.test(pesar.salida) && /biblioteca: \d+ archivos/.test(pesar.salida) && /Cabe/.test(pesar.salida),'«--solo-pesar»: por omisión solo los productos, lista lo que pesa cada cosa y no pide ninguna clave',pesar.salida);
 const dos=await correr(RESPALDO,['importar-nube',mac,'--solo-pesar','--incluir','productos,biblioteca']);
 afirmar(dos.codigo===0 && /tus productos, tu biblioteca/.test(dos.salida.split('\n')[0]),'«--incluir productos,biblioteca» elige más, de forma explícita',dos.salida);
 const todo=await correr(RESPALDO,['importar-nube',mac,'--solo-pesar','--todo']);
 afirmar(todo.codigo===0 && /todo lo que se respalda|tus anuncios/.test(todo.salida.split('\n')[0]) && !/anuncios-github/.test(todo.salida),'«--todo» elige todo, también sin lo de GitHub',todo.salida);
 const raro=await correr(RESPALDO,['importar-nube',mac,'--solo-pesar','--incluir','nada']);
 afirmar(raro.codigo===1 && /No conozco «nada»/.test(raro.salida),'«--incluir» con un nombre desconocido sale con 1 y lo dice',raro.salida);
 const largo=await correr(RESPALDO,['importar-nube',pasa112]);
 afirmar(largo.codigo===1 && /Se van a subir 2 archivos \(812 MB, de un máximo de 700 MB\)/.test(largo.salida) && /sobran 112 MB/.test(largo.salida) && !/Project URL|service_role|KADS_CIFRADO/.test(largo.salida),'el comando de verdad se niega a 812 MB: sale con 1, dice «sobran 112 MB» y no llega a pedir las claves',largo.salida);
 // (SEG-004) --reemplazar sin decir qué subir se niega antes de pedir claves; diciéndolo, sigue su camino.
 const sinElegir=await correr(RESPALDO,['importar-nube',mac,'--reemplazar']);
 afirmar(sinElegir.codigo===1 && /--reemplazar/.test(sinElegir.salida) && /--incluir/.test(sinElegir.salida) && /--todo/.test(sinElegir.salida) && /No pedí ninguna clave ni subí nada/.test(sinElegir.salida) && !/Project URL|service_role|KADS_CIFRADO:|Se van a subir/.test(sinElegir.salida),'«--reemplazar» sin --incluir ni --todo se niega con 1, antes de pedir claves ni pesar, y pide la elección explícita',sinElegir.salida);
 const conElegir=await correr(RESPALDO,['importar-nube',pasa112,'--reemplazar','--incluir','productos']);
 const conTodo=await correr(RESPALDO,['importar-nube',pasa112,'--reemplazar','--todo']);
 afirmar(!/Con --reemplazar tienes que decir/.test(conElegir.salida+conTodo.salida) && /sobran 112 MB/.test(conElegir.salida) && /sobran 112 MB/.test(conTodo.salida),'«--reemplazar --incluir …» y «--reemplazar --todo» pasan esa revisión y siguen con el peso',{a:conElegir.salida,b:conTodo.salida});
 const sinPeso=await correr(RESPALDO,['importar-nube',pasa112,'--solo-pesar']);
 afirmar(sinPeso.codigo===1 && /NO cabe: sobran 112 MB/.test(sinPeso.salida),'«--solo-pesar» de algo que no cabe sale con 1',sinPeso.salida);
}

// =====================================================================================================================
// 2) SUBIDAS: 50 MB por archivo
// =====================================================================================================================
async function grupoSubidas() {
 titulo('2) Subidas: 50 MB por archivo, rechazadas antes de enviar (navegador) y otra vez en la puerta y en el motor');
 const C=await cargar('deploy/nube/comun.mjs'),P=await cargar('deploy/nube/puerta.mjs'),M=await cargar('deploy/nube/motor.mjs');
 const {llave,sellar,abrir}=C,key=llave(nuevaLlave().toString('hex'));

 // --- el navegador: se corre kads-nube.js tal cual en un entorno de ejemplo (sin red; cada llamada queda anotada)
 const script=await fs.readFile(NAVEGADOR,'utf8');
 function navegador(responder=null) {
  const llamadas=[];
  class Peticion extends Request{constructor(i,init){super(typeof i==='string'?new URL(i,'https://kads.test/').href:i,init);}}
  const ctx={document:{querySelector:()=>({})},location:{origin:'https://kads.test',href:'https://kads.test/'},Blob,Request:Peticion,Response,Headers,URL,DOMException,XMLHttpRequest:class{},console};
  ctx.window=ctx;
  ctx.fetch=async(input,init={})=>{
   const url=String(typeof input==='string'?input:input.url);
   llamadas.push({url,metodo:init.method || 'GET',bytes:init.body?.size ?? null});
   const propia=responder?.(url,llamadas);if(propia)return propia;
   if(url.endsWith('/api/nube/subida'))return Response.json({id:'t1',url:'https://almacen.test/subir'});
   return Response.json({ok:true});
  };
  vm.createContext(ctx);vm.runInContext(script,ctx);
  return {ctx,llamadas};
 }
 const enBorde=n=>new Blob([new Uint8Array(n)],{type:'video/mp4'});
 {
  const {ctx,llamadas}=navegador();
  afirmar(Boolean(ctx.window.kadsNube),'kads-nube.js arranca en la nube');
  const r=await ctx.window.fetch('/api/carga',{method:'POST',body:enBorde(LIMITE_ARCHIVO+1)});
  const d=await r.json().catch(()=>({}));
  afirmar(r.status===413 && /un poco más de 50 MB/.test(d.error || '') && llamadas.length===0,'50 MB y un byte: se rechaza con un 413 que dice el límite, SIN llamar a nadie (ni a la puerta ni a Supabase)',{estado:r.status,error:d.error,llamadas});
 }
 {
  const {ctx,llamadas}=navegador();
  const r64=await ctx.window.fetch('/api/carga',{method:'POST',body:enBorde(64*MB)}),d64=await r64.json().catch(()=>({}));
  afirmar(r64.status===413 && /pesa 64 MB y/.test(d64.error || '') && /hasta 50 MB/.test(d64.error || '') && llamadas.length===0,'64 MB: se rechaza y dice cuánto pesa y el límite',{estado:r64.status,error:d64.error,llamadas});
 }
 {
  const {ctx,llamadas}=navegador();
  const r=await ctx.window.fetch('/api/carga',{method:'POST',body:enBorde(LIMITE_ARCHIVO)});
  const subida=llamadas.find(x=>x.url==='https://almacen.test/subir');
  afirmar(r.status===200 && subida?.bytes===LIMITE_ARCHIVO && llamadas.length===3,'50 MB justos: sí se sube (puerta, almacén y pedido)',{estado:r.status,llamadas});
 }
 {
  const {ctx,llamadas}=navegador();
  const r=await ctx.window.fetch('/api/carga',{method:'POST',body:enBorde(2*MB)});
  afirmar(r.status===200 && llamadas.length===3,'2 MB: sube directo, como siempre',llamadas);
  const chico=navegador();await chico.ctx.window.fetch('/api/carga',{method:'POST',body:enBorde(500*1024)});
  afirmar(chico.llamadas.length===1 && chico.llamadas[0].url.endsWith('/api/carga'),'menos de 1 MB: va por la puerta, sin transporte directo',chico.llamadas);
 }
 {
  const {ctx,llamadas}=navegador();let e=null;
  try{await ctx.window.kadsNube.enviar('/api/carga',{method:'POST',body:enBorde(LIMITE_ARCHIVO+1),onprogress:()=>{}});}catch(x){e=x;}
  afirmar(/50 MB/.test(e?.message || '') && llamadas.length===0,'kadsNube.enviar (con barra de avance) también rechaza 51 MB antes de enviar',{mensaje:e?.message,llamadas});
  const justo=navegador();let e2=null;try{await justo.ctx.window.kadsNube.enviar('/api/carga',{method:'POST',body:enBorde(LIMITE_ARCHIVO)});}catch(x){e2=x;}
  afirmar(!e2 && justo.llamadas.length===3,'kadsNube.enviar con 50 MB justos sí sube',{error:e2?.message,llamadas:justo.llamadas});
 }
 afirmar(/const LIMITE=50\*1024\*1024;/.test(script),'el límite del navegador vale 50 MB, lo mismo que LIMITE_ARCHIVO');

 // --- la puerta
 process.env.KADS_SUPABASE_URL='https://supabase.invalid';process.env.KADS_SUPABASE_ANON='anon-falsa';
 const rpcs=[];
 const sb={rpc:async(fn)=>{rpcs.push(fn);return true;},tabla:async()=>[],subirFirmado:async()=>'https://almacen.invalid/subir/x'};
 const fetcher=async(url)=>url.endsWith('/auth/v1/user')?Response.json({id:'dueno-1'}):url.endsWith('/rpc/kads_mi_acceso')?Response.json([{rol:'owner',secciones:[]}]):Response.json({});
 const origen='https://kads-prueba.vercel.app';
 const puerta=P.crearPuerta({sb,key,origen,fetcher,dormir:async()=>{},nube:true,estaticos:null,env:{KADS_NUBE:'1',KADS_ETAPA:'5'}});
 await conServidor(puerta,async base=>{
  const pedir=bytes=>C.pedirLocal(base+'/api/nube/subida',{method:'POST',headers:{host:new URL(origen).host,cookie:'kads_sesion=dueno','content-type':'application/json'},body:JSON.stringify({ruta:'/api/productos',metodo:'POST',bytes})});
  const pideEste=async bytes=>{const antes=rpcs.length,r=await pedir(bytes);return {r,d:await r.json(),pidio:rpcs.length>antes};};
  const a=await pideEste(LIMITE_ARCHIVO);
  afirmar(a.r.status===200 && a.pidio && /^https:/.test(a.d.url || ''),'puerta: 50 MB justos reciben su enlace de subida',{estado:a.r.status,d:a.d});
  const b=await pideEste(LIMITE_ARCHIVO+1);
  afirmar(b.r.status===413 && b.d.codigo==='ARCHIVO_MUY_GRANDE' && /50 MB/.test(b.d.error) && !b.pidio,'puerta: 50 MB y un byte se rechazan con 413, dicen el límite y no reservan ninguna subida',{estado:b.r.status,d:b.d,pidio:b.pidio});
  const c=await pideEste(2*1024**3);
  afirmar(c.r.status===413 && !c.pidio,'puerta: 2 GB (el límite de antes) ya no pasa',{estado:c.r.status,d:c.d});
  const d0=await pideEste(0);
  afirmar(d0.r.status===400 && !d0.pidio,'puerta: 0 bytes es una subida inválida',{estado:d0.r.status,d:d0.d});
 });

 // --- el motor: lo que la app contesta (salidas) tampoco puede pasar de 50 MB
 async function salidaDe({largo=null,bytes}) {
  const contestadas=[],puestas=[];
  const sbm={rpc:async(fn,a)=>{if(fn==='kads_motor_contestar'){contestadas.push(abrir(a.p_sobre,key));}return true;},
   putStream:async(b,k,stream,tam)=>{let n=0;for await(const c of stream)n+=c.length;puestas.push({k,tam,n});},borrar:async()=>{},tabla:async()=>null};
  const cuerpo=()=>{let falta=bytes;return new ReadableStream({pull(c){if(falta<=0){c.close();return;}const t=Math.min(falta,MB);falta-=t;c.enqueue(new Uint8Array(t));}});};
  const fetcherLocal=async()=>new Response(cuerpo(),{status:200,headers:{'content-type':'video/mp4',...(largo!==null?{'content-length':String(largo)}:{})}});
  const id=crypto.randomUUID();
  await M.ejecutarPedido({pedido:{id,sobre:sellar({ruta:'/archivos/video.mp4',metodo:'GET',headers:[]},key)},sb:sbm,key,dueno:crypto.randomUUID(),cerca:1,estado:{guardar:async()=>{}},urlLocal:'http://127.0.0.1:1',origen,fetcher:fetcherLocal});
  const ultima=contestadas.at(-1);let datos=null;try{datos=JSON.parse(Buffer.from(ultima.body,'base64'));}catch{/* no era JSON: una salida normal */}
  return {ultima,cuerpo:datos,puestas};
 }
 {
  const anunciada=await salidaDe({largo:LIMITE_ARCHIVO+1,bytes:1000});
  afirmar(anunciada.ultima?.status===413 && anunciada.cuerpo?.codigo==='ARCHIVO_MUY_GRANDE' && /50 MB/.test(anunciada.cuerpo.error) && anunciada.puestas.length===0,'motor: una salida que anuncia más de 50 MB termina con un 413 claro y no se sube',{ultima:anunciada.ultima?.status,cuerpo:anunciada.cuerpo,puestas:anunciada.puestas});
  const sinLargo=await salidaDe({bytes:LIMITE_ARCHIVO+1});
  afirmar(sinLargo.ultima?.status===413 && sinLargo.cuerpo?.codigo==='ARCHIVO_MUY_GRANDE' && /más de 50 MB/.test(sinLargo.cuerpo.error) && sinLargo.puestas.length===0,'motor: una salida sin tamaño anunciado se corta al pasar de 50 MB, con el mismo mensaje y sin subir nada',{ultima:sinLargo.ultima?.status,cuerpo:sinLargo.cuerpo,puestas:sinLargo.puestas});
  const justa=await salidaDe({bytes:LIMITE_ARCHIVO});
  afirmar(justa.ultima?.status===200 && justa.puestas.length===1 && justa.puestas[0].n===LIMITE_ARCHIVO,'motor: una salida de 50 MB justos sí se entrega',{ultima:justa.ultima?.status,puestas:justa.puestas});
  const chica=await salidaDe({bytes:100*1024});
  afirmar(chica.ultima?.status===200 && chica.puestas.length===0,'motor: una salida chica va dentro de la respuesta, como siempre');
 }

 // (SEG-004) Una sesión vencida pero renovable no pierde lo escrito: la puerta rechaza (SESION_POR_RENOVAR) lo de más de 16 KB, el navegador renueva y reenvía el MISMO cuerpo, una sola vez.
 {
  const texto=n=>new Blob(['a'.repeat(n)],{type:'text/plain'});
  const rechazo=(codigo)=>Response.json({error:'x',codigo},{status:413});
  const caso=async(tam,respuestas)=>{
   let nCarga=0;const {ctx,llamadas}=navegador(url=>url.endsWith('/api/carga')?respuestas[Math.min(nCarga++,respuestas.length-1)]():null);
   const r=await ctx.window.fetch('/api/carga',{method:'POST',body:texto(tam)});return {r,llamadas,carga:llamadas.filter(x=>x.url.endsWith('/api/carga')),yo:llamadas.filter(x=>x.url.endsWith('/api/acceso/yo'))};
  };
  const a=await caso(20*1024,[()=>rechazo('SESION_POR_RENOVAR'),()=>Response.json({ok:true})]);
  afirmar(a.r.status===200 && a.yo.length===1 && a.carga.length===2 && a.carga.every(x=>x.bytes===20*1024) && a.llamadas.findIndex(x=>x.url.endsWith('/api/acceso/yo'))===1,'navegador: un cuerpo de 20 KB rechazado por sesión vencida renueva (/api/acceso/yo) y reenvía el mismo cuerpo, una vez',a.llamadas);
  const b=await caso(20*1024,[()=>rechazo('SESION_POR_RENOVAR')]);
  afirmar(b.r.status===413 && b.carga.length===2 && b.yo.length===1,'navegador: si tras renovar sigue rechazado, no insiste (un solo reintento) y devuelve el mensaje',b.llamadas);
  const c=await caso(20*1024,[()=>rechazo('ARCHIVO_MUY_GRANDE')]);
  afirmar(c.r.status===413 && c.carga.length===1 && c.yo.length===0,'navegador: otro rechazo no se reintenta ni renueva nada',c.llamadas);
  const d=await caso(2*1024,[()=>rechazo('SESION_POR_RENOVAR')]);
  afirmar(d.carga.length===1 && d.yo.length===0,'navegador: un cuerpo de 2 KB (cabe sin cuenta) se manda como siempre, sin renovar ni reenviar',d.llamadas);
  const e=await caso(20*1024,[()=>Response.json({ok:true})]);
  afirmar(e.r.status===200 && e.carga.length===1 && e.yo.length===0,'navegador: con la sesión al día no hay ninguna petición de más',e.llamadas);
 }
 // --- el SQL
 const sql=await fs.readFile(path.join(RAIZ,'deploy/supabase-motor.sql'),'utf8');
 afirmar(/file_size_limit=52428800 where id in \('kads-motor','kads-transferencias'\)/.test(sql) && !/2147483648/.test(sql) && 52428800===LIMITE_ARCHIVO,'el SQL limita las dos carpetas privadas a 52.428.800 bytes (50 MB), no a 2 GB');
}

// =====================================================================================================================
// 3) TEMPORALES: lo leído se borra al momento, lo que nadie leyó en menos de 1 hora
// =====================================================================================================================
async function grupoTemporales() {
 titulo('3) Temporales: una entrega ya leída se borra en menos de 1 hora');
 const C=await cargar('deploy/nube/comun.mjs'),P=await cargar('deploy/nube/puerta.mjs'),M=await cargar('deploy/nube/motor.mjs');
 const {llave,sellar,abrir}=C,key=llave(nuevaLlave().toString('hex'));
 process.env.KADS_SUPABASE_URL='https://supabase.invalid';process.env.KADS_SUPABASE_ANON='anon-falsa';
 const origen='https://kads-prueba.vercel.app',ESTADO_LISTO={vence:new Date(Date.now()+90000).toISOString(),fase:'listo',fase_desde:new Date(Date.now()-3600e3).toISOString(),fallas:0,ultima_falla:null};
 // Una base de ejemplo con lo que cuenta aquí: pedidos, tramos, subidas y los archivos de kads-transferencias.
 function baseDeEjemplo({ahora=Date.now,falla={}}={}) {
  const pedidos=new Map(),tramos=new Map(),subidas=new Map(),objetos=new Map(),registro=[];
  const idsDe=q=>{const m=/id=in\.\(([^)]*)\)/.exec(q);return m?m[1].split(',').filter(Boolean):[q.match(/id=eq\.([^&]+)/)[1]];}; // un id (eq) o varios (in.(a,b,c))
  const sb={pedidos,tramos,subidas,objetos,registro,borrados:{pedidos:0,subidas:0},
   rpc:async(fn,d)=>{
    if(fn==='kads_motor_encolar'){pedidos.set(d.p_id,{id:d.p_id,sobre:d.p_sobre,estado:'pendiente',vence:new Date(ahora()+12*60000).toISOString()});return d.p_id;}
    if(fn==='kads_motor_contestar'){const p=pedidos.get(d.p_id);if(p){p.respuesta=d.p_sobre;p.estado=d.p_final?'listo':'trabajando';}return true;}
    if(fn==='kads_motor_cancelar'){const p=pedidos.get(d.p_id);if(p?.estado==='pendiente'){p.estado='incierto';return true;}return false;}
    return true;
   },
   tabla:async(t,q='',opt={})=>{
    if(t==='kads_motor_lider')return [ESTADO_LISTO];
    const borra=opt.method==='DELETE';
    if(t==='kads_motor_pedidos'){
     if(borra){if(falla.tablaBorrar)throw new Error('caído');for(const id of idsDe(q))pedidos.delete(id);registro.push(`borra pedido`);sb.borrados.pedidos++;return null;}
     if(opt.method==='PATCH'){
      if(falla.tablaBorrar)throw new Error('caído');
      const id=q.match(/id=eq\.([^&]+)/)[1],p=pedidos.get(id);registro.push(`PATCH pedidos ${q}`);
      const igual=/estado=eq\.([a-z]+)/.exec(q)?.[1];
      if(p && !(/estado=neq\.pendiente/.test(q) && p.estado==='pendiente') && (!igual || p.estado===igual))Object.assign(p,opt.body);
      return null;
     }
     const id=q.match(/id=eq\.([^&]+)/)?.[1];if(id)return [pedidos.get(id)].filter(Boolean);
     const antes=decodeURIComponent(q.match(/vence=lt\.([^&]+)/)[1]);return [...pedidos.values()].filter(p=>p.vence<antes).slice(0,100).map(p=>({id:p.id}));
    }
    if(t==='kads_motor_tramos' && opt.method==='DELETE'){if(falla.tablaBorrar)throw new Error('caído');tramos.delete(q.match(/pedido=eq\.([^&]+)/)[1]);return null;}
    if(t==='kads_motor_tramos'){const id=q.match(/pedido=eq\.([^&]+)/)[1],n=Number(q.match(/n=gt\.([^&]+)/)[1]);return (tramos.get(id) || []).filter(x=>x.n>n);}
    if(t==='kads_motor_subidas'){
     if(borra){if(falla.tablaBorrar)throw new Error('caído');const o=q.match(/objeto=eq\.([^&]+)/);sb.borrados.subidas++;if(o){for(const [k,v] of [...subidas])if(v.objeto===decodeURIComponent(o[1]))subidas.delete(k);return null;}for(const id of idsDe(q))subidas.delete(id);return null;}
     const antes=decodeURIComponent(q.match(/vence=lt\.([^&]+)/)[1]);return [...subidas.values()].filter(s=>s.vence<antes).slice(0,100).map(s=>({id:s.id,objeto:s.objeto}));
    }
    return [];
   },
   borrar:async(b,keys)=>{if(falla.borrar)throw new Error('caído');for(const k of keys)objetos.delete(k);},
   firmar:async(b,k)=>`https://almacen.invalid/${k}`,
   stream:async(b,k)=>new Response(objetos.get(k)).body,
   putStream:async(b,k,stream)=>{const a=[];for await(const c of stream)a.push(c);objetos.set(k,Buffer.concat(a));},
  };
  return sb;
 }
 // Atiende una petición GET a la puerta, con el motor «ya contestado» (la respuesta queda lista apenas se encola).
 async function entregar({respuesta,sb,metodo='GET',ruta='/api/estado',archivo=null,cookie='kads_sesion=dueno',cuerpo=null,conLargo=true,headers={},soloCabecera=null}) {
  const original=sb.rpc;
  sb.rpc=async(fn,d)=>{
   const r=await original(fn,d);
   if(fn==='kads_motor_encolar'){const p=sb.pedidos.get(d.p_id);const dato=typeof respuesta==='function'?respuesta(d.p_id):respuesta;if(dato.objeto)sb.objetos.set(dato.objeto,archivo || Buffer.from('VIDEO'));
    if(dato.tramos)sb.tramos.set(d.p_id,dato.tramos.map((b,n)=>({n,sobre:sellar({body:Buffer.from(b).toString('base64')},key)})));
    p.respuesta=sellar(dato.dato,key);p.estado='listo';}
   return r;
  };
  const fetcher=async(url,o={})=>url.endsWith('/auth/v1/user')?(o?.headers?.Authorization==='Bearer dueno'?Response.json({id:'u1'}):/^Bearer sin-aprobar/.test(o?.headers?.Authorization || '')?Response.json({id:o.headers.Authorization.slice(7)}):new Response('{}',{status:401})):url.endsWith('/rpc/kads_mi_acceso')?Response.json(/^Bearer sin-aprobar/.test(o?.headers?.Authorization || '')?[{rol:'pendiente',secciones:[]}]:[{rol:'owner',secciones:[]}]):url.startsWith('https://almacen.invalid/')?new Response(sb.objetos.get(url.replace('https://almacen.invalid/','')) ?? '',{status:sb.objetos.has(url.replace('https://almacen.invalid/',''))?200:404}):Response.json({});
  const puerta=P.crearPuerta({sb,key,origen,fetcher,dormir:async()=>{},nube:true,estaticos:null,env:{KADS_NUBE:'1',KADS_ETAPA:'5'}});
  try{
   return await conServidor(puerta,async base=>{
    if(soloCabecera) {
     // Solo la cabecera «Content-Length: n», sin mandar ni un byte del cuerpo: si la puerta contesta, es que decidió sin leerlo.
     const u=new URL(base);
     return await new Promise(fin=>{
      const x=net.connect(Number(u.port),u.hostname);let o='';const t=setTimeout(()=>{x.destroy();fin({status:null,datos:null});},1500);
      x.on('error',()=>{});x.on('data',d=>{o+=d;if(/\r\n\r\n[\s\S]*\}/.test(o)){clearTimeout(t);x.destroy();fin({status:Number(/^HTTP\/1\.1 (\d+)/.exec(o)?.[1]),datos:JSON.parse(o.slice(o.indexOf('\r\n\r\n')+4).replace(/^[0-9a-f]+\r\n/i,'').replace(/\r\n0\r\n\r\n$/,'').trim() || 'null')});}});
      x.write(`${metodo} ${ruta} HTTP/1.1\r\nHost: ${new URL(origen).host}\r\n${cookie?`Cookie: ${cookie}\r\n`:''}Content-Type: application/json\r\nContent-Length: ${soloCabecera}\r\n\r\n`);
     });
    }
    // Con `cuerpo` y conLargo=false el cuerpo viaja «chunked», sin Content-Length.
    const stream=cuerpo && !conLargo?new ReadableStream({start(c){c.enqueue(new Uint8Array(cuerpo));c.close();}}):cuerpo;
    const r=await C.pedirLocal(base+ruta,{method:metodo,headers:{host:new URL(origen).host,...(cookie?{cookie}:{}),...(cuerpo?{'content-type':'application/json'}:{}),...headers},body:stream || undefined});
    const texto=Buffer.from(await r.arrayBuffer());let datos=null;try{datos=JSON.parse(texto.toString());}catch{}
    return {status:r.status,cuerpo:texto,datos};
   });
  }finally{sb.rpc=original;}
 }
 const json=(status,extra={})=>({dato:{status,headers:[['content-type','application/json']],body:Buffer.from('{"ok":true}').toString('base64'),...extra}});
 // Lo que queda de un pedido ya entregado (SEG-001): la fila sigue (cuenta para el límite por minuto) pero sin sobre ni respuesta.
 const vaciado=sb=>[...sb.pedidos.values()].every(p=>p.sobre==='' && !p.respuesta && p.estado==='listo');
 {
  const sb=baseDeEjemplo(),r=await entregar({sb,respuesta:json(200)});
  afirmar(r.status===200 && sb.pedidos.size===1 && vaciado(sb),'puerta: la respuesta en línea ya leída se vacía al instante (la fila queda, sin sobre ni respuesta)',{estado:r.status,filas:[...sb.pedidos.values()]});
  afirmar(sb.registro.length>0 && sb.registro.every(x=>!/^borra pedido/.test(x) && (!/^PATCH/.test(x) || /estado=neq\.pendiente/.test(x))),'puerta: nunca borra la fila del pedido y solo vacía pedidos que ya no están pendientes',sb.registro);
 }
 {
  const sb=baseDeEjemplo(),r=await entregar({sb,metodo:'HEAD',respuesta:json(200)});
  afirmar(r.status===200 && sb.pedidos.size===1 && vaciado(sb),'puerta: también se vacía tras un HEAD',{estado:r.status,filas:[...sb.pedidos.values()]});
 }
 {
  const sb=baseDeEjemplo(),r=await entregar({sb,ruta:'/archivos/v.mp4',respuesta:id=>({objeto:`salidas/${id}`,dato:{status:200,headers:[['content-type','video/mp4']],objeto:`salidas/${id}`,tipo:'video/mp4'}}),archivo:Buffer.from('VIDEO-ENTREGADO')});
  afirmar(r.status===200 && r.cuerpo.toString()==='VIDEO-ENTREGADO' && sb.pedidos.size===1 && vaciado(sb) && sb.objetos.size===0,'puerta: una salida grande se entrega y, ya leída, se borra su archivo y se vacía su fila',{estado:r.status,pedidos:sb.pedidos.size,archivos:[...sb.objetos.keys()]});
 }
 {
  const sb=baseDeEjemplo(),r=await entregar({sb,ruta:'/api/vivo',respuesta:{tramos:['hola ','mundo'],dato:{status:200,headers:[['content-type','text/event-stream']],stream:true,fin:true}}});
  afirmar(r.status===200 && r.cuerpo.toString()==='hola mundo' && sb.pedidos.size===1 && vaciado(sb) && sb.tramos.size===0,'puerta: una respuesta en vivo ya leída también se vacía y se borran sus tramos',{estado:r.status,cuerpo:r.cuerpo.toString(),filas:sb.pedidos.size,tramos:sb.tramos.size});
 }
 {
  const sb=baseDeEjemplo({falla:{tablaBorrar:true,borrar:true}}),r=await entregar({sb,respuesta:json(200)});
  afirmar(r.status===200 && r.cuerpo.toString()==='{"ok":true}','puerta: si no puede borrar, la persona recibe igual su respuesta (la limpieza lo recoge después)',{estado:r.status});
 }
 {
  // Si el archivo de la salida no se pudo borrar, la fila queda ENTERA (con su respuesta): la limpieza sabe qué archivo falta borrar.
  const sb=baseDeEjemplo({falla:{borrar:true}}),r=await entregar({sb,ruta:'/archivos/v.mp4',respuesta:id=>({objeto:`salidas/${id}`,dato:{status:200,headers:[['content-type','video/mp4']],objeto:`salidas/${id}`,tipo:'video/mp4'}}),archivo:Buffer.from('VIDEO')});
  afirmar(r.status===200 && sb.pedidos.size===1 && [...sb.pedidos.values()].every(p=>p.respuesta) && sb.objetos.size===1,'puerta: si no pudo borrar el archivo de la salida, deja la fila entera para que la limpieza lo borre',{estado:r.status,filas:[...sb.pedidos.values()].map(p=>Boolean(p.respuesta)),archivos:sb.objetos.size});
 }
 // (SEG-001) El límite de pedidos por minuto sigue contando lo ya entregado: el pedido 31 en serie se rechaza aunque los 30 anteriores se entregaron.
 // La base de ejemplo cuenta, como kads_motor_encolar, las filas del último minuto (aquí el tope es 30, el de quien no tiene cuenta; el SQL real se prueba en probar-nube.mjs).
 {
  const sb=baseDeEjemplo(),rpcBase=sb.rpc,limite=30;
  sb.rpc=async(fn,d)=>{if(fn==='kads_motor_encolar' && sb.pedidos.size>=limite)throw Object.assign(new Error('demasiados pedidos'),{status:400});return rpcBase(fn,d);};
  const estados=[];for(let i=0;i<limite+10;i++)estados.push((await entregar({sb,respuesta:json(200)})).status);
  afirmar(estados.slice(0,limite).every(x=>x===200) && estados.slice(limite).every(x=>x!==200) && sb.pedidos.size===limite,'puerta: tras entregar 30 pedidos, el 31 y los siguientes se rechazan (el freno por minuto no se pierde al entregar)',{primeros:estados.slice(0,limite+2),filas:sb.pedidos.size});
 }

 // (SEG-004) Sin una persona verificada el cuerpo de un pedido no pasa de 16 KB: lo que entra a la cola lo descarga el motor (30 pedidos de 1 MB por minuto = 5 GB en hora y media).
 // Se rechaza antes de leer el resto y SIN llamar a kads_motor_encolar. Una cookie inventada (de sesión o de renovación) no es una persona.
 {
  const LIM=16*1024,KB=n=>Buffer.alloc(n,97);
  const anonimo=(opts)=>{const sb=baseDeEjemplo();return entregar({sb,metodo:'POST',ruta:'/api/acceso/entrar',respuesta:json(200),...opts}).then(r=>({...r,pedidos:sb.pedidos.size}));};
  afirmar(P.LIMITE_SIN_CUENTA===LIM,'el tope sin cuenta es de 16 KB (16.384 bytes)',P.LIMITE_SIN_CUENTA);
  const a=await anonimo({cookie:null,cuerpo:KB(17*1024)});
  afirmar(a.status===413 && a.pedidos===0 && a.datos?.codigo==='CUERPO_SIN_CUENTA' && /16 KB/.test(a.datos?.error || ''),'sin cuenta, un POST de 17 KB (con Content-Length) da 413, dice el límite y no encola nada',{estado:a.status,pedidos:a.pedidos,datos:a.datos});
  const b=await anonimo({cookie:null,cuerpo:KB(17*1024),conLargo:false});
  afirmar(b.status===413 && b.pedidos===0 && b.datos?.codigo==='CUERPO_SIN_CUENTA','sin cuenta, un POST de 17 KB sin Content-Length (chunked) también da 413 y no encola nada',{estado:b.status,pedidos:b.pedidos,datos:b.datos});
  const c=await anonimo({cookie:'kads_sesion=inventada',cuerpo:KB(17*1024)});
  afirmar(c.status===413 && c.pedidos===0 && c.datos?.codigo==='CUERPO_SIN_CUENTA','con una cookie de sesión inventada, 17 KB dan 413 y no encolan nada (una cookie no es una persona)',{estado:c.status,pedidos:c.pedidos});
  const d=await anonimo({cookie:'kads_refresco=inventada',cuerpo:KB(17*1024)});
  afirmar(d.status===413 && d.pedidos===0 && d.datos?.codigo==='SESION_POR_RENOVAR' && /vuelve a enviarlo/.test(d.datos?.error || ''),'con una cookie de renovación inventada, 17 KB dan 413 con el código de «renovar y reenviar» y no encolan nada',{estado:d.status,pedidos:d.pedidos,datos:d.datos});
  const sinLeer=await anonimo({cookie:null,soloCabecera:1024*1024});
  afirmar(sinLeer.status===413 && sinLeer.datos?.codigo==='CUERPO_SIN_CUENTA','si la cabecera ya dice más de 16 KB, la puerta contesta 413 sin esperar ni leer el cuerpo',{estado:sinLeer.status,datos:sinLeer.datos});
  const e=await anonimo({cookie:null,cuerpo:KB(2*1024)});
  afirmar(e.status===200 && e.pedidos===1,'sin cuenta, un POST de 2 KB sigue pasando',{estado:e.status,pedidos:e.pedidos});
  const f=await anonimo({cookie:null,cuerpo:KB(LIM)}),g=await anonimo({cookie:null,cuerpo:KB(LIM+1)});
  afirmar(f.status===200 && f.pedidos===1 && g.status===413 && g.pedidos===0,'el borde: 16.384 bytes pasan y 16.385 no',{f:f.status,g:g.status});
  const h=await anonimo({cookie:null,cuerpo:KB(LIM+1),conLargo:false}),i=await anonimo({cookie:null,cuerpo:KB(LIM),conLargo:false});
  afirmar(h.status===413 && h.pedidos===0 && i.status===200 && i.pedidos===1,'el mismo borde sin Content-Length: 16.384 pasan y 16.385 no',{h:h.status,i:i.status});
  const j=await anonimo({cookie:'kads_sesion=dueno',ruta:'/api/estado',cuerpo:KB(900*1024)});
  afirmar(j.status===200 && j.pedidos===1,'una persona verificada envía 900 KB igual que antes',{estado:j.status,pedidos:j.pedidos});
  const k=await anonimo({cookie:'kads_sesion=dueno',ruta:'/api/estado',cuerpo:KB(900*1024),conLargo:false});
  afirmar(k.status===200 && k.pedidos===1,'una persona verificada envía 900 KB también sin Content-Length',{estado:k.status,pedidos:k.pedidos});
  const l=await anonimo({cookie:'kads_sesion=dueno',ruta:'/api/estado',cuerpo:KB(1024*1024+1)});
  afirmar(l.status===413 && l.pedidos===0 && /subida directa/.test(l.datos?.error || ''),'y a una persona verificada, más de 1 MB sigue pidiéndole la subida directa',{estado:l.status,datos:l.datos});
  // registrarse no basta: con sesión buena pero cuenta sin aprobar rige el mismo tope de 16 KB (si no, 600 pedidos de 1 MB por minuto)
  for(const conLargo of [true,false]){
   const m=await anonimo({cookie:'kads_sesion=sin-aprobar; kads_refresco=x',ruta:'/api/estado',cuerpo:KB(17*1024),conLargo});
   afirmar(m.status===413 && m.pedidos===0 && m.datos?.codigo==='CUENTA_SIN_APROBAR',`una cuenta sin aprobar no pasa de 16 KB ${conLargo?'con':'sin'} Content-Length, no encola nada y no se le pide renovar`,{estado:m.status,pedidos:m.pedidos,datos:m.datos});
   const o=await anonimo({cookie:'kads_sesion=sin-aprobar',ruta:'/api/estado',cuerpo:KB(2*1024),conLargo});
   afirmar(o.status===200 && o.pedidos===1,`una cuenta sin aprobar sigue enviando 2 KB ${conLargo?'con':'sin'} Content-Length`,{estado:o.status,pedidos:o.pedidos});
  }
  // y el freno por minuto: 600 solo con cuenta aprobada; sin aprobar, 30 por dirección aunque sean varias cuentas. La base cuenta por cliente y límite, como el SQL real.
  {
   const sb=baseDeEjemplo(),rpcBase=sb.rpc,porCliente=new Map();
   sb.rpc=async(fn,d)=>{if(fn==='kads_motor_encolar'){const n=porCliente.get(d.p_cliente) || 0;if(n>=d.p_limite)throw Object.assign(new Error('demasiados pedidos'),{status:400});porCliente.set(d.p_cliente,n+1);}return rpcBase(fn,d);};
   const pedir=async(cookie,n,ip)=>{let si=0;for(let i=0;i<n;i++)if((await entregar({sb,cookie,respuesta:json(200),headers:{'x-real-ip':ip}})).status===200)si++;return si;};
   const una=await pedir('kads_sesion=sin-aprobar-1',20,'203.0.113.7'),otra=await pedir('kads_sesion=sin-aprobar-2',40,'203.0.113.7'),dueno=await pedir('kads_sesion=dueno',60,'203.0.113.7');
   afirmar(una===20 && otra===10,'dos cuentas sin aprobar en la misma dirección comparten 30 pedidos por minuto',{una,otra});
   afirmar(dueno===60,'una cuenta aprobada en esa misma dirección no se frena con ellas',{dueno});
  }
  // una falla momentánea al mirar el rol no le baja el cupo a quien ya se sabía aprobado, y sin un «sí» reciente rige el cupo bajo
  {
   const sb=baseDeEjemplo(),rpcBase=sb.rpc,limites=[];let t=Date.now(),cae='no';
   sb.rpc=async(fn,d)=>{if(fn==='kads_motor_encolar'){limites.push(d.p_limite);throw Object.assign(new Error('hasta aquí'),{status:400});}return rpcBase(fn,d);};
   const fetcher=async url=>{if(url.endsWith('/auth/v1/user'))return Response.json({id:'u1'});if(cae==='red')throw new Error('sin red');if(cae==='500')return Response.json({message:'caído'},{status:500});return Response.json([{rol:'owner',secciones:[]}]);};
   const puerta=P.crearPuerta({sb,key,origen,fetcher,ahora:()=>t,dormir:async()=>{},nube:true,estaticos:null,env:{KADS_NUBE:'1',KADS_ETAPA:'5'}});
   await conServidor(puerta,async base=>{
    const ir=()=>C.pedirLocal(base+'/api/estado',{headers:{host:new URL(origen).host,cookie:'kads_sesion=dueno'}}).then(r=>r.arrayBuffer());
    ESTADO_LISTO.vence=new Date(t+600000).toISOString();
    await ir();t+=20000;cae='500';await ir();t+=20000;cae='red';await ir();t+=30000;await ir();cae='no';await ir();
   });
   afirmar(limites.join()==='600,600,600,30,600','si Supabase falla al mirar el rol, el último «sí» vale hasta 60 s, la falla no se recuerda y el pedido no se cae',limites);
  }
  // el gasto: 30 POST anónimos por minuto de cuerpos grandes ya no entran (antes: hasta 1 MB cada uno a la cola; aquí 100 KB para que el cliente de prueba no se corte al escribir)
  const sbFlood=baseDeEjemplo();let entraron=0;
  for(let n=0;n<30;n++){const r=await entregar({sb:sbFlood,metodo:'POST',ruta:'/api/acceso/entrar',cookie:null,cuerpo:KB(100*1024),respuesta:json(200)});if(r.status===200)entraron++;}
  afirmar(entraron===0 && sbFlood.pedidos.size===0,'30 POST anónimos de 100 KB seguidos: ninguno entra a la cola',{entraron,pedidos:sbFlood.pedidos.size});
 }
 // (SEG-004) Si el cliente corta antes de la respuesta, el cuerpo no se queda en la base: el pedido pendiente se cancela y se vacía. Uno que el motor ya tomó no se toca.
 {
  const cortar=async({tomado})=>{
   const sb=baseDeEjemplo(),puerta=P.crearPuerta({sb,key,origen,fetcher:async(url,o={})=>url.endsWith('/auth/v1/user')?Response.json({id:'u1'}):url.endsWith('/rpc/kads_mi_acceso')?Response.json([{rol:'owner',secciones:[]}]):Response.json({}),
    dormir:()=>new Promise(r=>setTimeout(r,5)),nube:true,estaticos:null,env:{KADS_NUBE:'1',KADS_ETAPA:'5'}});
   const rpcBase=sb.rpc;sb.rpc=async(fn,d)=>{const r=await rpcBase(fn,d);if(fn==='kads_motor_encolar' && tomado)sb.pedidos.get(d.p_id).estado='trabajando';return r;};
   await conServidor(puerta,async base=>{
    const u=new URL(base);
    await new Promise(fin=>{
     const q=http.request({host:u.hostname,port:u.port,path:'/api/estado',method:'POST',headers:{host:new URL(origen).host,cookie:'kads_sesion=dueno','content-type':'application/json'}});
     q.on('error',()=>{});q.end(Buffer.alloc(100*1024,98));
     const esperar=setInterval(()=>{if(sb.pedidos.size){clearInterval(esperar);setTimeout(()=>{q.destroy();setTimeout(fin,150);},60);}},5);
    });
    for(let i=0;i<100;i++){const p=[...sb.pedidos.values()][0];if(p && (p.sobre==='' || tomado) && (tomado || p.estado==='incierto'))break;await new Promise(r=>setTimeout(r,10));}
   });
   return [...sb.pedidos.values()][0];
  };
  const p1=await cortar({tomado:false});
  afirmar(p1?.estado==='incierto' && p1.sobre==='' && !p1.respuesta,'si el cliente corta, el pedido pendiente queda cancelado y sin su cuerpo (no llena la base hasta la limpieza)',p1 && {estado:p1.estado,sobre:p1.sobre.length});
  const p2=await cortar({tomado:true});
  afirmar(p2?.estado==='trabajando' && p2.sobre.length>1000,'si el motor ya lo tomó, cortar no lo cancela ni le quita el cuerpo',p2 && {estado:p2.estado,sobre:p2.sobre.length});
 }

 // Lo que nadie leyó: la limpieza del motor, con reloj simulado. Una «entrega» sin leer, creada en 0, y una subida sin usar.
 {
  let t=Date.parse('2026-12-15T12:00:00.000Z');const ahora=()=>t;
  const sb=baseDeEjemplo({ahora}),id=crypto.randomUUID(),sub=crypto.randomUUID();
  sb.pedidos.set(id,{id,estado:'listo',sobre:'x',respuesta:'y',vence:new Date(t+12*60000).toISOString()});sb.objetos.set(`salidas/${id}`,Buffer.from('v'));
  const entregado=crypto.randomUUID();sb.pedidos.set(entregado,{id:entregado,estado:'listo',sobre:'',respuesta:null,vence:new Date(t+12*60000).toISOString()});
  sb.subidas.set(sub,{id:sub,objeto:`entradas/${sub}`,vence:new Date(t+2*3600e3).toISOString(),usado:false});sb.objetos.set(`entradas/${sub}`,Buffer.from('s'));
  const limpiar=M.crearLimpiezaTemporal({sb,ahora});
  const t0=t;let borradaPedidoMin=null,borradaSubidaMin=null,prematuro=false;
  for(let tick=1;(tick*M.REPOSO.limpiezaMs)<=3*3600e3;tick++){
   t=t0+tick*M.REPOSO.limpiezaMs;await limpiar();
   const min=Math.round((t-t0)/60000);
   if(borradaPedidoMin===null && !sb.pedidos.has(id) && !sb.objetos.has(`salidas/${id}`))borradaPedidoMin=min;
   if(borradaPedidoMin===null && min<=12 && (!sb.pedidos.has(id)))prematuro=true;
   if(borradaSubidaMin===null && !sb.subidas.has(sub) && !sb.objetos.has(`entradas/${sub}`))borradaSubidaMin=min;
  }
  afirmar(borradaPedidoMin!==null && borradaPedidoMin<60 && !prematuro,`limpieza: una entrega que nadie leyó se borra (pedido y archivo) a los ${borradaPedidoMin} minutos de crearse, no antes de vencer y bastante antes de 1 hora`,{borradaPedidoMin,prematuro});
  afirmar(borradaSubidaMin!==null && borradaSubidaMin<=2*60+M.REPOSO.limpiezaMs/60000+M.REPOSO.graciaMs/60000,`limpieza: una subida que nadie usó se borra a los ${borradaSubidaMin} minutos (vence a las 2 horas, es la duración del enlace de Supabase)`,{borradaSubidaMin});
  afirmar(!sb.pedidos.has(entregado),'limpieza: la fila vaciada de un pedido ya entregado se quita cuando vence (no se queda para siempre)');
  afirmar(M.REPOSO.graciaMs+12*60000+M.REPOSO.limpiezaMs<60*60000,'el peor caso de la limpieza (vencer + gracia + un turno de limpieza) queda por debajo de 1 hora',{graciaMs:M.REPOSO.graciaMs,limpiezaMs:M.REPOSO.limpiezaMs});
  // Más de 100 vencidos a la vez: no se quedan por el límite del lote.
  const muchos=baseDeEjemplo({ahora});for(let i=0;i<250;i++){const x=crypto.randomUUID();muchos.pedidos.set(x,{id:x,estado:'listo',vence:new Date(t-3600e3).toISOString()});}
  await M.crearLimpiezaTemporal({sb:muchos,ahora})();
  afirmar(muchos.pedidos.size===0,'limpieza: 250 pedidos vencidos de una sola vez se borran todos (no solo el primer lote de 100)',{quedan:muchos.pedidos.size});
  afirmar(muchos.borrados.pedidos===3,'limpieza: los 250 se borran por lotes (3 peticiones de id=in.(…), no 250)',{peticiones:muchos.borrados.pedidos});
  // Y no toca lo que sigue vigente.
  const vivo=baseDeEjemplo({ahora});const v=crypto.randomUUID();vivo.pedidos.set(v,{id:v,estado:'trabajando',vence:new Date(t+60000).toISOString()});
  await M.crearLimpiezaTemporal({sb:vivo,ahora})();
  afirmar(vivo.pedidos.has(v),'limpieza: un pedido vigente no se toca');
 }
 // Una entrada ya usada (SEG-002): el motor borra su archivo pero NO su fila (queda «usada» y cuenta para el límite de subidas por minuto);
 // si el borrado del archivo falla, fila y archivo siguen y la limpieza los recoge al vencer.
 {
  const procesar=async(sb,sub)=>{
   const objeto=`entradas/${sub}`,original=sb.rpc,contestadas=[];sb.rpc=async(fn,a)=>{if(fn==='kads_motor_contestar')contestadas.push(a);return original(fn,a);};
   await M.ejecutarPedido({pedido:{id:crypto.randomUUID(),sobre:sellar({ruta:'/api/videos-propios',metodo:'POST',headers:[],objeto},key)},sb,key,dueno:crypto.randomUUID(),cerca:1,estado:{guardar:async()=>{}},urlLocal:'http://127.0.0.1:1',origen,
    fetcher:async(url,o)=>{for await(const _ of o.body);return new Response('{"ok":true}',{status:200,headers:{'content-type':'application/json'}});}});
   return contestadas.length;
  };
  const nuevaSubida=(sb,vence)=>{const sub=crypto.randomUUID(),objeto=`entradas/${sub}`;sb.subidas.set(sub,{id:sub,objeto,vence:new Date(vence).toISOString(),usado:true});sb.objetos.set(objeto,Buffer.from('cuerpo subido'));return sub;};
  {
   const sb=baseDeEjemplo(),sub=nuevaSubida(sb,Date.now()+3600e3),n=await procesar(sb,sub);
   afirmar(n>0 && !sb.objetos.has(`entradas/${sub}`) && sb.subidas.has(sub),'motor: una subida ya usada pierde su archivo apenas se procesa, pero su fila se queda (cuenta para el límite de subidas)',{contestadas:n,archivos:[...sb.objetos.keys()],subidas:sb.subidas.size});
  }
  {
   let t=Date.parse('2026-12-15T12:00:00.000Z');const falla={borrar:true},sb=baseDeEjemplo({ahora:()=>t,falla}),sub=nuevaSubida(sb,t+2*3600e3),n=await procesar(sb,sub);
   afirmar(n>0 && sb.subidas.has(sub) && sb.objetos.has(`entradas/${sub}`),'motor: si falla el borrado del archivo de una subida usada, la fila y el archivo siguen (y la persona igual recibe su respuesta)',{contestadas:n});
   falla.borrar=false;const limpiar=M.crearLimpiezaTemporal({sb,ahora:()=>t});
   t+=2*3600e3+M.REPOSO.graciaMs-1000;await limpiar();
   const antes=sb.subidas.has(sub);
   t+=M.REPOSO.limpiezaMs;const r=await limpiar();
   afirmar(antes && !sb.subidas.has(sub) && !sb.objetos.has(`entradas/${sub}`) && r.subidas===1,'limpieza: recoge archivo y fila de esa subida cuando vence (no antes)',{antes,quedan:sb.subidas.size,archivos:sb.objetos.size});
   // Y si la limpieza tampoco puede borrar el archivo, no suelta la fila (se reintenta en la vuelta siguiente).
   const sb3=baseDeEjemplo({ahora:()=>t,falla:{borrar:true}}),s3=nuevaSubida(sb3,t-3600e3);
   let cayo=false;try{await M.crearLimpiezaTemporal({sb:sb3,ahora:()=>t})();}catch{cayo=true;}
   afirmar(cayo && sb3.subidas.has(s3) && sb3.objetos.has(`entradas/${s3}`),'limpieza: si no logra borrar el archivo, tampoco borra la fila (queda para reintentar)',{cayo,subidas:sb3.subidas.size});
  }
 }
}

// =====================================================================================================================
// 4) REPOSO y ARRANQUE: cuánto baja de Supabase el motor, con un Supabase simulado
// =====================================================================================================================
// El Supabase simulado entiende lo que el motor le pide (cola, turno, tablas y la carpeta kads-motor) y cuenta cada respuesta: su cuerpo y las
// cabeceras que se declaran. Se usa el cliente de verdad (supabase() de comun.mjs) y el estado de verdad (crearEstado), así que cada pregunta del motor
// pasa por el mismo código que en producción. Solo el tiempo es de mentira: un reloj que avanza por saltos.
function supabaseSimulado({cabeceras=CABECERAS_ESTIMADAS}={}) {
 const objetos=new Map(),cuenta={respuestas:0,bytes:0,porTipo:new Map(),manifiestos:0,listas:0};
 let objetoVigente=null,cerca=0;
 const sumar=(tipo,cuerpo)=>{const b=cuerpo.length+cabeceras;cuenta.respuestas++;cuenta.bytes+=b;const x=cuenta.porTipo.get(tipo) || {n:0,bytes:0};x.n++;x.bytes+=b;cuenta.porTipo.set(tipo,x);};
 const responder=(tipo,texto,{status=200,tipoContenido='application/json'}={})=>{const b=Buffer.isBuffer(texto)?texto:Buffer.from(texto);sumar(tipo,b);return new Response(b,{status,headers:{'content-type':tipoContenido}});};
 const entrada=(nombre,datos)=>({name:nombre,id:crypto.randomUUID(),updated_at:'2026-12-15T12:00:00.000Z',created_at:'2026-12-15T12:00:00.000Z',last_accessed_at:'2026-12-15T12:00:00.000Z',
  metadata:{eTag:'"'+crypto.randomBytes(16).toString('hex')+'"',size:datos.length,mimetype:'application/octet-stream',cacheControl:'max-age=3600',lastModified:'2026-12-15T12:00:00.000Z',contentLength:datos.length,httpStatusCode:200}});
 const fetcher=async(url,opts={})=>{
  const u=new URL(url),p=decodeURIComponent(u.pathname),metodo=opts.method || 'GET';
  let m;
  if((m=/^\/rest\/v1\/rpc\/(.+)$/.exec(p))) {
   const fn=m[1];
   if(fn==='kads_motor_tomar')return responder('tomar','[]');
   if(fn==='kads_motor_arrendar'){cerca=cerca || 1;return responder('renovar el turno',String(cerca));}
   if(fn==='kads_motor_guardar'){objetoVigente=JSON.parse(opts.body).p_objeto;return responder('guardar versión','true');}
   return responder(fn,'true');
  }
  if((m=/^\/rest\/v1\/(kads_motor_[a-z]+)$/.exec(p))) {
   if(m[1]==='kads_motor_estado')return responder('leer versión vigente',JSON.stringify(objetoVigente?[{objeto:objetoVigente}]:[]));
   return responder(`limpieza de ${m[1]}`,'[]');
  }
  if((m=/^\/storage\/v1\/object\/list\/kads-motor$/.exec(p))) {
   cuenta.listas++;
   const {prefix,limit=100,offset=0}=JSON.parse(opts.body);
   const nombres=[...objetos.keys()].filter(k=>k.startsWith(prefix+'/')).map(k=>k.slice(prefix.length+1)).sort();
   return responder('lista de archivos',JSON.stringify(nombres.slice(offset,offset+limit).map(n=>entrada(n,objetos.get(`${prefix}/${n}`)))));
  }
  if((m=/^\/storage\/v1\/object\/authenticated\/kads-motor\/(.+)$/.exec(p))) {
   const d=objetos.get(m[1]);if(!d)return responder('archivo que no existe','{}',{status:404});
   const esManifiesto=m[1].startsWith('versiones/');if(esManifiesto)cuenta.manifiestos++;
   return responder(esManifiesto?'bajar una versión (manifiesto)':'bajar un bloque',d,{tipoContenido:'application/octet-stream'});
  }
  if((m=/^\/storage\/v1\/object\/kads-motor\/(.+)$/.exec(p)) && metodo==='POST'){objetos.set(m[1],Buffer.from(opts.body));return responder('subir archivo','{"Key":"x"}');}
  if(/^\/storage\/v1\/object\/kads-motor$/.test(p) && metodo==='DELETE'){for(const k of JSON.parse(opts.body).prefixes)objetos.delete(k);return responder('borrar archivos','[]');}
  throw new Error(`pedido no previsto al Supabase de ejemplo: ${metodo} ${p}`);
 };
 return {fetcher,objetos,cuenta,vigente:()=>objetoVigente,
  reiniciarCuenta(){cuenta.respuestas=0;cuenta.bytes=0;cuenta.porTipo.clear();cuenta.manifiestos=0;cuenta.listas=0;},
  copia(){const c=supabaseSimulado({cabeceras});for(const [k,v] of objetos)c.objetos.set(k,Buffer.from(v));c.fijarVigente(objetoVigente);return c;},fijarVigente(o){objetoVigente=o;}};
}
// Lo que arma el motor para guardar y restaurar (mismo objeto que en iniciarMotor).
function estadoDelMotor({E,sb,key,raiz,planPoda=null}) {
 return E.crearEstado({raiz,key,segundoPlano:true,registrar:()=>{},
  almacen:{put:(n,b)=>sb.put('kads-motor',n,b),get:n=>sb.get('kads-motor',n),listar:c=>sb.listar('kads-motor',c),borrar:ns=>sb.borrar('kads-motor',ns)},
  publicar:async objeto=>{await sb.rpc('kads_motor_guardar',{p_dueno:'d',p_cerca:1,p_objeto:objeto});planPoda?.publicada();},
  leerActual:async()=>(await sb.tabla('kads_motor_estado','id=eq.1&select=objeto'))?.[0]?.objeto});
}
// Productos de ejemplo: `archivos` fichas y fotos, de los cuales `grandes` pesan `tamGrande` bytes cada uno (como los 194 archivos de la Mac del dueño).
async function crearProductos(raiz,{archivos=194,grandes=42,tamGrande=2.3*MB}={}) {
 for(let i=0;i<archivos;i++){
  const rel=`temp/_productos/producto-${String(i%12).padStart(2,'0')}/${i<grandes?`fotos/foto-${i}.jpg`:`investigacion/nota-${i}.json`}`;
  await escribir(raiz,rel,crypto.randomBytes(i<grandes?Math.round(tamGrande):2000+(i*37)%9000));
 }
}
async function prepararCarpetaYNube({E,C,key,archivos,grandes,tamGrande,versiones=12}) {
 const raiz=path.join(tmp,`motor-${crypto.randomUUID().slice(0,6)}`),nube=supabaseSimulado();
 await crearProductos(raiz,{archivos,grandes,tamGrande});
 const sb=C.supabase({url:'https://supabase.invalid',secret:'servicio-falso',fetcher:nube.fetcher});
 // Un historial como el de un motor que ya se usó: `versiones` versiones publicadas.
 const previo=estadoDelMotor({E,sb,key,raiz});
 for(let i=0;i<versiones;i++){await fs.writeFile(path.join(raiz,'temp/_productos/producto-00/progreso.json'),JSON.stringify({i,r:crypto.randomBytes(16).toString('hex')}));await previo.guardar();await new Promise(r=>setTimeout(r,3));}
 await previo.vaciar();
 return {raiz,nube,sb};
}
// Un motor «encendido»: el reloj virtual, y las mismas actividades que iniciarMotor con Supabase (ver motor.mjs). `politica` dice cómo se espacian.
async function correrReposo({M,E,C,key,nube,sb,raiz,segundos=3600,politica,conCambios=false}) {
 let t=0;const ahora=()=>t;
 const sondeo=M.crearSondeo({ahora,...(politica.tramos?{tramos:politica.tramos}:{})});
 const plan=politica.conPlan?M.crearPlanPoda({ahora}):null;
 const estado=estadoDelMotor({E,sb,key,raiz,planPoda:plan});
 const cola=[];const programar=(en,nombre,fn)=>cola.push({en,nombre,fn});
 let medido=null;
 const medir=async()=>{const b=Math.round(estado.informe().bytesActivos);if(!Number.isFinite(b) || b===medido)return;await sb.rpc('kads_motor_medir',{p_dueno:'d',p_cerca:1,p_bytes:b});medido=b;};
 const limpiarTemporales=M.crearLimpiezaTemporal({sb,ahora:()=>Date.parse('2026-12-15T12:00:00.000Z')+t,graciaMs:politica.graciaMs});
 const podar=async()=>{if(plan && !plan.toca())return;const antes=plan?.cuenta() ?? 0;await politica.limpiarEstado(estado);plan?.hecha(antes);};
 // arranque: lo que hace iniciarMotor antes de atender (ver más abajo cómo se mide aparte)
 await estado.restaurar();await medir();
 nube.reiniciarCuenta();  // desde aquí es «una hora encendido sin uso»
 programar(0,'tomar',async()=>{await sb.rpc('kads_motor_tomar',{p_dueno:'d',p_cerca:1});t+=LATENCIA_MS;return t+sondeo.espera();});
 programar(M.REPOSO.renovarMs,'renovar',async()=>{await sb.rpc('kads_motor_arrendar',{p_dueno:'d'});return t+M.REPOSO.renovarMs;});
 programar(politica.respaldoMs,'respaldo',async()=>{await estado.guardar();return t+politica.respaldoMs;});
 programar(M.REPOSO.medirMs,'medir',async()=>{await medir();return t+M.REPOSO.medirMs;});
 programar(politica.limpiezaMs,'limpieza',async()=>{await limpiarTemporales();return t+politica.limpiezaMs;});
 programar(politica.podaPrimeraMs,'poda',async()=>{await podar();return t+politica.podaCadaMs;});
 if(conCambios)programar(60000,'cambio',async()=>{await fs.writeFile(path.join(raiz,'temp/_productos/producto-00/progreso.json'),JSON.stringify({cambio:Date.now()}));await estado.guardar();return Infinity;});
 const fin=segundos*1000;
 while(true){
  cola.sort((a,b)=>a.en-b.en);const sig=cola[0];if(!sig || sig.en>fin)break;
  t=Math.max(t,sig.en);const proximo=await sig.fn();sig.en=proximo;
 }
 return {estado,t};
}
// Las cifras de ahora salen de REPOSO (las que usa iniciarMotor); `tramos` y `conPlan` cambian cómo se espacian las preguntas y si la poda espera un cambio.
const politicaAhora=(M,{tramos=null,conPlan=true}={})=>({tramos,conPlan,graciaMs:M.REPOSO.graciaMs,limpiezaMs:M.REPOSO.limpiezaMs,respaldoMs:M.REPOSO.respaldoMs,
 podaPrimeraMs:M.REPOSO.podaPrimeraMs,podaCadaMs:M.REPOSO.podaCadaMs,limpiarEstado:e=>e.limpiar()});

async function grupoReposo({conArranqueGrande=false}={}) {
 titulo('4) Reposo: una hora encendido sin uso baja de Supabase menos de 5 MB');
 const M=await cargar('deploy/nube/motor.mjs'),E=await cargar('deploy/nube/estado.mjs'),C=await cargar('deploy/nube/comun.mjs');
 const key=nuevaLlave();
 console.log(`  (declarado: cada respuesta de Supabase trae ${CABECERAS_ESTIMADAS} bytes de cabeceras; cada pregunta tarda ${LATENCIA_MS} ms en ir y volver)`);

 // La política de espera: lo que el motor hace entre pregunta y pregunta.
 {
  let t=0;const s=M.crearSondeo({ahora:()=>t});
  const esperas=[];for(const quieto of [0,29999,30000,119999,120000,3600e3,86400e3]){t=quieto;esperas.push(s.espera());}
  afirmar(JSON.stringify(esperas)==='[300,300,1000,1000,2000,2000,2000]','sondeo: 0,3 s al principio, 1 s a los 30 s quieto, 2 s a los 2 minutos y nunca más de 2 s',esperas);
  t=7200e3;s.hubo();afirmar(s.espera()===300,'sondeo: llega un pedido tras horas quieto y vuelve a preguntar cada 0,3 s');
  afirmar(M.ESPERA_MAXIMA_SONDEO_MS===2000 && M.ESPERA_MAXIMA_SONDEO_MS-300<=2000,'lo más que espera un pedido que llega tras mucho rato quieto es 2 s (1,7 s más que antes)');
  // Un pedido que llega en cualquier instante de una hora quieta: cuánto tarda en ser visto.
  let peor=0;const pregunta=[];{let x=0;const s2=M.crearSondeo({ahora:()=>x});while(x<3600e3){pregunta.push(x);x+=LATENCIA_MS+s2.espera();}}
  for(let llegada=0;llegada<3600e3;llegada+=997){const sig=pregunta.find(q=>q>=llegada);if(sig===undefined)break;peor=Math.max(peor,sig-llegada);}
  afirmar(peor<=2000+LATENCIA_MS,`sondeo: en una hora quieta, un pedido tarda como mucho ${peor} ms en ser visto (dentro de unos 2 s)`,{peor});
  afirmar(M.REPOSO.renovarMs===15000,'el turno se sigue renovando cada 15 s (vence a los 90): T18 y NUBE-008 intactos');
 }
 // El plan de la poda: la primera tras encender corre siempre; después, solo con algo nuevo o pasado un día.
 {
  let t=0;const plan=M.crearPlanPoda({ahora:()=>t});
  const sec=[plan.toca()];plan.hecha(0);sec.push(plan.toca());plan.publicada();sec.push(plan.toca());plan.hecha(plan.cuenta());sec.push(plan.toca());t=M.REPOSO.podaSinCambiosMs;sec.push(plan.toca());
  afirmar(JSON.stringify(sec)==='[true,false,true,false,true]','plan de poda: la primera siempre; luego solo si se publicó algo o pasó un día',sec);
 }
 // Que el motor de verdad use lo medido.
 const fuente=await fs.readFile(path.join(RAIZ,'deploy/nube/motor.mjs'),'utf8');
 const cableado=[['espera progresiva','await esperar(reconciliar?300:sondeo.espera())'],['vuelve rápido al llegar un pedido','sondeo.hubo();'],['limpieza temporal','crearLimpiezaTemporal({sb})'],['cadencia de la limpieza','},REPOSO.limpiezaMs)'],
  ['poda solo si hay algo que podar','if(!planPoda.toca())return;'],['la poda anota las versiones publicadas','planPoda.publicada()'],['renovación del turno','},REPOSO.renovarMs)']];
 for(const [que,texto] of cableado)afirmar(fuente.includes(texto),`iniciarMotor usa: ${que}`);

 // La hora quieta, con las dos políticas.
 // Un historial lleno como el peor caso que deja la poda: las 30 más recientes y la última de cada uno de los 6 días anteriores (36 versiones) de los 194 archivos de productos.
 const datos=await prepararCarpetaYNube({E,C,key,archivos:194,grandes:6,tamGrande:300*1024,versiones:30});
 {
  const un=[...datos.nube.objetos.keys()].find(k=>k.startsWith('versiones/'));
  for(let dia=1;dia<=6;dia++)datos.nube.objetos.set(`versiones/${Date.now()-dia*86400000-3600e3}-${crypto.randomUUID()}.kads`,Buffer.from(datos.nube.objetos.get(un)));
 }
 const VERSIONES_GUARDADAS=[...datos.nube.objetos.keys()].filter(k=>k.startsWith('versiones/')).length;
 afirmar(VERSIONES_GUARDADAS===36,'el historial de prueba es el peor caso que deja la poda (30 recientes y una por cada uno de los 6 días anteriores)',{VERSIONES_GUARDADAS});
 const preparar=async()=>{const nube=datos.nube.copia(),sb=C.supabase({url:'https://supabase.invalid',secret:'servicio-falso',fetcher:nube.fetcher});return {nube,sb};};
 const resumen=nube=>[...nube.cuenta.porTipo].sort((a,b)=>b[1].bytes-a[1].bytes).map(([k,v])=>`${k}: ${v.n} respuestas, ${(v.bytes/1024).toFixed(0)} KB`).join(' · ');
 // Antes de T54: preguntar cada 0,3 s, limpieza cada minuto y poda siempre (10 min después de encender) sin recordar lo ya leído.
 {
  const {nube,sb}=await preparar();
  const politica={...politicaAhora(M,{tramos:[[Infinity,300]],conPlan:false}),limpiezaMs:60000,graciaMs:86400000,
   // la poda de antes bajaba otra vez todas las versiones: un estado nuevo (sin memoria) cada vez
   limpiarEstado:async()=>{const e=estadoDelMotor({E,sb,key,raiz:path.join(tmp,'poda-antes')});await e.limpiar();}};
  await correrReposo({M,E,C,key,nube,sb,raiz:vacia(),politica});
  datos.antes={bytes:nube.cuenta.bytes,respuestas:nube.cuenta.respuestas,detalle:resumen(nube)};
  console.log(`  antes (cada 0,3 s, limpieza por minuto, poda sin memoria): ${mbTxt(nube.cuenta.bytes)} MB en ${nube.cuenta.respuestas} respuestas · ${resumen(nube)}`);
  afirmar(nube.cuenta.bytes>TOPE_REPOSO,'la forma de antes NO cabría en 5 MB (la prueba sí lo nota)',{bytes:nube.cuenta.bytes});
 }
 // Ahora.
 {
  const {nube,sb}=await preparar();
  await correrReposo({M,E,C,key,nube,sb,raiz:vacia(),politica:politicaAhora(M)});
  datos.ahora={bytes:nube.cuenta.bytes,respuestas:nube.cuenta.respuestas,detalle:resumen(nube)};
  console.log(`  ahora  (sondeo progresivo, limpieza cada 5 min, primera poda al arrancar y luego solo con cambios, con ${VERSIONES_GUARDADAS} versiones guardadas): ${mbTxt(nube.cuenta.bytes)} MB en ${nube.cuenta.respuestas} respuestas · ${resumen(nube)}`);
  afirmar(nube.cuenta.bytes<TOPE_REPOSO,`una hora encendido sin uso baja ${mbTxt(nube.cuenta.bytes)} MB de Supabase (menos de 5 MB)`,{bytes:nube.cuenta.bytes,detalle:resumen(nube)});
  afirmar(nube.cuenta.manifiestos===VERSIONES_GUARDADAS-1 && nube.cuenta.listas>0,'la primera poda tras encender corre siempre (como antes): baja cada versión que no conoce, una vez, y lista los bloques',{manifiestos:nube.cuenta.manifiestos,listas:nube.cuenta.listas});
  datos.primeraPoda={manifiestos:nube.cuenta.manifiestos,listas:nube.cuenta.listas};
  const extra=nube.cuenta.respuestas*(1500-CABECERAS_ESTIMADAS);
  // Solo se informa: el tope de 5 MB se mide con las cabeceras declaradas (1.000 bytes). Con 1.500 la primera poda de un historial lleno ya no deja margen.
  console.log(`  (si las cabeceras fueran de 1.500 bytes serían ${mbTxt(nube.cuenta.bytes+extra)} MB, ${nube.cuenta.bytes+extra<TOPE_REPOSO?'sigue bajo':'ya por encima de'} 5 MB)`);
  afirmar(nube.cuenta.bytes<datos.antes.bytes/3,`baja menos de la tercera parte de lo de antes (${mbTxt(datos.antes.bytes)} MB)`,{ahora:nube.cuenta.bytes,antes:datos.antes.bytes});
 }
 // Siete horas quieto y sin cambios: la primera poda corre a los 10 minutos y la siguiente (a las 6 h 10 min) ya no baja ni lista nada.
 {
  const {nube,sb}=await preparar();
  await correrReposo({M,E,C,key,nube,sb,raiz:vacia(),politica:politicaAhora(M),segundos:7*3600});
  const horas=nube.cuenta.bytes;
  afirmar(nube.cuenta.manifiestos===datos.primeraPoda.manifiestos && nube.cuenta.listas===datos.primeraPoda.listas,'después de la primera poda, sin cambios no se vuelve a podar (7 horas quieto: lo mismo que en la primera hora)',{manifiestos:nube.cuenta.manifiestos,listas:nube.cuenta.listas,primera:datos.primeraPoda});
  const resto=horas-datos.ahora.bytes;
  afirmar(resto/6<TOPE_REPOSO,`las otras 6 horas bajan ${mbTxt(resto)} MB en total (${mbTxt(resto/6)} MB por hora, menos de 5 MB)`,{horas,primeraHora:datos.ahora.bytes});
 }
 // Una hora quieta pero con un cambio guardado al minuto 1: la poda sí corre, y solo baja lo que no conoce.
 {
  const {nube,sb}=await preparar();
  await correrReposo({M,E,C,key,nube,sb,raiz:vacia(),politica:politicaAhora(M),conCambios:true});
  const versiones=[...nube.objetos.keys()].filter(k=>k.startsWith('versiones/')).length;
  console.log(`  ahora, con un cambio guardado al minuto 1 (la poda corre a los 10): ${mbTxt(nube.cuenta.bytes)} MB · ${nube.cuenta.manifiestos} versiones bajadas de ${versiones}`);
  afirmar(nube.cuenta.bytes<TOPE_REPOSO,'con un cambio y su poda, la hora sigue por debajo de 5 MB',{bytes:nube.cuenta.bytes});
  afirmar(nube.cuenta.manifiestos>0 && nube.cuenta.manifiestos<=versiones-2,'la poda solo baja las versiones que no conoce (la última publicada y la restaurada ya las tenía)',{bajadas:nube.cuenta.manifiestos,versiones});
 }
 // Una poda que de verdad borra (40 versiones guardadas, quedan 30 y los bloques que nadie usa se van): lo que queda se restaura completo.
 {
  const largo=await prepararCarpetaYNube({E,C,key,archivos:60,grandes:2,tamGrande:200*1024,versiones:40});
  const antes=[...largo.nube.objetos.keys()].filter(k=>k.startsWith('versiones/')).length,bloquesAntes=[...largo.nube.objetos.keys()].filter(k=>k.startsWith('bloques/')).length;
  await correrReposo({M,E,C,key,nube:largo.nube,sb:largo.sb,raiz:vacia(),politica:politicaAhora(M),conCambios:true});
  const despues=[...largo.nube.objetos.keys()].filter(k=>k.startsWith('versiones/')).length,bloquesDespues=[...largo.nube.objetos.keys()].filter(k=>k.startsWith('bloques/')).length;
  const salida=vacia();await estadoDelMotor({E,sb:largo.sb,key,raiz:salida}).restaurar();
  afirmar(despues<antes && bloquesDespues<bloquesAntes && (await fs.readdir(path.join(salida,'temp/_productos'))).length===12,`una poda que borra (${antes} -> ${despues} versiones, ${bloquesAntes} -> ${bloquesDespues} bloques) deja todo restaurable`,{antes,despues,bloquesAntes,bloquesDespues});
 }
 if(conArranqueGrande)await grupoArranque({M,E,C,key});
}
// Una carpeta vacía y nueva: el motor que enciende en Vercel empieza sin nada en el disco.
const vacia=()=>path.join(tmp,`disco-${crypto.randomUUID().slice(0,6)}`);

// ---------- Arranque: cuánto baja al encender con los productos de la Mac del dueño (96 MB, 194 archivos) ----------
async function grupoArranque({M,E,C,key}) {
 titulo('5) Arranque: lo que baja al encender (se mide y se informa)');
 const R=await cargar('deploy/nube/respaldo.mjs');
 const mac=path.join(tmp,'mac-96'),nube=supabaseSimulado();
 await crearProductos(mac,{archivos:194,grandes:42,tamGrande:2.3*MB}); // 42 x 2,3 MB + 152 chicos: unos 96 MB, como los productos reales
 const sbSim=C.supabase({url:'https://supabase.invalid',secret:'servicio-falso',fetcher:nube.fetcher});
 // La importación de verdad (con el Supabase simulado): por omisión, solo productos.
 const objetosYEstado={tabla:async(t,q)=>/kads_motor_estado/.test(t)?(nube.vigente()?[{objeto:nube.vigente()}]:[]):[],put:(b,n,x)=>sbSim.put(b,n,x),get:(b,n)=>sbSim.get(b,n),
  rpc:async(fn,a)=>{if(fn==='kads_motor_arrendar')return 1;if(fn==='kads_motor_guardar'){nube.fijarVigente(a.p_objeto);}return true;}};
 const avisos=[];
 const r=await R.importarNube({raiz:mac,sb:objetosYEstado,key,incluir:R.POR_DEFECTO_IMPORTAR,avisar:t=>avisos.push(t)});
 const pesoMac=(await R.pesarImportacion({raiz:mac,incluir:['productos']})).bytes;
 console.log(`  la importación de ejemplo subió ${r.archivos} archivos, ${(pesoMac/MB).toFixed(1).replace('.',',')} MB (cabe en los 700 MB: ${(pesoMac/LIMITE_IMPORTAR*100).toFixed(0)} %)`);
 afirmar(r.archivos===194 && pesoMac<LIMITE_IMPORTAR && pesoMac>90*MB && pesoMac<100*MB,'los productos de ejemplo (194 archivos, unos 96 MB) caben y se importan',{archivos:r.archivos,pesoMac});
 // Encender: arrendar el turno, leer la versión vigente y restaurar todo.
 nube.reiniciarCuenta();
 const sb=C.supabase({url:'https://supabase.invalid',secret:'servicio-falso',fetcher:nube.fetcher});
 await sb.rpc('kads_motor_arrendar',{p_dueno:'d'});
 const destino=path.join(tmp,'encendido');const inicio=Date.now();
 const estado=estadoDelMotor({E,sb,key,raiz:destino});await estado.restaurar();
 const bytes=nube.cuenta.bytes,ms=Date.now()-inicio;
 console.log(`  al encender baja ${mbTxt(bytes)} MB (${nube.cuenta.respuestas} respuestas: ${[...nube.cuenta.porTipo].map(([k,v])=>`${k} ${v.n}`).join(', ')}); tardó ${ms} ms con este Supabase de ejemplo`);
 console.log(`  con 5 GB de descarga al mes (D-072) caben unos ${Math.floor(5*1024/(bytes/MB))} encendidos completos al mes, sin contar lo que se baja al usar Kads`);
 afirmar(bytes>=pesoMac && bytes<pesoMac*1.05+MB,'al encender baja lo activo (los productos) y casi nada más',{bytes,pesoMac});
 afirmar((await fs.readdir(path.join(destino,'temp/_productos'))).length===12,'y queda todo restaurado');
}

// =====================================================================================================================
// 5) LA PRUEBA SE PRUEBA A SÍ MISMA: se quita una protección y esta misma prueba debe fallar
// =====================================================================================================================
async function grupoMutaciones() {
 titulo('6) La prueba se prueba a sí misma: quitando cada protección, falla');
 const yo=fileURLToPath(import.meta.url);
 const alteraciones=[
  ['importar: sin el tope de 700 MB','importar','deploy/nube/respaldo.mjs','if(medida.bytes>limiteBytes)throw Object.assign(','if(false)throw Object.assign('],
  ['importar: tope subido a 7.000 MB','importar','deploy/nube/comun.mjs','LIMITE_IMPORTAR=700*MB','LIMITE_IMPORTAR=7000*MB'],
  ['importar: sin dejar fuera .anuncios-github y su caché','importar','deploy/nube/respaldo.mjs',"'raiz/mis_archivos/.anuncios-github','raiz/mis_archivos/.anuncios-github-cache',",''],
  ['importar: salen las sesiones y claves (SEG-003)','importar','deploy/nube/respaldo.mjs',"'raiz/temp/_flow','raiz/temp/_conector','raiz/temp/_cuentas','raiz/temp/_telegram',",''],
  ['importar: sale config.json y la extensión (SEG-003)','importar','deploy/nube/respaldo.mjs',"'raiz/app/.extension-chrome.json','raiz/app/config.json',",''],
  ['importar: --reemplazar sin elegir qué subir (SEG-004)','importar','deploy/nube/respaldo.mjs',"if(process.argv.includes('--reemplazar') && !eligioQueSubir(process.argv))throw new Error(textoReemplazarSinElegir);",''],
  ['importar: por omisión sube todo, no solo los productos','importar','deploy/nube/respaldo.mjs','export const POR_DEFECTO_IMPORTAR=[\'productos\'];','export const POR_DEFECTO_IMPORTAR=[\'productos\',\'biblioteca\',\'anuncios\',\'terminados\',\'ajustes\'];'],
  ['importar: el comando pide claves antes de pesar','importar','deploy/nube/respaldo.mjs','if(medida.bytes>LIMITE_IMPORTAR)throw new Error(textoDemasiado(medida.bytes));','/* sin revisar */'],
  ['subidas: la puerta acepta más de 50 MB','subidas','deploy/nube/puerta.mjs','if(d.bytes>LIMITE_ARCHIVO)return json(res,413','if(false)return json(res,413'],
  ['subidas: el navegador no revisa el tamaño','subidas','app/public/kads-nube.js','>LIMITE)','>Infinity)'],
  ['subidas: el motor deja pasar una salida de más de 50 MB (anunciada)','subidas','deploy/nube/motor.mjs','if(largo>LIMITE_ARCHIVO){','if(false){'],
  ['subidas: el motor deja pasar una salida de más de 50 MB (sin tamaño)','subidas','deploy/nube/motor.mjs','cb(n>LIMITE_ARCHIVO?new SalidaGrande(null):null,c);','cb(null,c);'],
  ['subidas: el SQL vuelve a 2 GB','subidas','deploy/supabase-motor.sql','52428800','2147483648'],
  ['temporales: la puerta no vacía lo leído','temporales','deploy/nube/puerta.mjs',"async function soltarEntrega(id,objeto){\n  try{","async function soltarEntrega(id,objeto){\n  return;try{"],
  ['temporales: la puerta borra la fila del pedido (el freno por minuto se pierde, SEG-001)','temporales','deploy/nube/puerta.mjs',"{method:'PATCH',body:ENTREGA_VACIA}","{method:'DELETE'}"],
  ['temporales: la puerta deja el sobre y la respuesta en la fila','temporales','deploy/nube/puerta.mjs',"{method:'PATCH',body:ENTREGA_VACIA}","{method:'PATCH',body:{}}"],
  ['temporales: la puerta vacía también pedidos pendientes','temporales','deploy/nube/puerta.mjs',"`id=eq.${id}&estado=neq.pendiente`","`id=eq.${id}`"],
  ['temporales: se lee un cuerpo grande sin persona verificada (SEG-004)','temporales','deploy/nube/puerta.mjs',"const aprobada=Boolean(persona?.id) && await esAprobada(req);","const aprobada=true;"],
  ['temporales: una cuenta sin aprobar envía cuerpos grandes (SEG-004)','temporales','deploy/nube/puerta.mjs',"const aprobada=Boolean(persona?.id) && await esAprobada(req);","const aprobada=Boolean(persona?.id);"],
  ['temporales: 600 por minuto a cualquiera con sesión (SEG-004)','temporales','deploy/nube/puerta.mjs',"p_limite:aprobada?600","p_limite:persona?.id?600"],
  ['temporales: una falla al mirar el rol baja el cupo (SEG-004)','temporales','deploy/nube/puerta.mjs',"leer(60000)?.si===true","false"],
  ['temporales: cada cuenta sin aprobar cuenta aparte (SEG-004)','temporales','deploy/nube/puerta.mjs',"update(aprobada?persona.id:String(","update(persona?.id || String("],
  ['temporales: una cookie cuenta como persona (SEG-004)','temporales','deploy/nube/puerta.mjs',"const aprobada=Boolean(persona?.id) && await esAprobada(req);","const aprobada=/kads_sesion=|kads_refresco=/.test(String(req.headers.cookie || ''));"],
  ['temporales: sin Content-Length no se corta a los 16 KB (SEG-004)','temporales','deploy/nube/puerta.mjs',"catch(e){if(!aprobada && e?.status===413)return cuerpoSinCuenta(res,req,verificada);throw e;}","catch(e){throw e;}"],
  ['temporales: un 413 sin persona sigue leyendo (Content-Length) (SEG-004)','temporales','deploy/nube/puerta.mjs',"if(!aprobada && Number(largo)>tope)return cuerpoSinCuenta(res,req,verificada);",""],
  ['temporales: cortar el cliente no vacía el pedido cancelado (SEG-004)','temporales','deploy/nube/puerta.mjs',".catch(()=>false)===true)await sb.tabla(",".catch(()=>false)===99)await sb.tabla("],
  ['temporales: cortar el cliente vacía hasta un pedido que el motor ya tomó (SEG-004)','temporales','deploy/nube/puerta.mjs',".catch(()=>false)===true)await sb.tabla('kads_motor_pedidos',`id=eq.${id}&estado=eq.incierto`",".catch(()=>false)!==undefined)await sb.tabla('kads_motor_pedidos',`id=eq.${id}`"],
  ['temporales: la limpieza borra de a una fila (SEG-004)','temporales','deploy/nube/motor.mjs',"if(viejos.length)await sb.tabla('kads_motor_pedidos',`id=in.(${viejos.map(x=>x.id).join(',')})`,{method:'DELETE'});","for(const x of viejos)await sb.tabla('kads_motor_pedidos',`id=eq.${x.id}`,{method:'DELETE'});"],
  ['subidas: el navegador no renueva ni reenvía tras SESION_POR_RENOVAR (SEG-004)','subidas','app/public/kads-nube.js',"if(r.status===413 && (await r.clone().json().catch(()=>null))?.codigo==='SESION_POR_RENOVAR'){await renovar();r=await mandar();}",""],
  ['temporales: el tope sin cuenta se duplica (SEG-004)','temporales','deploy/nube/puerta.mjs',"tope=aprobada?1024*1024:LIMITE_SIN_CUENTA;","tope=aprobada?1024*1024:LIMITE_SIN_CUENTA*2;"],
  ['temporales: la puerta no borra los tramos','temporales','deploy/nube/puerta.mjs',"await sb.tabla('kads_motor_tramos',`pedido=eq.${id}`,{method:'DELETE'});",""],
  ['temporales: la limpieza espera 24 horas','temporales','deploy/nube/motor.mjs','graciaMs:600000','graciaMs:86400000'],
  ['temporales: una subida usada no pierde su archivo','temporales','deploy/nube/motor.mjs','if(entrada?.objeto)await sb.borrar','if(false)await sb.borrar'],
  ['temporales: el motor borra la fila de la subida usada (SEG-002)','temporales','deploy/nube/motor.mjs',"if(entrada?.objeto)await sb.borrar('kads-transferencias',[entrada.objeto]).catch(()=>{});","if(entrada?.objeto){await sb.borrar('kads-transferencias',[entrada.objeto]).catch(()=>{});await sb.tabla('kads_motor_subidas',`objeto=eq.${encodeURIComponent(entrada.objeto)}`,{method:'DELETE'});}"],
  ['temporales: la limpieza borra la fila aunque no pudo borrar el archivo','temporales','deploy/nube/motor.mjs',"await sb.borrar('kads-transferencias',[...viejos.map(x=>`salidas/${x.id}`),...sueltas.map(x=>x.objeto)]);","await sb.borrar('kads-transferencias',[...viejos.map(x=>`salidas/${x.id}`),...sueltas.map(x=>x.objeto)]).catch(()=>{});"],
  ['reposo: pregunta cada 0,3 s siempre','reposo','deploy/nube/motor.mjs','sondeo:[[30000,300],[120000,1000],[Infinity,2000]]','sondeo:[[Infinity,300]]'],
  ['reposo: la poda corre siempre','reposo','deploy/nube/motor.mjs','return !primeraHecha || publicadas>0 || ahora()-ultima>=sinCambiosMs;','return true;'],
  ['reposo: la primera poda no corre si no hubo cambios','reposo','deploy/nube/motor.mjs','return !primeraHecha || publicadas>0','return publicadas>0'],
  ['reposo: iniciarMotor no usa la espera progresiva','reposo','deploy/nube/motor.mjs','await esperar(reconciliar?300:sondeo.espera())','await esperar(300)'],
  ['reposo: la poda vuelve a bajar todas las versiones','reposo','deploy/nube/estado.mjs','let citados=citadosPorVersion.get(v);','let citados=null;'],
 ];
 const destinos=['deploy/nube','deploy/supabase-motor.sql'];
 async function copiaAlterada(n,archivo,de,a) {
  const base=path.join(tmp,`mut-${n}`);await fs.mkdir(path.join(base,'deploy'),{recursive:true});
  await fs.cp(path.join(RAIZ,'deploy/nube'),path.join(base,'deploy/nube'),{recursive:true});await fs.copyFile(path.join(RAIZ,'deploy/supabase-motor.sql'),path.join(base,'deploy/supabase-motor.sql'));
  await fs.symlink(path.join(RAIZ,'app'),path.join(base,'app'));
  const navegador=path.join(base,'kads-nube.js');await fs.copyFile(NAVEGADOR,navegador);
  const f=archivo==='app/public/kads-nube.js'?navegador:path.join(base,archivo);
  const t=await fs.readFile(f,'utf8');if(!t.includes(de))return {error:`no encuentro «${de.slice(0,60)}» en ${archivo}`};
  await fs.writeFile(f,t.split(de).join(a));
  return {base,navegador};
 }
 // Control: la copia sin alterar pasa (si no, el mecanismo estaría roto).
 {
  const base=path.join(tmp,'mut-control');await fs.mkdir(path.join(base,'deploy'),{recursive:true});
  await fs.cp(path.join(RAIZ,'deploy/nube'),path.join(base,'deploy/nube'),{recursive:true});await fs.copyFile(path.join(RAIZ,'deploy/supabase-motor.sql'),path.join(base,'deploy/supabase-motor.sql'));await fs.symlink(path.join(RAIZ,'app'),path.join(base,'app'));
  const r=await correr(yo,['--raiz',base,'--kads-nube',NAVEGADOR,'--grupo','subidas']);
  afirmar(r.codigo===0,'control: una copia sin alterar pasa el grupo «subidas»',r.salida.slice(-400));
 }
 let n=0;
 for(const [nombre,grupo,archivo,de,a] of alteraciones) {
  n++;const c=await copiaAlterada(n,archivo,de,a);
  if(c.error){mal(`${nombre}: no se pudo armar la copia alterada`,c.error);continue;}
  const r=await correr(yo,['--raiz',c.base,'--kads-nube',c.navegador,'--grupo',grupo]);
  // Tiene que fallar por una comprobación, no por un error inesperado (que fallaría por cualquier motivo).
  const primera=(r.salida.split('\n').find(l=>/^\s+FALLA/.test(l)) || '').replace(/^\s+FALLA\s*/,'').slice(0,110);
  afirmar(r.codigo===1 && primera && !/error inesperado/.test(primera),`${nombre}: la prueba falla en «${primera}»`,r.codigo===1?undefined:r.salida.slice(-300));
 }
}

// =====================================================================================================================
try {
 const grupos={importar:grupoImportar,subidas:grupoSubidas,temporales:grupoTemporales,reposo:()=>grupoReposo({conArranqueGrande:!GRUPO && !valor('--raiz')}),arranque:async()=>{
  const M=await cargar('deploy/nube/motor.mjs'),E=await cargar('deploy/nube/estado.mjs'),C=await cargar('deploy/nube/comun.mjs');await grupoArranque({M,E,C,key:nuevaLlave()});}};
 console.log(`Plan gratis de Supabase: revisando ${valor('--raiz')?'la copia indicada con --raiz':'este repositorio'}${GRUPO?` (solo «${GRUPO}»)`:''}`);
 if(GRUPO){if(!grupos[GRUPO])throw new Error(`Grupo desconocido: ${GRUPO}`);await grupos[GRUPO]();}
 else {for(const g of Object.values(grupos).slice(0,4))await g();if(!valor('--raiz'))await grupoMutaciones();}
}catch(e){mal('la prueba se detuvo por un error inesperado',e?.stack || e?.message || String(e));}
finally{await fs.rm(tmp,{recursive:true,force:true});}
console.log(fallas?`\n${fallas} problema(s).`:'\nTodo bien: Kads cabe en el plan gratis de Supabase.');
process.exit(fallas?1:0);
