// Panel lateral de tarea, editores de propiedades y ventanas de creación.
import CONFIG from "./config.js";
import { ESTADOS_TAREA, PRIORIDADES, ESTADOS_PROYECTO } from "./store.js";
import {
  S, store, miembro, proyecto, tarea, miembrosActivos, actualizar, crear, eliminar, alComentar, siguienteOrden, esAdmin,
} from "./estado.js";
import {
  h, icono, etiqueta, persona, avatar, elegir, abrirPopover, cerrarPopover, modal, confirmar, aviso, autoAltura,
  debounce, fechaCorta, fechaRelativa, diasHasta, haceCuanto,
} from "./ui.js";

// ---------------------------------------------------------------------
// Opciones para los menús
// ---------------------------------------------------------------------
export const opcionesValor = (valores) => valores.map((v) => ({ valor: v, nodo: etiqueta(v), texto: v }));
export const opcionesMiembros = () => miembrosActivos().map((m) => ({ valor: m.id, nodo: persona(m, 20), texto: `${m.nombre} ${m.email}` }));
export const opcionesProyectos = () => S.proyectos
  .filter((p) => p.estado !== "Cancelado")
  .map((p) => ({ valor: p.id, nodo: h("span", { class: "persona" }, h("span", {}, p.icono || "📁"), h("span", {}, p.nombre)), texto: p.nombre }));
export const opcionesAreas = () => opcionesValor(CONFIG.areas);

// Muestra el valor de una propiedad de tarea.
export function valorPropiedad(t, campo) {
  switch (campo) {
    case "estado": case "prioridad": case "area": return etiqueta(t[campo]);
    case "responsable_id": return persona(miembro(t.responsable_id), 20);
    case "proyecto_id": {
      const p = proyecto(t.proyecto_id);
      return p ? h("span", { class: "chip-proyecto" }, `${p.icono || "📁"} ${p.nombre}`) : h("span", { class: "vacio" }, "Sin proyecto");
    }
    case "fecha_limite": return fechaNodo(t);
    default: return String(t[campo] ?? "");
  }
}
export function fechaNodo(t) {
  if (!t.fecha_limite) return h("span", { class: "vacio" }, "Sin fecha");
  const n = diasHasta(t.fecha_limite);
  const cls = t.estado !== "Hecha" && n < 0 ? "fecha vencida" : t.estado !== "Hecha" && n <= 1 ? "fecha pronto" : "fecha";
  return h("span", { class: cls, title: fechaCorta(t.fecha_limite) }, fechaRelativa(t.fecha_limite));
}

// Abre el editor adecuado para una propiedad de tarea.
export function editarPropiedad(ancla, t, campo) {
  const guardar = (v) => {
    if ((t[campo] ?? null) === (v ?? null)) return;
    actualizar("tareas", t.id, { [campo]: v }).catch(() => {});
  };
  if (campo === "estado") return elegir(ancla, { opciones: opcionesValor(ESTADOS_TAREA), actual: t.estado, permitirVacio: false, alElegir: guardar });
  if (campo === "prioridad") return elegir(ancla, { opciones: opcionesValor(PRIORIDADES), actual: t.prioridad, permitirVacio: false, alElegir: guardar });
  if (campo === "area") return elegir(ancla, { opciones: opcionesAreas(), actual: t.area, alElegir: guardar });
  if (campo === "responsable_id") return elegir(ancla, { opciones: opcionesMiembros(), actual: t.responsable_id, alElegir: guardar, placeholder: "Buscar persona…" });
  if (campo === "proyecto_id") {
    return elegir(ancla, {
      opciones: opcionesProyectos(), actual: t.proyecto_id, placeholder: "Buscar proyecto…",
      alElegir: (v) => {
        const cambios = { proyecto_id: v };
        const p = proyecto(v);
        if (p?.area && !t.area) cambios.area = p.area;
        actualizar("tareas", t.id, cambios).catch(() => {});
      },
    });
  }
  if (campo === "fecha_limite") return elegirFecha(ancla, t.fecha_limite, guardar);
}

