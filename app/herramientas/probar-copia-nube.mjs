// grupos: rapido nube
// T15 (NUBE-010): copia comprobada en un disco y restauración sin internet. Todo simulado: almacén en memoria y, para el
// comando real, un servidor falso en 127.0.0.1. Nunca toca la red ni claves reales.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {cifrar,descifrar} from '../../deploy/nube/comun.mjs';
import {crearEstado} from '../../deploy/nube/estado.mjs';
import {copiarNube,restaurarCopia,importarNube} from '../../deploy/nube/respaldo.mjs';
const MB=1024*1024,key=crypto.randomBytes(32),RESPALDO=fileURLToPath(new URL('../../deploy/nube/respaldo.mjs',import.meta.url));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const temporal=()=>fs.mkdtemp(path.join(os.tmpdir(),'kads-copia-test-'));
const escribir=async(raiz,rel,datos)=>{const f=path.join(raiz,rel);await fs.mkdir(path.dirname(f),{recursive:true});await fs.writeFile(f,datos);};
async function foto(dir,rel='',out={}) {
 for(const n of (await fs.readdir(path.join(dir,rel))).sort()) {
  const r=rel?`${rel}/${n}`:n,st=await fs.lstat(path.join(dir,r));
  if(st.isDirectory())await foto(dir,r,out);else out[r]=sha(await fs.readFile(path.join(dir,r)));
 }
 return out;
}
// Nube simulada: almacén + tabla de estado + las llamadas a rpc.
function nuevaNube() {
 const objetos=new Map(),gets=new Map(),llamadas=[];
 const nube={objetos,gets,llamadas,vigente:null,falloGet:null,
  async tabla(){return nube.vigente?[{objeto:nube.vigente}]:[];},
  async get(b,n){gets.set(n,(gets.get(n)||0)+1);if(nube.falloGet)await nube.falloGet(n);const x=objetos.get(n);if(!x)throw Object.assign(new Error('Supabase no pudo completar el pedido (404).'),{status:404});return x;},
  async rpc(fn,a){llamadas.push([fn,a]);return true;}};
 nube.estado=()=>crearEstado({raiz:nube.raizTmp,key,almacen:{put:async(n,b)=>{objetos.set(n,Buffer.from(b));},get:async n=>objetos.get(n),listar:async c=>[...objetos.keys()].filter(n=>n.startsWith(c+'/')),borrar:async ns=>{for(const n of ns)objetos.delete(n);}},publicar:async o=>{nube.vigente=o;},registrar(){}});
 return nube;
}
// Sube la carpeta `raiz` a la nube simulada y deja su versión como vigente.
async function subir(nube,raiz) {nube.raizTmp=raiz;const e=nube.estado();await e.guardar();return e;}
const fechas=nube=>nube.llamadas.filter(l=>l[0]==='kads_motor_copia_externa');
const sinRed=async f=>{const antes=globalThis.fetch;globalThis.fetch=()=>{throw new Error('Se intentó usar internet');};try{return await f();}finally{globalThis.fetch=antes;}};
const ficheros=async d=>(await fs.readdir(d,{recursive:true}));

