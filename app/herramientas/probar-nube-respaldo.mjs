// grupos: rapido nube
// T11 (NUBE-004 y la parte de respaldo de NUBE-005): restaurar bajando cada bloque una vez y sin tocar los datos hasta
// que todo llegó bien; respaldar primero lo liviano (menos de 1 MB) y subir lo grande aparte. Sin red: almacén en memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {cifrar,descifrar} from '../../deploy/nube/comun.mjs';
import {crearEstado,medirDatos} from '../../deploy/nube/estado.mjs';
import {respaldoLocal,restaurarLocal,importarNube,armarSeleccion,pesarImportacion} from '../../deploy/nube/respaldo.mjs';
const MB=1024*1024,key=crypto.randomBytes(32);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const temporal=()=>fs.mkdtemp(path.join(os.tmpdir(),'kads-respaldo-test-'));
const puerta=()=>{let abrir;const p=new Promise(r=>{abrir=r;});return {p,abrir};};
const esperarUnPoco=ms=>new Promise(r=>setTimeout(r,ms));
// Almacén simulado: cuenta cada descarga por nombre y deja enganchar pausas o fallos.
function nuevoAlmacen({alPoner,alBajar,alBorrar}={}) {
 const objetos=new Map(),gets=new Map(),puts=[];
 return {objetos,gets,puts,
  async put(n,b){puts.push(n);if(alPoner)await alPoner(n,b);objetos.set(n,Buffer.from(b));},
  async get(n){gets.set(n,(gets.get(n)||0)+1);if(alBajar)await alBajar(n);const b=objetos.get(n);if(!b)throw new Error('No existe');return b;},
  async listar(c){return [...objetos.keys()].filter(n=>n.startsWith(c+'/'));},
  async borrar(ns){if(alBorrar)await alBorrar(ns);for(const n of ns)objetos.delete(n);}};
}
const manifiesto=(almacen,obj,k=key)=>JSON.parse(descifrar(almacen.objetos.get(obj),k,'manifiesto'));
const escribir=async(raiz,rel,datos)=>{const f=path.join(raiz,rel);await fs.mkdir(path.dirname(f),{recursive:true});await fs.writeFile(f,datos);};
// Foto de una carpeta: ruta → huella del contenido. Sirve para comprobar que nada cambió.
async function foto(dir,rel='',out={}) {
 for(const n of (await fs.readdir(path.join(dir,rel))).sort()) {
  const r=rel?`${rel}/${n}`:n,st=await fs.lstat(path.join(dir,r));
  if(st.isDirectory())await foto(dir,r,out);else out[r]=sha(await fs.readFile(path.join(dir,r)));
 }
 return out;
}
const sinRestos=f=>Object.keys(f).every(n=>!n.includes('.kads-restaurando-'));
async function restaurarEn(almacen,version,k=key) {
 const d=await temporal();const e=crearEstado({raiz:d,key:k,almacen,registrar(){}});await e.restaurar(version);return d;
}

