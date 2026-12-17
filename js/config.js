// =====================================================================
//  Configuración de la página. Es lo único que hay que editar.
// =====================================================================
//
//  1. En Supabase: Project Settings → API (o "Data API" / "API Keys").
//  2. Copia la "Project URL" y la clave "anon public" (o "publishable").
//     Ambas son públicas: está bien que queden en GitHub.
//     NUNCA pongas aquí la clave "service_role" / "secret".
//
//  Si dejas las dos vacías, la página funciona en MODO DEMO: datos de
//  ejemplo guardados solo en tu navegador (sirve para probarla).

export default {
  supabaseUrl: "",
  supabaseAnonKey: "",

  nombre: "CUVI UFRO",
  descripcion: "Proyectos y tareas de la agrupación",

  // Identidad visual (opcional). Cambia los colores o pon tu logo.
  //  - logo: ruta a una imagen dentro del repositorio, por ejemplo
  //    "img/logo.png" (súbela a la carpeta img/). Vacío = monograma.
  //  - colores en formato #rrggbb. "primario" debe verse bien sobre blanco
  //    (botones y enlaces); "oscuro" es el fondo de la barra lateral.
  logo: "",
  marca: {
    primario: "#1d5cae",
    oscuro: "#0c2340",
    acento: "#f2a516",
  },
  lema: "Vinculación temprana entre la academia y la industria",
  mision: "Somos una agrupación universitaria respaldada por el Colegio de Ingenieros de Chile y CONDEFI, dedicada a potenciar la transición profesional de los estudiantes de los últimos años de Ingeniería Civil Industrial de la UFRO.",

  // Áreas / coordinaciones. Puedes cambiarlas cuando quieras.
  areas: [
    "Directiva",
    "Vinculación con empresas",
    "Marketing y RRSS",
    "Eventos",
    "Finanzas",
    "I+D",
  ],

  // Color de cada área (gris, cafe, naranjo, amarillo, verde, azul, morado,
  // rosado o rojo). Las áreas que no estén aquí reciben uno automático.
  coloresAreas: {
    "Directiva": "azul",
    "Vinculación con empresas": "verde",
    "Marketing y RRSS": "rosado",
    "Eventos": "naranjo",
    "Finanzas": "amarillo",
    "I+D": "morado",
  },
};
