-- =====================================================================
--  CUVI · 05 · Endurecimiento de seguridad y privacidad
--  Ejecutar UNA vez en Supabase → SQL Editor, después de 01 a 04.
--  Se puede volver a ejecutar sin problemas (es idempotente).
--
--  Qué hace:
--   1. Cierra funciones internas que se podían llamar sin iniciar sesión.
--   2. Límites de tamaño y de formato en los datos (contra abusos y basura).
--   3. Impide quedarse sin administradores.
--   4. Registro de auditoría de cambios sensibles (solo lo ven admins).
--   5. Borrado automático de datos antiguos (minimización de datos):
--      correos enviados > 90 días y auditoría > 1 año.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Funciones: nada ejecutable por «anon» salvo el sitio público
-- ---------------------------------------------------------------------
-- datos_tarea es «security definer»: sin esto, cualquiera podía llamarla
-- desde fuera con la clave pública. Solo la usan los triggers internos.
revoke all on function public.datos_tarea(public.tareas) from public, anon, authenticated;
revoke all on function public.mi_miembro_id(), public.es_miembro(), public.es_admin(), public.yo() from public, anon;
grant execute on function public.mi_miembro_id(), public.es_miembro(), public.es_admin(), public.yo() to authenticated;
revoke all on function public.tg_actualizado(), public.tg_creado_por(), public.tg_autor_comentario(),
  public.tg_avisos_tarea(), public.tg_avisos_proyecto(), public.tg_avisos_comentario() from public, anon, authenticated;

-- Funciones que se creen de aquí en adelante: sin permiso de ejecución
-- público por defecto (hay que concederlo explícitamente).
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;

-- ---------------------------------------------------------------------
-- 2. Límites de tamaño y formato
--    NOT VALID: se aplican a todo lo nuevo o editado, sin fallar por datos
--    antiguos que ya existan.
-- ---------------------------------------------------------------------
create or replace function public.url_segura(u text)
returns boolean language sql immutable set search_path = public as $$
  select u is null or u = ''
      or (u ~* '^https?://[^[:space:]<>"'']+$' and length(u) <= 500)
      or (u ~* '^img/[a-z0-9_./-]+$' and position('..' in u) = 0)
