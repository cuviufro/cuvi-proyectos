// Arranque, inicio de sesión, estructura de la página, rutas y tiempo real.
import CONFIG from "./config.js";
import { S, store, enCambios, aplicarCambioRemoto, esAdmin, repintar } from "./estado.js";
import { h, icono, avatar, aviso, modal, cerrarPopover, isotipo, selloProyecto } from "./ui.js";
import { mostrarPanel, cerrarPanel, tareaAbierta, refrescarPanel, nuevaTarea } from "./panel.js";
import { vistaInicio, vistaTareas, vistaProyectos, vistaProyecto, vistaMiembros, vistaCorreos } from "./vistas.js";
import { vistaImportar } from "./importar.js";
import { vistaSitio } from "./sitio-admin.js";

const raiz = document.getElementById("app");
document.title = `Intranet · ${CONFIG.nombre}`;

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
// Marca: colores de js/config.js y logo de CUVI
// ---------------------------------------------------------------------
(function aplicarMarca() {
  const m = CONFIG.marca || {};
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : null);
  // Por CSSOM (no con <style>): compatible con la política CSP sin estilos inline.
  for (const k of ["negro", "dorado", "celeste"]) if (hex(m[k])) document.documentElement.style.setProperty(`--${k}`, m[k]);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && hex(m.negro)) meta.content = m.negro;
})();

// Logo: isotipo + «CUVI» + nombre completo (o la imagen de config.logo).
function logo({ sub = CONFIG.nombreCompleto, clase = "" } = {}) {
  if (CONFIG.logo) return h("span", { class: `marca ${clase}` }, h("img", { class: "marca-img", src: CONFIG.logo, alt: CONFIG.nombre }));
  return h("span", { class: `marca ${clase}` },
    isotipo(),
    h("span", { class: "marca-texto" },
      h("strong", {}, CONFIG.sigla || CONFIG.nombre),
      sub ? h("span", {}, sub) : null));
}
const nombreCorto = () => CONFIG.sigla || CONFIG.nombre.split(/\s+/)[0];

// ---------------------------------------------------------------------
// Pantallas de acceso
// ---------------------------------------------------------------------
function pantallaCentrada(...hijos) {
  raiz.replaceChildren(h("main", { class: "acceso" },
    h("section", { class: "acceso-panel", "aria-label": `Sobre ${CONFIG.nombre}` },
      logo({ clase: "marca-grande" }),
      h("div", { class: "acceso-texto" },
        h("p", { class: "acceso-antetitulo" }, "Intranet de integrantes"),
        h("h1", { class: "acceso-titulo" }, "Misión"),
        CONFIG.mision ? h("p", { class: "acceso-mision" }, CONFIG.mision) : null),
      h("div", { class: "acceso-pie-marca" }, `${CONFIG.descripcion} · Ingeniería Civil Industrial · UFRO`),
      h("div", { class: "acceso-ovalo", "aria-hidden": "true" })),
    h("div", { class: "acceso-lado" },
      h("a", { class: "volver-sitio", href: "index.html" }, icono("izq", 16), `Volver al sitio de ${nombreCorto()}`),
      h("div", { class: "acceso-caja" }, ...hijos))));
}

function pantallaCargando(texto = "Cargando…") {
  raiz.replaceChildren(h("div", { class: "cargando", role: "status" }, h("div", { class: "spinner" }), texto));
}

// Contraseñas: mismas reglas que conviene fijar en Supabase → Authentication →
// Sign In / Providers → Email (mínimo 8, letras y números).
const CLAVE_MIN = 8;
function problemaClave(c) {
  if (c.length < CLAVE_MIN) return `La contraseña debe tener al menos ${CLAVE_MIN} caracteres.`;
  if (c.length > 72) return "La contraseña puede tener como máximo 72 caracteres.";
  if (!/[a-záéíóúñü]/i.test(c) || !/\d/.test(c)) return "La contraseña debe combinar letras y números.";
  if (/^(.)\1+$/.test(c) || /^(12345678|password|contraseña|cuvi|ufro)/i.test(c)) return "Esa contraseña es demasiado fácil de adivinar.";
  return null;
}