test('la copia y su restauración quedan idénticas archivo por archivo, sin internet, y el disco guarda todo cifrado',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'app'),disco=path.join(tmp,'disco'),rest=path.join(tmp,'rest'),R=crypto.randomBytes(9*MB);
 await escribir(raiz,'temp/anuncio-secreto/guion.json','{"texto":"FRASE-PRIVADA-123"}');await escribir(raiz,'output/video.mp4',R);await escribir(raiz,'mis_archivos/preferencias.md','prefs');await escribir(raiz,'mis_archivos/otra/copia.bin',R);await escribir(raiz,'temp/vacio.txt','');
 const nube=nuevaNube();await subir(nube,raiz);
 const avisos=[];const r=await copiarNube({destino:disco,sb:nube,key,avisar:t=>avisos.push(t)});
 assert.equal(r.archivos,5);assert.equal(r.bytes,9*MB*2+Buffer.byteLength('{"texto":"FRASE-PRIVADA-123"}')+5);assert.equal(r.incompleta,false);
 assert.equal(fechas(nube).length,1,'la fecha se anota una sola vez');assert.equal(nube.llamadas.at(-1)[0],'kads_motor_copia_externa');
 const info=JSON.parse(await fs.readFile(path.join(disco,'copia.json'),'utf8'));assert.equal(info.objeto,nube.vigente);assert.equal(info.archivos,5);
 for(const n of await ficheros(disco)){const f=path.join(disco,n);if((await fs.stat(f)).isFile() && n!=='copia.json')assert(!(await fs.readFile(f)).includes('FRASE-PRIVADA-123'),'el disco no debe tener datos en claro');}
 assert(!JSON.stringify(info).includes(key.toString('hex')));
 // Restaurar con internet cortado y sin nube.
 const rr=await sinRed(()=>restaurarCopia({origen:disco,destino:rest,key}));
 assert.equal(rr.archivos,5);assert.deepEqual(await foto(rest),await foto(raiz));
 assert(!Object.keys(await foto(rest)).some(n=>n.includes('.kads-restaurando-')));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('una segunda copia baja solo lo nuevo y quita lo que ya no se usa; un bloque roto en el disco se vuelve a bajar',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'app'),disco=path.join(tmp,'disco'),R=crypto.randomBytes(9*MB);
 await escribir(raiz,'output/video.mp4',R);await escribir(raiz,'temp/nota.txt','uno');
 const nube=nuevaNube();await subir(nube,raiz);
 const a=await copiarNube({destino:disco,sb:nube,key});assert.equal(a.bloquesBajados,a.bloques);assert.equal(a.bloquesReutilizados,0);
 const viejaVersion=nube.vigente;
 await escribir(raiz,'temp/nota.txt','dos distinto');await escribir(raiz,'temp/nuevo.txt','nuevo');
 const e=await subir(nube,raiz);assert.notEqual(nube.vigente,viejaVersion);
 nube.gets.clear();
 const b=await copiarNube({destino:disco,sb:nube,key});
 const bajados=[...nube.gets.keys()].filter(n=>n.startsWith('bloques/'));
 assert.equal(bajados.length,2,'solo la nota nueva y el archivo nuevo');assert.equal(b.bloquesBajados,2);assert.equal(b.bloquesReutilizados,2);
 assert.equal(bajados.includes(`bloques/${sha(R.subarray(0,8*MB))}`),false,'el video grande no se baja otra vez');
 assert((await fs.readdir(path.join(disco,'versiones'))).length===1 && !(await fs.readdir(path.join(disco,'versiones'))).includes(path.basename(viejaVersion)),'la versión anterior se quita');
 assert.equal(fechas(nube).length,2);
 // Un bloque roto en el disco no se confía: se reemplaza por el de la nube.
 const bloque=path.join(disco,'bloques',sha(R.subarray(0,8*MB)));await fs.writeFile(bloque,Buffer.from('roto'));
 nube.gets.clear();const c=await copiarNube({destino:disco,sb:nube,key});assert.equal(c.bloquesBajados,1);assert.equal(nube.gets.get(`bloques/${sha(R.subarray(0,8*MB))}`),1);
 // Tercera pasada sin cambios: no baja ningún bloque.
 nube.gets.clear();const d=await copiarNube({destino:disco,sb:nube,key});assert.equal(d.bloquesBajados,0);assert.equal([...nube.gets.keys()].filter(n=>n.startsWith('bloques/')).length,0);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('bloque dañado, bloque faltante o llave mala: error, sin fecha y sin copia nueva',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'app');await escribir(raiz,'temp/a.txt','aaa');await escribir(raiz,'temp/b.txt','bbb');
 const nube=nuevaNube();await subir(nube,raiz);
 const bloques=[...nube.objetos.keys()].filter(n=>n.startsWith('bloques/'));assert.equal(bloques.length,2);
 const caso=async(nombre,mover,patron,k=key)=>{
  const disco=path.join(tmp,nombre),antes=nube.llamadas.length,guardado=new Map(nube.objetos);mover();
  await assert.rejects(copiarNube({destino:disco,sb:nube,key:k}),patron,nombre);
  assert.equal(fechas(nube).length,0,`${nombre}: no debe anotar fecha`);assert.equal(nube.llamadas.length,antes);
  assert(!(await ficheros(disco)).includes('copia.json'),`${nombre}: no debe haber copia.json`);
  nube.objetos.clear();for(const [n,v] of guardado)nube.objetos.set(n,v);
 };
 await caso('danado',()=>{const x=Buffer.from(nube.objetos.get(bloques[0]));x[x.length-1]^=0xff;nube.objetos.set(bloques[0],x);},/dañado/);
 await caso('faltante',()=>nube.objetos.delete(bloques[1]),/No pude bajar todo.*404/);
 await caso('llave',()=>{},/llave.*no abre/i,crypto.randomBytes(32));
 await caso('version-rota',()=>nube.objetos.set(nube.vigente,Buffer.from('basura-basura-basura-basura-basura')),/llave.*no abre|dañado/i);
 // Y la restauración con un bloque dañado o llave mala deja el destino intacto.
 const disco=path.join(tmp,'bien');await copiarNube({destino:disco,sb:nube,key});
 await assert.rejects(restaurarCopia({origen:disco,destino:path.join(tmp,'r1'),key:crypto.randomBytes(32)}),/llave.*no abre/i);
 await fs.writeFile(path.join(disco,bloques[0]),Buffer.from('roto'));
 await assert.rejects(restaurarCopia({origen:disco,destino:path.join(tmp,'r2'),key}),/falta o está dañado/);
 assert.deepEqual((await fs.readdir(path.join(tmp,'r2'))).filter(n=>!n.startsWith('.kads-restaurando-')),[]);
 await fs.rm(path.join(disco,bloques[0]));
 await assert.rejects(restaurarCopia({origen:disco,destino:path.join(tmp,'r3'),key}),/falta o está dañado/);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('si la poda borra un bloque a mitad, se reintenta con la versión nueva; si la versión sigue igual, falla',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'app'),disco=path.join(tmp,'disco');
 await escribir(raiz,'temp/a.txt','aaa');await escribir(raiz,'temp/b.txt','bbb');
 const nube=nuevaNube();await subir(nube,raiz);const vieja=nube.vigente,viejos=new Map(nube.objetos);
 await escribir(raiz,'temp/b.txt','bbb nueva');await escribir(raiz,'temp/c.txt','ccc');await subir(nube,raiz);const nueva=nube.vigente;
 // El pedido empieza leyendo la versión vieja; justo antes del primer bloque llega la poda y la nube ya apunta a la nueva.
 nube.vigente=vieja;for(const [n,v] of viejos)nube.objetos.set(n,v);let podado=false;
 const usadosNueva=new Set(JSON.parse(descifrar(nube.objetos.get(nueva),key,'manifiesto')).entradas.flatMap(e=>e.partes.map(p=>p.obj)));
 nube.falloGet=async n=>{if(!podado && n.startsWith('bloques/')){podado=true;for(const x of [...nube.objetos.keys()])if(viejos.has(x) && !usadosNueva.has(x))nube.objetos.delete(x);nube.vigente=nueva;}};
 const avisos=[];const r=await copiarNube({destino:disco,sb:nube,key,avisar:t=>avisos.push(t)});
 assert.equal(r.objeto,nueva);assert(avisos.some(t=>/versión más nueva/.test(t)));
 const rest=path.join(tmp,'rest');await restaurarCopia({origen:disco,destino:rest,key});assert.deepEqual(await foto(rest),await foto(raiz));
 // Mismo caso, pero la versión NO cambia: de verdad falta un bloque.
 const nube2=nuevaNube();await subir(nube2,raiz);const b=[...nube2.objetos.keys()].find(n=>n.startsWith('bloques/'));
 nube2.falloGet=async n=>{if(n===b)nube2.objetos.delete(b);};
 await assert.rejects(copiarNube({destino:path.join(tmp,'d2'),sb:nube2,key}),/No pude bajar/);assert.equal(fechas(nube2).length,0);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('disco lleno, carpeta con otra cosa, carpeta dentro de la app y versión incompleta: sin fecha y sin tocar nada',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'app');await escribir(raiz,'temp/a.txt','aaa');
 const nube=nuevaNube();await subir(nube,raiz);
 // Poco espacio (sin llenar el disco de verdad).
 await assert.rejects(copiarNube({destino:path.join(tmp,'d1'),sb:nube,key,libre:async()=>1024}),/No hay espacio.*MB/);
 // Se llena a mitad de escribir.
 const llena={put:async()=>{throw Object.assign(new Error('ENOSPC: no space left on device'),{code:'ENOSPC'});},get:async()=>{throw Object.assign(new Error('x'),{code:'ENOENT'});},listar:async()=>[],borrar:async()=>{}};
 await assert.rejects(copiarNube({destino:path.join(tmp,'d2'),sb:nube,key,disco:llena}),/disco de la copia se llenó/);
 // Carpeta con otra cosa.
 const otra=path.join(tmp,'otra');await escribir(otra,'fotos/mama.jpg','no tocar');
 await assert.rejects(copiarNube({destino:otra,sb:nube,key}),/otras cosas.*No toqué nada/);assert.deepEqual(await fs.readdir(otra),['fotos']);
 await assert.rejects(copiarNube({destino:path.join(otra,'fotos/mama.jpg'),sb:nube,key}),/archivo, no una carpeta|otras cosas|ENOTDIR/);
 // Dentro de la app.
 await assert.rejects(copiarNube({destino:path.resolve(fileURLToPath(import.meta.url),'../../../temp/copia-prueba'),sb:nube,key}),/fuera de la carpeta de la app/);
 // Restaurar sobre una carpeta con archivos.
 await escribir(path.join(tmp,'ocupada'),'x.txt','x');const bien=path.join(tmp,'bien');await copiarNube({destino:bien,sb:nube,key});
 await assert.rejects(restaurarCopia({origen:bien,destino:path.join(tmp,'ocupada'),key}),/ya tiene archivos/);assert.deepEqual(await fs.readdir(path.join(tmp,'ocupada')),['x.txt']);
 await assert.rejects(restaurarCopia({origen:otra,destino:path.join(tmp,'z'),key}),/no parece una copia/);
 // Versión incompleta: se baja pero no cuenta.
 const m=JSON.parse(descifrar(nube.objetos.get(nube.vigente),key,'manifiesto'));m.pendientes=['temp/grande.mp4','temp/otro.mp4'];
 const inc=`versiones/${Date.now()+5}-${crypto.randomUUID()}.kads`;nube.objetos.set(inc,cifrar(Buffer.from(JSON.stringify(m)),key,'manifiesto'));nube.vigente=inc;
 const antes=fechas(nube).length;
 await assert.rejects(copiarNube({destino:path.join(tmp,'inc'),sb:nube,key}),e=>/incompleta: faltaban 2 archivos grandes/.test(e.message) && e.resultado.incompleta===true);
 assert.equal(fechas(nube).length,antes);assert(!(await ficheros(path.join(tmp,'inc'))).includes('copia.json'));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('importarNube anota el peso con kads_motor_medir antes de soltar el turno, y un fallo al anotar no tira la importación',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'app');await escribir(raiz,'temp/a.txt','12345');await escribir(raiz,'mis_archivos/b.txt','1234567');
 const objetos=new Map(),orden=[];let estado=null,medirFalla=false;const avisos=[];
 const sb={tabla:async()=>estado?[{objeto:estado}]:[],get:async(b,n)=>objetos.get(n),put:async(b,n,x)=>{objetos.set(n,Buffer.from(x));},
  rpc:async(fn,a)=>{orden.push(fn);if(fn==='kads_motor_arrendar')return 1;if(fn==='kads_motor_guardar'){estado=a.p_objeto;return true;}
   if(fn==='kads_motor_medir'){if(medirFalla)throw new Error('caído');assert.equal(a.p_bytes,12);assert.equal(a.p_cerca,1);return true;}return true;}};
 const r=await importarNube({raiz,sb,key,avisar:t=>avisos.push(t)});
 assert.equal(r.bytes,12);assert.deepEqual(orden.filter(f=>f!=='kads_motor_arrendar'),['kads_motor_guardar','kads_motor_medir','kads_motor_soltar']);
 medirFalla=true;orden.length=0;const r2=await importarNube({raiz,sb,key,reemplazar:true,avisar:t=>avisos.push(t)});
 assert.equal(r2.archivos,2);assert(avisos.some(t=>/no pude anotar su tamaño/.test(t)));assert.equal(orden.at(-1),'kads_motor_soltar');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

