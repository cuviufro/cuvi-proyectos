// Vistas principales: Inicio, Tareas (tablero / tabla / calendario), Proyectos,
// Proyecto, Miembros y Correos.
import CONFIG from "./config.js";
import { ESTADOS_TAREA, PRIORIDADES, ESTADOS_PROYECTO } from "./store.js";
import {
  S, store, miembro, proyecto, tarea, miembrosActivos, actualizar, crear, eliminar, esAdmin, siguienteOrden,
  tareaVencida, progresoProyecto, preferencias, guardarPreferencias, filtrar, hayFiltros, FILTROS_VACIOS, repintar,
  coordinaciones, nombresCoordinaciones,
} from "./estado.js";
import {
  h, icono, etiqueta, persona, avatar, elegir, modal, confirmar, aviso, autoAltura, debounce,
  fechaCorta, diasHasta, haceCuanto, iso, hoy, aFecha, MESES, DIAS, colorDe, selloProyecto, chipProyecto, isotipo,
} from "./ui.js";
import {
  abrirTarea, nuevaTarea, nuevoProyecto, valorPropiedad, editarPropiedad, fechaNodo, elegirFecha,
  opcionesValor, opcionesMiembros, opcionesProyectos, opcionesAreas,
} from "./panel.js";

const ir = (hash) => { location.hash = hash; };

export function cabecera(seccion, titulo, ...extra) {
  return h("header", { class: "pagina-cab cab-seccion" },
    h("div", { class: "cab-textos" },
      seccion ? h("div", { class: "antetitulo" }, seccion) : null,
      h("h1", { class: "pagina-titulo" }, titulo)),
    ...extra);
}

// =====================================================================
// INICIO: mis tareas agrupadas por fecha + actividad del equipo
// =====================================================================
export function vistaInicio() {
  const mias = S.tareas.filter((t) => t.responsable_id === S.yo.id && t.estado !== "Hecha");
  const grupos = [
    ["Vencidas", (t) => t.fecha_limite && diasHasta(t.fecha_limite) < 0, "rojo"],
    ["Hoy", (t) => diasHasta(t.fecha_limite) === 0, "naranjo"],
    ["Próximos 7 días", (t) => { const n = diasHasta(t.fecha_limite); return n > 0 && n <= 7; }, "azul"],
    ["Más adelante", (t) => diasHasta(t.fecha_limite) > 7, "gris"],
    ["Sin fecha", (t) => !t.fecha_limite, "gris"],
  ];
  const ordenFecha = (a, b) => (a.fecha_limite || "9999").localeCompare(b.fecha_limite || "9999");
  const hechasSemana = S.tareas.filter((t) => t.responsable_id === S.yo.id && t.estado === "Hecha" &&
    t.updated_at && Date.now() - new Date(t.updated_at) < 7 * 86400000).length;

  const hora = new Date().getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 20 ? "Buenas tardes" : "Buenas noches";

  const stats = h("div", { class: "stats" },
    stat(mias.length, "Tareas abiertas", "", "lista"),
    stat(mias.filter((t) => tareaVencida(t)).length, "Vencidas", "rojo", "alerta"),
    stat(mias.filter((t) => { const n = diasHasta(t.fecha_limite); return n != null && n >= 0 && n <= 7; }).length, "Para esta semana", "azul", "reloj"),
    stat(hechasSemana, "Terminadas en 7 días", "verde", "check"));

  const listas = grupos.map(([nombre, cond, color]) => {
    const ts = mias.filter(cond).sort(ordenFecha);
    if (!ts.length) return null;
    return h("section", { class: "grupo-inicio" },
      h("h3", { class: "grupo-titulo" }, h("span", { class: `punto c-${color}` }), nombre, h("span", { class: "contador" }, ts.length)),
      h("div", { class: "lista-filas" }, ts.map(filaTarea)));
  }).filter(Boolean);

  const lidero = S.proyectos.filter((p) => p.responsable_id === S.yo.id && !["Terminado", "Cancelado"].includes(p.estado));
  const recientes = [...S.tareas].sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || "")).slice(0, 8);

  const fechaHoy = new Date().toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
  const pendientes = mias.length;
  return h("div", { class: "pagina" },
    h("header", { class: "hero" },
      h("div", { class: "hero-texto" },
        h("div", { class: "antetitulo" }, fechaHoy),
        h("h1", {}, `${saludo}, ${S.yo.nombre.split(" ")[0]}`),
        h("p", {}, pendientes
          ? `Tienes ${pendientes} tarea${pendientes === 1 ? "" : "s"} abierta${pendientes === 1 ? "" : "s"}.`
          : "Estás al día con tus tareas.")),
      h("div", { class: "hero-sello", "aria-hidden": "true" },
        h("div", { class: "hero-marca" }, isotipo(), h("div", {}, h("strong", {}, CONFIG.sigla || "CUVI"),
          h("span", {}, CONFIG.nombreCompleto || ""))))),
    stats,
    h("div", { class: "inicio-grid" },
      h("div", {},
        h("div", { class: "fila-titulo" }, h("h2", {}, "Mis tareas"),
          h("button", { class: "btn btn-chico", type: "button", onclick: () => nuevaTarea({ responsable_id: S.yo.id }) }, icono("mas", 14), "Nueva")),
        listas.length ? listas : h("div", { class: "vacio-grande" }, "No tienes tareas pendientes. Buen trabajo.")),
      h("div", {},
        lidero.length ? [h("h2", {}, "Proyectos que lideras"), h("div", { class: "mini-proyectos" }, lidero.map(miniProyecto))] : null,
        h("h2", {}, "Actividad reciente del equipo"),
        h("div", { class: "actividad" }, recientes.map((t) => {
          const r = miembro(t.responsable_id);
          return h("button", { class: "act-item", type: "button", onclick: () => abrirTarea(t.id) },
            avatar(r, 22),
            h("div", { class: "act-texto" }, h("div", { class: "act-titulo" }, t.titulo),
              h("div", { class: "texto-suave" }, etiqueta(t.estado, "mini"), " · ", haceCuanto(t.updated_at || t.created_at))));
        })))));
}

function stat(n, texto, color, ic) {
  return h("div", { class: `stat ${color ? `stat-${color}` : ""}` },
    ic ? h("span", { class: "stat-ic", "aria-hidden": "true" }, icono(ic, 18)) : null,
    h("div", {}, h("div", { class: "stat-n" }, n), h("div", { class: "stat-txt" }, texto)));
}

