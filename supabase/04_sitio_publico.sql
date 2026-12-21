-- =====================================================================
--  CUVI · 04 · Sitio público
-- =====================================================================
--  Ejecuta este archivo una vez en Supabase (SQL Editor → New query →
--  pegar → Run), después de 01_esquema.sql. Se puede repetir sin perder
--  datos.
--
--  Agrega lo que muestra la página pública de CUVI:
--    · textos del sitio (lema, descripción, misión, visión y contacto);
--    · patrocinadores;
--    · qué proyectos e integrantes se muestran al público.
--  Todo se edita desde la Intranet → «Sitio web» (solo administradores).
--
--  Los visitantes (sin cuenta) NO leen las tablas: solo pueden llamar a la
--  función sitio_publico(), que entrega únicamente lo marcado como público
--  (nunca correos ni tareas).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Campos nuevos en proyectos y miembros
-- ---------------------------------------------------------------------
alter table public.proyectos add column if not exists publico         boolean not null default false;
alter table public.proyectos add column if not exists resumen_publico text;

alter table public.miembros  add column if not exists publico  boolean not null default false;
alter table public.miembros  add column if not exists cargo    text;
alter table public.miembros  add column if not exists linkedin text;
alter table public.miembros  add column if not exists foto_url text;

-- Cualquier miembro edita proyectos, pero solo un admin decide qué se
-- publica en el sitio.
create or replace function public.tg_proyecto_publico()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'authenticated' and not public.es_admin() then
    if tg_op = 'INSERT' and (new.publico or new.resumen_publico is not null) then
      raise exception 'Solo un administrador puede publicar proyectos en el sitio.';
    end if;
    if tg_op = 'UPDATE' and (new.publico is distinct from old.publico
                             or new.resumen_publico is distinct from old.resumen_publico) then
      raise exception 'Solo un administrador puede publicar proyectos en el sitio.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists proyectos_publico on public.proyectos;
create trigger proyectos_publico before insert or update on public.proyectos
  for each row execute function public.tg_proyecto_publico();

-- ---------------------------------------------------------------------
-- Textos del sitio (una sola fila)
-- ---------------------------------------------------------------------
create table if not exists public.sitio (
  id          int primary key default 1 check (id = 1),
  lema        text,
  descripcion text,
  mision      text,
  vision      text,
  correo      text,
  instagram   text,
  linkedin    text,
  ubicacion   text,
  updated_at  timestamptz not null default now()
);

insert into public.sitio (id, lema, descripcion, mision, vision, ubicacion)
values (1,
  'Conectamos el talento de Ingeniería Civil Industrial UFRO con la industria.',
  'CUVI es el Capítulo Universitario de Vinculación Industrial de la Universidad de La Frontera: una agrupación de estudiantes que acerca la academia y la empresa a través de visitas industriales, talleres, congresos y oportunidades de práctica.',
  'Somos una agrupación universitaria respaldada por el Colegio de Ingenieros de Chile y CONDEFI, dedicada a potenciar la transición profesional de los estudiantes de los últimos años de Ingeniería Civil Industrial de la UFRO.',
  'Consolidarnos a nivel nacional como el modelo referente de vinculación temprana entre la academia y la industria, siendo la plataforma preferida por las empresas para conectar con el talento de vanguardia que está pronto a salir de Ingeniería Civil Industrial.',
  'Temuco, Región de La Araucanía')
on conflict (id) do nothing;

create or replace function public.tg_sitio_updated()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists sitio_updated on public.sitio;
create trigger sitio_updated before update on public.sitio
  for each row execute function public.tg_sitio_updated();

-- ---------------------------------------------------------------------
-- Patrocinadores
-- ---------------------------------------------------------------------
create table if not exists public.patrocinadores (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  sigla       text,
  descripcion text,
  sitio_web   text,
  logo_url    text,
  orden       int not null default 0,
  created_at  timestamptz not null default now()
);

