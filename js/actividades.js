// =====================================================================
//  Galería de actividades del sitio público.
//
//  Para agregar una actividad:
//   1. Sube las fotos a img/actividades/<carpeta>/ en tres tamaños:
//      <nombre>-l.webp (1280 px), <nombre>-m.webp (800 px) y <nombre>-s.webp (400 px).
//      (Claude puede prepararlas: solo envíale las fotos.)
//   2. Agrega un bloque como el de abajo. La primera actividad de la lista
//      es la que se muestra primero.
//
//  Privacidad: publica solo fotos de personas que estén de acuerdo en
//  aparecer, y nunca escribas nombres de personas en los textos.
// =====================================================================

export const ACTIVIDADES = [
  {
    id: "enap-covisa-2026",
    titulo: "Visita industrial a ENAP y COVISA",
    tipo: "Visita industrial",
    fecha: "2026-11-24",
    lugar: "Viña del Mar · Región de Valparaíso",
    proyecto: "Visitas Industriales", // nombre del proyecto en la Intranet (opcional)
    resumen: "Recorrimos las plantas de COVISA y ENAP para ver en terreno los procesos, la seguridad y la gestión que estudiamos en clases, y conocimos un humedal de la zona junto a ENAP.",
    carpeta: "img/actividades/enap-covisa-2026/",
    fotos: [
      { archivo: "covisa-fachada", titulo: "Llegada a COVISA",
        alt: "Estudiantes con casco y chaleco reflectante frente al edificio azul de COVISA" },
      { archivo: "covisa-planta", titulo: "Dentro de la planta",
        alt: "Grupo de estudiantes con equipo de seguridad dentro de una planta industrial, junto a carretes de cable" },
      { archivo: "covisa-proceso", titulo: "La ingeniería en terreno",
        alt: "Un trabajador señala una máquina de cableado mientras estudiantes con casco escuchan" },
      { archivo: "enap-grupo", titulo: "Visita a ENAP",
        alt: "Estudiantes con casco y chaleco reflectante junto al letrero de ENAP" },
      { archivo: "enap-equipo", titulo: "Parte del equipo en ENAP",
        alt: "Estudiantes con casco y chaleco reflectante sonríen junto al letrero de ENAP" },
      { archivo: "charla-1", titulo: "Charla en ENAP",
        alt: "Estudiantes con chaleco reflectante escuchan una presentación en una sala de reuniones de ENAP" },
      { archivo: "charla-2", titulo: "Preguntas e intercambio",
        alt: "Estudiantes sentados alrededor de una mesa miran una presentación en pantalla en ENAP" },
      { archivo: "pausa-aire-libre", titulo: "Visita a un humedal",
        alt: "El equipo posa en una pasarela de madera frente a un humedal costero" },
    ],
  },
];