function filaTarea(t) {
  const p = proyecto(t.proyecto_id);
  const check = h("button", {
    class: `check-redondo ${t.estado === "Hecha" ? "on" : ""}`, type: "button",
    "aria-label": t.estado === "Hecha" ? "Marcar como pendiente" : "Marcar como hecha", title: "Marcar como hecha",
    onclick: (e) => {
      e.stopPropagation();
      actualizar("tareas", t.id, { estado: t.estado === "Hecha" ? "Por hacer" : "Hecha" }).catch(() => {});
    },
  }, icono("check", 12));
  return h("div", { class: `fila-tarea ${S.destellos.has(t.id) ? "destello" : ""}`, role: "button", tabindex: "0",
    onclick: () => abrirTarea(t.id), onkeydown: (e) => { if (e.key === "Enter") abrirTarea(t.id); } },
  check,
  h("span", { class: "fila-titulo" }, t.titulo),
  chipProyecto(p),
  etiqueta(t.prioridad, "mini"),
  fechaNodo(t));
}

function miniProyecto(p) {
  const pr = progresoProyecto(p);
  return h("button", { class: "mini-proyecto", type: "button", onclick: () => ir(`#/proyecto/${p.id}`) },
    selloProyecto(p, 22),
    h("span", { class: "mini-nombre" }, p.nombre),
    h("span", { class: "barra", title: `${pr.pct}%` }, h("span", { style: { width: `${pr.pct}%` } })),
    h("span", { class: "texto-suave" }, `${pr.hechas}/${pr.total}`));
}

// =====================================================================
// Barra de filtros
// =====================================================================
function barraFiltros(pref, guardar, { ocultar = [], total, visibles }) {
  const f = pref.filtros;
  const cambiar = (k, v) => { f[k] = v; guardar(); };

  const buscar = h("input", { class: "buscar", type: "search", placeholder: "Buscar tareas…", value: f.q, "aria-label": "Buscar tareas" });
  const alEscribir = debounce(() => cambiar("q", buscar.value), 250);
  buscar.addEventListener("input", alEscribir);

  const boton = (k, nombre, opciones) => {
    const n = f[k].length;
    const b = h("button", { class: `filtro ${n ? "activo" : ""}`, type: "button", "aria-haspopup": "listbox" },
      nombre, n ? h("span", { class: "filtro-n" }, n) : null, icono("abajo", 12));
    b.addEventListener("click", () => elegir(b, { opciones: opciones(), actual: f[k], multiple: true, alElegir: (v) => cambiar(k, v) }));
    return b;
  };
  const conNinguno = (ops, txt) => [...ops, { valor: "__ninguno", nodo: h("span", { class: "vacio" }, txt), texto: txt }];

  const fechas = [["", "Cualquier fecha"], ["vencidas", "Vencidas"], ["hoy", "Hoy"], ["semana", "Próximos 7 días"], ["mes", "Próximos 30 días"], ["sin", "Sin fecha"]];
  const bFecha = h("button", { class: `filtro ${f.fecha ? "activo" : ""}`, type: "button", "aria-haspopup": "listbox" },
    f.fecha ? fechas.find(([v]) => v === f.fecha)[1] : "Fecha", icono("abajo", 12));
  bFecha.addEventListener("click", () => elegir(bFecha, {
    opciones: fechas.map(([v, t]) => ({ valor: v, nodo: h("span", {}, t), texto: t })), actual: f.fecha, permitirVacio: false,
    alElegir: (v) => cambiar("fecha", v),
  }));

  const toggle = (k, txt) => h("button", {
    class: `filtro ${f[k] ? "activo" : ""}`, type: "button", "aria-pressed": String(!!f[k]),
    onclick: () => cambiar(k, !f[k]),
  }, txt);

  return h("div", { class: "filtros", role: "search" },
    h("div", { class: "buscar-caja" }, icono("buscar", 14), buscar),
    toggle("mias", "Mis tareas"),
    ocultar.includes("responsable") ? null : boton("responsable", "Responsable", () => conNinguno(opcionesMiembros(), "Sin asignar")),
    boton("estado", "Estado", () => opcionesValor(ESTADOS_TAREA)),
    boton("prioridad", "Prioridad", () => opcionesValor(PRIORIDADES)),
    boton("area", "Coordinación", () => conNinguno(opcionesAreas(), "Sin coordinación")),
    ocultar.includes("proyecto") ? null : boton("proyecto", "Proyecto", () => conNinguno(opcionesProyectos(), "Sin proyecto")),
    bFecha,
    toggle("ocultarHechas", "Ocultar hechas"),
    hayFiltros(f) ? h("button", { class: "filtro limpiar", type: "button", onclick: () => { pref.filtros = FILTROS_VACIOS(); guardar(); } }, "Limpiar") : null,
    h("span", { class: "texto-suave resultado" }, visibles === total ? `${total} tareas` : `${visibles} de ${total}`));
}

// =====================================================================
// TAREAS: tablero, tabla y calendario (se usa también dentro de Proyecto)
// =====================================================================
const VISTAS = [["tablero", "Tablero", "tablero"], ["tabla", "Tabla", "tabla"], ["calendario", "Calendario", "calendario"]];
const AGRUPAR = [["estado", "Estado"], ["responsable_id", "Responsable"], ["prioridad", "Prioridad"], ["area", "Coordinación"], ["proyecto_id", "Proyecto"]];