export function elegirFecha(ancla, actual, alElegir) {
  const input = h("input", { type: "date", class: "campo", value: actual || "", "aria-label": "Fecha" });
  const rapido = (txt, dias) => h("button", {
    class: "pop-item", type: "button",
    onclick: () => {
      const d = new Date();
      d.setDate(d.getDate() + dias);
      cerrarPopover();
      alElegir(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    },
  }, txt);
  input.addEventListener("change", () => { if (input.value) { cerrarPopover(); alElegir(input.value); } });
  return abrirPopover(ancla, [
    h("div", { class: "pop-fecha" }, input),
    h("div", { class: "pop-lista" },
      rapido("Hoy", 0), rapido("Mañana", 1), rapido("En una semana", 7),
      h("button", { class: "pop-item", type: "button", onclick: () => { cerrarPopover(); alElegir(null); } }, h("span", { class: "vacio" }, "Quitar fecha"))),
  ], { ancho: 240 });
}

// ---------------------------------------------------------------------
// Panel lateral de una tarea (estilo "vista previa" de Notion)
// ---------------------------------------------------------------------
let panel = null; // { id, el, refrescar, quitarOyente }

export const tareaAbierta = () => panel?.id ?? null;

export function cerrarPanel({ desdeRuta = false } = {}) {
  if (!panel) return;
  panel.guardarPendiente?.();
  panel.quitarOyente?.();
  panel.el.remove();
  document.body.classList.remove("con-panel");
  panel = null;
  if (!desdeRuta) {
    const [ruta, q = ""] = location.hash.split("?");
    const p = new URLSearchParams(q);
    if (p.has("tarea")) {
      p.delete("tarea");
      const s = p.toString();
      history.replaceState(null, "", `${ruta}${s ? `?${s}` : ""}`);
    }
  }
}

export function abrirTarea(id) {
  const [ruta, q = ""] = location.hash.split("?");
  const p = new URLSearchParams(q);
  if (p.get("tarea") !== id) {
    p.set("tarea", id);
    history.replaceState(null, "", `${ruta || "#/inicio"}?${p}`);
  }
  mostrarPanel(id);
}

export function mostrarPanel(id) {
  if (panel?.id === id) { panel.refrescar(); return; }
  cerrarPanel({ desdeRuta: true });
  const t0 = tarea(id);
  if (!t0) { aviso("Esa tarea ya no existe o no tienes acceso.", "error"); return; }

  const titulo = autoAltura(h("textarea", { class: "panel-titulo", rows: 1, placeholder: "Sin título", "aria-label": "Título de la tarea" }));
  const desc = autoAltura(h("textarea", { class: "panel-desc", placeholder: "Agrega una descripción, pasos o enlaces…", "aria-label": "Descripción" }));
  const props = h("div", { class: "props" });
  const listaCom = h("div", { class: "comentarios" });
  const inputCom = autoAltura(h("textarea", { class: "campo com-input", rows: 1, placeholder: "Escribe un comentario… (Enter para enviar)", "aria-label": "Nuevo comentario" }));
  const meta = h("div", { class: "panel-meta" });

  const guardarTitulo = debounce(() => {
    const t = tarea(id);
    const v = titulo.value.trim();
    if (t && v && v !== t.titulo) actualizar("tareas", id, { titulo: v }).catch(() => {});
  }, 700);
  const guardarDesc = debounce(() => {
    const t = tarea(id);
    if (t && desc.value !== t.descripcion) actualizar("tareas", id, { descripcion: desc.value }).catch(() => {});
  }, 900);
  titulo.addEventListener("input", guardarTitulo);
  titulo.addEventListener("blur", () => guardarTitulo.ahora());
  titulo.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); desc.focus(); } });
  desc.addEventListener("input", guardarDesc);
  desc.addEventListener("blur", () => guardarDesc.ahora());

  const CAMPOS = [
    ["estado", "Estado", "check"],
    ["responsable_id", "Responsable", "usuario"],
    ["fecha_limite", "Fecha límite", "calendario"],
    ["prioridad", "Prioridad", "filtro"],
    ["proyecto_id", "Proyecto", "carpeta"],
    ["area", "Área", "personas"],
  ];

  function refrescar() {
    const t = tarea(id);
    if (!t) { aviso("Alguien eliminó esta tarea.", "info"); cerrarPanel(); return; }
    if (document.activeElement !== titulo && titulo.value !== t.titulo) { titulo.value = t.titulo; }
    if (document.activeElement !== desc && desc.value !== (t.descripcion || "")) desc.value = t.descripcion || "";
    requestAnimationFrame(() => { titulo.style.height = "auto"; titulo.style.height = `${titulo.scrollHeight}px`; desc.style.height = "auto"; desc.style.height = `${desc.scrollHeight}px`; });
    props.replaceChildren(...CAMPOS.map(([campo, nombre, ic]) => {
      const valor = h("button", { class: "prop-valor", type: "button", "aria-label": `Cambiar ${nombre.toLowerCase()}` }, valorPropiedad(t, campo));
      valor.addEventListener("click", () => editarPropiedad(valor, tarea(id), campo));
      return h("div", { class: "prop" }, h("div", { class: "prop-nombre" }, icono(ic, 15), nombre), valor);
    }));
    const autor = miembro(t.creado_por);
    meta.replaceChildren(
      h("span", {}, "Creada por ", autor ? autor.nombre : "—", " · ", haceCuanto(t.created_at)),
      h("span", {}, "Editada ", haceCuanto(t.updated_at || t.created_at)),
    );
  }

  async function cargarComentarios() {
    try {
      const cs = await store.comentarios(id);
      listaCom.replaceChildren(...(cs.length ? cs.map((c) => {
        const a = miembro(c.autor_id);
        const puedeBorrar = esAdmin() || c.autor_id === S.yo?.id;
        return h("div", { class: "comentario" }, avatar(a, 24),
          h("div", { class: "com-cuerpo" },
            h("div", { class: "com-cab" }, h("strong", {}, a?.nombre || "Alguien"), h("span", { class: "texto-suave" }, haceCuanto(c.created_at)),
              puedeBorrar ? h("button", {
                class: "btn-icono mini", type: "button", "aria-label": "Eliminar comentario",
                onclick: async () => {
                  if (await confirmar("Eliminar comentario", "¿Seguro que quieres eliminar este comentario?")) {
                    try { await store.eliminar("comentarios", c.id); cargarComentarios(); } catch (e) { aviso(e.message, "error"); }
                  }
                },
              }, icono("basura", 13)) : null),
            h("div", { class: "com-texto" }, c.texto)));
      }) : [h("p", { class: "texto-suave" }, "Aún no hay comentarios.")]));
    } catch (e) {
      listaCom.replaceChildren(h("p", { class: "texto-suave" }, `No se pudieron cargar los comentarios: ${e.message}`));
    }
  }

  async function enviarComentario() {
    const texto = inputCom.value.trim();
    if (!texto) return;
    inputCom.value = "";
    inputCom.style.height = "auto";
    try {
      await store.crear("comentarios", { tarea_id: id, texto });
      cargarComentarios();
    } catch (e) {
      inputCom.value = texto;
      aviso(e.message, "error");
    }
  }
  inputCom.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviarComentario(); }
  });

  const el = h("aside", { class: "panel", "aria-label": "Detalle de la tarea" },
    h("div", { class: "panel-barra" },
      h("button", { class: "btn-icono", type: "button", "aria-label": "Cerrar panel", title: "Cerrar (Esc)", onclick: () => cerrarPanel() }, icono("der", 18)),
      h("div", { class: "separador" }),
      h("button", {
        class: "btn-icono", type: "button", "aria-label": "Copiar enlace", title: "Copiar enlace",
        onclick: () => {
          const url = `${location.origin}${location.pathname}#/tareas?tarea=${id}`;
          navigator.clipboard?.writeText(url).then(() => aviso("Enlace copiado")).catch(() => aviso(url));
        },
      }, icono("enlace")),
      h("button", {
        class: "btn-icono", type: "button", "aria-label": "Eliminar tarea", title: "Eliminar tarea",
        onclick: async () => {
          const t = tarea(id);
          if (t && await confirmar("Eliminar tarea", `¿Eliminar «${t.titulo}»? No se puede deshacer.`)) {
            eliminar("tareas", id).then(() => { cerrarPanel(); aviso("Tarea eliminada"); }).catch(() => {});
          }
        },
      }, icono("basura"))),
    h("div", { class: "panel-cuerpo" },
      titulo, props, h("hr"),
      h("div", { class: "seccion-titulo" }, "Descripción"), desc,
      h("hr"),
      h("div", { class: "seccion-titulo" }, "Comentarios"), listaCom,
      h("div", { class: "com-nuevo" }, avatar(S.yo, 24), inputCom),
      meta));

  document.body.append(el);
  document.body.classList.add("con-panel");
  titulo.value = t0.titulo;
  desc.value = t0.descripcion || "";
  refrescar();
  cargarComentarios();
  const quitarOyente = alComentar((tareaId) => { if (tareaId === id || !tareaId) cargarComentarios(); });
  panel = { id, el, refrescar, quitarOyente, guardarPendiente: () => { guardarTitulo.ahora(); guardarDesc.ahora(); } };
  if (!t0.titulo || t0.titulo === "Sin título") titulo.focus();
}