$$;
grant execute on function public.url_segura(text) to authenticated, service_role;

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('miembros',       'miembros_nombre_largo',      'length(nombre) <= 120'),
      ('miembros',       'miembros_email_formato',     $c$length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'$c$),
      ('miembros',       'miembros_area_largo',        'area is null or length(area) <= 80'),
      ('miembros',       'miembros_cargo_largo',       'cargo is null or length(cargo) <= 120'),
      ('miembros',       'miembros_linkedin_url',      'public.url_segura(linkedin)'),
      ('miembros',       'miembros_foto_url',          'public.url_segura(foto_url)'),
      ('proyectos',      'proyectos_nombre_largo',     'length(nombre) <= 200'),
      ('proyectos',      'proyectos_descripcion_largo','length(descripcion) <= 20000'),
      ('proyectos',      'proyectos_resumen_largo',    'resumen_publico is null or length(resumen_publico) <= 1000'),
      ('proyectos',      'proyectos_icono_largo',      'length(icono) <= 16'),
      ('tareas',         'tareas_titulo_largo',        'length(titulo) <= 300'),
      ('tareas',         'tareas_descripcion_largo',   'length(descripcion) <= 20000'),
      ('comentarios',    'comentarios_texto_largo',    'length(texto) <= 5000'),
      ('coordinaciones', 'coordinaciones_nombre_largo','length(nombre) <= 80'),
      ('sitio',          'sitio_textos_largo',         'coalesce(length(lema), 0) <= 300 and coalesce(length(descripcion), 0) <= 3000 and coalesce(length(mision), 0) <= 2000 and coalesce(length(vision), 0) <= 2000 and coalesce(length(ubicacion), 0) <= 200 and coalesce(length(instagram), 0) <= 200'),
      ('sitio',          'sitio_correo_formato',       $c$correo is null or correo = '' or (length(correo) <= 254 and correo ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')$c$),
      ('sitio',          'sitio_linkedin_url',         'public.url_segura(linkedin)'),
      ('patrocinadores', 'patrocinadores_textos_largo','length(nombre) <= 200 and coalesce(length(sigla), 0) <= 40 and coalesce(length(descripcion), 0) <= 2000'),
      ('patrocinadores', 'patrocinadores_urls',        'public.url_segura(sitio_web) and public.url_segura(logo_url)')
    ) as t(tabla, nombre, expr)
  loop
    execute format('alter table public.%I drop constraint if exists %I', r.tabla, r.nombre);
    execute format('alter table public.%I add constraint %I check (%s) not valid', r.tabla, r.nombre, r.expr);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 3. Siempre debe quedar al menos un administrador activo
-- ---------------------------------------------------------------------
create or replace function public.tg_ultimo_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.rol = 'admin' and old.activo
     and (tg_op = 'DELETE' or new.rol <> 'admin' or not new.activo)
     and not exists (
       select 1 from public.miembros
       where id <> old.id and rol = 'admin' and activo
     ) then
    raise exception 'Debe quedar al menos un administrador activo. Nombra a otra persona como admin antes de cambiar este.';
  end if;
  return coalesce(new, old);
end $$;
revoke all on function public.tg_ultimo_admin() from public, anon, authenticated;

drop trigger if exists miembros_ultimo_admin on public.miembros;
create trigger miembros_ultimo_admin before update or delete on public.miembros
  for each row execute function public.tg_ultimo_admin();

-- ---------------------------------------------------------------------
-- 4. Auditoría de cambios sensibles
-- ---------------------------------------------------------------------
create table if not exists public.auditoria (
  id           bigint generated always as identity primary key,
  ocurrio_at   timestamptz not null default now(),
  actor_id     uuid,
  actor_email  text,
  tabla        text not null,
  accion       text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  registro_id  text,
  cambios      jsonb not null default '{}'::jsonb
);
create index if not exists auditoria_fecha on public.auditoria (ocurrio_at desc);

alter table public.auditoria enable row level security;
drop policy if exists auditoria_ver on public.auditoria;
create policy auditoria_ver on public.auditoria for select to authenticated using (public.es_admin());
-- Nadie la puede modificar desde la página: solo la escriben los triggers.
revoke all on public.auditoria from public, anon, authenticated;
grant select on public.auditoria to authenticated;
grant all on public.auditoria to service_role;

create or replace function public.tg_auditar()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_antes   jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_despues jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_cambios jsonb := '{}'::jsonb;
  k text;
begin
  if tg_op = 'UPDATE' then
    -- Solo las columnas que cambiaron (sin marcas de tiempo).
    for k in select jsonb_object_keys(v_despues) loop
      if k not in ('updated_at', 'orden') and (v_antes -> k) is distinct from (v_despues -> k) then
        v_cambios := v_cambios || jsonb_build_object(k, jsonb_build_array(v_antes -> k, v_despues -> k));
      end if;
    end loop;
    if v_cambios = '{}'::jsonb then return new; end if;
    -- En proyectos solo interesa lo que se publica en el sitio.
    if tg_table_name = 'proyectos' and not (v_cambios ? 'publico' or v_cambios ? 'resumen_publico') then
      return new;
    end if;
  else
    v_cambios := coalesce(v_antes, v_despues);
  end if;

  insert into public.auditoria (actor_id, actor_email, tabla, accion, registro_id, cambios)
  values (public.mi_miembro_id(), auth.jwt() ->> 'email', tg_table_name, tg_op,
          coalesce(v_despues ->> 'id', v_antes ->> 'id'), v_cambios);
  return coalesce(new, old);
end $$;
revoke all on function public.tg_auditar() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['miembros', 'coordinaciones', 'sitio', 'patrocinadores'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_auditoria', t);
    execute format('create trigger %I after insert or update or delete on public.%I
                    for each row execute function public.tg_auditar()', t || '_auditoria', t);
  end loop;
end $$;

drop trigger if exists proyectos_auditoria on public.proyectos;
create trigger proyectos_auditoria after update or delete on public.proyectos
  for each row execute function public.tg_auditar();

drop trigger if exists tareas_auditoria on public.tareas;
create trigger tareas_auditoria after delete on public.tareas
  for each row execute function public.tg_auditar();

-- ---------------------------------------------------------------------
-- 5. Borrado automático de datos antiguos (todos los días, 04:17 UTC)
-- ---------------------------------------------------------------------
create or replace function public.limpiar_datos_antiguos()
returns void language sql security definer set search_path = public as $$
  delete from public.notificaciones
   where estado in ('enviado', 'error') and created_at < now() - interval '90 days';
  delete from public.auditoria where ocurrio_at < now() - interval '1 year';
$$;
revoke all on function public.limpiar_datos_antiguos() from public, anon, authenticated;
grant execute on function public.limpiar_datos_antiguos() to service_role;

create extension if not exists pg_cron;
do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'cuvi-limpieza';
end $$;
select cron.schedule('cuvi-limpieza', '17 4 * * *', $$ select public.limpiar_datos_antiguos(); $$);

-- ---------------------------------------------------------------------
-- Para revisar:
--   select ocurrio_at, actor_email, tabla, accion, cambios
--     from public.auditoria order by id desc limit 50;
-- ---------------------------------------------------------------------
