// Carrusel de fotos con deslizamiento en paralaje, avance automático,
// miniaturas, gestos táctiles, teclado y vista ampliada.
import { h } from "./ui.js";

const DURACION = 6500; // ms por foto en reproducción automática
const quietud = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const dos = (n) => String(n).padStart(2, "0");

const src = (act, f, t) => `${act.carpeta}${f.archivo}-${t}.webp`;
const srcset = (act, f) => `${src(act, f, "s")} 400w, ${src(act, f, "m")} 800w, ${src(act, f, "l")} 1280w`;

export function carrusel(act, ic) {
  const fotos = act.fotos;
  const n = fotos.length;
  let actual = 0;
  let enPausa = quietud(); // pausa elegida por la persona
  let visible = false, encima = false, enfocado = false;

  const raiz = h("div", { class: "s-car", role: "region", "aria-roledescription": "carrusel", "aria-label": `Fotos: ${act.titulo}` });

  // Diapositivas
  const slides = fotos.map((f, i) => h("figure", {
    class: "s-car-slide", role: "group", "aria-roledescription": "diapositiva", "aria-label": `${i + 1} de ${n}`,
  },
    h("img", { class: "s-car-fondo", alt: "", "aria-hidden": "true", decoding: "async" }),
    h("div", { class: "s-car-capa" },
      h("img", { class: "s-car-img", sizes: "(max-width: 980px) 100vw, 700px", alt: f.alt || f.titulo, decoding: "async" }))));
  // Las fotos se descargan solo cuando hacen falta: la actual y sus vecinas.
  let activo = false;
  const cargar = (i) => {
    const s = slides[(i + n) % n], f = fotos[(i + n) % n];
    const img = s.querySelector(".s-car-img");
    if (img.src) return;
    // Fondo ya desenfocado (-f, 64 px): desenfocar en vivo con CSS baja los fps.
    const fondo = s.querySelector(".s-car-fondo");
    fondo.addEventListener("error", () => { fondo.hidden = true; }, { once: true });
    fondo.src = src(act, f, "f");
    img.srcset = srcset(act, f);
    img.src = src(act, f, "m");
  };
  const cargarCerca = () => { if (activo) { cargar(actual); cargar(actual + 1); cargar(actual - 1); } };
  const pista = h("div", { class: "s-car-pista" }, slides);

  // Texto de la foto actual
  const num = h("span", { class: "s-car-num" });
  const titulo = h("h3", {});
  const leyenda = h("div", { class: "s-car-texto", "aria-live": "off" }, num, titulo);

  // Controles
  const botonPausa = h("button", { class: "s-car-btn s-car-pausa", type: "button" });
  const anterior = h("button", { class: "s-car-btn s-car-ant", type: "button", "aria-label": "Foto anterior" }, ic("izq"));
  const siguiente = h("button", { class: "s-car-btn s-car-sig", type: "button", "aria-label": "Foto siguiente" }, ic("der"));
  const ampliar = h("button", { class: "s-car-btn s-car-ampliar", type: "button", "aria-label": "Ver foto ampliada" }, ic("ampliar"));
  const progreso = h("span", { class: "s-car-progreso", "aria-hidden": "true" }, h("span", {}));

  const marco = h("div", { class: "s-car-marco" }, pista, h("div", { class: "s-car-sombra", "aria-hidden": "true" }),
    leyenda, anterior, siguiente, h("div", { class: "s-car-esquina" }, botonPausa, ampliar), progreso);

  const minis = fotos.map((f, i) => h("button", { class: "s-car-mini", type: "button", "aria-label": `Ver foto ${i + 1}: ${f.titulo}`, onclick: () => ir(i, true) },
    h("img", { src: src(act, f, "s"), alt: "", loading: "lazy", decoding: "async" })));
  const tira = h("div", { class: "s-car-minis" }, minis);

  raiz.append(marco, tira);

  // --- Lógica ---
  function pintar() {
    pista.style.setProperty("--i", String(actual));
    slides.forEach((s, i) => {
      s.style.setProperty("--d", String(i - actual));
      s.classList.toggle("activa", i === actual);
      s.setAttribute("aria-hidden", String(i !== actual));
    });
    cargarCerca();
    minis.forEach((m, i) => m.setAttribute("aria-current", i === actual ? "true" : "false"));
    minis[actual].scrollIntoView?.({ block: "nearest", inline: "center", behavior: quietud() ? "auto" : "smooth" });
    const f = fotos[actual];
    num.textContent = `${dos(actual + 1)} / ${dos(n)}`;
    titulo.textContent = f.titulo;
    // Reinicia la animación de entrada del texto y la barra de avance.
    leyenda.classList.remove("entra"); progreso.classList.remove("corre");
    void leyenda.offsetWidth;
    leyenda.classList.add("entra"); progreso.classList.add("corre");
    actualizarReproduccion();
  }

  function ir(i, porPersona = false) {
    actual = (i + n) % n;
    if (porPersona) leyenda.setAttribute("aria-live", "polite");
    pintar();
  }

  function reproduciendo() { return !enPausa && visible && !encima && !enfocado && !document.hidden && n > 1; }
  function actualizarReproduccion() {
    raiz.classList.toggle("reproduciendo", reproduciendo());
    botonPausa.replaceChildren(ic(enPausa ? "play" : "pausa"));
    botonPausa.setAttribute("aria-label", enPausa ? "Reanudar el avance automático" : "Pausar el avance automático");
    if (!reproduciendo()) leyenda.setAttribute("aria-live", "polite");
    else leyenda.setAttribute("aria-live", "off");
  }
  // La barra de avance marca el tiempo: al terminar, pasa a la siguiente foto.
  progreso.firstChild.addEventListener("animationend", () => { if (reproduciendo()) ir(actual + 1); });
  progreso.style.setProperty("--t", `${DURACION}ms`);

  anterior.addEventListener("click", () => ir(actual - 1, true));
  siguiente.addEventListener("click", () => ir(actual + 1, true));
  botonPausa.addEventListener("click", () => { enPausa = !enPausa; actualizarReproduccion(); });
  ampliar.addEventListener("click", () => abrirVisor(act, actual, ic, (i) => ir(i, true)));
  slides.forEach((s) => s.addEventListener("click", () => { if (!arrastrado) abrirVisor(act, actual, ic, (i) => ir(i, true)); }));

  raiz.addEventListener("mouseenter", () => { encima = true; actualizarReproduccion(); });
  raiz.addEventListener("mouseleave", () => { encima = false; actualizarReproduccion(); });
  raiz.addEventListener("focusin", () => { enfocado = true; actualizarReproduccion(); });
  raiz.addEventListener("focusout", (e) => { if (!raiz.contains(e.relatedTarget)) { enfocado = false; actualizarReproduccion(); } });
  document.addEventListener("visibilitychange", function alCambiar() {
    if (!raiz.isConnected) { document.removeEventListener("visibilitychange", alCambiar); return; }
    actualizarReproduccion();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; actualizarReproduccion(); }, { threshold: 0.35 }).observe(raiz);
  } else visible = true;

  raiz.addEventListener("keydown", (e) => {
    if (e.target.closest("button") && (e.key === "Enter" || e.key === " ")) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); ir(actual - 1, true); }
    if (e.key === "ArrowRight") { e.preventDefault(); ir(actual + 1, true); }
  });

  // Deslizar con el dedo o el mouse
  let x0 = null, dx = 0, arrastrado = false;
  marco.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || (e.pointerType === "mouse" && e.button !== 0)) return;
    x0 = e.clientX; dx = 0; arrastrado = false;
  });
  marco.addEventListener("pointermove", (e) => {
    if (x0 == null) return;
    dx = e.clientX - x0;
    if (Math.abs(dx) > 6) {
      if (!arrastrado) { marco.setPointerCapture?.(e.pointerId); raiz.classList.add("arrastrando"); }
      arrastrado = true;
      pista.style.setProperty("--arrastre", `${dx}px`);
    }
  });
  const soltar = () => {
    if (x0 == null) return;
    raiz.classList.remove("arrastrando");
    pista.style.setProperty("--arrastre", "0px");
    if (arrastrado && Math.abs(dx) > marco.clientWidth * 0.12) ir(actual + (dx < 0 ? 1 : -1), true);
    x0 = null;
    setTimeout(() => { arrastrado = false; }, 0);
  };
  marco.addEventListener("dragstart", (e) => e.preventDefault()); // evita el arrastre nativo de imágenes
  marco.addEventListener("pointerup", soltar);
  marco.addEventListener("pointercancel", soltar);

  // Empieza a cargar cuando el carrusel se acerca a la pantalla.
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { activo = true; cargarCerca(); io.disconnect(); } }, { rootMargin: "400px 0px" });
    io.observe(raiz);
  } else { activo = true; }
  pintar();
  return raiz;
}

