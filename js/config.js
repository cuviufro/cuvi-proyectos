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

  sigla: "CUVI",
  nombreCompleto: "Capítulo Universitario de Vinculación Industrial",

  // Identidad visual. Colores de la agrupación (formato #rrggbb):
  //  - negro: barra lateral, botones y textos principales.
  //  - dorado: color de acento (el óvalo arena de los banners).
  //  - celeste: fondos suaves (el cielo de los banners).
  //  - logo: déjalo vacío para usar el isotipo de CUVI en vector, o pon la
  //    ruta de una imagen del repositorio, por ejemplo "img/logo.png".
  logo: "",
  marca: {
    negro: "#141414",
    dorado: "#dfc58c",
    celeste: "#cbe5f1",
  },
  mision: "Somos una agrupación universitaria respaldada por el Colegio de Ingenieros de Chile y CONDEFI, dedicada a potenciar la transición profesional de los estudiantes de los últimos años de Ingeniería Civil Industrial de la UFRO.",
  vision: "Consolidarnos a nivel nacional como el modelo referente de vinculación temprana entre la academia y la industria, siendo la plataforma preferida por las empresas para conectar con el talento de vanguardia que está pronto a salir de Ingeniería Civil Industrial.",

  // Áreas / coordinaciones. Puedes cambiarlas cuando quieras.
  areas: [
    "Directiva",
    "Vinculación con empresas",
    "Marketing y RRSS",
    "Eventos",
    "Finanzas",
    "I+D",
  ],

  // Color de la etiqueta de cada área (gris, cafe, naranjo, amarillo, verde,
  // azul, morado, rosado o rojo). Las que no estén aquí quedan en gris.
  coloresAreas: {
    "Directiva": "gris",
    "Vinculación con empresas": "azul",
    "Marketing y RRSS": "amarillo",
    "Eventos": "amarillo",
    "Finanzas": "cafe",
    "I+D": "azul",
  },
};
