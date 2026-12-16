// Exportación cifrada portátil: compatible con nube y Contabo. Las claves nunca se imprimen.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {crearEstado,almacenLocal,nombreSeguro,esSecreto,medirDatos,PERSISTENTES,HOGAR,ANTES,dentro} from './estado.mjs';
import {llave,supabase,descifrar,esperar,MB,LIMITE_IMPORTAR,enMB} from './comun.mjs';
export async function respaldoLocal({raiz,hogar,destino,archivoLlave}) {
 const dest=path.resolve(destino),root=path.resolve(raiz);
 if(dest===root || dest.startsWith(root+path.sep))throw new Error('Guarda el respaldo fuera de la app.');
 if(path.resolve(archivoLlave).startsWith(dest+path.sep))throw new Error('Guarda la llave fuera del respaldo.');
 await fs.mkdir(dest,{recursive:true,mode:0o700});
 const key=crypto.randomBytes(32);await fs.writeFile(archivoLlave,key.toString('hex'),{flag:'wx',mode:0o600});
 // soloCompleta: los bloques suben, pero no se publica ninguna versión mientras falte algún archivo.
 let objeto;const e=crearEstado({raiz,hogar,key,almacen:almacenLocal(dest),soloCompleta:true,publicar:async n=>{objeto=n;}});
 for(let intento=0;intento<3;intento++){
  await e.guardar();
  if(objeto){const m=JSON.parse(descifrar(await almacenLocal(dest).get(objeto),key,'manifiesto'));if(!m.pendientes?.length)break;}
  if(intento===2)throw new Error('Hay archivos cambiando. Detén las generaciones y crea el respaldo en una carpeta nueva.');
  await esperar(200);
 }
 await fs.writeFile(path.join(dest,'respaldo.json'),JSON.stringify({formato:1,objeto,fecha:new Date().toISOString()}),{mode:0o600});
 return {objeto};
}
export async function restaurarLocal({destino,origen,archivoLlave,hogar}) {
 const key=llave((await fs.readFile(archivoLlave,'utf8')).trim()),m=JSON.parse(await fs.readFile(path.join(origen,'respaldo.json'),'utf8'));
 try{if((await fs.readdir(destino)).length)throw new Error('Restaura primero en una carpeta vacía para no pisar tu app.');}catch(e){if(e.code!=='ENOENT')throw e;await fs.mkdir(destino,{recursive:true,mode:0o700});}
 return crearEstado({raiz:destino,hogar,key,almacen:almacenLocal(origen)}).restaurar(m.objeto);
}
// ---- Qué se sube al importar (T54, D-072 y D-074) ----
// El plan gratis de Supabase guarda 1 GB de archivos y cada vez que el motor enciende vuelve a bajar todo lo activo, así que la nube empieza solo con
// los productos (unos 96 MB en la Mac del dueño) y lo demás se elige después, con --incluir. Nunca se sube la copia de las referencias de GitHub
// (mis_archivos/.anuncios-github) ni su caché ni las sesiones y claves (SIEMPRE_FUERA), se elija lo que se elija. Las rutas son las del respaldo: «raiz/…».
export const GRUPOS_IMPORTAR={
 productos:{texto:'tus productos',prefijos:['raiz/temp/_productos']},
 biblioteca:{texto:'tu biblioteca y tus notas (mis_archivos)',prefijos:['raiz/mis_archivos']},
 anuncios:{texto:'tus anuncios y lotes de imágenes (el resto de temp)',prefijos:['raiz/temp'],menos:['raiz/temp/_productos']},
 terminados:{texto:'tus videos e imágenes terminados (output)',prefijos:['raiz/output']},
 ajustes:{texto:'tus ajustes de guardado y la memoria de los agentes',prefijos:['raiz/app/.guardado.json','raiz/app/.guardado-config.json','raiz/.claude/agent-memory']},
};
export const POR_DEFECTO_IMPORTAR=['productos'];
// Y tampoco lo que guarda sesiones, claves o correos (SEG-003): es la lista PRIVADO de app/server/lib/claude.js (la que ninguna tarea de la IA puede leer);
// probar-plan-gratis.mjs compara las dos para que no se separen. Con --incluir anuncios, ajustes o --todo, nada de esto sale de la Mac.
export const SIEMPRE_FUERA=['raiz/mis_archivos/.anuncios-github','raiz/mis_archivos/.anuncios-github-cache',
 'raiz/temp/_flow','raiz/temp/_conector','raiz/temp/_cuentas','raiz/temp/_telegram','raiz/app/.extension-chrome.json','raiz/app/config.json','raiz/app/.cache','raiz/.git'];