test('restaurar baja cada bloque una sola vez, aunque dos archivos lo compartan, y lo cuenta sin nombres de archivos',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),dest=path.join(tmp,'b'),R=crypto.randomBytes(9*MB);
 await escribir(raiz,'temp/secreto-cliente.bin',R);await escribir(raiz,'output/copia-final.bin',R);await escribir(raiz,'temp/pequeno.txt','hola');
 const almacen=nuevoAlmacen();let version;
 await crearEstado({raiz,key,almacen,publicar:async o=>{version=o;},registrar(){}}).guardar();
 const bloques=[...almacen.objetos.keys()].filter(n=>n.startsWith('bloques/'));assert.equal(bloques.length,3);
 almacen.gets.clear();
 const lineas=[],e=crearEstado({raiz:dest,key,almacen,registrar:t=>lineas.push(t)});
 const r=await e.restaurar(version);
 for(const b of bloques)assert.equal(almacen.gets.get(b),1,`el bloque ${b.slice(0,15)} debía bajar una vez`);
 assert.equal(almacen.gets.get(version),1);
 assert.deepEqual(await fs.readFile(path.join(dest,'temp/secreto-cliente.bin')),R);assert.deepEqual(await fs.readFile(path.join(dest,'output/copia-final.bin')),R);
 // 8 MB + 1 MB + 4 bytes, más 28 bytes de cifrado por bloque.
 assert.equal(r.bytesBajados,9*MB+4+3*28);assert.equal(r.bloquesBajados,3);assert.equal(r.espacioExtraBytes,18*MB+4);
 assert.equal(typeof r.segundos,'number');assert.equal(r.gbBajados,Math.round(r.bytesBajados/1024**3*1000)/1000);
 assert.equal(lineas.length,1);assert(/GB bajados en .* s/.test(lineas[0]));
 for(const t of [lineas[0],JSON.stringify(r)])assert(!/secreto-cliente|copia-final|pequeno|temp\/|output\//.test(t),'el registro no debe nombrar archivos');
 assert(sinRestos(await foto(dest)),'no queda la carpeta temporal');
 // Repetir sobre lo ya restaurado no baja nada.
 almacen.gets.clear();const r2=await e.restaurar(version);assert.equal(r2.bloquesBajados,0);assert.equal(r2.archivosOmitidos,3);
 assert.deepEqual([...almacen.gets.keys()],[version]);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('un bloque dañado, una llave equivocada o un bloque que falta no cambian ningún archivo ni dejan restos',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),dest=path.join(tmp,'b');
 await escribir(raiz,'temp/a.bin',crypto.randomBytes(9*MB));await escribir(raiz,'temp/b.txt','nuevo b');await escribir(raiz,'mis_archivos/c.txt','nuevo c');
 const almacen=nuevoAlmacen();let version;
 await crearEstado({raiz,key,almacen,publicar:async o=>{version=o;},registrar(){}}).guardar();
 // El destino ya tiene datos distintos que no se pueden perder.
 await escribir(dest,'temp/a.bin','viejo a');await escribir(dest,'temp/b.txt','viejo b');await escribir(dest,'output/otro.mp4','otro');
 const antes=await foto(dest);
 const intentar=async(alm,k=key)=>{await assert.rejects(crearEstado({raiz:dest,key:k,almacen:alm,registrar(){}}).restaurar(version));assert.deepEqual(await foto(dest),antes);};
 // 1. Un bloque con un bit cambiado (el último, para que los demás ya hayan bajado).
 const danado=nuevoAlmacen();for(const [n,b] of almacen.objetos)danado.objetos.set(n,Buffer.from(b));
 const grande=[...danado.objetos.keys()].filter(n=>n.startsWith('bloques/')).sort((a,b)=>danado.objetos.get(b).length-danado.objetos.get(a).length)[0];
 const roto=Buffer.from(danado.objetos.get(grande));roto[40]^=1;danado.objetos.set(grande,roto);await intentar(danado);
 // 2. Bloques cifrados con otra llave (el manifiesto sí abre).
 const otra=crypto.randomBytes(32),cambiada=nuevoAlmacen();
 for(const [n,b] of almacen.objetos)cambiada.objetos.set(n,n.startsWith('bloques/')?cifrar(descifrar(b,key,n.slice(8)),otra,n.slice(8)):Buffer.from(b));
 await intentar(cambiada);
 // 3. Llave equivocada para todo.
 await intentar(almacen,otra);
 // 4. Un bloque que ya no está en el almacén.
 const faltante=nuevoAlmacen();for(const [n,b] of almacen.objetos)if(n!==grande)faltante.objetos.set(n,Buffer.from(b));await intentar(faltante);
 // Con todo en orden sí cambia.
 await crearEstado({raiz:dest,key,almacen,registrar(){}}).restaurar(version);
 assert.equal(await fs.readFile(path.join(dest,'temp/b.txt'),'utf8'),'nuevo b');assert.equal((await fs.stat(path.join(dest,'temp/a.bin'))).size,9*MB);
 assert.equal(await fs.readFile(path.join(dest,'output/otro.mp4'),'utf8'),'otro');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('un corte a mitad de la restauración deja los datos como estaban y al repetir queda completo',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),dest=path.join(tmp,'b');
 await escribir(raiz,'temp/a.bin',crypto.randomBytes(9*MB));await escribir(raiz,'temp/b.txt','b');
 let cortar=false,bajados=0;const almacen=nuevoAlmacen({alBajar:async n=>{if(cortar && n.startsWith('bloques/') && ++bajados===2)throw new Error('se cayó la red');}});let version;
 await crearEstado({raiz,key,almacen,publicar:async o=>{version=o;},registrar(){}}).guardar();
 await escribir(dest,'temp/b.txt','viejo');
 // Restos de una restauración que murió con el proceso: se limpian y no se respaldan.
 await escribir(dest,'.kads-restaurando-muerto/0','basura');
 const antes=await foto(dest),e=crearEstado({raiz:dest,key,almacen,registrar(){}});cortar=true;
 await assert.rejects(e.restaurar(version),/red/);
 const despues=await foto(dest);delete antes['.kads-restaurando-muerto/0'];assert.deepEqual(despues,antes);assert(sinRestos(despues));
 cortar=false;await e.restaurar(version);
 assert.equal((await fs.stat(path.join(dest,'temp/a.bin'))).size,9*MB);assert.equal(await fs.readFile(path.join(dest,'temp/b.txt'),'utf8'),'b');assert(sinRestos(await foto(dest)));
 // Y lo restaurado se respalda sin volver a subir nada.
 almacen.puts.length=0;assert.equal(await e.guardar(),null);assert.equal(almacen.puts.length,0);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('segundo plano: un archivo pequeño se publica en segundos mientras un video grande sube lento, y la versión dice que falta',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),video=crypto.randomBytes(3*MB),objVideo=`bloques/${sha(video)}`,g=puerta(),entro=puerta();
 await escribir(raiz,'temp/nota.json','uno');await escribir(raiz,'temp/video.mp4',video);
 const almacen=nuevoAlmacen({alPoner:async n=>{if(n===objVideo){entro.abrir();await g.p;}}}),versiones=[];
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async o=>{versiones.push(o);},registrar(){}});
 const t0=Date.now();await e.guardar();
 assert(Date.now()-t0<5000,'la primera versión no espera al video');await entro.p;
 let m=manifiesto(almacen,versiones[0]);
 assert.deepEqual(m.entradas.map(x=>x.ruta),['raiz/temp/nota.json']);assert.deepEqual(m.pendientes,['raiz/temp/video.mp4']);
 // Cambios pequeños mientras el video sigue subiendo.
 for(const texto of ['dos','tres']) {
  await escribir(raiz,'temp/nota.json',texto);await escribir(raiz,`temp/marca-${texto}.json`,texto);
  const t=Date.now();await e.guardar();assert(Date.now()-t<5000,'el cambio pequeño no espera al video');
  m=manifiesto(almacen,versiones.at(-1));assert(m.entradas.some(x=>x.ruta===`raiz/temp/marca-${texto}.json`));assert.deepEqual(m.pendientes,['raiz/temp/video.mp4']);
 }
 const i=e.informe();assert.equal(i.pendientes,1);assert.equal(i.subiendoGrandes,1);assert.equal(i.bytesActivos,3*MB+11);
 // Una versión a medias se restaura sin el video y sin hacerlo pasar por completo.
 const parcial=await restaurarEn(almacen,versiones.at(-1));try{await assert.rejects(fs.access(path.join(parcial,'temp/video.mp4')));assert.equal(await fs.readFile(path.join(parcial,'temp/nota.json'),'utf8'),'tres');}finally{await fs.rm(parcial,{recursive:true,force:true});}
 g.abrir();await e.vaciar();
 m=manifiesto(almacen,versiones.at(-1));assert.deepEqual(m.pendientes,[]);assert(m.entradas.some(x=>x.ruta==='raiz/temp/video.mp4'));
 assert.equal(e.informe().pendientes,0);assert.equal(e.informe().subiendoGrandes,0);
 const completo=await restaurarEn(almacen,versiones.at(-1));try{assert.deepEqual(await fs.readFile(path.join(completo,'temp/video.mp4')),video);}finally{await fs.rm(completo,{recursive:true,force:true});}
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('modo normal: la versión con lo liviano se publica antes de subir lo grande, y guardar() vuelve con todo arriba',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),video=crypto.randomBytes(2*MB),objVideo=`bloques/${sha(video)}`;
 await escribir(raiz,'temp/nota.json','uno');await escribir(raiz,'temp/video.mp4',video);
 const almacen=nuevoAlmacen(),visto=[];
 const e=crearEstado({raiz,key,almacen,registrar(){},publicar:async o=>{visto.push({o,videoArriba:almacen.objetos.has(objVideo)});}});
 const ultimo=await e.guardar();
 assert.equal(visto.length,2);assert.equal(visto[0].videoArriba,false);assert.equal(visto[1].videoArriba,true);assert.equal(ultimo,visto[1].o);
 assert.deepEqual(manifiesto(almacen,visto[0].o).pendientes,['raiz/temp/video.mp4']);assert.deepEqual(manifiesto(almacen,visto[1].o).pendientes,[]);
 assert.equal(await e.guardar(),null);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('un video grande que ya estaba en la versión no desaparece mientras sube el nuevo, y vuelve el viejo si se restaura entonces',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),A=crypto.randomBytes(2*MB),B=crypto.randomBytes(2*MB),objB=`bloques/${sha(B)}`,g=puerta(),entro=puerta();
 await escribir(raiz,'temp/video.mp4',A);
 const almacen=nuevoAlmacen({alPoner:async n=>{if(n===objB){entro.abrir();await g.p;}}}),versiones=[];
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async o=>{versiones.push(o);},registrar(){}});
 await e.vaciar();assert.deepEqual(manifiesto(almacen,versiones.at(-1)).pendientes,[]);
 // Se reemplaza de golpe (renombrando): el guardado automático de la subida anterior puede correr ahora mismo y no debe ver un archivo vacío.
 await fs.writeFile(path.join(tmp,'B.bin'),B);await fs.rename(path.join(tmp,'B.bin'),path.join(raiz,'temp/video.mp4'));await escribir(raiz,'temp/nota.txt','x');await e.guardar();await entro.p;
 const m=manifiesto(almacen,versiones.at(-1));
 assert.deepEqual(m.pendientes,['raiz/temp/video.mp4']);assert.equal(m.entradas.find(x=>x.ruta==='raiz/temp/video.mp4')?.partes[0].hash,sha(A));
 const d=await restaurarEn(almacen,versiones.at(-1));try{assert.deepEqual(await fs.readFile(path.join(d,'temp/video.mp4')),A);}finally{await fs.rm(d,{recursive:true,force:true});}
 g.abrir();await e.vaciar();
 const f=await restaurarEn(almacen,versiones.at(-1));try{assert.deepEqual(await fs.readFile(path.join(f,'temp/video.mp4')),B);}finally{await fs.rm(f,{recursive:true,force:true});}
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('un archivo grande borrado o cambiado durante la subida no se publica a medias ni deja un error',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),video=crypto.randomBytes(3*MB),objVideo=`bloques/${sha(video)}`;let actual;
 const g=puerta(),entro=puerta();let esperar=true;
 const almacen=nuevoAlmacen({alPoner:async n=>{if(n===objVideo && esperar){entro.abrir();await g.p;}}}),versiones=[];
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async o=>{versiones.push(o);actual=o;},leerActual:async()=>actual,registrar(){},conservar:{recientes:1,dias:0}});
 // Borrado durante la subida.
 await escribir(raiz,'temp/video.mp4',video);await escribir(raiz,'temp/nota.txt','n');
 await e.guardar();await entro.p;await fs.rm(path.join(raiz,'temp/video.mp4'));
 await e.guardar();let m=manifiesto(almacen,versiones.at(-1));
 assert.deepEqual(m.entradas.map(x=>x.ruta),['raiz/temp/nota.txt']);assert.deepEqual(m.pendientes,[]);
 g.abrir();await esperarUnPoco(50);await e.vaciar();
 m=manifiesto(almacen,versiones.at(-1));assert.deepEqual(m.entradas.map(x=>x.ruta),['raiz/temp/nota.txt']);assert.deepEqual(m.pendientes,[]);
 assert.equal(e.informe().subiendoGrandes,0);
 // Lo que subió de un archivo que ya no existe lo recoge la limpieza.
 const r=await e.limpiar();assert(r.bloquesBorrados>=1);assert(!almacen.objetos.has(objVideo));
 // Cambiado durante la subida: queda el contenido nuevo, nunca una mezcla.
 esperar=true;const g2=puerta(),entro2=puerta(),nuevo=crypto.randomBytes(3*MB),viejo=crypto.randomBytes(3*MB),objViejo=`bloques/${sha(viejo)}`;
 const almacen2=nuevoAlmacen({alPoner:async n=>{if(n===objViejo){entro2.abrir();await g2.p;}}}),v2=[];
 const e2=crearEstado({raiz,key,almacen:almacen2,segundoPlano:true,publicar:async o=>{v2.push(o);},registrar(){}});
 await escribir(raiz,'temp/video2.mp4',viejo);await e2.guardar();await entro2.p;
 await escribir(raiz,'temp/video2.mp4',nuevo);g2.abrir();await esperarUnPoco(50);await e2.vaciar();
 m=manifiesto(almacen2,v2.at(-1));assert.deepEqual(m.pendientes,[]);
 const d=await restaurarEn(almacen2,v2.at(-1));try{assert.deepEqual(await fs.readFile(path.join(d,'temp/video2.mp4')),nuevo);}finally{await fs.rm(d,{recursive:true,force:true});}
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('limpiar a la vez que sube un archivo grande no le borra los bloques ya subidos ni los que va a reutilizar',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),video=crypto.randomBytes(9*MB),objSegundo=`bloques/${sha(video.subarray(8*MB))}`,objPrimero=`bloques/${sha(video.subarray(0,8*MB))}`;
 const g=puerta(),entro=puerta();let actual;
 const almacen=nuevoAlmacen({alPoner:async n=>{if(n===objSegundo){entro.abrir();await g.p;}}}),versiones=[];
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async o=>{versiones.push(o);actual=o;},leerActual:async()=>actual,registrar(){}});
 await escribir(raiz,'temp/nota.txt','n');await escribir(raiz,'temp/video.mp4',video);
 await e.guardar();await entro.p;assert(almacen.objetos.has(objPrimero),'el primer bloque ya está arriba y todavía no lo usa ninguna versión');
 const r=await e.limpiar();assert(almacen.objetos.has(objPrimero),'limpiar no debe borrar un bloque de una subida en curso');assert.equal(r.bloquesBorrados,0);
 g.abrir();await e.vaciar();
 const d=await restaurarEn(almacen,versiones.at(-1));try{assert.deepEqual(await fs.readFile(path.join(d,'temp/video.mp4')),video);}finally{await fs.rm(d,{recursive:true,force:true});}
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('limpiar borrando un bloque huérfano mientras otra subida lo necesita: se vuelve a subir y nada queda sin su bloque',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),C=crypto.randomBytes(2*MB),objC=`bloques/${sha(C)}`,g=puerta(),borrando=puerta();let actual;
 const almacen=nuevoAlmacen({alBorrar:async ns=>{if(ns.includes(objC)){borrando.abrir();await g.p;}}}),versiones=[];
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async o=>{versiones.push(o);actual=o;},leerActual:async()=>actual,registrar(){},conservar:{recientes:1,dias:0}});
 await escribir(raiz,'temp/uno.mp4',C);await e.vaciar();await esperarUnPoco(10);/* los nombres de versión llevan los milisegundos */await fs.rm(path.join(raiz,'temp/uno.mp4'));await e.guardar();
 // El bloque C ya no lo usa ninguna versión conservada: limpiar() lo va a borrar, pero el borrado tarda.
 const limpieza=e.limpiar();await borrando.p;
 await escribir(raiz,'temp/dos.mp4',C);const guardado=e.guardar();
 await esperarUnPoco(30);g.abrir();await limpieza;await guardado;await e.vaciar();
 const m=manifiesto(almacen,versiones.at(-1));assert.deepEqual(m.pendientes,[]);assert(m.entradas.some(x=>x.ruta==='raiz/temp/dos.mp4'));
 assert(almacen.objetos.has(objC),'el bloque tiene que estar en el almacén');
 const d=await restaurarEn(almacen,versiones.at(-1));try{assert.deepEqual(await fs.readFile(path.join(d,'temp/dos.mp4')),C);}finally{await fs.rm(d,{recursive:true,force:true});}
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('informe: hora de la última versión y tamaño activo, solo números; no incluye nombres y no se puede alterar',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),video=crypto.randomBytes(2*MB),g=puerta();await escribir(raiz,'temp/cliente-privado.json','12345');await escribir(raiz,'output/video.mp4',video);
 const almacen=nuevoAlmacen({alPoner:async n=>{if(n===`bloques/${sha(video)}`)await g.p;}});
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async()=>{},registrar(){}});
 assert.equal(e.informe().publicadaEn,null);
 const antes=Date.now();await e.guardar();const i=e.informe();
 assert(i.publicadaEn>=antes && i.publicadaEn<=Date.now());assert(i.cubreDesde>=antes && i.cubreDesde<=i.publicadaEn);
 assert.equal(i.bytesActivos,2*MB+5);assert.equal(i.bytesVersion,5);assert.equal(i.pendientes,1);
 assert(!/cliente-privado|video|temp|output/.test(JSON.stringify(i)));assert(Object.isFrozen(i));assert.throws(()=>{'use strict';i.bytesActivos=0;});
 g.abrir();await e.vaciar();const f=e.informe();assert.equal(f.bytesVersion,2*MB+5);assert.equal(f.pendientes,0);
 // Después de restaurar, el informe describe lo restaurado.
 const d=path.join(tmp,'b'),r=crearEstado({raiz:d,key,almacen,registrar(){}});await r.restaurar(`${[...almacen.objetos.keys()].filter(n=>n.startsWith('versiones/')).sort().at(-1)}`);
 assert.equal(r.informe().bytesActivos,2*MB+5);assert(r.informe().publicadaEn>0);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('compatibilidad: versiones sin "pendientes", respaldo de Contabo con archivos grandes, y las protecciones siguen',async()=>{
 const tmp=await temporal();try{
 // Un respaldo de formato 1 de una versión anterior (sin la lista de pendientes).
 const dato=Buffer.from('hola'),hash=sha(dato),almacen=nuevoAlmacen();
 almacen.objetos.set(`bloques/${hash}`,cifrar(dato,key,hash));
 almacen.objetos.set('versiones/1-vieja.kads',cifrar(Buffer.from(JSON.stringify({formato:1,entradas:[{ruta:'raiz/temp/h.txt',bytes:4,modo:420,partes:[{obj:`bloques/${hash}`,hash,bytes:4}]}]})),key,'manifiesto'));
 const d=await restaurarEn(almacen,'versiones/1-vieja.kads');try{assert.equal(await fs.readFile(path.join(d,'temp/h.txt'),'utf8'),'hola');}finally{await fs.rm(d,{recursive:true,force:true});}
 // Contabo (respaldoLocal/restaurarLocal): un archivo de 2 MB entra completo, sin pendientes.
 const app=path.join(tmp,'app'),video=crypto.randomBytes(2*MB);await escribir(app,'temp/v.mp4',video);await escribir(app,'temp/.env','CLAVE=ficticia');await escribir(app,'mis_archivos/.env.local','X=1');
 await respaldoLocal({raiz:app,destino:path.join(tmp,'resp'),archivoLlave:path.join(tmp,'llave.txt')});
 const nube=JSON.parse(await fs.readFile(path.join(tmp,'resp/respaldo.json'),'utf8'));
 await restaurarLocal({destino:path.join(tmp,'nueva'),origen:path.join(tmp,'resp'),archivoLlave:path.join(tmp,'llave.txt')});
 assert.deepEqual(await fs.readFile(path.join(tmp,'nueva/temp/v.mp4')),video);
 await assert.rejects(fs.access(path.join(tmp,'nueva/temp/.env')));await assert.rejects(fs.access(path.join(tmp,'nueva/mis_archivos/.env.local')));
 const m=JSON.parse(descifrar(await fs.readFile(path.join(tmp,'resp',nube.objeto)),Buffer.from((await fs.readFile(path.join(tmp,'llave.txt'),'utf8')).trim(),'hex'),'manifiesto'));
 assert.deepEqual(m.pendientes,[]);assert.equal(m.formato,1);
 // Una sola versión, la completa: nunca queda publicada una parcial.
 assert.equal((await fs.readdir(path.join(tmp,'resp/versiones'))).length,1);
 // Un secreto grande no se sube nunca, ni en segundo plano.
 const raiz=path.join(tmp,'s'),alm=nuevoAlmacen();await escribir(raiz,'temp/.env',crypto.randomBytes(2*MB));await escribir(raiz,'temp/ok.txt','ok');
 const e=crearEstado({raiz,key,almacen:alm,segundoPlano:true,publicar:async()=>{},registrar(){}});await e.vaciar();
 assert.equal(alm.puts.filter(n=>n.startsWith('bloques/')).length,1);assert.equal(e.informe().subiendoGrandes,0);
 // Un enlace simbólico sigue siendo rechazado.
 const lazo=path.join(tmp,'l');await fs.mkdir(path.join(lazo,'temp'),{recursive:true});await fs.symlink(raiz,path.join(lazo,'temp/enlace'));
 await assert.rejects(crearEstado({raiz:lazo,key,almacen:nuevoAlmacen(),segundoPlano:true,registrar(){}}).guardar(),/enlaces simbólicos/);
  }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('T57: los temporales y enlaces de Codex y Claude Code no detienen el respaldo, y sus sesiones sí se guardan',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'r'),hogar=path.join(tmp,'h'),cx='.local/share/AnunciosConIA/codex-home',almacen=nuevoAlmacen();let version=null;
 await escribir(raiz,'temp/a.txt','dato');
 for(const [f,d] of [[`${cx}/auth.json`,'sesion'],[`${cx}/config.toml`,'c'],[`${cx}/anuncios-hilos.json`,'{}'],[`${cx}/tmp/arg0/codex-arg0X/.lock`,''],[`${cx}/.tmp/plugins.sync.lock`,''],[`${cx}/logs_2.sqlite-wal`,'registro'],[`${cx}/state_5.sqlite`,'indice'],[`${cx}/sessions/2026/12/16/r.jsonl`,'{}'],[`${cx}/log/codex-login.log`,'registro'],['.claude/.credentials.json','sesion'],['.claude/debug/uno.txt','x']])await escribir(hogar,f,d);
 await fs.symlink('/usr/bin/true',path.join(hogar,cx,'tmp/arg0/codex-arg0X/apply_patch'));
 await fs.symlink('uno.txt',path.join(hogar,'.claude/debug/latest'));
 await crearEstado({raiz,hogar,key,almacen,segundoPlano:true,publicar:async o=>{version=o;},registrar(){}}).guardar();
 const rutas=manifiesto(almacen,version).entradas.map(x=>x.ruta).sort();
 assert.deepEqual(rutas,['hogar/.claude/.credentials.json','hogar/.claude/debug/uno.txt',`hogar/${cx}/anuncios-hilos.json`,`hogar/${cx}/auth.json`,`hogar/${cx}/config.toml`,`hogar/${cx}/sessions/2026/12/16/r.jsonl`,'raiz/temp/a.txt']);
 // Si la propia sesión, o la carpeta que lleva a ella, fuera un enlace, se dice: saltarla sería perderla sin avisar.
 for(const f of [`${cx}/auth.json`,cx]){
  await fs.rename(path.join(hogar,f),path.join(tmp,'otro'));await fs.symlink(path.join(tmp,'otro'),path.join(hogar,f));
  await assert.rejects(crearEstado({raiz,hogar,key,almacen:nuevoAlmacen(),registrar(){}}).guardar(),e=>e.code==='KADS_ENLACE');
  await fs.rm(path.join(hogar,f));await fs.rename(path.join(tmp,'otro'),path.join(hogar,f));
 }
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('restaurar una versión con pendientes devuelve cuántos faltaban y lo dice en el registro, sin nombres',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),video=crypto.randomBytes(2*MB),g=puerta(),entro=puerta();
 await escribir(raiz,'temp/nota.json','uno');await escribir(raiz,'temp/video-privado.mp4',video);
 const almacen=nuevoAlmacen({alPoner:async n=>{if(n===`bloques/${sha(video)}`){entro.abrir();await g.p;}}}),versiones=[];
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async o=>{versiones.push(o);},registrar(){}});
 await e.guardar();await entro.p;
 const lineas=[],r=await crearEstado({raiz:path.join(tmp,'b'),key,almacen,registrar:t=>lineas.push(t)}).restaurar(versiones[0]);
 assert.equal(r.faltabanGrandes,1);assert(lineas.some(t=>t.includes('Versión incompleta: faltaban 1 archivos grandes por subir')));
 assert(!lineas.join('\n').includes('video-privado'));
 g.abrir();await e.vaciar();
 const lineas2=[],r2=await crearEstado({raiz:path.join(tmp,'c'),key,almacen,registrar:t=>lineas2.push(t)}).restaurar(versiones.at(-1));
 assert.equal(r2.faltabanGrandes,0);assert(!lineas2.join('\n').includes('incompleta'));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('soloCompleta: los bloques suben pero no se publica ninguna versión mientras falte algo; importarNube deja la nube como estaba si falla',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),video=crypto.randomBytes(2*MB),g=puerta(),entro=puerta();
 await escribir(raiz,'temp/nota.json','uno');await escribir(raiz,'temp/video.mp4',video);
 const almacen=nuevoAlmacen({alPoner:async n=>{if(n===`bloques/${sha(video)}`){entro.abrir();await g.p;}}}),versiones=[];
 const e=crearEstado({raiz,key,almacen,soloCompleta:true,publicar:async o=>{versiones.push(o);},registrar(){}});
 const p=e.guardar();await entro.p;await esperarUnPoco(20);
 assert.equal(versiones.length,0);assert.equal([...almacen.objetos.keys()].filter(n=>n.startsWith('versiones/')).length,0);
 g.abrir();await p;assert.equal(versiones.length,1);assert.deepEqual(manifiesto(almacen,versiones[0]).pendientes,[]);
 // importarNube con un bloque grande que falla: no se publica nada.
 const objetos=new Map();let estado=null,guardados=0,fallar=true,lider={dueno:null,cerca:0,vence:0};
 const sb={tabla:async()=>estado?[{objeto:estado}]:[],get:async(b,n)=>objetos.get(n),
  put:async(b,n,x)=>{if(fallar && n.startsWith('bloques/') && x.length>MB)throw new Error('red caída');objetos.set(n,Buffer.from(x));},
  rpc:async(fn,a)=>{const ahora=Date.now();
   if(fn==='kads_motor_arrendar'){if(lider.dueno!==a.p_dueno && lider.vence>ahora)return null;if(lider.dueno!==a.p_dueno)lider.cerca++;lider={...lider,dueno:a.p_dueno,vence:ahora+90000};return lider.cerca;}
   if(fn==='kads_motor_guardar'){if(lider.dueno!==a.p_dueno || lider.cerca!==a.p_cerca)return false;guardados++;estado=a.p_objeto;return true;}
   if(fn==='kads_motor_soltar'){if(lider.dueno===a.p_dueno)lider.vence=0;return true;}}};
 await assert.rejects(importarNube({raiz,sb,key}),/red caída/);
 assert.equal(estado,null);assert.equal(guardados,0);assert(![...objetos.keys()].some(n=>n.startsWith('versiones/')));
 fallar=false;const r=await importarNube({raiz,sb,key});
 assert.equal(guardados,1);assert.equal(estado,r.objeto);assert.deepEqual(JSON.parse(descifrar(objetos.get(estado),key,'manifiesto')).pendientes,[]);
 const d=await restaurarEn({get:async n=>objetos.get(n)},estado);try{assert.deepEqual(await fs.readFile(path.join(d,'temp/video.mp4')),video);}finally{await fs.rm(d,{recursive:true,force:true});}
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('si el movimiento final se corta a medias, guardar() no publica hasta que una restauración termine bien',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),dest=path.join(tmp,'b');
 await escribir(raiz,'mis_archivos/c.txt','c');await escribir(raiz,'temp/a.bin',crypto.randomBytes(2*MB));await escribir(raiz,'temp/b.txt','b');
 let sabotear=false;
 const almacen=nuevoAlmacen({alBajar:async n=>{if(sabotear && n.startsWith('bloques/')){sabotear=false;await escribir(dest,'temp/b.txt/estorbo','x');}}});let version;
 await crearEstado({raiz,key,almacen,publicar:async o=>{version=o;},registrar(){}}).guardar();
 const publicadas=[],e=crearEstado({raiz:dest,key,almacen,publicar:async o=>{publicadas.push(o);},registrar(){}});
 // Justo antes del movimiento aparece un directorio donde debe ir un archivo: los dos primeros ya se movieron.
 sabotear=true;await assert.rejects(e.restaurar(version));
 assert.equal((await fs.stat(path.join(dest,'temp/a.bin'))).size,2*MB,'el primer archivo ya se había movido');
 await assert.rejects(e.guardar(),/restauraci/i);await assert.rejects(e.vaciar(),/restauraci/i);assert.equal(publicadas.length,0);
 // Una restauración que falla antes de mover no la libera.
 await fs.rm(path.join(dest,'temp/b.txt'),{recursive:true,force:true});
 await e.restaurar(version);
 assert.equal(await fs.readFile(path.join(dest,'temp/b.txt'),'utf8'),'b');
 await e.guardar();assert.equal(await e.guardar(),null);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('el espacio libre suma los destinos que comparten disco y avisa con un texto propio de «sin espacio»',async()=>{
 const tmp=await temporal();const original=fs.statfs;try{
 const raiz=path.join(tmp,'a'),hogar=path.join(tmp,'h');
 await escribir(raiz,'temp/a.bin',crypto.randomBytes(2*MB));await escribir(hogar,'.claude.json',crypto.randomBytes(2*MB));
 const almacen=nuevoAlmacen();let version;
 await crearEstado({raiz,hogar,key,almacen,publicar:async o=>{version=o;},registrar(){}}).guardar();
 // 67 MB libres: cada destino por separado cabe (2 + 64 de margen), los dos juntos en el mismo disco no (4 + 64).
 fs.statfs=async()=>({bavail:(67*MB)/4096,bsize:4096});
 const raiz2=path.join(tmp,'b'),hogar2=path.join(tmp,'h2');
 const err=await crearEstado({raiz:raiz2,hogar:hogar2,key,almacen,registrar(){}}).restaurar(version).then(()=>null,e=>e);
 assert(err,'debía rechazar');assert.equal(err.code,'KADS_SIN_ESPACIO');assert(/^Sin espacio/.test(err.message));
 assert.deepEqual(await fs.readdir(raiz2),[]);assert.deepEqual(await fs.readdir(hogar2),[]);
 fs.statfs=async()=>({bavail:(69*MB)/4096,bsize:4096});
 await crearEstado({raiz:raiz2,hogar:hogar2,key,almacen,registrar(){}}).restaurar(version);
 assert.equal((await fs.stat(path.join(hogar2,'.claude.json'))).size,2*MB);
 }finally{fs.statfs=original;await fs.rm(tmp,{recursive:true,force:true});}
});

