-- =====================================================================
--  CUVI · 03 · Proyectos reales traídos desde Notion
-- =====================================================================
--  Ejecuta este archivo UNA vez en Supabase (SQL Editor → New query →
--  pegar → Run), después de 01_esquema.sql. Se puede repetir sin
--  duplicar: solo agrega los proyectos cuyo nombre aún no existe.
--
--  No envía correos (quedan marcados como «importado»). Después,
--  desde la página, asigna responsable y área a cada proyecto.
--
--  Las TAREAS se cargan desde la página: Importar → CSV exportado
--  desde Notion (ver README, sección «Traer los datos de Notion»).

insert into public.proyectos (nombre, icono, estado, fecha_inicio, fecha_fin, descripcion, importado)
select v.nombre, v.icono, v.estado, v.fecha_inicio, v.fecha_fin, v.descripcion, true
from (values
  ('Taller “Técnicas de Negociación”', '🤝', 'Terminado', '2026-04-13'::date, '2026-04-30'::date, 'Proyecto traído desde Notion (7 tareas allá). Página original: https://www.notion.so/34f8f3435ced80ea8436d38457e2e580'),
  ('Congreso CEGID', '🎤', 'Terminado', '2026-04-13'::date, '2026-09-30'::date, 'Proyecto traído desde Notion (121 tareas allá). Página original: https://www.notion.so/34f8f3435ced8026b57dd1dabc27d4c7'),
  ('Bolsa de Prácticas', '💼', 'En pausa', null::date, null::date, 'Proyecto traído desde Notion (1 tarea allá). Página original: https://www.notion.so/34f8f3435ced80439492dff63e8436b8'),
  ('Visitas Industriales', '🏭', 'En curso', null::date, null::date, 'Proyecto traído desde Notion (1 tarea allá). Página original: https://www.notion.so/3568f3435ced80abacfaeb37ebf3e578'),
  ('Actividad de convivencia', '🎉', 'Planificación', null::date, null::date, 'Proyecto traído desde Notion (1 tarea allá). Página original: https://www.notion.so/3668f3435ced80a4bce2feb15c8bc069'),
  ('Hackaton Industrial', '💡', 'En pausa', null::date, null::date, 'Proyecto traído desde Notion (4 tareas allá). Página original: https://www.notion.so/3568f3435ced804c9910e6e87552bd59'),
  ('Agrupación CUVI', '🏛️', 'Terminado', null::date, null::date, 'Proyecto traído desde Notion (12 tareas allá). Página original: https://www.notion.so/3798f3435ced80239896ef1a83204eae'),
  ('Reuniones', '🗓️', 'Planificación', null::date, null::date, 'Proyecto traído desde Notion (1 tarea allá). Página original: https://www.notion.so/37a8f3435ced801291ecef11112e9060')
) as v (nombre, icono, estado, fecha_inicio, fecha_fin, descripcion)
where not exists (
  select 1 from public.proyectos p where lower(p.nombre) = lower(v.nombre)
);