// ---------------------------------------------------------------------
// Visor ampliado (pantalla completa) con <dialog>
// ---------------------------------------------------------------------
let visor = null;
function abrirVisor(act, inicio, ic, alCerrar) {
  visor?.remove();
  let i = inicio;
  const img = h("img", { class: "s-visor-img", alt: "" });
  const pie = h("p", { class: "s-visor-pie" });
  const cerrar = h("button", { class: "s-visor-btn s-visor-cerrar", type: "button", "aria-label": "Cerrar" }, ic("cerrar"));
  const ant = h("button", { class: "s-visor-btn s-visor-ant", type: "button", "aria-label": "Foto anterior" }, ic("izq"));
  const sig = h("button", { class: "s-visor-btn s-visor-sig", type: "button", "aria-label": "Foto siguiente" }, ic("der"));
  visor = h("dialog", { class: "s-visor", "aria-label": `Fotos: ${act.titulo}` }, cerrar, ant, h("figure", {}, img, pie), sig);
  const mostrar = () => {
    const f = act.fotos[i];
    img.classList.remove("entra"); void img.offsetWidth; img.classList.add("entra");
    img.src = src(act, f, "l"); img.alt = f.alt || f.titulo;
    pie.textContent = `${dos(i + 1)} / ${dos(act.fotos.length)} · ${f.titulo}`;
  };
  const mover = (d) => { i = (i + d + act.fotos.length) % act.fotos.length; mostrar(); };
  ant.addEventListener("click", () => mover(-1));
  sig.addEventListener("click", () => mover(1));
  cerrar.addEventListener("click", () => visor.close());
  visor.addEventListener("click", (e) => { if (e.target === visor) visor.close(); });
  visor.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") mover(-1); if (e.key === "ArrowRight") mover(1); });
  visor.addEventListener("close", () => { alCerrar(i); visor.remove(); visor = null; });
  document.body.append(visor);
  mostrar();
  visor.showModal();
  cerrar.focus();
}

export const fuentesFoto = { src, srcset };