const bajo=(rel,base)=>rel===base || rel.startsWith(base+'/');
// `grupos`: lista de nombres de GRUPOS_IMPORTAR; null = todo lo que se respalda (menos SIEMPRE_FUERA). Devuelve la función `rel => boolean` que usa el respaldo.
export function armarSeleccion(grupos=null) {
 if(grupos!==null && (!Array.isArray(grupos) || !grupos.length))throw new Error(`Elige qué subir: ${Object.keys(GRUPOS_IMPORTAR).join(', ')}.`);
 for(const g of grupos || [])if(!GRUPOS_IMPORTAR[g])throw new Error(`No conozco «${g}». Puedes elegir: ${Object.keys(GRUPOS_IMPORTAR).join(', ')}.`);
 return rel=>{
  if(SIEMPRE_FUERA.some(f=>bajo(rel,f)))return false;
  if(grupos===null)return true;
  // Pasa lo que está dentro de una carpeta elegida y también las carpetas de arriba (para poder llegar a ella).
  return grupos.some(g=>{const x=GRUPOS_IMPORTAR[g];return x.prefijos.some(p=>bajo(rel,p) || p.startsWith(rel+'/')) && !(x.menos || []).some(m=>bajo(rel,m));});
 };
}
const textoDeGrupos=g=>g===null?'todo lo que se respalda':g.map(x=>GRUPOS_IMPORTAR[x].texto).join(', ');
// Cuánto pesaría cada cosa que se puede subir, sin subir nada ni usar Supabase (para decidir qué elegir y para mostrar el peso antes de subir).
export async function pesarImportacion({raiz,incluir=null,limiteBytes=LIMITE_IMPORTAR}) {
 const root=path.resolve(raiz);if(!(await fs.stat(root)).isDirectory())throw new Error('Indica la carpeta de Kads (la que tiene temp, output y mis_archivos).');
 const elegido=await medirDatos({raiz:root,permitir:armarSeleccion(incluir)}),porGrupo={};
 for(const g of Object.keys(GRUPOS_IMPORTAR)){const m=await medirDatos({raiz:root,permitir:armarSeleccion([g])});porGrupo[g]={archivos:m.archivos,bytes:m.bytes};}
 return {archivos:elegido.archivos,bytes:elegido.bytes,limiteBytes,sobra:Math.max(0,elegido.bytes-limiteBytes),cabe:elegido.bytes<=limiteBytes,incluir,porGrupo};
}
export const textoDemasiado=(bytes,limiteBytes=LIMITE_IMPORTAR)=>`Lo que elegiste pesa ${enMB(bytes)} MB y el límite para subir es ${enMB(limiteBytes)} MB, así que no subí nada: sobran ${Math.ceil((bytes-limiteBytes)/MB)} MB. El plan gratis de Supabase guarda 1 GB en total y el resto queda para versiones anteriores (hasta la poda), entregas temporales y lo que crees después. Elige menos cosas con --incluir (por ejemplo, solo productos) y repite.`;
// Sube los datos de una instalación (la de la Mac) al Supabase de Kads, cifrados con la misma llave de Vercel.
// No sube .env, .git ni credenciales (estado.mjs las omite) y no cambia nada en la carpeta de origen.
// Necesita el motor apagado: toma el mismo turno que él, así nunca escriben los dos a la vez.
// T52: sube SIEMPRE una lista nueva de lo que viene de la Mac (temp/_nube/importado.json, calculada de lo que se sube con la misma
// función que usa el motor) en lugar de la que traiga la carpeta; la carpeta de la Mac no se modifica. Con esa lista, lo que llegó a
// medias queda en pausa hasta que el dueño lo continúe (app/server/lib/tareas-automaticas.js). `archivos` y `bytes` no cuentan ese archivo.
// T54: `incluir` = qué subir (nombres de GRUPOS_IMPORTAR; el comando `importar-nube` usa POR_DEFECTO_IMPORTAR, solo los productos); sin `incluir`, todo lo
// que se respalda, como antes. Siempre se mide ANTES de tocar nada: si lo elegido pesa más de `limiteBytes` (700 MB) no se sube nada y se dice cuánto sobra.
export async function importarNube({raiz,sb=supabase(),key=llave(),reemplazar=false,avisar=()=>{},incluir=null,limiteBytes=LIMITE_IMPORTAR}) {
 const root=path.resolve(raiz);if(!(await fs.stat(root)).isDirectory())throw new Error('Indica la carpeta de Kads (la que tiene temp, output y mis_archivos).');
 const permitir=armarSeleccion(incluir),medida=await medirDatos({raiz:root,permitir});
 avisar(`Se van a subir ${medida.archivos} archivos (${enMB(medida.bytes)} MB, de un máximo de ${enMB(limiteBytes)} MB): ${textoDeGrupos(incluir)}.`);
 if(medida.bytes>limiteBytes)throw Object.assign(new Error(textoDemasiado(medida.bytes,limiteBytes)),{codigo:'DEMASIADO_PESO',bytes:medida.bytes,limiteBytes});
 const [actual]=await sb.tabla('kads_motor_estado','id=eq.1&select=objeto');
 if(actual?.objeto && !reemplazar)throw new Error('La nube ya tiene datos de Kads. Si de verdad quieres reemplazarlos por los de esta carpeta, repite con --reemplazar (los anteriores quedan en el historial hasta la próxima poda).');
 // Lo anterior y lo nuevo ocupan lugar a la vez (los bloques iguales se guardan una sola vez) hasta que la poda del motor borre la versión vieja:
 // se conservan las 30 más recientes y la última de cada uno de los últimos 7 días (versionesAConservar), no se libera pronto.
 if(actual?.objeto && reemplazar)avisar('Aviso: la versión anterior sigue guardada junto a la nueva y ocupa lugar en Supabase: la poda del motor solo borra las versiones que no están entre las 30 más recientes ni son la última de cada uno de los últimos 7 días, así que puede tardar una semana o más.');
 const dueno=crypto.randomUUID(),cerca=await sb.rpc('kads_motor_arrendar',{p_dueno:dueno});
 if(cerca===null)throw new Error('El motor de Vercel está encendido. Apágalo (Daemons → motor → Scale → 0), espera un minuto y vuelve a intentar.');
 let perdido=false;const latido=setInterval(async()=>{try{const f=await sb.rpc('kads_motor_arrendar',{p_dueno:dueno});if(Number(f)!==Number(cerca))perdido=true;}catch{}},30000);
 let carpetaLista=null,relLista=null;
 try {
  let objeto,m;
  // La lista de lo importado: un archivo propio, fuera de la carpeta de la Mac, que se sube en lugar de temp/_nube/importado.json.
  // Se calcula en CADA pasada, con los archivos que esa pasada recorrió: lo que se cree mientras suben los archivos grandes también entra.
  const {listaDeRutas,textoDeLista,RUTA_IMPORTADO}=await import('../../app/server/lib/tareas-automaticas.js');
  carpetaLista=await fs.mkdtemp(path.join(os.tmpdir(),'kads-importado-'));
  relLista=`raiz/${RUTA_IMPORTADO}`;
  const creadoLista=new Date().toISOString();let versionLista=0,textoAnterior=null,archivoLista=null;
  const listaDeEstaPasada=async archivos=>{
   const texto=textoDeLista(listaDeRutas(archivos.map(a=>a.rel),{creado:creadoLista}));
   if(texto!==textoAnterior){archivoLista=path.join(carpetaLista,`importado-${++versionLista}.json`);await fs.writeFile(archivoLista,texto,{mode:0o600});textoAnterior=texto;}
   return {[relLista]:archivoLista};
  };
  // soloCompleta: la nube sigue con su versión anterior hasta que TODO esté arriba; si algo falla a mitad no queda una parcial.
  const e=crearEstado({raiz:root,key,soloCompleta:true,sustituir:listaDeEstaPasada,permitir,almacen:{put:(n,b)=>sb.put('kads-motor',n,b),get:n=>sb.get('kads-motor',n)},publicar:async o=>{
   if(perdido || !await sb.rpc('kads_motor_guardar',{p_dueno:dueno,p_cerca:cerca,p_objeto:o}))throw new Error('Se perdió el turno: no se confirmó la importación. Revisa que el motor siga apagado y repite.');objeto=o;}});
  for(let intento=0;intento<3;intento++){
   avisar(intento?'Repitiendo los archivos que estaban cambiando…':'Subiendo (cifrado). Puede tardar según el tamaño de tus anuncios…');
   const nuevo=await e.guardar();if(nuevo)objeto=nuevo;
   if(e.informe().pendientes===0){
    if(!objeto){const [x]=await sb.tabla('kads_motor_estado','id=eq.1&select=objeto');objeto=x?.objeto;}
    m=JSON.parse(descifrar(await sb.get('kads-motor',objeto),key,'manifiesto'));
    if(!m.pendientes?.length)break;
   }
   if(intento===2)throw new Error('Hay archivos cambiando. Cierra Kads en la Mac y repite.');
   await esperar(1000);
  }
  // la lista de lo importado la pone la importación, no es de la Mac: no entra en la cuenta (así «recuento igual en los dos lados» sigue valiendo)
  const propias=m.entradas.filter(x=>x.ruta!==relLista),bytes=propias.reduce((a,x)=>a+x.bytes,0);
  // Anota el peso con el turno todavía en la mano (después de soltarlo, la nube ya no lo aceptaría). Si no se puede, no
  // se pierde la importación: el motor lo mide en su primera pasada.
  try{if(await sb.rpc('kads_motor_medir',{p_dueno:dueno,p_cerca:cerca,p_bytes:bytes})===false)avisar('Los datos subieron, pero no pude anotar su tamaño; el motor lo anotará solo.');}
  catch{avisar('Los datos subieron, pero no pude anotar su tamaño; el motor lo anotará solo.');}
  return {objeto,archivos:propias.length,bytes,listaDeImportados:true};
 }finally{clearInterval(latido);if(carpetaLista)await fs.rm(carpetaLista,{recursive:true,force:true}).catch(()=>{});await sb.rpc('kads_motor_soltar',{p_dueno:dueno,p_cerca:cerca}).catch(()=>{});}
}

