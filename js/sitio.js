// Sitio público de CUVI: portada, nosotros, proyectos (con galerías), equipo, patrocinadores
// y contacto. Los datos vienen de la función sitio_publico() de Supabase
// (solo lo que un administrador marcó como público). Sin conexión o en modo
// demo, usa los textos de js/config.js y datos de ejemplo.
import CONFIG from "./config.js";
import { logoParticulas } from "./particulas.js";
import { h, isotipo, iniciales, MESES, urlSegura } from "./ui.js";
import { datosDeEjemplo, CLAVE_DEMO } from "./store.js";
import { ACTIVIDADES } from "./actividades.js";
import { carrusel, fuentesFoto } from "./carrusel.js";

const raiz = document.getElementById("sitio");

// ---------------------------------------------------------------------
// Datos
// ---------------------------------------------------------------------
// Logos incluidos en el repositorio (img/patrocinadores/). Se usan cuando el
// patrocinador no tiene un logo propio cargado en Intranet → Sitio web.
const LOGOS_BASE = {
  "FICA UFRO": "img/patrocinadores/ufro.webp",
  "Colegio de Ingenieros": "img/patrocinadores/colegio-ingenieros.webp",
  "CONDEFI": "img/patrocinadores/condefi.webp",
  "DDE UFRO": "img/patrocinadores/dde.webp",
};

export const PATROCINADORES_BASE = [
  { sigla: "FICA UFRO", nombre: "Facultad de Ingeniería y Ciencias, Universidad de La Frontera",
    descripcion: "Nuestra casa académica: la facultad donde estudian los integrantes de CUVI y que respalda nuestras actividades." },
  { sigla: "Colegio de Ingenieros", nombre: "Colegio de Ingenieros de Chile",
    descripcion: "La asociación gremial de la ingeniería chilena, que respalda a CUVI como capítulo universitario." },
  { sigla: "CONDEFI", nombre: "Corporación de Facultades de Ingeniería de Chile",
    descripcion: "Red de facultades de ingeniería del país que impulsa la vinculación de los estudiantes con el mundo profesional." },
  { sigla: "DDE UFRO", nombre: "Dirección de Desarrollo Estudiantil, Universidad de La Frontera",
    descripcion: "La unidad de la UFRO que reconoce y acompaña a las agrupaciones estudiantiles. CUVI es una agrupación validada por la DDE." },
];

const SITIO_BASE = {
  lema: "Conectamos el talento de Ingeniería Civil Industrial UFRO con la industria.",
  descripcion: "CUVI es el Capítulo Universitario de Vinculación Industrial de la Universidad de La Frontera: una agrupación de estudiantes que acerca la academia y la empresa a través de visitas industriales, talleres, congresos y oportunidades de práctica.",
  mision: CONFIG.mision, vision: CONFIG.vision, ubicacion: "Temuco, Región de La Araucanía",
};

const ORDEN_ESTADO = { "En curso": 0, "Planificación": 1, "En pausa": 2, "Terminado": 3 };
const sinVacios = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v != null && v !== ""));

// Igual que sitio_publico() en la base de datos, para el modo demo.
export function armarSitioPublico(d) {
  const orden = new Map((d.coordinaciones || []).map((c) => [c.nombre, c.orden ?? 0]));
  const fecha = (p) => p.fecha_inicio || (p.created_at || "").slice(0, 10);
  const rango = (p) => ORDEN_ESTADO[p.estado] ?? 3;
  return {
    sitio: { ...SITIO_BASE, ...sinVacios(d.sitio?.[0]) },
    proyectos: d.proyectos.filter((p) => p.publico && p.estado !== "Cancelado")
      .sort((a, b) => rango(a) - rango(b) || fecha(b).localeCompare(fecha(a)) || a.nombre.localeCompare(b.nombre))
      .map((p) => ({ id: p.id, nombre: p.nombre, resumen: p.resumen_publico, estado: p.estado, area: p.area, fecha_inicio: p.fecha_inicio, fecha_fin: p.fecha_fin })),
    integrantes: d.miembros.filter((m) => m.publico && m.activo)
      .sort((a, b) => (orden.get(a.area) ?? 999) - (orden.get(b.area) ?? 999) || a.nombre.localeCompare(b.nombre))
      .map((m) => ({ nombre: m.nombre, cargo: m.cargo, area: m.area, linkedin: m.linkedin, foto_url: m.foto_url })),
    coordinaciones: [...(d.coordinaciones || [])].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)).map((c) => c.nombre),
    patrocinadores: [...(d.patrocinadores || PATROCINADORES_BASE)].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
  };
}

