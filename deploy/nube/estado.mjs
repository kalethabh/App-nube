import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {cifrar,descifrar} from './comun.mjs';
const BLOQUE=8*1024*1024;
// Datos del usuario que sobreviven a cada redeploy. Nunca .env, .git ni credenciales (2026-12-14): las claves viven
// en las variables privadas de Vercel. Única excepción, pedida por el usuario: las sesiones de Claude Code y Codex
// del motor (SESIONES_IA), que viajan cifradas como todo lo demás para no reautorizarlas en cada actualización.
// De .claude solo la memoria de los agentes: las skills y los agentes vienen siempre de la imagen nueva.
export const PERSISTENTES=['temp','output','mis_archivos','.claude/agent-memory','app/config.json','app/.extension-chrome.json','app/.guardado.json','app/.guardado-config.json'];
const HOGAR=['.claude','.claude.json','.codex','.local/share/AnunciosConIA','.gitconfig'];
const OMITIR=new Set(['node_modules','__pycache__','.cache','.venv','.venv-sketch']);
// Nombres que nunca se suben ni se restauran, estén donde estén (también dentro de mis_archivos o temp).
const SECRETO=[/^\.env($|\.)/i,/^\.git$/,/^\.git-credentials$/,/^\.credentials\.json$/,/^\.netrc$/,/^auth\.json$/,/^hosts\.yml$/,/\.(pem|p12|pfx)$/i,/^id_(rsa|ed25519|ecdsa)/];
export const SESIONES_IA=['hogar/.claude/.credentials.json','hogar/.codex/auth.json'];
export const esSecreto=rel=>!SESIONES_IA.includes(rel) && rel.split('/').some(n=>SECRETO.some(r=>r.test(n)));
// Rutas que versiones anteriores sí respaldaban: al restaurar se ignoran en vez de bloquear el arranque.
const ANTES={raiz:['.claude','.git','.env'],hogar:['.config/gh','.git-credentials']};
const dentro=(rel,lista)=>lista.some(n=>rel===n || rel.startsWith(n+'/'));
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
export function crearEstado({raiz,hogar,key,almacen,publicar=async()=>{},leerActual=async()=>null,conservar={}}) {
 let cola=Promise.resolve(),firmaAnterior=null;
 const conocidos=new Map();
 const destinos={raiz:path.resolve(raiz),hogar:hogar?path.resolve(hogar):null};
 const firmaDe=st=>`${st.size}:${st.mtimeMs}:${st.ctimeMs}`;
 async function archivos(dir,rel,out) {
  if(esSecreto(rel))return;
  let st;try{st=await fs.lstat(dir);}catch(e){if(['ENOENT','ENOTDIR'].includes(e.code))return;throw e;}
  if(st.isSymbolicLink())throw new Error(`El respaldo requiere una ruta local, sin enlaces simbólicos: ${rel}`);
  if(st.isDirectory()){for(const n of (await fs.readdir(dir)).sort())if(!OMITIR.has(n))await archivos(path.join(dir,n),`${rel}/${n}`,out);}
  else if(st.isFile())out.push({dir,rel,st});
 }
 async function capturar() {
  const lista=[];for(const n of PERSISTENTES)await archivos(path.join(destinos.raiz,n),`raiz/${n}`,lista);
  if(destinos.hogar)for(const n of HOGAR)await archivos(path.join(destinos.hogar,n),`hogar/${n}`,lista);
  const entradas=[],pendientes=[];
  for(const {dir,rel,st} of lista) {
   try {
   const firma=firmaDe(st),prev=conocidos.get(rel);
   if(prev?.firma===firma){entradas.push(prev.entrada);continue;}
   const fd=await fs.open(dir,'r'),partes=[];let pos=0;
   try{do {
    const b=Buffer.alloc(Math.min(BLOQUE,Math.max(0,st.size-pos)));let bytesRead=0;
    while(bytesRead<b.length){const r=await fd.read(b,bytesRead,b.length-bytesRead,pos+bytesRead);if(!r.bytesRead)break;bytesRead+=r.bytesRead;}
    if(bytesRead!==b.length)throw Object.assign(new Error('Archivo en escritura.'),{code:'KADS_CAMBIO'});
    // Mismo contenido, mismo nombre: un medio repetido (o copiado a output/) se sube una sola vez.
    const hash=crypto.createHash('sha256').update(b).digest('hex'),obj=`bloques/${hash}`;
    if(!conocidos.has(obj)){await almacen.put(obj,cifrar(b,key,hash));conocidos.set(obj,true);}
    partes.push({obj,hash,bytes:bytesRead});pos+=bytesRead;
   }while(pos<st.size);}finally{await fd.close();}
   const despues=await fs.stat(dir);
   if(firmaDe(despues)!==firma)throw Object.assign(new Error('Archivo en escritura.'),{code:'KADS_CAMBIO'});
   const entrada={ruta:rel,bytes:st.size,modo:st.mode&0o777,partes};entradas.push(entrada);conocidos.set(rel,{firma,entrada});
   }catch(e){
    if(!['KADS_CAMBIO','ENOENT'].includes(e.code))throw e;
    pendientes.push(rel);const anterior=conocidos.get(rel)?.entrada;
    if(anterior && e.code!=='ENOENT')entradas.push(anterior);
   }
  }
  const datos=Buffer.from(JSON.stringify({formato:1,entradas,pendientes})),firma=crypto.createHash('sha256').update(datos).digest('hex');
  if(firma===firmaAnterior)return null;
  const obj=`versiones/${Date.now()}-${crypto.randomUUID()}.kads`;
  await almacen.put(obj,cifrar(datos,key,'manifiesto'));await publicar(obj);firmaAnterior=firma;
  return obj;
 }
 const enCola=fn=>{const p=cola.then(fn);cola=p.catch(()=>{});return p;};
 const guardar=()=>enCola(capturar);
 async function leerManifiesto(obj) {
  nombreSeguro(obj);const m=JSON.parse(descifrar(await almacen.get(obj),key,'manifiesto'));
  if(m.formato!==1 || !Array.isArray(m.entradas))throw new Error('Respaldo no reconocido.');
  return m;
 }
 async function restaurar(objeto) {
  const obj=objeto || await leerActual();if(!obj)return false;
  const m=await leerManifiesto(obj);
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
  // Primero se verifica todo; una clave incorrecta o un bloque roto no modifica el destino.
  const verificados=new Set();
  for(const e of entradas)for(const b of e.partes) {
   if(!/^bloques\/[a-f0-9]{64}$/.test(b.obj) || b.obj!==`bloques/${b.hash}` || b.bytes<0 || b.bytes>BLOQUE)throw new Error('Bloque inválido.');
   if(!verificados.has(b.obj)) {const x=descifrar(await almacen.get(b.obj),key,b.hash);if(x.length!==b.bytes || crypto.createHash('sha256').update(x).digest('hex')!==b.hash)throw new Error('Respaldo dañado.');verificados.add(b.obj);}
  }
  for(const e of entradas) {
   const [grupo,...resto]=e.ruta.split('/'),dest=path.join(destinos[grupo],...resto),temporal=`${dest}.restaurando-${crypto.randomUUID()}`;
   // Ningún padre existente puede ser un enlace que escape del destino.
   let padre=destinos[grupo];
   for(const n of resto.slice(0,-1)){padre=path.join(padre,n);try{const st=await fs.lstat(padre);if(st.isSymbolicLink() || !st.isDirectory())throw new Error('Destino inseguro.');}catch(err){if(err.code!=='ENOENT')throw err;await fs.mkdir(padre,{mode:0o700});}}
   await fs.mkdir(path.dirname(dest),{recursive:true,mode:0o700});
   const fd=await fs.open(temporal,'wx',0o600);let bytes=0;
   try{for(const b of e.partes){const x=descifrar(await almacen.get(b.obj),key,b.hash);let pos=0;while(pos<x.length){const {bytesWritten}=await fd.write(x,pos,x.length-pos);if(!bytesWritten)throw new Error('No se pudo escribir el respaldo.');pos+=bytesWritten;}bytes+=pos;}if(bytes!==e.bytes)throw new Error('Tamaño incorrecto.');}finally{await fd.close();}
   await fs.chmod(temporal,e.ruta.startsWith('hogar/')?(e.modo&0o100?0o700:0o600):e.modo&0o777);await fs.rename(temporal,dest);
   // Lo restaurado ya está en la nube: la primera copia después del redeploy no vuelve a subirlo.
   conocidos.set(e.ruta,{firma:firmaDe(await fs.stat(dest)),entrada:e});
  }
  for(const b of verificados)conocidos.set(b,true);
  // Si el disco quedó igual a la versión restaurada, la primera copia no publica una versión repetida.
  firmaAnterior=crypto.createHash('sha256').update(JSON.stringify({formato:1,entradas,pendientes:[]})).digest('hex');
  return true;
 }
 // Borra versiones viejas y los bloques que ya ninguna versión conservada usa. Va en la misma cola que
 // guardar(): nunca corre a la vez que una copia, así que no puede borrar un bloque recién subido.
 function limpiar() {
  return enCola(async()=>{
   if(!almacen.listar || !almacen.borrar)return null;
   const actual=await leerActual(),versiones=await almacen.listar('versiones');
   const quedan=versionesAConservar(versiones,{actual,...conservar});
   const usados=new Set();
   for(const v of quedan)for(const e of (await leerManifiesto(v)).entradas)for(const b of e.partes || [])usados.add(b.obj);
   // También lo que la próxima copia reutilizaría sin volver a subir (p. ej. tras una copia que falló al publicar).
   for(const x of conocidos.values())for(const b of x?.entrada?.partes || [])usados.add(b.obj);
   const viejas=versiones.filter(v=>!quedan.has(v));
   const bloques=(await almacen.listar('bloques')).filter(b=>/^bloques\/[a-f0-9]{64}$/.test(b) && !usados.has(b));
   for(let i=0;i<viejas.length;i+=500)await almacen.borrar(viejas.slice(i,i+500));
   for(let i=0;i<bloques.length;i+=500)await almacen.borrar(bloques.slice(i,i+500));
   for(const b of bloques)conocidos.delete(b);
   return {versionesBorradas:viejas.length,bloquesBorrados:bloques.length,versionesConservadas:quedan.size};
  });
 }
 return {guardar,restaurar,limpiar};
}
export function almacenLocal(carpeta) {
 const root=path.resolve(carpeta);
 return {async put(n,b){nombreSeguro(n);const f=path.join(root,n);await fs.mkdir(path.dirname(f),{recursive:true,mode:0o700});await fs.writeFile(f,b,{mode:0o600});},async get(n){nombreSeguro(n);return fs.readFile(path.join(root,n));},
  async listar(c){nombreSeguro(c);try{return (await fs.readdir(path.join(root,c))).map(n=>`${c}/${n}`);}catch(e){if(e.code==='ENOENT')return [];throw e;}},
  async borrar(ns){for(const n of ns){nombreSeguro(n);await fs.rm(path.join(root,n),{force:true});}}};
}
