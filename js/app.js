// Arranque, inicio de sesión, estructura de la página, rutas y tiempo real.
import CONFIG from "./config.js";
import { S, store, enCambios, aplicarCambioRemoto, esAdmin, repintar } from "./estado.js";
import { h, icono, avatar, aviso, modal, cerrarPopover } from "./ui.js";
import { mostrarPanel, cerrarPanel, tareaAbierta, refrescarPanel, nuevaTarea } from "./panel.js";
import { vistaInicio, vistaTareas, vistaProyectos, vistaProyecto, vistaMiembros, vistaCorreos } from "./vistas.js";
import { vistaImportar } from "./importar.js";

const raiz = document.getElementById("app");
document.title = CONFIG.nombre;

// ---------------------------------------------------------------------
// Tema claro / oscuro
// ---------------------------------------------------------------------
const temaGuardado = localStorage.getItem("cuvi-tema");
if (temaGuardado === "oscuro" || (!temaGuardado && matchMedia("(prefers-color-scheme: dark)").matches)) {
  document.documentElement.classList.add("oscuro");
}
function cambiarTema() {
  const oscuro = document.documentElement.classList.toggle("oscuro");
  localStorage.setItem("cuvi-tema", oscuro ? "oscuro" : "claro");
}

// ---------------------------------------------------------------------
// Marca: colores de js/config.js y logo (imagen o monograma hexagonal)
// ---------------------------------------------------------------------
(function aplicarMarca() {
  const m = CONFIG.marca || {};
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : null);
  const reglas = [];
  if (hex(m.primario)) reglas.push(`html:not(.oscuro){--primario:${m.primario};--primario-txt:${m.primario};--primario-hover:color-mix(in srgb,${m.primario} 84%,#000);--primario-suave:color-mix(in srgb,${m.primario} 12%,transparent)}`);
  if (hex(m.oscuro)) reglas.push(`html:not(.oscuro){--marca-oscuro:${m.oscuro}}html.oscuro{--marca-oscuro:color-mix(in srgb,${m.oscuro} 75%,#000)}`);
  if (hex(m.acento)) reglas.push(`:root{--acento:${m.acento}}`);
  if (reglas.length) document.head.append(h("style", {}, reglas.join("")));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && hex(m.oscuro)) meta.content = m.oscuro;
})();

const NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs, ...hijos) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  hijos.forEach((c) => el.append(c));
  return el;
}
function logo(tam = 28) {
  const caja = h("span", { class: "marca-logo", style: { width: `${tam}px`, height: `${tam}px` }, "aria-hidden": "true" });
  if (CONFIG.logo) {
    caja.append(h("img", { src: CONFIG.logo, alt: "" }));
    return caja;
  }
  // Tuerca hexagonal (ingeniería) con la inicial.
  const letra = svg("text", { x: "20", y: "26.5", "text-anchor": "middle", "font-size": "19", "font-weight": "800",
    "font-family": "Plus Jakarta Sans, system-ui, sans-serif", style: "fill: var(--marca-oscuro)" });
  letra.textContent = (CONFIG.nombre.trim()[0] || "C").toUpperCase();
  caja.append(svg("svg", { viewBox: "0 0 40 40" },
    svg("path", { d: "M20 2.5 35.2 11.25v17.5L20 37.5 4.8 28.75v-17.5z", style: "fill: var(--acento)" }),
    svg("path", { d: "M20 7.5 30.8 13.75v12.5L20 32.5 9.2 26.25v-12.5z", fill: "none", style: "stroke: var(--marca-oscuro)", "stroke-opacity": "0.18", "stroke-width": "1.2" }),
    letra));
  return caja;
}
const marcaTexto = (sub) => h("span", { class: "marca-texto" }, h("strong", {}, CONFIG.nombre), sub ? h("span", {}, sub) : null);
const nombreCorto = () => CONFIG.nombre.split(/\s+/)[0];

function lemaHTML() {
  // Resalta la última palabra del lema con el color de acento.
  const txt = CONFIG.lema || CONFIG.descripcion || "";
  const i = txt.lastIndexOf(" ");
  return i > 0 ? [txt.slice(0, i + 1), h("em", {}, txt.slice(i + 1))] : [txt];
}

