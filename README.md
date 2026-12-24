# CUVI UFRO · Sitio web e Intranet

Dos partes en un mismo sitio:

- **Sitio público** (`index.html`): la página de la agrupación para cualquier visitante, con portada, misión y visión, proyectos, equipo, coordinaciones, patrocinadores (FICA UFRO, Colegio de Ingenieros de Chile, CONDEFI, DDE UFRO) y contacto. Todo se edita desde la Intranet, sin tocar código.
- **Intranet** (`intranet.html`, botón «Intranet» del sitio): solo para integrantes, con los proyectos y tareas del equipo, con apariencia tipo Notion:

- **Tareas** con estado, responsable, fecha límite, prioridad, proyecto, coordinación, descripción y comentarios.
- Vistas de **tablero** (arrastrar y soltar), **tabla** (ordenar por columna y editar directo) y **calendario** (arrastrar a otro día).
- **Filtros** por responsable, estado, prioridad, coordinación, proyecto y fecha; buscador; «Mis tareas»; «Ocultar hechas».
- **Proyectos** con avance (%), responsable, fechas y sus propias tareas.
- **Tiempo real**: lo que cambia una persona aparece al instante en la pantalla de todas, y se ve quién está conectado.
- **Correos automáticos** al responsable cuando le asignan una tarea o proyecto, cuando cambia su estado, fecha o prioridad, cuando comentan su tarea, el día antes del plazo y si se venció. Quien lidera un proyecto recibe un aviso cuando se termina una tarea.
- Acceso solo para **miembros** autorizados por un administrador. Modo claro y oscuro. Funciona en el celular.
- **Sitio web** (solo administradores): textos, qué proyectos e integrantes se muestran al público, patrocinadores y contacto.

Todo es gratis: la página vive en **GitHub Pages** y los datos en **Supabase** (plan gratuito).

> **Modo demo.** Mientras `js/config.js` no tenga los datos de Supabase, la página funciona con datos de ejemplo guardados solo en tu navegador. Sirve para probarla: abre dos pestañas y verás los cambios en tiempo real.

---

## Puesta en marcha (una sola vez, ~30 minutos)

### 1. Publicar la página en GitHub Pages

1. En GitHub, en este repositorio: **Settings → Pages**.
2. En «Build and deployment», elige **Source: Deploy from a branch**, rama **main** y carpeta **/ (root)**. Guarda.
3. En 1–2 minutos la página queda en `https://cuviufro.github.io/cuvi-proyectos/` (en modo demo hasta el paso 4).

### 2. Crear la base de datos en Supabase

1. Entra a <https://supabase.com> y crea una cuenta (puedes usar la cuenta de GitHub de CUVI).
2. **New project**: nombre `cuvi-proyectos`, región **South America (São Paulo)**, inventa una contraseña de base de datos y guárdala.
3. Cuando el proyecto esté listo, ve a **SQL Editor → New query**.
4. Abre el archivo [`supabase/01_esquema.sql`](supabase/01_esquema.sql), cópialo entero y pégalo.
5. **Al final del archivo**, cambia `CORREO_DE_CUVI@ejemplo.com` por el **correo de la cuenta de CUVI**: esa cuenta será el primer administrador. Escríbelo solo ahí, en el SQL Editor de Supabase; no lo guardes en el repositorio (es público).
   El mismo archivo crea las 12 coordinaciones de CUVI (General, Proyectos, Actividades, … Vinculación con el Medio).
6. Pulsa **Run**. Debe decir «Success». (Se puede volver a ejecutar sin perder datos.)

### 3. Configurar el inicio de sesión

1. **Authentication → URL Configuration**:
   - **Site URL**: `https://cuviufro.github.io/cuvi-proyectos/`
   - **Redirect URLs**: agrega esa misma dirección.
2. **Authentication → Sign In / Providers → Email**: debe estar activado, con **Confirm email activado**.
   > Importante: no desactives «Confirm email». El acceso se da por correo, así que confirmarlo evita que alguien se registre con el correo de otra persona.
3. **Recomendado — Authentication → Emails → SMTP Settings**: el correo que trae Supabase por defecto solo envía unos pocos mensajes por hora (confirmaciones y recuperación de contraseña). Activa **Custom SMTP** con la misma cuenta de Gmail del paso 5:
   - Host `smtp.gmail.com`, puerto `465`, usuario = el correo de Gmail, contraseña = la contraseña de aplicación del paso 5.
   - Sender email = ese mismo correo; sender name = `CUVI UFRO`.

