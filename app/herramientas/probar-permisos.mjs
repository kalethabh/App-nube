// Prueba de permisos y de PRE-005 (T05): sin la migración de permisos, Kads se cierra en vez de abrir de más.
//   node app/herramientas/probar-permisos.mjs        (PUERTO=<n>, por defecto 4481: el Supabase falso)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { puedeSolicitud,puedeAccion } from '../server/lib/permisos.js';
import { volverSeguro,origenAcceso } from '../server/lib/acceso-google.js';
import { _paraPruebas,porteroAcceso,rutasAcceso,recargarConfigAcceso } from '../server/lib/acceso.js';
import { porteroAcciones } from '../server/lib/permisos.js';
import http from 'node:http';
import { SECCIONES,seccionesDePantalla,tienePermiso } from '../compartido/permisos.js';
const persona=secciones=>({rol:'empleado',secciones});
assert.equal(puedeAccion(persona(['shopify']),'/api/shopify/landing'),false);assert.equal(puedeAccion(persona(['landings','shopify']),'/api/shopify/landing'),true);assert.equal(puedeAccion(persona(['carpetas']),'/api/carpetas/a/desde',{tipo:'imagen-lote'}),false);assert.equal(puedeAccion(persona(['imagenes']),'/api/imagen-ads/video'),false);
assert.ok(puedeSolicitud(persona(['landings']),'/api/landings','POST'));
for(const ruta of ['/api/embudos','/landing/otro/index.html','/api/generaciones/embudo/borrar','/api/acceso/usuarios','/api/acceso/permisos.sql','/api/oficina/chat','/api/ruta-desconocida'])assert.equal(puedeSolicitud(persona(['imagenes']),ruta,'POST'),false,ruta);
assert.equal(puedeSolicitud(persona(['landings']),'/api/productos','GET'),true);
assert.equal(puedeSolicitud(persona(['landings']),'/api/productos','POST'),false);
assert.equal(puedeSolicitud(persona(['videos']),'/api/anuncios/video/edicion','PUT'),false);
assert.equal(puedeSolicitud(persona(['videos']),'/api/anuncios/video/editar/ia','POST'),false);
assert.equal(puedeSolicitud(persona(['editor']),'/api/anuncios/video/edicion','PUT'),true);
assert.equal(puedeSolicitud(persona(['oficina']),'/api/oficina/chat','POST'),false);
assert.equal(puedeSolicitud(persona(['tablero']),'/api/anuncios','GET'),true);
for(const s of SECCIONES)assert.ok(tienePermiso({activo:true,...persona([s.id])},...seccionesDePantalla(s.ruta)),s.id);
// PRE-005: sin la migración de permisos (permisosPreparados:false) ya no se abre de más: quien no es dueño no entra a ninguna sección
const sinMigrar={...persona([]),permisosPreparados:false};
for(const ruta of ['/api/landings','/api/productos','/api/acceso/usuarios'])for(const metodo of ['GET','POST'])assert.equal(puedeSolicitud(sinMigrar,ruta,metodo),false,`sin migración ${metodo} ${ruta}`);
assert.equal(puedeSolicitud({...persona(['landings']),permisosPreparados:false},'/api/landings','GET'),false);
assert.equal(puedeSolicitud({rol:'owner',permisosPreparados:false},'/api/landings','POST'),true);assert.equal(puedeSolicitud(sinMigrar,'/api/acceso/yo','GET'),true);assert.equal(puedeSolicitud(sinMigrar,'/api/acceso/salir','POST'),true);
assert.equal(puedeAccion(sinMigrar,'/api/imagen-ads/video'),false);assert.equal(puedeAccion(sinMigrar,'/api/acceso/salir'),true);assert.equal(puedeAccion({rol:'owner',permisosPreparados:false},'/api/imagen-ads/video'),true);
assert.equal(tienePermiso(sinMigrar,'landings'),false);assert.equal(tienePermiso({rol:'owner',permisosPreparados:false},'landings'),true);
assert.equal(tienePermiso(undefined,'landings'),false);assert.equal(tienePermiso({activo:false},'landings'),true);
assert.equal(volverSeguro('//otro.example'),'/');assert.equal(volverSeguro('/\\otro.example'),'/');assert.equal(volverSeguro('/\nmal'),'/');assert.equal(volverSeguro('/#/landings'),'/#/landings');
const regreso='/</script><script>fallar()</script>';
const html=_paraPruebas.PAGINA_ENTRAR(regreso),scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,1);new vm.Script(scripts[0][1]);
const literal=/location.href=(.*?);}/.exec(scripts[0][1])[1];assert.equal(vm.runInNewContext(literal),regreso);
console.log('OK servidor deniega módulos, medios, edición y administración sin permiso; permite dependencias de lectura');
console.log('OK catálogo y pantallas coherentes; sin redirección externa ni inyección en la página de acceso');