// ---------------------------------------------------------------------
// Pantallas de acceso
// ---------------------------------------------------------------------
function pantallaCentrada(...hijos) {
  raiz.replaceChildren(h("main", { class: "acceso" },
    h("section", { class: "acceso-panel plano", "aria-label": `Sobre ${CONFIG.nombre}` },
      h("div", { class: "marca-fila" }, logo(48), marcaTexto(CONFIG.descripcion)),
      h("div", {},
        h("p", { class: "acceso-lema" }, lemaHTML()),
        CONFIG.mision ? h("p", { class: "acceso-mision" }, CONFIG.mision) : null),
      h("div", { class: "acceso-sellos" },
        ["Tareas y proyectos", "Tiempo real", "Avisos por correo"].map((t) => h("span", { class: "sello" }, t)))),
    h("div", { class: "acceso-lado" }, h("div", { class: "acceso-caja" }, ...hijos))));
}

function pantallaCargando(texto = "Cargando…") {
  raiz.replaceChildren(h("div", { class: "cargando", role: "status" }, h("div", { class: "spinner" }), texto));
}

function pantallaIngreso(modo = "ingresar", mensaje = "") {
  if (store.demo) return pantallaDemo();
  const email = h("input", { class: "campo", type: "email", autocomplete: "email", placeholder: "tu@correo.com", "aria-label": "Correo", required: true });
  const clave = h("input", { class: "campo", type: "password", autocomplete: modo === "registro" ? "new-password" : "current-password", placeholder: "Contraseña", "aria-label": "Contraseña", required: true, minlength: "6" });
  const nombre = h("input", { class: "campo", autocomplete: "name", placeholder: "Tu nombre", "aria-label": "Nombre" });
  const error = h("p", { class: "error-txt", role: "alert" });
  const boton = h("button", { class: "btn btn-primario ancho", type: "submit" },
    { ingresar: "Ingresar", registro: "Crear cuenta", recuperar: "Enviar enlace", nueva: "Guardar contraseña" }[modo]);

  const form = h("form", { class: "form" },
    mensaje ? h("p", { class: "nota" }, mensaje) : null,
    modo === "registro" ? nombre : null,
    modo !== "nueva" ? email : null,
    modo === "recuperar" ? null : clave,
    error, boton);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    boton.disabled = true;
    try {
      if (modo === "ingresar") await store.ingresar(email.value.trim(), clave.value);
      if (modo === "registro") {
        const r = await store.registrarse(email.value.trim(), clave.value, nombre.value.trim());
        if (r.requiereConfirmar) return pantallaIngreso("ingresar", "Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego ingresa aquí.");
      }
      if (modo === "recuperar") {
        await store.recuperar(email.value.trim());
        return pantallaIngreso("ingresar", "Si el correo existe, te llegó un enlace para crear una contraseña nueva.");
      }
      if (modo === "nueva") {
        await store.cambiarClave(clave.value);
        aviso("Contraseña actualizada");
        iniciarSesion();
      }
    } catch (err) {
      error.textContent = err.message;
      boton.disabled = false;
    }
  });

  const enlace = (txt, m) => h("button", { class: "enlace", type: "button", onclick: () => pantallaIngreso(m) }, txt);
  pantallaCentrada(
    h("h2", {}, { ingresar: `Hola de nuevo 👋`, registro: `Únete a ${nombreCorto()}`, recuperar: "Recuperar contraseña", nueva: "Crea tu nueva contraseña" }[modo]),
    modo === "ingresar" || modo === "registro" ? h("div", { class: "pestanas acceso-tabs", role: "tablist" },
      h("button", { class: `pestana ${modo === "ingresar" ? "activa" : ""}`, role: "tab", type: "button", onclick: () => pantallaIngreso("ingresar") }, "Ingresar"),
      h("button", { class: `pestana ${modo === "registro" ? "activa" : ""}`, role: "tab", type: "button", onclick: () => pantallaIngreso("registro") }, "Crear cuenta"))
      : null,
    form,
    h("div", { class: "acceso-pie" },
      modo === "ingresar" ? enlace("¿Olvidaste tu contraseña?", "recuperar") : null,
      modo === "recuperar" ? enlace("Volver", "ingresar") : null,
      modo === "registro" ? h("p", { class: "texto-suave" }, "Usa el mismo correo con el que un administrador te agregó al equipo.") : null));
  (modo === "registro" ? nombre : modo === "nueva" ? clave : email).focus();
}