### 4. Conectar la página con Supabase

1. En Supabase: **Project Settings → API Keys** (o **Data API**). Copia:
   - la **Project URL** (algo como `https://abcdxyz.supabase.co`), y
   - la clave **anon public** o **publishable** (empieza con `eyJ…` o `sb_publishable_…`).
   > Estas dos son públicas y pueden quedar en GitHub. **Nunca** uses la clave `service_role` / `secret` en la página.
2. En GitHub, abre [`js/config.js`](js/config.js) → ícono del lápiz (Edit) → pega los dos valores entre las comillas → **Commit changes**.
3. Espera 1–2 minutos y abre la página. Pulsa **Crear cuenta** con el correo que pusiste en el paso 2.5, confirma el correo que te llega e ingresa.

### 5. Correos automáticos

**a) Cuenta que envía (Gmail).** Recomendado: crea un Gmail **solo para enviar avisos** (por ejemplo `avisos.cuvi…@gmail.com`), con la verificación en 2 pasos en el celular de una persona responsable. Nadie más necesita entrar a esa cuenta, y así no se complica la cuenta principal que comparte el equipo. Las respuestas pueden llegar al correo principal con `MAIL_REPLY_TO`.

1. En <https://myaccount.google.com/security> activa la **Verificación en 2 pasos**.
2. Entra a <https://myaccount.google.com/apppasswords>, crea una contraseña con el nombre `CUVI` y copia las 16 letras.

**b) Crear la función que envía.** En Supabase:

1. **Edge Functions → Deploy a new function → Via Editor**.
2. Nombre: `enviar-correos` (exacto).
3. Borra el ejemplo y pega todo el archivo [`supabase/functions/enviar-correos/index.ts`](supabase/functions/enviar-correos/index.ts). Pulsa **Deploy**.
4. En la función, abre **Details** (o Settings) y **desactiva «Verify JWT» / «Enforce JWT verification»**. Guarda. (La función se protege con su propia clave, `CRON_SECRET`.)

**c) Guardar los secretos.** **Edge Functions → Secrets** (o Project Settings → Edge Functions), agrega:

| Nombre | Valor |
|---|---|
| `CRON_SECRET` | una clave larga que inventes (ej. 30 letras y números al azar) |
| `GMAIL_USER` | el correo de Gmail que envía |
| `GMAIL_APP_PASSWORD` | la contraseña de aplicación de 16 letras |
| `APP_URL` | `https://cuviufro.github.io/cuvi-proyectos/` |
| `MAIL_FROM_NAME` | (opcional) `CUVI UFRO` |
| `MAIL_REPLY_TO` | (opcional) correo donde llegan las respuestas, p. ej. el principal de CUVI |

**d) Programar el envío.** Abre [`supabase/02_correos.sql`](supabase/02_correos.sql) en el **SQL Editor**, reemplaza `TU-PROYECTO` (lo que va antes de `.supabase.co` en tu Project URL) y `TU-CLAVE-SECRETA` (el mismo `CRON_SECRET`) y pulsa **Run**.
Si aparece un error sobre `pg_cron` o `pg_net`, actívalas en **Database → Extensions** y vuelve a ejecutarlo.

**Probar:** crea una tarea y asígnasela a otra persona. En menos de un minuto le llega el correo. Como administrador, en la sección **Correos** de la página ves cada envío y, si hubo un error, el motivo.

### 6. Invitar al equipo

1. Entra a la página con la cuenta de CUVI (pulsa **Crear cuenta** con el correo de CUVI la primera vez). En **Miembros → Agregar miembro** escribe nombre, correo, coordinación y rol de cada persona. Para hacer pruebas, agrega primero tu propio correo y entra con tu cuenta.
2. Comparte el enlace de la página. Cada persona pulsa **Crear cuenta** con **ese mismo correo**, lo confirma y entra.
3. Los **administradores** pueden agregar o desactivar miembros, ver el registro de correos y eliminar cualquier tarea o proyecto. Los **miembros** crean y editan tareas y proyectos, y eliminan solo lo que ellos crearon.

### 7. Traer los datos de Notion

