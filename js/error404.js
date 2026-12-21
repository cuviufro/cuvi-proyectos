// Muestra la dirección que no se encontró (como texto, nunca como HTML).
(function () {
  "use strict";
  var p = document.getElementById("ruta-404");
  var ruta = location.pathname || "";
  try { ruta = decodeURIComponent(ruta); } catch (e) { /* se muestra tal cual */ }
  ruta = ruta.slice(0, 200);
  if (!p || !ruta) return;
  var code = document.createElement("code");
  code.textContent = ruta;
  p.append("Dirección solicitada: ", code);
  p.hidden = false;
})();
