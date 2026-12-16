import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const paquete=process.env.PLAYWRIGHT_PACKAGE_PATH;
if(!paquete)throw new Error('Define PLAYWRIGHT_PACKAGE_PATH.');
const {chromium}=await import(pathToFileURL(path.join(paquete,'index.mjs')).href);
const script=await fs.readFile(new URL('../public/kads-nube.js',import.meta.url),'utf8');
let ticket,bytesSubidos=0,bytesPuerta=0,recibida,llamadas=0,renovaciones=0,intentosVencida=[];
const s=http.createServer(async(req,res)=>{
 let b=[];for await(const x of req)b.push(x);b=Buffer.concat(b);
 if(req.url==='/kads-nube.js'){res.setHeader('Content-Type','application/javascript');return res.end(script);}
 if(req.url==='/api/acceso/yo'){renovaciones++;res.setHeader('Content-Type','application/json');return res.end('{"activo":true}');}
 if(req.url==='/api/vencida'){intentosVencida.push(b.length);res.setHeader('Content-Type','application/json');if(renovaciones===0){res.statusCode=413;return res.end(JSON.stringify({error:'Tu sesión venció',codigo:'SESION_POR_RENOVAR'}));}return res.end(JSON.stringify({ok:true,largo:b.length}));}
 if(req.url!=='/kads-nube.js' && req.url!=='/' && req.url!=='/local')llamadas++;
 if(req.url==='/api/nube/subida'){ticket=JSON.parse(b);res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({id:'ticket-falso',url:`http://127.0.0.1:${s.address().port}/almacen`}));}
 if(req.url==='/almacen'){bytesSubidos+=b.length;res.statusCode=200;return res.end();}
 if(req.url==='/api/carga'){bytesPuerta+=b.length;recibida=req.headers;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({ok:true}));}
 res.setHeader('Content-Type','text/html');res.end(`<html><head>${req.url==='/local'?'':'<meta name="kads-nube" content="1">'}<script src="/kads-nube.js"></script></head><body>Kads</body></html>`);
});
await new Promise(r=>s.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROME || undefined,headless:true});
try{
 const p=await browser.newPage();const fallos=[];p.on('pageerror',e=>fallos.push(e.message));
 await p.goto(`http://127.0.0.1:${s.address().port}/`);
 assert(await p.evaluate(()=>Boolean(window.kadsNube)));
 const resultado=await p.evaluate(async()=>{const r=await fetch('/api/carga',{method:'POST',headers:{'Content-Type':'video/mp4'},body:new Blob([new Uint8Array(2*1024**2)],{type:'video/mp4'})});return r.json();});
 assert(resultado.ok);assert.equal(bytesSubidos,2*1024**2);assert.equal(bytesPuerta,0);assert.equal(recibida['x-kads-cuerpo'],'ticket-falso');assert.equal(recibida['content-type'],'video/mp4');assert.equal(ticket.metodo,'POST');
 const avance=await p.evaluate(async()=>{const valores=[];await window.kadsNube.enviar('/api/carga',{method:'POST',body:new Blob([new Uint8Array(1500000)]),onprogress:n=>valores.push(n)});return valores;});
 assert(avance.includes(100));assert(avance.some(n=>n>0 && n<100));
 // (T54, D-072) Supabase gratis solo guarda archivos de hasta 50 MB: 50 MB justos se suben; 51 MB se rechazan en el navegador, antes de enviar nada, y dicen el límite.
 const antes={llamadas,bytesSubidos,bytesPuerta};
 const justo=await p.evaluate(async()=>{const r=await fetch('/api/carga',{method:'POST',headers:{'Content-Type':'video/mp4'},body:new Blob([new Uint8Array(50*1024**2)],{type:'video/mp4'})});return {estado:r.status,ok:(await r.json()).ok};});
 assert.deepEqual(justo,{estado:200,ok:true});assert.equal(bytesSubidos-antes.bytesSubidos,50*1024**2);
 const despues={llamadas,bytesSubidos,bytesPuerta};
 const grande=await p.evaluate(async()=>{const r=await fetch('/api/carga',{method:'POST',headers:{'Content-Type':'video/mp4'},body:new Blob([new Uint8Array(51*1024**2)],{type:'video/mp4'})});return {estado:r.status,cuerpo:await r.json()};});
 assert.equal(grande.estado,413);assert.match(grande.cuerpo.error,/51 MB/);assert.match(grande.cuerpo.error,/50 MB/);assert.equal(grande.cuerpo.codigo,'ARCHIVO_MUY_GRANDE');
 const rechazo=await p.evaluate(async()=>{try{await window.kadsNube.enviar('/api/carga',{method:'POST',body:new Blob([new Uint8Array(51*1024**2)])});return {};}catch(e){return {mensaje:e.message,codigo:e.codigo};}});
 assert.match(rechazo.mensaje,/50 MB/);assert.equal(rechazo.codigo,'ARCHIVO_MUY_GRANDE');
 assert.deepEqual({llamadas,bytesSubidos,bytesPuerta},despues,'un archivo de 51 MB no debe llamar a la puerta ni a Supabase');
 // (SEG-004) Sesión vencida pero renovable: un cuerpo de 20 KB que la puerta rechaza por eso se reenvía completo, una sola vez, después de renovar la sesión (no se pierde lo escrito).
 const vencida=await p.evaluate(async()=>{const texto='x'.repeat(20*1024);const r=await fetch('/api/vencida',{method:'POST',headers:{'Content-Type':'text/plain'},body:texto});return {estado:r.status,cuerpo:await r.json()};});
 assert.equal(vencida.estado,200);assert.equal(vencida.cuerpo.largo,20*1024);assert.equal(renovaciones,1);assert.deepEqual(intentosVencida,[20*1024,20*1024]);
 await p.goto(`http://127.0.0.1:${s.address().port}/local`);assert.equal(await p.evaluate(()=>Boolean(window.kadsNube)),false);assert.deepEqual(fallos,[]);
 console.log('OK navegador: subida directa grande, 50 MB sí y 51 MB rechazados antes de enviar, sesión vencida renovada y cuerpo reenviado, progreso XHR, cuerpo sin video en la función, cabeceras y Mac sin transporte cloud.');
}finally{await browser.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