async function cargarDatos() {
  if (!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey)) {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLAVE_DEMO)); } catch { /* se usan los de ejemplo */ }
    return armarSitioPublico(d?.miembros ? d : datosDeEjemplo());
  }
  const vacio = { sitio: SITIO_BASE, proyectos: [], integrantes: [], coordinaciones: CONFIG.areas || [], patrocinadores: PATROCINADORES_BASE };
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(`${CONFIG.supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/sitio_publico`, {
      method: "POST", signal: ctrl.signal,
      headers: { apikey: CONFIG.supabaseAnonKey, "Content-Type": "application/json" },
      body: "{}",
    });
    clearTimeout(t);
    if (!r.ok) throw new Error(`sitio_publico respondió ${r.status} (¿falta ejecutar supabase/04_sitio_publico.sql?)`);
    const d = await r.json();
    return {
      sitio: { ...SITIO_BASE, ...sinVacios(d.sitio) },
      proyectos: d.proyectos || [],
      integrantes: d.integrantes || [],
      coordinaciones: d.coordinaciones?.length ? d.coordinaciones : vacio.coordinaciones,
      patrocinadores: d.patrocinadores?.length ? d.patrocinadores : PATROCINADORES_BASE,
    };
  } catch (e) {
    console.warn("CUVI: no se pudo cargar el contenido del sitio.", e.message);
    return vacio;
  }
}

// ---------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------
const ICONOS = {
  menu: "M3 6h18M3 12h18M3 18h18",
  cerrar: "M6 6l12 12M18 6 6 18",
  flecha: "M5 12h14M13 6l6 6-6 6",
  externo: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  calendario: "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 2v4M16 2v4",
  red: "M12 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 5v6M12 11l-6 7M12 11l6 7",
  fabrica: "M3 21V10l6 4V10l6 4V6l6 3v12zM3 21h18M7 17h2M12 17h2M17 17h2",
  pizarra: "M3 4h18v12H3zM8 20l4-4 4 4M7 9h6M7 12h10",
  correo: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6",
  instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.5 6.5h.01",
  linkedin: "M4 9h4v11H4zM6 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 9h4v1.6c.6-1 1.9-1.8 3.5-1.8 2.7 0 3.5 1.8 3.5 4.4V20h-4v-6c0-1.4-.4-2.4-1.7-2.4S14 12.6 14 14v6h-4z",
  ubicacion: "M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  candado: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  izq: "M15 5l-7 7 7 7",
  der: "M9 5l7 7-7 7",
  ampliar: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  pausa: "M9 5v14M15 5v14",
  play: "M7 4.5v15l12-7.5z",
  personas: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  camara: "M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
};
function ic(nombre) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", ICONOS[nombre]);
  svg.append(p);
  return svg;
}

export function urlInstagram(v) {
  const s = String(v || "").trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return urlSegura(s);
  const usuario = s.replace(/^@/, "").replace(/[^\w.]/g, "");
  return usuario ? `https://www.instagram.com/${usuario}/` : null;
}
const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c || "").trim());

function mesAnio(s) {
  if (!s) return "";
  const [a, m] = s.split("-").map(Number);
  return `${MESES[m - 1]} ${a}`;
}
function fechaActividad(a) {
  if (!a.fechaFin) return fechaLarga(a.fecha);
  const [a1, m1, d1] = a.fecha.split("-").map(Number), [a2, m2, d2] = a.fechaFin.split("-").map(Number);
  if (a1 === a2 && m1 === m2) return `${d1} al ${d2} de ${MESES[m1 - 1]} de ${a1}`;
  return `${fechaLarga(a.fecha)} al ${fechaLarga(a.fechaFin)}`;
}