export function bloqueTareas({ clave, base, fijo = {}, ocultar = [] }) {
  const pref = preferencias(clave, { vista: "tablero", agrupar: "estado", orden: { campo: "fecha_limite", dir: 1 }, filtros: {} });
  const guardar = () => { guardarPreferencias(clave, pref); repintar(); };
  const visibles = filtrar(base, pref.filtros);

  const pestanas = h("div", { class: "pestanas", role: "tablist" },
    VISTAS.map(([v, txt, ic]) => h("button", {
      class: `pestana ${pref.vista === v ? "activa" : ""}`, role: "tab", type: "button", "aria-selected": String(pref.vista === v),
      onclick: () => { pref.vista = v; guardar(); },
    }, icono(ic, 14), txt)),
    h("div", { class: "pestanas-der" },
      pref.vista === "tablero" ? (() => {
        const b = h("button", { class: "filtro", type: "button" }, "Agrupar: ", AGRUPAR.find(([k]) => k === pref.agrupar)?.[1] ?? "Estado", icono("abajo", 12));
        b.addEventListener("click", () => elegir(b, {
          opciones: AGRUPAR.filter(([k]) => !(k in fijo)).map(([k, t]) => ({ valor: k, nodo: h("span", {}, t), texto: t })),
          actual: pref.agrupar, permitirVacio: false, alElegir: (v) => { pref.agrupar = v; guardar(); },
        }));
        return b;
      })() : null,
      h("button", { class: "btn btn-primario btn-chico", type: "button", onclick: () => nuevaTarea({ ...fijo }) }, icono("mas", 14), "Nueva tarea")));

  let contenido;
  if (pref.vista === "tabla") contenido = tabla(visibles, pref, guardar, fijo);
  else if (pref.vista === "calendario") contenido = calendario(visibles, fijo);
  else contenido = tablero(visibles, pref.agrupar in fijo ? "estado" : pref.agrupar, fijo);

  return h("div", { class: "bloque-tareas" },
    pestanas,
    barraFiltros(pref, guardar, { ocultar, total: base.length, visibles: visibles.length }),
    contenido);
}

export function vistaTareas() {
  return h("div", { class: "pagina ancha" },
    cabecera("Gestión", "Tareas"),
    bloqueTareas({ clave: "tareas", base: S.tareas }));
}

// ---------------------------------------------------------------------
// Tablero (kanban) con arrastrar y soltar
// ---------------------------------------------------------------------
function gruposDe(campo, tareas) {
  const presentes = (k) => [...new Set(tareas.map((t) => t[k]).filter(Boolean))];
  switch (campo) {
    case "estado": return ESTADOS_TAREA.map((v) => ({ valor: v, nodo: etiqueta(v) }));
    case "prioridad": return [...PRIORIDADES].reverse().map((v) => ({ valor: v, nodo: etiqueta(v) }));
    case "area": {
      const base = nombresCoordinaciones();
      const vals = [...base, ...presentes("area").filter((a) => !base.includes(a))];
      return [...vals.map((v) => ({ valor: v, nodo: etiqueta(v) })), { valor: null, nodo: h("span", { class: "vacio" }, "Sin coordinación") }];
    }
    case "responsable_id": {
      const ids = new Set([...miembrosActivos().map((m) => m.id), ...presentes("responsable_id")]);
      return [...[...ids].map((id) => ({ valor: id, nodo: persona(miembro(id), 20) })), { valor: null, nodo: h("span", { class: "vacio" }, "Sin asignar") }];
    }
    case "proyecto_id":
      return [...S.proyectos.filter((p) => p.estado !== "Cancelado" || presentes("proyecto_id").includes(p.id))
        .map((p) => ({ valor: p.id, nodo: chipProyecto(p), texto: p.nombre })),
      { valor: null, nodo: h("span", { class: "vacio" }, "Sin proyecto") }];
    default: return [];
  }
}

let arrastrando = null;

function tablero(tareas, campo, fijo) {
  const grupos = gruposDe(campo, tareas);
  const porOrden = (a, b) => (a.orden - b.orden) || (a.created_at || "").localeCompare(b.created_at || "");

  return h("div", { class: "tablero", "data-scroll": "tablero" }, grupos.map((g) => {
    const ts = tareas.filter((t) => (t[campo] ?? null) === g.valor).sort(porOrden);
    const cuerpo = h("div", { class: "columna-cuerpo" }, ts.map((t) => tarjeta(t, campo)));
    const col = h("section", { class: "columna", "aria-label": `Columna: ${g.nodo.textContent}` },
      h("div", { class: "columna-cab" }, g.nodo, h("span", { class: "contador" }, ts.length)),
      cuerpo,
      agregarEnLinea({ ...fijo, [campo]: g.valor }));

    col.addEventListener("dragover", (e) => {
      if (!arrastrando) return;
      e.preventDefault();
      col.classList.add("sobre");
      const despues = tarjetaDespues(cuerpo, e.clientY);
      const fantasma = document.querySelector(".tarjeta.arrastrando");
      if (fantasma) despues ? cuerpo.insertBefore(fantasma, despues) : cuerpo.append(fantasma);
    });
    col.addEventListener("dragleave", (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove("sobre"); });
    col.addEventListener("drop", (e) => {
      e.preventDefault();
      col.classList.remove("sobre");
      if (!arrastrando) return;
      const t = tarea(arrastrando);
      arrastrando = null;
      if (!t) return;
      // Calcula el nuevo orden según la posición donde se soltó.
      const ids = [...cuerpo.querySelectorAll(".tarjeta")].map((el) => el.dataset.id);
      const i = ids.indexOf(t.id);
      const vecinos = ids.filter((id) => id !== t.id).map(tarea).filter(Boolean);
      const antes = vecinos[i - 1];
      const despues = vecinos[i];
      let orden;
      if (antes && despues) orden = (Number(antes.orden) + Number(despues.orden)) / 2;
      else if (antes) orden = Number(antes.orden) + 1;
      else if (despues) orden = Number(despues.orden) - 1;
      else orden = t.orden;
      const cambios = {};
      if ((t[campo] ?? null) !== g.valor) cambios[campo] = g.valor;
      if (orden !== t.orden && !(antes && despues && Number(antes.orden) === Number(despues.orden))) cambios.orden = orden;
      if (Object.keys(cambios).length) actualizar("tareas", t.id, cambios).catch(() => {});
      else repintar();
    });
    return col;
  }));
}

function tarjetaDespues(cont, y) {
  const els = [...cont.querySelectorAll(".tarjeta:not(.arrastrando)")];
  return els.reduce((mejor, el) => {
    const r = el.getBoundingClientRect();
    const d = y - r.top - r.height / 2;
    return d < 0 && d > mejor.d ? { d, el } : mejor;
  }, { d: -Infinity, el: null }).el;
}

