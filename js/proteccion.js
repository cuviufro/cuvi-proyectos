// Protecciones que corren antes que todo lo demás (script clásico, en <head>).
// Va en un archivo aparte, no en línea, para que la política CSP pueda
// prohibir cualquier script en línea (script-src 'self').
(function () {
  "use strict";

  // 1) Anti-clickjacking. GitHub Pages no permite enviar las cabeceras
  //    X-Frame-Options ni "frame-ancestors", así que, si otra página nos
  //    carga dentro de un <iframe>, ocultamos todo e intentamos salir del marco.
  if (window.top !== window.self) {
    document.documentElement.style.display = "none";
    try { window.top.location.replace(window.location.href); } catch (e) { /* bloqueado: queda oculto */ }
    return;
  }

  // 2) Solo en la portada (data-redirigir): los enlaces de los correos
  //    (#/tareas…) y las confirmaciones de cuenta de Supabase llegan a la
  //    raíz del sitio; los mandamos a la Intranet con el mismo hash.
  var yo = document.currentScript;
  if (yo && yo.hasAttribute("data-redirigir")) {
    var h = location.hash, q = location.search;
    if (/^#\/|access_token=|error_description=|type=recovery/.test(h) || /[?&](code|error_description)=/.test(q)) {
      location.replace("intranet.html" + q + h);
    }
  }
})();
