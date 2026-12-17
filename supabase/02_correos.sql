-- =====================================================================
--  CUVI · Correos automáticos — se ejecuta DESPUÉS de crear la Edge
--  Function "enviar-correos" (ver README, paso 4).
--
--  Antes de ejecutar, reemplaza las DOS cosas marcadas:
--    TU-PROYECTO       → el identificador de tu proyecto Supabase
--                        (lo ves en la dirección: https://TU-PROYECTO.supabase.co)
--    TU-CLAVE-SECRETA  → la misma clave que guardaste como CRON_SECRET
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Quita versiones anteriores de las tareas programadas (si existen).
do $$
begin
  perform cron.unschedule(jobid) from cron.job
  where jobname in ('cuvi-enviar-correos', 'cuvi-recordatorios');
end $$;

-- Cada minuto: si hay correos pendientes, llama a la Edge Function.
select cron.schedule(
  'cuvi-enviar-correos',
  '* * * * *',
  $$
  select net.http_post(
    url     := 'https://TU-PROYECTO.supabase.co/functions/v1/enviar-correos',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', 'TU-CLAVE-SECRETA'),
    body    := '{}'::jsonb
  )
  where exists (select 1 from public.notificaciones where estado = 'pendiente');
  $$
);

-- Todos los días a las 11:00 UTC (07:00 en Chile en invierno, 08:00 en verano):
-- recordatorio de tareas que vencen mañana y aviso de tareas vencidas ayer.
select cron.schedule(
  'cuvi-recordatorios',
  '0 11 * * *',
  $$ select public.encolar_recordatorios(); $$
);

-- Para revisar: select * from cron.job;
--               select * from public.notificaciones order by id desc limit 20;