function tarjeta(t, campoGrupo) {
  const p = proyecto(t.proyecto_id);
  const r = miembro(t.responsable_id);
  const el = h("article", {
    class: `tarjeta ${t.estado === "Hecha" ? "hecha" : ""} ${S.destellos.has(t.id) ? "destello" : ""}`,
    draggable: true, tabindex: "0", dataset: { id: t.id }, "aria-label": t.titulo,
    onclick: () => abrirTarea(t.id),
    onkeydown: (e) => { if (e.key === "Enter") abrirTarea(t.id); },
  },
  h("div", { class: "tarjeta-titulo" }, t.titulo),
  p && campoGrupo !== "proyecto_id" ? chipProyecto(p, "div") : null,
  h("div", { class: "tarjeta-pie" },
    campoGrupo !== "estado" ? etiqueta(t.estado, "mini") : null,
    campoGrupo !== "prioridad" ? etiqueta(t.prioridad, "mini") : null,
    t.fecha_limite ? fechaNodo(t) : null,
    h("span", { class: "relleno" }),
    campoGrupo !== "responsable_id" ? avatar(r, 22) : null));
  el.addEventListener("dragstart", (e) => {
    arrastrando = t.id;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", t.id);
    requestAnimationFrame(() => el.classList.add("arrastrando"));
  });
  el.addEventListener("dragend", () => {
    el.classList.remove("arrastrando");
    document.querySelectorAll(".columna.sobre, .dia.sobre").forEach((c) => c.classList.remove("sobre"));
    if (arrastrando) { arrastrando = null; repintar(); }
  });
  return el;
}

function agregarEnLinea(valores) {
  const caja = h("div", { class: "agregar" });
  const boton = h("button", { class: "agregar-btn", type: "button" }, icono("mas", 14), "Nueva");
  caja.append(boton);
  boton.addEventListener("click", () => {
    const input = h("input", { class: "campo", placeholder: "Nombre de la tarea y Enter", "aria-label": "Nombre de la nueva tarea" });
    caja.replaceChildren(input);
    input.focus();
    let creando = false;
    input.addEventListener("keydown", async (e) => {
      if (e.key === "Escape") { caja.replaceChildren(boton); return; }
      if (e.key !== "Enter" || creando) return;
      const titulo = input.value.trim();
      if (!titulo) return;
      creando = true;
      try {
        const v = { ...valores };
        if (v.proyecto_id && !v.area) v.area = proyecto(v.proyecto_id)?.area ?? null;
        await crear("tareas", { titulo, orden: siguienteOrden(), ...v });
        // Tras repintar, vuelve a abrir el campo en la misma columna.
        setTimeout(() => {
          const misma = [...document.querySelectorAll(".agregar")].find((c) => c.dataset.clave === caja.dataset.clave);
          misma?.querySelector(".agregar-btn")?.click();
        }, 80);
      } catch { creando = false; }
    });
    input.addEventListener("blur", () => { if (!input.value.trim()) setTimeout(() => caja.isConnected && caja.replaceChildren(boton), 150); });
  });
  caja.dataset.clave = JSON.stringify(valores);
  return caja;
}

// ---------------------------------------------------------------------
// Tabla con orden por columna y edición directa
// ---------------------------------------------------------------------
const COLUMNAS = [
  ["titulo", "Nombre"], ["estado", "Estado"], ["responsable_id", "Responsable"], ["fecha_limite", "Fecha límite"],
  ["prioridad", "Prioridad"], ["proyecto_id", "Proyecto"], ["area", "Coordinación"], ["updated_at", "Editada"],
];
const RANGO = {
  estado: (v) => ESTADOS_TAREA.indexOf(v), prioridad: (v) => PRIORIDADES.indexOf(v),
  responsable_id: (v) => miembro(v)?.nombre ?? "~", proyecto_id: (v) => proyecto(v)?.nombre ?? "~",
};

function tabla(tareas, pref, guardar, fijo) {
  const { campo, dir } = pref.orden;
  const clave = (t) => {
    const v = t[campo];
    if (RANGO[campo]) return RANGO[campo](v);
    return v ?? (dir > 0 ? "\uffff" : "");
  };
  const filas = [...tareas].sort((a, b) => {
    const x = clave(a); const y = clave(b);
    return (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "es")) * dir;
  });
  const cols = COLUMNAS.filter(([k]) => !(k in fijo));

  const thead = h("thead", {}, h("tr", {}, cols.map(([k, txt]) => h("th", { scope: "col", "aria-sort": campo === k ? (dir > 0 ? "ascending" : "descending") : "none" },
    h("button", {
      class: "th-btn", type: "button",
      onclick: () => { pref.orden = { campo: k, dir: campo === k ? -dir : 1 }; guardar(); },
    }, txt, campo === k ? h("span", { class: "flecha" }, dir > 0 ? "↑" : "↓") : null)))));

  const tbody = h("tbody", {}, filas.map((t) => h("tr", { class: S.destellos.has(t.id) ? "destello" : "" }, cols.map(([k]) => {
    if (k === "titulo") {
      return h("td", { class: "td-titulo" }, h("button", { class: "celda-titulo", type: "button", onclick: () => abrirTarea(t.id) },
        h("span", { class: t.estado === "Hecha" ? "tachado" : "" }, t.titulo), h("span", { class: "abrir" }, "ABRIR")));
    }
    if (k === "updated_at") return h("td", { class: "texto-suave" }, haceCuanto(t.updated_at || t.created_at));
    const b = h("button", { class: "celda", type: "button", "aria-label": `Cambiar ${k}` }, valorPropiedad(t, k));
    b.addEventListener("click", () => editarPropiedad(b, t, k));
    return h("td", {}, b);
  }))));

  const nueva = h("tr", { class: "fila-nueva" }, h("td", { colspan: cols.length }, agregarEnLinea({ ...fijo })));
  tbody.append(nueva);

  return h("div", { class: "tabla-caja", "data-scroll": "tabla" },
    h("table", { class: "tabla" }, thead, tbody),
    !filas.length ? h("div", { class: "vacio-grande" }, "No hay tareas con estos filtros.") : null);
}

// ---------------------------------------------------------------------
// Calendario mensual (arrastra una tarea a otro día para moverla)
// ---------------------------------------------------------------------
let mesCal = null;

