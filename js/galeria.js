// Galería de una actividad: mosaico a página completa y visor ampliado.
// El mosaico reparte las fotos en bloques de dos columnas y calcula el ancho de
// cada columna para que ambas terminen a la misma altura, sin recortar fotos.
import { h } from "./ui.js";

const src = (act, f, t) => `${act.carpeta}${f.archivo}-${t}.webp`;
const srcset = (act, f) => `${src(act, f, "s")} 400w, ${src(act, f, "m")} 800w, ${src(act, f, "l")} 1280w`;
export const fuentesFoto = { src, srcset };

const IDEAL = 0.37; // proporción ideal de la columna angosta
const forma = (f) => f.forma || 4 / 3; // ancho / alto
const suma = (fs, v) => fs.reduce((t, f) => t + v(f), 0);

// Ancho de la columna angosta para que las dos columnas midan lo mismo de alto.
function anchoAngosto(b, ancho, sep, texto) {
  const angosta = suma(b.angosta, (f) => 1 / forma(f));
  const fila = b.fila.length ? 1 / suma(b.fila, forma) : 0;
  const ancha = 1 / forma(b.grande) + fila;
  const util = ancho - sep;
  const sepAncha = b.fila.length ? sep - fila * sep * (b.fila.length - 1) : 0;
  const sepAngosta = sep * (b.angosta.length - 1);
  return (util * ancha + sepAncha - sepAngosta - texto) / (angosta + ancha);
}

// Todas las formas de armar un bloque con un grupo de fotos: una grande, una o
// dos en la columna angosta y, si sobran, una fila de dos bajo la grande.
function variantes(fotos) {
  const r = [];
  fotos.forEach((grande, g) => {
    const resto = fotos.filter((_, i) => i !== g);
    for (let m = 1; m < 1 << resto.length; m++) {
      const angosta = resto.filter((_, i) => m & (1 << i)), fila = resto.filter((_, i) => !(m & (1 << i)));
      if (angosta.length <= 2 && (fila.length === 0 || fila.length === 2)) r.push({ grande, angosta, fila, g });
    }
  });
  return r;
}

// Elige la partición en bloques de 3 a 5 fotos con las columnas mejor proporcionadas.
function repartir(fotos, ancho, sep, texto) {
  const n = fotos.length, mejor = Array(n + 1).fill(null);
  mejor[n] = { costo: 0, bloques: [] };
  for (let i = n - 1; i >= 0; i--) {
    for (let t = 1; t <= 5 && i + t <= n; t++) {
      const sigue = mejor[i + t], grupo = fotos.slice(i, i + t);
      if (!sigue) continue;
      const probar = (bloque, costo) => {
        if (!mejor[i] || costo + sigue.costo < mejor[i].costo) mejor[i] = { costo: costo + sigue.costo, bloques: [bloque, ...sigue.bloques] };
      };
      if (t <= 2) probar({ suelta: grupo }, t === 1 ? 3 : 1);
      for (const b of variantes(grupo)) {
        const x = anchoAngosto(b, ancho, sep, i === 0 ? texto : 0) / ancho;
        const fuera = x < 0.24 || x > 0.47 ? 4 : 0;
        probar(b, 0.05 + ((x - IDEAL) * 6) ** 2 + fuera + (forma(b.grande) < 1 ? 1.5 : 0) + b.g * 0.08);
      }
    }
  }
  return mejor[0].bloques;
}

