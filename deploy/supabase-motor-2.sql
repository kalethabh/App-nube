-- ESTADO DEL MOTOR EN LA NUBE (2026-12-15) · Segundo SQL del motor
--
-- Para qué sirve: que Kads sepa decirte si el motor está apagado, preparándose o con una falla; cuánto pesan
-- los datos que se descargan al encender; y cuándo fue la última copia que guardaste fuera de Supabase.
--
-- En qué proyecto se pega: SOLO en el Supabase propio de Kads Studio (el mismo donde ya pegaste los otros SQL),
-- nunca en el de otra app.
--
-- En qué orden: este va ÚLTIMO. Antes deben estar pegados, en este orden:
--   1. supabase-kads.sql
--   2. supabase-permisos-google.sql
--   3. supabase-motor.sql
--   4. supabase-motor-2.sql  (este archivo)
-- Si algún día vuelves a pegar el 3, vuelve a pegar este después: el 3 deja la función de apagado en su versión vieja.
--
-- Cómo se pega: Supabase › tu proyecto de Kads › SQL Editor › New query › pega TODO este archivo › Run.
--
-- Qué debes ver: abajo, «Success. No rows returned» (salió bien). Si ves un error en rojo que dice
-- «Primero pega ...», te falta uno de los SQL anteriores: pégalo y vuelve a correr este.
-- Se puede correr más de una vez sin problema: solo agrega, no borra ni cambia nada de lo que ya tienes.
--
-- Seguridad: nadie entra a estas tablas ni funciones desde el navegador. Solo la llave de servicio
-- (la puerta de Vercel y el motor) puede usarlas, y el motor solo anota si tiene el turno vigente.

begin;

do $$
begin
 if to_regclass('public.kads_motor_lider') is null or to_regclass('public.kads_motor_estado') is null
  or to_regprocedure('public.kads_motor_soltar(uuid,bigint)') is null then
  raise exception 'Primero pega supabase-kads.sql, supabase-permisos-google.sql y supabase-motor.sql, en ese orden; después pega este.';
 end if;
end $$;

-- En qué fase está el motor (apagado, preparando, listo) y desde cuándo; cuánto pesan los datos activos; la última copia externa.
alter table public.kads_motor_lider
 add column if not exists fase text not null default 'apagado' check (fase in ('apagado','preparando','listo')),
 add column if not exists fase_desde timestamptz not null default now(),
 add column if not exists fallas integer not null default 0 check (fallas >= 0),
 add column if not exists ultima_falla timestamptz;
alter table public.kads_motor_estado
 add column if not exists copia_externa timestamptz,
 add column if not exists bytes_activos bigint check (bytes_activos is null or bytes_activos >= 0);

-- Cuando OTRO motor toma el turno (otro dueño; el mismo que se atrasó no cuenta), la fase vuelve a «apagado»: no hereda el
-- «listo» del anterior. Si el anterior no salió en orden, se cuenta una falla; llegar a «listo» pone la cuenta en cero.
create or replace function public.kads_motor_turno_cambia() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.dueno is distinct from old.dueno then
  if old.dueno is not null and old.fase<>'apagado' then new.fallas:=old.fallas+1; new.ultima_falla:=now(); end if;
  new.fase:='apagado'; new.fase_desde:=now();
 end if;
 return new;
end $$;
create or replace trigger kads_motor_turno_cambia before update on public.kads_motor_lider
 for each row execute function public.kads_motor_turno_cambia();

-- El motor anota «preparando» o «listo», solo si tiene el turno vigente. «apagado» solo se deja soltando el turno.
create or replace function public.kads_motor_fase(p_dueno uuid,p_cerca bigint,p_fase text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_fase is null or p_fase not in ('preparando','listo') then raise exception 'fase no válida: solo preparando o listo'; end if;
 update public.kads_motor_lider set fase=p_fase,fallas=case when p_fase='listo' then 0 else fallas end,fase_desde=case when fase=p_fase then fase_desde else now() end
  where id=1 and dueno=p_dueno and cerca=p_cerca and vence>now();
 return found;
end $$;

-- Sale en orden: igual que antes (suelta el turno) y además deja la fase en «apagado», si el turno seguía vigente.
-- Con el turno ya vencido solo suelta: la señal de falla no se borra.
create or replace function public.kads_motor_soltar(p_dueno uuid,p_cerca bigint) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.kads_motor_lider set
  fase=case when vence>now() then 'apagado' else fase end,
  fase_desde=case when vence>now() and fase<>'apagado' then now() else fase_desde end,
  vence=now()
  where id=1 and dueno=p_dueno and cerca=p_cerca;
 return found;
end $$;

-- El motor anota cuánto pesan los datos activos, solo si tiene el turno vigente. Devuelve falso si aún no hay un respaldo.
create or replace function public.kads_motor_medir(p_dueno uuid,p_cerca bigint,p_bytes bigint) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_bytes is null or p_bytes<0 then raise exception 'tamaño no válido'; end if;
 if not exists(select 1 from public.kads_motor_lider where id=1 and dueno=p_dueno and cerca=p_cerca and vence>now()) then return false; end if;
 update public.kads_motor_estado set bytes_activos=p_bytes where id=1;
 return found;
end $$;

-- El comando de copia anota la fecha de la última copia comprobada. No retrocede ni acepta fechas del futuro.
create or replace function public.kads_motor_copia_externa(p_fecha timestamptz) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_fecha is null then raise exception 'fecha no válida'; end if;
 update public.kads_motor_estado set copia_externa=greatest(coalesce(copia_externa,'-infinity'::timestamptz),least(p_fecha,now())) where id=1;
 return found;
end $$;

-- Todo cerrado a personas y abierto solo a la llave de servicio.
revoke all on function public.kads_motor_turno_cambia() from public,anon,authenticated;
revoke all on function public.kads_motor_fase(uuid,bigint,text) from public,anon,authenticated;
revoke all on function public.kads_motor_soltar(uuid,bigint) from public,anon,authenticated;
revoke all on function public.kads_motor_medir(uuid,bigint,bigint) from public,anon,authenticated;
revoke all on function public.kads_motor_copia_externa(timestamptz) from public,anon,authenticated;
grant execute on function public.kads_motor_fase(uuid,bigint,text) to service_role;
grant execute on function public.kads_motor_soltar(uuid,bigint) to service_role;
grant execute on function public.kads_motor_medir(uuid,bigint,bigint) to service_role;
grant execute on function public.kads_motor_copia_externa(timestamptz) to service_role;

commit;