function calendario(tareas, fijo) {
  if (!mesCal) { const d = new Date(); mesCal = { y: d.getFullYear(), m: d.getMonth() }; }
  const { y, m } = mesCal;
  const primero = new Date(y, m, 1);
  const inicio = new Date(y, m, 1 - ((primero.getDay() + 6) % 7));
  const dias = [];
  for (let i = 0; i < 42; i++) dias.push(new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i));
  while (dias.length > 35 && dias[dias.length - 7].getMonth() !== m) dias.splice(-7);
  const hoyS = hoy();
  const sinFecha = tareas.filter((t) => !t.fecha_limite).length;

  const mover = (delta) => { const d = new Date(y, m + delta, 1); mesCal = { y: d.getFullYear(), m: d.getMonth() }; repintar(); };

  return h("div", { class: "calendario" },
    h("div", { class: "cal-cab" },
      h("h3", {}, `${MESES[m][0].toUpperCase()}${MESES[m].slice(1)} ${y}`),
      h("div", { class: "cal-nav" },
        sinFecha ? h("span", { class: "texto-suave" }, `${sinFecha} sin fecha`) : null,
        h("button", { class: "btn-icono", type: "button", "aria-label": "Mes anterior", onclick: () => mover(-1) }, icono("izq")),
        h("button", { class: "btn btn-chico", type: "button", onclick: () => { mesCal = null; repintar(); } }, "Hoy"),
        h("button", { class: "btn-icono", type: "button", "aria-label": "Mes siguiente", onclick: () => mover(1) }, icono("der")))),
    h("div", { class: "cal-grid" },
      DIAS.map((d) => h("div", { class: "cal-dia-nombre" }, d)),
      dias.map((d) => {
        const s = iso(d);
        const ts = tareas.filter((t) => t.fecha_limite === s);
        const celda = h("div", { class: `dia ${d.getMonth() !== m ? "fuera" : ""} ${s === hoyS ? "hoy" : ""}` },
          h("div", { class: "dia-cab" },
            h("span", { class: "dia-num" }, d.getDate()),
            h("button", { class: "dia-mas", type: "button", "aria-label": `Nueva tarea el ${d.getDate()}`, onclick: () => nuevaTarea({ ...fijo, fecha_limite: s }) }, icono("mas", 12))),
          ts.slice(0, 4).map((t) => {
            const chip = h("button", {
              class: `cal-tarea c-${colorDe(t.estado)} ${t.estado === "Hecha" ? "hecha" : ""} ${S.destellos.has(t.id) ? "destello" : ""}`,
              type: "button", draggable: true, title: t.titulo, onclick: () => abrirTarea(t.id),
            }, t.titulo);
            chip.addEventListener("dragstart", (e) => { arrastrando = t.id; e.dataTransfer.setData("text/plain", t.id); });
            chip.addEventListener("dragend", () => { arrastrando = null; document.querySelectorAll(".dia.sobre").forEach((c) => c.classList.remove("sobre")); });
            return chip;
          }),
          ts.length > 4 ? h("button", {
            class: "cal-mas", type: "button",
            onclick: (e) => elegir(e.currentTarget, {
              opciones: ts.map((t) => ({ valor: t.id, nodo: h("span", {}, t.titulo), texto: t.titulo })), actual: null, permitirVacio: false,
              alElegir: (id) => abrirTarea(id),
            }),
          }, `+${ts.length - 4} más`) : null);
        celda.addEventListener("dragover", (e) => { if (arrastrando) { e.preventDefault(); celda.classList.add("sobre"); } });
        celda.addEventListener("dragleave", () => celda.classList.remove("sobre"));
        celda.addEventListener("drop", (e) => {
          e.preventDefault();
          celda.classList.remove("sobre");
          const t = tarea(arrastrando);
          arrastrando = null;
          if (t && t.fecha_limite !== s) actualizar("tareas", t.id, { fecha_limite: s }).catch(() => {});
        });
        return celda;
      })));
}

// =====================================================================
// PROYECTOS
// =====================================================================
export function vistaProyectos() {
  const pref = preferencias("proyectos", { verCerrados: false, filtros: {} });
  const lista = S.proyectos.filter((p) => pref.verCerrados || !["Terminado", "Cancelado"].includes(p.estado));
  const cerrados = S.proyectos.length - S.proyectos.filter((p) => !["Terminado", "Cancelado"].includes(p.estado)).length;
  return h("div", { class: "pagina ancha" },
    cabecera("Gestión", "Proyectos"),
    h("div", { class: "pestanas" },
      h("span", { class: "texto-suave" }, `${lista.length} proyectos`),
      h("div", { class: "pestanas-der" },
        cerrados ? h("button", {
          class: `filtro ${pref.verCerrados ? "activo" : ""}`, type: "button", "aria-pressed": String(pref.verCerrados),
          onclick: () => { pref.verCerrados = !pref.verCerrados; guardarPreferencias("proyectos", pref); repintar(); },
        }, `Mostrar terminados (${cerrados})`) : null,
        h("button", { class: "btn btn-primario btn-chico", type: "button", onclick: () => nuevoProyecto((p) => ir(`#/proyecto/${p.id}`)) }, icono("mas", 14), "Nuevo proyecto"))),
    lista.length
      ? h("div", { class: "galeria" }, lista.map(tarjetaProyecto))
      : h("div", { class: "vacio-grande" }, "Aún no hay proyectos. Crea el primero con «Nuevo proyecto»."));
}

function tarjetaProyecto(p) {
  const pr = progresoProyecto(p);
  const r = miembro(p.responsable_id);
  const abiertas = S.tareas.filter((t) => t.proyecto_id === p.id && t.estado !== "Hecha");
  const vencidas = abiertas.filter(tareaVencida).length;
  return h("button", { class: `tarjeta-proyecto ${S.destellos.has(p.id) ? "destello" : ""}`, type: "button", onclick: () => ir(`#/proyecto/${p.id}`) },
    h("div", { class: "tp-cab" },
      selloProyecto(p, 40),
      h("div", { class: "tp-titulos" },
        h("div", { class: "tp-nombre" }, p.nombre),
        h("div", { class: "tp-area" }, p.area || "Sin coordinación")),
      etiqueta(p.estado, "mini")),
    h("div", { class: "tp-meta" },
      h("div", { class: "tp-fila" }, persona(r, 20)),
      h("div", { class: "tp-fila texto-suave" }, icono("calendario", 13),
        p.fecha_fin ? `Término ${fechaCorta(p.fecha_fin)}` : "Sin fecha de término")),
    h("div", { class: "tp-progreso" },
      h("span", { class: "barra" }, h("span", { style: { width: `${pr.pct}%` } })),
      h("span", { class: "texto-suave" }, `${pr.hechas}/${pr.total} tareas`)),
    vencidas ? h("div", { class: "tp-alerta" }, icono("alerta", 13), `${vencidas} tarea${vencidas > 1 ? "s" : ""} vencida${vencidas > 1 ? "s" : ""}`) : null);
}

