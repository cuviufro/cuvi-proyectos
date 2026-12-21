// Utilidades de interfaz: crear elementos, fechas, colores, menús, avisos.
import CONFIG from "./config.js";

export function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") {
      // Por CSSOM (no como atributo), así la política CSP puede prohibir estilos inline.
      for (const [p, val] of Object.entries(v)) p.startsWith("--") ? el.style.setProperty(p, val) : (el.style[p] = val);
    }
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (["value", "checked", "selected", "disabled", "contentEditable", "draggable", "hidden"].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of hijos.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Íconos SVG simples (trazo), para no depender de fuentes externas.
const P = {
  casa: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  check: "M4 12.5 9 17.5 20 6.5",
  lista: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  carpeta: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  calendario: "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 2v4M16 2v4",
  personas: "M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-1a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  correo: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6",
  mas: "M12 5v14M5 12h14",
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3",
  filtro: "M3 5h18l-7 8.5V19l-4 2v-7.5z",
  tablero: "M4 4h5v16H4zM10.5 4h5v10h-5zM17 4h3v7h-3z",
  tabla: "M3 5h18v14H3zM3 10h18M3 15h18M9 5v14",
  cerrar: "M6 6l12 12M18 6 6 18",
  basura: "M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3",
  enlace: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  luna: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  salir: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3",
  menu: "M3 6h18M3 12h18M3 18h18",
  izq: "M15 18l-6-6 6-6",
  der: "M9 18l6-6-6-6",
  abajo: "M6 9l6 6 6-6",
  arriba: "M6 15l6-6 6 6",
  ojo: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  editar: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  alerta: "M12 3 2 20h20zM12 10v4M12 17h.01",
  reloj: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  engranaje: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  subir: "M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  globo: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
  usuario: "M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
};
export function icono(nombre, tam = 16, clase = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", tam);
  svg.setAttribute("height", tam);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icono");
  if (clase) svg.classList.add(clase);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", P[nombre] || "");
  svg.append(path);
  return svg;
}

// ---------------------------------------------------------------------
// Fechas (todas en hora local, formato AAAA-MM-DD)
// ---------------------------------------------------------------------
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const hoy = () => iso(new Date());
export function aFecha(s) {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function diasHasta(s) {
  if (!s) return null;
  return Math.round((aFecha(s) - aFecha(hoy())) / 86400000);
}
export function fechaCorta(s) {
  if (!s) return "";
  const d = aFecha(s);
  const txt = `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
  return d.getFullYear() === new Date().getFullYear() ? txt : `${txt} ${d.getFullYear()}`;
}
export function fechaRelativa(s) {
  const n = diasHasta(s);
  if (n == null) return "";
  if (n === 0) return "Hoy";
  if (n === 1) return "Mañana";
  if (n === -1) return "Ayer";
  if (n > 1 && n < 7) return `En ${n} días`;
  if (n < -1 && n > -7) return `Hace ${-n} días`;
  return fechaCorta(s);
}
export function haceCuanto(ts) {
  const s = Math.round((Date.now() - new Date(ts)) / 1000);
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `hace ${Math.floor(s / 86400)} d`;
  return fechaCorta(ts.slice(0, 10));
}

// ---------------------------------------------------------------------
// Colores tipo Notion
// ---------------------------------------------------------------------
export const COLOR_VALOR = {
  "Por hacer": "gris", "En curso": "azul", "En revisión": "amarillo", "Bloqueada": "rojo", "Hecha": "verde",
  "Baja": "gris", "Media": "azul", "Alta": "naranjo", "Urgente": "rojo",
  "Planificación": "gris", "En pausa": "amarillo", "Terminado": "verde", "Cancelado": "rojo",
  "admin": "amarillo", "miembro": "gris",
};
const PALETA = ["azul", "amarillo", "cafe", "gris", "verde"];
let colorArea = () => null;
export function definirColorArea(fn) { colorArea = fn; }
export function colorDe(texto) {
  if (!texto) return "gris";
  const deArea = colorArea(texto);
  if (deArea) return deArea;
  if (COLOR_VALOR[texto]) return COLOR_VALOR[texto];
  if (CONFIG.areas?.includes(texto)) return "gris";  // coordinación aún sin color
  let n = 0;
  for (const c of texto) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[n % PALETA.length];
}
export const etiqueta = (texto, extra = "") =>
  texto ? h("span", { class: `etiqueta c-${colorDe(texto)} ${extra}` }, texto) : h("span", { class: "vacio" }, "Vacío");

// Isotipo de CUVI (red de nodos), en vector. Toma el color del texto.
const ISOTIPO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 555 375" aria-hidden="true" focusable="false">'
  + '<g stroke="currentColor" fill="none"><path d="M36 113L167 235" stroke-width="10"/><path d="M191 48L339 29" stroke-width="10"/><path d="M199 51L299 166" stroke-width="15"/><path d="M186 55L165 233" stroke-width="10"/><path d="M337 36L302 166" stroke-width="10"/><path d="M343 33L444 134" stroke-width="10"/><path d="M302 173L440 135" stroke-width="15"/><path d="M302 169L171 239" stroke-width="15"/><path d="M300 165L325 337" stroke-width="15"/><path d="M167 235L319 339" stroke-width="10"/><path d="M444 139L321 338" stroke-width="15"/><path d="M445 136L517 300" stroke-width="10"/></g><g fill="currentColor"><ellipse cx="340" cy="36" rx="30" ry="26" transform="rotate(119 340 36)"/><ellipse cx="192" cy="56" rx="42" ry="36" transform="rotate(119 192 56)"/><ellipse cx="35" cy="114" rx="30" ry="26" transform="rotate(121 35 114)"/><ellipse cx="441" cy="137" rx="42" ry="36" transform="rotate(118 441 137)"/><ellipse cx="300" cy="165" rx="61" ry="50" transform="rotate(120 300 165)"/><ellipse cx="168" cy="234" rx="42" ry="35" transform="rotate(121 168 234)"/><ellipse cx="519" cy="299" rx="30" ry="26" transform="rotate(118 519 299)"/><ellipse cx="320" cy="338" rx="30" ry="26" transform="rotate(123 320 338)"/></g></svg>';
export function isotipo(clase = "") {
  const s = h("span", { class: `isotipo ${clase}`, "aria-hidden": "true" });
  s.innerHTML = ISOTIPO;
  return s;
}

// Sello de proyecto: iniciales sobre fondo arena.
const PALABRAS_VACIAS = new Set(["de", "del", "la", "las", "el", "los", "y", "en", "para", "a", "con", "e"]);
export function inicialesProyecto(nombre = "") {
  const pals = nombre.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const utiles = pals.filter((p) => !PALABRAS_VACIAS.has(p.toLowerCase()));
  const base = utiles.length ? utiles : pals;
  if (!base.length) return "P";
  return (base.length > 1 ? base[0][0] + base[1][0] : base[0].slice(0, 2)).toUpperCase();
}
export function selloProyecto(p, tam = 20) {
  return h("span", {
    class: "sello-proyecto", "aria-hidden": "true",
    style: { width: `${tam}px`, height: `${tam}px`, fontSize: `${Math.max(8, Math.round(tam * 0.4))}px`, borderRadius: `${Math.max(4, Math.round(tam * 0.22))}px` },
  }, inicialesProyecto(p?.nombre));
}
export const chipProyecto = (p, etiqueta = "span") => p
  ? h(etiqueta, { class: "chip-proyecto", title: p.nombre }, icono("carpeta", 12), h("span", { class: "chip-txt" }, p.nombre))
  : null;

// Solo direcciones web (o imágenes del propio repositorio): nunca "javascript:".
export function urlSegura(u) {
  const v = String(u || "").trim();
  if (/^https?:\/\/[^\s<>"']+$/i.test(v)) return v;
  if (/^img\/[\w./-]+$/i.test(v) && !v.includes("..")) return v;
  return null;
}

export function iniciales(nombre = "?") {
  const p = nombre.trim().split(/\s+/);
  return ((p[0]?.[0] || "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "?";
}
export function avatar(m, tam = 20) {
  if (!m) return h("span", { class: "avatar vacio-av", style: { width: `${tam}px`, height: `${tam}px` } }, icono("usuario", tam - 6));
  return h("span", {
    class: `avatar c-${colorDe(m.nombre)}`, title: m.nombre,
    style: { width: `${tam}px`, height: `${tam}px`, fontSize: `${Math.round(tam * 0.45)}px` },
  }, iniciales(m.nombre));
}
export const persona = (m, tam) => m
  ? h("span", { class: "persona" }, avatar(m, tam), h("span", { class: "persona-nombre" }, m.nombre))
  : h("span", { class: "vacio" }, "Sin asignar");

// ---------------------------------------------------------------------
// Menús flotantes (popover)
// ---------------------------------------------------------------------
let popoverAbierto = null;
export function cerrarPopover() {
  if (popoverAbierto) {
    popoverAbierto.cerrar();
    popoverAbierto = null;
  }
}
export function abrirPopover(ancla, contenido, { ancho } = {}) {
  cerrarPopover();
  const pop = h("div", { class: "popover", role: "dialog" }, contenido);
  if (ancho) pop.style.width = `${ancho}px`;
  document.body.append(pop);
  const r = ancla.getBoundingClientRect();
  const pr = pop.getBoundingClientRect();
  let top = r.bottom + 4;
  let left = r.left;
  if (top + pr.height > innerHeight - 8) top = Math.max(8, r.top - pr.height - 4);
  if (left + pr.width > innerWidth - 8) left = Math.max(8, innerWidth - pr.width - 8);
  pop.style.top = `${top}px`;
  pop.style.left = `${left}px`;
  const fuera = (e) => { if (!pop.contains(e.target) && !ancla.contains(e.target)) cerrarPopover(); };
  const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrarPopover(); ancla.focus?.(); } };
  setTimeout(() => document.addEventListener("mousedown", fuera), 0);
  document.addEventListener("keydown", tecla, true);
  popoverAbierto = {
    el: pop,
    cerrar() {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla, true);
      pop.remove();
    },
  };
  pop.querySelector("input")?.focus();
  return pop;
}

// Menú para elegir una opción (o varias) con buscador.
// opciones: [{ valor, nodo, texto }]
export function elegir(ancla, { opciones, actual, multiple = false, alElegir, permitirVacio = true, placeholder = "Buscar…" }) {
  let seleccion = new Set(multiple ? actual || [] : []);
  const lista = h("div", { class: "pop-lista", role: "listbox" });
  const buscador = h("input", { class: "pop-buscar", placeholder, "aria-label": "Buscar opción" });
  function pintar() {
    const q = buscador.value.trim().toLowerCase();
    lista.replaceChildren();
    const visibles = opciones.filter((o) => !q || (o.texto || "").toLowerCase().includes(q));
    if (permitirVacio && !multiple && !q) visibles.unshift({ valor: null, nodo: h("span", { class: "vacio" }, "Quitar"), texto: "" });
    for (const o of visibles) {
      const marcado = multiple ? seleccion.has(o.valor) : o.valor === actual;
      const item = h("button", { class: `pop-item ${marcado ? "activo" : ""}`, role: "option", "aria-selected": String(marcado), type: "button" },
        multiple ? h("span", { class: `casilla ${marcado ? "on" : ""}` }, marcado ? icono("check", 12) : null) : null,
        o.nodo,
        !multiple && marcado ? h("span", { class: "pop-check" }, icono("check", 14)) : null);
      item.addEventListener("click", () => {
        if (multiple) {
          seleccion.has(o.valor) ? seleccion.delete(o.valor) : seleccion.add(o.valor);
          alElegir([...seleccion]);
          pintar();
        } else {
          cerrarPopover();
          alElegir(o.valor);
        }
      });
      lista.append(item);
    }
    if (!visibles.length) lista.append(h("div", { class: "pop-nada" }, "Sin resultados"));
  }
  buscador.addEventListener("input", pintar);
  buscador.addEventListener("keydown", (e) => {
    if (e.key === "Enter") lista.querySelector(".pop-item")?.click();
    if (e.key === "ArrowDown") { e.preventDefault(); lista.querySelector(".pop-item")?.focus(); }
  });
  lista.addEventListener("keydown", (e) => {
    const items = [...lista.querySelectorAll(".pop-item")];
    const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[Math.min(i + 1, items.length - 1)]?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); i <= 0 ? buscador.focus() : items[i - 1].focus(); }
  });
  pintar();
  return abrirPopover(ancla, [opciones.length > 6 ? buscador : null, lista], { ancho: 260 });
}

// ---------------------------------------------------------------------
// Ventanas (modal) y avisos (toast)
// ---------------------------------------------------------------------
export function modal({ titulo, cuerpo, acciones = [], ancho = 460 }) {
  const previo = document.activeElement;
  const caja = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": titulo, style: { maxWidth: `${ancho}px` } },
    h("div", { class: "modal-cab" }, h("h2", {}, titulo),
      h("button", { class: "btn-icono", type: "button", "aria-label": "Cerrar", onclick: () => cerrar() }, icono("cerrar"))),
    h("div", { class: "modal-cuerpo" }, cuerpo),
    acciones.length ? h("div", { class: "modal-pie" }, acciones) : null);
  const fondo = h("div", { class: "fondo-modal", onmousedown: (e) => { if (e.target === fondo) cerrar(); } }, caja);
  const tecla = (e) => { if (e.key === "Escape" && !document.querySelector(".popover")) cerrar(); };
  function cerrar() {
    document.removeEventListener("keydown", tecla);
    fondo.remove();
    previo?.focus?.();
  }
  document.addEventListener("keydown", tecla);
  document.body.append(fondo);
  (caja.querySelector("input, textarea, select") || caja.querySelector(".modal-pie .btn-primario"))?.focus();
  return { cerrar, caja };
}

export function confirmar(titulo, texto, textoBoton = "Eliminar") {
  return new Promise((ok) => {
    const m = modal({
      titulo, cuerpo: h("p", { class: "texto-suave" }, texto),
      acciones: [
        h("button", { class: "btn", type: "button", onclick: () => { m.cerrar(); ok(false); } }, "Cancelar"),
        h("button", { class: "btn btn-peligro", type: "button", onclick: () => { m.cerrar(); ok(true); } }, textoBoton),
      ],
    });
  });
}

export function aviso(texto, tipo = "info", ms = 3500) {
  let zona = document.getElementById("avisos");
  if (!zona) {
    zona = h("div", { id: "avisos", role: "status", "aria-live": "polite" });
    document.body.append(zona);
  }
  const t = h("div", { class: `aviso aviso-${tipo}` }, texto);
  zona.append(t);
  setTimeout(() => { t.classList.add("sale"); setTimeout(() => t.remove(), 300); }, ms);
}

// Ajusta la altura de un textarea a su contenido.
export function autoAltura(ta) {
  const ajustar = () => { ta.style.height = "auto"; ta.style.height = `${ta.scrollHeight}px`; };
  ta.addEventListener("input", ajustar);
  requestAnimationFrame(ajustar);
  return ta;
}

export function debounce(fn, ms = 400) {
  let t;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.ahora = (...a) => { clearTimeout(t); fn(...a); };
  return d;
}