insert into public.patrocinadores (nombre, sigla, descripcion, orden)
select v.nombre, v.sigla, v.descripcion, v.orden
from (values
  ('Facultad de Ingeniería y Ciencias, Universidad de La Frontera', 'FICA UFRO',
   'Nuestra casa académica: la facultad donde estudian los integrantes de CUVI y que respalda nuestras actividades.', 1),
  ('Colegio de Ingenieros de Chile', 'Colegio de Ingenieros',
   'La asociación gremial de la ingeniería chilena, que respalda a CUVI como capítulo universitario.', 2),
  ('Corporación de Facultades de Ingeniería de Chile', 'CONDEFI',
   'Red de facultades de ingeniería del país que impulsa la vinculación de los estudiantes con el mundo profesional.', 3)
) as v (nombre, sigla, descripcion, orden)
where not exists (
  select 1 from public.patrocinadores p where lower(p.sigla) = lower(v.sigla)
);

-- ---------------------------------------------------------------------
-- Seguridad: miembros leen, solo admins editan. Visitantes: nada directo.
-- ---------------------------------------------------------------------
alter table public.sitio          enable row level security;
alter table public.patrocinadores enable row level security;

drop policy if exists sitio_ver   on public.sitio;
drop policy if exists sitio_admin on public.sitio;
create policy sitio_ver   on public.sitio for select to authenticated using (public.es_miembro());
create policy sitio_admin on public.sitio for all    to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists patrocinadores_ver   on public.patrocinadores;
drop policy if exists patrocinadores_admin on public.patrocinadores;
create policy patrocinadores_ver   on public.patrocinadores for select to authenticated using (public.es_miembro());
create policy patrocinadores_admin on public.patrocinadores for all    to authenticated
  using (public.es_admin()) with check (public.es_admin());

revoke all on public.sitio, public.patrocinadores from anon;
grant select, update                 on public.sitio          to authenticated;
grant select, insert, update, delete on public.patrocinadores to authenticated;
grant all on public.sitio, public.patrocinadores to service_role;
revoke all on function public.tg_proyecto_publico() from public, anon, authenticated;
revoke all on function public.tg_sitio_updated()    from public, anon, authenticated;

-- Tiempo real (para que la Intranet vea los cambios al instante).
do $$
declare t text;
begin
  foreach t in array array['sitio', 'patrocinadores'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Lo único que ve un visitante: sitio_publico()
-- ---------------------------------------------------------------------
create or replace function public.sitio_publico()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'sitio', (select to_jsonb(s) - 'id' - 'updated_at' from public.sitio s where s.id = 1),
    'proyectos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'nombre', p.nombre, 'resumen', p.resumen_publico, 'estado', p.estado,
               'area', p.area, 'fecha_inicio', p.fecha_inicio, 'fecha_fin', p.fecha_fin)
             order by case p.estado when 'En curso' then 0 when 'Planificación' then 1 when 'En pausa' then 2 else 3 end,
                      coalesce(p.fecha_inicio, p.created_at::date) desc, p.nombre)
      from public.proyectos p
      where p.publico and p.estado <> 'Cancelado'), '[]'::jsonb),
    'integrantes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nombre', m.nombre, 'cargo', m.cargo, 'area', m.area,
               'linkedin', m.linkedin, 'foto_url', m.foto_url)
             order by c.orden nulls last, m.nombre)
      from public.miembros m
      left join public.coordinaciones c on c.nombre = m.area
      where m.publico and m.activo), '[]'::jsonb),
    'coordinaciones', coalesce((
      select jsonb_agg(c.nombre order by c.orden, c.nombre) from public.coordinaciones c), '[]'::jsonb),
    'patrocinadores', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nombre', x.nombre, 'sigla', x.sigla, 'descripcion', x.descripcion,
               'sitio_web', x.sitio_web, 'logo_url', x.logo_url)
             order by x.orden, x.nombre)
      from public.patrocinadores x), '[]'::jsonb)
  );
$$;

revoke all on function public.sitio_publico() from public;
grant execute on function public.sitio_publico() to anon, authenticated, service_role;