export function vistaProyecto(id) {
  const p = proyecto(id);
  if (!p) return h("div", { class: "pagina" }, cabecera("", "Proyecto no encontrado"), h("p", {}, h("a", { href: "#/proyectos" }, "Volver a proyectos")));

  const titulo = h("input", { class: "pagina-titulo input-titulo", value: p.nombre, "aria-label": "Nombre del proyecto" });
  const guardarTitulo = () => { const v = titulo.value.trim(); if (v && v !== proyecto(id)?.nombre) actualizar("proyectos", id, { nombre: v }).catch(() => {}); };
  titulo.addEventListener("blur", guardarTitulo);
  titulo.addEventListener("keydown", (e) => { if (e.key === "Enter") titulo.blur(); });

  const desc = autoAltura(h("textarea", { class: "panel-desc", placeholder: "Describe el objetivo del proyecto…", "aria-label": "Descripción del proyecto" }));
  desc.value = p.descripcion || "";
  const guardarDesc = debounce(() => { if (desc.value !== proyecto(id)?.descripcion) actualizar("proyectos", id, { descripcion: desc.value }).catch(() => {}); }, 900);
  desc.addEventListener("input", guardarDesc);
  desc.addEventListener("blur", () => guardarDesc.ahora());

  const prop = (campo, nombre, ic) => {
    let contenido;
    if (campo === "responsable_id") contenido = persona(miembro(p.responsable_id), 20);
    else if (campo.startsWith("fecha")) contenido = p[campo] ? fechaCorta(p[campo]) : h("span", { class: "vacio" }, "Sin fecha");
    else contenido = etiqueta(p[campo]);
    const b = h("button", { class: "prop-valor", type: "button", "aria-label": `Cambiar ${nombre.toLowerCase()}` }, contenido);
    b.addEventListener("click", () => {
      const guardar = (v) => { if ((p[campo] ?? null) !== (v ?? null)) actualizar("proyectos", id, { [campo]: v }).catch(() => {}); };
      if (campo === "estado") elegir(b, { opciones: opcionesValor(ESTADOS_PROYECTO), actual: p.estado, permitirVacio: false, alElegir: guardar });
      if (campo === "responsable_id") elegir(b, { opciones: opcionesMiembros(), actual: p.responsable_id, alElegir: guardar });
      if (campo === "area") elegir(b, { opciones: opcionesAreas(), actual: p.area, alElegir: guardar });
      if (campo.startsWith("fecha")) elegirFecha(b, p[campo], guardar);
    });
    return h("div", { class: "prop" }, h("div", { class: "prop-nombre" }, icono(ic, 15), nombre), b);
  };
  const pr = progresoProyecto(p);

  const borrar = h("button", {
    class: "btn btn-chico btn-fantasma", type: "button",
    onclick: async () => {
      if (await confirmar("Eliminar proyecto", `¿Eliminar «${p.nombre}»? Sus tareas no se borran: quedan sin proyecto.`)) {
        eliminar("proyectos", id).then(() => { aviso("Proyecto eliminado"); ir("#/proyectos"); }).catch(() => {});
      }
    },
  }, icono("basura", 14), "Eliminar");

  return h("div", { class: "pagina ancha" },
    h("nav", { class: "migas", "aria-label": "Ruta" }, h("a", { href: "#/proyectos" }, "Proyectos"), " / ", p.nombre),
    h("header", { class: "pagina-cab cab-proyecto" }, selloProyecto(p, 52), titulo, borrar),
    h("div", { class: "proyecto-info" },
      h("div", { class: "props" },
        prop("estado", "Estado", "check"), prop("responsable_id", "Responsable", "usuario"), prop("area", "Coordinación", "personas"),
        prop("fecha_inicio", "Inicio", "calendario"), prop("fecha_fin", "Término", "calendario"),
        h("div", { class: "prop" }, h("div", { class: "prop-nombre" }, icono("tablero", 15), "Avance"),
          h("div", { class: "prop-valor estatico" }, h("span", { class: "barra ancha" }, h("span", { style: { width: `${pr.pct}%` } })), ` ${pr.hechas}/${pr.total} tareas · ${pr.pct}%`))),
      desc),
    h("h2", { class: "seccion-h2" }, "Tareas del proyecto"),
    bloqueTareas({ clave: "proyecto", base: S.tareas.filter((t) => t.proyecto_id === id), fijo: { proyecto_id: id }, ocultar: ["proyecto"] }));
}

