// Estado compartido de la aplicación y acciones que modifican datos.
import CONFIG from "./config.js";
import { crearStore } from "./store.js";
import { aviso, hoy, diasHasta, definirColorArea } from "./ui.js";

export const store = crearStore();

export const S = {
  yo: null,
  miembros: [],
  proyectos: [],
  tareas: [],
  coordinaciones: [],
  sitio: [],          // textos del sitio público (una fila)
  patrocinadores: [],
  conSitio: false,    // true si ya se ejecutó supabase/04_sitio_publico.sql
  enLinea: [],
  conectado: false,
  destellos: new Set(), // ids cambiados hace poco por otra persona
};

let alCambiar = () => {};
export function enCambios(fn) { alCambiar = fn; }
export const repintar = () => alCambiar();

export const miembro = (id) => S.miembros.find((m) => m.id === id) || null;
export const proyecto = (id) => S.proyectos.find((p) => p.id === id) || null;
export const tarea = (id) => S.tareas.find((t) => t.id === id) || null;
export const esAdmin = () => S.yo?.rol === "admin";
export const miembrosActivos = () => S.miembros.filter((m) => m.activo);

// Coordinaciones (se editan en Miembros → Coordinaciones). Si aún no hay
// ninguna en la base, se usan las de js/config.js.
export const coordinaciones = () => [...S.coordinaciones].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || a.nombre.localeCompare(b.nombre));
export const nombresCoordinaciones = () => (S.coordinaciones.length ? coordinaciones().map((c) => c.nombre) : [...CONFIG.areas]);
definirColorArea((nombre) => S.coordinaciones.find((c) => c.nombre === nombre)?.color);

const lista = (tabla) => S[tabla];

function ponerFila(tabla, fila) {
  const arr = lista(tabla);
  if (!arr) return;
  const i = arr.findIndex((x) => x.id === fila.id);
  if (i >= 0) arr[i] = { ...arr[i], ...fila };
  else arr.push(fila);
}
function quitarFila(tabla, id) {
  const arr = lista(tabla);
  if (!arr) return;
  const i = arr.findIndex((x) => x.id === id);
  if (i >= 0) arr.splice(i, 1);
}

// Cambios que llegan en tiempo real desde la base de datos.
const oyentesComentarios = new Set();
export function alComentar(fn) { oyentesComentarios.add(fn); return () => oyentesComentarios.delete(fn); }

export function aplicarCambioRemoto(tabla, tipo, nuevo, viejo) {
  if (tabla === "comentarios") {
    const tareaId = nuevo?.tarea_id ?? viejo?.tarea_id;
    for (const fn of oyentesComentarios) fn(tareaId);
    return;
  }
  if (!lista(tabla)) return;
  if (tipo === "DELETE") {
    quitarFila(tabla, viejo.id);
  } else {
    const actual = lista(tabla).find((x) => x.id === nuevo.id);
    const esEco = actual && actual.updated_at && actual.updated_at === nuevo.updated_at;
    ponerFila(tabla, nuevo);
    if (!esEco && actual !== undefined) destellar(nuevo.id);
    if (!actual) destellar(nuevo.id);
    if (tabla === "miembros" && nuevo.id === S.yo?.id) S.yo = { ...S.yo, ...nuevo };
  }
  repintar();
}

function destellar(id) {
  S.destellos.add(id);
  setTimeout(() => { S.destellos.delete(id); }, 2500);
}

// ---------------------------------------------------------------------
// Acciones (se aplican al tiro en pantalla y luego se guardan)
// ---------------------------------------------------------------------
export async function crearVarios(tabla, filas) {
  const nuevas = await store.crearVarios(tabla, filas);
  nuevas.forEach((f) => ponerFila(tabla, f));
  repintar();
  return nuevas;
}

export async function crear(tabla, fila) {
  try {
    const nueva = await store.crear(tabla, fila);
    ponerFila(tabla, nueva);
    repintar();
    return nueva;
  } catch (e) {
    aviso(e.message, "error", 5000);
    throw e;
  }
}