function mosaico(act, intro) {
  const raiz = h("div", { class: "s-mosaico" });
  const piezas = new Map(act.fotos.map((f, i) => {
    const img = h("img", { alt: f.alt || f.titulo, loading: i < 3 ? null : "lazy", decoding: "async" });
    const b = h("button", { class: "s-pieza", type: "button", "aria-haspopup": "dialog", onclick: () => abrirVisor(act, i, (j) => piezas.get(act.fotos[j]).focus()) },
      img, h("span", {}, f.titulo));
    b.style.aspectRatio = String(forma(f));
    b.style.flexGrow = String(forma(f));
    return [f, b];
  }));
  let previo = 0;

  function armar() {
    const ancho = raiz.clientWidth;
    if (!ancho || ancho === previo) return;
    previo = ancho;
    const enfocada = document.activeElement;
    if (ancho <= 700) {
      raiz.replaceChildren(intro, ...piezas.values());
      act.fotos.forEach((f, i) => piezas.get(f).classList.toggle("al-lado", i % 4 === 1 && forma(f) < 1.2));
    } else {
      const sep = 14;
      const dentro = ancho >= 1100; // en tablet, el texto va arriba a todo el ancho
      const bloques = repartir(act.fotos, ancho, sep, dentro ? 300 : 0);
      raiz.replaceChildren(...(dentro ? [] : [intro]), ...bloques.map((b, i) => {
        if (b.suelta) {
          const fila = h("div", { class: `s-mos-suelta ${b.suelta.length === 1 ? "sola" : ""}` }, b.suelta.map((f) => piezas.get(f)));
          return i || !dentro ? fila : h("div", {}, intro, fila);
        }
        const angosta = h("div", { class: "s-mos-col" }, i || !dentro ? null : intro, b.angosta.map((f) => piezas.get(f)));
        const ancha = h("div", { class: "s-mos-col ancha" }, piezas.get(b.grande),
          b.fila.length ? h("div", { class: "s-mos-fila" }, b.fila.map((f) => piezas.get(f))) : null);
        b.columna = angosta;
        return h("div", { class: `s-mos-bloque ${i % 2 ? "invertido" : ""}` }, angosta, ancha);
      }));
      bloques.forEach((b, i) => {
        if (b.suelta) return;
        let x = ancho * IDEAL;
        const conTexto = i === 0 && dentro;
        // El alto del texto depende del ancho de su columna: se ajusta en pocos pasos.
        for (let k = 0; k < (conTexto ? 5 : 1); k++) {
          b.columna.style.width = `${x}px`;
          x = Math.min(ancho * 0.5, Math.max(ancho * 0.22, anchoAngosto(b, ancho, sep, conTexto ? intro.offsetHeight + sep : 0)));
        }
        b.columna.style.width = `${x}px`;
      });
    }
    // Las fotos se piden cuando ya se sabe a qué tamaño se verán.
    for (const [f, b] of piezas) {
      const img = b.firstChild;
      img.sizes = `${Math.ceil(b.clientWidth)}px`;
      if (!img.src) { img.srcset = srcset(act, f); img.src = src(act, f, "m"); }
    }
    if (raiz.contains(enfocada)) enfocada.focus({ preventScroll: true });
  }
  new ResizeObserver(armar).observe(raiz);
  return raiz;
}

const botonCerrar = (al, etiqueta) => h("button", { class: "s-cerrar", type: "button", "aria-label": etiqueta, onclick: al }, "Cerrar");

export function abrirGaleria(act, datos) {
  const intro = h("div", { class: "s-gal-intro" },
    act.subtitulo ? h("p", { class: "s-gal-sub" }, act.subtitulo) : null,
    act.resumen ? h("p", {}, act.resumen) : null,
    datos.length ? h("ul", {}, datos.map((t) => h("li", {}, t))) : null);
  const dlg = h("dialog", { class: "s-galeria", "aria-labelledby": "t-galeria" },
    h("div", { class: "s-gal-barra" }, botonCerrar(() => dlg.close(), "Cerrar galería")),
    h("h2", { id: "t-galeria", class: "s-gal-titulo" }, act.titulo),
    mosaico(act, intro));
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  dlg.scrollTop = 0;
}

// Una foto a la vez. Se avanza con las flechas, los nodos, un clic o el dedo.
function abrirVisor(act, inicio, alCerrar) {
  const n = act.fotos.length;
  let i = inicio;
  const img = h("img", { alt: "" });
  const pie = h("p", { class: "s-visor-pie", "aria-live": "polite" });
  const nodos = act.fotos.map((f, j) => h("button", { type: "button", "aria-label": `Foto ${j + 1} de ${n}: ${f.titulo}`, onclick: () => ir(j) }));
  const sig = h("button", { class: "s-nodo", type: "button", onclick: () => ir(i + 1) }, "Siguiente");
  const marco = h("div", { class: "s-visor-marco" }, img);
  const dlg = h("dialog", { class: "s-visor", "aria-label": `Fotos: ${act.titulo}` },
    marco,
    h("div", { class: "s-visor-barra" }, pie, n > 1 ? h("div", { class: "s-visor-nodos" }, nodos) : null, n > 1 ? sig : null),
    botonCerrar(() => dlg.close(), "Cerrar foto"));
  function ir(j) {
    i = (j + n) % n;
    const f = act.fotos[i];
    img.classList.remove("entra"); void img.offsetWidth; img.classList.add("entra");
    img.src = src(act, f, "l"); img.alt = f.alt || f.titulo;
    pie.textContent = f.titulo;
    nodos.forEach((b, k) => b.setAttribute("aria-current", String(k === i)));
    new Image().src = src(act, act.fotos[(i + 1) % n], "l");
  }
  let x0 = null;
  marco.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
  marco.addEventListener("pointerup", (e) => {
    if (x0 == null || n < 2) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) ir(i + (dx < 0 ? 1 : -1));
    else if (e.pointerType === "mouse" && e.button === 0) ir(i + (e.clientX < innerWidth / 3 ? -1 : 1));
  });
  marco.addEventListener("dragstart", (e) => e.preventDefault());
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") ir(i - 1);
    if (e.key === "ArrowRight") ir(i + 1);
  });
  dlg.addEventListener("close", () => { dlg.remove(); alCerrar(i); });
  document.body.append(dlg);
  ir(i);
  dlg.showModal();
  sig.focus();
}