function pantallaIngreso(modo = "ingresar", mensaje = "") {
  if (store.demo) return pantallaDemo();
  const email = h("input", { class: "campo", type: "email", autocomplete: "email", placeholder: "tu@correo.com", "aria-label": "Correo", required: true });
  const clave = h("input", { class: "campo", type: "password", autocomplete: modo === "registro" ? "new-password" : "current-password", placeholder: "Contraseña", "aria-label": "Contraseña", required: true, minlength: modo === "ingresar" ? "6" : String(CLAVE_MIN), maxlength: "72" });
  const claveAyuda = modo === "registro" || modo === "nueva"
    ? h("p", { class: "texto-suave mini" }, `Mínimo ${CLAVE_MIN} caracteres, con letras y números. Evita usar la misma contraseña de otros sitios.`) : null;
  const acepto = h("input", { type: "checkbox", id: "acepto-privacidad", required: true });
  const consentimiento = modo === "registro"
    ? h("label", { class: "acepto", for: "acepto-privacidad" }, acepto,
      h("span", {}, "Leí y acepto la ", h("a", { href: "privacidad.html", target: "_blank", rel: "noopener" }, "política de privacidad"),
        ": autorizo el tratamiento de mis datos para coordinar el trabajo de CUVI."))
    : null;
  const nombre = h("input", { class: "campo", autocomplete: "name", placeholder: "Tu nombre", "aria-label": "Nombre" });
  const error = h("p", { class: "error-txt", role: "alert" });
  const boton = h("button", { class: "btn btn-primario ancho", type: "submit" },
    { ingresar: "Ingresar", registro: "Crear cuenta", recuperar: "Enviar enlace", nueva: "Guardar contraseña" }[modo]);

  const form = h("form", { class: "form" },
    mensaje ? h("p", { class: "nota" }, mensaje) : null,
    modo === "registro" ? nombre : null,
    modo !== "nueva" ? email : null,
    modo === "recuperar" ? null : clave,
    claveAyuda, consentimiento,
    error, boton);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    if (modo === "registro" || modo === "nueva") {
      const problema = problemaClave(clave.value);
      if (problema) { error.textContent = problema; clave.focus(); return; }
    }
    if (modo === "registro" && !acepto.checked) { error.textContent = "Debes aceptar la política de privacidad para crear tu cuenta."; return; }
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
    h("h2", {}, { ingresar: "Ingresar", registro: `Únete a ${nombreCorto()}`, recuperar: "Recuperar contraseña", nueva: "Crea tu nueva contraseña" }[modo]),
    modo === "ingresar" || modo === "registro" ? h("div", { class: "pestanas acceso-tabs", role: "tablist" },
      h("button", { class: `pestana ${modo === "ingresar" ? "activa" : ""}`, role: "tab", type: "button", onclick: () => pantallaIngreso("ingresar") }, "Ingresar"),
      h("button", { class: `pestana ${modo === "registro" ? "activa" : ""}`, role: "tab", type: "button", onclick: () => pantallaIngreso("registro") }, "Crear cuenta"))
      : null,
    form,
    h("div", { class: "acceso-pie" },
      modo === "ingresar" ? enlace("¿Olvidaste tu contraseña?", "recuperar") : null,
      modo === "recuperar" ? enlace("Volver", "ingresar") : null,
      modo === "registro" ? h("p", { class: "texto-suave" }, "Usa el mismo correo con el que un administrador te agregó al equipo.") : null,
      h("a", { class: "enlace-privacidad", href: "privacidad.html" }, "Política de privacidad")));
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
    h("a", { class: "lateral-cab", href: "#/inicio", "aria-label": `${CONFIG.nombre}: inicio` }, logo({ sub: "UFRO · Proyectos y tareas" })),
    h("div", { class: "nav" },
      NAV.map(([href, txt, ic]) => item(href, txt, ic)),
      esAdmin() ? item("#/sitio", "Sitio web", "globo") : null,
      esAdmin() ? item("#/correos", "Correos", "correo") : null,
      esAdmin() ? item("#/importar", "Importar de Notion", "subir") : null),
    h("div", { class: "nav-seccion" }, "Proyectos activos"),
    h("div", { class: "nav nav-proyectos" },
      proyectosAbiertos.length ? proyectosAbiertos.map((p) => h("a", {
        class: `nav-item sub ${ruta === `#/proyecto/${p.id}` ? "activo" : ""}`, href: `#/proyecto/${p.id}`,
        onclick: () => document.body.classList.remove("menu-abierto"),
      }, selloProyecto(p, 18), h("span", { class: "nav-txt" }, p.nombre)))
        : h("span", { class: "nav-vacio" }, "Sin proyectos activos")),
    h("div", { class: "relleno" }),
    store.demo ? h("div", { class: "nota mini" }, "Modo demo: datos de ejemplo") : null,
    h("div", { class: "lateral-pie" },
      h("div", { class: "yo" }, avatar(S.yo, 26), h("div", { class: "yo-txt" }, h("strong", {}, S.yo.nombre), h("span", { class: "texto-suave" }, S.yo.email))),
      h("div", { class: "fila-botones" },
        h("a", { class: "btn-icono", href: "index.html", target: "_blank", rel: "noopener noreferrer", "aria-label": "Ver el sitio público de CUVI", title: "Ver sitio público" }, icono("globo")),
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
// Vista para direcciones internas que no existen (#/algo-raro).
function vistaNoEncontrada() {
  return h("div", { class: "pagina no-encontrada" },
    h("p", { class: "nf-codigo", "aria-hidden": "true" }, "404"),
    h("h1", { class: "pagina-titulo" }, "Esta vista no existe"),
    h("p", { class: "texto-suave" }, "El enlace puede estar incompleto o la sección cambió de nombre."),
    h("div", { class: "fila-botones nf-acciones" },
      h("a", { class: "btn btn-primario", href: "#/inicio" }, "Ir al inicio"),
      h("a", { class: "btn", href: "#/tareas" }, "Ver tareas"),
      h("a", { class: "btn", href: "#/proyectos" }, "Ver proyectos")));
}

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
  if (editando && editando.closest(".agregar, .pagina-cab, .proyecto-info, .filtros, .coord-tabla, .sitio-admin")) {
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
    case "sitio": vista = vistaSitio(); titulo = "Sitio web"; break;
    case "inicio": vista = vistaInicio(); titulo = "Inicio"; break;
    default:
      // Hash de Supabase (access_token=…) u otro valor técnico: al inicio.
      if (!r.seccion || r.seccion.includes("=")) { vista = vistaInicio(); titulo = "Inicio"; break; }
      vista = vistaNoEncontrada(); titulo = "No encontrada";
  }
  contenido.replaceChildren(vista);
  migas.replaceChildren(h("span", {}, CONFIG.nombre), h("span", { class: "texto-suave" }, " / "), h("span", {}, titulo));
  document.title = `${titulo} · Intranet ${CONFIG.nombre}`;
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
