// Capa de datos: Supabase (real) o Demo (navegador). Ambas exponen lo mismo.
import CONFIG from "./config.js";
import { PROYECTOS_NOTION, descripcionNotion } from "./datos-cuvi.js";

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
    [/Password should|weak_password|weak password/i, "La contraseña es muy débil: usa al menos 8 caracteres, con letras y números."],
    [/same_password|should be different/i, "La contraseña nueva debe ser distinta de la anterior."],
    [/rate limit|For security purposes|too many requests/i, "Demasiados intentos. Espera unos minutos y vuelve a intentar."],
    [/captcha/i, "No se pudo verificar que eres una persona. Recarga la página e inténtalo otra vez."],
    [/row-level security|permission denied/i, "No tienes permiso para hacer esto."],
    [/coordinaciones_nombre_unico/i, "Ya existe una coordinación con ese nombre."],
    [/duplicate key value.*miembros_email/i, "Ya hay un miembro con ese correo."],
    [/Solo un administrador puede publicar/i, "Solo un administrador puede publicar proyectos en el sitio."],
    [/violates check constraint/i, "El texto es demasiado largo o tiene un formato no válido."],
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
    const [m, p, t, c, s, pa] = await Promise.all([
      this.sb.from("miembros").select("*").order("nombre"),
      this.sb.from("proyectos").select("*").order("created_at"),
      this.sb.from("tareas").select("*").order("orden").order("created_at"),
      this.sb.from("coordinaciones").select("*").order("orden"),
      this.sb.from("sitio").select("*"),
      this.sb.from("patrocinadores").select("*").order("orden"),
    ]);
    for (const r of [m, p, t, c]) if (r.error) throw traducir(r.error);
    // sitio y patrocinadores existen solo después de 04_sitio_publico.sql.
    this.conSitio = !s.error && !pa.error;
    return {
      miembros: m.data, proyectos: p.data, tareas: t.data, coordinaciones: c.data,
      sitio: this.conSitio ? s.data : [], patrocinadores: this.conSitio ? pa.data : [], conSitio: this.conSitio,
    };
  }

  async crear(tabla, fila) {
    const { data, error } = await this.sb.from(tabla).insert(fila).select().single();
    if (error) throw traducir(error);
    return data;
  }
  // Inserta muchas filas de una vez (importación), en tandas de 100.
  async crearVarios(tabla, filas) {
    const todas = [];
    for (let i = 0; i < filas.length; i += 100) {
      const { data, error } = await this.sb.from(tabla).insert(filas.slice(i, i + 100)).select();
      if (error) throw traducir(error);
      todas.push(...data);
    }
    return todas;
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
    const tablas = ["miembros", "proyectos", "tareas", "comentarios", "coordinaciones"];
    if (this.conSitio) tablas.push("sitio", "patrocinadores");
    for (const tabla of tablas) {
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
export const CLAVE_DEMO = "cuvi-demo-v4";
const CLAVE = CLAVE_DEMO;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const ahora = () => new Date().toISOString();
function diaRel(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function datosDeEjemplo() {
  const m = [
    { nombre: "Diego Oñate", email: "diego@demo.cl", area: "General", rol: "admin", cargo: "Coordinador General" },
    { nombre: "Camila Rojas", email: "camila@demo.cl", area: "Redes Sociales", rol: "miembro", cargo: "Coordinadora de Redes Sociales" },
    { nombre: "Matías Fuentes", email: "matias@demo.cl", area: "Vinculación con el Medio", rol: "miembro", cargo: "Coordinador de Vinculación con el Medio" },
    { nombre: "Valentina Soto", email: "valentina@demo.cl", area: "Finanzas", rol: "miembro", cargo: "Coordinadora de Finanzas" },
    { nombre: "Ignacio Pérez", email: "ignacio@demo.cl", area: "Actividades", rol: "miembro", cargo: "Coordinador de Actividades" },
  ].map((x) => ({ id: uid(), activo: true, publico: true, linkedin: null, foto_url: null, created_at: ahora(), ...x }));
  const [diego, camila, matias, valentina, ignacio] = m;
  // Proyectos reales de CUVI (Notion); las tareas son de ejemplo.
  const lider = { "Visitas Industriales": matias, "Hackaton Industrial": ignacio, "Bolsa de Prácticas": matias,
    "Actividad de convivencia": camila, "Reuniones": diego, "Congreso CEGID": ignacio,
    "Taller “Técnicas de Negociación”": valentina, "Agrupación CUVI": diego };
  const areaDe = { "Visitas Industriales": "Vinculación con el Medio", "Hackaton Industrial": "Innovación y Tecnología",
    "Bolsa de Prácticas": "Vinculación con el Medio", "Actividad de convivencia": "Actividades", "Reuniones": "General",
    "Congreso CEGID": "Proyectos", "Taller “Técnicas de Negociación”": "Actividades", "Agrupación CUVI": "Gestión Interna" };
  const resumen = {
    "Visitas Industriales": "Visitas guiadas a plantas y empresas para conocer la ingeniería en terreno.",
    "Hackaton Industrial": "Desafío de innovación en el que equipos de estudiantes proponen soluciones a problemas reales de la industria.",
    "Bolsa de Prácticas": "Red de empresas y ofertas de práctica para estudiantes de los últimos años.",
    "Taller “Técnicas de Negociación”": "Taller práctico de técnicas de negociación para estudiantes de Ingeniería Civil Industrial.",
  };
  const p = PROYECTOS_NOTION.map((x) => ({
    id: uid(), nombre: x.nombre, estado: x.estado, area: areaDe[x.nombre] ?? null,
    publico: x.nombre in resumen, resumen_publico: resumen[x.nombre] ?? null,
    responsable_id: lider[x.nombre]?.id ?? null, fecha_inicio: x.fecha_inicio ?? null, fecha_fin: x.fecha_fin ?? null,
    descripcion: descripcionNotion(x), creado_por: diego.id, created_at: ahora(), updated_at: ahora(),
  }));
  const P = Object.fromEntries(p.map((x) => [x.nombre, x]));
  const visitas = P["Visitas Industriales"], hack = P["Hackaton Industrial"], bolsa = P["Bolsa de Prácticas"],
    conv = P["Actividad de convivencia"], reun = P["Reuniones"];
  const t = [
    ["Contactar plantas para visitas del semestre", visitas, matias, "En curso", "Alta", 2],
    ["Coordinar bus y seguro para la visita", visitas, valentina, "Por hacer", "Media", 9],
    ["Formulario de inscripción a la visita", visitas, diego, "En revisión", "Media", 4],
    ["Definir desafío con empresa patrocinadora", hack, diego, "Bloqueada", "Urgente", -1],
    ["Bases y jurado de la Hackaton", hack, diego, "Por hacer", "Alta", 12],
    ["Actualizar lista de empresas para prácticas", bolsa, matias, "Hecha", "Alta", -6],
    ["Publicar ofertas de práctica en RRSS", bolsa, camila, "Por hacer", "Baja", 15],
    ["Elegir lugar y fecha de la convivencia", conv, diego, "Por hacer", "Media", 7],
    ["Acta de la reunión de coordinadores", reun, diego, "Hecha", "Media", -3],
    ["Rendición de gastos del semestre", null, valentina, "Por hacer", "Alta", 0],
  ].map(([titulo, proy, resp, estado, prioridad, dias], i) => ({
    id: uid(), titulo, descripcion: "", proyecto_id: proy?.id ?? null, area: proy?.area ?? resp.area,
    estado, prioridad, responsable_id: resp.id, fecha_limite: diaRel(dias), orden: i,
    creado_por: diego.id, created_at: ahora(), updated_at: ahora(),
  }));
  const colores = ["gris", "azul", "amarillo", "cafe", "verde"];
  const coordinaciones = CONFIG.areas.map((nombre, i) => ({ id: uid(), nombre, color: colores[i % colores.length], orden: i + 1, created_at: ahora() }));
  const sitio = [{ id: 1, lema: null, descripcion: null, mision: CONFIG.mision, vision: CONFIG.vision, correo: null, instagram: null, linkedin: null, ubicacion: "Temuco, Región de La Araucanía", updated_at: ahora() }];
  const patrocinadores = [
    ["FICA UFRO", "Facultad de Ingeniería y Ciencias, Universidad de La Frontera", "Nuestra casa académica: la facultad donde estudian los integrantes de CUVI y que respalda nuestras actividades."],
    ["Colegio de Ingenieros", "Colegio de Ingenieros de Chile", "La asociación gremial de la ingeniería chilena, que respalda a CUVI como capítulo universitario."],
    ["CONDEFI", "Corporación de Facultades de Ingeniería de Chile", "Red de facultades de ingeniería del país que impulsa la vinculación de los estudiantes con el mundo profesional."],
  ].map(([sigla, nombre, descripcion], i) => ({ id: uid(), sigla, nombre, descripcion, sitio_web: null, logo_url: null, orden: i + 1, created_at: ahora() }));
  return { miembros: m, proyectos: p, tareas: t, coordinaciones, comentarios: [], notificaciones: [], sitio, patrocinadores };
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
    return { miembros: d.miembros, proyectos: d.proyectos, tareas: d.tareas, coordinaciones: d.coordinaciones ?? [],
      sitio: d.sitio ?? [], patrocinadores: d.patrocinadores ?? [], conSitio: true };
  }

  async crear(tabla, fila) {
    const d = this._leer();
    const yo = await this.yo();
    this._soloAdmin(tabla, fila, yo);
    if (tabla === "coordinaciones") {
      if (d.coordinaciones.some((c) => c.nombre.toLowerCase() === String(fila.nombre).toLowerCase())) throw new Error("Ya existe una coordinación con ese nombre.");
    }
    const nueva = { id: uid(), created_at: ahora(), ...fila };
    if (tabla === "tareas" || tabla === "proyectos") Object.assign(nueva, { creado_por: yo?.id ?? null, updated_at: ahora() });
    if (tabla === "comentarios") nueva.autor_id = yo?.id ?? null;
    d[tabla].push(nueva);
    this._simularCorreos(d, tabla, null, nueva, yo);
    this._guardar(d);
    this._emitir({ tipo: "cambio", tabla, evento: "INSERT", nuevo: nueva, viejo: null });
    return nueva;
  }
  async crearVarios(tabla, filas) {
    const r = [];
    for (const f of filas) r.push(await this.crear(tabla, f));
    return r;
  }
  async actualizar(tabla, id, cambios) {
    const d = this._leer();
    const i = d[tabla].findIndex((x) => x.id === id);
    if (i < 0) throw new Error("Ya no existe (alguien lo eliminó).");
    const viejo = d[tabla][i];
    const nuevo = { ...viejo, ...cambios };
    if ("updated_at" in viejo) nuevo.updated_at = ahora();
    this._soloAdmin(tabla, cambios, await this.yo());
    d[tabla][i] = nuevo;
    this._simularCorreos(d, tabla, viejo, nuevo, await this.yo());
    const cambiados = tabla === "coordinaciones" && viejo.nombre !== nuevo.nombre ? this._renombrarArea(d, viejo.nombre, nuevo.nombre) : [];
    this._guardar(d);
    this._emitir({ tipo: "cambio", tabla, evento: "UPDATE", nuevo, viejo });
    this._avisarCambiados(cambiados);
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
    const cambiados = tabla === "coordinaciones" ? this._renombrarArea(d, fila.nombre, null) : [];
    if (tabla === "tareas") d.comentarios = d.comentarios.filter((c) => c.tarea_id !== id);
    if (tabla === "proyectos") d.tareas.forEach((t) => { if (t.proyecto_id === id) t.proyecto_id = null; });
    this._guardar(d);
    this._emitir({ tipo: "cambio", tabla, evento: "DELETE", nuevo: null, viejo: { id } });
    this._avisarCambiados(cambiados);
  }
  // Igual que las reglas (RLS) de la base de datos.
  _soloAdmin(tabla, cambios, yo) {
    if (yo?.rol === "admin") return;
    if (tabla === "coordinaciones") throw new Error("Solo un administrador puede editar las coordinaciones.");
    if (tabla === "sitio" || tabla === "patrocinadores") throw new Error("Solo un administrador puede editar el sitio web.");
    if (tabla === "proyectos" && ("publico" in cambios || "resumen_publico" in cambios)) throw new Error("Solo un administrador puede publicar proyectos en el sitio.");
  }
  // Igual que el trigger de la base: renombrar/eliminar una coordinación
  // actualiza a miembros, proyectos y tareas.
  _renombrarArea(d, antes, despues) {
    const cambiados = [];
    for (const tabla of ["miembros", "proyectos", "tareas"]) {
      d[tabla] = d[tabla].map((x) => {
        if (x.area !== antes) return x;
        const nuevo = { ...x, area: despues, ...("updated_at" in x ? { updated_at: ahora() } : {}) };
        cambiados.push({ tabla, nuevo, viejo: x });
        return nuevo;
      });
    }
    return cambiados;
  }
  _avisarCambiados(cambiados) {
    for (const c of cambiados) {
      const msg = { tipo: "cambio", tabla: c.tabla, evento: "UPDATE", nuevo: c.nuevo, viejo: c.viejo };
      this._emitir(msg);
      for (const cb of this.oyentes) cb(c.tabla, "UPDATE", c.nuevo, c.viejo);
    }
  }
  async comentarios(tareaId) {
    return this._leer().comentarios.filter((c) => c.tarea_id === tareaId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  async notificaciones() {
    return [...this._leer().notificaciones].reverse();
  }

  // Imita los triggers de la base de datos para mostrar qué correos saldrían.
  _simularCorreos(d, tabla, viejo, nuevo, yo) {
    if (!viejo && nuevo.importado) return; // importado: sin correos, igual que en la base de datos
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
