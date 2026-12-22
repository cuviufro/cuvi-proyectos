// Intranet → «Sitio web»: lo que se muestra en la página pública de CUVI.
// Solo administradores. Cada campo se guarda solo al salir de él.
import { S, actualizar, crear, eliminar, esAdmin, preferencias, guardarPreferencias, repintar } from "./estado.js";
import { h, icono, aviso, confirmar, autoAltura, selloProyecto, etiqueta, urlSegura } from "./ui.js";
import { cabecera } from "./vistas.js";

// Campo de texto que se guarda al salir (blur) si cambió.
function campo(valor, guardar, { etiqueta: txt, ayuda, multilinea = false, placeholder = "", tipo = "text", validar, max = 2000 } = {}) {
  const el = h(multilinea ? "textarea" : "input", {
    class: `campo ${multilinea ? "campo-largo" : ""}`, value: valor ?? "", placeholder, maxlength: String(max),
    ...(multilinea ? { rows: "3" } : { type: tipo }), "aria-label": txt,
  });
  if (multilinea) {
    el.value = valor ?? "";
    requestAnimationFrame(() => autoAltura(el));
    el.addEventListener("input", () => autoAltura(el));
  }
  el.addEventListener("blur", async () => {
    const v = el.value.trim();
    if (v === (valor ?? "").trim()) return;
    if (v && validar && !validar(v)) {
      aviso(`«${txt}»: revisa el formato (${ayuda || "no es válido"}).`, "error", 5000);
      el.value = valor ?? "";
      return;
    }
    try {
      await guardar(v || null);
      valor = v;
      aviso("Guardado");
    } catch { el.value = valor ?? ""; }
  });
  if (!multilinea) el.addEventListener("keydown", (e) => { if (e.key === "Enter") el.blur(); });
  return el;
}
const conEtiqueta = (txt, el, ayuda) => h("label", { class: "etq" }, txt, el, ayuda ? h("span", { class: "ayuda" }, ayuda) : null);
const esUrl = (v) => !!urlSegura(v);
const esCorreo = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

function interruptor(activo, alCambiar, etiquetaAccesible) {
  const el = h("input", { type: "checkbox", class: "interruptor", checked: !!activo, "aria-label": etiquetaAccesible });
  el.addEventListener("change", () => alCambiar(el.checked).catch(() => { el.checked = !el.checked; }));
  return el;
}

// ---------------------------------------------------------------------
// Pestañas
// ---------------------------------------------------------------------
function textos() {
  const s = S.sitio[0];
  if (!s) return h("div", { class: "vacio-grande" }, "No se encontraron los textos del sitio. Vuelve a ejecutar supabase/04_sitio_publico.sql.");
  const g = (k) => (v) => actualizar("sitio", s.id, { [k]: v });
  return h("div", { class: "sitio-form" },
    h("section", { class: "sitio-bloque" },
      h("h2", {}, "Portada y presentación"),
      conEtiqueta("Lema", campo(s.lema, g("lema"), { etiqueta: "Lema", placeholder: "Una frase corta bajo el título", max: 200 }), "Aparece en la portada, bajo el nombre de CUVI."),
      conEtiqueta("¿Quiénes somos?", campo(s.descripcion, g("descripcion"), { etiqueta: "Quiénes somos", multilinea: true }), "Párrafo de presentación de la sección «Nosotros».")),
    h("section", { class: "sitio-bloque" },
      h("h2", {}, "Misión y visión"),
      conEtiqueta("Misión", campo(s.mision, g("mision"), { etiqueta: "Misión", multilinea: true })),
      conEtiqueta("Visión", campo(s.vision, g("vision"), { etiqueta: "Visión", multilinea: true }))),
    h("section", { class: "sitio-bloque" },
      h("h2", {}, "Contacto"),
      h("div", { class: "sitio-dos" },
        conEtiqueta("Correo de contacto", campo(s.correo, g("correo"), { etiqueta: "Correo de contacto", tipo: "email", placeholder: "contacto@…", validar: esCorreo, ayuda: "nombre@dominio.cl" })),
        conEtiqueta("Ubicación", campo(s.ubicacion, g("ubicacion"), { etiqueta: "Ubicación", placeholder: "Temuco, Región de La Araucanía", max: 120 })),
        conEtiqueta("Instagram", campo(s.instagram, g("instagram"), { etiqueta: "Instagram", placeholder: "@cuenta o https://instagram.com/…", max: 200 })),
        conEtiqueta("LinkedIn", campo(s.linkedin, g("linkedin"), { etiqueta: "LinkedIn", placeholder: "https://www.linkedin.com/company/…", validar: esUrl, ayuda: "debe empezar con https://", max: 300 })))));
}

