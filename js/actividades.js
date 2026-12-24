// =====================================================================
//  Actividades y galerías de fotos de los proyectos del sitio público.
//
//  Cada actividad es un panel en «Nuestros proyectos». `proyecto` es el
//  nombre del proyecto en la Intranet al que pertenece: el panel aparece
//  solo si ese proyecto está publicado. Un proyecto puede tener varias
//  actividades (por ejemplo, «Visitas Industriales») y cada una se muestra
//  por separado. El orden de esta lista es el orden de los paneles; el
//  primero aparece abierto.
//
//  Para agregar fotos:
//   1. Súbelas a img/actividades/<carpeta>/ en tres tamaños:
//      <nombre>-l.webp (1280 px), <nombre>-m.webp (800 px) y <nombre>-s.webp (400 px).
//      (Claude puede prepararlas: solo envíale las fotos.)
//   2. Completa `carpeta` y `fotos`. Si una foto no es 4:3, indica su `forma`
//      (ancho dividido por alto; por ejemplo, 0.75 si es vertical). Sin fotos, el panel se muestra sin galería.
//
//  Opcionales: estado ("Terminado", "En curso"...), subtitulo, fecha,
//  fechaFin, lugar, destacados, corto y breve (nombre y frase
//  para el panel), portada (archivo de la foto del panel) y encuadre.
//
//  Privacidad: publica solo fotos de personas que estén de acuerdo en
//  aparecer, y nunca escribas nombres de personas en los textos.
// =====================================================================