1. **Proyectos:** abre [`supabase/03_datos_notion.sql`](supabase/03_datos_notion.sql) en el **SQL Editor** y pulsa **Run**. Carga los 8 proyectos reales de CUVI que había en Notion (Congreso CEGID, Visitas Industriales, Hackaton Industrial, etc.) con su estado y fechas. Luego, en la página, asigna responsable y coordinación a cada uno.
2. **Personas:** agrega a los coordinadores en **Miembros** (paso 6) *antes* de importar tareas, con el mismo nombre que tienen en Notion, para que las tareas queden asignadas.
3. **Tareas:** en Notion abre la base de datos de tareas → **••• → Exportar → Markdown y CSV**. Descomprime el .zip. En la página entra a **Importar de Notion** (solo administradores), elige el `.csv` (si hay dos, el que termina en `_all.csv`), revisa la vista previa y pulsa **Importar**.
   - Reconoce columnas en español o inglés (Nombre/Estado/Responsable/Fecha de vencimiento/Proyecto/Prioridad…) y puedes corregir cuál columna va a cada campo.
   - Convierte estados como «Sin empezar», «Por revisar» o «Listo», y fechas como «April 13, 2026» o «13/04/2026».
   - Las tareas repetidas (mismo título y proyecto) se omiten, así que puedes repetir la importación sin duplicar.
   - **Lo importado no envía correos.** Los avisos empiezan con los cambios que se hagan después.

---

### 8. Activar el sitio público

1. En Supabase, **SQL Editor → New query**: pega [`supabase/04_sitio_publico.sql`](supabase/04_sitio_publico.sql) y pulsa **Run**. Crea los textos del sitio, los 3 patrocinadores y los campos para publicar proyectos e integrantes. Se puede volver a ejecutar sin perder nada.
2. En la Intranet (como administrador) entra a **Sitio web**:
   - **Textos:** lema, presentación, misión, visión, correo de contacto, Instagram, LinkedIn y ubicación.
   - **Proyectos:** activa los que quieres mostrar y escribe un resumen corto para el público. Por defecto ninguno es público.
   - **Integrantes:** activa a quienes aparecen en «Nuestro equipo» y escribe su cargo. Se publica nombre, cargo, coordinación y, si los agregas, LinkedIn y foto. **El correo nunca se muestra.**
   - **Patrocinadores:** nombre, sigla, descripción, sitio web y logo. Para el logo, sube la imagen a la carpeta `img/` del repositorio (por ejemplo `img/patrocinadores/fica.png`) y escribe esa ruta, o pega un enlace `https://…` a la imagen.
3. Abre la página principal y revisa. Los cambios se ven al recargar.
4. **Galerías de los proyectos:** los textos están en [`js/actividades.js`](js/actividades.js) y las fotos en `img/actividades/`. Cada actividad es un panel en «Nuestros proyectos» y aparece solo si su `proyecto` está publicado. Por eso «Visitas Industriales» se muestra separado en varias visitas. Para sumar fotos, envíaselas a Claude o sigue las instrucciones al inicio de ese archivo. **Publica solo fotos de personas que aceptaron aparecer.**

Seguridad: los visitantes no pueden leer las tablas. Solo llaman a la función `sitio_publico()`, que entrega únicamente lo marcado como público. Solo un administrador puede publicar o despublicar.

Direcciones:
- Sitio público: `https://cuviufro.github.io/cuvi-proyectos/`
- Intranet: `https://cuviufro.github.io/cuvi-proyectos/intranet.html`

Los enlaces de los correos y de confirmación de cuenta que llegan a la dirección principal se redirigen solos a la Intranet, así que no hace falta cambiar nada en Supabase. (Opcional: en **Authentication → URL Configuration → Redirect URLs** agrega también la dirección de la Intranet.)

### 9. Seguridad y privacidad

**a) Ejecuta [`supabase/05_seguridad.sql`](supabase/05_seguridad.sql)** en **SQL Editor → New query → Run**. Hace lo siguiente:

- cierra funciones internas que se podían llamar sin iniciar sesión;
- pone límites de tamaño y de formato a los datos: los enlaces solo pueden ser `https://…` o `img/…`, y los correos deben ser válidos;
- impide dejar el sistema sin administradores;
- crea un **registro de auditoría** de cambios en integrantes, coordinaciones, sitio, patrocinadores, publicación de proyectos y tareas borradas;
- borra solo los datos antiguos: correos enviados después de 90 días y auditoría después de 1 año.

Se puede volver a ejecutar sin perder datos. Para revisar la auditoría:

```sql
select ocurrio_at, actor_email, tabla, accion, cambios from auditoria order by id desc limit 50;
```

**b) Vuelve a desplegar la función de correos.** Ahora acepta solo POST y compara la clave en tiempo constante. En **Edge Functions → enviar-correos → Code**, pega el nuevo [`index.ts`](supabase/functions/enviar-correos/index.ts) y pulsa **Deploy**. Deja «Verify JWT» desactivado.