// =====================================================================
// MIEMBROS
// =====================================================================
export function vistaMiembros() {
  const admin = esAdmin();
  const lista = [...S.miembros].sort((a, b) => (b.activo - a.activo) || a.nombre.localeCompare(b.nombre, "es"));
  const abiertas = (id) => S.tareas.filter((t) => t.responsable_id === id && t.estado !== "Hecha").length;

  const fila = (m) => {
    const celda = (campo, contenido, editar) => {
      if (!admin) return h("td", {}, contenido);
      const b = h("button", { class: "celda", type: "button", "aria-label": `Cambiar ${campo}` }, contenido);
      b.addEventListener("click", () => editar(b));
      return h("td", {}, b);
    };
    return h("tr", { class: m.activo ? "" : "inactivo" },
      h("td", {}, persona(m, 24)),
      h("td", { class: "texto-suave" }, m.email),
      celda("coordinación", etiqueta(m.area), (b) => elegir(b, { opciones: opcionesAreas(), actual: m.area, alElegir: (v) => actualizar("miembros", m.id, { area: v }).catch(() => {}) })),
      celda("rol", etiqueta(m.rol), (b) => elegir(b, {
        opciones: opcionesValor(["admin", "miembro"]), actual: m.rol, permitirVacio: false,
        alElegir: (v) => {
          if (m.id === S.yo.id && v !== "admin" && S.miembros.filter((x) => x.rol === "admin" && x.activo).length <= 1) {
            aviso("Debe quedar al menos un administrador.", "error");
            return;
          }
          actualizar("miembros", m.id, { rol: v }).catch(() => {});
        },
      })),
      h("td", {}, abiertas(m.id)),
      h("td", {}, admin && m.id !== S.yo.id
        ? h("button", { class: "btn btn-chico", type: "button", onclick: () => actualizar("miembros", m.id, { activo: !m.activo }).catch(() => {}) }, m.activo ? "Desactivar" : "Reactivar")
        : h("span", { class: "texto-suave" }, m.activo ? "Activo" : "Inactivo")));
  };

  const pref = preferencias("miembros", { pestana: "personas" });
  const pestana = (id, txt, ic) => h("button", {
    class: `pestana ${pref.pestana === id ? "activa" : ""}`, type: "button", role: "tab", "aria-selected": String(pref.pestana === id),
    onclick: () => { pref.pestana = id; guardarPreferencias("miembros", pref); repintar(); },
  }, icono(ic, 15), txt);
  const enCoord = pref.pestana === "coordinaciones";

  return h("div", { class: "pagina ancha" },
    cabecera("Equipo", "Miembros"),
    h("p", { class: "texto-suave subtitulo" }, enCoord
      ? (admin ? "Las coordinaciones de la agrupación. Si cambias un nombre, se actualiza en todas las personas, proyectos y tareas."
        : "Las coordinaciones de la agrupación. Solo un administrador puede cambiarlas.")
      : (admin ? "Agrega aquí a cada persona del equipo. Luego ella crea su cuenta en la página con ese mismo correo."
        : "Personas del equipo. Solo un administrador puede agregar o editar miembros.")),
    h("div", { class: "pestanas", role: "tablist" },
      pestana("personas", `Personas (${S.miembros.filter((m) => m.activo).length})`, "personas"),
      pestana("coordinaciones", `Coordinaciones (${nombresCoordinaciones().length})`, "tablero"),
      admin ? h("div", { class: "pestanas-der" }, enCoord
        ? h("button", { class: "btn btn-primario btn-chico", type: "button", onclick: nuevaCoordinacion }, icono("mas", 14), "Agregar coordinación")
        : h("button", { class: "btn btn-primario btn-chico", type: "button", onclick: nuevoMiembro }, icono("mas", 14), "Agregar miembro")) : null),
    enCoord ? tablaCoordinaciones(admin) : h("div", { class: "tabla-caja" }, h("table", { class: "tabla" },
      h("thead", {}, h("tr", {}, ["Nombre", "Correo", "Coordinación", "Rol", "Tareas abiertas", "Estado"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, lista.map(fila)))));
}

// ---------------------------------------------------------------------
// Coordinaciones: nombre, color y orden (solo admin edita)
// ---------------------------------------------------------------------
const COLORES = [["gris", "Gris"], ["azul", "Celeste"], ["amarillo", "Dorado"], ["cafe", "Café"], ["verde", "Verde"],
  ["naranjo", "Naranjo"], ["morado", "Morado"], ["rosado", "Rosado"], ["rojo", "Rojo"]];

function tablaCoordinaciones(admin) {
  const lista = coordinaciones();
  if (!lista.length) {
    return h("div", { class: "vacio-grande" }, admin
      ? "Aún no hay coordinaciones guardadas. Agrega la primera con «Agregar coordinación»."
      : "Aún no hay coordinaciones guardadas.");
  }
  const usos = (nombre) => ({
    miembros: S.miembros.filter((m) => m.area === nombre && m.activo).length,
    proyectos: S.proyectos.filter((p) => p.area === nombre).length,
    tareas: S.tareas.filter((t) => t.area === nombre && t.estado !== "Hecha").length,
  });
  const mover = (i, d) => {
    const a = lista[i], b = lista[i + d];
    if (!b) return;
    let oa = a.orden ?? i, ob = b.orden ?? i + d;
    if (oa === ob) { oa = i; ob = i + d; }
    actualizar("coordinaciones", a.id, { orden: ob }).catch(() => {});
    actualizar("coordinaciones", b.id, { orden: oa }).catch(() => {});
  };
  const fila = (c, i) => {
    const u = usos(c.nombre);
    let nombre;
    if (admin) {
      nombre = h("input", { class: "campo campo-tabla", value: c.nombre, "aria-label": `Nombre de la coordinación ${c.nombre}`, maxlength: "60" });
      const guardar = () => {
        const v = nombre.value.trim();
        if (!v) { nombre.value = c.nombre; return; }
        if (v !== c.nombre) actualizar("coordinaciones", c.id, { nombre: v }).then(() => aviso("Coordinación renombrada")).catch(() => { nombre.value = c.nombre; });
      };
      nombre.addEventListener("blur", guardar);
      nombre.addEventListener("keydown", (e) => { if (e.key === "Enter") nombre.blur(); if (e.key === "Escape") { nombre.value = c.nombre; nombre.blur(); } });
    } else nombre = h("span", { class: "celda" }, c.nombre);

    const muestra = etiqueta(c.nombre, "mini");
    let color = h("span", { class: "celda" }, muestra);
    if (admin) {
      color = h("button", { class: "celda", type: "button", "aria-label": `Cambiar color de ${c.nombre}` }, muestra);
      color.addEventListener("click", () => elegir(color, {
        opciones: COLORES.map(([v, t]) => ({ valor: v, nodo: h("span", { class: `etiqueta mini c-${v}` }, t), texto: t })),
        actual: c.color, permitirVacio: false, alElegir: (v) => actualizar("coordinaciones", c.id, { color: v }).catch(() => {}),
      }));
    }
    return h("tr", { class: S.destellos.has(c.id) ? "destello" : "" },
      h("td", { class: "td-titulo" }, nombre),
      h("td", {}, color),
      h("td", { class: "texto-suave" }, u.miembros),
      h("td", { class: "texto-suave" }, u.proyectos),
      h("td", { class: "texto-suave" }, u.tareas),
      admin ? h("td", { class: "acciones-fila" },
        h("button", { class: "btn-icono", type: "button", "aria-label": `Subir ${c.nombre}`, title: "Subir", disabled: i === 0, onclick: () => mover(i, -1) }, icono("arriba", 15)),
        h("button", { class: "btn-icono", type: "button", "aria-label": `Bajar ${c.nombre}`, title: "Bajar", disabled: i === lista.length - 1, onclick: () => mover(i, 1) }, icono("abajo", 15)),
        h("button", {
          class: "btn-icono", type: "button", "aria-label": `Eliminar ${c.nombre}`, title: "Eliminar",
          onclick: async () => {
            const total = u.miembros + u.proyectos + S.tareas.filter((t) => t.area === c.nombre).length;
            const msg = total
              ? `¿Eliminar «${c.nombre}»? ${u.miembros} persona(s), ${u.proyectos} proyecto(s) y sus tareas quedarán sin coordinación.`
              : `¿Eliminar «${c.nombre}»?`;
            if (await confirmar("Eliminar coordinación", msg)) eliminar("coordinaciones", c.id).then(() => aviso("Coordinación eliminada")).catch(() => {});
          },
        }, icono("basura", 15))) : null);
  };
  return h("div", { class: "tabla-caja coord-tabla" }, h("table", { class: "tabla" },
    h("thead", {}, h("tr", {}, ["Coordinación", "Color", "Personas", "Proyectos", "Tareas abiertas", admin ? "" : null]
      .filter((t) => t !== null).map((t) => h("th", { scope: "col" }, t)))),
    h("tbody", {}, lista.map(fila))));
}

function nuevaCoordinacion() {
  const nombre = h("input", { class: "campo", placeholder: "Ej.: Coordinación Académica", "aria-label": "Nombre de la coordinación", maxlength: "60" });
  const boton = h("button", { class: "btn btn-primario", type: "button" }, "Agregar");
  const enviar = async () => {
    const v = nombre.value.trim();
    if (!v) { nombre.focus(); return; }
    boton.disabled = true;
    const max = S.coordinaciones.reduce((m, c) => Math.max(m, Number(c.orden) || 0), 0);
    try {
      await crear("coordinaciones", { nombre: v, color: COLORES[S.coordinaciones.length % 5][0], orden: max + 1 });
      m.cerrar();
      aviso("Coordinación agregada");
    } catch { boton.disabled = false; }
  };
  boton.addEventListener("click", enviar);
  nombre.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); enviar(); } });
  const m = modal({
    titulo: "Nueva coordinación", ancho: 420,
    cuerpo: h("div", { class: "form" }, h("label", { class: "etq" }, "Nombre", nombre)),
    acciones: [h("button", { class: "btn", type: "button", onclick: () => m.cerrar() }, "Cancelar"), boton],
  });
  nombre.focus();
}

