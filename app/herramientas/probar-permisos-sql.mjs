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
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);create table auth.identities(user_id uuid,provider text,identity_data jsonb);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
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
 console.log('OK reserva: primer visitante pendiente, Google verificado del correo reservado, metadatos falsos sin poder, un solo admin y conservación del existente');
 console.log('OK SQL real en PostgreSQL aislado: migración repetible, cuentas pendientes sin permisos, concesión y revocación');
 console.log('OK RLS y funciones: empleado no lee la tabla ni asigna permisos; no se modifica al administrador ni se aceptan secciones falsas');
} finally {await db.close();}