function fechaLarga(s) {
  if (!s) return "";
  const [a, m, d] = s.split("-").map(Number);
  return d ? `${d} de ${MESES[m - 1]} de ${a}` : `${MESES[m - 1]} de ${a}`;
}
function periodo(p) {
  const i = mesAnio(p.fecha_inicio), f = mesAnio(p.fecha_fin);
  if (i && f) return i === f ? i : `${i} – ${f}`;
  return i ? `Desde ${i}` : f ? `Hasta ${f}` : "";
}
const ESTADO = {
  "En curso": ["En curso", "curso"], "Planificación": ["En preparación", "plan"],
  "En pausa": ["En pausa", ""], "Terminado": ["Realizado", ""],
};


function marca(clase = "") {
  return h("a", { class: `s-logo ${clase}`, href: "#inicio", "aria-label": `${CONFIG.sigla || "CUVI"}: ir al inicio` },
    isotipo(),
    h("span", { class: "s-logo-txt" }, h("strong", {}, CONFIG.sigla || "CUVI"), h("span", {}, "UFRO")));
}

function cabSeccion(id, antetitulo, titulo, texto) {
  return h("div", { class: "s-cab s-revelar" },
    h("p", { class: "s-antetitulo" }, antetitulo),
    h("h2", { id }, titulo),
    texto ? h("p", {}, texto) : null);
}

// ---------------------------------------------------------------------
// Secciones
// ---------------------------------------------------------------------
const ENLACES = [["nosotros", "Nosotros"], ["proyectos", "Proyectos"], ["equipo", "Equipo"], ["patrocinadores", "Patrocinadores"], ["contacto", "Contacto"]];

function barraNavegacion() {
  const nav = h("nav", { class: "s-nav", "aria-label": "Principal" });
  const boton = h("button", { class: "s-menu-btn", type: "button", "aria-expanded": "false", "aria-controls": "s-enlaces", "aria-label": "Abrir menú" }, ic("menu"));
  const cerrar = () => { nav.classList.remove("abierta"); boton.setAttribute("aria-expanded", "false"); boton.replaceChildren(ic("menu")); boton.setAttribute("aria-label", "Abrir menú"); };
  boton.addEventListener("click", () => {
    const abierta = nav.classList.toggle("abierta");
    boton.setAttribute("aria-expanded", String(abierta));
    boton.setAttribute("aria-label", abierta ? "Cerrar menú" : "Abrir menú");
    boton.replaceChildren(ic(abierta ? "cerrar" : "menu"));
  });
  const lista = h("ul", { class: "s-enlaces", id: "s-enlaces" },
    ENLACES.map(([id, txt]) => h("li", {}, h("a", { href: `#${id}`, onclick: cerrar }, txt))),
    h("li", { class: "s-solo-menu" }, h("a", { href: "intranet.html" }, "Intranet de integrantes")));
  nav.append(h("div", { class: "s-contenedor s-nav-in" },
    marca(), lista,
    h("a", { class: "s-btn s-btn-oscuro s-nav-intranet", href: "intranet.html" }, ic("candado"), "Intranet"),
    boton));
  const actualizar = () => nav.classList.toggle("solida", scrollY > 40);
  addEventListener("scroll", actualizar, { passive: true });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("abierta")) { cerrar(); boton.focus(); } });
  actualizar();
  marcarSeccionActiva(lista);
  return nav;
}

