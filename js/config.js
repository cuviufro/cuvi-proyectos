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

  // Áreas / coordinaciones. Puedes cambiarlas cuando quieras.
  areas: [
    "Directiva",
    "Vinculación con empresas",
    "Marketing y RRSS",
    "Eventos",
    "Finanzas",
    "I+D",
  ],
};
