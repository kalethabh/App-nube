// grupos: nube
// T57. Solo dentro de un contenedor desechable hecho con la imagen de la nube: los programas REALES de Codex y Claude Code, sin ninguna cuenta.
//   docker run --rm --entrypoint node kads-prueba app/herramientas/probar-ia-contenedor.mjs
// Abre los dos ingresos, comprueba que dan enlace (y código), hace el respaldo mientras corren y los cancela. No entra a ninguna cuenta,
// no genera nada y nunca escribe el enlace ni el código. Los programas de mentira no dejan los archivos que dejan los de verdad: por eso existe.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

import path from 'node:path';
await fs.access('/.dockerenv').catch(()=>{throw new Error('Esta prueba se ejecuta solo en un contenedor desechable.');});
// Fuera de la carpeta temporal del sistema, como en la nube (/srv/home): dentro de ella Codex se niega a crear sus enlaces y la prueba no vería nada.
const tmp=await fs.mkdtemp('/srv/kads-ia-'),hogar=path.join(tmp,'hogar'),raiz=path.join(tmp,'raiz');
await fs.mkdir(hogar);await fs.mkdir(path.join(raiz,'temp'),{recursive:true});await fs.writeFile(path.join(raiz,'temp/a.txt'),'dato');
Object.assign(process.env,{HOME:hogar,KADS_NUBE:'1',KADS_ETAPA:'2'});
for(const k of ['XDG_DATA_HOME','CODEX_HOME','CLAUDE_CONFIG_DIR'])delete process.env[k];
const esperar=ms=>new Promise(r=>setTimeout(r,ms)),hasta=async(fn,ms=45000)=>{const fin=Date.now()+ms;let v;while(!(v=await fn()) && Date.now()<fin)await esperar(250);return v;};
const enlaces=[];
async function buscar(dir){for(const d of await fs.readdir(dir,{withFileTypes:true}).catch(()=>[])){const f=path.join(dir,d.name);if(d.isSymbolicLink())enlaces.push(path.relative(hogar,f));else if(d.isDirectory())await buscar(f);}}
let codex,claude,salida=1;
try{
 const {crearEstado}=await import('../../deploy/nube/estado.mjs');
 const {carpetasCodex,resolverCodex}=await import('../server/lib/codex-rutas.js');
 const {codexInstalado}=await import('../server/lib/instalar-motor.js');
 const {estadoIA}=await import('../server/lib/motor-ia.js');
 codex=await import('../server/lib/codex.js');claude=await import('../server/lib/claude-login.js');
 assert.equal(resolverCodex()?.via,'imagen');assert.equal(await codexInstalado(),true);console.log('ok  Codex es el de la imagen y arranca en Linux');
 const home=carpetasCodex().home;assert.equal(path.relative(hogar,home),'.local/share/AnunciosConIA/codex-home');
 const objetos=new Map();let version=null;
 const almacen={put:async(n,b)=>{objetos.set(n,b);},get:async n=>objetos.get(n),listar:async()=>[],borrar:async()=>{}};
 const estado=crearEstado({raiz,hogar,key:crypto.randomBytes(32),almacen,segundoPlano:true,publicar:async o=>{version=o;},registrar(){}});
 const ver=async()=>estadoIA({todos:true}).catch(()=>estadoIA());
 await ver();await estado.guardar();assert.ok(version);console.log('ok  el respaldo termina después de mirar el estado de las dos cuentas');
 await codex.abrirLoginCodex();
 const l=await hasta(async()=>{const x=(await ver()).login;return (x?.codigo || x?.error) && x;});
 assert.ok(l?.codigo && /^https:\/\/auth\.openai\.com\//.test(l.enlace || ''),`ChatGPT no dio enlace y código (error: ${l?.error || 'ninguno'})`);
 await buscar(hogar);
 // La causa de T57: si Codex dejara de crear estos enlaces, esta línea avisa que la prueba ya no demuestra nada.
 console.log(`    enlaces: ${enlaces.map(r=>r.replace(/arg0[A-Za-z0-9]{4,}/g,'arg0…')).join(', ') || 'ninguno'}`);
 assert.ok(enlaces.some(r=>/codex-home\/tmp\//.test(r)),`Codex no dejó enlaces en codex-home/tmp (hay ${enlaces.length})`);
 console.log(`ok  ChatGPT da su enlace y su código · enlaces simbólicos en la carpeta: ${enlaces.length}`);
 await estado.guardar();console.log('ok  el respaldo termina con el ingreso de ChatGPT abierto');
 await claude.abrirLoginClaude({});
 const c=await hasta(async()=>{const x=claude.estadoLoginClaude();return (x?.enlace || x?.error) && x;});
 assert.ok(c?.enlace,`Claude no dio su enlace (error: ${c?.error || 'ninguno'})`);console.log('ok  Claude da su enlace');
 await estado.guardar();console.log('ok  el respaldo termina con el ingreso de Claude abierto');
 claude.enviarCodigoClaude('codigo-de-prueba-que-no-existe#x');
 const f=await hasta(async()=>{const x=claude.estadoLoginClaude();return x && !x.enCurso && x;},70000);
 assert.equal(f?.error,'codigo');console.log('ok  Claude recibe el código por la entrada y rechaza uno que no existe');
 await estado.guardar();salida=0;
}catch(e){console.error('FALLA',e?.message || e);}
finally{codex?.cancelarLoginCodex();claude?.cancelarLoginClaude();await esperar(500);await fs.rm(tmp,{recursive:true,force:true}).catch(()=>{});}
process.exit(salida);