function pantallaDemo() {
  const personas = store.miembrosDemo();
  pantallaCentrada(
    h("h2", {}, "Entrar como…"),
    h("p", { class: "nota" }, h("strong", {}, "Modo demo. "), "Aún no está conectada a Supabase: los proyectos son los reales de Notion, pero las personas y tareas son de ejemplo y se guardan solo en este navegador. Abre otra pestaña para ver los cambios en tiempo real."),
    h("div", { class: "lista-demo" }, personas.map((m) => h("button", {
      class: "demo-persona", type: "button",
      onclick: () => store.ingresar(m.email).catch((e) => aviso(e.message, "error")),
    }, avatar(m, 28), h("span", {}, h("strong", {}, m.nombre), h("br"), h("span", { class: "texto-suave" }, `${m.area} · ${m.rol}`))))),
    h("div", { class: "acceso-pie" }, h("button", {
      class: "enlace", type: "button",
      onclick: () => { store.reiniciarDemo(); pantallaDemo(); aviso("Datos de ejemplo reiniciados"); },
    }, "Reiniciar datos de ejemplo")));
}

function pantallaSinAcceso(email) {
  pantallaCentrada(
    h("h2", {}, "Tu cuenta aún no tiene acceso"),
    h("p", {}, "Ingresaste como ", h("strong", {}, email), ", pero ese correo no está en la lista de miembros."),
    h("p", { class: "texto-suave" }, "Pídele a un administrador que te agregue en «Miembros» con este mismo correo y luego pulsa «Reintentar»."),
    h("div", { class: "fila-botones" },
      h("button", { class: "btn btn-primario", type: "button", onclick: iniciarSesion }, "Reintentar"),
      h("button", { class: "btn", type: "button", onclick: () => store.salir() }, "Salir")));
}

function pantallaError(e) {
  pantallaCentrada(
    h("h2", {}, "No se pudo cargar la información"),
    h("p", { class: "error-txt" }, e.message),
    h("p", { class: "texto-suave" }, "Si es la primera vez: revisa que ejecutaste supabase/01_esquema.sql en Supabase y que js/config.js tiene la dirección y la clave correctas."),
    h("div", { class: "fila-botones" },
      h("button", { class: "btn btn-primario", type: "button", onclick: iniciarSesion }, "Reintentar"),
      h("button", { class: "btn", type: "button", onclick: () => store.salir() }, "Salir")));
}

// ---------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------
let iniciando = false;
async function iniciarSesion() {
  if (iniciando) return;
  iniciando = true;
  try {
    const sesion = await store.sesion();
    if (!sesion) { await store.desconectar(); S.yo = null; pantallaIngreso(); return; }
    pantallaCargando();
    const yo = await store.yo();
    if (!yo) { pantallaSinAcceso(sesion.email); return; }
    S.yo = yo;
    Object.assign(S, await store.cargar());
    await store.desconectar();
    store.suscribir(aplicarCambioRemoto, (ok) => { S.conectado = ok; pintarConexion(); });
    store.presencia(yo, (lista) => { S.enLinea = lista; pintarPresencia(); });
    montarEstructura();
    alCambiarRuta();
  } catch (e) {
    pantallaError(e);
  } finally {
    iniciando = false;
  }
}

store.alCambiarSesion((evento) => {
  if (evento === "PASSWORD_RECOVERY") { pantallaIngreso("nueva"); return; }
  if (evento === "SIGNED_IN" && !S.yo) iniciarSesion();
  if (evento === "SIGNED_OUT") { S.yo = null; cerrarPanel(); store.desconectar(); pantallaIngreso(); }
});

// ---------------------------------------------------------------------
// Estructura: barra lateral + contenido
// ---------------------------------------------------------------------
let contenido, barraLateral, zonaPresencia, puntoConexion, migas;

const NAV = [
  ["#/inicio", "Inicio", "casa"],
  ["#/tareas", "Tareas", "check"],
  ["#/proyectos", "Proyectos", "carpeta"],
  ["#/miembros", "Miembros", "personas"],
];

