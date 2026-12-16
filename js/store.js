// Capa de datos: Supabase (real) o Demo (navegador). Ambas exponen lo mismo.
import CONFIG from "./config.js";

export const ESTADOS_TAREA = ["Por hacer", "En curso", "En revisión", "Bloqueada", "Hecha"];
export const PRIORIDADES = ["Baja", "Media", "Alta", "Urgente"];
export const ESTADOS_PROYECTO = ["Planificación", "En curso", "En pausa", "Terminado", "Cancelado"];

export function crearStore() {
  return CONFIG.supabaseUrl && CONFIG.supabaseAnonKey ? new SupabaseStore() : new DemoStore();
}

function traducir(error) {
  const m = error?.message || String(error);
  const tabla = [
    [/Invalid login credentials/i, "Correo o contraseña incorrectos."],
    [/Email not confirmed/i, "Confirma tu correo: revisa tu bandeja de entrada (y spam)."],
    [/User already registered/i, "Ese correo ya tiene cuenta. Usa «Ingresar»."],
    [/Password should be at least/i, "La contraseña debe tener al menos 6 caracteres."],
    [/rate limit/i, "Demasiados intentos. Espera unos minutos y vuelve a intentar."],
    [/row-level security|permission denied/i, "No tienes permiso para hacer esto."],
    [/Failed to fetch|NetworkError/i, "Sin conexión con el servidor. Revisa tu internet."],
  ];
  for (const [re, txt] of tabla) if (re.test(m)) return new Error(txt);
  return new Error(m);
}

const urlBase = () => location.origin + location.pathname;

// ---------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------
class SupabaseStore {
  constructor() {
    this.demo = false;
    this.sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }

  async sesion() {
    const { data } = await this.sb.auth.getSession();
    return data.session ? { email: data.session.user.email } : null;
  }
  alCambiarSesion(cb) {
    this.sb.auth.onAuthStateChange((evento, s) => cb(evento, s ? { email: s.user.email } : null));
  }
  async ingresar(email, password) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw traducir(error);
  }
  async registrarse(email, password, nombre) {
    const { data, error } = await this.sb.auth.signUp({
      email, password, options: { data: { nombre }, emailRedirectTo: urlBase() },
    });
    if (error) throw traducir(error);
    return { requiereConfirmar: !data.session };
  }
  async recuperar(email) {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: urlBase() });
    if (error) throw traducir(error);
  }
  async cambiarClave(password) {
    const { error } = await this.sb.auth.updateUser({ password });
    if (error) throw traducir(error);
  }
  async salir() { await this.sb.auth.signOut(); }

  async yo() {
    const { data, error } = await this.sb.rpc("yo");
    if (error) throw traducir(error);
    return data?.[0] ?? null;
  }

  async cargar() {
    const [m, p, t] = await Promise.all([
      this.sb.from("miembros").select("*").order("nombre"),
      this.sb.from("proyectos").select("*").order("created_at"),
      this.sb.from("tareas").select("*").order("orden").order("created_at"),
    ]);
    for (const r of [m, p, t]) if (r.error) throw traducir(r.error);
    return { miembros: m.data, proyectos: p.data, tareas: t.data };
  }

  async crear(tabla, fila) {
    const { data, error } = await this.sb.from(tabla).insert(fila).select().single();
    if (error) throw traducir(error);
    return data;
  }
  async actualizar(tabla, id, cambios) {
    const { data, error } = await this.sb.from(tabla).update(cambios).eq("id", id).select().single();
    if (error) throw traducir(error);
    return data;
  }
  async eliminar(tabla, id) {
    const { error, count } = await this.sb.from(tabla).delete({ count: "exact" }).eq("id", id);
    if (error) throw traducir(error);
    if (count === 0) throw new Error("No tienes permiso para eliminar esto (solo quien lo creó o un admin).");
  }

  async comentarios(tareaId) {
    const { data, error } = await this.sb.from("comentarios").select("*").eq("tarea_id", tareaId).order("created_at");
    if (error) throw traducir(error);
    return data;
  }
  async notificaciones() {
    const { data, error } = await this.sb.from("notificaciones").select("*").order("id", { ascending: false }).limit(200);
    if (error) throw traducir(error);
    return data;
  }

  // cb(tabla, tipo: 'INSERT'|'UPDATE'|'DELETE', nuevo, viejo)
  suscribir(cb, alEstado) {
    let canal = this.sb.channel("cuvi-datos");
    for (const tabla of ["miembros", "proyectos", "tareas", "comentarios"]) {
      canal = canal.on("postgres_changes", { event: "*", schema: "public", table: tabla },
        (p) => cb(tabla, p.eventType, p.new, p.old));
    }
    canal.subscribe((estado) => alEstado?.(estado === "SUBSCRIBED"));
    this.canalDatos = canal;
  }

  presencia(yo, cb) {
    const canal = this.sb.channel("cuvi-presencia", { config: { presence: { key: yo.id } } });
    canal.on("presence", { event: "sync" }, () => {
      cb(Object.values(canal.presenceState()).map((l) => l[0]));
    }).subscribe(async (estado) => {
      if (estado === "SUBSCRIBED") await canal.track({ id: yo.id, nombre: yo.nombre });
    });
    this.canalPresencia = canal;
  }

  async desconectar() {
    if (this.canalDatos) await this.sb.removeChannel(this.canalDatos);
    if (this.canalPresencia) await this.sb.removeChannel(this.canalPresencia);
    this.canalDatos = this.canalPresencia = null;
  }
}

