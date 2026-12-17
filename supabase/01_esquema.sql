-- =====================================================================
--  CUVI · Proyectos y tareas — esquema de base de datos (Supabase)
--  Cómo usarlo: Supabase → SQL Editor → New query → pega TODO este
--  archivo → Run. Se puede volver a ejecutar sin perder datos.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------

create table if not exists public.miembros (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  nombre      text not null,
  area        text,
  rol         text not null default 'miembro' check (rol in ('admin', 'miembro')),
  activo      boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index if not exists miembros_email_unico on public.miembros (lower(email));

create table if not exists public.proyectos (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null,
  descripcion     text not null default '',
  icono           text not null default '📁',
  area            text,
  estado          text not null default 'Planificación'
                  check (estado in ('Planificación', 'En curso', 'En pausa', 'Terminado', 'Cancelado')),
  responsable_id  uuid references public.miembros (id) on delete set null,
  fecha_inicio    date,
  fecha_fin       date,
  importado       boolean not null default false,
  creado_por      uuid references public.miembros (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.tareas (
  id              uuid primary key default gen_random_uuid(),
  titulo          text not null,
  descripcion     text not null default '',
  proyecto_id     uuid references public.proyectos (id) on delete set null,
  area            text,
  estado          text not null default 'Por hacer'
                  check (estado in ('Por hacer', 'En curso', 'En revisión', 'Bloqueada', 'Hecha')),
  prioridad       text not null default 'Media'
                  check (prioridad in ('Baja', 'Media', 'Alta', 'Urgente')),
  responsable_id  uuid references public.miembros (id) on delete set null,
  fecha_limite    date,
  orden           double precision not null default 0,
  importado       boolean not null default false,
  creado_por      uuid references public.miembros (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
-- Por si ya habías creado las tablas con una versión anterior.
alter table public.proyectos add column if not exists importado boolean not null default false;
alter table public.tareas    add column if not exists importado boolean not null default false;

create index if not exists tareas_proyecto_idx    on public.tareas (proyecto_id);
create index if not exists tareas_responsable_idx on public.tareas (responsable_id);
create index if not exists tareas_fecha_idx       on public.tareas (fecha_limite);

create table if not exists public.comentarios (
  id          uuid primary key default gen_random_uuid(),
  tarea_id    uuid not null references public.tareas (id) on delete cascade,
  autor_id    uuid references public.miembros (id) on delete set null,
  texto       text not null check (length(trim(texto)) > 0),
  created_at  timestamptz not null default now()
);
create index if not exists comentarios_tarea_idx on public.comentarios (tarea_id);

-- Coordinaciones de la agrupación (se editan desde la página: Miembros →
-- Coordinaciones). Miembros, proyectos y tareas guardan el nombre en "area".
create table if not exists public.coordinaciones (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (length(trim(nombre)) > 0),
  color       text not null default 'gris'
              check (color in ('gris', 'cafe', 'naranjo', 'amarillo', 'verde', 'azul', 'morado', 'rosado', 'rojo')),
  orden       double precision not null default 0,
  created_at  timestamptz not null default now()
);
create unique index if not exists coordinaciones_nombre_unico on public.coordinaciones (lower(nombre));

-- Bandeja de salida de correos: la llenan los triggers y la vacía la
-- Edge Function "enviar-correos".
create table if not exists public.notificaciones (
  id           bigint generated always as identity primary key,
  tipo         text not null,
  destinatario text not null,
  datos        jsonb not null default '{}'::jsonb,
  clave        text unique,           -- evita recordatorios duplicados
  estado       text not null default 'pendiente'
               check (estado in ('pendiente', 'enviando', 'enviado', 'error')),
  intentos     int not null default 0,
  error        text,
  tomado_at    timestamptz,
  created_at   timestamptz not null default now(),
  enviado_at   timestamptz
);
create index if not exists notificaciones_estado_idx on public.notificaciones (estado, id);

-- ---------------------------------------------------------------------
-- Funciones de ayuda (quién soy, soy miembro, soy admin)
-- ---------------------------------------------------------------------

create or replace function public.mi_miembro_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.miembros
  where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and activo
  limit 1
$$;

create or replace function public.es_miembro()
returns boolean language sql stable security definer set search_path = public as $$
  select public.mi_miembro_id() is not null
$$;

create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.miembros
    where id = public.mi_miembro_id() and rol = 'admin'
  )
$$;

-- Devuelve la ficha de miembro de quien inició sesión (o nada).
create or replace function public.yo()
returns setof public.miembros language sql stable security definer set search_path = public as $$
  select * from public.miembros where id = public.mi_miembro_id()
$$;

-- ---------------------------------------------------------------------
-- Triggers: fechas de actualización y "creado por"
-- ---------------------------------------------------------------------

create or replace function public.tg_actualizado()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.tg_creado_por()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.creado_por is null then
    new.creado_por := public.mi_miembro_id();
  end if;
  return new;
end $$;

drop trigger if exists proyectos_actualizado on public.proyectos;
create trigger proyectos_actualizado before update on public.proyectos
  for each row execute function public.tg_actualizado();
drop trigger if exists tareas_actualizado on public.tareas;
create trigger tareas_actualizado before update on public.tareas
  for each row execute function public.tg_actualizado();

drop trigger if exists proyectos_creado_por on public.proyectos;
create trigger proyectos_creado_por before insert on public.proyectos
  for each row execute function public.tg_creado_por();
drop trigger if exists tareas_creado_por on public.tareas;
create trigger tareas_creado_por before insert on public.tareas
  for each row execute function public.tg_creado_por();

create or replace function public.tg_autor_comentario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.autor_id := public.mi_miembro_id();
  return new;
end $$;
drop trigger if exists comentarios_autor on public.comentarios;
create trigger comentarios_autor before insert on public.comentarios
  for each row execute function public.tg_autor_comentario();

-- Si se renombra una coordinación, se actualiza en todas partes; si se
-- elimina, quienes la tenían quedan sin coordinación.
create or replace function public.tg_coordinacion_cambio()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.nombre is distinct from old.nombre then
    update public.miembros  set area = new.nombre where area = old.nombre;
    update public.proyectos set area = new.nombre where area = old.nombre;
    update public.tareas    set area = new.nombre where area = old.nombre;
  elsif tg_op = 'DELETE' then
    update public.miembros  set area = null where area = old.nombre;
    update public.proyectos set area = null where area = old.nombre;
    update public.tareas    set area = null where area = old.nombre;
  end if;
  return null;
end $$;
drop trigger if exists coordinaciones_cambio on public.coordinaciones;
create trigger coordinaciones_cambio after update or delete on public.coordinaciones
  for each row execute function public.tg_coordinacion_cambio();

-- ---------------------------------------------------------------------
-- Correos automáticos: los triggers dejan avisos en "notificaciones"
-- ---------------------------------------------------------------------

-- Resumen de una tarea para el correo.
create or replace function public.datos_tarea(t public.tareas)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tarea_id',     t.id,
    'titulo',       t.titulo,
    'descripcion',  t.descripcion,
    'estado',       t.estado,
    'prioridad',    t.prioridad,
    'area',         t.area,
    'fecha_limite', t.fecha_limite,
    'proyecto',     (select p.nombre from public.proyectos p where p.id = t.proyecto_id),
    'responsable',  (select m.nombre from public.miembros m where m.id = t.responsable_id),
    'actor',        coalesce((select m.nombre from public.miembros m where m.id = public.mi_miembro_id()), 'Alguien del equipo')
  )
$$;

create or replace function public.encolar(p_tipo text, p_miembro uuid, p_datos jsonb, p_clave text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text;
begin
  if p_miembro is null then return; end if;
  -- No avisar a quien hizo el cambio.
  if p_miembro = public.mi_miembro_id() then return; end if;
  select email into v_email from public.miembros where id = p_miembro and activo;
  if v_email is null then return; end if;
  insert into public.notificaciones (tipo, destinatario, datos, clave)
  values (p_tipo, v_email, p_datos, p_clave)
  on conflict (clave) do nothing;
end $$;

create or replace function public.tg_avisos_tarea()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_datos jsonb := public.datos_tarea(new);
  v_resp_proyecto uuid;
begin
  if tg_op = 'INSERT' then
    -- Lo que viene de una importación (Notion) no genera correos.
    if not new.importado then
      perform public.encolar('tarea_asignada', new.responsable_id, v_datos);
    end if;
    return new;
  end if;

  if new.responsable_id is distinct from old.responsable_id then
    perform public.encolar('tarea_asignada', new.responsable_id, v_datos);
  elsif new.estado is distinct from old.estado then
    perform public.encolar('tarea_estado', new.responsable_id,
      v_datos || jsonb_build_object('estado_anterior', old.estado));
  elsif new.fecha_limite is distinct from old.fecha_limite
     or new.prioridad    is distinct from old.prioridad then
    perform public.encolar('tarea_cambios', new.responsable_id,
      v_datos || jsonb_build_object('fecha_anterior', old.fecha_limite,
                                    'prioridad_anterior', old.prioridad));
  end if;

  -- Al terminar una tarea, avisar también a quien lidera el proyecto.
  if new.estado = 'Hecha' and old.estado is distinct from 'Hecha' and new.proyecto_id is not null then
    select responsable_id into v_resp_proyecto from public.proyectos where id = new.proyecto_id;
    if v_resp_proyecto is distinct from new.responsable_id then
      perform public.encolar('tarea_terminada', v_resp_proyecto, v_datos);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tareas_avisos on public.tareas;
create trigger tareas_avisos after insert or update on public.tareas
  for each row execute function public.tg_avisos_tarea();

create or replace function public.tg_avisos_proyecto()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_datos jsonb := jsonb_build_object(
    'proyecto_id',  new.id,
    'proyecto',     new.nombre,
    'descripcion',  new.descripcion,
    'estado',       new.estado,
    'area',         new.area,
    'fecha_inicio', new.fecha_inicio,
    'fecha_fin',    new.fecha_fin,
    'actor',        coalesce((select m.nombre from public.miembros m where m.id = public.mi_miembro_id()), 'Alguien del equipo')
  );
begin
  if tg_op = 'INSERT' and new.importado then
    return new;  -- importado desde Notion: sin correo
  end if;
  if tg_op = 'INSERT' or new.responsable_id is distinct from old.responsable_id then
    perform public.encolar('proyecto_asignado', new.responsable_id, v_datos);
  elsif new.estado is distinct from old.estado then
    perform public.encolar('proyecto_estado', new.responsable_id,
      v_datos || jsonb_build_object('estado_anterior', old.estado));
  end if;
  return new;
end $$;

drop trigger if exists proyectos_avisos on public.proyectos;
create trigger proyectos_avisos after insert or update on public.proyectos
  for each row execute function public.tg_avisos_proyecto();

create or replace function public.tg_avisos_comentario()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  t public.tareas;
begin
  select * into t from public.tareas where id = new.tarea_id;
  if found then
    perform public.encolar('comentario', t.responsable_id,
      public.datos_tarea(t) || jsonb_build_object('comentario', new.texto));
  end if;
  return new;
end $$;

drop trigger if exists comentarios_avisos on public.comentarios;
create trigger comentarios_avisos after insert on public.comentarios
  for each row execute function public.tg_avisos_comentario();

-- Recordatorios diarios (los agenda 02_correos.sql): tareas que vencen
-- mañana y tareas que vencieron ayer sin terminar. Hora de Chile.
create or replace function public.encolar_recordatorios()
returns int language plpgsql security definer set search_path = public as $$
declare
  v_hoy date := (now() at time zone 'America/Santiago')::date;
  v_n int := 0;
  t public.tareas;
begin
  for t in
    select * from public.tareas
    where estado <> 'Hecha' and responsable_id is not null
      and fecha_limite in (v_hoy + 1, v_hoy - 1)
  loop
    insert into public.notificaciones (tipo, destinatario, datos, clave)
    select case when t.fecha_limite = v_hoy + 1 then 'recordatorio' else 'vencida' end,
           m.email, public.datos_tarea(t) || jsonb_build_object('actor', 'Recordatorio automático'),
           'rec:' || t.id || ':' || t.fecha_limite
    from public.miembros m where m.id = t.responsable_id and m.activo
    on conflict (clave) do nothing;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- La Edge Function toma avisos de a lotes sin repetirlos.
create or replace function public.tomar_notificaciones(p_limite int default 25)
returns setof public.notificaciones language plpgsql security definer set search_path = public as $$
begin
  -- Si un envío quedó a medias hace más de 10 minutos, se reintenta.
  update public.notificaciones set estado = 'pendiente'
  where estado = 'enviando' and tomado_at < now() - interval '10 minutes';

  return query
  with tomadas as (
    update public.notificaciones n
    set estado = 'enviando', intentos = n.intentos + 1, tomado_at = now()
    where n.id in (
      select x.id from public.notificaciones x
      where x.estado = 'pendiente' and x.intentos < 5
      order by x.id
      limit p_limite
      for update skip locked
    )
    returning n.*
  )
  select * from tomadas order by id;
end $$;

-- ---------------------------------------------------------------------
-- Seguridad (RLS): solo los miembros activos ven y editan
-- ---------------------------------------------------------------------

alter table public.miembros       enable row level security;
alter table public.proyectos      enable row level security;
alter table public.tareas         enable row level security;
alter table public.comentarios    enable row level security;
alter table public.notificaciones enable row level security;
alter table public.coordinaciones enable row level security;

drop policy if exists coordinaciones_ver   on public.coordinaciones;
drop policy if exists coordinaciones_admin on public.coordinaciones;
create policy coordinaciones_ver   on public.coordinaciones for select to authenticated using (public.es_miembro());
create policy coordinaciones_admin on public.coordinaciones for all    to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists miembros_ver    on public.miembros;
drop policy if exists miembros_admin  on public.miembros;
create policy miembros_ver   on public.miembros for select to authenticated using (public.es_miembro());
create policy miembros_admin on public.miembros for all    to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists proyectos_ver      on public.proyectos;
drop policy if exists proyectos_crear    on public.proyectos;
drop policy if exists proyectos_editar   on public.proyectos;
drop policy if exists proyectos_eliminar on public.proyectos;
create policy proyectos_ver      on public.proyectos for select to authenticated using (public.es_miembro());
create policy proyectos_crear    on public.proyectos for insert to authenticated with check (public.es_miembro());
create policy proyectos_editar   on public.proyectos for update to authenticated
  using (public.es_miembro()) with check (public.es_miembro());
create policy proyectos_eliminar on public.proyectos for delete to authenticated
  using (public.es_admin() or creado_por = public.mi_miembro_id());

drop policy if exists tareas_ver      on public.tareas;
drop policy if exists tareas_crear    on public.tareas;
drop policy if exists tareas_editar   on public.tareas;
drop policy if exists tareas_eliminar on public.tareas;
create policy tareas_ver      on public.tareas for select to authenticated using (public.es_miembro());
create policy tareas_crear    on public.tareas for insert to authenticated with check (public.es_miembro());
create policy tareas_editar   on public.tareas for update to authenticated
  using (public.es_miembro()) with check (public.es_miembro());
create policy tareas_eliminar on public.tareas for delete to authenticated
  using (public.es_admin() or creado_por = public.mi_miembro_id());

drop policy if exists comentarios_ver      on public.comentarios;
drop policy if exists comentarios_crear    on public.comentarios;
drop policy if exists comentarios_eliminar on public.comentarios;
create policy comentarios_ver      on public.comentarios for select to authenticated using (public.es_miembro());
create policy comentarios_crear    on public.comentarios for insert to authenticated with check (public.es_miembro());
create policy comentarios_eliminar on public.comentarios for delete to authenticated
  using (public.es_admin() or autor_id = public.mi_miembro_id());

drop policy if exists notificaciones_ver on public.notificaciones;
create policy notificaciones_ver on public.notificaciones for select to authenticated using (public.es_admin());

-- (Por si el proyecto se creó sin «Grant API access to new tables automatically».)
grant usage on schema public to anon, authenticated, service_role;
-- Permisos de tabla (las políticas de arriba deciden qué filas).
revoke all on public.miembros, public.proyectos, public.tareas, public.comentarios, public.notificaciones, public.coordinaciones from anon;
grant select, insert, update, delete on public.miembros, public.proyectos, public.tareas, public.comentarios, public.coordinaciones to authenticated;
grant select on public.notificaciones to authenticated;
grant all on public.miembros, public.proyectos, public.tareas, public.comentarios, public.notificaciones, public.coordinaciones to service_role;
revoke all on function public.tg_coordinacion_cambio() from public, anon, authenticated;

revoke all on function public.tomar_notificaciones(int)  from public, anon, authenticated;
revoke all on function public.encolar_recordatorios()     from public, anon, authenticated;
revoke all on function public.encolar(text, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.tomar_notificaciones(int) to service_role;
grant execute on function public.encolar_recordatorios()    to service_role;
grant execute on function public.yo(), public.es_miembro(), public.es_admin(), public.mi_miembro_id() to authenticated;

-- ---------------------------------------------------------------------
-- Tiempo real: los cambios llegan al instante a todas las pantallas
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['miembros', 'proyectos', 'tareas', 'comentarios', 'coordinaciones'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Coordinaciones de CUVI (solo se agregan las que no existen; después se
-- editan desde la página).
-- ---------------------------------------------------------------------
insert into public.coordinaciones (nombre, color, orden)
values
  ('General', 'gris', 1),
  ('Proyectos', 'azul', 2),
  ('Actividades', 'amarillo', 3),
  ('Registros Universitarios', 'cafe', 4),
  ('Innovación y Tecnología', 'verde', 5),
  ('Gestión Interna', 'gris', 6),
  ('Logística', 'azul', 7),
  ('Finanzas', 'amarillo', 8),
  ('Marketing Digital', 'cafe', 9),
  ('Redes Sociales', 'verde', 10),
  ('Comunicación', 'gris', 11),
  ('Vinculación con el Medio', 'azul', 12)
on conflict ((lower(nombre))) do nothing;

-- ---------------------------------------------------------------------
-- PRIMER ADMINISTRADOR (la cuenta de CUVI).
-- Escribe aquí el correo de CUVI SOLO en el SQL Editor de Supabase, no en
-- GitHub (el repositorio es público). Después agregas al resto del equipo
-- desde la página, en «Miembros».
-- ---------------------------------------------------------------------
insert into public.miembros (email, nombre, area, rol)
values ('CORREO_DE_CUVI@ejemplo.com', 'CUVI UFRO', 'General', 'admin')
on conflict ((lower(email))) do update set rol = 'admin', activo = true;