function montarEstructura() {
  contenido = h("main", { class: "contenido", id: "contenido", tabindex: "-1" });
  zonaPresencia = h("div", { class: "presencia", "aria-label": "Personas conectadas" });
  puntoConexion = h("span", { class: "conexion", role: "status" });
  migas = h("div", { class: "barra-migas" });
  barraLateral = h("nav", { class: "lateral", "aria-label": "Navegación principal" });

  const barraSup = h("div", { class: "barra-sup" },
    h("button", { class: "btn-icono solo-movil", type: "button", "aria-label": "Abrir menú", onclick: () => document.body.classList.toggle("menu-abierto") }, icono("menu", 18)),
    migas, h("div", { class: "relleno" }), puntoConexion, zonaPresencia,
    h("button", { class: "btn btn-primario btn-chico", type: "button", onclick: () => nuevaTarea(), title: "Nueva tarea (N)" }, icono("mas", 14), h("span", { class: "oculto-movil" }, "Nueva tarea")));

  raiz.replaceChildren(
    h("a", { class: "saltar", href: "#contenido", onclick: (e) => { e.preventDefault(); contenido.focus(); } }, "Saltar al contenido"),
    h("div", { class: "estructura" },
      barraLateral,
      h("div", { class: "cierre-menu", onclick: () => document.body.classList.remove("menu-abierto") }),
      h("div", { class: "principal" }, barraSup, contenido)));
  pintarLateral();
  pintarPresencia();
  pintarConexion();
}

function pintarLateral() {
  if (!barraLateral) return;
  const ruta = location.hash.split("?")[0] || "#/inicio";
  const item = (href, txt, ic) => h("a", {
    class: `nav-item ${ruta === href || (href === "#/proyectos" && ruta.startsWith("#/proyecto/")) ? "activo" : ""}`,
    href, onclick: () => document.body.classList.remove("menu-abierto"),
  }, icono(ic, 17), h("span", {}, txt));
  const proyectosAbiertos = S.proyectos.filter((p) => !["Terminado", "Cancelado"].includes(p.estado));

  barraLateral.replaceChildren(...[
    h("a", { class: "lateral-cab", href: "#/inicio", style: { textDecoration: "none" } }, logo(32), marcaTexto(CONFIG.descripcion)),
    h("div", { class: "nav" },
      NAV.map(([href, txt, ic]) => item(href, txt, ic)),
      esAdmin() ? item("#/correos", "Correos", "correo") : null,
      esAdmin() ? item("#/importar", "Importar de Notion", "subir") : null),
    h("div", { class: "nav-seccion" }, "Proyectos activos"),
    h("div", { class: "nav nav-proyectos" },
      proyectosAbiertos.length ? proyectosAbiertos.map((p) => h("a", {
        class: `nav-item sub ${ruta === `#/proyecto/${p.id}` ? "activo" : ""}`, href: `#/proyecto/${p.id}`,
        onclick: () => document.body.classList.remove("menu-abierto"),
      }, h("span", { class: "nav-emoji" }, p.icono || "📁"), h("span", { class: "nav-txt" }, p.nombre)))
        : h("span", { class: "nav-vacio" }, "Sin proyectos activos")),
    h("div", { class: "relleno" }),
    store.demo ? h("div", { class: "nota mini" }, "Modo demo: datos de ejemplo") : null,
    h("div", { class: "lateral-pie" },
      h("div", { class: "yo" }, avatar(S.yo, 26), h("div", { class: "yo-txt" }, h("strong", {}, S.yo.nombre), h("span", { class: "texto-suave" }, S.yo.email))),
      h("div", { class: "fila-botones" },
        h("button", { class: "btn-icono", type: "button", "aria-label": "Cambiar tema claro/oscuro", title: "Tema claro/oscuro", onclick: cambiarTema }, icono("luna")),
        h("button", { class: "btn-icono", type: "button", "aria-label": "Cerrar sesión", title: "Cerrar sesión", onclick: () => store.salir() }, icono("salir"))))].filter(Boolean));
}

function pintarPresencia() {
  if (!zonaPresencia) return;
  const lista = S.enLinea.filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i);
  const max = 4;
  zonaPresencia.replaceChildren(
    ...lista.slice(0, max).map((p) => {
      const m = S.miembros.find((x) => x.id === p.id) || p;
      const a = avatar(m, 26);
      a.title = `${m.nombre}${p.id === S.yo?.id ? " (tú)" : ""} · en línea`;
      return a;
    }),
    ...(lista.length > max ? [h("span", { class: "avatar mas-av" }, `+${lista.length - max}`)] : []));
  zonaPresencia.setAttribute("aria-label", `${lista.length} persona${lista.length === 1 ? "" : "s"} en línea`);
  zonaPresencia.title = lista.map((p) => p.nombre).join(", ");
}

function pintarConexion() {
  if (!puntoConexion) return;
  puntoConexion.className = `conexion ${S.conectado ? "on" : ""}`;
  puntoConexion.title = S.conectado ? "Conectado: los cambios se ven en tiempo real" : "Reconectando…";
  puntoConexion.setAttribute("aria-label", puntoConexion.title);
}

