// Exportación cifrada portátil: compatible con nube y Contabo. Las claves nunca se imprimen.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {crearEstado,almacenLocal} from './estado.mjs';
import {llave,supabase,descifrar,esperar} from './comun.mjs';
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
// Sube los datos de una instalación (la de la Mac) al Supabase de Kads, cifrados con la misma llave de Vercel.
// No sube .env, .git ni credenciales (estado.mjs las omite) y no cambia nada en la carpeta de origen.
// Necesita el motor apagado: toma el mismo turno que él, así nunca escriben los dos a la vez.
export async function importarNube({raiz,sb=supabase(),key=llave(),reemplazar=false,avisar=()=>{}}) {
 const root=path.resolve(raiz);if(!(await fs.stat(root)).isDirectory())throw new Error('Indica la carpeta de Kads (la que tiene temp, output y mis_archivos).');
 const [actual]=await sb.tabla('kads_motor_estado','id=eq.1&select=objeto');
 if(actual?.objeto && !reemplazar)throw new Error('La nube ya tiene datos de Kads. Si de verdad quieres reemplazarlos por los de esta carpeta, repite con --reemplazar (los anteriores quedan en el historial hasta la próxima poda).');
 const dueno=crypto.randomUUID(),cerca=await sb.rpc('kads_motor_arrendar',{p_dueno:dueno});
 if(cerca===null)throw new Error('El motor de Vercel está encendido. Apágalo (Daemons → motor → Scale → 0), espera un minuto y vuelve a intentar.');
 let perdido=false;const latido=setInterval(async()=>{try{const f=await sb.rpc('kads_motor_arrendar',{p_dueno:dueno});if(Number(f)!==Number(cerca))perdido=true;}catch{}},30000);
 try {
  let objeto,m;
  // soloCompleta: la nube sigue con su versión anterior hasta que TODO esté arriba; si algo falla a mitad no queda una parcial.
  const e=crearEstado({raiz:root,key,soloCompleta:true,almacen:{put:(n,b)=>sb.put('kads-motor',n,b),get:n=>sb.get('kads-motor',n)},publicar:async o=>{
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
  return {objeto,archivos:m.entradas.length,bytes:m.entradas.reduce((a,x)=>a+x.bytes,0)};
 }finally{clearInterval(latido);await sb.rpc('kads_motor_soltar',{p_dueno:dueno,p_cerca:cerca}).catch(()=>{});}
}
// Pide un dato sin mostrarlo en la pantalla ni dejarlo en el historial de la Terminal.
async function preguntarOculto(texto) {
 const readline=await import('node:readline');
 const rl=readline.createInterface({input:process.stdin,output:process.stdout,terminal:true});
 const escribir=rl._writeToOutput.bind(rl);let pregunta=true;
 rl._writeToOutput=t=>{if(pregunta){escribir(t);pregunta=false;}};
 return new Promise(r=>rl.question(texto,v=>{rl.close();process.stdout.write('\n');r(v.trim());}));
}
async function cli(){
 const [accion,raiz,destino,archivoLlave]=process.argv.slice(2);
 if(accion==='crear' && raiz && destino && archivoLlave){await respaldoLocal({raiz,destino,archivoLlave});console.log('Respaldo cifrado creado. Guarda la llave por separado.');}
 else if(accion==='restaurar' && raiz && destino && archivoLlave){await restaurarLocal({origen:raiz,destino,archivoLlave,hogar:process.env.KADS_HOME});console.log('Respaldo restaurado y verificado.');}
 else if(accion==='exportar-nube' && raiz){
  const sb=supabase(),key=llave(),[m]=await sb.tabla('kads_motor_estado','id=eq.1&select=objeto');if(!m)throw new Error('No hay respaldo en nube.');
  const tmp=path.resolve(raiz);try{if((await fs.readdir(tmp)).length)throw new Error('El destino debe estar vacío.');}catch(e){if(e.code!=='ENOENT')throw e;}await fs.mkdir(tmp,{recursive:true,mode:0o700});
  await crearEstado({raiz:tmp,hogar:process.env.KADS_HOME,key,almacen:{get:n=>sb.get('kads-motor',n)}}).restaurar(m.objeto);
  console.log('Estado de Supabase restaurado en la carpeta indicada. Detén el motor anterior antes de usarlo en Contabo.');
 }else if(accion==='importar-nube' && raiz){
  for(const [v,t] of [['KADS_SUPABASE_URL','Project URL de Supabase (Kads): '],['KADS_SUPABASE_SERVICE_ROLE','Clave secreta (service_role) de Supabase (Kads): '],['KADS_CIFRADO','KADS_CIFRADO (la misma de Vercel): ']])
   if(!process.env[v])process.env[v]=await preguntarOculto(t);
  const r=await importarNube({raiz,reemplazar:process.argv.includes('--reemplazar'),avisar:t=>console.log(t)});
  console.log(`Listo: ${r.archivos} archivos (${(r.bytes/1024**3).toFixed(2)} GB) quedaron en la nube. Enciende el motor (Scale → 1).`);
 }else throw new Error('Uso: crear <app> <respaldo> <llave nueva> | restaurar <respaldo> <destino vacío> <llave> | exportar-nube <destino vacío> | importar-nube <carpeta de Kads> [--reemplazar]');
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(e.message);process.exit(1);});
