// Logo de la portada hecho de partículas: es un fondo translúcido que el mouse
// (o el dedo) barre y que después vuelve a formar el logo.
// Rendimiento: un solo canvas, y el bucle se detiene cuando todo está quieto o
// la portada no se ve.
import { h, isotipo } from "./ui.js";

const VISTA = [555, 375]; // viewBox del isotipo
const COLORES = ["rgba(150, 113, 42, 0.62)", "rgba(190, 150, 74, 0.6)", "rgba(20, 20, 20, 0.34)"];
const RADIO = 120; // alcance del barrido, en px
const TAU = Math.PI * 2;

// Puntos (en unidades del viewBox) que caen dentro de la figura del logo.
function puntosDelLogo(paso) {
  const [an, al] = VISTA;
  const c = document.createElement("canvas");
  c.width = an; c.height = al;
  const x = c.getContext("2d", { willReadFrequently: true });
  const svg = isotipo();
  for (const p of svg.querySelectorAll("path")) {
    x.lineWidth = Number(p.getAttribute("stroke-width")) || 10;
    x.stroke(new Path2D(p.getAttribute("d")));
  }
  for (const e of svg.querySelectorAll("ellipse")) {
    const n = (a) => Number(e.getAttribute(a));
    const giro = Number(/rotate\((-?[\d.]+)/.exec(e.getAttribute("transform") || "")?.[1] || 0);
    x.beginPath();
    x.ellipse(n("cx"), n("cy"), n("rx"), n("ry"), giro * Math.PI / 180, 0, TAU);
    x.fill();
  }
  const { data } = x.getImageData(0, 0, an, al);
  const puntos = [];
  for (let fila = 0, py = paso / 2; py < al; fila++, py += paso * 0.87) {
    for (let px = (fila % 2) * paso / 2; px < an; px += paso) {
      const qx = px + (Math.random() - 0.5) * paso * 0.5, qy = py + (Math.random() - 0.5) * paso * 0.5;
      const i = (Math.round(qy) * an + Math.round(qx)) * 4 + 3;
      if (data[i] > 120) puntos.push([qx, qy]);
    }
  }
  return puntos;
}

export function logoParticulas(portada) {
  const lienzo = h("canvas", { class: "s-particulas", "aria-hidden": "true" });
  const ctx = lienzo.getContext("2d");
  if (!ctx) return lienzo;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ps = [], ancho = 0, alto = 0, cuadro = 0, antes = 0, visible = true, estreno = !quieto;

  function armar() {
    const caja = portada.getBoundingClientRect();
    const w = Math.round(caja.width), a = Math.round(caja.height);
    if (!w || !a || (w === ancho && a === alto)) return;
    ancho = w; alto = a;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(a * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const chico = w <= 980;
    const lado = chico ? Math.min(w * 0.9, 460) : Math.min(700, w * 0.5);
    const esc = lado / VISTA[0], altoLogo = VISTA[1] * esc;
    const margen = Math.max(24, (w - 1160) / 2);
    const ox = chico ? (w - lado) / 2 : w - margen - lado + Math.min(50, margen - 10);
    const oy = chico ? a - altoLogo - 44 : (a - altoLogo) / 2 + 26;
    const sep = chico ? 5.2 : 6.4;
    ps = puntosDelLogo(sep / esc).map(([px, py]) => {
      const hx = ox + px * esc, hy = oy + py * esc;
      const lejos = estreno ? 1 : 0;
      return {
        hx, hy,
        x: hx + lejos * (Math.random() * 520 + 120), y: hy + lejos * (Math.random() - 0.5) * 420,
        vx: 0, vy: 0, suelta: 0,
        r: (chico ? 1.1 : 1.35) + Math.random() * (chico ? 0.9 : 1.25),
        k: 0.012 + Math.random() * 0.016,
        c: Math.random() < 0.5 ? 0 : Math.random() < 0.72 ? 1 : 2,
      };
    });
    estreno = false;
    pintar();
    arrancar();
  }

  function pintar() {
    ctx.clearRect(0, 0, ancho, alto);
    for (let c = 0; c < COLORES.length; c++) {
      ctx.beginPath();
      for (const p of ps) {
        if (p.c !== c) continue;
        ctx.moveTo(p.x + p.r, p.y);
        ctx.arc(p.x, p.y, p.r, 0, TAU);
      }
      ctx.fillStyle = COLORES[c];
      ctx.fill();
    }
  }

  function mover(ahora) {
    const dt = Math.min((ahora - antes) / 16.67, 2.5) || 1;
    antes = ahora;
    const roce = Math.pow(0.9, dt);
    let vivas = false;
    for (const p of ps) {
      // Recién barrida, la partícula flota un momento antes de volver a su lugar.
      p.suelta = Math.max(0, p.suelta - 0.022 * dt);
      const k = p.k * (1 - p.suelta) ** 2;
      p.vx = (p.vx + (p.hx - p.x) * k * dt) * roce;
      p.vy = (p.vy + (p.hy - p.y) * k * dt) * roce;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.suelta > 0 || Math.abs(p.vx) + Math.abs(p.vy) > 0.03 || Math.abs(p.hx - p.x) + Math.abs(p.hy - p.y) > 0.3) vivas = true;
    }
    if (!vivas) for (const p of ps) { p.x = p.hx; p.y = p.hy; p.vx = p.vy = 0; }
    pintar();
    cuadro = vivas && visible ? requestAnimationFrame(mover) : 0;
  }

  function arrancar() {
    if (cuadro || quieto || !visible) return;
    antes = performance.now();
    cuadro = requestAnimationFrame(mover);
  }

  // Barre las partículas cercanas al tramo recorrido, en la dirección del movimiento.
  function barrer(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, largo2 = dx * dx + dy * dy, largo = Math.sqrt(largo2);
    const fuerza = Math.min(largo, 60) * 0.3;
    const ux = largo ? dx / largo : 0, uy = largo ? dy / largo : 0;
    let tocadas = false;
    for (const p of ps) {
      const t = largo2 ? Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.y - y0) * dy) / largo2)) : 0;
      const ex = p.x - (x0 + dx * t), ey = p.y - (y0 + dy * t);
      const d = Math.hypot(ex, ey);
      if (d > RADIO) continue;
      const f = (1 - d / RADIO) ** 1.4 * (0.6 + Math.random() * 0.8);
      const abre = largo ? 1.6 : 13; // un toque sin arrastre abre las partículas en abanico
      p.vx += (ux * fuerza + (ex / (d || 1)) * abre) * f;
      p.vy += (uy * fuerza + (ey / (d || 1)) * abre) * f;
      const v = Math.hypot(p.vx, p.vy);
      if (v > 26) { p.vx *= 26 / v; p.vy *= 26 / v; }
      p.suelta = Math.max(p.suelta, Math.min(1, f * 1.3));
      tocadas = true;
    }
    if (tocadas) arrancar();
  }

  if (!quieto) {
    let ultimo = null;
    const punto = (e) => { const c = lienzo.getBoundingClientRect(); return [e.clientX - c.left, e.clientY - c.top]; };
    portada.addEventListener("pointermove", (e) => {
      const p = punto(e);
      if (ultimo) barrer(...ultimo, ...p);
      ultimo = p;
    }, { passive: true });
    portada.addEventListener("pointerdown", (e) => { ultimo = punto(e); barrer(...ultimo, ...ultimo); }, { passive: true });
    for (const t of ["pointerleave", "pointercancel"]) portada.addEventListener(t, () => { ultimo = null; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); }).observe(portada);
    }
  }
  new ResizeObserver(armar).observe(portada);
  return lienzo;
}
