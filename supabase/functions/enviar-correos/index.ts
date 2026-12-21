// Edge Function "enviar-correos" (Supabase).
// Toma los avisos pendientes de la tabla "notificaciones" y los envía por correo.
//
// Envía con Gmail (SMTP) si configuras GMAIL_USER y GMAIL_APP_PASSWORD,
// o con Resend si configuras RESEND_API_KEY. Ver README, sección "Correos".
//
// Secretos que usa (Supabase → Edge Functions → Secrets):
//   CRON_SECRET          clave que manda el cron (la inventas tú)
//   GMAIL_USER           correo de Gmail que envía (ej. cuvi.ufro@gmail.com)
//   GMAIL_APP_PASSWORD   contraseña de aplicación de esa cuenta (16 letras)
//   APP_URL              dirección de la página (ej. https://cuviufro.github.io/cuvi-proyectos/)
//   MAIL_FROM_NAME       (opcional) nombre del remitente, por defecto "CUVI UFRO"
//   SMTP_HOST / SMTP_PORT (opcional) otro servidor de correo; por defecto smtp.gmail.com:465
//   RESEND_API_KEY       (opcional) en vez de Gmail
//   RESEND_FROM          (opcional) remitente verificado en Resend
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo.

import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

type Aviso = {
  id: number;
  tipo: string;
  destinatario: string;
  datos: Record<string, string | null>;
  intentos: number;
};

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const APP_URL = env("APP_URL").replace(/\/?$/, "/");
const NOMBRE = env("MAIL_FROM_NAME", "CUVI UFRO");
// Opcional: a dónde llegan las respuestas (p. ej. el correo principal de CUVI
// cuando los avisos salen desde una cuenta de Gmail solo para enviar).
const RESPONDER_A = env("MAIL_REPLY_TO").trim();

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
  );

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fecha = (iso?: string | null) => {
  if (!iso) return "Sin fecha";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MESES[m - 1]} ${y}`;
};

// Etiquetas con fondo claro y texto oscuro (buen contraste, como en la página).
const COLORES: Record<string, [string, string]> = {
  gris: ["#ebe9e4", "#33312c"], azul: ["#dcebf3", "#1b3a4b"], morado: ["#e8deee", "#412454"],
  rojo: ["#ffe2dd", "#5d1715"], verde: ["#dbeddb", "#1c3829"], amarillo: ["#f3e9d2", "#4d3b12"], naranjo: ["#fadec9", "#49290e"],
};
const COLOR_VALOR: Record<string, string> = {
  "Por hacer": "gris", "En curso": "azul", "En revisión": "amarillo", "Bloqueada": "rojo", "Hecha": "verde",
  "Baja": "gris", "Media": "azul", "Alta": "naranjo", "Urgente": "rojo",
  "Planificación": "gris", "En pausa": "amarillo", "Terminado": "verde", "Cancelado": "rojo",
};
const etiqueta = (v?: string | null) => {
  if (!v) return "—";
  const [fondo, texto] = COLORES[COLOR_VALOR[v] ?? "gris"];
  return `<span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:13px;color:${texto};background:${fondo}">${esc(v)}</span>`;
};

function contenido(a: Aviso): { asunto: string; intro: string; filas: [string, string][]; extra?: string; link: string } {
  const d = a.datos;
  const linkTarea = `${APP_URL}#/tareas?tarea=${d.tarea_id}`;
  const linkProyecto = `${APP_URL}#/proyecto/${d.proyecto_id}`;
  const filasTarea: [string, string][] = [
    ["Proyecto", esc(d.proyecto ?? "Sin proyecto")],
    ["Estado", etiqueta(d.estado)],
    ["Prioridad", etiqueta(d.prioridad)],
    ["Fecha límite", esc(fecha(d.fecha_limite))],
    ["Área", esc(d.area ?? "—")],
  ];
  const t = `«${esc(d.titulo)}»`;
  switch (a.tipo) {
    case "tarea_asignada":
      return { asunto: `Nueva tarea para ti: ${d.titulo}`, intro: `${esc(d.actor)} te asignó la tarea ${t}.`, filas: filasTarea, link: linkTarea };
    case "tarea_estado":
      return { asunto: `Tarea "${d.titulo}" ahora está ${d.estado}`, intro: `${esc(d.actor)} cambió el estado de ${t}: ${etiqueta(d.estado_anterior)} → ${etiqueta(d.estado)}.`, filas: filasTarea, link: linkTarea };
    case "tarea_cambios":
      return { asunto: `Cambios en tu tarea "${d.titulo}"`, intro: `${esc(d.actor)} actualizó la fecha límite o la prioridad de ${t}.`, filas: filasTarea, link: linkTarea };
    case "tarea_terminada":
      return { asunto: `Tarea terminada: ${d.titulo}`, intro: `${esc(d.responsable ?? d.actor)} terminó ${t} del proyecto «${esc(d.proyecto)}», que tú lideras.`, filas: filasTarea, link: linkTarea };
    case "comentario":
      return { asunto: `Nuevo comentario en "${d.titulo}"`, intro: `${esc(d.actor)} comentó en tu tarea ${t}:`, extra: `<blockquote style="margin:12px 0;padding:8px 12px;border-left:3px solid #dfc58c;color:#1a1a1a">${esc(d.comentario).replace(/\n/g, "<br>")}</blockquote>`, filas: filasTarea, link: linkTarea };
    case "recordatorio":
      return { asunto: `Mañana vence: ${d.titulo}`, intro: `Recordatorio: tu tarea ${t} vence mañana.`, filas: filasTarea, link: linkTarea };
    case "vencida":
      return { asunto: `Tarea vencida: ${d.titulo}`, intro: `Tu tarea ${t} venció ayer y sigue sin terminar.`, filas: filasTarea, link: linkTarea };
    case "proyecto_asignado":
      return {
        asunto: `Ahora lideras el proyecto ${d.proyecto}`,
        intro: `${esc(d.actor)} te dejó como responsable del proyecto «${esc(d.proyecto)}».`,
        filas: [["Estado", etiqueta(d.estado)], ["Área", esc(d.area ?? "—")], ["Inicio", esc(fecha(d.fecha_inicio))], ["Término", esc(fecha(d.fecha_fin))]],
        link: linkProyecto,
      };
    case "proyecto_estado":
      return {
        asunto: `Proyecto "${d.proyecto}" ahora está ${d.estado}`,
        intro: `${esc(d.actor)} cambió el estado del proyecto «${esc(d.proyecto)}»: ${etiqueta(d.estado_anterior)} → ${etiqueta(d.estado)}.`,
        filas: [["Área", esc(d.area ?? "—")], ["Inicio", esc(fecha(d.fecha_inicio))], ["Término", esc(fecha(d.fecha_fin))]],
        link: linkProyecto,
      };
    default:
      return { asunto: `Novedades en ${NOMBRE}`, intro: "Hay novedades para ti.", filas: [], link: APP_URL };
  }
}