**c) En Supabase → Authentication:**

| Dónde | Qué poner |
|---|---|
| Sign In / Providers → Email | **Confirm email** activado (ya lo está) y **Secure email change** activado. |
| Sign In / Providers → Email → Password | **Minimum password length: 8**; Password requirements: **Letters and digits**. |
| Rate Limits | Deja los valores por defecto o bájalos. Frenan los intentos masivos de contraseña. |
| Attack Protection (opcional) | **CAPTCHA** con Cloudflare Turnstile si aparecen registros falsos. Si lo activas, avísame: la página necesita un pequeño cambio. |

**d) En GitHub (repositorio → Settings):**

- **Pages → Enforce HTTPS** activado.
- **Security → Private vulnerability reporting → Enable**. Así funciona el enlace de [`SECURITY.md`](SECURITY.md) y de `/.well-known/security.txt`.
- **Security → Secret scanning** y **Push protection** activados (gratis en repos públicos).
- **Collaborators:** solo las personas que realmente editan el código. Con **verificación en 2 pasos** en la cuenta de GitHub de CUVI.

**e) Buenas prácticas que quedan incorporadas en la página:**

- **Política de seguridad de contenido (CSP)** en todas las páginas:
  - solo se ejecuta código del propio sitio, sin scripts ni estilos en línea;
  - solo se conecta a tu proyecto de Supabase.
  - **Si cambias de proyecto Supabase**, actualiza su dirección en la línea `Content-Security-Policy` de `index.html`, `intranet.html`, `privacidad.html` y `404.html`.
- **Anti-clickjacking:** la página no se deja mostrar dentro de un iframe de otro sitio (`js/proteccion.js`).
- **Referrer-Policy** estricta y enlaces externos con `noopener noreferrer`.
- **Contraseñas:** al menos 8 caracteres, con letras y números, revisadas en la página (y en Supabase si haces el paso c).
- **Privacidad:**
  - [`privacidad.html`](privacidad.html) sigue la Ley 19.628, modificada por la Ley 21.719;
  - al crear una cuenta hay que aceptar esa política;
  - sin cookies ni analítica;
  - tipografías propias, sin Google Fonts.
- **Página 404 personalizada** (`404.html`). Dentro de la Intranet, una vista «no encontrada» para direcciones que no existen.
- `robots.txt` y `sitemap.xml`: la Intranet no se indexa en buscadores.

> **Revisa y completa** `privacidad.html`: el correo de contacto se toma de la sección Contacto del sitio, así que publícalo en **Sitio web → Textos**. Esta política es una base razonable, pero no reemplaza una revisión jurídica.

**Límites de GitHub Pages:**

- No permite enviar cabeceras HTTP propias: HSTS, `X-Frame-Options`, `frame-ancestors`, `Permissions-Policy`.
- Por eso la CSP va como etiqueta `<meta>` y el anti-clickjacking va en JavaScript.
- Si algún día necesitan cabeceras reales, pueden poner Cloudflare (gratis) delante de un dominio propio.
- `robots.txt` y `security.txt` solo tienen efecto completo en la raíz de un dominio propio.

**Rutina recomendada:**

- **Cambia `CRON_SECRET`** de vez en cuando, y siempre si se filtró. Se cambia en **Edge Functions → Secrets** y en `02_correos.sql`, y luego vuelves a ejecutar ese SQL.
- **Desactiva en Miembros** a quien deja la agrupación (no lo borres: queda el historial).
- **Respaldo:** cada semestre, exporta las tablas desde **Table Editor → Export to CSV**. El plan gratuito no incluye respaldos descargables.
- Si una cuenta se ve comprometida: desactiva a esa persona en Miembros, cambia su contraseña desde **Authentication → Users** y revisa `auditoria`.

## Uso diario

