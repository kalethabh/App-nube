-- LAS CUENTAS DE KADS STUDIO EN SU PROPIO SUPABASE (2026-11-25a; proyecto propio desde 2026-11-25b)
-- Se corre UNA vez en el proyecto de Supabase SOLO de Kads (p. ej. «kads-studio»), nunca en el de otra app:
-- Supabase › proyecto «kads-studio» › SQL Editor › New query › pega todo › Run.
-- Crea la tabla kads_usuarios y 3 funciones.
--
--   · solo el correo de Google reservado puede ser el primer dueño; los demás solicitan acceso;
--   · nadie lee ni escribe la tabla directo (seguridad por filas sin políticas): todo pasa por las funciones, que
--     revisan quién pide (auth.uid()) y, para la lista y los cambios, que sea el dueño.
-- Se puede correr otra vez sin problema.

create table if not exists public.kads_usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  correo text,
  nombre text,
  rol text not null default 'pendiente' check (rol in ('owner', 'socio', 'empleado', 'pendiente', 'rechazado')),
  creado timestamptz not null default now(),
  cambiado timestamptz not null default now()
);
alter table public.kads_usuarios enable row level security;
revoke all on public.kads_usuarios from anon, authenticated;

-- Reserva privada: se configura en el SQL descargado desde Ajustes, nunca mediante una API pública.
create table if not exists public.kads_admin_reserva(id integer primary key check(id=1),correo text);
insert into public.kads_admin_reserva(id) values(1) on conflict do nothing;
alter table public.kads_admin_reserva enable row level security;
revoke all on public.kads_admin_reserva from public,anon,authenticated;
create unique index if not exists kads_un_solo_admin on public.kads_usuarios(rol) where rol='owner';
-- Solo indica preparación; no expone el correo, la tabla de usuarios ni sus permisos.
create or replace function public.kads_estado_acceso()
returns table(administrador_preparado boolean,administrador_creado boolean)
language sql security definer set search_path = ''
as $$ select exists(select 1 from public.kads_usuarios where rol='owner') or exists(select 1 from public.kads_admin_reserva where id=1 and correo is not null and correo<>''), exists(select 1 from public.kads_usuarios where rol='owner') $$;
revoke all on function public.kads_estado_acceso() from public;
grant execute on function public.kads_estado_acceso() to anon,authenticated;

-- Mi rol: nuevas cuentas pendientes. Solo Google verificado y correo reservado pueden reclamar el primer admin.
create or replace function public.kads_mi_rol()
returns table (rol text, nombre text)
language plpgsql security definer set search_path = ''
as $$
declare
  yo uuid := auth.uid();
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = '28000';
  end if;
  if not exists (select 1 from public.kads_usuarios k where k.id = yo) then
    lock table public.kads_usuarios in share row exclusive mode;
    insert into public.kads_usuarios (id, correo, nombre, rol)
    select u.id, u.email,
           coalesce(nullif(u.raw_user_meta_data ->> 'nombre', ''), nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)),
           'pendiente'
    from auth.users u where u.id = yo
    on conflict (id) do nothing;
  end if;
  if not exists(select 1 from public.kads_usuarios where kads_usuarios.rol='owner') then
    lock table public.kads_usuarios in share row exclusive mode;
    update public.kads_usuarios k set rol='owner',cambiado=now()
    where k.id=yo and not exists(select 1 from public.kads_usuarios o where o.rol='owner')
      and exists(select 1 from public.kads_admin_reserva r join auth.users u on lower(u.email)=r.correo
        join auth.identities i on i.user_id=u.id and i.provider='google'
        where r.id=1 and u.id=yo and lower(i.identity_data->>'email')=r.correo
          and i.identity_data->>'email_verified'='true');
  end if;
  return query select k.rol, k.nombre from public.kads_usuarios k where k.id = yo;
end;
$$;

-- La lista de usuarios de Kads (solo el dueño).
create or replace function public.kads_lista_usuarios()
returns table (id uuid, correo text, nombre text, rol text, creado timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.kads_usuarios k where k.id = auth.uid() and k.rol = 'owner') then
    raise exception 'Solo el dueño' using errcode = '42501';
  end if;
  return query select k.id, k.correo, k.nombre, k.rol, k.creado from public.kads_usuarios k order by (k.rol = 'pendiente') desc, k.creado;
end;
$$;

-- Cambiar el rol de alguien (solo el dueño; nunca el suyo ni a «owner»).
create or replace function public.kads_cambiar_rol(p_usuario uuid, p_rol text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.kads_usuarios k where k.id = auth.uid() and k.rol = 'owner') then
    raise exception 'Solo el dueño' using errcode = '42501';
  end if;
  if p_usuario = auth.uid() or exists(select 1 from public.kads_usuarios where id=p_usuario and rol='owner') then
    raise exception 'No puedes cambiar tu propio rol';
  end if;
  if p_rol not in ('socio', 'empleado', 'pendiente', 'rechazado') then
    raise exception 'Ese rol no existe';
  end if;
  update public.kads_usuarios set rol = p_rol, cambiado = now() where id = p_usuario;
  if not found then
    raise exception 'Ese usuario no ha entrado a Kads';
  end if;
end;
$$;

revoke all on function public.kads_mi_rol() from public, anon;
revoke all on function public.kads_lista_usuarios() from public, anon;
revoke all on function public.kads_cambiar_rol(uuid, text) from public, anon;
grant execute on function public.kads_mi_rol() to authenticated;
grant execute on function public.kads_lista_usuarios() to authenticated;
grant execute on function public.kads_cambiar_rol(uuid, text) to authenticated;