// ---------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------
function leerRuta() {
  const [ruta, q = ""] = (location.hash || "#/inicio").split("?");
  const partes = ruta.replace(/^#\/?/, "").split("/");
  return { seccion: partes[0] || "inicio", id: partes[1], params: new URLSearchParams(q) };
}

function pintarContenido() {
  if (!contenido || !S.yo) return;
  const r = leerRuta();
  // Guarda el desplazamiento para no "saltar" al repintar por cambios remotos.
  const scrolls = {};
  contenido.querySelectorAll("[data-scroll]").forEach((el) => { scrolls[el.dataset.scroll] = [el.scrollLeft, el.scrollTop]; });
  const top = contenido.scrollTop;
  const enfocado = document.activeElement;
  const editando = enfocado && contenido.contains(enfocado) && /INPUT|TEXTAREA/.test(enfocado.tagName) ? enfocado : null;
  if (editando && editando.closest(".agregar, .pagina-cab, .proyecto-info, .filtros")) {
    // No repintar mientras alguien escribe en la página: se repinta al salir.
    editando.addEventListener("blur", () => setTimeout(repintar, 0), { once: true });
    pintarLateral();
    refrescarPanel();
    return;
  }

  let vista;
  let titulo = "";
  switch (r.seccion) {
    case "tareas": vista = vistaTareas(); titulo = "Tareas"; break;
    case "proyectos": vista = vistaProyectos(); titulo = "Proyectos"; break;
    case "proyecto": {
      vista = vistaProyecto(r.id);
      const p = S.proyectos.find((x) => x.id === r.id);
      titulo = p ? p.nombre : "Proyecto";
      break;
    }
    case "miembros": vista = vistaMiembros(); titulo = "Miembros"; break;
    case "correos": vista = esAdmin() ? vistaCorreos() : vistaInicio(); titulo = "Correos"; break;
    case "importar": vista = esAdmin() ? vistaImportar() : vistaInicio(); titulo = "Importar"; break;
    default: vista = vistaInicio(); titulo = "Inicio";
  }
  contenido.replaceChildren(vista);
  migas.replaceChildren(h("span", {}, CONFIG.nombre), h("span", { class: "texto-suave" }, " / "), h("span", {}, titulo));
  document.title = `${titulo} · ${CONFIG.nombre}`;
  contenido.scrollTop = top;
  contenido.querySelectorAll("[data-scroll]").forEach((el) => {
    const s = scrolls[el.dataset.scroll];
    if (s) [el.scrollLeft, el.scrollTop] = s;
  });
  pintarLateral();
  refrescarPanel();
}

let rutaAnterior = null;
function alCambiarRuta() {
  if (!S.yo) return;
  cerrarPopover();
  const r = leerRuta();
  const base = location.hash.split("?")[0];
  if (base !== rutaAnterior) { contenido && (contenido.scrollTop = 0); rutaAnterior = base; }
  pintarContenido();
  const t = r.params.get("tarea");
  if (t) mostrarPanel(t);
  else if (tareaAbierta()) cerrarPanel({ desdeRuta: true });
}
addEventListener("hashchange", alCambiarRuta);

let pendiente = false;
enCambios(() => {
  if (pendiente) return;
  pendiente = true;
  requestAnimationFrame(() => { pendiente = false; pintarContenido(); });
});

// Atajos: N = nueva tarea, / = buscar, Esc = cerrar panel
addEventListener("keydown", (e) => {
  if (!S.yo || e.ctrlKey || e.metaKey || e.altKey) return;
  const escribiendo = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if (document.querySelector(".fondo-modal, .popover")) return;
  if (e.key === "Escape" && tareaAbierta() && !escribiendo) cerrarPanel();
  if (escribiendo) return;
  if (e.key === "n" || e.key === "N") { e.preventDefault(); nuevaTarea(); }
  if (e.key === "/") {
    const b = document.querySelector(".buscar");
    if (b) { e.preventDefault(); b.focus(); }
  }
});

// Al volver a la pestaña después de un rato, recarga por si se perdió algo.
let oculto = 0;
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { oculto = Date.now(); return; }
  if (S.yo && oculto && Date.now() - oculto > 60000) {
    try { Object.assign(S, await store.cargar()); repintar(); } catch { /* se reintenta luego */ }
  }
});

if (store.demo) console.info("CUVI: modo demo (configura js/config.js para conectar Supabase).");
iniciarSesion();