export async function actualizar(tabla, id, cambios) {
  const arr = lista(tabla);
  const i = arr ? arr.findIndex((x) => x.id === id) : -1;
  const antes = i >= 0 ? { ...arr[i] } : null;
  if (i >= 0) arr[i] = { ...arr[i], ...cambios };
  repintar();
  try {
    const guardada = await store.actualizar(tabla, id, cambios);
    ponerFila(tabla, guardada);
    if (tabla === "miembros" && id === S.yo?.id) S.yo = { ...S.yo, ...guardada };
    repintar();
    return guardada;
  } catch (e) {
    if (antes && arr) {
      const j = arr.findIndex((x) => x.id === id);
      if (j >= 0) arr[j] = antes;
    }
    repintar();
    aviso(e.message, "error", 5000);
    throw e;
  }
}

export async function eliminar(tabla, id) {
  const arr = lista(tabla);
  const i = arr.findIndex((x) => x.id === id);
  const antes = i >= 0 ? arr[i] : null;
  if (i >= 0) arr.splice(i, 1);
  if (tabla === "proyectos") S.tareas.forEach((t) => { if (t.proyecto_id === id) t.proyecto_id = null; });
  repintar();
  try {
    await store.eliminar(tabla, id);
  } catch (e) {
    if (antes) arr.splice(i, 0, antes);
    repintar();
    aviso(e.message, "error", 5000);
    throw e;
  }
}

export function siguienteOrden() {
  return S.tareas.reduce((m, t) => Math.max(m, Number(t.orden) || 0), 0) + 1;
}

export const tareaVencida = (t) => t.fecha_limite && t.estado !== "Hecha" && diasHasta(t.fecha_limite) < 0;
export const progresoProyecto = (p) => {
  const ts = S.tareas.filter((t) => t.proyecto_id === p.id);
  const hechas = ts.filter((t) => t.estado === "Hecha").length;
  return { total: ts.length, hechas, pct: ts.length ? Math.round((hechas / ts.length) * 100) : 0 };
};

// ---------------------------------------------------------------------
// Preferencias por vista (filtros, vista elegida, orden) en el navegador
// ---------------------------------------------------------------------
export const FILTROS_VACIOS = () => ({
  q: "", responsable: [], estado: [], prioridad: [], area: [], proyecto: [], fecha: "", mias: false, ocultarHechas: false,
});

export function preferencias(clave, defecto) {
  try {
    const g = JSON.parse(localStorage.getItem(`cuvi-pref-${clave}`));
    return { ...defecto, ...g, filtros: { ...FILTROS_VACIOS(), ...defecto.filtros, ...g?.filtros } };
  } catch {
    return { ...defecto, filtros: { ...FILTROS_VACIOS(), ...defecto.filtros } };
  }
}
export function guardarPreferencias(clave, p) {
  localStorage.setItem(`cuvi-pref-${clave}`, JSON.stringify(p));
}

export function filtrar(tareas, f) {
  const q = f.q.trim().toLowerCase();
  const h0 = hoy();
  return tareas.filter((t) => {
    if (q && !(`${t.titulo} ${t.descripcion}`.toLowerCase().includes(q))) return false;
    if (f.mias && t.responsable_id !== S.yo?.id) return false;
    if (f.ocultarHechas && t.estado === "Hecha") return false;
    if (f.responsable.length && !f.responsable.includes(t.responsable_id ?? "__ninguno")) return false;
    if (f.estado.length && !f.estado.includes(t.estado)) return false;
    if (f.prioridad.length && !f.prioridad.includes(t.prioridad)) return false;
    if (f.area.length && !f.area.includes(t.area ?? "__ninguno")) return false;
    if (f.proyecto.length && !f.proyecto.includes(t.proyecto_id ?? "__ninguno")) return false;
    if (f.fecha) {
      const n = diasHasta(t.fecha_limite);
      if (f.fecha === "sin" && t.fecha_limite) return false;
      if (f.fecha !== "sin" && n == null) return false;
      if (f.fecha === "vencidas" && !(t.fecha_limite < h0 && t.estado !== "Hecha")) return false;
      if (f.fecha === "hoy" && n !== 0) return false;
      if (f.fecha === "semana" && !(n >= 0 && n <= 7)) return false;
      if (f.fecha === "mes" && !(n >= 0 && n <= 31)) return false;
    }
    return true;
  });
}

export const hayFiltros = (f) =>
  !!(f.q || f.mias || f.ocultarHechas || f.fecha || f.responsable.length || f.estado.length ||
    f.prioridad.length || f.area.length || f.proyecto.length);
