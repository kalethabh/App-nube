import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {cifrar,descifrar,LIMITE_ARCHIVO,enMB} from './comun.mjs';
const BLOQUE=8*1024*1024;
// Datos del usuario que sobreviven a cada redeploy. Nunca .env, .git ni credenciales (2026-12-14): las claves viven
// en las variables privadas de Vercel. Única excepción, pedida por el usuario: las sesiones de Claude Code y Codex
// del motor (SESIONES_IA), que viajan cifradas como todo lo demás para no reautorizarlas en cada actualización.
// De .claude solo la memoria de los agentes: las skills y los agentes vienen siempre de la imagen nueva.
export const PERSISTENTES=['temp','output','mis_archivos','.claude/agent-memory','app/config.json','app/.extension-chrome.json','app/.guardado.json','app/.guardado-config.json'];
export const HOGAR=['.claude','.claude.json','.codex','.local/share/AnunciosConIA','.gitconfig'];
const OMITIR=new Set(['node_modules','__pycache__','.cache','.venv','.venv-sketch']);
// Nombres que nunca se suben ni se restauran, estén donde estén (también dentro de mis_archivos o temp).
const SECRETO=[/^\.env($|\.)/i,/^\.git$/,/^\.git-credentials$/,/^\.credentials\.json$/,/^\.netrc$/,/^auth\.json$/,/^hosts\.yml$/,/\.(pem|p12|pfx)$/i,/^id_(rsa|ed25519|ecdsa)/];
// Las dos RUTAS EXACTAS que usa la app en la nube (T52): Claude Code guarda su sesión en $HOME/.claude/.credentials.json (el motor pone
// HOME=KADS_HOME y no define CLAUDE_CONFIG_DIR) y la app pone el CODEX_HOME de ChatGPT en <HOME>/.local/share/AnunciosConIA/codex-home
// (app/server/lib/codex-rutas.js, carpetasCodex() en Linux). Ninguna otra auth.json ni credencial, en ninguna otra carpeta: ~/.codex NO se usa
// (es la sesión propia de quien programa, solo en pruebas con --home-usuario), así que ya no se exceptúa.
export const SESIONES_IA=['hogar/.claude/.credentials.json','hogar/.local/share/AnunciosConIA/codex-home/auth.json'];
export const esSecreto=rel=>!SESIONES_IA.includes(rel) && rel.split('/').some(n=>SECRETO.some(r=>r.test(n)));
// Rutas que versiones anteriores sí respaldaban: al restaurar se ignoran en vez de bloquear el arranque.
export const ANTES={raiz:['.claude','.git','.env'],hogar:['.config/gh','.git-credentials']};
// Lo que Codex deja en su carpeta y no son datos de nadie: temporales, su registro propio (que podría guardar un código de ingreso) y sus índices SQLite,
// que cambian mientras corre (copiados a medias se restaurarían dañados) y que rehace solo; las conversaciones van en sessions/, que sí se guarda.
const DESCARTABLE=[/^hogar\/\.local\/share\/AnunciosConIA\/codex-home\/(tmp|\.tmp|log)(\/|$)/,/^hogar\/\.local\/share\/AnunciosConIA\/codex-home\/[^/]*\.sqlite(-wal|-shm|-journal)?$/];
// Lo que tiene que ser una ruta de verdad: las carpetas de HOGAR y lo que lleva hasta una sesión. Si alguna fuera un enlace, saltarla sería perderla en silencio.
const esencial=rel=>[...HOGAR.map(n=>`hogar/${n}`),...SESIONES_IA].some(x=>x===rel || x.startsWith(rel+'/'));
export const dentro=(rel,lista)=>lista.some(n=>rel===n || rel.startsWith(n+'/'));
export function nombreSeguro(s) {
 if(typeof s!=='string' || !s || s.includes('\\') || s.startsWith('/') || s.split('/').some(x=>!x || x==='.' || x==='..') || /[\u0000-\u001f]/.test(s))throw new Error('Nombre de respaldo inválido.');
 return s;
}
// Qué versiones se conservan: la actual, las más recientes y la última de cada uno de los últimos días.
export function versionesAConservar(nombres,{actual=null,recientes=30,dias=7,ahora=Date.now()}={}) {
 const fecha=n=>Number(/^versiones\/(\d+)-/.exec(n)?.[1] || 0);
 const orden=[...nombres].filter(n=>fecha(n)>0).sort((a,b)=>fecha(b)-fecha(a));
 const quedan=new Set(orden.slice(0,recientes));if(actual)quedan.add(actual);
 const vistos=new Set();
 for(const n of orden){const d=Math.floor((ahora-fecha(n))/86400000);if(d<dias && !vistos.has(d)){vistos.add(d);quedan.add(n);}}
 // Un nombre que no se entiende nunca se borra.
 for(const n of nombres)if(!fecha(n))quedan.add(n);
 return quedan;
}
// Recorre `dir` (que se llama `rel` en la copia) y suma cada archivo normal a `out` ({dir,rel,st}). Salta secretos y carpetas pesadas de siempre
// (node_modules, .venv…). `permitir(rel)` (opcional) decide si una carpeta o un archivo entra: lo que dice «no» ni se recorre (T54: importar solo una parte).
// Un enlace simbólico entre los datos de Kads es un error. Dentro de las carpetas de Claude Code y Codex se salta sin seguirlo: son accesos a su propio
// programa (codex-home/tmp/arg0/…/apply_patch, .claude/debug/latest) y un solo enlace detenía el respaldo entero (T57).
async function recorrer(dir,rel,out,permitir=null) {
 if(esSecreto(rel) || DESCARTABLE.some(r=>r.test(rel)) || permitir && !permitir(rel))return;
 let st;try{st=await fs.lstat(dir);}catch(e){if(['ENOENT','ENOTDIR'].includes(e.code))return;throw e;}
 if(st.isSymbolicLink()){
  if(rel.startsWith('hogar/') && !esencial(rel))return;
  throw Object.assign(new Error(`El respaldo requiere una ruta local, sin enlaces simbólicos: ${rel}`),{code:'KADS_ENLACE'});
 }
 if(st.isDirectory()){
  let hay;try{hay=await fs.readdir(dir);}catch(e){if(['ENOENT','ENOTDIR'].includes(e.code))return;throw e;} // la borraron recién
  for(const n of hay.sort())if(!OMITIR.has(n))await recorrer(path.join(dir,n),`${rel}/${n}`,out,permitir);}
 else if(st.isFile())out.push({dir,rel,st});
}
// Cuántos archivos y cuántos bytes se subirían de `raiz` (y `hogar`, si se da) con ese filtro, SIN subir ni leer su contenido: lo que usa la importación
// para mostrar el peso y negarse a subir de más antes de tocar nada. Las mismas reglas que el respaldo (secretos, carpetas omitidas, enlaces).
export async function medirDatos({raiz,hogar=null,permitir=null}) {
 const lista=[];
 for(const n of PERSISTENTES)await recorrer(path.join(path.resolve(raiz),n),`raiz/${n}`,lista,permitir);
 if(hogar)for(const n of HOGAR)await recorrer(path.join(path.resolve(hogar),n),`hogar/${n}`,lista,permitir);
 return {archivos:lista.length,bytes:lista.reduce((a,x)=>a+x.st.size,0),rutas:lista.map(x=>x.rel)};
}
// Archivos de menos de 1 MB: van en la primera versión de cada copia. Los demás se suben aparte y entran en la siguiente.
export const UMBRAL_LIVIANO=1024*1024;
const RESTOS='.kads-restaurando-';
const PARALELO=4;
async function escribirEn(fd,buf,pos) {
 let o=0;while(o<buf.length){const {bytesWritten}=await fd.write(buf,o,buf.length-o,pos+o);if(!bytesWritten)throw new Error('No se pudo escribir el respaldo.');o+=bytesWritten;}
}
// segundoPlano: false (por omisión) = guardar() no vuelve hasta que todo está arriba, pero ya publicó antes la versión liviana.
//   true = guardar() solo sube lo liviano y publica; los archivos grandes suben en una fila aparte y entran en una versión
//   posterior. Mientras tanto la versión dice `pendientes`. Con true, antes de apagar hay que llamar a vaciar().
//   soloCompleta: true = los bloques suben, pero no se publica ninguna versión mientras haya `pendientes` (para importarNube y
//   respaldoLocal: nunca queda vigente una versión parcial). false (por omisión, lo que usa el motor) publica primero lo liviano.
//   guardar() devuelve el nombre de la versión publicada o null; con soloCompleta, null con informe().pendientes>0 = no se publicó.
//   sustituir: { 'raiz/temp/_nube/importado.json': '/ruta/de/un/archivo/real' } = en lugar de lo que haya en esa ruta de la carpeta, sube ese
//   archivo (T52: la importación sube su propia lista de lo que vino de la Mac y nunca la que traiga la carpeta). La carpeta no se toca.
//   permitir: función `rel => boolean` (T54): lo que dice «no» no se recorre ni se sube (importar solo los productos). Sin ella, todo lo persistente.
//   También puede ser una función `lista => ({ruta: archivo})` (puede ser async): se llama en CADA pasada con los archivos que esa pasada
//   recorrió ([{rel,...}]), así lo que sube siempre coincide con lo que de verdad subió esa pasada (T52-1: algo creado mientras subían
//   los archivos grandes entra en la lista). Solo se aceptan rutas dentro de PERSISTENTES (o del hogar) y que no sean secretas.
export function crearEstado({raiz,hogar,key,almacen,publicar=async()=>{},leerActual=async()=>null,conservar={},segundoPlano=false,soloCompleta=false,umbral=UMBRAL_LIVIANO,registrar=t=>console.log(t),sustituir={},permitir=null}) {
 let cola=Promise.resolve(),firmaAnterior=null;
 const conocidos=new Map();
 const destinos={raiz:path.resolve(raiz),hogar:hogar?path.resolve(hogar):null};
 const firmaDe=st=>`${st.size}:${st.mtimeMs}:${st.ctimeMs}`;
 // Lo que cita cada versión (por nombre; un nombre nunca cambia de contenido): limpiar() solo baja de Supabase las que no conoce (T54).
 const citadosPorVersion=new Map();
 // Subidas grandes en curso (por ruta), bloques que una subida tiene reservados y bloques que limpiar() está borrando.
 const grandes=new Map(),enVuelo=new Map(),borrando=new Set();
 let carril=Promise.resolve(),borrandoListo=Promise.resolve(),falloGrande=null,livianosPendientes=0,fallosSubida=0,restauracionRota=false;
 let ultima={publicadaEn:null,desde:null,bytesVersion:0,archivos:0,pendientes:0,bytesActivos:0};
 const archivos=(dir,rel,out)=>recorrer(dir,rel,out,permitir);
 const reservar=obj=>enVuelo.set(obj,(enVuelo.get(obj)||0)+1);
 const soltar=obj=>{const n=(enVuelo.get(obj)||0)-1;if(n>0)enVuelo.set(obj,n);else enVuelo.delete(obj);};
 // Sube un bloque salvo que ya esté arriba. Reserva el bloque antes de mirar: limpiar() no puede borrarlo a mitad de subida.
 async function asegurar(obj,b,hash,reservados) {
  while(borrando.has(obj))await borrandoListo;
  reservar(obj);reservados.push(obj);
  if(!conocidos.has(obj)){await almacen.put(obj,cifrar(b,key,hash));conocidos.set(obj,true);}
 }
 // Lee un archivo por bloques y lo sube. Lanza KADS_CAMBIO si cambió mientras se leía o si la tarea se canceló.
 async function subir({dir,rel,st},firma,tarea) {
  const reservados=[],partes=[];let fd;
  try {
   fd=await fs.open(dir,'r');let pos=0;
   do {
    if(tarea?.cancelado)throw Object.assign(new Error('Subida cancelada.'),{code:'KADS_CAMBIO'});
    const b=Buffer.alloc(Math.min(BLOQUE,Math.max(0,st.size-pos)));let bytesRead=0;
    while(bytesRead<b.length){const r=await fd.read(b,bytesRead,b.length-bytesRead,pos+bytesRead);if(!r.bytesRead)break;bytesRead+=r.bytesRead;}
    if(bytesRead!==b.length)throw Object.assign(new Error('Archivo en escritura.'),{code:'KADS_CAMBIO'});
    // Mismo contenido, mismo nombre: un medio repetido (o copiado a output/) se sube una sola vez.
    const hash=crypto.createHash('sha256').update(b).digest('hex'),obj=`bloques/${hash}`;
    await asegurar(obj,b,hash,reservados);
    partes.push({obj,hash,bytes:bytesRead});pos+=bytesRead;
   }while(pos<st.size);
   await fd.close();fd=null;
   const despues=await fs.stat(dir);
   if(tarea?.cancelado || firmaDe(despues)!==firma)throw Object.assign(new Error('Archivo en escritura.'),{code:'KADS_CAMBIO'});
   const entrada={ruta:rel,bytes:st.size,modo:st.mode&0o777,partes};
   // Quedó completo: desde aquí lo protege conocidos y ya no hace falta la reserva.
   conocidos.set(rel,{firma,entrada});return entrada;
  }finally{if(fd)await fd.close().catch(()=>{});for(const o of reservados)soltar(o);}
 }
 // Una subida grande: corre en una sola fila (de a una), fuera de la cola de guardar().
 function tareaGrande(a) {
  const t={rel:a.rel,firma:a.firma,cancelado:false,error:null};
  t.iniciar=()=>{
   const previa=carril;
   t.listo=(async()=>{
    await previa;if(t.cancelado)return;
    try{await subir(a,a.firma,t);}
    catch(e){if(!['KADS_CAMBIO','ENOENT'].includes(e.code)){t.error=e;falloGrande=falloGrande||e;fallosSubida++;}}
    finally{if(grandes.get(a.rel)===t)grandes.delete(a.rel);}
    // Si ya no corre guardar(), el archivo recién subido entra en una versión nueva.
    // Va con auto: si hay un fallo guardado de otra subida, lo conserva para el próximo guardar() del motor, que sí lo ve.
    if(segundoPlano && !t.error && !t.cancelado)enCola(()=>capturar({auto:true})).catch(()=>{});
   })();
   carril=t.listo.catch(()=>{});
  };
  return t;
 }
 async function pasada() {
  const desde=Date.now(),lista=[];
  for(const n of PERSISTENTES)await archivos(path.join(destinos.raiz,n),`raiz/${n}`,lista);
  if(destinos.hogar)for(const n of HOGAR)await archivos(path.join(destinos.hogar,n),`hogar/${n}`,lista);
  const cambios=typeof sustituir==='function'?await sustituir(lista.map(x=>({rel:x.rel,bytes:x.st.size}))):sustituir;
  for(const [rel,real] of Object.entries(cambios||{})) {
   const [grupo,...resto]=String(rel).split('/'),dentroDe=grupo==='raiz'?PERSISTENTES:grupo==='hogar' && destinos.hogar?HOGAR:null;
   let malo=!dentroDe || !resto.length;if(!malo){try{nombreSeguro(rel);}catch{malo=true;}}
   if(malo || esSecreto(rel) || !dentro(resto.join('/'),dentroDe))throw new Error(`El archivo que sustituye está fuera de los datos de Kads o es secreto: ${rel}`);
   const st=await fs.lstat(real);if(!st.isFile())throw new Error('El archivo que sustituye debe ser un archivo normal.');
   const i=lista.findIndex(x=>x.rel===rel),nuevo={dir:real,rel,st};
   if(i>=0)lista[i]=nuevo;else lista.push(nuevo);
  }
  const entradas=[],pendientes=[],nuevas=[],presentes=new Set(lista.map(x=>x.rel));
  let livianos=0,bytesActivos=0;
  // Una subida de un archivo que ya no existe no se termina.
  for(const [rel,t] of grandes)if(!presentes.has(rel)){t.cancelado=true;grandes.delete(rel);}
  // Un archivo que ya no existe no retiene sus bloques: si no los usa ninguna versión conservada, limpiar() los borra.
  for(const [k,v] of conocidos)if(v!==true && !presentes.has(k))conocidos.delete(k);
  for(const {dir,rel,st} of lista) {
   bytesActivos+=st.size;
   const firma=firmaDe(st),prev=conocidos.get(rel);
   if(prev?.firma===firma){entradas.push(prev.entrada);continue;}
   if(st.size>=umbral) {
    // Grande: no se espera. Si antes estaba en la versión, sigue ahí con su contenido anterior hasta que suba el nuevo.
    let t=grandes.get(rel);
    if(t && t.firma!==firma){t.cancelado=true;grandes.delete(rel);t=null;}
    if(!t){t=tareaGrande({dir,rel,st,firma});grandes.set(rel,t);nuevas.push(t);}
    pendientes.push(rel);if(prev?.entrada)entradas.push(prev.entrada);continue;
   }
   try {
    entradas.push(await subir({dir,rel,st},firma));
   }catch(e){
    if(!['KADS_CAMBIO','ENOENT'].includes(e.code))throw e;
    pendientes.push(rel);livianos++;const anterior=conocidos.get(rel)?.entrada;
    if(anterior && e.code!=='ENOENT')entradas.push(anterior);
   }
  }
  livianosPendientes=livianos;
  const datos=Buffer.from(JSON.stringify({formato:1,entradas,pendientes})),firma=crypto.createHash('sha256').update(datos).digest('hex');
  // (T54) Supabase gratis no guarda archivos de más de 50 MB: una lista de archivos tan grande no se podría publicar. Se dice antes de subir nada más.
  if(datos.length+28>LIMITE_ARCHIVO)throw new Error(`La lista de tus archivos pesa ${enMB(datos.length)} MB y el plan gratis de Supabase solo guarda archivos de hasta ${LIMITE_ARCHIVO/1048576} MB. Hay demasiados archivos: guarda menos en la nube.`);
  let obj=null,cubierta=firma===firmaAnterior;
  try {
   if(firma!==firmaAnterior && !(soloCompleta && pendientes.length)) {
    obj=`versiones/${Date.now()}-${crypto.randomUUID()}.kads`;
    await almacen.put(obj,cifrar(datos,key,'manifiesto'));await publicar(obj);firmaAnterior=firma;
    citadosPorVersion.set(obj,entradas.flatMap(e=>(e.partes || []).map(b=>b.obj)));
    ultima={...ultima,publicadaEn:Date.now()};cubierta=true;
   }
  }catch(e){for(const t of nuevas)grandes.delete(t.rel);throw e;}
  // Lo que se escribió antes de `desde` está en la versión publicada, salvo un archivo liviano que no se pudo leer entero.
  if(!livianos && cubierta)ultima.desde=desde;
  ultima={...ultima,bytesActivos,pendientes:pendientes.length};
  if(obj)ultima={...ultima,bytesVersion:entradas.reduce((a,x)=>a+x.bytes,0),archivos:entradas.length};
  // Las subidas grandes empiezan después de publicar lo liviano.
  for(const t of nuevas)t.iniciar();
  return obj;
 }
 async function esperarGrandes() {
  const activas=[...grandes.values()];await Promise.all(activas.map(t=>t.listo));
  const e=falloGrande;falloGrande=null;if(e)throw e;
  return activas.length>0;
 }
 const rota=()=>Object.assign(new Error('Restauración incompleta: no se publica nada hasta que una restauración termine bien.'),{code:'KADS_RESTAURACION'});
 async function capturar({todo=!segundoPlano,auto=false}={}) {
  // Si el movimiento final de una restauración se cortó, el disco mezcla datos viejos y nuevos: publicarlo pisaría el respaldo bueno.
  if(restauracionRota)throw rota();
  const primera=await pasada();
  if(!todo){if(auto)return primera;const e=falloGrande;falloGrande=null;if(e)throw e;return primera;}
  if(!await esperarGrandes())return primera;
  return (await pasada()) || primera;
 }
 const enCola=fn=>{const p=cola.then(fn);cola=p.catch(()=>{});return p;};
 const guardar=()=>enCola(()=>capturar());
 // Espera a que terminen las subidas grandes y publica la versión completa (para apagar el motor o exportar).
 const vaciar=()=>enCola(()=>capturar({todo:true}));
 async function leerManifiesto(obj) {
  nombreSeguro(obj);const m=JSON.parse(descifrar(await almacen.get(obj),key,'manifiesto'));
  if(m.formato!==1 || !Array.isArray(m.entradas))throw new Error('Respaldo no reconocido.');
  return m;
 }
 // Los padres ya existentes no pueden ser enlaces ni archivos. Con crear, los que faltan se crean.
 async function revisarPadres(grupo,resto,crear) {
  let padre=destinos[grupo];
  for(const n of resto.slice(0,-1)){padre=path.join(padre,n);try{const st=await fs.lstat(padre);if(st.isSymbolicLink() || !st.isDirectory())throw new Error('Destino inseguro.');}catch(err){if(err.code!=='ENOENT')throw err;if(!crear)return;await fs.mkdir(padre,{mode:0o700});}}
 }
 // Cada bloque se baja una sola vez y se escribe en todos los archivos que lo usan. Todo se arma en una carpeta temporal
 // dentro del mismo destino; los datos actuales solo cambian al final, cuando todo llegó bien y verificado.
 async function restaurarAhora(objeto) {
  const obj=objeto || await leerActual();if(!obj)return false;
  const inicio=Date.now(),m=await leerManifiesto(obj);
  citadosPorVersion.set(obj,m.entradas.flatMap(e=>(e.partes || []).map(b=>b.obj)));
  const vistas=new Set(),entradas=[];
  for(const base of Object.values(destinos))if(base){await fs.mkdir(base,{recursive:true,mode:0o700});if((await fs.lstat(base)).isSymbolicLink())throw new Error('Destino inseguro.');}
  for(const e of m.entradas) {
   nombreSeguro(e.ruta);const [grupo,...resto]=e.ruta.split('/'),base=destinos[grupo];
   const rel=resto.join('/');
   if(!base || vistas.has(e.ruta) || !Array.isArray(e.partes) || !Number.isSafeInteger(e.bytes) || e.bytes<0)throw new Error('Respaldo inválido.');
   vistas.add(e.ruta);
   if(esSecreto(e.ruta))continue;
   const lista=grupo==='raiz'?PERSISTENTES:HOGAR;
   if(!dentro(rel,lista)){if(dentro(rel,ANTES[grupo] || []))continue;throw new Error(grupo==='raiz'?'Ruta fuera de los datos de Kads.':'Ruta de cuenta inválida.');}
   entradas.push(e);
  }
  for(const e of entradas){
   let suma=0;
   for(const b of e.partes) {
    if(!/^bloques\/[a-f0-9]{64}$/.test(b.obj) || b.obj!==`bloques/${b.hash}` || !Number.isSafeInteger(b.bytes) || b.bytes<0 || b.bytes>BLOQUE)throw new Error('Bloque inválido.');
    suma+=b.bytes;
   }
   if(suma!==e.bytes)throw new Error('Tamaño incorrecto.');
  }
  // Restos de una restauración cortada antes: son nuestros y no son datos.
  for(const base of Object.values(destinos))if(base)for(const n of await fs.readdir(base))if(n.startsWith(RESTOS))await fs.rm(path.join(base,n),{recursive:true,force:true});
  // Lo que ya está en el disco tal como lo dejó una restauración o copia anterior no se baja otra vez.
  const trabajos=[];let omitidos=0;
  for(const e of entradas) {
   const [grupo,...resto]=e.ruta.split('/'),dest=path.join(destinos[grupo],...resto);
   await revisarPadres(grupo,resto,false);
   let st=null;try{st=await fs.lstat(dest);}catch(err){if(err.code!=='ENOENT')throw err;}
   if(st?.isDirectory())throw new Error('Destino inseguro.');
   const ya=conocidos.get(e.ruta)?.entrada;
   if(st?.isFile() && ya && ya.bytes===e.bytes && ya.partes.length===e.partes.length && ya.partes.every((p,i)=>p.hash===e.partes[i].hash) && conocidos.get(e.ruta).firma===firmaDe(st)){omitidos++;continue;}
   trabajos.push({e,grupo,resto,dest});
  }
  const aEscribir=trabajos.reduce((a,t)=>a+t.e.bytes,0);
  // Espacio: la copia temporal ocupa lo que se va a escribir, más un margen.
  // Los destinos que están en el mismo disco comparten el mismo espacio libre: se suman.
  if(fs.statfs) {
   const MARGEN=64*1024*1024,porDisco=new Map();
   for(const grupo of new Set(trabajos.map(t=>t.grupo))) {
    const dev=(await fs.stat(destinos[grupo])).dev,x=porDisco.get(dev) || {grupo,necesita:MARGEN};
    x.necesita+=trabajos.filter(t=>t.grupo===grupo).reduce((a,t)=>a+t.e.bytes,0);porDisco.set(dev,x);
   }
   const mb=n=>Math.ceil(n/1048576);
   for(const {grupo,necesita} of porDisco.values()) {
    const sf=await fs.statfs(destinos[grupo]).catch(()=>null);
    if(sf && sf.bavail*sf.bsize<necesita)throw Object.assign(new Error(`Sin espacio: hacen falta ${mb(necesita)} MB libres para restaurar sin tocar tus datos actuales y hay ${mb(sf.bavail*sf.bsize)} MB.`),{code:'KADS_SIN_ESPACIO'});
   }
  }
  const carpetas=new Map();let bytesBajados=0,bloquesBajados=0;
  try {
   const bloques=new Map();let n=0;
   for(const t of trabajos) {
    if(!carpetas.has(t.grupo)){const d=path.join(destinos[t.grupo],`${RESTOS}${crypto.randomUUID()}`);await fs.mkdir(d,{mode:0o700});carpetas.set(t.grupo,d);}
    t.temporal=path.join(carpetas.get(t.grupo),String(n++));
    const fd=await fs.open(t.temporal,'wx',0o600);try{await fd.truncate(t.e.bytes);}finally{await fd.close();}
    let pos=0;
    for(const b of t.e.partes) {
     if(!bloques.has(b.obj))bloques.set(b.obj,{b,destinos:[]});
     bloques.get(b.obj).destinos.push({temporal:t.temporal,pos});pos+=b.bytes;
    }
   }
   const fila=[...bloques.values()];let fallo=null;
   const obrero=async()=>{
    while(!fallo) {
     const x=fila.shift();if(!x)return;
     try {
      const sobre=await almacen.get(x.b.obj),claro=descifrar(sobre,key,x.b.hash);
      if(claro.length!==x.b.bytes || crypto.createHash('sha256').update(claro).digest('hex')!==x.b.hash)throw new Error('Respaldo dañado.');
      bytesBajados+=sobre.length;bloquesBajados++;
      for(const d of x.destinos){const fd=await fs.open(d.temporal,'r+');try{await escribirEn(fd,claro,d.pos);}finally{await fd.close();}}
     }catch(err){fallo=fallo||err;}
    }
   };
   await Promise.all(Array.from({length:Math.min(PARALELO,fila.length)},obrero));
   if(fallo)throw fallo;
   // Todo llegó bien: recién ahora se cambian los archivos reales. Si esto se corta, guardar() no publica hasta que otra
   // restauración termine bien (el disco quedaría mezclado).
   if(trabajos.length)restauracionRota=true;
   for(const t of trabajos) {
    await revisarPadres(t.grupo,t.resto,true);
    await fs.chmod(t.temporal,t.e.ruta.startsWith('hogar/')?(t.e.modo&0o100?0o700:0o600):t.e.modo&0o777);
    try{await fs.rename(t.temporal,t.dest);}
    catch(err){if(err.code!=='EXDEV')throw err;const tmp2=`${t.dest}${RESTOS}${crypto.randomUUID()}`;try{await fs.copyFile(t.temporal,tmp2);await fs.chmod(tmp2,(await fs.stat(t.temporal)).mode&0o777);await fs.rename(tmp2,t.dest);}finally{await fs.rm(tmp2,{force:true});}}
    // Lo restaurado ya está en la nube: la primera copia después del redeploy no vuelve a subirlo.
    conocidos.set(t.e.ruta,{firma:firmaDe(await fs.stat(t.dest)),entrada:t.e});
   }
  }finally{await Promise.all([...carpetas.values()].map(d=>fs.rm(d,{recursive:true,force:true}).catch(()=>{})));}
  restauracionRota=false;
  for(const e of entradas)for(const b of e.partes)conocidos.set(b.obj,true);
  // Si el disco quedó igual a la versión restaurada, la primera copia no publica una versión repetida.
  firmaAnterior=crypto.createHash('sha256').update(JSON.stringify({formato:1,entradas,pendientes:[]})).digest('hex');
  const total=entradas.reduce((a,x)=>a+x.bytes,0);
  ultima={publicadaEn:Number(/^versiones\/(\d+)-/.exec(obj)?.[1]) || null,desde:Date.now(),bytesVersion:total,archivos:entradas.length,pendientes:0,bytesActivos:total};
  const segundos=Math.round((Date.now()-inicio)/10)/100,gbBajados=Math.round(bytesBajados/1024**3*1000)/1000;
  const faltaban=Array.isArray(m.pendientes)?m.pendientes.length:0;
  const r={ok:true,faltabanGrandes:faltaban,archivos:entradas.length,archivosOmitidos:omitidos,bloquesBajados,bytesBajados,gbBajados,segundos,espacioExtraBytes:aEscribir};
  try{registrar(`[nube] Restauración: ${gbBajados.toFixed(3)} GB bajados en ${segundos.toFixed(2)} s (${bloquesBajados} bloques, ${trabajos.length} archivos escritos, ${omitidos} ya estaban). Espacio temporal usado: ${(aEscribir/1024**3).toFixed(3)} GB.`);}catch{}
  if(faltaban){try{registrar(`[nube] Versión incompleta: faltaban ${faltaban} archivos grandes por subir.`);}catch{}}
  return r;
 }
 const restaurar=objeto=>enCola(()=>restaurarAhora(objeto));
 // Borra versiones viejas y los bloques que ya ninguna versión conservada usa. Va en la misma cola que
 // guardar(), así que no corre a la vez que una pasada; las subidas grandes de la fila aparte sí pueden estar en curso:
 // sus bloques están reservados y limpiar() no los toca.
 function limpiar() {
  return enCola(async()=>{
   if(!almacen.listar || !almacen.borrar)return null;
   // Con una restauración a medias no se borra nada: la versión que se está restaurando necesita todos sus bloques.
   if(restauracionRota)throw rota();
   const actual=await leerActual(),versiones=await almacen.listar('versiones');
   const quedan=versionesAConservar(versiones,{actual,...conservar});
   const usados=new Set();
   for(const v of quedan) {
    let citados=citadosPorVersion.get(v);
    if(!citados){citados=(await leerManifiesto(v)).entradas.flatMap(e=>(e.partes || []).map(b=>b.obj));citadosPorVersion.set(v,citados);}
    for(const b of citados)usados.add(b);
   }
   for(const v of [...citadosPorVersion.keys()])if(!quedan.has(v))citadosPorVersion.delete(v);
   const viejas=versiones.filter(v=>!quedan.has(v));
   const listados=(await almacen.listar('bloques')).filter(b=>/^bloques\/[a-f0-9]{64}$/.test(b));
   // Desde aquí hasta marcar lo que se borra no hay ningún await: ninguna subida puede reservar un bloque en medio.
   // También lo que la próxima copia reutilizaría sin volver a subir (p. ej. tras una copia que falló al publicar).
   for(const x of conocidos.values())for(const b of x?.entrada?.partes || [])usados.add(b.obj);
   for(const b of enVuelo.keys())usados.add(b);
   const bloques=listados.filter(b=>!usados.has(b));
   let listo;borrandoListo=new Promise(r=>{listo=r;});
   for(const b of bloques){borrando.add(b);conocidos.delete(b);}
   try {
    for(let i=0;i<viejas.length;i+=500)await almacen.borrar(viejas.slice(i,i+500));
    for(let i=0;i<bloques.length;i+=500)await almacen.borrar(bloques.slice(i,i+500));
   }finally{for(const b of bloques)borrando.delete(b);listo();}
   return {versionesBorradas:viejas.length,bloquesBorrados:bloques.length,versionesConservadas:quedan.size};
  });
 }
 // Datos para que el motor decida: números y fechas, sin nombres de archivos ni de bloques.
 // publicadaEn: cuándo se publicó la última versión (o la restaurada). cubreDesde: lo escrito antes de esa hora ya está en la
 // última versión publicada (salvo archivos grandes aún pendientes). bytesActivos: tamaño de los datos persistentes en
 // disco en la última pasada. bytesVersion: tamaño de lo que contiene la última versión.
 const informe=()=>Object.freeze({publicadaEn:ultima.publicadaEn,cubreDesde:ultima.desde,bytesActivos:ultima.bytesActivos,bytesVersion:ultima.bytesVersion,archivos:ultima.archivos,pendientes:ultima.pendientes,subiendoGrandes:grandes.size,livianosPendientes,fallosSubida});
 return {guardar,vaciar,restaurar,limpiar,informe};
}
export function almacenLocal(carpeta) {
 const root=path.resolve(carpeta);
 return {async put(n,b){nombreSeguro(n);const f=path.join(root,n);await fs.mkdir(path.dirname(f),{recursive:true,mode:0o700});await fs.writeFile(f,b,{mode:0o600});},async get(n){nombreSeguro(n);return fs.readFile(path.join(root,n));},
  async listar(c){nombreSeguro(c);try{return (await fs.readdir(path.join(root,c))).map(n=>`${c}/${n}`);}catch(e){if(e.code==='ENOENT')return [];throw e;}},
  async borrar(ns){for(const n of ns){nombreSeguro(n);await fs.rm(path.join(root,n),{force:true});}}};
}