function html(a: Aviso) {
  const c = contenido(a);
  const desc = a.datos.descripcion
    ? `<p style="margin:16px 0 0;color:#1a1a1a;white-space:pre-wrap">${esc(a.datos.descripcion)}</p>`
    : "";
  const filas = c.filas
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#5f5d58;font-size:14px;white-space:nowrap">${k}</td><td style="padding:6px 0;font-size:14px">${v}</td></tr>`)
    .join("");
  return {
    asunto: c.asunto,
    cuerpo: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f5f3ee;font-family:Roboto,-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a1a">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <div style="background:#141414;color:#fff;border-radius:10px 10px 0 0;padding:16px 24px;border-bottom:4px solid #dfc58c">
    <div style="font-weight:800;font-size:18px;letter-spacing:0.02em">CUVI</div>
    <div style="font-size:12px;color:#d9d6cf">Capítulo Universitario de Vinculación Industrial · UFRO</div>
  </div>
  <div style="background:#fff;border:1px solid #e8e5de;border-top:0;border-radius:0 0 10px 10px;padding:24px">
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5">${c.intro}</p>
    ${c.extra ?? ""}
    <table style="border-collapse:collapse">${filas}</table>
    ${desc}
    <a href="${c.link}" style="display:inline-block;margin-top:20px;background:#141414;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-size:14px;font-weight:600">Abrir en la página</a>
  </div>
  <p style="font-size:12px;color:#6f6c66;margin-top:16px">Recibes este correo porque eres parte de ${esc(NOMBRE)}.</p>
</div></body></html>`,
  };
}

async function enviarResend(para: string, asunto: string, cuerpo: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("RESEND_FROM", `${NOMBRE} <onboarding@resend.dev>`), to: [para], subject: asunto, html: cuerpo, ...(RESPONDER_A ? { reply_to: RESPONDER_A } : {}) }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}

// Compara dos textos en tiempo constante (no revela cuántos caracteres coinciden).
async function iguales(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let dif = 0;
  for (let i = 0; i < x.length; i++) dif |= x[i] ^ y[i];
  return dif === 0;
}

// Asunto en una sola línea (evita inyectar cabeceras con saltos de línea).
const unaLinea = (s: string) => s.replace(/[\r\n\t]+/g, " ").slice(0, 200);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Método no permitido", { status: 405, headers: { Allow: "POST" } });
  }
  const secreto = env("CRON_SECRET");
  if (!secreto || !(await iguales(req.headers.get("x-cron-secret") ?? "", secreto))) {
    return new Response("No autorizado", { status: 401 });
  }

  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });

  const { data: avisos, error } = await sb.rpc("tomar_notificaciones", { p_limite: 25 });
  if (error) {
    console.error("Error leyendo avisos:", error.message); // queda en los logs de Supabase, no en la respuesta
    return new Response("Error interno", { status: 500 });
  }
  if (!avisos?.length) return Response.json({ enviados: 0 });

  const usarResend = !!env("RESEND_API_KEY");
  const smtp = usarResend
    ? null
    : nodemailer.createTransport({
      host: env("SMTP_HOST", "smtp.gmail.com"),
      port: Number(env("SMTP_PORT", "465")),
      secure: env("SMTP_PORT", "465") === "465",
      auth: { user: env("GMAIL_USER"), pass: env("GMAIL_APP_PASSWORD").replace(/\s/g, "") },
    });

  let enviados = 0;
  for (const a of avisos as Aviso[]) {
    const { asunto: asuntoBruto, cuerpo } = html(a);
    const asunto = unaLinea(asuntoBruto);
    try {
      if (smtp) {
        await smtp.sendMail({ from: `"${NOMBRE}" <${env("GMAIL_USER")}>`, to: a.destinatario, subject: asunto, html: cuerpo, ...(RESPONDER_A ? { replyTo: RESPONDER_A } : {}) });
      } else {
        await enviarResend(a.destinatario, asunto, cuerpo);
      }
      await sb.from("notificaciones").update({ estado: "enviado", enviado_at: new Date().toISOString(), error: null }).eq("id", a.id);
      enviados++;
    } catch (e) {
      const final = a.intentos >= 5;
      await sb.from("notificaciones")
        .update({ estado: final ? "error" : "pendiente", error: String((e as Error)?.message ?? e).slice(0, 500) })
        .eq("id", a.id);
    }
  }
  smtp?.close();
  return Response.json({ enviados, total: avisos.length });
});