function proyectosPublicos() {
  const lista = [...S.proyectos].filter((p) => p.estado !== "Cancelado")
    .sort((a, b) => (b.publico === true) - (a.publico === true) || a.nombre.localeCompare(b.nombre));
  if (!lista.length) return h("div", { class: "vacio-grande" }, "Aún no hay proyectos.");
  return h("div", { class: "tabla-caja sitio-tabla" }, h("table", { class: "tabla" },
    h("thead", {}, h("tr", {}, ["En el sitio", "Proyecto", "Estado", "Resumen para el público"].map((t) => h("th", { scope: "col" }, t)))),
    h("tbody", {}, lista.map((p) => h("tr", { class: p.publico ? "" : "fila-tenue" },
      h("td", { class: "td-centro" }, interruptor(p.publico, (v) => actualizar("proyectos", p.id, { publico: v }), `Mostrar ${p.nombre} en el sitio`)),
      h("td", {}, h("span", { class: "celda-proyecto" }, selloProyecto(p, 22), h("strong", {}, p.nombre))),
      h("td", {}, etiqueta(p.estado, "mini")),
      h("td", { class: "td-ancho" },
        campo(p.resumen_publico, (v) => actualizar("proyectos", p.id, { resumen_publico: v }),
          { etiqueta: `Resumen público de ${p.nombre}`, multilinea: true, placeholder: "Una o dos frases: de qué se trata y para quién es.", max: 400 }),
        p.publico && !p.resumen_publico ? h("span", { class: "ayuda aviso-txt" }, "Sin resumen: no aparecerá en el sitio, salvo que tenga galería de fotos.") : null))))));
}

