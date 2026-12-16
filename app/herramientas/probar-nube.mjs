import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {Readable} from 'node:stream';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {llave,cifrar,descifrar,sellar,abrir,rutaSegura,supabase,pedirLocal} from '../../deploy/nube/comun.mjs';
import {crearEstado,almacenLocal,versionesAConservar,esSecreto,SESIONES_IA} from '../../deploy/nube/estado.mjs';
import {respaldoLocal,restaurarLocal,importarNube} from '../../deploy/nube/respaldo.mjs';
import {clavePase} from '../server/lib/landings/pase.js';
import {crearPuerta,servirEstatico,ENTREGA_VACIA} from '../../deploy/nube/puerta.mjs';
import {ejecutarPedido} from '../../deploy/nube/motor.mjs';
const key=crypto.randomBytes(32),temporal=()=>fs.mkdtemp(path.join(os.tmpdir(),'kads-nube-test-'));
const levantar=async(fn)=>{const s=http.createServer(fn);await new Promise(r=>s.listen(0,'127.0.0.1',r));return {s,url:`http://127.0.0.1:${s.address().port}`,cerrar:()=>new Promise(r=>s.close(r))};};
test('sobres cifrados, manipulación y validación de rutas',()=>{
 const b=cifrar(Buffer.from('credencial solo de prueba'),key);assert.equal(descifrar(b,key).toString(),'credencial solo de prueba');
 assert(!b.includes(Buffer.from('credencial')));b[20]^=1;assert.throws(()=>descifrar(b,key));
 assert.throws(()=>llave('corta'));assert.throws(()=>rutaSegura('//externo'));assert.throws(()=>rutaSegura('/api/\nmal'));
 assert.deepEqual(abrir(sellar({a:3},key),key),{a:3});
});
test('la extensión admite Kads HTTPS sin conceder acceso global ni aceptar destinos inseguros',async()=>{
 const contexto=vm.createContext({URL});vm.runInContext(await fs.readFile(new URL('../../extension-chrome/direccion.js',import.meta.url),'utf8'),contexto);
 assert.equal(contexto.direccionKads('https://kads.vercel.app/'),'https://kads.vercel.app');assert.equal(contexto.direccionKads('http://localhost:4455'),'http://localhost:4455');
 for(const d of ['http://remoto.invalid','javascript:alert(1)','https://usuario:clave@remoto.invalid','https://remoto.invalid/otra-ruta','https://remoto.invalid/?codigo=secreto'])assert.equal(contexto.direccionKads(d),null);
 const m=JSON.parse(await fs.readFile(new URL('../../extension-chrome/manifest.json',import.meta.url),'utf8'));assert(!m.host_permissions.includes('https://*/*'));assert(m.optional_host_permissions.includes('https://*/*'));
});
test('estado cifrado: cambios, borrado, bloques y restauración independiente',async()=>{
 const tmp=await temporal();try{
 const root=path.join(tmp,'a'),dest=path.join(tmp,'b'),storage=new Map();await fs.mkdir(path.join(root,'temp'),{recursive:true});
 await fs.writeFile(path.join(root,'temp/estado.json'),'secreto ficticio');await fs.writeFile(path.join(root,'temp/grande'),Buffer.alloc(9*1024**2,42));
 let actual;const almacen={put:async(n,b)=>storage.set(n,Buffer.from(b)),get:async n=>storage.get(n)};
 const estado=crearEstado({raiz:root,key,almacen,publicar:async o=>{actual=o;}});await estado.guardar();const primero=actual;
 assert.equal(await estado.guardar(),null);assert([...storage.values()].every(b=>!b.includes(Buffer.from('secreto ficticio'))));
 await fs.rm(path.join(root,'temp/estado.json'));await fs.writeFile(path.join(root,'temp/nuevo'),'resultado');await estado.guardar();assert.notEqual(actual,primero);
 await crearEstado({raiz:dest,key,almacen}).restaurar(actual);assert.equal(await fs.readFile(path.join(dest,'temp/nuevo'),'utf8'),'resultado');
 await assert.rejects(fs.access(path.join(dest,'temp/estado.json')));assert.equal((await fs.stat(path.join(dest,'temp/grande'))).size,9*1024**2);
 const malo=new Map(storage),bloque=[...malo.keys()].find(n=>n.startsWith('bloques/'));const roto=Buffer.from(malo.get(bloque));roto[18]^=1;malo.set(bloque,roto);
 await assert.rejects(crearEstado({raiz:path.join(tmp,'c'),key,almacen:{get:async n=>malo.get(n)}}).restaurar(primero));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('el respaldo nunca sube .env, .git ni credenciales (salvo las sesiones de IA, cifradas), ni las restaura de una versión vieja',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),hogar=path.join(tmp,'h'),objetos=new Map();let actual;
 for(const d of ['temp/anuncio','mis_archivos/biblioteca/.git','.git','.claude/agent-memory/qa','.claude/skills/x'])await fs.mkdir(path.join(raiz,d),{recursive:true});
 for(const d of ['.claude','.codex','.config/gh','.local/share/AnunciosConIA/codex-home'])await fs.mkdir(path.join(hogar,d),{recursive:true});
 const escribir=(base,f,t)=>fs.writeFile(path.join(base,f),t);
 await escribir(raiz,'.env','KIE=ficticia');await escribir(raiz,'temp/anuncio/.env.local','X=1');await escribir(raiz,'.git/config','token');
 await escribir(raiz,'mis_archivos/biblioteca/.git/config','token');await escribir(raiz,'mis_archivos/tienda.pem','pem');
 await escribir(raiz,'temp/anuncio/guion.json','{}');await escribir(raiz,'.claude/agent-memory/qa/MEMORY.md','memoria');await escribir(raiz,'.claude/skills/x/SKILL.md','skill vieja');
 await escribir(hogar,'.claude/.credentials.json','sesion');await escribir(hogar,'.claude/settings.json','{}');await escribir(hogar,'.codex/auth.json','sesion');await escribir(hogar,'.local/share/AnunciosConIA/codex-home/auth.json','sesion');
 await escribir(hogar,'.config/gh/hosts.yml','token');await escribir(hogar,'.git-credentials','token');await escribir(raiz,'mis_archivos/auth.json','token');
 const almacen={put:async(n,b)=>objetos.set(n,Buffer.from(b)),get:async n=>objetos.get(n)};
 await crearEstado({raiz,hogar,key,almacen,publicar:async o=>{actual=o;}}).guardar();
 const rutas=JSON.parse(descifrar(objetos.get(actual),key,'manifiesto')).entradas.map(e=>e.ruta).sort();
 assert.deepEqual(rutas,['hogar/.claude/.credentials.json','hogar/.claude/settings.json','hogar/.local/share/AnunciosConIA/codex-home/auth.json','raiz/.claude/agent-memory/qa/MEMORY.md','raiz/temp/anuncio/guion.json']);
 for(const t of ['ficticia','token','sesion','skill vieja'])assert(![...objetos.values()].some(b=>b.includes(Buffer.from(t))));
 // Una versión hecha con las reglas anteriores (con .env, .git, gh y skills) se restaura sin traer nada de eso.
 const bloque=async t=>{const b=Buffer.from(t),hash=crypto.createHash('sha256').update(b).digest('hex');objetos.set(`bloques/${hash}`,cifrar(b,key,hash));return {obj:`bloques/${hash}`,hash,bytes:b.length};};
 const entrada=async(ruta,t)=>({ruta,bytes:Buffer.byteLength(t),modo:0o600,partes:[await bloque(t)]});
 const vieja={formato:1,pendientes:[],entradas:[await entrada('raiz/.env','K=1'),await entrada('raiz/.git/config','g'),await entrada('raiz/.claude/skills/x/SKILL.md','vieja'),await entrada('hogar/.config/gh/hosts.yml','t'),await entrada('hogar/.codex/auth.json','s'),await entrada('hogar/.local/share/AnunciosConIA/codex-home/auth.json','s2'),await entrada('raiz/mis_archivos/auth.json','x'),await entrada('raiz/output/final.mp4','video')]};
 objetos.set('versiones/1-vieja.kads',cifrar(Buffer.from(JSON.stringify(vieja)),key,'manifiesto'));
 const dest=path.join(tmp,'b'),dh=path.join(tmp,'bh');await crearEstado({raiz:dest,hogar:dh,key,almacen}).restaurar('versiones/1-vieja.kads');
 assert.equal(await fs.readFile(path.join(dest,'output/final.mp4'),'utf8'),'video');
 for(const f of [path.join(dest,'.env'),path.join(dest,'.git'),path.join(dest,'.claude'),path.join(dh,'.config'),path.join(dest,'mis_archivos/auth.json')])await assert.rejects(fs.access(f));
 await assert.rejects(fs.access(path.join(dh,'.codex/auth.json')));const sc=path.join(dh,'.local/share/AnunciosConIA/codex-home/auth.json');assert.equal(await fs.readFile(sc,'utf8'),'s2');assert.equal((await fs.stat(sc)).mode&0o777,0o600);
 assert(esSecreto('raiz/mis_archivos/x/.env.produccion') && esSecreto('raiz/temp/.credentials.json') && esSecreto('hogar/.codex/otra/auth.json') && esSecreto('hogar/.codex/auth.json') && !esSecreto('hogar/.claude/.credentials.json') && !esSecreto('raiz/temp/anuncio/environment.json'));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
// La ruta del CODEX_HOME de la app «como en Linux» (donde corre el motor de la nube), sacada del código y no escrita a mano.
const RAIZ_APP=path.resolve(fileURLToPath(new URL('../..',import.meta.url)));
function carpetasCodexEnLinux(hogar){
 const codigo=`Object.defineProperty(process,'platform',{value:'linux'});const m=await import(${JSON.stringify(pathToFileURL(path.join(RAIZ_APP,'app/server/lib/codex-rutas.js')).href)});console.log('@@'+JSON.stringify(m.carpetasCodex()));`;
 const salida=execFileSync(process.execPath,['--input-type=module','-e',codigo],{env:{PATH:process.env.PATH,HOME:hogar,ANUNCIOS_MODO_PRUEBA:'1'},encoding:'utf8',cwd:path.join(RAIZ_APP,'app')});
 return JSON.parse(salida.split('\n').find(l=>l.startsWith('@@')).slice(2));
}
test('las sesiones de IA de la nube (ChatGPT de la app y Claude) viajan en el respaldo con la ruta que de verdad usa el código, cifradas y 0600; ninguna otra',async()=>{
 const tmp=await temporal();try{
 const hogar=path.join(tmp,'h'),raiz=path.join(tmp,'a'),objetos=new Map();let actual;
 // 1) La ruta de ChatGPT sale de carpetasCodex() (como en Linux), con HOME = el hogar del motor
 const codex=carpetasCodexEnLinux(hogar),relCodex=path.relative(hogar,codex.home).split(path.sep).join('/');
 assert(!relCodex.startsWith('..'),'el CODEX_HOME de la app queda dentro del hogar del motor');
 const rutaCodex=`hogar/${relCodex}/auth.json`;
 assert(SESIONES_IA.includes(rutaCodex),`SESIONES_IA no trae la ruta que usa la app: ${rutaCodex}`);assert(!esSecreto(rutaCodex));
 // 2) La de Claude: el motor le da HOME=KADS_HOME y no define CLAUDE_CONFIG_DIR, y claude.js deja pasar HOME → ~/.claude
 const {entornoPermitido}=await import(pathToFileURL(path.join(RAIZ_APP,'app/server/lib/claude.js')).href);
 const env=entornoPermitido({HOME:hogar,PATH:'/usr/bin',KADS_NUBE:'1'},{ia:'claude',modoPrueba:false,falso:false});
 assert.equal(env.HOME,hogar);assert(!('CLAUDE_CONFIG_DIR' in env));
 const motor=await fs.readFile(path.join(RAIZ_APP,'deploy/nube/motor.mjs'),'utf8');
 assert(/HOME:hogar \|\| process\.env\.HOME/.test(motor) && !/CLAUDE_CONFIG_DIR|AIA_CODEX_HOME|CODEX_HOME/.test(motor),'el motor no cambia dónde guardan su sesión Claude ni ChatGPT');
 const rutaClaude='hogar/.claude/.credentials.json';assert(SESIONES_IA.includes(rutaClaude)&&!esSecreto(rutaClaude));
 // 3) Solo esas dos: ninguna otra auth.json ni credencial, en ninguna otra carpeta
 assert.deepEqual([...SESIONES_IA].sort(),[rutaClaude,rutaCodex].sort());
 for(const r of ['hogar/.codex/auth.json',`hogar/${relCodex}/otra/auth.json`,'hogar/.local/share/AnunciosConIA/auth.json','hogar/.local/share/AnunciosConIA/otra/auth.json','hogar/.claude/otra/.credentials.json','raiz/.claude/.credentials.json',`raiz/${relCodex}/auth.json`,'raiz/temp/anuncio/auth.json'])assert(esSecreto(r),r);
 // 4) Guardar y restaurar con archivos INVENTADOS: vuelve igual, cifrado en el almacén y con permisos 0600
 const poner=async(base,f,t)=>{const x=path.join(base,f);await fs.mkdir(path.dirname(x),{recursive:true});await fs.writeFile(x,t);await fs.chmod(x,0o644);};
 await poner(raiz,'temp/anuncio/guion.json','{}');
 await poner(hogar,`${relCodex}/auth.json`,'SESION-CHATGPT-INVENTADA');await poner(hogar,'.claude/.credentials.json','SESION-CLAUDE-INVENTADA');
 for(const f of ['.codex/auth.json',`${relCodex}/otra/auth.json`,'.local/share/AnunciosConIA/auth.json'])await poner(hogar,f,'OTRA-SESION-NO-DEBE-SUBIR');
 await poner(hogar,`${relCodex}/anuncios-hilos.json`,'{}');
 const almacen={put:async(n,b)=>objetos.set(n,Buffer.from(b)),get:async n=>objetos.get(n)};
 await crearEstado({raiz,hogar,key,almacen,publicar:async o=>{actual=o;}}).guardar();
 const rutas=JSON.parse(descifrar(objetos.get(actual),key,'manifiesto')).entradas.map(e=>e.ruta).sort();
 assert.deepEqual(rutas,['hogar/.claude/.credentials.json',`hogar/${relCodex}/anuncios-hilos.json`,rutaCodex,'raiz/temp/anuncio/guion.json'].sort());
 for(const t of ['SESION-CHATGPT-INVENTADA','SESION-CLAUDE-INVENTADA','OTRA-SESION-NO-DEBE-SUBIR'])assert(![...objetos.values()].some(b=>b.includes(Buffer.from(t))),`${t} salió sin cifrar o no debía subir`);
 const dest=path.join(tmp,'b'),dh=path.join(tmp,'bh');
 await crearEstado({raiz:dest,hogar:dh,key,almacen}).restaurar(actual);
 for(const [f,t] of [[`${relCodex}/auth.json`,'SESION-CHATGPT-INVENTADA'],['.claude/.credentials.json','SESION-CLAUDE-INVENTADA']]){
  assert.equal(await fs.readFile(path.join(dh,f),'utf8'),t);assert.equal((await fs.stat(path.join(dh,f))).mode&0o777,0o600,f);
 }
 for(const f of ['.codex/auth.json',`${relCodex}/otra/auth.json`,'.local/share/AnunciosConIA/auth.json'])await assert.rejects(fs.access(path.join(dh,f)),f);
 // 5) La copia al disco (respaldoLocal/restaurarLocal) las trata igual
 const disco=path.join(tmp,'disco'),llaveArchivo=path.join(tmp,'llave.txt');
 const dl=path.join(tmp,'cl'),dlh=path.join(tmp,'clh');
 await respaldoLocal({raiz,hogar,destino:disco,archivoLlave:llaveArchivo});
 await restaurarLocal({origen:disco,destino:dl,archivoLlave:llaveArchivo,hogar:dlh});
 assert.equal(await fs.readFile(path.join(dlh,`${relCodex}/auth.json`),'utf8'),'SESION-CHATGPT-INVENTADA');assert.equal((await fs.stat(path.join(dlh,`${relCodex}/auth.json`))).mode&0o777,0o600);
 await assert.rejects(fs.access(path.join(dlh,'.codex/auth.json')));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('importar desde la Mac no lleva ninguna sesión: ni de la cuenta (hogar) ni auth.json, credenciales o .env de la carpeta',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'mac'),objetos=new Map();let estado=null;
 const poner=async(f,t)=>{const x=path.join(raiz,f);await fs.mkdir(path.dirname(x),{recursive:true});await fs.writeFile(x,t);};
 await poner('temp/anuncio/guion.json','{}');await poner('.env','KIE=INVENTADA');await poner('.claude/.credentials.json','SESION-INVENTADA-1');await poner('.codex/auth.json','SESION-INVENTADA-2');
 await poner('.local/share/AnunciosConIA/codex-home/auth.json','SESION-INVENTADA-3');await poner('temp/anuncio/auth.json','SESION-INVENTADA-4');await poner('mis_archivos/.credentials.json','SESION-INVENTADA-5');
 const sb={tabla:async()=>estado?[{objeto:estado}]:[],put:async(b,n,x)=>{objetos.set(n,Buffer.from(x));},get:async(b,n)=>objetos.get(n),rpc:async(fn,a)=>{if(fn==='kads_motor_arrendar')return 1;if(fn==='kads_motor_guardar'){estado=a.p_objeto;return true;}return true;}};
 const r=await importarNube({raiz,sb,key});
 const rutas=JSON.parse(descifrar(objetos.get(r.objeto),key,'manifiesto')).entradas.map(e=>e.ruta).filter(x=>!x.endsWith('/importado.json'));
 assert.deepEqual(rutas,['raiz/temp/anuncio/guion.json']);
 assert(![...objetos.values()].some(b=>/INVENTADA|SESION-INVENTADA/.test(b.toString('latin1'))));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('después de un redeploy no se vuelve a subir lo ya respaldado y la poda no llena Storage',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),dest=path.join(tmp,'b'),objetos=new Map();let actual,subidas=0;
 await fs.mkdir(path.join(raiz,'output'),{recursive:true});await fs.mkdir(path.join(raiz,'temp/a'),{recursive:true});
 const video=crypto.randomBytes(9*1024**2);await fs.writeFile(path.join(raiz,'output/v1.mp4'),video);await fs.writeFile(path.join(raiz,'temp/a/copia.mp4'),video);
 const almacen={put:async(n,b)=>{subidas++;objetos.set(n,Buffer.from(b));},get:async n=>objetos.get(n),
  listar:async c=>[...objetos.keys()].filter(n=>n.startsWith(c+'/')),borrar:async ns=>{for(const n of ns)objetos.delete(n);}};
 const opciones={key,almacen,publicar:async o=>{actual=o;},leerActual:async()=>actual,conservar:{recientes:5,dias:1}};
 await crearEstado({raiz,...opciones}).guardar();
 // El mismo video en dos carpetas: 2 bloques de contenido + 1 versión.
 assert.equal([...objetos.keys()].filter(n=>n.startsWith('bloques/')).length,2);
 const nuevo=crearEstado({raiz:dest,...opciones});await nuevo.restaurar();subidas=0;
 assert.equal(await nuevo.guardar(),null);assert.equal(subidas,0);
 // Muchas versiones intermedias (un archivo que cambia) dejan bloques que ya nadie usa: la poda los borra.
 for(let i=0;i<40;i++){await fs.writeFile(path.join(dest,'temp/a/progreso.json'),JSON.stringify({i,relleno:crypto.randomBytes(64).toString('hex')}));await nuevo.guardar();await new Promise(r=>setTimeout(r,2));}
 await fs.rm(path.join(dest,'output/v1.mp4'));await fs.rm(path.join(dest,'temp/a/copia.mp4'));await nuevo.guardar();
 const antes=[...objetos.keys()].filter(n=>n.startsWith('versiones/')).length;
 const r=await nuevo.limpiar();
 const versiones=[...objetos.keys()].filter(n=>n.startsWith('versiones/'));
 assert(antes>40 && versiones.length<=6 && versiones.includes(actual) && r.versionesBorradas===antes-versiones.length);
 // Siguen todos los bloques de las versiones conservadas: cada una se restaura completa.
 for(const v of versiones){const d=await temporal();try{await crearEstado({raiz:d,key,almacen}).restaurar(v);}finally{await fs.rm(d,{recursive:true,force:true});}}
 // Los progresos viejos solo los usaban versiones podadas: sus bloques se fueron con ellas.
assert(r.bloquesBorrados>=35);
 const d=path.join(tmp,'c');await crearEstado({raiz:d,key,almacen}).restaurar(actual);assert.equal(JSON.parse(await fs.readFile(path.join(d,'temp/a/progreso.json'),'utf8')).i,39);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('la puerta entrega la interfaz construida aunque Vercel no la publique, sin salirse de app/dist',async()=>{
 const tmp=await temporal();try{
 await fs.mkdir(path.join(tmp,'dist/assets'),{recursive:true});await fs.writeFile(path.join(tmp,'dist/assets/app-1.js'),'console.log(1)');
 await fs.writeFile(path.join(tmp,'dist/index.html'),'<html>');await fs.writeFile(path.join(tmp,'dist/kads-nube.js'),'//');await fs.writeFile(path.join(tmp,'secreto.txt'),'no');
 await fs.mkdir(path.join(tmp,'dist/.oculto'));await fs.writeFile(path.join(tmp,'dist/.oculto/x.js'),'no');
 const pedir=(url,method='GET')=>{const res=new (class extends Readable{_read(){}})();const out={headers:{},body:[]};
  const r={statusCode:0,setHeader:(k,v)=>{out.headers[k.toLowerCase()]=v;},end:b=>{if(b)out.body.push(Buffer.from(b));},write:b=>out.body.push(Buffer.from(b)),on(){return this;},once(){return this;},emit(){},destroy(){}};
  return {ok:servirEstatico({url,method},r,path.join(tmp,'dist')),r,out};};
 const a=pedir('/assets/app-1.js');assert(a.ok && a.out.headers['content-type'].startsWith('text/javascript') && a.out.headers['cache-control'].includes('immutable'));
 assert(pedir('/kads-nube.js','HEAD').ok);
 for(const u of ['/','/index.html','/api/estado','/../secreto.txt','/%2e%2e/secreto.txt','/.oculto/x.js','/assets/no-existe.js','/entrar'])assert.equal(pedir(u).ok,false,u);
 assert.equal(pedir('/assets/app-1.js','POST').ok,false);assert.equal(servirEstatico({url:'/assets/app-1.js',method:'GET'},{},null),false);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('importar los datos de la Mac a la nube: motor apagado, sin secretos y sin pisar datos sin permiso',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'mac'),objetos=new Map();let lider={dueno:null,cerca:0,vence:0},estado=null;
 await fs.mkdir(path.join(raiz,'temp/_productos/p1'),{recursive:true});await fs.mkdir(path.join(raiz,'mis_archivos'),{recursive:true});
 await fs.writeFile(path.join(raiz,'temp/_productos/p1/producto.json'),'{"nombre":"ficticio"}');await fs.writeFile(path.join(raiz,'mis_archivos/preferencias.md'),'prefs');await fs.writeFile(path.join(raiz,'.env'),'KIE_API_KEY=ficticia');
 const sb={tabla:async()=>estado?[{objeto:estado}]:[],put:async(bucket,n,b)=>{assert.equal(bucket,'kads-motor');objetos.set(n,Buffer.from(b));},get:async(bucket,n)=>objetos.get(n),
  rpc:async(fn,a)=>{const ahora=Date.now();
   if(fn==='kads_motor_arrendar'){if(lider.dueno!==a.p_dueno && lider.vence>ahora)return null;if(lider.dueno!==a.p_dueno)lider.cerca++;lider={...lider,dueno:a.p_dueno,vence:ahora+90000};return lider.cerca;}
   if(fn==='kads_motor_guardar'){if(lider.dueno!==a.p_dueno || lider.cerca!==a.p_cerca)return false;estado=a.p_objeto;return true;}
   if(fn==='kads_motor_soltar'){if(lider.dueno===a.p_dueno)lider.vence=0;return true;}}};
 lider={dueno:'motor',cerca:1,vence:Date.now()+60000};
 await assert.rejects(importarNube({raiz,sb,key}),/motor de Vercel está encendido/);lider.vence=0;
 const r=await importarNube({raiz,sb,key});assert.equal(r.archivos,2);assert(lider.vence===0 && estado===r.objeto);
 assert(![...objetos.values()].some(b=>b.includes(Buffer.from('ficticia'))));
 await assert.rejects(importarNube({raiz,sb,key}),/ya tiene datos/);
 const dest=path.join(tmp,'nube');await crearEstado({raiz:dest,key,almacen:{get:async n=>objetos.get(n)}}).restaurar(estado);
 assert.equal(await fs.readFile(path.join(dest,'mis_archivos/preferencias.md'),'utf8'),'prefs');await assert.rejects(fs.access(path.join(dest,'.env')));
 await fs.writeFile(path.join(raiz,'mis_archivos/preferencias.md'),'prefs 2');const r2=await importarNube({raiz,sb,key,reemplazar:true});assert.notEqual(r2.objeto,r.objeto);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('la poda no borra bloques que la próxima copia reutilizaría tras una copia fallida',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a'),objetos=new Map();let actual,fallar=false;await fs.mkdir(path.join(raiz,'temp'),{recursive:true});
 await fs.writeFile(path.join(raiz,'temp/uno.json'),'1');
 const almacen={put:async(n,b)=>{if(fallar && n.startsWith('versiones/'))throw new Error('red');objetos.set(n,Buffer.from(b));},get:async n=>objetos.get(n),
  listar:async c=>[...objetos.keys()].filter(n=>n.startsWith(c+'/')),borrar:async ns=>{for(const n of ns)objetos.delete(n);}};
 const e=crearEstado({raiz,key,almacen,publicar:async o=>{actual=o;},leerActual:async()=>actual});await e.guardar();
 await fs.writeFile(path.join(raiz,'temp/dos.json'),'2');fallar=true;await assert.rejects(e.guardar());fallar=false;
 const r=await e.limpiar();assert.equal(r.bloquesBorrados,0);
 await e.guardar();const d=path.join(tmp,'b');await crearEstado({raiz:d,key,almacen}).restaurar(actual);
 assert.equal(await fs.readFile(path.join(d,'temp/dos.json'),'utf8'),'2');
 assert(!(await import('../../deploy/nube/estado.mjs')).esSecreto('raiz/mis_archivos/presentacion.key'));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('qué versiones del respaldo se conservan',()=>{
 const dia=86400000,ahora=Date.UTC(2026,11,14),n=(ms,i)=>`versiones/${ms}-${i}.kads`;
 const nombres=[];for(let i=0;i<20;i++)nombres.push(n(ahora-i*dia,i));for(let i=0;i<50;i++)nombres.push(n(ahora-i*1000,'h'+i));nombres.push('versiones/raro.kads');
 const q=versionesAConservar(nombres,{actual:n(ahora-19*dia,19),recientes:30,dias:7,ahora});
 assert(q.has(n(ahora-19*dia,19)) && q.has('versiones/raro.kads') && q.has(n(ahora-6*dia,6)) && !q.has(n(ahora-8*dia,8)) && !q.has(n(ahora-49000,'h49')));
});
test('restaurar rechaza rutas fuera de Kads y padres con enlaces',async()=>{
 const tmp=await temporal();try{
 const manifiesto={formato:1,entradas:[{ruta:'raiz/../fuera',bytes:0,partes:[],modo:384}]};
 await assert.rejects(crearEstado({raiz:tmp,key,almacen:{get:async()=>cifrar(Buffer.from(JSON.stringify(manifiesto)),key,'manifiesto')}}).restaurar('versiones/prueba'));
 await fs.mkdir(path.join(tmp,'fuera'));await fs.symlink(path.join(tmp,'fuera'),path.join(tmp,'temp'));
 manifiesto.entradas[0].ruta='raiz/temp/no';
 await assert.rejects(crearEstado({raiz:tmp,key,almacen:{get:async()=>cifrar(Buffer.from(JSON.stringify(manifiesto)),key,'manifiesto')}}).restaurar('versiones/prueba'));
 assert.deepEqual(await fs.readdir(path.join(tmp,'fuera')),[]);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('respaldar mientras se produce un archivo no bloquea otras secciones ni publica bytes a medio escribir',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'a');await fs.mkdir(path.join(raiz,'temp'),{recursive:true});await fs.writeFile(path.join(raiz,'temp/clip.mp4'),'primer trozo');
 const objetos=new Map();let cambiar=true,actual;
 const almacen={put:async(n,b)=>{objetos.set(n,b);if(cambiar && n.startsWith('bloques/')){cambiar=false;await fs.appendFile(path.join(raiz,'temp/clip.mp4'),' segundo trozo');}},get:async n=>objetos.get(n)};
 const e=crearEstado({raiz,key,almacen,publicar:async n=>{actual=n;}});await e.guardar();let m=JSON.parse(descifrar(objetos.get(actual),key,'manifiesto'));assert.deepEqual(m.pendientes,['raiz/temp/clip.mp4']);assert.equal(m.entradas.length,0);
 await e.guardar();m=JSON.parse(descifrar(objetos.get(actual),key,'manifiesto'));assert.equal(m.pendientes.length,0);assert.equal(m.entradas[0].bytes,26);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('respaldo Contabo local: llave separada, permisos y restauración sin pisar datos',async()=>{
 const tmp=await temporal();try{
 const raiz=path.join(tmp,'app'),destino=path.join(tmp,'respaldo'),archivoLlave=path.join(tmp,'llave');await fs.mkdir(path.join(raiz,'mis_archivos'),{recursive:true});await fs.writeFile(path.join(raiz,'mis_archivos/avatar.json'),'avatar ficticio');
 await respaldoLocal({raiz,destino,archivoLlave});assert.equal((await fs.stat(archivoLlave)).mode&0o777,0o600);
 const salida=path.join(tmp,'restaurada');await restaurarLocal({origen:destino,destino:salida,archivoLlave});assert.equal(await fs.readFile(path.join(salida,'mis_archivos/avatar.json'),'utf8'),'avatar ficticio');
 await assert.rejects(restaurarLocal({origen:destino,destino:salida,archivoLlave}));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('SQL real: lo ya entregado sigue contando para el límite por minuto; una fila vaciada no se toma ni se marca incierta (SEG-001, SEG-002)',async(t)=>{
 const ubicacion=process.env.PGLITE_PACKAGE_PATH;if(!ubicacion){t.skip('Define PGLITE_PACKAGE_PATH para ejecutar PostgreSQL aislado.');return;}
 const {PGlite}=await import(pathToFileURL(path.join(ubicacion,'dist/index.js')).href),db=new PGlite();
 try{
 await db.exec("create role anon; create role authenticated; create role service_role; create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);");
 const sql=await fs.readFile(new URL('../../deploy/supabase-motor.sql',import.meta.url),'utf8');await db.exec(sql);
 // Lo que hace soltarEntrega de la puerta: poner ENTREGA_VACIA en la fila de un pedido que ya no está pendiente.
 const vaciar=id=>db.query('update kads_motor_pedidos set sobre=$2,respuesta=$3 where id=$1 and estado<>\'pendiente\' returning id',[id,ENTREGA_VACIA.sobre,ENTREGA_VACIA.respuesta]);
 const a=crypto.randomUUID(),f=(await db.query('select kads_motor_arrendar($1) f',[a])).rows[0].f;
 const entregar=async(cliente,limite)=>{
  const id=crypto.randomUUID();await db.query('select kads_motor_encolar($1,$2,$3,$4)',[id,cliente,'sobre-sellado',limite]);
  assert.equal((await db.query('select * from kads_motor_tomar($1,$2)',[a,f])).rows.length,1);                    // el motor lo toma
  assert.equal((await db.query('select kads_motor_contestar($1,$2,$3,$4,true) ok',[a,f,id,'respuesta-sellada'])).rows[0].ok,true);
  assert.equal((await vaciar(id)).rows.length,1);                                                                  // la puerta lo entrega y lo vacía
  return id;
 };
 // 30 pedidos seguidos, ya entregados: el 31 se rechaza aunque todos los anteriores ya se entregaron.
 const ids=[];for(let i=0;i<30;i++)ids.push(await entregar('anonimo',30));
 await assert.rejects(db.query('select kads_motor_encolar($1,$2,$3,30)',[crypto.randomUUID(),'anonimo','otro']),/demasiados pedidos/);
 assert.equal((await db.query("select count(*)::int n from kads_motor_pedidos where cliente='anonimo'")).rows[0].n,30);
 // Con cuenta, el tope es 600 y se aplica igual (se mira con un tope bajo para no encolar 600).
 for(let i=0;i<5;i++)await entregar('con-cuenta',5);
 await assert.rejects(db.query('select kads_motor_encolar($1,$2,$3,5)',[crypto.randomUUID(),'con-cuenta','otro']),/demasiados pedidos/);
 // Lo entregado quedó vacío: sin sobre ni respuesta, y las restricciones NOT NULL lo aceptan.
 assert.deepEqual((await db.query("select sobre,respuesta,estado from kads_motor_pedidos where id=$1",[ids[0]])).rows[0],{sobre:'',respuesta:null,estado:'listo'});
 // Una fila vaciada no vuelve a tomarse, no pasa a «incierto» al cambiar el turno y cancelar tampoco la toca.
 assert.equal((await db.query('select * from kads_motor_tomar($1,$2)',[a,f])).rows.length,0);
 await db.exec("update kads_motor_lider set vence=now()-interval '1 minute'");
 const b=crypto.randomUUID(),f2=(await db.query('select kads_motor_arrendar($1) f',[b])).rows[0].f;assert(Number(f2)>Number(f));
 assert.equal((await db.query("select count(*)::int n from kads_motor_pedidos where estado='incierto'")).rows[0].n,0);
 assert.equal((await db.query('select * from kads_motor_tomar($1,$2)',[b,f2])).rows.length,0);
 assert.equal((await db.query('select kads_motor_cancelar($1) ok',[ids[0]])).rows[0].ok,false);
 // Un pedido pendiente no se vacía (el filtro estado<>'pendiente' de la puerta): si se vaciara, el motor lo tomaría sin sobre.
 const pendiente=crypto.randomUUID();await db.query('select kads_motor_encolar($1,$2,$3,30)',[pendiente,'otro-cliente','sobre-sellado']);
 assert.equal((await vaciar(pendiente)).rows.length,0);assert.equal((await db.query('select sobre from kads_motor_pedidos where id=$1',[pendiente])).rows[0].sobre,'sobre-sellado');
 // Contraste: así se perdía el freno antes. Si cada pedido ya entregado se BORRARA, pasarían todos (aquí 200 seguidos, y no 30).
 await db.query("delete from kads_motor_pedidos where cliente='anonimo'");
 for(let i=0;i<200;i++){const id=crypto.randomUUID();await db.query('select kads_motor_encolar($1,$2,$3,30)',[id,'anonimo','x']);await db.query('delete from kads_motor_pedidos where id=$1',[id]);}
 // Subidas (SEG-002): una subida ya usada sigue contando; el pedido 31 de subidas se rechaza; si se borrara la fila, el freno se perdería.
 const usuario=crypto.randomUUID(),subidas=[];
 for(let i=0;i<30;i++){const id=crypto.randomUUID();await db.query("select kads_motor_nueva_subida($1,$2,'/api/material','POST',$3)",[id,usuario,`entrada-${i}`]);
  assert.equal((await db.query("select kads_motor_usar_subida($1,$2,'/api/material','POST') o",[id,usuario])).rows[0].o,`entrada-${i}`);subidas.push(id);}
 await assert.rejects(db.query("select kads_motor_nueva_subida($1,$2,'/api/material','POST','otra')",[crypto.randomUUID(),usuario]),/demasiadas subidas/);
 assert.equal((await db.query("select count(*)::int n from kads_motor_subidas where usuario=$1 and usado",[usuario])).rows[0].n,30);
 await db.query('delete from kads_motor_subidas where usuario=$1',[usuario]);
 await db.query("select kads_motor_nueva_subida($1,$2,'/api/material','POST','otra')",[crypto.randomUUID(),usuario]); // sin las filas, el freno ya no frena
 }finally{await db.close();}
});
function baseFalsa(){
 const jobs=new Map(),files=new Map(),tickets=new Map(),tramos=new Map();
 const sb={jobs,files,tickets,tramos,async rpc(fn,d){
  if(fn==='kads_motor_encolar'){jobs.set(d.p_id,{id:d.p_id,sobre:d.p_sobre,estado:'pendiente'});return d.p_id;}
  if(fn==='kads_motor_contestar'){const p=jobs.get(d.p_id);p.respuesta=d.p_sobre;p.estado=d.p_final?'listo':'trabajando';return true;}
  if(fn==='kads_motor_tramo'){const a=tramos.get(d.p_id)||[];a.push({n:d.p_n,sobre:d.p_sobre});tramos.set(d.p_id,a);return true;}
  if(fn==='kads_motor_nueva_subida'){tickets.set(d.p_id,{usuario:d.p_usuario,ruta:d.p_ruta,metodo:d.p_metodo,objeto:d.p_objeto});return true;}
  if(fn==='kads_motor_usar_subida'){const t=tickets.get(d.p_id);if(!t || t.usado || t.usuario!==d.p_usuario || t.ruta!==d.p_ruta || t.metodo!==d.p_metodo)return null;t.usado=true;return t.objeto;}
  throw new Error(fn);
 },async tabla(t,q,opt){
  // (T54) La puerta vacía cada entrega ya leída (la fila se queda: cuenta para el límite por minuto) y borra sus tramos. Un pedido pendiente no se toca.
  if(opt?.method==='PATCH' && t==='kads_motor_pedidos'){const j=jobs.get(q.match(/id=eq\.([^&]+)/)[1]);if(j && !(/estado=neq\.pendiente/.test(q) && j.estado==='pendiente'))Object.assign(j,opt.body);return null;}
  if(opt?.method==='DELETE' && t==='kads_motor_tramos'){tramos.delete(q.match(/pedido=eq\.([^&]+)/)[1]);return null;}
  if(t==='kads_motor_lider')return [{vence:new Date(Date.now()+90000).toISOString()}];
  if(t==='kads_motor_pedidos')return [jobs.get(q.match(/id=eq\.([^&]+)/)[1])];
  if(t==='kads_motor_tramos')return (tramos.get(q.match(/pedido=eq\.([^&]+)/)[1]) || []).filter(x=>x.n>Number(q.match(/n=gt\.([^&]+)/)[1]));
  if(t==='kads_motor_subidas'){tickets.set(opt.body.id,opt.body);return null;}
 },async put(bucket,n,b){files.set(n,Buffer.from(b));},async putStream(bucket,n,body){const b=[];for await(const p of body)b.push(p);files.set(n,Buffer.concat(b));},
 async get(bucket,n){return files.get(n);},async stream(bucket,n){return Readable.toWeb(Readable.from([files.get(n)]));},async firmar(bucket,n){return 'https://almacen.invalid/'+n;},async subirFirmado(bucket,n){return 'https://almacen.invalid/subir/'+n;},async borrar(bucket,keys){for(const k of keys || [])files.delete(k);}};
 return sb;
}
test('puerta → cola cifrada → motor: cookies, copia de cabeceras, HTML, archivos grandes y Range',async()=>{
 const sb=baseFalsa();let recibida,guardados=0;
 const origen='https://kads-prueba.vercel.app';
 const motor=await levantar(async(req,res)=>{recibida={url:req.url,host:req.headers.host,proto:req.headers['x-forwarded-proto']};
  if(req.url==='/grande'){res.setHeader('Content-Type','video/mp4');res.statusCode=206;res.setHeader('Content-Range','bytes 0-699999/1000000');res.end(Buffer.alloc(700000,31));}
  else{res.setHeader('Set-Cookie',['uno=1; HttpOnly; Secure','dos=2; HttpOnly; Secure']);res.setHeader('Content-Type','text/html');res.end('<html><head></head><body>listo</body></html>');}
 });
 const puerta=crearPuerta({sb,key,origen,fetcher:async(url,opts)=>url.endsWith('/auth/v1/user')?Response.json({id:'cuenta-de-prueba'}):url.startsWith('https://almacen.invalid/')?new Response(sb.files.get(url.replace('https://almacen.invalid/',''))):fetch(url,opts),dormir:async()=>new Promise(r=>setTimeout(r,1))});
 const web=await levantar(puerta),pendientes=new Set();
 const timer=setInterval(()=>{for(const p of sb.jobs.values())if(p.estado==='pendiente' && !pendientes.has(p.id)){pendientes.add(p.id);p.estado='trabajando';ejecutarPedido({pedido:p,sb,key,dueno:crypto.randomUUID(),cerca:1,estado:{guardar:async()=>{guardados++;}},urlLocal:motor.url,origen}).catch(()=>{});}},2);
 try{
  let r=await pedirLocal(web.url+'/entrar',{headers:{host:'kads-prueba.vercel.app'}});assert.equal(r.status,200);assert.equal(r.headers.getSetCookie().length,2);assert.match(await r.text(),/kads-nube.js/);assert.equal(recibida.host,'kads-prueba.vercel.app');assert.equal(recibida.proto,'https');
  r=await pedirLocal(web.url+'/grande',{headers:{host:'kads-prueba.vercel.app',cookie:'kads_sesion=prueba',range:'bytes=0-699999'}});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 0-699999/1000000');assert.equal((await r.arrayBuffer()).byteLength,700000);
  r=await pedirLocal(web.url+'/api/ejemplo',{method:'POST',headers:{host:'kads-prueba.vercel.app',cookie:'kads_sesion=prueba',origin:origen},body:'datos'});assert.equal(r.status,200);assert.equal(guardados,1);
  assert([...sb.jobs.values()].every(p=>!p.sobre.includes('prueba')));
  r=await pedirLocal(web.url+'/api/ejemplo',{method:'POST',headers:{host:'kads-prueba.vercel.app',origin:'https://ajeno.invalid'}});assert.equal(r.status,403);
  r=await pedirLocal(web.url+'/api/ejemplo',{headers:{host:'kads-prueba.vercel.app'}});assert.equal(r.status,401);
  // una landing aislada entra sin cookie solo con su pase firmado; uno inventado ni llega a la cola
  const vence=(Date.now()+60000).toString(36),firma=crypto.createHmac('sha256',clavePase(key)).update(`${vence}|mi-landing`).digest('base64url');
  r=await pedirLocal(web.url+`/landing/p/${vence}.${firma}/mi-landing/assets/a.css`,{headers:{host:'kads-prueba.vercel.app'}});assert.equal(r.status,200);
  const encolados=sb.jobs.size;
  for(const x of [`/landing/p/${vence}.${'a'.repeat(43)}/mi-landing/assets/a.css`,`/landing/p/${vence}.${firma}/otra/index.html`]){r=await pedirLocal(web.url+x,{headers:{host:'kads-prueba.vercel.app'}});assert.equal(r.status,303);}
  assert.equal(sb.jobs.size,encolados);
  r=await pedirLocal(web.url+'/entrar',{headers:{host:'ajeno.invalid'}});assert.equal(r.status,421);
  // (T54) Cada entrega ya leída (también la grande, que viajó por un archivo) quedó vacía: ni sobre ni respuesta ni salida ni tramos en Supabase; la fila se queda (SEG-001).
  const vacios=()=>[...sb.jobs.values()].every(x=>x.sobre==='' && !x.respuesta && x.estado!=='pendiente');
  for(let i=0;i<100 && (!vacios() || sb.tramos.size || [...sb.files.keys()].some(k=>k.startsWith('salidas/')));i++)await new Promise(r=>setTimeout(r,10));
  assert(sb.jobs.size>0);assert(vacios());assert.equal(sb.tramos.size,0);assert.deepEqual([...sb.files.keys()].filter(k=>k.startsWith('salidas/')),[]);
  assert.deepEqual(ENTREGA_VACIA,{sobre:'',respuesta:null});
 }finally{clearInterval(timer);await web.cerrar();await motor.cerrar();}
});
test('subida privada exige cuenta aprobada y sección; ticket queda vinculado a ruta y método',async()=>{
 const sb=baseFalsa();let acceso={rol:'empleado',secciones:['landings']};
 const fetcher=async url=>Response.json(url.endsWith('/auth/v1/user')?{id:'usuario'}:acceso);
 const p=await levantar(crearPuerta({sb,key,origen:'https://kads.vercel.app',fetcher}));
 try{
  const pedir=(ruta,galleta='kads_sesion=falsa',bytes=2000000)=>pedirLocal(p.url+'/api/nube/subida',{method:'POST',headers:{host:'kads.vercel.app',cookie:galleta,'content-type':'application/json'},body:JSON.stringify({ruta,metodo:'POST',bytes})});
  assert.equal((await pedir('/api/landings/fotos','')).status,403);
  assert.equal((await pedir('/api/biblioteca')).status,403);
  let r=await pedir('/api/landings/fotos');assert.equal(r.status,200);const d=await r.json();assert.match(d.url,/https:\/\/almacen.invalid/);assert.equal(sb.tickets.get(d.id).ruta,'/api/landings/fotos');
  assert.equal(await sb.rpc('kads_motor_usar_subida',{p_id:d.id,p_usuario:'otro',p_ruta:'/api/landings/fotos',p_metodo:'POST'}),null);
  // (T54, D-072) Supabase gratis guarda archivos de hasta 50 MB: 50 MB justos pasan; un byte más, o los 2 GB de antes, se rechazan con el límite en el mensaje.
  r=await pedir('/api/landings/fotos','kads_sesion=falsa',50*1024**2);assert.equal(r.status,200);
  r=await pedir('/api/landings/fotos','kads_sesion=falsa',50*1024**2+1);assert.equal(r.status,413);assert.match((await r.json()).error,/50 MB/);
  r=await pedir('/api/landings/fotos','kads_sesion=falsa',2*1024**3);assert.equal(r.status,413);
  acceso={rol:'pendiente',secciones:[]};assert.equal((await pedir('/api/landings/fotos')).status,403);
 }finally{await p.cerrar();}
});
test('eventos en vivo atraviesan el transporte y terminan sin cambiar sus datos',async()=>{
 const sb=baseFalsa(),id=crypto.randomUUID();
 const motor=await levantar((req,res)=>{res.setHeader('Content-Type','text/event-stream');res.write('data: {"paso":1}\n\n');setTimeout(()=>res.end('data: {"paso":2}\n\n'),10);});
 const p={id,sobre:sellar({ruta:'/api/salud/en-vivo',metodo:'GET',headers:[]},key)};sb.jobs.set(id,{...p,estado:'trabajando'});
 try{await ejecutarPedido({pedido:p,sb,key,dueno:crypto.randomUUID(),cerca:1,estado:{guardar:async()=>{}},urlLocal:motor.url,origen:'https://kads.vercel.app'});
 const dato=abrir(sb.jobs.get(id).respuesta,key);assert(dato.stream && dato.fin);
 assert.equal(sb.tramos.get(id).map(x=>Buffer.from(abrir(x.sobre,key).body,'base64').toString()).join(''),'data: {"paso":1}\n\ndata: {"paso":2}\n\n');
 }finally{await motor.cerrar();}
});
test('en Vercel no hay actualizador: un pedido de «Actualizar» se contesta 409 y no sobrescribe el contenedor (la nube se actualiza sola desde main)',async()=>{
 const sb=baseFalsa(),id=crypto.randomUUID(),p={id,sobre:sellar({ruta:'/api/actualizar/publica',metodo:'POST',headers:[],actualizar:true},key)};sb.jobs.set(id,{...p,estado:'trabajando'});
 await ejecutarPedido({pedido:p,sb,key,dueno:crypto.randomUUID(),cerca:1,fetcher:()=>{throw new Error('No se debe ejecutar el actualizador local.');}});
 const r=abrir(sb.jobs.get(id).respuesta,key);assert.equal(r.status,409);assert.equal(JSON.parse(Buffer.from(r.body,'base64')).codigo,'SE_ACTUALIZA_SOLA');
});
test('SQL real: migración repetible, fencing, sin repetición ciega de acciones y denegación a usuarios',async(t)=>{
 const ubicacion=process.env.PGLITE_PACKAGE_PATH;if(!ubicacion){t.skip('Define PGLITE_PACKAGE_PATH para ejecutar PostgreSQL aislado.');return;}
 const {PGlite}=await import(pathToFileURL(path.join(ubicacion,'dist/index.js')).href),db=new PGlite();
 try{
 await db.exec("create role anon; create role authenticated; create role service_role; create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);");
 const sql=await fs.readFile(new URL('../../deploy/supabase-motor.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql);
 // (T54, D-072) Las dos carpetas privadas quedan con el límite del plan gratis: 50 MB (52428800 bytes), también tras repetir el SQL.
 assert.deepEqual((await db.query("select id,file_size_limit::text l from storage.buckets where id in ('kads-motor','kads-transferencias') order by id")).rows.map(x=>[x.id,x.l]),[['kads-motor','52428800'],['kads-transferencias','52428800']]);
 const a=crypto.randomUUID(),b=crypto.randomUUID(),j=crypto.randomUUID();
 let r=await db.query('select kads_motor_arrendar($1) f',[a]);const f=r.rows[0].f;
 assert.equal((await db.query('select kads_motor_arrendar($1) f',[b])).rows[0].f,null);
 await db.query('select kads_motor_encolar($1,$2,$3,30)',[j,'cliente','cifrado']);
 assert.equal((await db.query('select * from kads_motor_tomar($1,$2)',[a,f])).rows.length,1);
 await db.exec("update kads_motor_lider set vence=now()-interval '1 minute'");
 const f2=(await db.query('select kads_motor_arrendar($1) f',[b])).rows[0].f;assert(Number(f2)>Number(f));
 assert.equal((await db.query('select estado from kads_motor_pedidos')).rows[0].estado,'incierto');
 assert.equal((await db.query('select kads_motor_contestar($1,$2,$3,$4,true) ok',[a,f,j,'tarde'])).rows[0].ok,false);
 const subida=crypto.randomUUID(),usuario=crypto.randomUUID();await db.query("insert into kads_motor_subidas(id,usuario,ruta,metodo,objeto) values($1,$2,'/api/material','POST','entrada-falsa')",[subida,usuario]);
 assert.equal((await db.query("select kads_motor_usar_subida($1,$2,'/api/ajena','POST') o",[subida,usuario])).rows[0].o,null);
 assert.equal((await db.query("select kads_motor_usar_subida($1,$2,'/api/material','POST') o",[subida,usuario])).rows[0].o,'entrada-falsa');
 assert.equal((await db.query("select kads_motor_usar_subida($1,$2,'/api/material','POST') o",[subida,usuario])).rows[0].o,null);
 await assert.rejects(db.query('select kads_motor_encolar($1,$2,$3,1)',[crypto.randomUUID(),'cliente','otro']));
 await db.exec('set role authenticated');await assert.rejects(db.query('select * from kads_motor_pedidos'));await assert.rejects(db.query('select kads_motor_arrendar($1)',[a]));await db.exec('reset role');
 }finally{await db.close();}
});