test('segundo plano: el fallo real de una subida grande no lo traga el guardado automático de otra',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),A=crypto.randomBytes(2*MB),B=crypto.randomBytes(2*MB),g=puerta();let fallar=true;
 await escribir(raiz,'temp/a-fallo.mp4',A);await escribir(raiz,'temp/b-ok.mp4',B);
 const almacen=nuevoAlmacen({alPoner:async n=>{
  if(n===`bloques/${sha(A)}` && fallar){fallar=false;throw new Error('fallo de red simulado');}
  if(n===`bloques/${sha(B)}`)await g.p;}});
 const e=crearEstado({raiz,key,almacen,segundoPlano:true,publicar:async()=>{},registrar(){}});
 await e.guardar();await esperarUnPoco(40);
 // B termina después de que A falló y dispara su guardado automático.
 g.abrir();await esperarUnPoco(80);
 await assert.rejects(e.guardar(),/fallo de red simulado/);
 assert(e.informe().fallosSubida>=1);
 await e.vaciar();assert.equal(e.informe().pendientes,0);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

// ---- T54 (D-072, D-074): importar solo una parte, pesar sin subir, y una poda que no baja dos veces lo mismo ----
test('permitir: solo se recorre y se sube lo elegido; medirDatos cuenta lo mismo sin subir nada; los secretos y las copias de GitHub nunca entran',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a');
 await escribir(raiz,'temp/_productos/p1/producto.json','12345');await escribir(raiz,'temp/_productos/p1/fotos/1.jpg',crypto.randomBytes(300));
 await escribir(raiz,'temp/otro/guion.json','1234567');await escribir(raiz,'mis_archivos/preferencias.md','12');await escribir(raiz,'mis_archivos/.anuncios-github/x.bin','copia');
 await escribir(raiz,'temp/_productos/p1/.env','CLAVE=inventada');await escribir(raiz,'output/v.mp4','vvvv');
 // (SEG-003) Sesiones y claves que ningún grupo ni --todo sube (son las de PRIVADO en app/server/lib/claude.js).
 for(const f of ['temp/_flow/s.json','temp/_conector/c.json','temp/_cuentas/u.json','temp/_telegram/t.json','app/.extension-chrome.json','app/config.json','app/.cache/x','.git/HEAD'])await escribir(raiz,f,'SESION-SECRETA');
 const casos=[[['productos'],['raiz/temp/_productos/p1/fotos/1.jpg','raiz/temp/_productos/p1/producto.json'],305],[['biblioteca'],['raiz/mis_archivos/preferencias.md'],2],
  [['productos','terminados'],['raiz/output/v.mp4','raiz/temp/_productos/p1/fotos/1.jpg','raiz/temp/_productos/p1/producto.json'],309],
  [['anuncios'],['raiz/temp/otro/guion.json'],7],[null,['raiz/mis_archivos/preferencias.md','raiz/output/v.mp4','raiz/temp/_productos/p1/fotos/1.jpg','raiz/temp/_productos/p1/producto.json','raiz/temp/otro/guion.json'],318]];
 for(const [grupos,rutas,bytes] of casos) {
  const permitir=armarSeleccion(grupos),medida=await medirDatos({raiz,permitir});
  assert.deepEqual(medida.rutas.sort(),rutas,JSON.stringify(grupos));assert.equal(medida.bytes,bytes,JSON.stringify(grupos));assert.equal(medida.archivos,rutas.length);
  const almacen=nuevoAlmacen(),e=crearEstado({raiz,key,almacen,permitir,registrar(){}});let version;
  const e2=crearEstado({raiz,key,almacen,permitir,publicar:async o=>{version=o;},registrar(){}});await e2.guardar();
  assert.deepEqual(manifiesto(almacen,version).entradas.map(x=>x.ruta).sort(),rutas,JSON.stringify(grupos));
  assert(![...almacen.objetos.values()].some(b=>/inventada|copia|SESION-SECRETA/.test(b.toString('latin1'))));
  assert(!medida.rutas.some(r=>/_flow|_conector|_cuentas|_telegram|extension-chrome|app\/config|app\/\.cache|\.git\//.test(r)),JSON.stringify(grupos));
 }
 const p=await pesarImportacion({raiz,incluir:['productos']});
 assert.deepEqual([p.archivos,p.bytes,p.cabe,p.sobra],[2,305,true,0]);assert.deepEqual(Object.keys(p.porGrupo).sort(),['ajustes','anuncios','biblioteca','productos','terminados']);
 await assert.rejects(importarNube({raiz,sb:{},key,incluir:['inexistente']}),/No conozco «inexistente»/);
 await assert.rejects(importarNube({raiz,sb:{},key,incluir:[]}),/Elige qué subir/);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('importarNube con tope: lo elegido no sube nada si pesa más que el tope, y sube si cabe justo',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a');await escribir(raiz,'temp/_productos/p/producto.json','1234567890');await escribir(raiz,'temp/otro/g.json','x'.repeat(100));
 const llamadas=[],objetos=new Map();let estado=null;
 const sb={tabla:async()=>estado?[{objeto:estado}]:[],get:async(b,n)=>objetos.get(n),put:async(b,n,x)=>{llamadas.push('put');objetos.set(n,Buffer.from(x));},
  rpc:async(fn,a)=>{llamadas.push(fn);if(fn==='kads_motor_arrendar')return 1;if(fn==='kads_motor_guardar'){estado=a.p_objeto;return true;}return true;}};
 await assert.rejects(importarNube({raiz,sb,key,incluir:['productos'],limiteBytes:9}),e=>e.codigo==='DEMASIADO_PESO' && /sobran 1 MB/.test(e.message));
 assert.deepEqual(llamadas,[]);
 const r=await importarNube({raiz,sb,key,incluir:['productos'],limiteBytes:10});assert.equal(r.archivos,1);assert.equal(r.bytes,10);
 llamadas.length=0;await assert.rejects(importarNube({raiz,sb,key,limiteBytes:109,reemplazar:true}),/no subí nada/);assert.deepEqual(llamadas,[]);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('limpiar() no vuelve a bajar las versiones que ya conoce: baja solo las que no vio nunca',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),almacen=nuevoAlmacen();let actual;
 const opciones={key,almacen,publicar:async o=>{actual=o;},leerActual:async()=>actual,registrar(){}};
 const e=crearEstado({raiz,...opciones});
 for(let i=0;i<6;i++){await escribir(raiz,'temp/a.json',JSON.stringify({i,r:crypto.randomBytes(8).toString('hex')}));await e.guardar();await esperarUnPoco(3);}
 const versiones=[...almacen.objetos.keys()].filter(n=>n.startsWith('versiones/'));assert.equal(versiones.length,6);
 almacen.gets.clear();await e.limpiar();
 // Las seis las publicó este mismo estado: ninguna se baja para saber qué bloques usa.
 assert.deepEqual([...almacen.gets.keys()].filter(n=>n.startsWith('versiones/')),[]);
 // Un estado nuevo (un motor recién encendido) no conoce ninguna: baja las que quedan, una vez cada una; la segunda poda ya no baja nada.
 const nuevo=crearEstado({raiz:path.join(tmp,'b'),...opciones});await nuevo.restaurar(actual);almacen.gets.clear();
 await nuevo.limpiar();const bajadas=[...almacen.gets.entries()].filter(([n])=>n.startsWith('versiones/'));
 assert.equal(bajadas.length,versiones.length-1);assert(bajadas.every(([,n])=>n===1));
 almacen.gets.clear();await nuevo.limpiar();assert.deepEqual([...almacen.gets.keys()].filter(n=>n.startsWith('versiones/')),[]);
 // La poda sigue protegiendo lo que las versiones conservadas necesitan: se restauran todas.
 for(const v of versiones){const d=await restaurarEn(almacen,v);await fs.rm(d,{recursive:true,force:true});}
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