// Resalta en el menú la sección que se está viendo.
function marcarSeccionActiva(lista) {
  if (!("IntersectionObserver" in window)) return;
  requestAnimationFrame(() => {
    const vistos = new Map();
    const io = new IntersectionObserver((entradas) => {
      for (const e of entradas) vistos.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
      let mejor = null, max = 0;
      for (const [id, r] of vistos) if (r > max) { max = r; mejor = id; }
      lista.querySelectorAll("a[href^='#']").forEach((a) => {
        if (a.getAttribute("href") === `#${mejor}`) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }, { rootMargin: "-30% 0px -55% 0px", threshold: [0, 0.25, 0.5, 1] });
    for (const [id] of ENLACES) { const el = document.getElementById(id); if (el) io.observe(el); }
  });
}

function portada(d) {
  const conFotos = ACTIVIDADES.filter((a) => a.fotos.length);
  const ultima = conFotos.find((a) => a.destacada) || conFotos[0];
  const seccion = h("header", { class: "s-hero s-hero-logo", id: "inicio" },
    h("div", { class: "s-contenedor" },
      h("div", { class: "s-hero-texto" },
        h("p", { class: "s-antetitulo" }, "Ingeniería Civil Industrial · UFRO"),
        h("h1", { class: "s-hero-titulo" }, "Capítulo Universitario de ", h("span", { class: "s-subrayado" }, "Vinculación Industrial")),
        d.sitio.lema ? h("p", { class: "s-hero-lema" }, d.sitio.lema) : null,
        h("div", { class: "s-hero-acciones" },
          h("a", { class: "s-btn s-btn-oscuro", href: "#proyectos" }, ultima ? "Mira lo que hacemos" : "Conoce nuestros proyectos", ic("flecha")),
          h("a", { class: "s-btn s-btn-borde", href: "#contacto" }, "Vincúlate con CUVI")),
        ultima ? h("button", { class: "s-hero-tarjeta", type: "button", "aria-haspopup": "dialog", onclick: () => abrirGaleria(ultima) },
          h("span", { class: "s-hero-tarjeta-img" }, h("img", { src: fuentesFoto.src(ultima, ultima.fotos[0], "s"), alt: "", decoding: "async" })),
          h("span", { class: "s-hero-tarjeta-txt" },
            h("span", { class: "s-hero-tarjeta-et" }, "Actividad destacada"),
            h("strong", {}, ultima.titulo),
            h("span", {}, fechaActividad(ultima))),
          ic("flecha")) : null)));
  seccion.prepend(logoParticulas(seccion));
  return seccion;
}

function cifras(d) {
  const items = [
    [d.proyectos.length, d.proyectos.length === 1 ? "Proyecto" : "Proyectos"],
    [d.integrantes.length, "Integrantes"],
    [d.coordinaciones.length, "Coordinaciones"],
    [d.patrocinadores.length, d.patrocinadores.length === 1 ? "Institución que nos respalda" : "Instituciones que nos respaldan"],
  ].filter(([n]) => n > 0);
  if (!items.length) return null;
  return h("section", { class: "s-cifras", "aria-label": "CUVI en cifras" },
    fondo("cifras"),
    h("div", { class: "s-contenedor s-cifras-in", style: { "--n": String(items.length) } },
      items.map(([n, txt]) => h("div", { class: "s-cifra" }, h("strong", { class: "s-contador", dataset: { valor: String(n) } }, n), h("span", {}, txt)))));
}

// Los números suben de 0 a su valor cuando aparecen en pantalla.
function animarContadores() {
  const els = document.querySelectorAll(".s-contador");
  if (!els.length || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const io = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const fin = Number(e.target.dataset.valor) || 0, t0 = performance.now(), dur = 1400;
      const paso = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        e.target.textContent = String(Math.round(fin * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(paso);
      };
      e.target.textContent = "0";
      requestAnimationFrame(paso);
    }
  }, { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

// ---------------------------------------------------------------------
// Galerías de los proyectos
// ---------------------------------------------------------------------
// Ventana con la información y el carrusel de fotos de una actividad.
function abrirGaleria(a) {
  const cerrar = h("button", { class: "s-visor-btn s-galeria-cerrar", type: "button", "aria-label": "Cerrar galería", onclick: () => dlg.close() }, ic("cerrar"));
  const dlg = h("dialog", { class: "s-galeria", "aria-label": `Galería: ${a.titulo}` }, cerrar, fichaActividad(a));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

// Un proyecto con actividades se muestra como una tarjeta por actividad.
function separarProyectos(lista) {
  const orden = (p) => (p.act ? ACTIVIDADES.indexOf(p.act) : ACTIVIDADES.length);
  return lista.flatMap((p) => {
    const suyas = ACTIVIDADES.filter((a) => a.proyecto && a.proyecto.toLowerCase() === String(p.nombre).toLowerCase());
    return suyas.length ? suyas.map((a) => ({ ...p, nombre: a.titulo, resumen: a.resumen, estado: a.estado || null, act: a }))
      : String(p.resumen || "").trim() ? [p] : []; // sin galería ni resumen sería una tarjeta vacía
  }).sort((x, y) => orden(x) - orden(y));
}

function fichaActividad(a) {
  return h("article", { class: "s-act" },
    h("div", { class: "s-act-info" },
      h("p", { class: "s-act-tipo" }, a.tipo || "Actividad"),
      h("h3", { class: "s-act-titulo" }, a.titulo),
      a.subtitulo ? h("p", { class: "s-act-sub" }, a.subtitulo) : null,
      a.resumen ? h("p", { class: "s-act-res" }, a.resumen) : null,
      h("ul", { class: "s-act-datos" },
        a.fecha ? h("li", {}, ic("calendario"), fechaActividad(a)) : null,
        ...(a.destacados || []).map((t) => h("li", {}, ic("personas"), t)),
        a.lugar ? h("li", {}, ic("ubicacion"), a.lugar) : null,
        h("li", {}, ic("camara"), `${a.fotos.length} fotos`))),
    carrusel(a, ic));
}

function nosotros(d) {
  return h("section", { class: "s-seccion", "aria-labelledby": "t-nosotros" },
    fondo("nosotros", "(max-width: 780px) 100vw, 55vw"),
    h("div", { class: "s-contenedor", id: "nosotros" },
      cabSeccion("t-nosotros", "Quiénes somos", "Academia e industria, más cerca", d.sitio.descripcion),
      h("div", { class: "s-nosotros" },
        d.sitio.mision ? h("article", { class: "s-pilar s-pilar-mision s-revelar" },
          fondo("mision", "(max-width: 780px) 100vw, 570px"),
          h("h3", {}, "Misión"), h("p", {}, d.sitio.mision), h("span", { class: "s-pilar-num", "aria-hidden": "true" }, "01")) : null,
        d.sitio.vision ? h("article", { class: "s-pilar s-pilar-vision s-revelar" },
          fondo("vision", "(max-width: 780px) 100vw, 570px"),
          h("h3", {}, "Visión"), h("p", {}, d.sitio.vision), h("span", { class: "s-pilar-num", "aria-hidden": "true" }, "02")) : null)));
}

// Proyecto como panel fotográfico: uno abierto y los demás plegados. Se abre al
// pasar el mouse, o al tocarlo; con el panel abierto, la foto lleva a la galería.
function panelProyecto(p, abrir) {
  const act = p.act;
  const conFotos = act?.fotos.length > 0;
  const portada = conFotos ? act.fotos.find((f) => f.archivo === act.portada) || act.fotos[0] : null;
  const nombre = act?.corto || p.nombre;
  const [txt, clase] = ESTADO[p.estado] || [p.estado, ""];
  const cuando = act ? fechaActividad(act) : periodo(p);
  const datos = [cuando, act?.lugar?.replace(" · ", ", "), !cuando && !act?.lugar ? act?.destacados?.[0] : null].filter(Boolean);
  const galeria = () => { if (conFotos) abrirGaleria(act); };
  const toque = h("button", { class: "s-panel-toque", type: "button", onclick: () => (panel.classList.contains("abierto") ? galeria() : abrir(panel)) },
    h("span", { class: "s-panel-nombre" }, nombre));
  const panel = h("article", { class: "s-panel" },
    portada
      ? h("img", { src: fuentesFoto.src(act, portada, "m"), srcset: fuentesFoto.srcset(act, portada), sizes: "(max-width: 780px) 100vw, 62vw", alt: "", loading: "lazy", decoding: "async", style: act.encuadre ? { objectPosition: act.encuadre } : {} })
      : h("img", { src: "img/decoracion/mision-l.webp", alt: "", loading: "lazy", decoding: "async" }),
    toque,
    h("div", { class: "s-panel-info" },
      txt && p.estado !== "Terminado" ? h("span", { class: `s-estado ${clase}` }, txt) : null,
      h("h3", {}, nombre),
      act?.breve || p.resumen ? h("p", {}, act?.breve || p.resumen) : null,
      datos.length ? h("p", { class: "s-panel-datos" }, datos.join(", ")) : null,
      conFotos ? h("button", { class: "s-nodo", type: "button", "aria-haspopup": "dialog", "aria-label": `Abrir galería de ${act.titulo}, ${act.fotos.length} fotos`, onclick: galeria }, "Abrir galería") : null));
  panel.marcar = (si) => {
    panel.classList.toggle("abierto", si);
    toque.setAttribute("aria-expanded", String(si));
    toque.tabIndex = si ? -1 : 0;
  };
  // Pequeña espera para no abrir paneles cuando el mouse solo va de paso.
  let espera = 0;
  panel.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") espera = setTimeout(() => abrir(panel), 90); });
  panel.addEventListener("pointerleave", () => clearTimeout(espera));
  return panel;
}

function proyectos(d) {
  const paneles = h("div", { class: "s-paneles" });
  const abrir = (elegido) => { for (const x of paneles.children) x.marcar(x === elegido); };
  // La foto mide siempre lo mismo que el panel abierto: al abrir y cerrar solo se
  // descubre, sin reescalarla en cada cuadro.
  const medir = () => {
    const n = paneles.children.length;
    if (n) paneles.style.setProperty("--abierto", `${Math.ceil((paneles.clientWidth - 4 * (n - 1)) * 4.6 / (4.6 + n - 1))}px`);
  };
  new ResizeObserver(medir).observe(paneles);
  const grupos = [
    ["todos", "Todos", () => true],
    ["curso", "Activos", (p) => p.estado && p.estado !== "Terminado"],
    ["realizados", "Realizados", (p) => p.estado === "Terminado"],
  ].filter(([id, , f]) => id === "todos" || d.proyectos.some(f));
  const botones = [];
  const pintar = (id) => {
    const f = grupos.find((g) => g[0] === id)[2];
    const lista = d.proyectos.filter(f);
    paneles.replaceChildren(...lista.map((p) => panelProyecto(p, abrir)));
    abrir(paneles.firstElementChild);
    medir();
    botones.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === id)));
  };
  for (const [id, txt] of grupos) {
    botones.push(h("button", { class: "s-filtro", type: "button", dataset: { id }, "aria-pressed": "false", onclick: () => pintar(id) }, txt));
  }
  const cuerpo = d.proyectos.length
    ? [grupos.length > 2 ? h("div", { class: "s-filtros", role: "group", "aria-label": "Filtrar proyectos" }, botones) : null]
    : [h("p", { class: "s-vacio" }, "Muy pronto publicaremos aquí nuestros proyectos.")];
  if (d.proyectos.length) pintar("todos");
  return h("section", { class: `s-seccion alt ${d.proyectos.length ? "s-con-paneles" : ""}`, "aria-labelledby": "t-proyectos" },
    fondo("proyectos"),
    h("div", { class: "s-contenedor", id: "proyectos" },
      cabSeccion("t-proyectos", "Lo que hacemos", "Nuestros proyectos", "Iniciativas que acercan a los estudiantes de Ingeniería Civil Industrial al mundo profesional."),
      cuerpo),
    d.proyectos.length ? paneles : null);
}

function tarjetaPersona(m) {
  const foto = urlSegura(m.foto_url);
  const linkedin = urlSegura(m.linkedin);
  return h("article", { class: "s-persona s-revelar" },
    h("div", { class: "s-foto" }, foto
      ? h("img", { src: foto, alt: "", loading: "lazy", onerror: (e) => e.target.replaceWith(iniciales(m.nombre)) })
      : iniciales(m.nombre)),
    h("h3", {}, m.nombre),
    m.cargo ? h("p", { class: "s-persona-cargo" }, m.cargo) : null,
    m.area && !(m.cargo || "").toLowerCase().includes(m.area.toLowerCase()) ? h("p", { class: "s-persona-area" }, `Coordinación ${m.area}`) : null,
    linkedin ? h("a", { href: linkedin, target: "_blank", rel: "noopener noreferrer", "aria-label": `LinkedIn de ${m.nombre}` }, ic("linkedin")) : null);
}

// Fondo decorativo (img/decoracion/). Las imágenes ya vienen teñidas y con su
// opacidad: el navegador solo las muestra, sin filtros ni mezclas (fluidez).
const ANCHO_FONDO = { equipo: 1200, mision: 1200, vision: 1200, contacto: 1920 };
function fondo(nombre, sizes = "100vw") {
  const base = `img/decoracion/${nombre}`;
  const tarjeta = nombre.startsWith("tarjeta-");
  return h("div", { class: `s-fondo s-fondo-${tarjeta ? "tarjeta" : nombre}`, "aria-hidden": "true" },
    h("img", { alt: "", loading: "lazy", decoding: "async", sizes: tarjeta ? null : sizes,
      srcset: tarjeta ? null : `${base}-m.webp 800w, ${base}-l.webp ${ANCHO_FONDO[nombre] || 1600}w`, src: `${base}-m.webp` }));
}

function equipo(d) {
  return h("section", { class: "s-seccion", "aria-labelledby": "t-equipo" },
    fondo("equipo", "(max-width: 780px) 100vw, 55vw"),
    h("div", { class: "s-contenedor", id: "equipo" },
      cabSeccion("t-equipo", "Quiénes lo hacen posible", "Nuestro equipo",
        `Estudiantes de Ingeniería Civil Industrial de la UFRO que planifican y dan vida a cada actividad.${d.integrantes.length ? "" : " Muy pronto los presentaremos aquí."}`),
      d.integrantes.length ? h("div", { class: "s-grid-equipo" }, d.integrantes.map(tarjetaPersona)) : null));
}

function patrocinadores(d) {
  return h("section", { class: "s-seccion alt", "aria-labelledby": "t-patro" },
    h("div", { class: "s-contenedor", id: "patrocinadores" },
      cabSeccion("t-patro", "Nos respaldan", "Patrocinadores", "Instituciones que respaldan el trabajo de CUVI."),
      h("div", { class: "s-grid-patro" }, d.patrocinadores.map((x) => {
        const logoUrl = urlSegura(x.logo_url) || LOGOS_BASE[x.sigla] || null;
        const web = urlSegura(x.sitio_web);
        const sigla = h("span", { class: "s-patro-sigla" }, x.sigla || x.nombre);
        return h("article", { class: "s-patro s-revelar" }, fondo("tarjeta-industria"),
          h("div", { class: "s-patro-logo" }, logoUrl
            ? h("img", { src: logoUrl, alt: `Logo de ${x.nombre}`, loading: "lazy", decoding: "async", onerror: (e) => e.target.replaceWith(sigla) })
            : sigla),
          h("h3", {}, x.nombre),
          x.descripcion ? h("p", {}, x.descripcion) : null,
          web ? h("a", { class: "s-patro-link", href: web, target: "_blank", rel: "noopener noreferrer" }, "Visitar sitio", ic("externo")) : null);
      }))));
}

function contacto(d) {
  const s = d.sitio;
  const ig = urlInstagram(s.instagram);
  const li = urlSegura(s.linkedin);
  const correo = correoValido(s.correo) ? s.correo.trim() : null;
  return h("section", { class: "s-contacto", "aria-labelledby": "t-contacto" },
    fondo("contacto"),
    h("div", { class: "s-contenedor", id: "contacto" },
      h("div", { class: "s-contacto-in s-revelar" },
        h("p", { class: "s-antetitulo" }, "Contacto"),
        h("h2", { id: "t-contacto" }, "¿Tu empresa quiere vincularse con CUVI?"),
        h("p", {}, "Visitas a planta, charlas, desafíos, prácticas: conversemos cómo trabajar juntos con los futuros ingenieros civiles industriales de la UFRO."),
        h("div", { class: "s-hero-acciones" },
          correo ? h("a", { class: "s-btn s-btn-dorado", href: `mailto:${correo}` }, ic("correo"), correo) : null,
          ig ? h("a", { class: "s-btn s-btn-borde", href: ig, target: "_blank", rel: "noopener noreferrer" }, ic("instagram"), "Instagram") : null,
          li ? h("a", { class: "s-btn s-btn-borde", href: li, target: "_blank", rel: "noopener noreferrer" }, ic("linkedin"), "LinkedIn") : null,
          !correo && !ig && !li ? h("p", { class: "s-contacto-pronto" }, "Muy pronto publicaremos aquí nuestros canales de contacto.") : null))));
}

function pie(d) {
  return h("footer", { class: "s-pie" },
    h("div", { class: "s-contenedor s-pie-in" },
      marca(),
      h("span", {}, `© ${new Date().getFullYear()} ${CONFIG.nombreCompleto} · UFRO`),
      h("div", { class: "s-pie-der" },
        d.sitio.ubicacion ? h("span", {}, d.sitio.ubicacion) : null,
        h("a", { href: "privacidad.html" }, "Privacidad"),
        h("a", { href: "intranet.html" }, "Intranet de integrantes"))));
}

// Aparición suave de las tarjetas al hacer scroll.
let observador = null;
function revelar(contenedor = document) {
  const els = contenedor.querySelectorAll(".s-revelar:not(.visible)");
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    els.forEach((el) => el.classList.add("visible"));
    return;
  }
  observador ??= new IntersectionObserver((entradas) => {
    for (const e of entradas) if (e.isIntersecting) { e.target.classList.add("visible"); observador.unobserve(e.target); }
  }, { rootMargin: "0px 0px -40px 0px" });
  els.forEach((el) => {
    // Retraso escalonado entre tarjetas hermanas.
    const hermanos = el.parentElement ? [...el.parentElement.children].filter((x) => x.classList.contains("s-revelar")) : [];
    const i = Math.max(0, hermanos.indexOf(el));
    if (i) el.style.setProperty("--retraso", `${Math.min(i, 6) * 90}ms`);
    observador.observe(el);
  });
}

// ---------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------
(function aplicarMarca() {
  const m = CONFIG.marca || {};
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : null);
  // Por CSSOM: compatible con la política CSP sin estilos inline.
  for (const k of ["negro", "dorado", "celeste"]) if (hex(m[k])) document.documentElement.style.setProperty(`--${k}`, m[k]);
})();

const datos = await cargarDatos();
datos.proyectos = separarProyectos(datos.proyectos);
// La DDE se muestra aunque no esté en la base de datos. Si la agregan en la
// Intranet (Sitio web → Patrocinadores), manda esa versión.
if (!datos.patrocinadores.some((x) => /\bDDE\b|desarrollo estudiantil/i.test(`${x.sigla} ${x.nombre}`))) {
  datos.patrocinadores = [...datos.patrocinadores, PATROCINADORES_BASE.find((x) => x.sigla === "DDE UFRO")];
}
raiz.replaceChildren(
  h("a", { class: "s-saltar", href: "#contenido" }, "Saltar al contenido"),
  barraNavegacion(),
  portada(datos),
  h("main", { id: "contenido" },
    cifras(datos), nosotros(datos), proyectos(datos), equipo(datos), patrocinadores(datos), contacto(datos)),
  pie(datos));
revelar();
animarContadores();
if (location.hash && location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