function integrantes() {
  const lista = S.miembros.filter((m) => m.activo).sort((a, b) => (b.publico === true) - (a.publico === true) || a.nombre.localeCompare(b.nombre));
  return h("div", {},
    h("p", { class: "nota" }, "Solo se publican el nombre, el cargo, la coordinación y, si los agregas, el LinkedIn y la foto. El correo nunca aparece en el sitio."),
    h("p", { class: "nota aviso-consentimiento" }, h("strong", {}, "Antes de publicar a alguien, pídele su autorización"), " (por ejemplo, por escrito en el chat del equipo) y oculta a quien lo solicite. Así lo exige la ley de datos personales y lo promete nuestra ",
      h("a", { href: "privacidad.html", target: "_blank", rel: "noopener" }, "política de privacidad"), "."),
    h("div", { class: "tabla-caja sitio-tabla" }, h("table", { class: "tabla" },
      h("thead", {}, h("tr", {}, ["En el sitio", "Persona", "Cargo", "LinkedIn", "Foto (enlace)"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, lista.map((m) => h("tr", { class: m.publico ? "" : "fila-tenue" },
        h("td", { class: "td-centro" }, interruptor(m.publico, (v) => actualizar("miembros", m.id, { publico: v }), `Mostrar a ${m.nombre} en el sitio`)),
        h("td", {}, h("strong", {}, m.nombre), h("div", { class: "texto-suave mini-txt" }, m.area ? `Coordinación ${m.area}` : "Sin coordinación")),
        h("td", {}, campo(m.cargo, (v) => actualizar("miembros", m.id, { cargo: v }), { etiqueta: `Cargo de ${m.nombre}`, placeholder: "Ej.: Coordinadora de Finanzas", max: 80 })),
        h("td", {}, campo(m.linkedin, (v) => actualizar("miembros", m.id, { linkedin: v }), { etiqueta: `LinkedIn de ${m.nombre}`, placeholder: "https://www.linkedin.com/in/…", validar: esUrl, ayuda: "debe empezar con https://", max: 300 })),
        h("td", {}, campo(m.foto_url, (v) => actualizar("miembros", m.id, { foto_url: v }), { etiqueta: `Foto de ${m.nombre}`, placeholder: "https://… o img/equipo/nombre.jpg", validar: esUrl, ayuda: "https://… o img/…", max: 400 }))))))));
}

function patrocinadores() {
  const lista = [...S.patrocinadores].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || a.nombre.localeCompare(b.nombre));
  const mover = (i, d) => {
    const a = lista[i], b = lista[i + d];
    if (!b) return;
    let oa = a.orden ?? i, ob = b.orden ?? i + d;
    if (oa === ob) { oa = i; ob = i + d; }
    actualizar("patrocinadores", a.id, { orden: ob }).catch(() => {});
    actualizar("patrocinadores", b.id, { orden: oa }).catch(() => {});
  };
  const agregar = async () => {
    const max = lista.reduce((m, x) => Math.max(m, Number(x.orden) || 0), 0);
    await crear("patrocinadores", { nombre: "Nuevo patrocinador", orden: max + 1 }).catch(() => {});
  };
  return h("div", {},
    h("div", { class: "sitio-patro-lista" }, lista.map((x, i) => {
      const g = (k) => (v) => actualizar("patrocinadores", x.id, { [k]: v });
      return h("article", { class: "sitio-patro" },
        h("div", { class: "sitio-patro-cab" },
          h("strong", {}, x.sigla || x.nombre),
          h("div", { class: "relleno" }),
          h("button", { class: "btn-icono", type: "button", "aria-label": `Subir ${x.nombre}`, title: "Subir", disabled: i === 0, onclick: () => mover(i, -1) }, icono("arriba", 15)),
          h("button", { class: "btn-icono", type: "button", "aria-label": `Bajar ${x.nombre}`, title: "Bajar", disabled: i === lista.length - 1, onclick: () => mover(i, 1) }, icono("abajo", 15)),
          h("button", {
            class: "btn-icono", type: "button", "aria-label": `Eliminar ${x.nombre}`, title: "Eliminar",
            onclick: async () => {
              if (await confirmar("Eliminar patrocinador", `¿Quitar «${x.nombre}» del sitio?`)) eliminar("patrocinadores", x.id).then(() => aviso("Patrocinador eliminado")).catch(() => {});
            },
          }, icono("basura", 15))),
        h("div", { class: "sitio-dos" },
          conEtiqueta("Nombre", campo(x.nombre, (v) => (v ? g("nombre")(v) : Promise.reject(aviso("El nombre no puede quedar vacío", "error"))), { etiqueta: "Nombre", max: 160 })),
          conEtiqueta("Sigla o nombre corto", campo(x.sigla, g("sigla"), { etiqueta: "Sigla", placeholder: "Ej.: FICA UFRO", max: 40 }), "Se muestra en grande si no hay logo.")),
        conEtiqueta("Descripción", campo(x.descripcion, g("descripcion"), { etiqueta: "Descripción", multilinea: true, max: 500 })),
        h("div", { class: "sitio-dos" },
          conEtiqueta("Sitio web", campo(x.sitio_web, g("sitio_web"), { etiqueta: "Sitio web", placeholder: "https://…", validar: esUrl, ayuda: "debe empezar con https://", max: 300 })),
          conEtiqueta("Logo (enlace a la imagen)", campo(x.logo_url, g("logo_url"), { etiqueta: "Logo", placeholder: "img/patrocinadores/logo.png o https://…", validar: esUrl, ayuda: "https://… o img/…", max: 400 }),
            "Sube el logo a la carpeta img/ del repositorio, o pega el enlace a una imagen.")));
    })),
    h("button", { class: "btn", type: "button", onclick: agregar }, icono("mas", 14), "Agregar patrocinador"));
}

// ---------------------------------------------------------------------
// Vista
// ---------------------------------------------------------------------
export function vistaSitio() {
  const verSitio = h("a", { class: "btn btn-chico", href: "index.html", target: "_blank", rel: "noopener noreferrer" }, icono("enlace", 14), "Ver sitio público");
  if (!esAdmin()) {
    return h("div", { class: "pagina" }, cabecera("Administración", "Sitio web"),
      h("p", { class: "texto-suave" }, "Solo un administrador puede editar el sitio público."), verSitio);
  }
  if (!S.conSitio) {
    return h("div", { class: "pagina" }, cabecera("Administración", "Sitio web"),
      h("div", { class: "nota" }, h("strong", {}, "Falta un paso en Supabase. "),
        "Para editar el sitio público, ejecuta una vez el archivo ", h("code", {}, "supabase/04_sitio_publico.sql"),
        " en el SQL Editor de Supabase y recarga esta página."), verSitio);
  }
  const pref = preferencias("sitio", { pestana: "textos" });
  const PESTANAS = [
    ["textos", "Textos", "editar"],
    ["proyectos", `Proyectos (${S.proyectos.filter((p) => p.publico).length})`, "carpeta"],
    ["integrantes", `Integrantes (${S.miembros.filter((m) => m.publico && m.activo).length})`, "personas"],
    ["patrocinadores", `Patrocinadores (${S.patrocinadores.length})`, "check"],
  ];
  const actual = PESTANAS.some(([id]) => id === pref.pestana) ? pref.pestana : "textos";
  const cuerpo = { textos, proyectos: proyectosPublicos, integrantes, patrocinadores }[actual]();
  return h("div", { class: "pagina ancha sitio-admin" },
    cabecera("Administración", "Sitio web", verSitio),
    h("p", { class: "texto-suave subtitulo" }, "Lo que ven los visitantes de la página pública de CUVI. Los cambios se guardan solos al salir de cada campo."),
    h("div", { class: "pestanas", role: "tablist" }, PESTANAS.map(([id, txt, ic]) => h("button", {
      class: `pestana ${actual === id ? "activa" : ""}`, type: "button", role: "tab", "aria-selected": String(actual === id),
      onclick: () => { pref.pestana = id; guardarPreferencias("sitio", pref); repintar(); },
    }, icono(ic, 15), txt))),
    cuerpo);
}
