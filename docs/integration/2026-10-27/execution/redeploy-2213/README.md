# Redespliegue de Preview protegido

Comprobado el 27 de octubre de 2026, 5:17 p. m., hora de Bogotá.

- Web: https://backstage-staging-11wbor7p2-franciscogloopez-8505s-projects.vercel.app
- API: https://backstage-staging-qt0lfdgyf-franciscogloopez-8505s-projects.vercel.app
- Fuente empaquetada: `ac21ce177b40beb95af56d3c63bf4bf18729c59e`; runtime idéntico a `f90616abf4375c64a2d9d389a01460c0324eb70d`.

Se atendió la nueva solicitud de despliegue creando una pareja Preview inmutable en los mismos proyectos de staging. Ambos despliegues están READY. Diez comprobaciones nuevas verificaron protección Vercel, conexión real Atlas por API y proxy web, rechazo 401 en rutas privadas, carga 200 de HTML/JavaScript, equivalencia completa de manifiestos y conservación de los cuatro alias. [Verificación](verification.json), [despliegues](deployment.json).

Las 509 pruebas backend aprobadas (una externa optativa omitida), 52 frontend, 13 comprobaciones remotas y 16 de navegador corresponden a la aceptación anterior del mismo runtime. No se repitió esa batería completa para estas URLs: los 307 archivos API y 198 web coinciden exactamente con los manifiestos de la versión aceptada; sí se ejecutaron las diez comprobaciones nuevas indicadas. [Aceptación anterior](../live/remote-acceptance-sanitized.json).

Se conservaron identidad, claves Hebra, usuario MongoDB y política de red /32 renovable. Solo se actualizó el proxy Preview para usar la nueva URL de API. No se crearon datos de aplicación, cambiaron alias, publicaron cambios en GitHub, contrataron servicios ni modificó producción. El enlace exige acceso autorizado en Vercel y autenticación nativa BACKSTAGE; continúa reservado para pruebas. Permanecen vigentes los límites de propagación de red y la rotación de la credencial antes del 25 de enero de 2027. [Matriz operativa](../../OPERATIVE_PREVIEW.md).