export const ACTIVIDADES = [
  {
    id: "enap-covisa-2026",
    titulo: "Visita industrial a ENAP y COVISA",
    corto: "ENAP y COVISA",
    breve: "Procesos, seguridad y gestión vistos en terreno, en ambas plantas.",
    portada: "enap-grupo",
    tipo: "Visita industrial",
    estado: "Terminado",
    fecha: "2026-11-24",
    lugar: "Viña del Mar · Región de Valparaíso",
    proyecto: "Visitas Industriales",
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
      { archivo: "enap-equipo", titulo: "Parte del equipo en ENAP", forma: 1.94,
        alt: "Estudiantes con casco y chaleco reflectante sonríen junto al letrero de ENAP" },
      { archivo: "charla-1", titulo: "Charla en ENAP",
        alt: "Estudiantes con chaleco reflectante escuchan una presentación en una sala de reuniones de ENAP" },
      { archivo: "charla-2", titulo: "Preguntas e intercambio",
        alt: "Estudiantes sentados alrededor de una mesa miran una presentación en pantalla en ENAP" },
      { archivo: "pausa-aire-libre", titulo: "Visita a un humedal", forma: 0.75,
        alt: "El equipo posa en una pasarela de madera frente a un humedal costero" },
    ],
  },
  {
    id: "cegid-2026",
    titulo: "CEGID 2026",
    destacada: true, // se muestra en la portada
    breve: "Congreso de Enlace, Gestión de Industrias y Desarrollo, con más de 120 asistentes.",
    subtitulo: "Congreso de Enlace, Gestión de Industrias y Desarrollo",
    tipo: "Congreso",
    estado: "Terminado",
    fecha: "2026-10-21",
    fechaFin: "2026-10-23", // opcional, para actividades de varios días
    lugar: "Universidad de La Frontera · Temuco",
    proyecto: "Congreso CEGID",
    resumen: "Nuestra actividad más grande: tres días de charlas, conversatorios, ponencias estudiantiles y talleres, que cerraron con visitas industriales organizadas por el equipo.",
    destacados: ["Más de 120 asistentes", "4 expositores de alto nivel"],
    carpeta: "img/actividades/cegid-2026/",
    fotos: [
      { archivo: "asistentes", titulo: "Más de 120 asistentes", forma: 1.5,
        alt: "Foto grupal de los asistentes del congreso en las escaleras de la Aula Magna de la UFRO" },
      { archivo: "inauguracion", titulo: "Inauguración", forma: 1.5,
        alt: "Autoridades y asistentes de pie en el auditorio durante la ceremonia de inauguración" },
      { archivo: "charla-magistral", titulo: "Charlas de alto nivel", forma: 1.5,
        alt: "Un expositor habla con micrófono en el escenario, junto a la bandera de la Universidad de La Frontera" },
      { archivo: "walmart-chile", titulo: "Cadena de suministro en Walmart Chile", forma: 1.5,
        alt: "Una expositora presenta la estrategia de cadena de suministro de Walmart Chile frente a una pantalla" },
      { archivo: "expositor", titulo: "Experiencias desde la industria", forma: 1.5,
        alt: "Un expositor sonríe en el escenario mientras presenta" },
      { archivo: "conversatorio", titulo: "Conversatorio", forma: 1.5,
        alt: "Un expositor conversa con estudiantes sentados en semicírculo" },
      { archivo: "realidad-virtual", titulo: "Taller de realidad virtual", forma: 1.5,
        alt: "Un estudiante usa lentes de realidad virtual y controles durante un taller" },
      { archivo: "ponencia-estudiantil", titulo: "Ponencias estudiantiles", forma: 1.5,
        alt: "Un estudiante presenta su trabajo desde un podio de madera" },
      { archivo: "ponencia-gestion-hidrica", titulo: "Gestión hídrica industrial", forma: 1.5,
        alt: "Una estudiante presenta un trabajo sobre dashboards para la gestión hídrica industrial" },
      { archivo: "reconocimiento", titulo: "Reconocimiento a los expositores", forma: 1.5,
        alt: "Un integrante de CUVI entrega un certificado y un reconocimiento a un expositor en el escenario" },
      { archivo: "invitado", titulo: "Invitados del congreso", forma: 1.5,
        alt: "Un integrante de CUVI junto a un invitado frente al pendón del CEGID 2026" },
    ],
  },
  {
    id: "visitas-cruzadas",
    titulo: "Visitas industriales cruzadas",
    corto: "Kunstmann, ASMAR y CCU",
    breve: "Junto a capítulos de otras universidades, con networking en la UACh.",
    portada: "huascar-muelle",
    subtitulo: "Kunstmann, ASMAR y CCU",
    tipo: "Visita industrial",
    estado: "Terminado",
    proyecto: "Visitas Industriales",
    resumen: "Visitas organizadas junto a capítulos de otras universidades: recorrimos Kunstmann, ASMAR y CCU, y compartimos una jornada de networking en la UACh.",
    destacados: ["Capítulos de UFRO, UCT, UBB y UACh", "3 empresas visitadas"],
    carpeta: "img/actividades/visitas-cruzadas/",
    fotos: [
      { archivo: "asmar-entrada", titulo: "Visita a ASMAR", forma: 1.78,
        alt: "Estudiantes con chaleco reflectante posan bajo el pórtico de entrada de ASMAR" },
      { archivo: "huascar-muelle", titulo: "Frente al Huáscar",
        alt: "Grupo en un muelle de madera en Talcahuano, con el Huáscar al fondo" },
      { archivo: "equipo-a-bordo", titulo: "A bordo del Huáscar, en Talcahuano", forma: 0.75,
        alt: "Cinco integrantes del equipo en la cubierta del Huáscar, en Talcahuano, junto a la bandera de Chile" },
      { archivo: "ccu-grupo", titulo: "Visita a CCU",
        alt: "Estudiantes con casco y chaleco reflectante frente a los estanques de la planta de CCU" },
      { archivo: "planta-estanques", titulo: "El equipo en CCU", forma: 0.75,
        alt: "Cuatro estudiantes con casco y chaleco reflectante frente a grandes estanques metálicos en la planta de CCU" },
      { archivo: "universidad-austral", titulo: "Networking en la UACh",
        alt: "Estudiantes en un jardín de la Universidad Austral de Chile sostienen dos papelógrafos con notas de colores en forma de corazón" },
      { archivo: "grupo-junto-al-rio", titulo: "Visita a Kunstmann",
        alt: "Grupo de estudiantes posa en una terraza de madera junto a un río, durante la visita a Kunstmann" },
    ],
  },
  {
    id: "latam-santiago",
    titulo: "Visita industrial a LATAM",
    corto: "LATAM",
    breve: "El hangar, un motor, la cabina de mando y el interior de un avión.",
    portada: "cola-avion",
    tipo: "Visita industrial",
    estado: "Terminado",
    lugar: "Santiago",
    proyecto: "Visitas Industriales",
    resumen: "Visita a LATAM, en Santiago, para conocer de cerca cómo trabaja la industria aérea: el hangar, un motor, la cabina de mando y el interior de un avión.",
    carpeta: "img/actividades/latam-santiago/",
    encuadre: "center 62%", // parte visible de la foto de portada en el panel
    fotos: [
      { archivo: "hangar", titulo: "Frente al hangar de LATAM",
        alt: "Grupo con gorro de LATAM y chaleco naranja frente a un gran hangar con el letrero de LATAM" },
      { archivo: "cola-avion", titulo: "Llegada a LATAM", forma: 0.75,
        alt: "Estudiantes junto a la cola de un avión con los colores de LATAM" },
      { archivo: "turbina", titulo: "Un motor de avión de cerca", forma: 0.75,
        alt: "Grupo con chaleco naranja delante de un gran motor de avión en exhibición" },
      { archivo: "cabina", titulo: "En la cabina de mando",
        alt: "Un estudiante con chaleco naranja sentado en la cabina de mando de un avión" },
      { archivo: "interior-avion", titulo: "Dentro del avión", forma: 0.75,
        alt: "Estudiantes con gorro de LATAM y chaleco naranja sonríen sentados dentro de un avión" },
    ],
  },
];
