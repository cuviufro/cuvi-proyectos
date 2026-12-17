// Proyectos reales de CUVI tal como estaban en Notion («Proyectos y tareas»).
// Se usan en el modo demo. Para cargarlos en Supabase está
// supabase/03_datos_notion.sql (mismos datos) y, para las tareas,
// la sección «Importar» de la página (CSV exportado desde Notion).

export const PROYECTOS_NOTION = [
  {
    nombre: "Taller “Técnicas de Negociación”", icono: "🤝", estado: "Terminado",
    fecha_inicio: "2026-04-13", fecha_fin: "2026-04-30",
    notion: "https://www.notion.so/34f8f3435ced80ea8436d38457e2e580", tareasNotion: 7,
  },
  {
    nombre: "Congreso CEGID", icono: "🎤", estado: "Terminado",
    fecha_inicio: "2026-04-13", fecha_fin: "2026-09-30",
    notion: "https://www.notion.so/34f8f3435ced8026b57dd1dabc27d4c7", tareasNotion: 121,
  },
  {
    nombre: "Bolsa de Prácticas", icono: "💼", estado: "En pausa",
    notion: "https://www.notion.so/34f8f3435ced80439492dff63e8436b8", tareasNotion: 1,
  },
  {
    nombre: "Visitas Industriales", icono: "🏭", estado: "En curso",
    notion: "https://www.notion.so/3568f3435ced80abacfaeb37ebf3e578", tareasNotion: 1,
  },
  {
    nombre: "Actividad de convivencia", icono: "🎉", estado: "Planificación",
    notion: "https://www.notion.so/3668f3435ced80a4bce2feb15c8bc069", tareasNotion: 1,
  },
  {
    nombre: "Hackaton Industrial", icono: "💡", estado: "En pausa",
    notion: "https://www.notion.so/3568f3435ced804c9910e6e87552bd59", tareasNotion: 4,
  },
  {
    nombre: "Agrupación CUVI", icono: "🏛️", estado: "Terminado",
    notion: "https://www.notion.so/3798f3435ced80239896ef1a83204eae", tareasNotion: 12,
  },
  {
    nombre: "Reuniones", icono: "🗓️", estado: "Planificación",
    notion: "https://www.notion.so/37a8f3435ced801291ecef11112e9060", tareasNotion: 1,
  },
];

export const descripcionNotion = (p) =>
  `Proyecto traído desde Notion (${p.tareasNotion} tarea${p.tareasNotion === 1 ? "" : "s"} allá). Página original: ${p.notion}`;