// ---------------------------------------------------------------------
// Demo: datos en localStorage; otras pestañas se enteran al instante.
// ---------------------------------------------------------------------
const CLAVE = "cuvi-demo-v1";
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const ahora = () => new Date().toISOString();
function diaRel(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function datosDeEjemplo() {
  const m = [
    { nombre: "Diego Oñate", email: "diego@demo.cl", area: "Directiva", rol: "admin" },
    { nombre: "Camila Rojas", email: "camila@demo.cl", area: "Marketing y RRSS", rol: "miembro" },
    { nombre: "Matías Fuentes", email: "matias@demo.cl", area: "Vinculación con empresas", rol: "miembro" },
    { nombre: "Valentina Soto", email: "valentina@demo.cl", area: "Finanzas", rol: "miembro" },
    { nombre: "Ignacio Pérez", email: "ignacio@demo.cl", area: "Eventos", rol: "miembro" },
  ].map((x) => ({ id: uid(), activo: true, created_at: ahora(), ...x }));
  const [diego, camila, matias, valentina, ignacio] = m;
  const p = [
    { nombre: "Congreso CEGID 2027", icono: "🎤", area: "Eventos", estado: "En curso", responsable_id: ignacio.id, fecha_inicio: diaRel(-20), fecha_fin: diaRel(40), descripcion: "Organización del congreso anual con charlas y talleres para estudiantes de último año." },
    { nombre: "Bolsa de prácticas", icono: "💼", area: "Vinculación con empresas", estado: "En curso", responsable_id: matias.id, fecha_inicio: diaRel(-10), fecha_fin: diaRel(60), descripcion: "Contactar empresas y publicar ofertas de práctica profesional." },
    { nombre: "Campaña de difusión verano", icono: "📣", area: "Marketing y RRSS", estado: "Planificación", responsable_id: camila.id, fecha_inicio: diaRel(5), fecha_fin: diaRel(35), descripcion: "Contenido para Instagram y LinkedIn durante el verano." },
  ].map((x) => ({ id: uid(), creado_por: diego.id, created_at: ahora(), updated_at: ahora(), ...x }));
  const [congreso, bolsa, campana] = p;
  const t = [
    ["Confirmar auditorio y fechas", congreso, ignacio, "Hecha", "Alta", -3],
    ["Invitar a 5 expositores", congreso, diego, "En curso", "Urgente", 2],
    ["Diseñar afiche del congreso", congreso, camila, "En revisión", "Media", 4],
    ["Cotizar coffee break", congreso, valentina, "Por hacer", "Media", 9],
    ["Lista de empresas objetivo", bolsa, matias, "Hecha", "Alta", -6],
    ["Enviar correos a empresas", bolsa, matias, "En curso", "Alta", 1],
    ["Formulario de postulación", bolsa, diego, "Por hacer", "Baja", 12],
    ["Calendario de publicaciones", campana, camila, "Por hacer", "Media", 7],
    ["Fotos del equipo", campana, ignacio, "Bloqueada", "Baja", -1],
    ["Rendición de gastos del semestre", null, valentina, "Por hacer", "Alta", 0],
  ].map(([titulo, proy, resp, estado, prioridad, dias], i) => ({
    id: uid(), titulo, descripcion: "", proyecto_id: proy?.id ?? null, area: proy?.area ?? resp.area,
    estado, prioridad, responsable_id: resp.id, fecha_limite: diaRel(dias), orden: i,
    creado_por: diego.id, created_at: ahora(), updated_at: ahora(),
  }));
  return { miembros: m, proyectos: p, tareas: t, comentarios: [], notificaciones: [] };
}

class DemoStore {
  constructor() {
    this.demo = true;
    this.canal = "BroadcastChannel" in window ? new BroadcastChannel("cuvi-demo") : null;
    this.oyentes = [];
    this.presentes = new Map();
    this.canal?.addEventListener("message", (e) => this._recibir(e.data));
  }
  _leer() {
    try {
      const d = JSON.parse(localStorage.getItem(CLAVE));
      if (d?.miembros) return d;
    } catch { /* datos dañados: se regeneran */ }
    const d = datosDeEjemplo();
    localStorage.setItem(CLAVE, JSON.stringify(d));
    return d;
  }
  _guardar(d) { localStorage.setItem(CLAVE, JSON.stringify(d)); }
  _emitir(msg) { this.canal?.postMessage(msg); }
  _recibir(msg) {
    if (msg.tipo === "cambio") for (const cb of this.oyentes) cb(msg.tabla, msg.evento, msg.nuevo, msg.viejo);
    if (msg.tipo === "presencia") {
      if (msg.sale) this.presentes.delete(msg.yo.id);
      else this.presentes.set(msg.yo.id, { ...msg.yo, visto: Date.now() });
      if (msg.pregunta && this.yoActual) this._emitir({ tipo: "presencia", yo: this.yoActual });
      this._avisarPresencia();
    }
  }
  _avisarPresencia() {
    if (!this.cbPresencia) return;
    const lista = [...this.presentes.values()].filter((p) => Date.now() - p.visto < 25000);
    if (this.yoActual && !lista.some((p) => p.id === this.yoActual.id)) lista.unshift(this.yoActual);
    this.cbPresencia(lista);
  }

  async sesion() {
    const email = sessionStorage.getItem("cuvi-demo-email");
    return email ? { email } : null;
  }
  alCambiarSesion(cb) { this.cbSesion = cb; }
  async ingresar(email) {
    const m = this._leer().miembros.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!m) throw new Error("En el modo demo, elige una de las personas de ejemplo.");
    sessionStorage.setItem("cuvi-demo-email", m.email);
    this.cbSesion?.("SIGNED_IN", { email: m.email });
  }
  async registrarse() { throw new Error("En el modo demo no se crean cuentas: elige una persona de ejemplo."); }
  async recuperar() { throw new Error("No disponible en el modo demo."); }
  async cambiarClave() { throw new Error("No disponible en el modo demo."); }
  async salir() {
    sessionStorage.removeItem("cuvi-demo-email");
    this.cbSesion?.("SIGNED_OUT", null);
  }
  miembrosDemo() { return this._leer().miembros; }
  reiniciarDemo() { localStorage.removeItem(CLAVE); }

  async yo() {
    const email = sessionStorage.getItem("cuvi-demo-email");
    return this._leer().miembros.find((m) => m.email === email && m.activo) ?? null;
  }
  async cargar() {
    const d = this._leer();
    return { miembros: d.miembros, proyectos: d.proyectos, tareas: d.tareas };
  }

  async crear(tabla, fila) {
    const d = this._leer();
    const yo = await this.yo();
    const nueva = { id: uid(), created_at: ahora(), ...fila };
    if (tabla === "tareas" || tabla === "proyectos") Object.assign(nueva, { creado_por: yo?.id ?? null, updated_at: ahora() });
    if (tabla === "comentarios") nueva.autor_id = yo?.id ?? null;
    d[tabla].push(nueva);
    this._simularCorreos(d, tabla, null, nueva, yo);
    this._guardar(d);
    this._emitir({ tipo: "cambio", tabla, evento: "INSERT", nuevo: nueva, viejo: null });
    return nueva;
  }
  async actualizar(tabla, id, cambios) {
    const d = this._leer();
    const i = d[tabla].findIndex((x) => x.id === id);
    if (i < 0) throw new Error("Ya no existe (alguien lo eliminó).");
    const viejo = d[tabla][i];
    const nuevo = { ...viejo, ...cambios };
    if ("updated_at" in viejo) nuevo.updated_at = ahora();
    d[tabla][i] = nuevo;
    this._simularCorreos(d, tabla, viejo, nuevo, await this.yo());
    this._guardar(d);
    this._emitir({ tipo: "cambio", tabla, evento: "UPDATE", nuevo, viejo });
    return nuevo;
  }
  async eliminar(tabla, id) {
    const d = this._leer();
    const yo = await this.yo();
    const fila = d[tabla].find((x) => x.id === id);
    if (!fila) return;
    if (yo?.rol !== "admin" && fila.creado_por !== yo?.id && fila.autor_id !== yo?.id) {
      throw new Error("No tienes permiso para eliminar esto (solo quien lo creó o un admin).");
    }
    d[tabla] = d[tabla].filter((x) => x.id !== id);
    if (tabla === "tareas") d.comentarios = d.comentarios.filter((c) => c.tarea_id !== id);
    if (tabla === "proyectos") d.tareas.forEach((t) => { if (t.proyecto_id === id) t.proyecto_id = null; });
    this._guardar(d);
    this._emitir({ tipo: "cambio", tabla, evento: "DELETE", nuevo: null, viejo: { id } });
  }
  async comentarios(tareaId) {
    return this._leer().comentarios.filter((c) => c.tarea_id === tareaId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  async notificaciones() {
    return [...this._leer().notificaciones].reverse();
  }

  // Imita los triggers de la base de datos para mostrar qué correos saldrían.
  _simularCorreos(d, tabla, viejo, nuevo, yo) {
    const avisar = (tipo, miembroId, extra = {}) => {
      const m = d.miembros.find((x) => x.id === miembroId);
      if (!m || m.id === yo?.id) return;
      d.notificaciones.push({
        id: d.notificaciones.length + 1, tipo, destinatario: m.email, estado: "enviado (demo)",
        datos: { titulo: nuevo.titulo ?? nuevo.nombre, ...extra }, created_at: ahora(),
      });
    };
    if (tabla === "tareas") {
      if (!viejo || viejo.responsable_id !== nuevo.responsable_id) avisar("tarea_asignada", nuevo.responsable_id);
      else if (viejo.estado !== nuevo.estado) avisar("tarea_estado", nuevo.responsable_id, { estado: nuevo.estado });
      else if (viejo.fecha_limite !== nuevo.fecha_limite || viejo.prioridad !== nuevo.prioridad) avisar("tarea_cambios", nuevo.responsable_id);
    }
    if (tabla === "proyectos") {
      if (!viejo || viejo.responsable_id !== nuevo.responsable_id) avisar("proyecto_asignado", nuevo.responsable_id);
      else if (viejo.estado !== nuevo.estado) avisar("proyecto_estado", nuevo.responsable_id, { estado: nuevo.estado });
    }
    if (tabla === "comentarios") {
      const t = d.tareas.find((x) => x.id === nuevo.tarea_id);
      if (t) {
        const m = d.miembros.find((x) => x.id === t.responsable_id);
        if (m && m.id !== yo?.id) {
          d.notificaciones.push({ id: d.notificaciones.length + 1, tipo: "comentario", destinatario: m.email, estado: "enviado (demo)", datos: { titulo: t.titulo }, created_at: ahora() });
        }
      }
    }
  }

  suscribir(cb, alEstado) {
    this.oyentes.push(cb);
    alEstado?.(true);
  }
  presencia(yo, cb) {
    this.yoActual = { id: yo.id, nombre: yo.nombre };
    this.cbPresencia = cb;
    this._emitir({ tipo: "presencia", yo: this.yoActual, pregunta: true });
    this._avisarPresencia();
    this.latido = setInterval(() => {
      this._emitir({ tipo: "presencia", yo: this.yoActual });
      this._avisarPresencia();
    }, 10000);
    this._alSalir = () => this._emitir({ tipo: "presencia", yo: this.yoActual, sale: true });
    window.addEventListener("pagehide", this._alSalir);
  }
  async desconectar() {
    clearInterval(this.latido);
    if (this._alSalir) {
      this._alSalir();
      window.removeEventListener("pagehide", this._alSalir);
    }
    this.oyentes = [];
    this.cbPresencia = null;
    this.yoActual = null;
    this.presentes.clear();
  }
}
