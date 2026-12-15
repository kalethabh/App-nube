// Ejecuta las migraciones reales en PostgreSQL aislado (PGlite); no se conecta a Supabase.
import assert from 'node:assert/strict';
import {sqlCuentas,correoAdmin} from '../server/lib/cuentas-sql.js';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL,fileURLToPath } from 'node:url';
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {PGlite}=await import(pathToFileURL(path.join(process.env.PGLITE_PACKAGE_PATH,'dist/index.js')).href);
const db=new PGlite();
const owner='11111111-1111-1111-1111-111111111111',empleado='22222222-2222-2222-2222-222222222222';
try {
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);create table auth.identities(user_id uuid,provider text,identity_data jsonb);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
 await db.query('insert into auth.users values($1,$2,$3),($4,$5,$3)',[owner,'owner@example.test','{}',empleado,'staff@example.test']);
 for(let n=0;n<2;n++){await db.exec(fs.readFileSync(path.join(raiz,'deploy/supabase-kads.sql'),'utf8'));await db.exec(fs.readFileSync(path.join(raiz,'deploy/supabase-permisos-google.sql'),'utf8'));}
 const como=async id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
 assert.equal(correoAdmin("bad'; select 1;--@x.test"),null);
 await db.exec('set role anon');assert.equal((await db.query('select * from kads_estado_acceso()')).rows[0].administrador_preparado,false);
 await assert.rejects(()=>db.query('select * from kads_admin_reserva'),/permission denied/);
 await db.exec('reset role');await db.exec(sqlCuentas('OWNER@example.test'));
 await db.query("insert into auth.identities values($1,'google',$2),($3,'google',$4)",[owner,{email:'owner@example.test',email_verified:false},empleado,{email:'staff@example.test',email_verified:true}]);
 await db.query('update auth.users set raw_user_meta_data=$1 where id=$2',[{role:'owner',email:'owner@example.test'},empleado]);
 await db.exec('set role authenticated');await como(empleado);assert.equal((await db.query('select * from kads_mi_acceso()')).rows[0].rol,'pendiente','Quien entra primero no se hace administrador');
 await como(owner);assert.equal((await db.query('select * from kads_mi_acceso()')).rows[0].rol,'pendiente','Google sin correo verificado no reclama administración');
 await db.exec('reset role');await db.query("update auth.identities set identity_data=$1 where user_id=$2",[{email:'owner@example.test',email_verified:true},owner]);
 await db.exec('set role authenticated');await como(owner);assert.equal((await db.query('select * from kads_mi_acceso()')).rows[0].rol,'owner');
 await assert.rejects(()=>db.query("update kads_admin_reserva set correo='staff@example.test'"),/permission denied/);

 await como(empleado);let acceso=(await db.query('select * from kads_mi_acceso()')).rows[0];assert.equal(acceso.rol,'pendiente');assert.deepEqual(acceso.secciones,[]);
 await assert.rejects(()=>db.query('select * from kads_lista_accesos()'),/Solo el administrador/);
 await assert.rejects(()=>db.query('select kads_cambiar_acceso($1,$2,$3)',[empleado,'empleado',['landings']]),/Solo el administrador/);
 await assert.rejects(()=>db.query("update kads_usuarios set secciones='{landings}'"),/permission denied/);
 await como(owner);await db.query('select kads_cambiar_acceso($1,$2,$3)',[empleado,'empleado',['landings','embudo','landings']]);
 await como(empleado);acceso=(await db.query('select * from kads_mi_acceso()')).rows[0];assert.equal(acceso.rol,'empleado');assert.deepEqual(acceso.secciones,['embudo','landings']);
 await como(owner);await assert.rejects(()=>db.query('select kads_cambiar_acceso($1,$2,$3)',[owner,'empleado',[]]),/administrador/);
 await assert.rejects(()=>db.query('select kads_cambiar_acceso($1,$2,$3)',[empleado,'owner',[]]),/rol no existe/);
 await assert.rejects(()=>db.query('select kads_cambiar_acceso($1,$2,$3)',[empleado,'empleado',['inexistente']]),/Secciones inválidas/);
 await db.query('select kads_cambiar_acceso($1,$2,$3)',[empleado,'empleado',[]]);await como(empleado);assert.deepEqual((await db.query('select * from kads_mi_acceso()')).rows[0].secciones,[]);
 await db.exec('reset role');
 await db.exec(sqlCuentas('owner@example.test')); // repetible, sin perder permisos ni cambiar al dueño
 await assert.rejects(()=>db.exec(sqlCuentas('staff@example.test')),/administrador diferente/);await db.exec('rollback');
 assert.equal((await db.query('select correo from kads_admin_reserva')).rows[0].correo,'owner@example.test');
 await assert.rejects(()=>db.query("update kads_usuarios set rol='owner' where id=$1",[empleado]),/duplicate key/);
 await db.query('delete from auth.identities where user_id=$1',[owner]);await db.exec(fs.readFileSync(path.join(raiz,'deploy/supabase-kads.sql'),'utf8'));
 await db.exec('set role authenticated');await como(owner);assert.equal((await db.query('select * from kads_mi_acceso()')).rows[0].rol,'owner','El administrador existente se conserva');

 // ---- Motor en la nube (T12): estado del motor, tamaño de los datos y copia externa ----
 await db.exec('reset role');
 const leer=f=>fs.readFileSync(path.join(raiz,f),'utf8');
 const cadena=['deploy/supabase-kads.sql','deploy/supabase-permisos-google.sql','deploy/supabase-motor.sql','deploy/supabase-motor-2.sql'];
 const aplicar=async()=>{for(const f of cadena)await db.exec(leer(f));};
 for(let n=0;n<2;n++)await db.exec(leer('deploy/supabase-motor.sql')); // lo que ya existe, dos veces
 const [A,B]=['aaaaaaaa-0000-0000-0000-00000000000a','bbbbbbbb-0000-0000-0000-00000000000b'];
 const pedido='cccccccc-0000-0000-0000-00000000000c',subida='dddddddd-0000-0000-0000-00000000000d';
 await db.query("update kads_motor_lider set dueno=$1,cerca=7,vence='2030-01-01T00:00:00Z' where id=1",[A]);
 await db.query("insert into kads_motor_estado(id,objeto,cerca,actualizado) values(1,'respaldo-previo',7,'2026-12-01T10:00:00Z')");
 await db.query("insert into kads_motor_pedidos(id,cliente,sobre,estado,cerca,vence) values($1,'cliente','sobre-cifrado','listo',7,'2030-01-01T00:00:00Z')",[pedido]);
 await db.query("insert into kads_motor_tramos(pedido,n,sobre) values($1,1,'tramo-cifrado')",[pedido]);
 await db.query("insert into kads_motor_subidas(id,usuario,ruta,metodo,objeto,vence) values($1,$2,'/ruta','PUT','obj','2030-01-01T00:00:00Z')",[subida,owner]);
 const foto=async()=>JSON.stringify([
  (await db.query('select id,dueno,cerca,vence from kads_motor_lider')).rows,(await db.query('select id,objeto,cerca,actualizado from kads_motor_estado')).rows,
  (await db.query('select * from kads_motor_pedidos')).rows,(await db.query('select * from kads_motor_tramos')).rows,(await db.query('select * from kads_motor_subidas')).rows,
  (await db.query('select id,correo,rol from kads_usuarios order by id')).rows]);
 const antes=await foto();
 await assert.rejects(()=>db.query('select fase from kads_motor_lider'),/column "fase" does not exist/,'Antes del SQL nuevo no existe la columna');
 await aplicar();await aplicar(); // los cuatro SQL en orden, dos veces seguidas
 assert.equal(await foto(),antes,'Correr los SQL dos veces no cambia ningún dato existente');
 let l=(await db.query('select fase,fase_desde from kads_motor_lider')).rows[0];assert.equal(l.fase,'apagado');assert(l.fase_desde);
 let e=(await db.query('select copia_externa,bytes_activos from kads_motor_estado')).rows[0];assert.deepEqual(e,{copia_externa:null,bytes_activos:null});
 console.log('OK motor: los SQL actuales y el nuevo corren dos veces seguidos sin error y sin cambiar un solo dato');

 // Cerrado a personas: anónimo, empleado y dueño no leen, crean, cambian ni borran ninguna tabla, ni llaman ninguna función del motor.
 const tablas=(await db.query("select tablename from pg_tables where schemaname='public' and tablename like 'kads\\_%' order by 1")).rows.map(r=>r.tablename);
 for(const t of ['kads_usuarios','kads_admin_reserva','kads_motor_lider','kads_motor_pedidos','kads_motor_tramos','kads_motor_estado','kads_motor_subidas'])assert(tablas.includes(t),t);
 const columna=Object.fromEntries((await db.query("select distinct on(table_name) table_name,column_name from information_schema.columns where table_schema='public' and table_name like 'kads\\_%' order by table_name,ordinal_position")).rows.map(r=>[r.table_name,r.column_name]));
 const funciones=(await db.query(`select p.proname,p.prosecdef,p.proconfig,format('public.%I(%s)',p.proname,coalesce((select string_agg('null::'||format_type(t,null),',') from unnest(string_to_array(p.proargtypes::text,' ')::oid[]) t where t::text<>''),'')) as llamada
  from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'kads\\_motor\\_%' order by 1`)).rows;
 const nombres=funciones.map(f=>f.proname);
 for(const f of ['arrendar','encolar','tomar','contestar','tramo','guardar','soltar','usar_subida','nueva_subida','cancelar','fase','medir','copia_externa'])assert(nombres.includes('kads_motor_'+f),'falta kads_motor_'+f);
 for(const f of funciones){assert(f.prosecdef,f.proname+' debe ser security definer');assert(f.proconfig?.some(c=>c.startsWith('search_path=')),f.proname+' debe fijar search_path');}
 const quienes=[['anon',null],['authenticated',empleado],['authenticated',owner]];
 let rechazos=0;
 for(const [rol,id] of quienes){
  await db.exec('reset role');await db.exec(`set role ${rol}`);if(id)await como(id);
  for(const t of tablas){const c=columna[t];
   for(const sql of [`select * from public.${t}`,`insert into public.${t} default values`,`update public.${t} set ${c}=${c}`,`delete from public.${t}`]){await assert.rejects(()=>db.query(sql),/permission denied/,`${rol}/${id} no debe poder: ${sql}`);rechazos++;}}
  for(const f of funciones.filter(f=>f.proname!=='kads_motor_turno_cambia')){await assert.rejects(()=>db.query(`select * from ${f.llamada}`),/permission denied/,`${rol}/${id} no debe llamar ${f.proname}`);rechazos++;}
 }
 await db.exec('reset role');
 for(const f of funciones){
  const p=(await db.query("select has_function_privilege('service_role',$1::regprocedure,'execute') s,has_function_privilege('anon',$1::regprocedure,'execute') a,has_function_privilege('authenticated',$1::regprocedure,'execute') u",[f.llamada.replace(/null::/g,'')])).rows[0];
  assert.deepEqual([p.a,p.u],[false,false],f.proname+' no debe estar abierta a personas');
  if(f.proname!=='kads_motor_turno_cambia')assert.equal(p.s,true,f.proname+' debe estar abierta a la llave de servicio'); // la única que no se llama a mano es el disparador del turno
 }
 for(const t of tablas.filter(t=>t.startsWith('kads_motor_')))assert.equal((await db.query("select has_table_privilege('service_role',$1,'select,insert,update,delete') ok",['public.'+t])).rows[0].ok,true,t);
 console.log(`OK motor: ${rechazos} intentos de anónimo, empleado y dueño rechazados (${tablas.length} tablas x leer, crear, cambiar y borrar; ${funciones.length} funciones del motor); solo la llave de servicio puede`);

 // Comportamiento, siempre con la llave de servicio.
 const llave=async()=>{await db.exec('reset role');await db.exec('set role service_role');};
 const sc=async(sql,p)=>{await llave();return (await db.query(sql,p)).rows;};
 const admin=async(sql,p)=>{await db.exec('reset role');await db.query(sql,p);await llave();};
 const turno=async()=>(await sc('select fase,fase_desde,dueno,cerca,vence>now() as vigente from kads_motor_lider'))[0];
 // Lo que la puerta decide con esos datos (masterplan/datos.md, «Qué se muestra»).
 const mostrar=t=>!t.vigente?(t.fase==='apagado'?'apagado':'falla'):(t.fase==='listo'?'listo':'preparandose');
 await admin("update kads_motor_lider set vence=now()-interval '1 minute' where id=1");
 assert.equal(mostrar(await turno()),'apagado','Sin turno y apagado: apagado');
 const f1=(await sc('select kads_motor_arrendar($1) as f',[A]))[0].f;assert.equal(String(f1),'8');
 assert.equal(mostrar(await turno()),'preparandose','Acaba de tomar el turno: preparándose');
 // Quien no tiene el turno vigente no anota nada.
 assert.equal((await sc("select kads_motor_fase($1,$2,'listo') as r",[B,f1]))[0].r,false);
 assert.equal((await sc("select kads_motor_fase($1,$2,'listo') as r",[A,String(Number(f1)+1)]))[0].r,false,'Un turno de otra generación no sirve');
 assert.equal((await sc('select kads_motor_medir($1,$2,5000) as r',[B,f1]))[0].r,false);
 assert.equal((await sc('select kads_motor_medir(null,null,5000) as r'))[0].r,false);
 assert.equal((await turno()).fase,'apagado');assert.equal((await sc('select bytes_activos from kads_motor_estado'))[0].bytes_activos,null);
 await assert.rejects(()=>sc("select kads_motor_fase($1,$2,'apagado')",[A,f1]),/fase/,'Apagado solo se deja soltando el turno');
 await assert.rejects(()=>sc("select kads_motor_fase($1,$2,'inventada')",[A,f1]),/fase/);
 // Encender en orden.
 assert.equal((await sc("select kads_motor_fase($1,$2,'preparando') as r",[A,f1]))[0].r,true);
 let t=await turno();assert.equal(t.fase,'preparando');assert.equal(mostrar(t),'preparandose');
 assert.equal((await sc('select kads_motor_medir($1,$2,4400000000) as r',[A,f1]))[0].r,true);
 assert.equal((await sc('select bytes_activos::text b from kads_motor_estado'))[0].b,'4400000000','Más de 4 GB caben (bigint)');
 await assert.rejects(()=>sc('select kads_motor_medir($1,$2,-1)',[A,f1]),/tamaño/);
 assert.equal((await sc("select kads_motor_fase($1,$2,'listo') as r",[A,f1]))[0].r,true);
 assert.equal(mostrar(await turno()),'listo');
 assert.equal((await sc("select kads_motor_guardar($1,$2,'respaldo-nuevo') as r",[A,f1]))[0].r,true);
 e=(await sc('select objeto,bytes_activos::text b from kads_motor_estado'))[0];assert.deepEqual(e,{objeto:'respaldo-nuevo',b:'4400000000'},'Guardar un respaldo no borra el tamaño anotado');
 // Copia fuera de Supabase: la anota el comando de copia, sin turno.
 assert.equal((await sc("select kads_motor_copia_externa('2026-12-10T08:00:00Z') as r"))[0].r,true);
 assert.equal((await sc("select copia_externa=timestamptz '2026-12-10T08:00:00Z' as ok from kads_motor_estado"))[0].ok,true);
 await sc("select kads_motor_copia_externa('2026-12-01T08:00:00Z')");
 assert.equal((await sc("select copia_externa=timestamptz '2026-12-10T08:00:00Z' as ok from kads_motor_estado"))[0].ok,true,'Una fecha más vieja no retrocede la última copia');
 await sc("select kads_motor_copia_externa(now()+interval '3 days')");
 assert.equal((await sc('select copia_externa<=now() as ok from kads_motor_estado'))[0].ok,true,'Una fecha del futuro no se acepta como es');
 await assert.rejects(()=>sc('select kads_motor_copia_externa(null)'),/fecha/);
 // Apagar en orden: soltar conserva su firma y su efecto, y deja «apagado».
 assert.equal((await sc('select kads_motor_soltar($1,$2) as r',[B,f1]))[0].r,false);
 assert.equal((await sc('select kads_motor_soltar($1,$2) as r',[A,'999']))[0].r,false);
 assert.equal((await turno()).fase,'listo','Soltar con un turno ajeno no apaga a nadie');
 assert.equal((await sc('select kads_motor_soltar($1,$2) as r',[A,f1]))[0].r,true);
 t=await turno();assert.equal(t.fase,'apagado');assert.equal(t.vigente,false);assert.equal(mostrar(t),'apagado');
 // Caída: el turno vence sin soltarlo.
 const f2=(await sc('select kads_motor_arrendar($1) as f',[A]))[0].f;
 await sc("select kads_motor_fase($1,$2,'preparando')",[A,f2]);
 await admin("update kads_motor_lider set vence=now()-interval '1 second' where id=1");
 assert.equal(mostrar(await turno()),'falla','Se venció preparando: falla');
 assert.equal((await sc("select kads_motor_fase($1,$2,'listo') as r",[A,f2]))[0].r,false,'Vencido no puede anotar');
 assert.equal((await sc('select kads_motor_medir($1,$2,1) as r',[A,f2]))[0].r,false);
 assert.equal((await sc('select kads_motor_soltar($1,$2) as r',[A,f2]))[0].r,true);
 assert.equal((await turno()).fase,'preparando','Vencido, soltar no borra la señal de falla');
 assert.equal(mostrar(await turno()),'falla');
 await admin("update kads_motor_lider set fase='listo' where id=1");
 assert.equal(mostrar(await turno()),'falla','Se venció listo: falla');
 // Otro motor toma el turno: no hereda el «listo» del anterior.
 const f3=(await sc('select kads_motor_arrendar($1) as f',[B]))[0].f;assert.equal(String(f3),String(Number(f2)+1));
 t=await turno();assert.equal(t.fase,'apagado');assert.equal(mostrar(t),'preparandose');
 assert.equal((await sc("select kads_motor_fase($1,$2,'listo') as r",[A,f2]))[0].r,false,'El motor anterior ya no anota');
 const d1=(await turno()).fase_desde;await sc("select kads_motor_fase($1,$2,'preparando')",[B,f3]);
 // Renovar el turno no cambia la fase.
 await sc('select kads_motor_arrendar($1)',[B]);assert.equal((await turno()).fase,'preparando');assert.equal(String((await turno()).cerca),String(f3));
 assert(+(await turno()).fase_desde>=+d1);
 // Fallas seguidas: un motor distinto que encuentra al anterior sin salir en orden suma una; llegar a listo la borra.
 const fallas=async()=>(await sc('select fallas,ultima_falla from kads_motor_lider'))[0];
 const C='00000000-0000-4000-8000-00000000000c',D='00000000-0000-4000-8000-00000000000d';
 const antesF=(await fallas()).fallas;
 await admin("update kads_motor_lider set vence=now()-interval '1 second' where id=1");
 const f4=(await sc('select kads_motor_arrendar($1) as f',[C]))[0].f;
 assert.equal((await fallas()).fallas,antesF+1,'El anterior quedó en «preparando» sin soltar: es una falla');assert((await fallas()).ultima_falla);
 assert.equal((await sc("select kads_motor_fase($1,$2,'listo') as r",[C,f4]))[0].r,true);assert.equal((await fallas()).fallas,0,'Listo borra la cuenta');
 // El mismo motor que retoma su turno vencido no pierde la señal.
 await admin("update kads_motor_lider set vence=now()-interval '1 second' where id=1");
 const f5=(await sc('select kads_motor_arrendar($1) as f',[C]))[0].f;assert.equal(String(f5),String(Number(f4)+1));
 assert.equal((await turno()).fase,'listo','El mismo dueño conserva su fase');assert.equal((await fallas()).fallas,0);
 await admin("update kads_motor_lider set vence=now()-interval '1 second' where id=1");assert.equal(mostrar(await turno()),'falla');
 // Salir en orden y que entre otro no es una falla.
 await sc('select kads_motor_arrendar($1)',[C]);const tc=await turno();await sc('select kads_motor_soltar($1,$2)',[C,tc.cerca]);
 await sc('select kads_motor_arrendar($1)',[D]);assert.equal((await fallas()).fallas,0);
 console.log('OK motor: sin turno no se anota nada; apagado en orden; falla si el turno vence sin soltar; un motor nuevo no hereda la fase del anterior; tamaño y copia externa anotados');

 // Volver a pegar los SQL en orden, con el motor ya funcionando, no pierde datos ni cambia los permisos.
 await db.exec('reset role');const t0=await foto();await aplicar();assert.equal(await foto(),t0);
 await db.exec('reset role');
 assert.equal((await db.query("select pg_get_functiondef('public.kads_motor_soltar(uuid,bigint)'::regprocedure) ~ 'apagado' as ok")).rows[0].ok,true,'Soltar sigue dejando «apagado» tras repetir los cuatro SQL');
 console.log('OK motor: repetir los cuatro SQL en orden conserva todo y soltar sigue dejando «apagado»');
 console.log('OK reserva: primer visitante pendiente, Google verificado del correo reservado, metadatos falsos sin poder, un solo admin y conservación del existente');
 console.log('OK SQL real en PostgreSQL aislado: migración repetible, cuentas pendientes sin permisos, concesión y revocación');
 console.log('OK RLS y funciones: empleado no lee la tabla ni asigna permisos; no se modifica al administrador ni se aceptan secciones falsas');
} finally {await db.close();}