export function refrescarPanel() { panel?.refrescar(); }

// ---------------------------------------------------------------------
// Ventana "Nueva tarea"
// ---------------------------------------------------------------------
export function nuevaTarea(valores = {}) {
  const v = { estado: "Por hacer", prioridad: "Media", ...valores };
  const titulo = h("input", { class: "campo campo-grande", placeholder: "Nombre de la tarea", "aria-label": "Nombre de la tarea", required: true });
  const desc = autoAltura(h("textarea", { class: "campo", rows: 3, placeholder: "Descripción (opcional)", "aria-label": "Descripción" }));
  const props = h("div", { class: "props" });
  const CAMPOS = [["estado", "Estado"], ["responsable_id", "Responsable"], ["fecha_limite", "Fecha límite"], ["prioridad", "Prioridad"], ["proyecto_id", "Proyecto"], ["area", "Área"]];
  function pintar() {
    props.replaceChildren(...CAMPOS.map(([campo, nombre]) => {
      const b = h("button", { class: "prop-valor", type: "button", "aria-label": `Elegir ${nombre.toLowerCase()}` }, valorPropiedad(v, campo));
      b.addEventListener("click", () => {
        const fijar = (x) => {
          v[campo] = x;
          if (campo === "proyecto_id" && x && !v.area) v.area = proyecto(x)?.area ?? null;
          pintar();
        };
        if (campo === "estado") elegir(b, { opciones: opcionesValor(ESTADOS_TAREA), actual: v.estado, permitirVacio: false, alElegir: fijar });
        if (campo === "prioridad") elegir(b, { opciones: opcionesValor(PRIORIDADES), actual: v.prioridad, permitirVacio: false, alElegir: fijar });
        if (campo === "area") elegir(b, { opciones: opcionesAreas(), actual: v.area, alElegir: fijar });
        if (campo === "responsable_id") elegir(b, { opciones: opcionesMiembros(), actual: v.responsable_id, alElegir: fijar });
        if (campo === "proyecto_id") elegir(b, { opciones: opcionesProyectos(), actual: v.proyecto_id, alElegir: fijar });
        if (campo === "fecha_limite") elegirFecha(b, v.fecha_limite, fijar);
      });
      return h("div", { class: "prop" }, h("div", { class: "prop-nombre" }, nombre), b);
    }));
  }
  pintar();
  const boton = h("button", { class: "btn btn-primario", type: "submit" }, "Crear tarea");
  const form = h("form", { class: "form" }, titulo, props, desc);
  async function enviar(e) {
    e?.preventDefault();
    const nombre = titulo.value.trim();
    if (!nombre) { titulo.focus(); return; }
    boton.disabled = true;
    try {
      const t = await crear("tareas", {
        titulo: nombre, descripcion: desc.value.trim(), estado: v.estado, prioridad: v.prioridad,
        responsable_id: v.responsable_id ?? null, fecha_limite: v.fecha_limite ?? null,
        proyecto_id: v.proyecto_id ?? null, area: v.area ?? null, orden: siguienteOrden(),
      });
      m.cerrar();
      const r = miembro(t.responsable_id);
      aviso(r && r.id !== S.yo?.id ? `Tarea creada. Se avisará por correo a ${r.nombre}.` : "Tarea creada");
    } catch { boton.disabled = false; }
  }
  form.addEventListener("submit", enviar);
  const m = modal({
    titulo: "Nueva tarea", cuerpo: form, ancho: 520,
    acciones: [h("button", { class: "btn", type: "button", onclick: () => m.cerrar() }, "Cancelar"), boton],
  });
  boton.addEventListener("click", enviar);
  titulo.focus();
}