function nuevoMiembro() {
  const v = { area: null, rol: "miembro" };
  const nombre = h("input", { class: "campo", placeholder: "Nombre y apellido", "aria-label": "Nombre" });
  const email = h("input", { class: "campo", type: "email", placeholder: "correo@ejemplo.com", "aria-label": "Correo" });
  const bArea = h("button", { class: "prop-valor", type: "button" }, etiqueta(null));
  const bRol = h("button", { class: "prop-valor", type: "button" }, etiqueta("miembro"));
  bArea.addEventListener("click", () => elegir(bArea, { opciones: opcionesAreas(), actual: v.area, alElegir: (x) => { v.area = x; bArea.replaceChildren(etiqueta(x)); } }));
  bRol.addEventListener("click", () => elegir(bRol, { opciones: opcionesValor(["admin", "miembro"]), actual: v.rol, permitirVacio: false, alElegir: (x) => { v.rol = x; bRol.replaceChildren(etiqueta(x)); } }));
  const boton = h("button", { class: "btn btn-primario", type: "button" }, "Agregar");
  boton.addEventListener("click", async () => {
    const correo = email.value.trim().toLowerCase();
    if (!nombre.value.trim()) return nombre.focus();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) { aviso("Escribe un correo válido.", "error"); return email.focus(); }
    if (S.miembros.some((m) => m.email.toLowerCase() === correo)) { aviso("Ese correo ya está en la lista.", "error"); return; }
    boton.disabled = true;
    try {
      await crear("miembros", { nombre: nombre.value.trim(), email: correo, area: v.area, rol: v.rol, activo: true });
      m.cerrar();
      aviso(`Listo. Pídele a ${nombre.value.trim().split(" ")[0]} que cree su cuenta con ${correo}.`, "info", 6000);
    } catch { boton.disabled = false; }
  });
  const m = modal({
    titulo: "Agregar miembro",
    cuerpo: h("div", { class: "form" },
      h("label", { class: "etq" }, "Nombre", nombre),
      h("label", { class: "etq" }, "Correo", email),
      h("div", { class: "props" },
        h("div", { class: "prop" }, h("div", { class: "prop-nombre" }, "Coordinación"), bArea),
        h("div", { class: "prop" }, h("div", { class: "prop-nombre" }, "Rol"), bRol))),
    acciones: [h("button", { class: "btn", type: "button", onclick: () => m.cerrar() }, "Cancelar"), boton],
  });
}

// =====================================================================
// CORREOS (solo admin): registro de avisos enviados
// =====================================================================
const TIPOS = {
  tarea_asignada: "Tarea asignada", tarea_estado: "Cambio de estado", tarea_cambios: "Cambio de fecha/prioridad",
  tarea_terminada: "Tarea terminada", comentario: "Comentario", recordatorio: "Recordatorio (vence mañana)",
  vencida: "Tarea vencida", proyecto_asignado: "Proyecto asignado", proyecto_estado: "Cambio de estado de proyecto",
};

export function vistaCorreos(contenedor) {
  const cuerpo = h("div", { class: "tabla-caja" }, h("p", { class: "texto-suave" }, "Cargando…"));
  store.notificaciones().then((ns) => {
    if (!ns.length) { cuerpo.replaceChildren(h("div", { class: "vacio-grande" }, "Aún no se ha enviado ningún correo.")); return; }
    cuerpo.replaceChildren(h("table", { class: "tabla" },
      h("thead", {}, h("tr", {}, ["Fecha", "Tipo", "Para", "Sobre", "Estado"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, ns.map((n) => h("tr", {},
        h("td", { class: "texto-suave" }, haceCuanto(n.created_at)),
        h("td", {}, TIPOS[n.tipo] || n.tipo),
        h("td", {}, n.destinatario),
        h("td", {}, n.datos?.titulo || n.datos?.proyecto || "—"),
        h("td", {}, h("span", { class: `etiqueta mini c-${n.estado === "error" ? "rojo" : n.estado.startsWith("enviado") ? "verde" : "gris"}`, title: n.error || "" }, n.estado),
          n.error ? h("div", { class: "texto-suave error-txt" }, n.error) : null))))));
  }).catch((e) => cuerpo.replaceChildren(h("p", { class: "error-txt" }, e.message)));
  return h("div", { class: "pagina ancha" },
    cabecera("Administración", "Correos enviados"),
    h("p", { class: "texto-suave subtitulo" }, store.demo
      ? "En el modo demo no salen correos reales: aquí ves cuáles se habrían enviado."
      : "Los correos salen solos cada minuto. Si alguno muestra «error», pasa el mouse para ver el motivo."),
    cuerpo);
}