// ---- Copia en un disco (NUBE-010): la única copia fuera de Supabase, porque sus copias no incluyen los archivos. ----
// Carpeta de la copia: versiones/<versión>.kads y bloques/<huella> (todo cifrado, igual que en la nube) + copia.json.
// La llave KADS_CIFRADO nunca se guarda ahí: sin ella los datos no se abren, y sin internet no hace falta nada más.
const BLOQUE_MAX=8*1024*1024,SOBRE=28,MARGEN=64*1024*1024;
const RAIZ_APP=path.resolve(fileURLToPath(import.meta.url),'..','..','..');
const mbDe=n=>Math.ceil(n/1048576),gbDe=n=>(n/1024**3).toFixed(2);
const falla=(texto,extra={})=>Object.assign(new Error(texto),extra);
const RE_BLOQUE=/^[a-f0-9]{64}$/,RE_VERSION=/^\d+-[0-9a-f-]{36}\.kads$/,RE_TMP=/^(?:[a-f0-9]{64}|\d+-[0-9a-f-]{36}\.kads|copia\.json)\.[0-9a-f-]{36}\.tmp$/;
// Sincroniza una carpeta para que sus nombres queden en el disco. Algunos sistemas (Windows, ciertos discos) no lo permiten: se sigue.
async function sincronizarCarpeta(d){try{const h=await fs.open(d,'r');try{await h.sync();}finally{await h.close();}}catch{}}
// Escribe un archivo de forma que, al volver, ya esté en el disco y no solo en la memoria del equipo: temporal → sync → renombrar → sync de la carpeta.
async function escribirDurable(f,bytes,raizCopia) {
 const dir=path.dirname(f);await fs.mkdir(dir,{recursive:true,mode:0o700});
 const tmp=`${f}.${crypto.randomUUID()}.tmp`;
 try {
  const h=await fs.open(tmp,'wx',0o600);
  try{await h.writeFile(bytes);await h.sync();}finally{await h.close();}
  await fs.rename(tmp,f);
 }catch(e){await fs.rm(tmp,{force:true}).catch(()=>{});throw e;}
 await sincronizarCarpeta(dir);if(raizCopia && raizCopia!==dir)await sincronizarCarpeta(raizCopia);
}
// Almacén de la carpeta de la copia: escribe de forma durable y solo borra archivos normales con nombre de Kads.
function almacenDisco(dest) {
 const base=almacenLocal(dest);
 return {...base,
  async put(n,b){nombreSeguro(n);await escribirDurable(path.join(dest,n),b,dest);},
  async borrar(ns){for(const n of ns){nombreSeguro(n);const f=path.join(dest,n);if(!(await fs.lstat(f)).isFile())throw falla('No es un archivo de Kads.');await fs.rm(f);}}};
}
// Abre el manifiesto con la llave y revisa su forma. Una llave mala se distingue de un archivo dañado solo si se puede.
function abrirManifiesto(bytes,key) {
 let m;
 try{m=JSON.parse(descifrar(bytes,key,'manifiesto'));}
 catch{throw falla('La llave (KADS_CIFRADO) no abre esta copia, o el archivo de la versión está dañado. Revisa que sea la misma llave de Vercel; no borres nada y vuelve a intentar.',{local:true});}
 if(m.formato!==1 || !Array.isArray(m.entradas))throw falla('La versión no tiene el formato esperado. Actualiza la app y repite; no se anotó nada.',{local:true});
 const bloques=new Map();
 for(const e of m.entradas) {
  let suma=0;if(!Array.isArray(e.partes) || !Number.isSafeInteger(e.bytes) || e.bytes<0)throw falla('La versión trae un archivo mal descrito. No se anotó nada.',{local:true});
  for(const b of e.partes) {
   if(!/^bloques\/[a-f0-9]{64}$/.test(b.obj) || b.obj!==`bloques/${b.hash}` || !Number.isSafeInteger(b.bytes) || b.bytes<0 || b.bytes>BLOQUE_MAX)throw falla('La versión trae un bloque mal descrito. No se anotó nada.',{local:true});
   suma+=b.bytes;bloques.set(b.obj,b);
  }
  if(suma!==e.bytes)throw falla('La versión trae un tamaño que no cuadra. No se anotó nada.',{local:true});
 }
 // Mismas reglas que al restaurar (estado.mjs): una versión que no se podría restaurar no se declara lista.
 const vistas=new Set(),rota=()=>falla('La versión de la nube trae una ruta que no se podría restaurar (fuera de los datos de Kads o repetida). No se anotó nada: avisa antes de borrar nada.',{local:true});
 for(const e of m.entradas) {
  try{nombreSeguro(e.ruta);}catch{throw rota();}
  const [grupo,...resto]=e.ruta.split('/'),rel=resto.join('/');
  if(!['raiz','hogar'].includes(grupo) || vistas.has(e.ruta))throw rota();
  vistas.add(e.ruta);
  if(esSecreto(e.ruta))continue;
  if(!dentro(rel,grupo==='raiz'?PERSISTENTES:HOGAR)){if(dentro(rel,ANTES[grupo] || []))continue;throw rota();}
 }
 return {m,bloques};
}
// Un bloque sirve si abre con la llave, mide lo anotado y su huella coincide.
function bloqueSirve(sobre,b,key) {
 try{const claro=descifrar(sobre,key,b.hash);return claro.length===b.bytes && crypto.createHash('sha256').update(claro).digest('hex')===b.hash;}catch{return false;}
}
// ¿Es una carpeta de copia de Kads, aunque un primer intento se haya cortado antes de escribir copia.json?
// Solo si todo lo que tiene son bloques/versiones con nombre de Kads, temporales nuestros o un copia.json válido.
async function esCopiaPropia(dest,nombres) {
 const archivo=async(f)=>{try{return (await fs.lstat(f)).isFile();}catch{return false;}};
 for(const n of nombres) {
  const f=path.join(dest,n);
  if(n==='copia.json'){if(!(await archivo(f)))return false;continue;}
  if(RE_TMP.test(n)){if(!(await archivo(f)))return false;continue;}
  const re=n==='bloques'?RE_BLOQUE:n==='versiones'?RE_VERSION:null;
  if(!re)return false;
  let st;try{st=await fs.lstat(f);}catch{return false;}if(!st.isDirectory())return false;
  for(const x of await fs.readdir(f))if(!(re.test(x) || RE_TMP.test(x)) || !(await archivo(path.join(f,x))))return false;
 }
 return true;
}
async function prepararCarpeta(dest,{avisar=()=>{},devApp}={}) {
 if(dest===RAIZ_APP || dest.startsWith(RAIZ_APP+path.sep))throw falla('Guarda la copia fuera de la carpeta de la app, en tu disco externo.');
 let st=null;try{st=await fs.stat(dest);}catch(e){if(e.code!=='ENOENT')throw e;}
 let ref=st;
 if(!st) {
  const padre=path.dirname(dest);
  try{ref=await fs.stat(padre);if(!ref.isDirectory())throw new Error('x');}
  catch{throw falla(`No encuentro «${padre}». ¿Está conectado el disco de la copia? Conéctalo, mira que su nombre sea el mismo y repite; no creé nada.`);}
 }
 try{if((devApp ?? (await fs.stat(RAIZ_APP)).dev)===ref.dev)avisar('Aviso: esa carpeta está en el mismo disco que la app. Si ese disco falla, la copia se pierde junto con la app: para estar a salvo usa un disco externo.');}catch{}
 if(!st){await fs.mkdir(dest,{mode:0o700});return;}
 if(!st.isDirectory())throw falla('Esa ruta es un archivo, no una carpeta. Elige otra carpeta o una nueva.');
 const dentro=await fs.readdir(dest);if(!dentro.length)return;
 let ok=false;try{ok=JSON.parse(await fs.readFile(path.join(dest,'copia.json'),'utf8')).formato===1;}catch{}
 if(!ok && !(await esCopiaPropia(dest,dentro)))throw falla('Esa carpeta ya tiene otras cosas y no es una copia de Kads. No toqué nada: elige una carpeta vacía o nueva.');
 // Temporales que dejó una copia cortada: son nuestros y no son datos.
 for(const d of [dest,path.join(dest,'bloques'),path.join(dest,'versiones')]){let ns=[];try{ns=await fs.readdir(d);}catch{}for(const n of ns)if(RE_TMP.test(n)){const f=path.join(d,n);try{if((await fs.lstat(f)).isFile())await fs.rm(f);}catch{}}}
}
// Baja a `destino` la versión vigente de la nube. Reutiliza los bloques que ya están (y abren bien), comprueba todo lo que
// quedó en el disco y solo entonces anota la fecha. Si la poda de la nube borra algo a mitad, empieza de nuevo con la versión nueva.
// Prueba: `disco` (almacén de la carpeta) y `libre` (bytes libres) se pueden reemplazar.
export async function copiarNube({destino,sb=supabase(),key=llave(),disco,libre,devApp,avisar=()=>{},ahora=()=>new Date()}) {
 const dest=path.resolve(destino);await prepararCarpeta(dest,{avisar,devApp});
 const almacen=disco||almacenDisco(dest),queda=libre||(async()=>{const s=await fs.statfs(dest);return s.bavail*s.bsize;});
 const vigente=async()=>{const [f]=await sb.tabla('kads_motor_estado','id=eq.1&select=objeto');if(!f?.objeto)throw falla('Todavía no hay ningún respaldo en la nube, así que no hay nada que copiar. Enciende el motor (o importa tus datos) y repite.',{local:true});return f.objeto;};
 let objeto=await vigente(),reinicios=0;
 for(;;) {
  try{return await copiarVersion({objeto,sb,key,dest,almacen,queda,avisar,ahora});}
  catch(e) {
   if(e.local)throw e;
   // ¿Cambió la versión vigente mientras bajaba? Entonces la poda pudo borrar lo que faltaba: se sigue con la nueva.
   let otro=null;try{otro=await vigente();}catch(x){if(x.local)throw x;}
   if(otro && otro!==objeto && reinicios<3){reinicios++;objeto=otro;avisar('La nube publicó una versión más nueva mientras bajaba. Sigo con la nueva (lo ya bajado se reutiliza).');continue;}
   if(e.code==='ENOSPC')throw falla('El disco de la copia se llenó. Libera espacio o usa otro disco y repite: lo ya bajado se reutiliza y no se anotó ninguna fecha.');
   throw falla(`No pude bajar todo de la nube: ${e.message} No se anotó ninguna fecha. Revisa tu internet y repite; lo ya bajado se reutiliza.`);
  }
 }
}
async function copiarVersion({objeto,sb,key,dest,almacen,queda,avisar,ahora}) {
 avisar('Leyendo la versión vigente de la nube…');
 const sobreManifiesto=await sb.get('kads-motor',objeto),{m,bloques}=abrirManifiesto(sobreManifiesto,key);
 // Lo que ya está en el disco y abre bien no se baja otra vez; lo dañado o a medias se baja de nuevo.
 const faltan=[];let reutilizados=0;
 for(const b of bloques.values()) {
  let sobre=null;try{sobre=await almacen.get(b.obj);}catch(e){if(e.code!=='ENOENT')throw e;}
  if(sobre && bloqueSirve(sobre,b,key))reutilizados++;else faltan.push(b);
 }
 const necesita=faltan.reduce((a,b)=>a+b.bytes+SOBRE,0)+MARGEN,hay=await queda();
 if(hay<necesita)throw falla(`No hay espacio en el disco: hacen falta ${mbDe(necesita)} MB libres y hay ${mbDe(hay)} MB. Libera espacio o elige otro disco; no se anotó ninguna fecha.`,{local:true});
 avisar(`Bajando ${faltan.length} bloques nuevos (${reutilizados} ya estaban en el disco)…`);
 let bytesBajados=0,fallo=null;const fila=[...faltan];
 const obrero=async()=>{
  while(!fallo) {
   const b=fila.shift();if(!b)return;
   try {
    const sobre=await sb.get('kads-motor',b.obj);
    if(!bloqueSirve(sobre,b,key))throw falla('Un bloque en la nube está dañado. Avisa antes de borrar nada: la copia de Supabase puede tener el bueno.',{local:true});
    await almacen.put(b.obj,sobre);bytesBajados+=sobre.length;
   }catch(e){fallo=fallo||e;}
  }
 };
 await Promise.all(Array.from({length:Math.min(4,faltan.length)},obrero));
 if(fallo)throw fallo;
 await almacen.put(objeto,sobreManifiesto);
 // Comprobación final leyendo del disco, no de lo que se acaba de bajar: la versión y cada bloque deben abrir.
 avisar('Comprobando que todo abre desde el disco…');
 const {bloques:otros}=abrirManifiesto(await almacen.get(objeto),key);
 for(const b of otros.values()) {
  let sobre;try{sobre=await almacen.get(b.obj);}catch{throw falla('Falta un bloque en el disco después de bajarlo. No se anotó ninguna fecha; repite el comando.',{local:true});}
  if(!bloqueSirve(sobre,b,key))throw falla('Un bloque quedó dañado en el disco (¿disco con fallas?). No se anotó ninguna fecha; prueba con otro disco.',{local:true});
 }
 const pendientes=Array.isArray(m.pendientes)?m.pendientes.length:0,bytes=m.entradas.reduce((a,x)=>a+x.bytes,0);
 const r={objeto,archivos:m.entradas.length,bytes,gb:gbDe(bytes),pendientes,incompleta:pendientes>0,bloques:bloques.size,bloquesBajados:faltan.length,bloquesReutilizados:reutilizados,bytesBajados};
 // Una versión incompleta (faltaban archivos grandes por subir) se baja, pero no cuenta como copia: no se anota fecha.
 if(r.incompleta)throw falla(`Bajé lo que había (${r.archivos} archivos, ${r.gb} GB), pero esa versión de la nube estaba incompleta: faltaban ${pendientes} archivos grandes por subir. No anoté la fecha de copia. Espera a que el motor termine de subirlos y repite (lo ya bajado se reutiliza).`,{local:true,resultado:r});
 const fecha=ahora().toISOString();
 await escribirDurable(path.join(dest,'copia.json'),JSON.stringify({formato:1,objeto,fecha,archivos:r.archivos,bytes}),dest);
 try{await sb.rpc('kads_motor_copia_externa',{p_fecha:fecha});}
 catch{throw falla('La copia quedó lista y comprobada en el disco, pero no pude anotar la fecha en la nube. Repite el comando: será rápido porque no baja nada.',{local:true,resultado:r});}
 // Con la copia nueva en el disco, comprobada y anotada, se quita lo de la copia anterior. Solo archivos con nombre exacto
 // de Kads (versión o bloque); carpetas y archivos ajenos no se tocan. Lo que no se pueda borrar se avisa.
 r.noBorrados=[];r.liberados=0;
 try{
  const base=n=>n.split('/').pop();
  const sobran=[...(await almacen.listar('versiones')).filter(n=>n!==objeto && RE_VERSION.test(base(n))),...(await almacen.listar('bloques')).filter(n=>RE_BLOQUE.test(base(n)) && !bloques.has(n))];
  for(const n of sobran){try{await almacen.borrar([n]);r.liberados++;}catch{r.noBorrados.push(n);}}
  if(r.noBorrados.length)avisar(`No pude borrar ${r.noBorrados.length} archivo(s) de la copia anterior (${r.noBorrados.join(', ')}). La copia nueva está bien; puedes borrarlos tú.`);
 }catch{avisar('No pude revisar qué sobraba de la copia anterior. La copia nueva está bien.');}
 return {...r,fecha};
}
// Restaura una copia del disco en una carpeta vacía. No usa internet ni Supabase: solo la carpeta de la copia y la llave.
// Si la copia trae sesiones de la cuenta (hogar), van a una carpeta vecina «<destino>-hogar», también vacía.
export async function restaurarCopia({origen,destino,key=llave(),hogar,registrar=()=>{}}) {
 const ori=path.resolve(origen),dest=path.resolve(destino);let info;
 try{info=JSON.parse(await fs.readFile(path.join(ori,'copia.json'),'utf8'));}catch{throw falla('Esa carpeta no parece una copia de Kads (no tiene copia.json). Elige la carpeta que dejó «copiar-nube».');}
 if(info.formato!==1 || !/^versiones\/[\w.-]+\.kads$/.test(info.objeto || ''))throw falla('El copia.json de esa carpeta no se entiende. No toqué nada.');
 const vacia=async d=>{try{if((await fs.readdir(d)).length)throw falla(`«${d}» ya tiene archivos. Restaura en una carpeta vacía para no pisar nada.`);}catch(e){if(e.code!=='ENOENT')throw e;}};
 await vacia(dest);
 const almacen=almacenLocal(ori);let sobre;
 try{sobre=await almacen.get(info.objeto);}catch{throw falla('Falta el archivo de la versión en la copia. Esta copia no sirve; haz otra con copiar-nube.');}
 const {m}=abrirManifiesto(sobre,key);
 let casa=hogar?path.resolve(hogar):null;
 if(!casa && m.entradas.some(e=>e.ruta.startsWith('hogar/')))casa=`${dest}-hogar`;
 if(casa)await vacia(casa);
 try{
  const r=await crearEstado({raiz:dest,hogar:casa,key,almacen,registrar}).restaurar(info.objeto);
  return {...r,objeto:info.objeto,fecha:info.fecha,hogar:casa};
 }catch(e) {
  if(e.code==='ENOENT' || /Respaldo dañado|Sobre inválido|authenticate/i.test(e.message))throw falla('Un bloque de la copia falta o está dañado. No cambié nada en la carpeta de destino. Haz otra copia con copiar-nube (puede ser sobre esta misma carpeta).');
  throw e;
 }
}
// Pide un dato sin mostrarlo en la pantalla ni dejarlo en el historial de la Terminal.
async function preguntarOculto(texto) {
 const readline=await import('node:readline');
 const rl=readline.createInterface({input:process.stdin,output:process.stdout,terminal:true});
 const escribir=rl._writeToOutput.bind(rl);let pregunta=true;
 rl._writeToOutput=t=>{if(pregunta){escribir(t);pregunta=false;}};
 return new Promise(r=>rl.question(texto,v=>{rl.close();process.stdout.write('\n');r(v.trim());}));
}
const PREGUNTAS=[['KADS_SUPABASE_URL','Project URL de Supabase (Kads): '],['KADS_SUPABASE_SERVICE_ROLE','Clave secreta (service_role) de Supabase (Kads): '],['KADS_CIFRADO','KADS_CIFRADO (la misma de Vercel): ']];
// Qué subir según los argumentos: --incluir productos,biblioteca (o --incluir=…), --todo; sin ninguno, solo los productos (D-074).
function elegirGrupos(argv){
 if(argv.includes('--todo'))return Object.keys(GRUPOS_IMPORTAR);
 const i=argv.findIndex(a=>a==='--incluir' || a.startsWith('--incluir='));
 if(i<0)return POR_DEFECTO_IMPORTAR;
 const v=argv[i].startsWith('--incluir=')?argv[i].slice(10):argv[i+1] || '';
 return v.split(',').map(x=>x.trim()).filter(Boolean);
}
const eligioQueSubir=argv=>argv.includes('--todo') || argv.some(a=>a==='--incluir' || a.startsWith('--incluir='));
export const textoReemplazarSinElegir=`Con --reemplazar tienes que decir qué quedará en la nube: lo que hay ahora se cambia por lo que elijas de esta carpeta, y lo que se creó en la nube y no esté entre lo elegido deja de estar en la versión vigente. No pedí ninguna clave ni subí nada. Elige con --incluir ${Object.keys(GRUPOS_IMPORTAR).join(',')} (por ejemplo --incluir productos) o con --todo, y mide antes con --solo-pesar.`;
async function cli(){
 const [accion,raiz,destino,archivoLlave]=process.argv.slice(2);
 if(accion==='crear' && raiz && destino && archivoLlave){await respaldoLocal({raiz,destino,archivoLlave});console.log('Respaldo cifrado creado. Guarda la llave por separado.');}
 else if(accion==='restaurar' && raiz && destino && archivoLlave){await restaurarLocal({origen:raiz,destino,archivoLlave,hogar:process.env.KADS_HOME});console.log('Respaldo restaurado y verificado.');}
 else if(accion==='exportar-nube' && raiz){
  const sb=supabase(),key=llave(),[m]=await sb.tabla('kads_motor_estado','id=eq.1&select=objeto');if(!m)throw new Error('No hay respaldo en nube.');
  const tmp=path.resolve(raiz);try{if((await fs.readdir(tmp)).length)throw new Error('El destino debe estar vacío.');}catch(e){if(e.code!=='ENOENT')throw e;}await fs.mkdir(tmp,{recursive:true,mode:0o700});
  await crearEstado({raiz:tmp,hogar:process.env.KADS_HOME,key,almacen:{get:n=>sb.get('kads-motor',n)}}).restaurar(m.objeto);
  console.log('Estado de Supabase restaurado en la carpeta indicada. Detén el motor anterior antes de usarlo en Contabo.');
 }else if(accion==='importar-nube' && raiz && process.argv.includes('--solo-pesar')){
  // Sin Supabase, sin claves y sin subir nada: solo cuánto pesaría cada cosa y si lo elegido cabe.
  const incluir=elegirGrupos(process.argv),r=await pesarImportacion({raiz,incluir});
  console.log(`Se subirían ${r.archivos} archivos (${enMB(r.bytes)} MB, de un máximo de ${enMB(r.limiteBytes)} MB): ${textoDeGrupos(incluir)}.`);
  console.log('Lo que pesa cada cosa que puedes elegir con --incluir:');
  for(const [g,x] of Object.entries(r.porGrupo))console.log(`  ${g}: ${x.archivos} archivos, ${enMB(x.bytes)} MB (${GRUPOS_IMPORTAR[g].texto})`);
  console.log(r.cabe?'Cabe: se puede subir.':`NO cabe: sobran ${Math.ceil(r.sobra/MB)} MB. No se subiría nada.`);
  if(!r.cabe)process.exitCode=1;
 }else if(accion==='importar-nube' && raiz){
  // El peso se mira y se dice ANTES de pedir ninguna clave: si no cabe, no hace falta escribirlas.
  // --reemplazar cambia lo vigente en la nube por lo que se elija aquí: sin --incluir ni --todo dejaría solo los productos y sacaría de la versión activa lo creado en la nube.
  if(process.argv.includes('--reemplazar') && !eligioQueSubir(process.argv))throw new Error(textoReemplazarSinElegir);
  const incluir=elegirGrupos(process.argv),medida=await medirDatos({raiz:path.resolve(raiz),permitir:armarSeleccion(incluir)});
  console.log(`Se van a subir ${medida.archivos} archivos (${enMB(medida.bytes)} MB, de un máximo de ${enMB(LIMITE_IMPORTAR)} MB): ${textoDeGrupos(incluir)}.`);
  if(medida.bytes>LIMITE_IMPORTAR)throw new Error(textoDemasiado(medida.bytes));
  for(const [v,t] of PREGUNTAS)
   if(!process.env[v])process.env[v]=await preguntarOculto(t);
  const r=await importarNube({raiz,reemplazar:process.argv.includes('--reemplazar'),incluir,avisar:t=>console.log(t)});
  console.log(`Listo: ${r.archivos} archivos (${enMB(r.bytes)} MB) quedaron en la nube. Enciende el motor (Scale → 1).`);
 }else if(accion==='copiar-nube' && raiz){
  for(const [v,t] of PREGUNTAS)if(!process.env[v])process.env[v]=await preguntarOculto(t);
  const r=await copiarNube({destino:raiz,avisar:t=>console.log(t)});
  console.log(`Listo: copia comprobada en el disco, con la fecha anotada.\n${r.archivos} archivos (${r.gb} GB). Versión completa.\nBajé ${r.bloquesBajados} bloques nuevos (${gbDe(r.bytesBajados)} GB) y reutilicé ${r.bloquesReutilizados}.\nYa puedes expulsar el disco: todo quedó escrito en él.\nLos datos están cifrados: guarda tu llave KADS_CIFRADO aparte, sin ella la copia no se abre. Para restaurar sin internet: restaurar-copia "${raiz}" <carpeta vacía>.`);
 }else if(accion==='restaurar-copia' && raiz && destino){
  if(!process.env.KADS_CIFRADO)process.env.KADS_CIFRADO=await preguntarOculto(PREGUNTAS[2][1]);
  const r=await restaurarCopia({origen:raiz,destino});
  console.log(`Listo: ${r.archivos} archivos restaurados y comprobados en «${destino}» (sin usar internet).${r.hogar?` Las sesiones de la cuenta quedaron en «${r.hogar}».`:''}`);
 }else throw new Error('Uso: crear <app> <respaldo> <llave nueva> | restaurar <respaldo> <destino vacío> <llave> | exportar-nube <destino vacío> | importar-nube <carpeta de Kads> [--reemplazar] [--incluir productos,biblioteca,anuncios,terminados,ajustes | --todo] [--solo-pesar] | copiar-nube <carpeta del disco> | restaurar-copia <carpeta de la copia> <destino vacío>');
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(e.message);process.exit(1);});