// ---------------------------------------------------------------------
// Ventana "Nuevo proyecto"
// ---------------------------------------------------------------------
export const EMOJIS = ["📁", "🎤", "💼", "📣", "🎓", "🏭", "🤝", "💰", "📊", "🧪", "🏆", "📅", "🚀", "🎯", "📝", "🌱", "🛠️", "🎉"];

export function elegirEmoji(ancla, alElegir) {
  abrirPopover(ancla, h("div", { class: "emojis" }, EMOJIS.map((e) =>
    h("button", { class: "emoji", type: "button", "aria-label": `Ícono ${e}`, onclick: () => { cerrarPopover(); alElegir(e); } }, e))), { ancho: 236 });
}

export function nuevoProyecto(alCrear) {
  const v = { icono: "📁", estado: "Planificación", responsable_id: S.yo?.id ?? null, area: S.yo?.area ?? null };
  const botonIcono = h("button", { class: "btn-emoji", type: "button", "aria-label": "Cambiar ícono" }, v.icono);
  botonIcono.addEventListener("click", () => elegirEmoji(botonIcono, (e) => { v.icono = e; botonIcono.textContent = e; }));
  const nombre = h("input", { class: "campo campo-grande", placeholder: "Nombre del proyecto", "aria-label": "Nombre del proyecto" });
  const desc = autoAltura(h("textarea", { class: "campo", rows: 3, placeholder: "¿De qué se trata? (opcional)", "aria-label": "Descripción" }));
  const props = h("div", { class: "props" });
  const CAMPOS = [["estado", "Estado"], ["responsable_id", "Responsable"], ["area", "Área"], ["fecha_inicio", "Inicio"], ["fecha_fin", "Término"]];
  function pintar() {
    props.replaceChildren(...CAMPOS.map(([campo, n]) => {
      let contenido;
      if (campo === "responsable_id") contenido = persona(miembro(v.responsable_id), 20);
      else if (campo.startsWith("fecha")) contenido = v[campo] ? fechaCorta(v[campo]) : h("span", { class: "vacio" }, "Sin fecha");
      else contenido = etiqueta(v[campo]);
      const b = h("button", { class: "prop-valor", type: "button", "aria-label": `Elegir ${n.toLowerCase()}` }, contenido);
      b.addEventListener("click", () => {
        const fijar = (x) => { v[campo] = x; pintar(); };
        if (campo === "estado") elegir(b, { opciones: opcionesValor(ESTADOS_PROYECTO), actual: v.estado, permitirVacio: false, alElegir: fijar });
        if (campo === "responsable_id") elegir(b, { opciones: opcionesMiembros(), actual: v.responsable_id, alElegir: fijar });
        if (campo === "area") elegir(b, { opciones: opcionesAreas(), actual: v.area, alElegir: fijar });
        if (campo.startsWith("fecha")) elegirFecha(b, v[campo], fijar);
      });
      return h("div", { class: "prop" }, h("div", { class: "prop-nombre" }, n), b);
    }));
  }
  pintar();
  const boton = h("button", { class: "btn btn-primario", type: "button" }, "Crear proyecto");
  async function enviar(e) {
    e?.preventDefault();
    if (!nombre.value.trim()) { nombre.focus(); return; }
    boton.disabled = true;
    try {
      const p = await crear("proyectos", {
        nombre: nombre.value.trim(), descripcion: desc.value.trim(), icono: v.icono, estado: v.estado,
        responsable_id: v.responsable_id ?? null, area: v.area ?? null,
        fecha_inicio: v.fecha_inicio ?? null, fecha_fin: v.fecha_fin ?? null,
      });
      m.cerrar();
      aviso("Proyecto creado");
      alCrear?.(p);
    } catch { boton.disabled = false; }
  }
  boton.addEventListener("click", enviar);
  nombre.addEventListener("keydown", (e) => { if (e.key === "Enter") enviar(e); });
  const m = modal({
    titulo: "Nuevo proyecto", ancho: 520,
    cuerpo: h("div", { class: "form" }, h("div", { class: "fila-nombre" }, botonIcono, nombre), props, desc),
    acciones: [h("button", { class: "btn", type: "button", onclick: () => m.cerrar() }, "Cancelar"), boton],
  });
  nombre.focus();
}