// ---------------------------------------------------------------------------------------------------------------------
// PRE-005 con el portero de verdad y un Supabase falso (sin internet, sin tocar nada real)
const PUERTO=Number(process.env.PUERTO) || 4481;
const ANON='clave-publica-falsa-de-prueba';
const jwt=sub=>`h.${Buffer.from(JSON.stringify({sub,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')}.s`;
const DUENO='11111111-1111-1111-1111-111111111111',EMPLEADO='22222222-2222-2222-2222-222222222222';
const T={[DUENO]:jwt(DUENO),[EMPLEADO]:jwt(EMPLEADO)};
const filas={[DUENO]:{rol:'owner',nombre:'Dueña',secciones:[]},[EMPLEADO]:{rol:'empleado',nombre:'Ana',secciones:['productos']}};
let modo='completo';const llamadas=[];
const base=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x'),cuerpo=(st,d)=>{res.writeHead(st,{'Content-Type':'application/json'});res.end(JSON.stringify(d));};
 const id=Object.keys(T).find(k=>`Bearer ${T[k]}`===req.headers.authorization);
 let b='';req.on('data',c=>b+=c);req.on('end',()=>{
  if(u.pathname==='/auth/v1/user')return id?cuerpo(200,{id,email:`${id.slice(0,2)}@x.co`}):cuerpo(401,{msg:'jwt'});
  if(u.pathname==='/auth/v1/token')return cuerpo(200,{access_token:T[EMPLEADO],refresh_token:'r',user:{id:EMPLEADO}});
  if(!u.pathname.startsWith('/rest/v1/rpc/'))return cuerpo(404,{message:'no existe'});
  const fn=u.pathname.split('/').pop();llamadas.push(fn);
  const ok=()=>cuerpo(200,[{...filas[id]}]);
  const falta={code:'PGRST202',message:'Could not find the function public.'+fn+' in the schema cache'};
  if(modo==='completo')return ok();
  if(modo==='sinFuncion')return ['kads_mi_acceso','kads_lista_accesos','kads_cambiar_acceso'].includes(fn)?cuerpo(404,falta):ok();
  if(modo==='sinColumna')return fn==='kads_mi_acceso'?cuerpo(400,{code:'42703',message:'column k.secciones does not exist'}):ok();
  if(modo==='sinFuncionCuentas')return cuerpo(404,falta);
  if(modo==='sinTabla')return fn==='kads_mi_acceso'?cuerpo(404,falta):cuerpo(404,{code:'42P01',message:'relation "public.kads_usuarios" does not exist'});
  if(modo==='sinTablaDirecta')return cuerpo(404,{code:'42P01',message:'relation "public.kads_usuarios" does not exist'});
  if(modo==='pasajero500')return cuerpo(500,{message:'internal error'});
  if(modo==='pasajero429')return cuerpo(429,{message:'rate limit'});
  if(modo==='pasajero502')return cuerpo(502,{message:'bad gateway'});
  if(modo==='pasajeroRed')return req.socket.destroy();
  if(modo==='pasajeroTrasFalta')return fn==='kads_mi_acceso'?cuerpo(404,falta):cuerpo(503,{message:'unavailable'});
  cuerpo(500,{});
 });
});
await new Promise(ok=>base.listen(PUERTO,'127.0.0.1',ok));
process.env.KADS_SUPABASE_URL=`http://127.0.0.1:${PUERTO}`;process.env.KADS_SUPABASE_ANON=ANON;
const dejar=()=>{base.close();base.closeAllConnections?.();delete process.env.KADS_SUPABASE_URL;delete process.env.KADS_SUPABASE_ANON;recargarConfigAcceso();};
try{
 recargarConfigAcceso();
 const usar=m=>{modo=m;recargarConfigAcceso();llamadas.length=0;}; // recargar vacía las cachés de sesión y de rol
 const llamar=(ruta,{metodo='GET',quien=EMPLEADO,html=false}={})=>new Promise(async ok=>{
  const req={path:ruta.split('?')[0],url:ruta,originalUrl:ruta,method:metodo,headers:{cookie:`kads_sesion=${T[quien]}`,...(html?{accept:'text/html'}:{})},socket:{},secure:false,body:{}};
  const sal={st:200,cuerpo:null,paso:false};
  const fin=()=>ok(sal),res={set(){return res;},append(){return res;},status(n){sal.st=n;return res;},type(){return res;},json(d){sal.cuerpo=d;fin();},send(t){sal.cuerpo=t;fin();},redirect(c,u){sal.st=c;sal.donde=u;fin();},end(){fin();}};
  try{await porteroAcceso(req,res,()=>{sal.paso=true;sal.cuenta=req.cuenta;fin();});}catch(e){sal.error=e.message;fin();}
 });
 const SECC=['/api/productos','/api/landings','/api/embudos','/api/imagen-ads/lotes','/api/chat-imagenes/x','/api/anuncios','/api/editor/x','/api/biblioteca','/api/dashboard','/api/saldo','/api/sep/x','/api/shopify/landing','/api/carpetas','/api/investigacion','/api/aprendizajes','/api/oficina/chat','/api/inspiracion/x','/api/tablero','/api/estilos','/api/acceso/usuarios','/api/claves','/archivos/biblioteca/a.png'];
 const SQL_PERMISOS='deploy/supabase-permisos-google.sql',SQL_CUENTAS='deploy/supabase-kads.sql';
 const interno=t=>/PGRST|42P01|42703|schema cache|relation|column|127\.0\.0\.1|ECONN|abort|fetch failed|kads_mi_/i.test(typeof t==='string'?t:JSON.stringify(t));

 // (a) falta la función o la columna de permisos
 for(const m of ['sinFuncion','sinColumna']){
  usar(m);
  for(const ruta of SECC)for(const metodo of ['GET','POST']){
   const r=await llamar(ruta,{metodo});
   assert.equal(r.st,403,`${m} empleado ${metodo} ${ruta}: ${JSON.stringify(r.cuerpo)}`);assert.equal(r.paso,false,`${m} ${ruta}`);
   assert.equal(r.cuerpo?.codigo,'PERMISOS_SIN_PREPARAR',`${m} ${ruta}`);assert.ok(r.cuerpo.error && r.cuerpo.error.includes(SQL_PERMISOS),`${m} ${ruta}: nombra el SQL`);assert.ok(!interno(r.cuerpo),`${m} ${ruta}: sin detalles internos`);
  }
  const yo=await llamar('/api/acceso/yo');assert.equal(yo.paso,true);assert.equal(yo.cuenta.permisosPreparados,false);assert.equal(yo.cuenta.rol,'empleado');
  const salir=await llamar('/api/acceso/salir',{metodo:'POST'});assert.equal(salir.paso,true,'quien no es dueño aún puede salir');
  for(const ruta of SECC){const r=await llamar(ruta,{quien:DUENO,metodo:'POST'});assert.equal(r.paso,true,`${m} el dueño entra a ${ruta}: ${JSON.stringify(r.cuerpo)}`);assert.equal(r.cuenta.permisosPreparados,false);}
  assert.ok(llamadas.includes('kads_mi_rol'),'el dueño se reconoce por su rol (kads_mi_rol)');
  // la acción entre dos secciones tampoco se abre
  const acc=await new Promise(ok=>{const sal={};porteroAcciones({method:'POST',path:'/api/shopify/landing',cuenta:{rol:'empleado',secciones:[],permisosPreparados:false},body:{}},{status(n){sal.st=n;return this;},json(d){sal.cuerpo=d;ok(sal);}},()=>ok({paso:true}));});
  assert.equal(acc.st,403);assert.equal(acc.cuerpo.codigo,'PERMISOS_SIN_PREPARAR');
 }
 // (b) falta la tabla o la función de cuentas: nadie entra, y se dice qué SQL falta
 for(const m of ['sinFuncionCuentas','sinTabla','sinTablaDirecta'])for(const quien of [DUENO,EMPLEADO]){
  usar(m);
  for(const ruta of ['/api/productos','/api/acceso/yo','/api/acceso/usuarios']){
   const r=await llamar(ruta,{quien});
   assert.equal(r.st,503,`${m} ${ruta}`);assert.equal(r.paso,false,`${m} ${ruta}`);assert.equal(r.cuerpo?.codigo,'CUENTAS_SIN_PREPARAR',`${m} ${ruta}`);assert.ok(r.cuerpo.error.includes(SQL_CUENTAS),`${m} ${ruta}: nombra el SQL`);assert.ok(!interno(r.cuerpo),`${m} ${ruta}: sin detalles internos`);
  }
  const h=await llamar('/',{quien,html:true});
  assert.equal(h.st,503);assert.equal(h.paso,false);assert.ok(typeof h.cuerpo==='string' && h.cuerpo.includes(SQL_CUENTAS),'la página de entrada dice qué SQL falta');assert.ok(!interno([...h.cuerpo.matchAll(/<p[^>]*>([^<]*)<\/p>/g)].map(x=>x[1]).join(' ')),'la página no muestra detalles internos');
 }
 // un fallo pasajero de Supabase NO es «falta la migración»: ni se abre, ni se cierra por error, ni se recuerda
 for(const m of ['pasajero500','pasajero429','pasajero502','pasajeroRed','pasajeroTrasFalta']){
  usar(m);
  const r=await llamar('/api/productos');
  assert.equal(r.st,503,m);assert.equal(r.paso,false,m);assert.equal(r.cuerpo?.codigo,undefined,`${m}: no es un aviso de SQL`);assert.ok(!/\.sql/i.test(r.cuerpo?.error||''),`${m}: no manda a correr SQL`);assert.ok(!interno(r.cuerpo),`${m}: sin detalles internos`);
  if(m!=='pasajeroTrasFalta')assert.ok(!llamadas.includes('kads_mi_rol'),`${m}: no se prueba el rol de respaldo`);
  modo='completo'; // al volver Supabase, la cuenta entra de inmediato: el fallo no quedó guardado
  const despues=await llamar('/api/productos');assert.equal(despues.paso,true,`${m}: se recupera sola`);assert.equal(despues.cuenta.permisosPreparados,true);
 }
 // con todo preparado, nada cambia
 usar('completo');
 let r=await llamar('/api/productos');assert.equal(r.paso,true);assert.equal(r.cuenta.permisosPreparados,true);
 r=await llamar('/api/landings');assert.equal(r.st,403);assert.equal(r.cuerpo.codigo,undefined);assert.match(r.cuerpo.error,/No tienes permiso/);
 r=await llamar('/api/acceso/usuarios');assert.equal(r.st,403);assert.equal(r.cuerpo.codigo,undefined);
 r=await llamar('/api/landings',{quien:DUENO});assert.equal(r.paso,true);

 // la entrada con clave: si faltan las cuentas, nadie entra (ni se guarda su sesión) y dice qué SQL falta
 const rutas={};const lista=m=>(ruta,...h)=>{rutas[`${m} ${ruta}`]=h.at(-1);};
 rutasAcceso({get:lista('GET'),post:lista('POST'),put:lista('PUT'),delete:lista('DELETE')},(q,s,n)=>n());
 const entrar=async()=>{const sal={st:200,cookies:[]};await new Promise(async ok=>{const res={set(){return res;},status(n){sal.st=n;return res;},append(k,v){sal.cookies.push(v);return res;},json(d){sal.cuerpo=d;ok();}};await rutas['POST /api/acceso/entrar']({body:{correo:'ana@x.co',clave:'x'.repeat(8)},headers:{},socket:{},secure:false,is:()=>false},res);});return sal;};
 usar('sinFuncionCuentas');let e=await entrar();
 assert.equal(e.st,503);assert.equal(e.cuerpo.codigo,'CUENTAS_SIN_PREPARAR');assert.ok(e.cuerpo.error.includes(SQL_CUENTAS));assert.equal(e.cookies.length,0,'no guarda la sesión');assert.ok(!interno(e.cuerpo));
 usar('sinFuncion');e=await entrar();assert.equal(e.st,200);assert.ok(e.cookies.length>=2,'con solo los permisos sin preparar, entra (su sección se cierra después)');
 usar('pasajero500');e=await entrar();assert.equal(e.st,200,'un fallo pasajero no impide entrar con clave: la sesión se revisa en cada pedido');
 usar('completo');e=await entrar();assert.equal(e.st,200);assert.ok(e.cookies.length>=2);
 // el dueño, sin la migración, ve en Usuarios qué SQL falta (la lista vuelve con permisosPreparados:false y el archivo)
 const lista2=async()=>{let d;await rutas['GET /api/acceso/usuarios']({cuenta:{token:T[DUENO],rol:'owner'}},{set(){return this;},status(){return this;},json(x){d=x;}});return d;};
 usar('sinFuncion');let u=await lista2();assert.equal(u.permisosPreparados,false);assert.equal(u.falta,SQL_PERMISOS);assert.equal(u.codigo,'PERMISOS_SIN_PREPARAR');assert.ok(llamadas.includes('kads_lista_usuarios'));
 usar('completo');u=await lista2();assert.equal(u.permisosPreparados,true);assert.equal(u.falta,undefined);
}finally{dejar();}
console.log('OK PRE-005: sin la función o la columna de permisos, quien no es dueño recibe 403 PERMISOS_SIN_PREPARAR en cada sección y el dueño entra por su rol');
console.log('OK PRE-005: sin la tabla o la función de cuentas, nadie entra y se dice qué SQL falta, sin detalles internos; un fallo pasajero no se confunde con eso');
