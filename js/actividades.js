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
    resumen: "Una jornada en terreno para conocer de cerca dos industrias clave del país: la fabricación de conductores eléctricos en COVISA y la operación de la Empresa Nacional del Petróleo (ENAP). Recorrimos las plantas, conversamos con sus profesionales y vimos en acción los procesos, la seguridad y la gestión que estudiamos en clases. Además, ENAP nos llevó a conocer un humedal de la zona para mostrarnos la importancia de proteger estos ecosistemas.",
    carpeta: "img/actividades/enap-covisa-2026/",
    fotos: [
      { archivo: "covisa-fachada", titulo: "Llegada a COVISA",
        texto: "El equipo frente a la planta de COVISA Conductores Eléctricos, listo para comenzar el recorrido.",
        alt: "Estudiantes con casco y chaleco reflectante frente al edificio azul de COVISA" },
      { archivo: "covisa-planta", titulo: "Dentro de la planta",
        texto: "Recorrido por la nave de producción, entre carretes de cable y líneas de fabricación.",
        alt: "Grupo de estudiantes con equipo de seguridad dentro de una planta industrial, junto a carretes de cable" },
      { archivo: "covisa-proceso", titulo: "La ingeniería en terreno",
        texto: "Un especialista explica paso a paso el proceso de cableado del cobre.",
        alt: "Un trabajador señala una máquina de cableado mientras estudiantes con casco escuchan" },
      { archivo: "enap-grupo", titulo: "Visita a ENAP",
        texto: "El equipo en la Empresa Nacional del Petróleo, una de las industrias más importantes de Chile.",
        alt: "Estudiantes con casco y chaleco reflectante junto al letrero de ENAP" },
      { archivo: "enap-equipo", titulo: "Parte del equipo en ENAP",
        texto: "Recuerdos de una jornada que acercó la sala de clases a la industria.",
        alt: "Estudiantes con casco y chaleco reflectante sonríen junto al letrero de ENAP" },
      { archivo: "charla-1", titulo: "Charla en ENAP",
        texto: "Profesionales de ENAP nos presentan la operación, la seguridad y la gestión de la empresa.",
        alt: "Estudiantes con chaleco reflectante escuchan una presentación en una sala de reuniones de ENAP" },
      { archivo: "charla-2", titulo: "Preguntas e intercambio",
        texto: "Un espacio para resolver dudas sobre el día a día de la ingeniería en la industria energética.",
        alt: "Estudiantes sentados alrededor de una mesa miran una presentación en pantalla en ENAP" },
      { archivo: "pausa-aire-libre", titulo: "Visita a un humedal",
        texto: "ENAP nos llevó a un humedal público de la zona, donde conocimos la importancia de estos ecosistemas.",
        alt: "El equipo posa en una pasarela de madera frente a un humedal costero" },
    ],
  },
];