- **N**: nueva tarea · **/**: buscar · **Esc**: cerrar el panel.
- Haz clic en una tarea para abrir su panel: cambia cualquier propiedad, escribe la descripción (se guarda sola) y comenta.
- Arrastra tarjetas entre columnas para cambiar su estado (o lo que elegiste en «Agrupar»), y en el calendario para cambiar la fecha.
- Los filtros y la vista elegida se recuerdan en cada navegador.
- El punto verde arriba a la derecha indica que estás conectado en tiempo real; al lado aparecen las personas que tienen la página abierta.

Las **coordinaciones** se editan en la página: **Miembros → Coordinaciones**. Un administrador puede agregarlas, cambiarles el nombre o el color, ordenarlas y eliminarlas. Si cambias un nombre, se actualiza solo en todas las personas, proyectos y tareas; si eliminas una, esas quedan «Sin coordinación». La lista de `areas` en `js/config.js` solo se usa en el modo demo.

### Identidad visual

La página usa la identidad de CUVI: el isotipo (red de nodos) en vector, negro, dorado arena y celeste, y las tipografías Roboto y Montserrat (licencia libre OFL, incluidas en `fonts/`). En `js/config.js` puedes ajustar sin tocar código:

- `marca.negro`, `marca.dorado` y `marca.celeste`.
- `logo`: déjalo vacío para usar el isotipo en vector (`img/cuvi-isotipo.svg`), o pon la ruta de otra imagen del repositorio.
- `mision` y `vision`: la misión aparece en la pantalla de ingreso.

## Límites del plan gratuito

- **Supabase** pausa el proyecto si pasa **una semana sin uso**. Se reactiva desde el panel de Supabase con un clic y no se pierde nada. Con uso semanal normal no ocurre.
- Base de datos de 500 MB: alcanza para cientos de miles de tareas. Esta página no guarda archivos adjuntos.
- **Gmail** permite enviar unos 500 correos al día desde una cuenta normal.

## Solución de problemas

| Problema | Qué hacer |
|---|---|
| «Tu cuenta aún no tiene acceso» | Un administrador debe agregar ese correo exacto en **Miembros**. |
| No llega el correo de confirmación | Revisa spam. Si se registraron varias personas seguidas, configura el SMTP del paso 3.3. |
| «No se pudo cargar la información» | Revisa que ejecutaste `01_esquema.sql` y que `js/config.js` tiene la URL y la clave correctas. |
| Los correos no salen | En **Correos** mira el motivo del error. Revisa los secretos del paso 5c, que «Verify JWT» esté desactivado y que `02_correos.sql` tenga tu proyecto y tu clave. En Supabase: **Edge Functions → enviar-correos → Logs**. |
| Los correos quedan «pendiente» | El cron no está llamando a la función: vuelve a ejecutar `02_correos.sql` y revisa `select * from cron.job_run_details order by start_time desc limit 5;` |

## Estructura

```
index.html                 sitio público
intranet.html              intranet (proyectos y tareas)
privacidad.html            política de privacidad
404.html                   página de error personalizada
SECURITY.md                cómo reportar vulnerabilidades
robots.txt, sitemap.xml    indicaciones para buscadores
.well-known/security.txt   contacto de seguridad (RFC 9116)
css/sitio.css              estilos del sitio público
css/estilos.css            estilos de la intranet (claro y oscuro)
js/sitio.js                sitio público
js/particulas.js           logo de la portada en partículas (fondo animado)
js/actividades.js          galería de actividades (fotos y textos)
js/carrusel.js             carrusel de fotos y visor ampliado
js/sitio-admin.js          intranet → «Sitio web»
js/config.js               ← lo único que hay que editar
js/app.js                  inicio de sesión, menú, rutas, tiempo real
js/vistas.js               inicio, tablero, tabla, calendario, proyectos, miembros, correos
js/panel.js                panel de tarea y ventanas de creación
js/estado.js               datos en memoria y acciones
js/store.js                conexión con Supabase (y modo demo)
js/importar.js             importar CSV exportado desde Notion
js/datos-cuvi.js           proyectos reales de CUVI (Notion)
js/ui.js                   utilidades de interfaz
js/proteccion.js           anti-iframe y redirección de enlaces de correo
js/error404.js             muestra la dirección no encontrada
fonts/                     tipografías Roboto y Montserrat
img/cuvi-isotipo.svg       isotipo de CUVI en vector
img/actividades/           fotos de las actividades (webp en 3 tamaños)
img/decoracion/            fondos decorativos, ya teñidos con los colores del sitio
img/patrocinadores/       logos de FICA UFRO, Colegio de Ingenieros, CONDEFI y DDE UFRO
js/vendor/supabase.js      librería oficial de Supabase (v2)
supabase/01_esquema.sql    tablas, seguridad, avisos automáticos
supabase/02_correos.sql    programación del envío de correos
supabase/03_datos_notion.sql  proyectos reales traídos desde Notion
supabase/04_sitio_publico.sql textos del sitio, patrocinadores y qué se publica
supabase/05_seguridad.sql  límites, auditoría, último admin y limpieza de datos
supabase/functions/enviar-correos/index.ts   función que envía los correos
```
