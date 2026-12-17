// Importar desde Notion: lee el CSV que Notion exporta de una base de datos
// (tareas o proyectos) y lo carga en la página. Solo para administradores.
// Lo importado no envía correos (columna «importado»).
import { ESTADOS_TAREA, PRIORIDADES, ESTADOS_PROYECTO } from "./store.js";
import { S, crearVarios, siguienteOrden, repintar, nombresCoordinaciones } from "./estado.js";
import { h, icono, etiqueta, persona, aviso, fechaCorta } from "./ui.js";

// ---------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------
export function leerCSV(texto) {
  texto = texto.replace(/^\uFEFF/, "");
  const primera = texto.split(/\r?\n/, 1)[0] || "";
  const cuenta = (c) => primera.split(c).length;
  const sep = [",", ";", "\t"].sort((a, b) => cuenta(b) - cuenta(a))[0];
  const filas = [];
  let fila = [], campo = "", comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo); campo = "";
      if (fila.some((x) => x.trim())) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((x) => x.trim())) filas.push(fila);
  const [cab = [], ...datos] = filas;
  return { columnas: cab.map((c) => c.trim()), filas: datos };
}

export const normalizar = (s = "") => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[“”«»"]/g, '"').replace(/[‘’]/g, "'").toLowerCase().replace(/\s+/g, " ").trim();

// "Coordinador de Finanzas", "Coordinación de Finanzas" o "finanzas" → "Finanzas"
// (si existe esa coordinación). Si no se reconoce, se guarda el texto tal cual.
export function coordinacionDe(texto) {
  const t = String(texto || "").split(",")[0].trim();
  if (!t) return null;
  const limpio = (x) => normalizar(x).replace(/^coordinaci(on|ones)\s+(de\s+)?|^coordinador(a|es)?\s+(de\s+)?/, "").trim();
  const buscado = limpio(t);
  const encontrada = nombresCoordinaciones().find((n) => limpio(n) === buscado);
  if (encontrada) return encontrada;
  if (/^coordinador(a)?\s+general$/.test(normalizar(t))) return nombresCoordinaciones().find((n) => limpio(n) === "general") || "General";
  return t;
}

// ---------------------------------------------------------------------
// Fechas: ISO, dd/mm/aaaa, «April 13, 2026», «13 de abril de 2026», rangos con →
// ---------------------------------------------------------------------
const MESES_TXT = {
  ene: 1, enero: 1, jan: 1, january: 1, feb: 2, febrero: 2, february: 2, mar: 3, marzo: 3, march: 3,
  abr: 4, abril: 4, apr: 4, april: 4, may: 5, mayo: 5, jun: 6, junio: 6, june: 6, jul: 7, julio: 7, july: 7,
  ago: 8, agosto: 8, aug: 8, august: 8, sep: 9, sept: 9, septiembre: 9, setiembre: 9, september: 9,
  oct: 10, octubre: 10, october: 10, nov: 11, noviembre: 11, november: 11, dic: 12, diciembre: 12, dec: 12, december: 12,
};
const dos = (n) => String(n).padStart(2, "0");
const valida = (a, m, d) => (a > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${a}-${dos(m)}-${dos(d)}` : null);

export function leerFecha(txt) {
  const s = normalizar(txt).replace(/\./g, " ");
  if (!s) return null;
  let r = s.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (r) return valida(+r[1], +r[2], +r[3]);
  r = s.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (r) return valida(+r[3], +r[2], +r[1]); // formato chileno: día/mes/año
  r = s.match(/([a-z]+) (\d{1,2}),? (\d{4})/); // April 13, 2026
  if (r && MESES_TXT[r[1]]) return valida(+r[3], MESES_TXT[r[1]], +r[2]);
  r = s.match(/(\d{1,2}) (?:de )?([a-z]+)(?: de| del)? (\d{4})/); // 13 de abril de 2026
  if (r && MESES_TXT[r[2]]) return valida(+r[3], MESES_TXT[r[2]], +r[1]);
  return null;
}
export function leerRango(txt) {
  const partes = String(txt || "").split(/\s*(?:→|->|–|—|\bal\b|\bto\b)\s*/).filter((x) => x.trim());
  const ini = leerFecha(partes[0]);
  const fin = partes.length > 1 ? leerFecha(partes[partes.length - 1]) : null;
  return [ini, fin];
}

// ---------------------------------------------------------------------
// Equivalencias de valores de Notion
// ---------------------------------------------------------------------
const EQ_TAREA = [
  ["Hecha", ["hecha", "hecho", "listo", "lista", "done", "finalizado", "finalizada", "completado", "completada", "terminado", "terminada", "complete", "completed"]],
  ["En revisión", ["en revision", "por revisar", "revision", "review", "in review", "revisar"]],
  ["Bloqueada", ["bloqueada", "bloqueado", "en espera", "pausado", "pausada", "blocked", "on hold", "detenido"]],
  ["En curso", ["en curso", "en progreso", "en proceso", "haciendo", "in progress", "doing", "iniciado"]],
  ["Por hacer", ["por hacer", "sin empezar", "pendiente", "no iniciado", "not started", "to do", "todo", "por iniciar"]],
];
const EQ_PROYECTO = [
  ["Terminado", ["terminado", "terminada", "finalizado", "completado", "done", "completed", "hecho", "listo"]],
  ["Cancelado", ["cancelado", "cancelada", "perdido", "descartado", "cancelled", "canceled"]],
  ["En pausa", ["en pausa", "en espera", "pausado", "on hold", "detenido", "bloqueado"]],
  ["En curso", ["en curso", "en progreso", "en proceso", "in progress", "activo", "iniciado"]],
  ["Planificación", ["planificacion", "planificando", "no iniciado", "not started", "sin empezar", "planning", "por iniciar", "idea"]],
];
const EQ_PRIORIDAD = [
  ["Urgente", ["urgente", "urgent", "critica", "critical"]],
  ["Alta", ["alta", "high"]],
  ["Media", ["media", "medium", "normal"]],
  ["Baja", ["baja", "low"]],
];
function equivalente(valor, tabla, validos, defecto) {
  const v = normalizar(valor);
  if (!v) return defecto;
  const directo = validos.find((x) => normalizar(x) === v);
  if (directo) return directo;
  for (const [destino, alias] of tabla) if (alias.some((a) => v === a || v.includes(a))) return destino;
  return defecto;
}

// ---------------------------------------------------------------------
// Columnas: qué columna del CSV va a cada campo
// ---------------------------------------------------------------------
const CAMPOS = {
  tareas: [
    ["titulo", "Título", ["nombre de la tarea", "tarea", "nombre", "name", "titulo", "task", "task name", "actividad"]],
    ["estado", "Estado", ["estado", "status"]],
    ["responsable", "Responsable", ["responsable", "responsables", "asignado", "asignado a", "asignada a", "encargado", "encargada", "persona", "personas", "assignee", "assigned to", "person"]],
    ["fecha", "Fecha límite", ["fecha de vencimiento", "fecha limite", "vencimiento", "plazo", "fecha de entrega", "fecha", "due", "due date", "date"]],
    ["prioridad", "Prioridad", ["prioridad", "priority"]],
    ["proyecto", "Proyecto", ["proyecto", "proyectos", "project", "projects"]],
    ["area", "Coordinación", ["area", "coordinacion", "coordinaciones", "coordinador", "rol", "equipo", "team"]],
    ["descripcion", "Descripción", ["descripcion", "texto", "notas", "detalle", "description", "notes"]],
  ],
  proyectos: [
    ["titulo", "Nombre", ["nombre del proyecto", "proyecto", "nombre", "name", "project", "project name"]],
    ["estado", "Estado", ["estado", "status"]],
    ["responsable", "Responsable", ["responsable", "lider", "encargado", "encargada", "owner", "persona", "personas", "assignee"]],
    ["fecha", "Plazo", ["plazo", "fechas", "fecha", "timeline", "dates", "date"]],
    ["area", "Coordinación", ["area", "coordinacion", "coordinaciones", "coordinador", "rol", "equipo", "team"]],
    ["descripcion", "Descripción", ["descripcion", "texto", "notas", "resumen", "description", "notes"]],
  ],
};

function adivinarColumnas(tipo, columnas) {
  const n = columnas.map(normalizar);
  const usadas = new Set();
  const mapa = {};
  for (const [campo, , alias] of CAMPOS[tipo]) {
    let i = -1;
    for (const a of alias) { i = n.findIndex((c, k) => c === a && !usadas.has(k)); if (i >= 0) break; }
    if (i < 0) for (const a of alias) { i = n.findIndex((c, k) => c.startsWith(a) && !usadas.has(k)); if (i >= 0) break; }
    if (i >= 0) usadas.add(i);
    mapa[campo] = i;
  }
  return mapa;
}
const adivinarTipo = (columnas) => {
  const n = columnas.map(normalizar);
  if (n.includes("nombre del proyecto") || n.includes("project name")) return "proyectos";
  if (n.includes("tareas") && !n.some((c) => c.includes("tarea") && c !== "tareas")) return "proyectos";
  return "tareas";
};

// ---------------------------------------------------------------------
// Personas y proyectos
// ---------------------------------------------------------------------
export function buscarMiembro(txt, miembros = S.miembros) {
  const primero = String(txt || "").split(/,(?![^(]*\))/)[0];
  const v = normalizar(primero.replace(/\(.*?\)/g, ""));
  if (!v) return null;
  const nombre = (m) => normalizar(m.nombre);
  return miembros.find((m) => nombre(m) === v || normalizar(m.email) === v)
    || miembros.find((m) => nombre(m).startsWith(v) || v.startsWith(nombre(m)))
    || (() => {
      const pals = v.split(" ");
      const c = miembros.filter((m) => pals.every((p) => nombre(m).split(" ").includes(p)));
      if (c.length === 1) return c[0];
      const porNombre = miembros.filter((m) => nombre(m).split(" ")[0] === pals[0]);
      return porNombre.length === 1 ? porNombre[0] : null;
    })();
}
// «Congreso CEGID (https://www.notion.so/...)» → «Congreso CEGID»
export function nombreProyecto(txt) {
  const s = String(txt || "").trim();
  if (!s) return "";
  const conUrl = [...s.matchAll(/([^,(]+?)\s*\((?:https?:\/\/|www\.)[^)]*\)/g)].map((m) => m[1].trim());
  if (conUrl.length) return conUrl[0];
  return s.replace(/\s*https?:\/\/\S+/g, "").trim();
}

// ---------------------------------------------------------------------
// Análisis: convierte las filas del CSV en filas listas para guardar
// ---------------------------------------------------------------------
function analizar(st) {
  const { tipo, mapa, csv } = st;
  const val = (fila, campo) => (mapa[campo] >= 0 ? (fila[mapa[campo]] ?? "").trim() : "");
  const proyectosPorNombre = new Map(S.proyectos.map((p) => [normalizar(p.nombre), p]));
  const sinPersona = new Map();
  const nuevosProyectos = new Map();
  const items = [];
  let duplicadas = 0;

  if (tipo === "proyectos") {
    for (const f of csv.filas) {
      const nombre = val(f, "titulo");
      if (!nombre) continue;
      if (proyectosPorNombre.has(normalizar(nombre)) || items.some((x) => normalizar(x.fila.nombre) === normalizar(nombre))) { duplicadas++; continue; }
      const r = val(f, "responsable");
      const m = buscarMiembro(r);
      if (r && !m) sinPersona.set(r, (sinPersona.get(r) || 0) + 1);
      const [ini, fin] = leerRango(val(f, "fecha"));
      items.push({ fila: {
        nombre, estado: equivalente(val(f, "estado"), EQ_PROYECTO, ESTADOS_PROYECTO, "Planificación"),
        responsable_id: m?.id ?? null, area: coordinacionDe(val(f, "area")), fecha_inicio: ini, fecha_fin: fin,
        descripcion: val(f, "descripcion"), importado: true,
      } });
    }
  } else {
    const existentes = new Set(S.tareas.map((t) => `${normalizar(t.titulo)}|${t.proyecto_id || ""}`));
    for (const f of csv.filas) {
      const titulo = val(f, "titulo");
      if (!titulo) continue;
      const np = nombreProyecto(val(f, "proyecto"));
      let proyectoId = null, proyectoNombre = "";
      if (np) {
        const p = proyectosPorNombre.get(normalizar(np));
        if (p) { proyectoId = p.id; proyectoNombre = p.nombre; }
        else { proyectoNombre = np; nuevosProyectos.set(normalizar(np), np); }
      }
      const clave = `${normalizar(titulo)}|${proyectoId || (np ? `nuevo:${normalizar(np)}` : "")}`;
      if (existentes.has(clave)) { duplicadas++; continue; }
      existentes.add(clave);
      const r = val(f, "responsable");
      const m = buscarMiembro(r);
      if (r && !m) sinPersona.set(r, (sinPersona.get(r) || 0) + 1);
      const [ini, fin] = leerRango(val(f, "fecha"));
      items.push({
        proyectoNuevo: proyectoId ? null : (np || null), proyectoNombre,
        fila: {
          titulo, estado: equivalente(val(f, "estado"), EQ_TAREA, ESTADOS_TAREA, "Por hacer"),
          prioridad: equivalente(val(f, "prioridad"), EQ_PRIORIDAD, PRIORIDADES, "Media"),
          responsable_id: m?.id ?? null, proyecto_id: proyectoId, fecha_limite: fin || ini,
          area: coordinacionDe(val(f, "area")) || (m?.area ?? null), descripcion: val(f, "descripcion").replace(/<br\s*\/?>/gi, "\n"),
          importado: true,
        },
      });
    }
  }
  return { items, duplicadas, sinPersona, nuevosProyectos };
}

// ---------------------------------------------------------------------
// Vista
// ---------------------------------------------------------------------
const agregar = (el, ...hijos) => el.append(...hijos.flat().filter((x) => x != null && x !== false));
let st = null; // { nombreArchivo, csv, tipo, mapa, crearProyectos, importando }

function cargarTexto(texto, nombreArchivo) {
  const csv = leerCSV(texto);
  if (!csv.columnas.length || !csv.filas.length) { aviso("El archivo no tiene filas para importar.", "error"); return; }
  const tipo = adivinarTipo(csv.columnas);
  st = { nombreArchivo, csv, tipo, mapa: adivinarColumnas(tipo, csv.columnas), crearProyectos: true, importando: false };
  repintar();
}

async function importar(analisis) {
  st.importando = true;
  repintar();
  try {
    if (st.tipo === "proyectos") {
      const r = await crearVarios("proyectos", analisis.items.map((x) => x.fila));
      aviso(`Listo: ${r.length} proyecto${r.length === 1 ? "" : "s"} importado${r.length === 1 ? "" : "s"}`);
    } else {
      const ids = new Map();
      if (st.crearProyectos && analisis.nuevosProyectos.size) {
        const nuevos = await crearVarios("proyectos", [...analisis.nuevosProyectos.values()].map((nombre) => ({
          nombre, estado: "En curso", importado: true, descripcion: "Proyecto creado al importar tareas desde Notion.",
        })));
        nuevos.forEach((p) => ids.set(normalizar(p.nombre), p.id));
      }
      let orden = siguienteOrden();
      const filas = analisis.items.map((x) => ({
        ...x.fila, orden: orden++,
        proyecto_id: x.fila.proyecto_id ?? (x.proyectoNuevo ? ids.get(normalizar(x.proyectoNuevo)) ?? null : null),
      }));
      const r = await crearVarios("tareas", filas);
      aviso(`Listo: ${r.length} tarea${r.length === 1 ? "" : "s"} importada${r.length === 1 ? "" : "s"}`);
    }
    const destino = st.tipo === "proyectos" ? "#/proyectos" : "#/tareas";
    st = null;
    location.hash = destino;
  } catch (e) {
    aviso(e.message, "error", 6000);
    if (st) st.importando = false;
  }
  repintar();
}

export function vistaImportar() {
  const pagina = h("div", { class: "pagina ancha" },
    h("header", { class: "pagina-cab cab-seccion" }, h("div", { class: "cab-textos" },
      h("div", { class: "antetitulo" }, "Administración"),
      h("h1", { class: "pagina-titulo" }, "Importar desde Notion"))),
    h("p", { class: "texto-suave subtitulo" }, "Trae las tareas o proyectos que el equipo tenía en Notion. Lo importado no envía correos."));

  if (!st) {
    const entrada = h("input", { type: "file", accept: ".csv,text/csv", class: "oculto-accesible", id: "archivo-csv" });
    const leer = (archivo) => {
      if (!archivo) return;
      const lector = new FileReader();
      lector.onload = () => cargarTexto(String(lector.result), archivo.name);
      lector.readAsText(archivo, "utf-8");
    };
    entrada.addEventListener("change", () => leer(entrada.files[0]));
    const zona = h("label", { class: "zona-archivo", for: "archivo-csv" },
      icono("subir", 28), h("strong", {}, "Elige el archivo CSV"), h("span", { class: "texto-suave" }, "o arrástralo aquí"));
    zona.addEventListener("dragover", (e) => { e.preventDefault(); zona.classList.add("sobre"); });
    zona.addEventListener("dragleave", () => zona.classList.remove("sobre"));
    zona.addEventListener("drop", (e) => { e.preventDefault(); zona.classList.remove("sobre"); leer(e.dataTransfer.files[0]); });

    agregar(pagina, 
      h("div", { class: "importar-grid" },
        h("ol", { class: "pasos" },
          h("li", {}, h("strong", {}, "Abre la base de datos en Notion"), " (por ejemplo «Tareas» o «Proyectos»)."),
          h("li", {}, "Arriba a la derecha: ", h("strong", {}, "••• → Exportar"), ". Formato ", h("strong", {}, "Markdown y CSV"), "."),
          h("li", {}, "Descomprime el .zip y elige el archivo ", h("strong", {}, ".csv"), " (si hay dos, el que termina en ", h("code", {}, "_all.csv"), ")."),
          h("li", {}, "Revisa la vista previa y pulsa ", h("strong", {}, "Importar"), ". Primero los proyectos, después las tareas.")),
        h("div", {}, zona, entrada)),
      h("p", { class: "texto-suave nota-chica" }, "Los responsables se reconocen por su nombre, así que conviene agregar primero a las personas en «Miembros». Las tareas repetidas (mismo título y proyecto) se omiten."));
    return pagina;
  }

  const a = analizar(st);
  const selColumna = (campo, nombre) => {
    const s = h("select", { class: "campo campo-select", "aria-label": `Columna para ${nombre}` },
      h("option", { value: "-1" }, "— No importar —"),
      st.csv.columnas.map((c, i) => h("option", { value: String(i), selected: st.mapa[campo] === i }, c || `Columna ${i + 1}`)));
    s.addEventListener("change", () => { st.mapa[campo] = Number(s.value); repintar(); });
    return h("label", { class: "mapa-campo" }, h("span", {}, nombre), s);
  };
  const tipoSel = h("select", { class: "campo campo-select", "aria-label": "Qué contiene el archivo" },
    h("option", { value: "tareas", selected: st.tipo === "tareas" }, "Tareas"),
    h("option", { value: "proyectos", selected: st.tipo === "proyectos" }, "Proyectos"));
  tipoSel.addEventListener("change", () => { st.tipo = tipoSel.value; st.mapa = adivinarColumnas(st.tipo, st.csv.columnas); repintar(); });

  const muestra = a.items.slice(0, 8);
  const miembroDe = (id) => S.miembros.find((m) => m.id === id);
  const tabla = h("div", { class: "tabla-caja" }, h("table", { class: "tabla tabla-previa" },
    h("thead", {}, h("tr", {}, (st.tipo === "tareas"
      ? ["Título", "Estado", "Responsable", "Fecha", "Proyecto", "Prioridad"]
      : ["Nombre", "Estado", "Responsable", "Inicio", "Término", "Coordinación"]).map((t) => h("th", {}, h("span", { class: "th-btn" }, t))))),
    h("tbody", {}, muestra.map(({ fila, proyectoNombre, proyectoNuevo }) => st.tipo === "tareas"
      ? h("tr", {},
        h("td", {}, h("span", { class: "celda" }, fila.titulo)),
        h("td", {}, h("span", { class: "celda" }, etiqueta(fila.estado, "mini"))),
        h("td", {}, h("span", { class: "celda" }, persona(miembroDe(fila.responsable_id), 18))),
        h("td", {}, h("span", { class: "celda texto-suave" }, fila.fecha_limite ? fechaCorta(fila.fecha_limite) : "—")),
        h("td", {}, h("span", { class: "celda" }, proyectoNombre || h("span", { class: "vacio" }, "—"),
          proyectoNuevo && st.crearProyectos ? h("span", { class: "etiqueta mini c-amarillo" }, "nuevo") : null)),
        h("td", {}, h("span", { class: "celda" }, etiqueta(fila.prioridad, "mini"))))
      : h("tr", {},
        h("td", {}, h("span", { class: "celda" }, fila.nombre)),
        h("td", {}, h("span", { class: "celda" }, etiqueta(fila.estado, "mini"))),
        h("td", {}, h("span", { class: "celda" }, persona(miembroDe(fila.responsable_id), 18))),
        h("td", {}, h("span", { class: "celda texto-suave" }, fila.fecha_inicio ? fechaCorta(fila.fecha_inicio) : "—")),
        h("td", {}, h("span", { class: "celda texto-suave" }, fila.fecha_fin ? fechaCorta(fila.fecha_fin) : "—")),
        h("td", {}, h("span", { class: "celda" }, fila.area ? etiqueta(fila.area, "mini") : "—")))))));

  const nombreTipo = st.tipo === "tareas" ? "tarea" : "proyecto";
  const plural = (n, s) => `${n} ${s}${n === 1 ? "" : "s"}`;
  const crearProy = h("input", { type: "checkbox", checked: st.crearProyectos });
  crearProy.addEventListener("change", () => { st.crearProyectos = crearProy.checked; repintar(); });

  agregar(pagina, 
    h("div", { class: "importar-resumen" },
      h("div", { class: "archivo-cargado" }, icono("lista", 16), h("strong", {}, st.nombreArchivo), h("span", { class: "texto-suave" }, ` · ${st.csv.filas.length} filas`),
        h("button", { class: "btn btn-chico btn-fantasma", type: "button", onclick: () => { st = null; repintar(); } }, "Elegir otro")),
      h("label", { class: "mapa-campo" }, h("span", {}, "El archivo contiene"), tipoSel)),
    h("h2", {}, "Columnas"),
    h("div", { class: "mapa-grid" }, CAMPOS[st.tipo].map(([campo, nombre]) => selColumna(campo, nombre))),
    h("h2", {}, "Vista previa"),
    h("div", { class: "stats" },
      h("div", { class: "stat stat-azul" }, h("div", { class: "stat-n" }, a.items.length), h("div", { class: "stat-txt" }, st.tipo === "tareas" ? "Tareas nuevas" : "Proyectos nuevos")),
      h("div", { class: "stat" }, h("div", { class: "stat-n" }, a.duplicadas), h("div", { class: "stat-txt" }, "Repetidas (se omiten)")),
      st.tipo === "tareas" ? h("div", { class: "stat" }, h("div", { class: "stat-n" }, a.nuevosProyectos.size), h("div", { class: "stat-txt" }, "Proyectos que no existen")) : null,
      h("div", { class: `stat ${a.sinPersona.size ? "stat-rojo" : "stat-verde"}` }, h("div", { class: "stat-n" }, a.sinPersona.size), h("div", { class: "stat-txt" }, "Personas sin coincidencia"))),
    a.sinPersona.size ? h("p", { class: "nota" }, "Estas personas no están en «Miembros» (sus tareas quedarán sin responsable): ",
      [...a.sinPersona.entries()].map(([n, c]) => `${n} (${c})`).join(", "), ". Agrégalas primero con el mismo nombre si quieres que queden asignadas.") : null,
    st.tipo === "tareas" && a.nuevosProyectos.size ? h("label", { class: "check-linea" }, crearProy,
      ` Crear ${plural(a.nuevosProyectos.size, "proyecto")} que no existe${a.nuevosProyectos.size === 1 ? "" : "n"}: `,
      h("span", { class: "texto-suave" }, [...a.nuevosProyectos.values()].join(", "))) : null,
    muestra.length ? tabla : h("div", { class: "vacio-grande" }, "No hay filas nuevas para importar con estas columnas."),
    a.items.length > muestra.length ? h("p", { class: "texto-suave" }, `…y ${a.items.length - muestra.length} más.`) : null,
    h("div", { class: "fila-botones importar-acciones" },
      h("button", {
        class: "btn btn-primario", type: "button", disabled: !a.items.length || st.importando || st.mapa.titulo < 0,
        onclick: () => importar(a),
      }, st.importando ? "Importando…" : `Importar ${plural(a.items.length, nombreTipo)}`),
      h("button", { class: "btn", type: "button", onclick: () => { st = null; repintar(); } }, "Cancelar")));
  return pagina;
}

export const _pruebas = { leerCSV, leerFecha, leerRango, buscarMiembro, nombreProyecto, equivalente, EQ_TAREA, EQ_PROYECTO };