// El comando real, contra un servidor falso en 127.0.0.1: códigos de salida y que ninguna clave salga en pantalla.
function correr(args,env){
 return new Promise(res=>{const p=spawn(process.execPath,[RESPALDO,...args],{env:{PATH:process.env.PATH,HOME:os.tmpdir(),...env},stdio:['ignore','pipe','pipe']});let o='';p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>o+=d);p.on('close',c=>res({codigo:c,salida:o}));});
}
test('el comando copiar-nube y restaurar-copia: sale 0 al terminar, 1 si falla, restaura sin internet y no imprime ninguna clave',async()=>{
 const tmp=await temporal(),SECRETO='sb-secreto-'+crypto.randomBytes(12).toString('hex');
 const raiz=path.join(tmp,'app');await escribir(raiz,'temp/a.txt','aaa');await escribir(raiz,'output/v.bin',crypto.randomBytes(2*MB));
 const nube=nuevaNube();await subir(nube,raiz);let fechasHttp=0,rota=false;
 const srv=http.createServer((q,s)=>{
  if(q.headers.authorization!==`Bearer ${SECRETO}`){s.statusCode=401;return s.end('{}');}
  const u=decodeURIComponent(q.url);
  if(u.startsWith('/rest/v1/kads_motor_estado')){s.setHeader('content-type','application/json');return s.end(JSON.stringify([{objeto:nube.vigente}]));}
  if(u.startsWith('/rest/v1/rpc/kads_motor_copia_externa')){q.resume();fechasHttp++;s.setHeader('content-type','application/json');return s.end('true');}
  const m=/^\/storage\/v1\/object\/authenticated\/kads-motor\/(.+)$/.exec(u);const x=m&&nube.objetos.get(m[1]);
  if(!x || (rota && m[1].startsWith('bloques/'))){s.statusCode=404;return s.end('{}');}s.end(x);
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const env={KADS_SUPABASE_URL:`http://127.0.0.1:${srv.address().port}`,KADS_SUPABASE_SERVICE_ROLE:SECRETO,KADS_CIFRADO:key.toString('hex')};
 try{
  const disco=path.join(tmp,'disco');
  const a=await correr(['copiar-nube',disco],env);assert.equal(a.codigo,0,a.salida);assert.equal(fechasHttp,1);
  assert(/2 archivos|3 archivos/.test(a.salida) && /GB/.test(a.salida) && /Versión completa/.test(a.salida) && /Ya puedes expulsar el disco/.test(a.salida),a.salida);
  const b=await correr(['copiar-nube',disco],env);assert.equal(b.codigo,0,b.salida);assert(/Bajé 0 bloques nuevos/.test(b.salida),b.salida);
  // Fallos con la nube encendida: llave mala y bloques que no se pueden bajar salen con 1 y sin fecha nueva.
  const malo=await correr(['copiar-nube',path.join(tmp,'d3')],{...env,KADS_CIFRADO:crypto.randomBytes(32).toString('hex')});
  assert.equal(malo.codigo,1);assert(/llave.*no abre/i.test(malo.salida),malo.salida);
  rota=true;const sinBloques=await correr(['copiar-nube',path.join(tmp,'d4')],env);rota=false;
  assert.equal(sinBloques.codigo,1);assert(/No pude bajar todo/.test(sinBloques.salida),sinBloques.salida);
  assert.equal(fechasHttp,2,'ningún fallo anotó fecha');
  // Restaura con la nube apagada: sin URL ni clave de Supabase, solo la llave de cifrado.
  srv.close();
  const rest=path.join(tmp,'rest'),c=await correr(['restaurar-copia',disco,rest],{KADS_CIFRADO:env.KADS_CIFRADO});
  assert.equal(c.codigo,0,c.salida);assert.deepEqual(await foto(rest),await foto(raiz));
  const ajena=path.join(tmp,'ajena');await escribir(ajena,'x.txt','x');const d=await correr(['copiar-nube',ajena],{KADS_CIFRADO:env.KADS_CIFRADO,KADS_SUPABASE_URL:'http://127.0.0.1:1',KADS_SUPABASE_SERVICE_ROLE:SECRETO});assert.equal(d.codigo,1);assert(/otras cosas/.test(d.salida));
  for(const t of [a,b,c,d,malo,sinBloques])for(const secreto of [SECRETO,env.KADS_CIFRADO,env.KADS_CIFRADO.slice(0,20)])assert(!t.salida.includes(secreto),'la salida no debe traer claves');
 }finally{srv.close();await fs.rm(tmp,{recursive:true,force:true});}
});

// ---- Cierre de la revisión de T15 ----
const UUID=()=>crypto.randomUUID();
const bloquesDe=nube=>[...nube.objetos.keys()].filter(n=>n.startsWith('bloques/'));
async function nubeCon(tmp,archivos) {
 const raiz=path.join(tmp,'app');for(const [r,d] of Object.entries(archivos))await escribir(raiz,r,d);
 const nube=nuevaNube();await subir(nube,raiz);return {nube,raiz};
}
test('un primer intento cortado se puede repetir en la misma carpeta y reutiliza lo bajado; las carpetas ajenas se siguen rechazando',async()=>{
 const tmp=await temporal();try{
 const {nube,raiz}=await nubeCon(tmp,{'temp/a.txt':'aaa','temp/b.txt':'bbb','temp/c.txt':'ccc'});
 const bl=bloquesDe(nube),malo=bl[1];
 // 1) Red cortada en un bloque.
 const d1=path.join(tmp,'d1');nube.falloGet=async n=>{if(n===malo)throw new Error('red caída');};
 await assert.rejects(copiarNube({destino:d1,sb:nube,key}),/No pude bajar/);
 assert(!(await ficheros(d1)).includes('copia.json'));assert((await fs.readdir(path.join(d1,'bloques'))).length>=1);
 nube.falloGet=null;nube.gets.clear();
 const r=await copiarNube({destino:d1,sb:nube,key});
 assert.equal(r.bloquesBajados,1);assert.equal(r.bloquesReutilizados,2);assert.deepEqual([...nube.gets.keys()].filter(n=>n.startsWith('bloques/')),[malo]);
 assert.deepEqual(await foto(await (async()=>{const d=path.join(tmp,'r1');await restaurarCopia({origen:d1,destino:d,key});return d;})()),await foto(raiz));
 // 2) Disco lleno a mitad: queda lo escrito y se puede repetir.
 const d2=path.join(tmp,'d2');let n=0;const real=(await import('../../deploy/nube/estado.mjs')).almacenLocal(d2);
 const llena={...real,put:async(x,b)=>{if(x.startsWith('bloques/') && ++n===2)throw Object.assign(new Error('ENOSPC'),{code:'ENOSPC'});return real.put(x,b);}};
 await assert.rejects(copiarNube({destino:d2,sb:nube,key,disco:llena}),/se llenó/);
 const ok2=await copiarNube({destino:d2,sb:nube,key});assert(ok2.bloquesReutilizados>=1);
 // 3) Versión incompleta: se baja y se repite cuando ya está completa.
 const d3=path.join(tmp,'d3'),completa=nube.vigente,m=JSON.parse(descifrar(nube.objetos.get(completa),key,'manifiesto'));
 const inc=`versiones/${Date.now()+9}-${UUID()}.kads`;nube.objetos.set(inc,cifrar(Buffer.from(JSON.stringify({...m,pendientes:['x']})),key,'manifiesto'));nube.vigente=inc;
 await assert.rejects(copiarNube({destino:d3,sb:nube,key}),/incompleta/);assert(!(await ficheros(d3)).includes('copia.json'));
 nube.vigente=completa;nube.gets.clear();const ok3=await copiarNube({destino:d3,sb:nube,key});assert.equal(ok3.bloquesBajados,0);assert.equal(ok3.bloquesReutilizados,3);
 // 4) Llave mala: no deja nada raro y se repite con la buena.
 const d4=path.join(tmp,'d4');await assert.rejects(copiarNube({destino:d4,sb:nube,key:crypto.randomBytes(32)}),/llave/);await copiarNube({destino:d4,sb:nube,key});
 // Ajenas: nunca se aceptan aunque haya bloques/.
 const aj=path.join(tmp,'aj');await escribir(aj,'bloques/'+'a'.repeat(64),'x');await escribir(aj,'fotos/mama.jpg','no');
 await assert.rejects(copiarNube({destino:aj,sb:nube,key}),/otras cosas/);
 const aj2=path.join(tmp,'aj2');await escribir(aj2,'versiones/mis-notas.txt','no');
 await assert.rejects(copiarNube({destino:aj2,sb:nube,key}),/otras cosas/);
 const aj3=path.join(tmp,'aj3');await escribir(aj3,'bloques/mis-fotos.jpg','no');
 await assert.rejects(copiarNube({destino:aj3,sb:nube,key}),/otras cosas/);
 const aj4=path.join(tmp,'aj4');await escribir(aj4,'versiones/subcarpeta/x','no');
 await assert.rejects(copiarNube({destino:aj4,sb:nube,key}),/otras cosas/);
 assert.deepEqual(await fs.readdir(aj),['bloques','fotos']);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('todo se sincroniza al disco antes de comprobar y antes de borrar lo anterior; sin sincronizar carpetas, sigue sin fallar',async()=>{
 const tmp=await temporal();try{
 const {nube}=await nubeCon(tmp,{'temp/a.txt':'aaa','temp/b.txt':'bbb'});
 const disco=path.join(tmp,'disco');await copiarNube({destino:disco,sb:nube,key});
 await escribir(nube.raizTmp,'temp/c.txt','ccc');await subir(nube,nube.raizTmp);
 for(const sinDirs of [false,true]) {
  const log=[],abrir=fs.open,renombrar=fs.rename,quitar=fs.rm,leer=fs.readFile;
  fs.open=async(p,...a)=>{const h=await abrir.call(fs,p,...a),esDir=(await fs.stat(p)).isDirectory(),s=h.sync.bind(h);
   h.sync=async()=>{if(esDir && sinDirs)throw Object.assign(new Error('no soportado'),{code:'EINVAL'});log.push(['sync',String(p),esDir]);return s();};return h;};
  fs.rename=async(a,b)=>{log.push(['rename',String(a),String(b)]);return renombrar.call(fs,a,b);};
  fs.rm=async(p,...a)=>{log.push(['rm',String(p)]);return quitar.call(fs,p,...a);};
  fs.readFile=async(p,...a)=>{log.push(['read',String(p)]);return leer.call(fs,p,...a);};
  let r;try{r=await copiarNube({destino:disco,sb:nube,key});}finally{fs.open=abrir;fs.rename=renombrar;fs.rm=quitar;fs.readFile=leer;}
  const renombres=log.map((x,i)=>[x,i]).filter(([x])=>x[0]==='rename');
  assert(renombres.length>=3,'bloque, versión y copia.json');
  for(const [x,i] of renombres){
   assert(log.slice(0,i).some(y=>y[0]==='sync' && !y[2] && y[1]===x[1]),`el archivo ${path.basename(x[2])} se sincroniza antes de renombrarlo`);
   if(!sinDirs)assert(log.slice(i).some(y=>y[0]==='sync' && y[2] && y[1]===path.dirname(x[2])),`la carpeta de ${path.basename(x[2])} se sincroniza después`);
  }
  const ultimoRename=Math.max(...renombres.map(([,i])=>i)),primerBorrado=log.findIndex(x=>x[0]==='rm'&&!x[1].endsWith('.tmp'));
  assert(r.liberados>=1 && primerBorrado>ultimoRename,'solo se borra lo anterior cuando todo está en el disco');
  const ultimoDato=Math.max(...renombres.filter(([x])=>!x[2].endsWith('copia.json')).map(([,i])=>i));
  assert(log.slice(ultimoDato).some(x=>x[0]==='read' && /bloques/.test(x[1])),'la comprobación lee del disco después de escribir todo');
  assert(log.slice(ultimoDato).some(x=>x[0]==='sync' && !x[2] && /copia\.json/.test(x[1])),'copia.json también se sincroniza');
  // La siguiente vuelta repite con otra versión nueva.
  await escribir(nube.raizTmp,'temp/d.txt','ddd'+sinDirs);await subir(nube,nube.raizTmp);
 }
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('el borrado solo toca versiones y bloques de Kads; nunca carpetas ni archivos ajenos, y si algo no se borra lo avisa',async()=>{
 const tmp=await temporal();try{
 const {nube,raiz}=await nubeCon(tmp,{'temp/a.txt':'aaa'});
 const disco=path.join(tmp,'disco');await copiarNube({destino:disco,sb:nube,key});
 const vieja=`${Date.now()-5000}-${UUID()}.kads`,carpeta=`${Date.now()-9000}-${UUID()}.kads`;
 await escribir(disco,`versiones/${vieja}`,'vieja');await escribir(disco,`versiones/${carpeta}/dentro.txt`,'no borrar');
 await escribir(disco,'versiones/mis-notas.kads','mias');await escribir(disco,'versiones/subcarpeta/x.txt','x');await escribir(disco,'bloques/mis-fotos.jpg','foto');await escribir(disco,'bloques/subcarpeta/y','y');
 await escribir(raiz,'temp/b.txt','bbb');await subir(nube,raiz);
 const avisos=[],r=await copiarNube({destino:disco,sb:nube,key,avisar:t=>avisos.push(t)});
 await assert.rejects(fs.access(path.join(disco,'versiones',vieja)));
 for(const f of [`versiones/${carpeta}/dentro.txt`,'versiones/mis-notas.kads','versiones/subcarpeta/x.txt','bloques/mis-fotos.jpg','bloques/subcarpeta/y'])assert.equal(await fs.readFile(path.join(disco,f),'utf8').then(()=>true),true,f);
 assert.deepEqual(r.noBorrados,[`versiones/${carpeta}`]);assert(avisos.some(t=>/No pude borrar/.test(t)&&t.includes(carpeta)),avisos.join('|'));
 // Un fallo real al borrar también se avisa y no tira la copia.
 const real=(await import('../../deploy/nube/estado.mjs')).almacenLocal(disco);await escribir(disco,`versiones/${Date.now()-4000}-${UUID()}.kads`,'otra vieja');
 await escribir(raiz,'temp/e.txt','e');await subir(nube,raiz);
 const av2=[],r2=await copiarNube({destino:disco,sb:nube,key,disco:{...real,borrar:async()=>{throw new Error('solo lectura');}},avisar:t=>av2.push(t)});
 assert(r2.noBorrados.length>=1 && av2.some(t=>/No pude borrar/.test(t)));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('disco desconectado: no crea la ruta si falta el padre; avisa si la copia queda en el mismo disco que la app',async()=>{
 const tmp=await temporal();try{
 const {nube}=await nubeCon(tmp,{'temp/a.txt':'aaa'});
 const falso=path.join(tmp,'Volumes-no-existe','MiDisco','copia');
 await assert.rejects(copiarNube({destino:falso,sb:nube,key}),/conectado|no existe/i);
 await assert.rejects(fs.access(path.join(tmp,'Volumes-no-existe')));assert.equal(nube.llamadas.length,0);
 const dev=(await fs.stat(tmp)).dev;
 let av=[];await copiarNube({destino:path.join(tmp,'mismo'),sb:nube,key,devApp:dev,avisar:t=>av.push(t)});
 assert(av.some(t=>/mismo disco que la app/.test(t)),av.join('|'));
 av=[];await copiarNube({destino:path.join(tmp,'otro'),sb:nube,key,devApp:dev+1,avisar:t=>av.push(t)});
 assert(!av.some(t=>/mismo disco que la app/.test(t)));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('una versión que no se podría restaurar no se declara lista: las rutas se validan como al restaurar',async()=>{
 const tmp=await temporal();try{
 const {nube}=await nubeCon(tmp,{'temp/a.txt':'aaa','temp/b.txt':'bbb'});
 const buena=nube.vigente,m=JSON.parse(descifrar(nube.objetos.get(buena),key,'manifiesto'));
 const probar=async(nombre,cambiar,patron)=>{
  const x=JSON.parse(JSON.stringify(m));cambiar(x);const v=`versiones/${Date.now()+20}-${UUID()}.kads`;nube.objetos.set(v,cifrar(Buffer.from(JSON.stringify(x)),key,'manifiesto'));nube.vigente=v;
  const d=path.join(tmp,nombre);await assert.rejects(copiarNube({destino:d,sb:nube,key}),patron,nombre);
  assert.equal(fechas(nube).length,0,nombre);assert(!(await ficheros(d)).includes('copia.json'),nombre);
 };
 const re=/no se podría restaurar/;
 await probar('sube',x=>{x.entradas[0].ruta='raiz/../../etc/x';},re);
 await probar('absoluta',x=>{x.entradas[0].ruta='/raiz/temp/a.txt';},re);
 await probar('grupo',x=>{x.entradas[0].ruta='otro/temp/a.txt';},re);
 await probar('fuera',x=>{x.entradas[0].ruta='raiz/fuera/a.txt';},re);
 await probar('duplicada',x=>{x.entradas[1].ruta=x.entradas[0].ruta;},re);
 await probar('hogar',x=>{x.entradas[0].ruta='hogar/Documentos/x';},re);
 // Lo que la restauración ignora (secretos, rutas de versiones anteriores) no estorba.
 nube.vigente=`versiones/${Date.now()+30}-${UUID()}.kads`;const y=JSON.parse(JSON.stringify(m));y.entradas[0].ruta='raiz/temp/.env';y.entradas[1].ruta='raiz/.git/config';
 nube.objetos.set(nube.vigente,cifrar(Buffer.from(JSON.stringify(y)),key,'manifiesto'));
 const r=await copiarNube({destino:path.join(tmp,'ok'),sb:nube,key});assert.equal(r.archivos,2);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('se limpian los temporales viejos de copia.json y no queda código sin usar',async()=>{
 const tmp=await temporal();try{
 const {nube}=await nubeCon(tmp,{'temp/a.txt':'aaa'});const disco=path.join(tmp,'disco');await copiarNube({destino:disco,sb:nube,key});
 const t1=`copia.json.${UUID()}.tmp`,t2=`bloques/${'b'.repeat(64)}.${UUID()}.tmp`;await escribir(disco,t1,'a medias');await escribir(disco,t2,'a medias');await escribir(disco,'copia.json.mio.txt','mio');
 await copiarNube({destino:disco,sb:nube,key});
 await assert.rejects(fs.access(path.join(disco,t1)));await assert.rejects(fs.access(path.join(disco,t2)));assert.equal(await fs.readFile(path.join(disco,'copia.json.mio.txt'),'utf8'),'mio');
 // Un primer intento cortado que dejó temporales también se puede repetir.
 const d2=path.join(tmp,'d2');await escribir(d2,t2,'a medias');await copiarNube({destino:d2,sb:nube,key});
 assert(!/async function existe/.test(await fs.readFile(RESPALDO,'utf8')));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
