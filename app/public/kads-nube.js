/* Subidas directas al bucket privado. Sin claves de servidor en el navegador. La Mac no activa este transporte. */
(() => {
 if(!document.querySelector('meta[name="kads-nube"][content="1"]') || window.kadsNube)return;
 const original=window.fetch.bind(window);
 /* El plan gratis de Supabase guarda archivos de hasta 50 MB (D-072). Se revisa AQUÍ, antes de enviar nada; la puerta (deploy/nube/puerta.mjs) lo revisa otra vez.
    Debe valer lo mismo que LIMITE_ARCHIVO de deploy/nube/comun.mjs (lo comprueba app/herramientas/probar-plan-gratis.mjs). */
 const LIMITE=50*1024*1024;
 const mb=bytes=>bytes>LIMITE && bytes-LIMITE<1048576?`un poco más de ${LIMITE/1048576} MB`:`${String(bytes/1048576>=10?Math.round(bytes/1048576):Math.round(bytes/104857.6)/10).replace('.',',')} MB`;
 const textoGrande=bytes=>`Ese archivo pesa ${mb(bytes)} y el plan gratis de Supabase solo deja guardar archivos de hasta ${LIMITE/1048576} MB. Hazlo más liviano (por ejemplo, un video más corto o con menos calidad) y vuelve a subirlo.`;
 /* (SEG-004) Sin una sesión que Supabase reconozca, la puerta no acepta cuerpos de más de 16 KB (codigo SESION_POR_RENOVAR si hay con qué renovarla).
    Una sesión vencida se renueva sola con cualquier pedido a /api/acceso/yo; después se reenvía el MISMO cuerpo, que sigue aquí en memoria: no se pierde lo escrito.
    Es seguro reenviar porque la puerta lo rechazó ANTES de encolarlo: no se ejecutó nada. Solo se reintenta una vez y solo con ese código. */
 const SIN_CUENTA=16*1024;
 const renovar=()=>original('/api/acceso/yo',{cache:'no-store',credentials:'same-origin'}).catch(()=>null);
 async function preparar(url,metodo,archivo,signal){
  const pedir=()=>original('/api/nube/subida',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ruta:url,metodo,bytes:archivo.size}),signal});
  let r=await pedir();
  if(r.status===401 || r.status===403){await renovar();r=await pedir();} // la subida se rechaza antes de reservar nada: repetirla es seguro
  const d=await r.json();if(!r.ok)throw new Error(d.error || 'No se pudo preparar la subida.');return d;
 }
 async function enviar(url,{method='POST',headers={},body,signal,onprogress}={}){
  const destino=new URL(url,location.href),ruta=destino.pathname+destino.search;
  const blob=body instanceof Blob?body:new Blob([body]);
  if(blob.size>LIMITE)throw Object.assign(new Error(textoGrande(blob.size)),{codigo:'ARCHIVO_MUY_GRANDE'});
  const t=await preparar(ruta,method,blob,signal);
  if(onprogress)await new Promise((ok,no)=>{
   const x=new XMLHttpRequest();x.open('PUT',t.url);x.setRequestHeader('Content-Type',blob.type || 'application/octet-stream');
   x.upload.onprogress=e=>e.lengthComputable && onprogress(Math.round(e.loaded/e.total*95));
   x.onload=()=>x.status>=200 && x.status<300?ok():no(new Error('No se pudo subir el archivo.'));
   x.onerror=()=>no(new Error('Se interrumpió la subida.'));x.onabort=()=>no(new DOMException('Cancelado','AbortError'));
   signal?.addEventListener('abort',()=>x.abort(),{once:true});x.send(blob);
  });else{const r=await original(t.url,{method:'PUT',body:blob,headers:{'Content-Type':blob.type || 'application/octet-stream'},signal});if(!r.ok)throw new Error('No se pudo subir el archivo.');}
  const hs=new Headers(headers);hs.set('x-kads-cuerpo',t.id);
  const r=await original(destino.href,{method,headers:hs,signal});onprogress?.(100);return r;
 }
 /* Demasiado grande: la respuesta que ya sabe leer la pantalla (un 413 con su texto), sin llamar a nadie. */
 const rechazoGrande=bytes=>new Response(JSON.stringify({error:textoGrande(bytes),codigo:'ARCHIVO_MUY_GRANDE',limite:LIMITE}),{status:413,headers:{'Content-Type':'application/json'}});
 window.kadsNube={enviar};
 window.fetch=async(input,init)=>{
  const req=new Request(input,init),u=new URL(req.url);
  if(u.origin!==location.origin || !u.pathname.startsWith('/api/') || u.pathname.startsWith('/api/nube/') || ['GET','HEAD'].includes(req.method))return original(input,init);
  // Un archivo que ya se sabe demasiado grande ni se lee entero: se rechaza antes de copiarlo a la memoria.
  if(init?.body instanceof Blob && init.body.size>LIMITE)return rechazoGrande(init.body.size);
  const b=await req.clone().blob();
  if(b.size>SIN_CUENTA && b.size<1024*1024) {
   const mandar=()=>original(u.href,{method:req.method,headers:req.headers,body:b,signal:req.signal,credentials:req.credentials,cache:req.cache});
   let r=await mandar();
   if(r.status===413 && (await r.clone().json().catch(()=>null))?.codigo==='SESION_POR_RENOVAR'){await renovar();r=await mandar();}
   return r;
  }
  if(b.size<1024*1024)return original(input,init);
  if(b.size>LIMITE)return rechazoGrande(b.size);
  return enviar(u.href,{method:req.method,headers:req.headers,body:b,signal:req.signal});
 };
})();
