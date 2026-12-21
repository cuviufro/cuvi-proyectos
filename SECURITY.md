# Política de seguridad

## Cómo reportar una vulnerabilidad

Si encuentras un problema de seguridad en el sitio o en la Intranet de CUVI UFRO,
**no abras un issue público**. Repórtalo de forma privada en
[Security → Report a vulnerability](https://github.com/cuviufro/cuvi-proyectos/security/advisories/new).

Incluye, si puedes:

- qué encontraste y en qué página o archivo;
- los pasos para reproducirlo;
- el impacto que crees que tiene.

Te responderemos lo antes posible (somos una agrupación estudiantil: apuntamos a
contestar dentro de 7 días). Te pedimos no acceder a datos de otras personas, no
degradar el servicio y darnos un plazo razonable para corregir antes de divulgar.

## Alcance

- `https://cuviufro.github.io/cuvi-proyectos/` (sitio público, Intranet y 404).
- La base de datos y la función de correos en Supabase (`supabase/`).

Fuera de alcance: ataques de denegación de servicio, ingeniería social y fallas de
GitHub, Supabase o Google, que se reportan a esos proveedores.

## Datos personales

Si el problema expone datos personales, lo trataremos como incidente según la
Ley N.° 19.628 (modificada por la Ley N.° 21.719). Ver
[la política de privacidad](https://cuviufro.github.io/cuvi-proyectos/privacidad.html).
