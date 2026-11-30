# DORSEY: revisión de experiencia local · 29 de noviembre de 2026

Contexto y tarea visibles, apertura intencional, suspensión/recuperación y borradores protegidos. Se reutilizan Feed, Cuenta, proyectos y mapa nativos. Se corrigieron etiquetas residuales tras revocación, avisos obsoletos, superposiciones de tarjeta/controles y medición de herramientas al cambiar la altura móvil. Las capturas finales cubren escritorio, tablet 768 y móviles 390×700/320×568, con cartografía pública real y registros de ensayo identificados.

**65 comprobaciones de interfaz nativa y 12 recorridos con backend real local aprobados, sin excepciones JavaScript.** La persistencia del E2E es un adaptador Mongo aislado declarado; no acredita Atlas. La aceptación humana sin ayuda y el móvil físico permanecen pendientes. No se desplegó ni publicó. [Capturas, correcciones y límites](../dorsey/2026-11-15/VISUAL_REVIEW.md), [informe y matriz](../dorsey/2026-11-15/REPORT.md). Los apartados siguientes conservan su alcance histórico.

---

# Experiencia compartida y Demo 1.0 · 10 de noviembre de 2026

La entrada `/demo` utiliza el mismo mapa y gestor de paneles de BACKSTAGE, sin registro ni organización. Selección libre, controles compactos, seis capas oficiales de Medellín, contexto con fuentes y períodos, comparación y arriendos con cálculos explicables. Se corrigieron el ancho del canvas demo y la recuperación del proyecto seleccionado en la plataforma real. Las capturas finales muestran el mapa en escritorio y móviles de 390×700 y 320×568.

Pasaron 16 comprobaciones integrales con Express, datos adquiridos y cartografía reales, además de 64 regresiones de la interfaz existente con API aislada declarada. Se preservó una cuenta ajena de prueba en el navegador. **La aceptación humana sin ayuda sigue pendiente. Demo local sin publicar; no se acredita operación en Atlas ni preparación productiva.** [Recorrido, capturas, defectos y límites](../demo-1.0/2026-11-09/REPORT.md). Los apartados siguientes son históricos.

---

# Cierre visual y funcional de Fase 2 · 3 de noviembre de 2026

La revisión añade protección del dibujo al seleccionar puntos de proyectos, aviso antes de cerrar un borrador GIO y comprobaciones de móviles con poca altura. Se corrigen controles que podían taparse al cambiar de tamaño y se mantiene accesible la atribución de fuentes. La captura previa vacía fue descartada y regenerada desde `a1aca2c`. La aceptación humana no se ha realizado; el bloqueo de Atlas impide aprobar integralmente la fase. [Defectos, pruebas y comparación visual](../explorer-phase2/2026-11-03-acceptance/REPORT.md).

---

# Explorador contextual: revisión de Fase 2 · 3 de noviembre de 2026

Una herramienta principal visible y recuperación compacta de minimizadas; cuatro destinos, barra plegable y mapa completo. Se conservan borradores y criterios al cambiar herramientas, con aviso antes de cerrar una edición. Búsqueda, ubicación del dispositivo y meteorología se abren de forma independiente. Las pruebas comprueban cinco anchuras y el estado del mapa; las capturas y sus datos de prueba están identificados. La aceptación humana y la ubicación física del dispositivo siguen pendientes. **Cambios locales, sin despliegue y sin iniciar Fase 3.** [Antes/después, pruebas y límites](../explorer-phase2/2026-11-02/REPORT.md).

---

# Cuenta e invitaciones de Core API ? 2 de noviembre de 2026

La navegaci?n conserva Explorador Territorial, Feed, Cuenta y Organizaci?n. Se retiraron los accesos duplicados de la cabecera y el diagn?stico t?cnico de la administraci?n organizacional. Una cuenta sin membres?as mantiene su perfil e invitaciones y no monta herramientas organizacionales. El rechazo de invitaci?n deja un resultado visible; su token permanece solo en memoria. Pasaron seis comprobaciones espec?ficas en Chrome local y los recorridos anteriores de Explorador, comparador y seguridad de cuenta. Son pruebas con API interceptada declarada; la aceptaci?n humana y validaci?n remota del c?digo nuevo siguen pendientes. **Sin despliegue ni cambios de producci?n.** [Capturas y alcance](../core-api/2026-11-02/REPORT.md).

---

# Aceptación del Explorador en Preview · 2 de noviembre de 2026

El recorrido real de navegador pasó 23 comprobaciones sobre la web desplegada: buscar Quibdó por nombre, consultar atributos IGAC, crear proyecto, comparar, guardar cifrado y recuperar desde Atlas, conservando el mapa en escritorio y móvil. Las capturas fueron revisadas visualmente. La búsqueda explícita usa Nominatim con atribución y límite compartido de una consulta por segundo; las sugerencias Mapbox requieren corregir la credencial rechazada. La aceptación humana sin ayuda sigue pendiente. **Producción no fue modificada.** [Capturas, pruebas y limitaciones de staging](../stabilization/2026-11-02/REPORT.md).

Los apartados siguientes son históricos.

---

# Explorador como espacio principal · 1 de noviembre de 2026

El mapa conserva todo el contenedor con paneles contextuales, tanto en escritorio como en móvil a 390 px. La prueba real de navegador cubre búsqueda de Quibdó, atributos del IGAC, proyecto, comparación, edición, guardado cifrado y reapertura en almacenamiento aislado. Se retiran paneles que interceptaban el dibujo o cubrían el comparador móvil. Una coincidencia de calle no se presenta como un predio verificado. La aceptación humana sin ayuda y la validación del nuevo guardado en Atlas siguen pendientes. **Cambios locales; la versión publicada permanece intacta.** [Capturas, pruebas y limitaciones](../stabilization/2026-11-01/REPORT.md).

Los apartados siguientes conservan la historia y el alcance de sus fechas originales.

---

> Esta interfaz también quedó [publicada en el dominio original](https://backstage-web-seven.vercel.app) el 24/10/2026. Nueve comprobaciones anónimas adicionales en Chrome real aprobaron acceso y registro en móvil/escritorio; [evidencia](evidence/production-browser.json). El recorrido humano sin ayuda sigue pendiente. [Publicación y límites operativos](PRODUCTION_RELEASE.md).

# BACKSTAGE: interfaz que explica cómo empezar

Incremento del 24 de octubre de 2026, Bogotá. El objetivo del propietario es que una persona sin experiencia pueda orientarse y completar sus tareas sin una explicación oral. Se mejoran los recorridos cotidianos y la ayuda global conservando la identidad, la portada orbital, los módulos y los motores existentes.

## Cambios visibles

- Inicio con tres tareas: ver un lugar en el mapa, organizar un trabajo y comparar opciones. Las tarjetas abren las páginas existentes; no crean datos ni muestran progreso ficticio.
- Buscador de ubicación del inicio en una sección desplegable. Las tareas principales aparecen antes de indicadores y herramientas de análisis.
- Título, propósito, regreso al Inicio y ayuda en cada pantalla. La ayuda explica pasos concretos y los términos proyecto, activo y fuente; indica las limitaciones del rol de consulta.
- Lectura cómoda: texto principal ampliado, controles legibles y preferencia conservada en el navegador. Si no se puede guardar esa preferencia, la interfaz sigue funcionando.
- Menú móvil con texto visible, foco de teclado, cierre con Escape y retorno al botón de apertura.
- Formularios con ejemplos, requisitos de contraseña y opción de mostrar/ocultar contraseña. Cambiar entre acceso y registro vuelve a ocultarla.
- Registro de activos con nombres de tipos en español, explicación de la ubicación opcional, cierre de formulario y retorno de foco. Se conservan la validación, el bloqueo durante guardado y la recuperación ante error.
- Prioridades y plazos del proyecto expresados en español; resultados que requieren recálculo identificados con una explicación. La selección activa puede quitarse sin eliminar registros.
- Pantalla de error en español con acción de recuperación; no muestra la excepción interna al usuario.

Los detalles de cálculo y las acciones especializadas siguen disponibles. Esta mejora no reemplaza conocimiento profesional sobre GIS, finanzas, estadística u operación sanitaria ni certifica automáticamente sus datos. Sin proveedor GPS, la planificación conserva su identificación con datos aportados.

## Comprobaciones

Verificación local: `npm test --prefix frontend`, `npm run build --prefix frontend` y `node frontend/scripts/soi-browser-smoke.mjs --usability`.

Pasaron 26 pruebas frontend y la compilación de 142 módulos. En Chrome local pasaron 76 comprobaciones de navegación, ayuda, lectura, formularios, comparación, proyectos, roles e invitaciones; 42 casos de tamaño de pantalla y cero errores de ejecución. La nueva vista de inicio se comprobó desde 320 hasta 1920 px, con lectura ampliada y sin desbordamiento horizontal de página. Los controles principales medidos mantienen al menos 44 px de alto.

Se comprobaron ayuda por teclado y retorno de foco, persistencia de lectura al recargar, rutas de las tres tareas, mostrar/ocultar contraseñas sin perder su valor, validación requerida, guardado ocupado sin duplicados, fallo recuperable con inventario conservado, diálogos y navegación móvil. Las capturas de inicio móvil/escritorio y ayuda móvil se revisaron visualmente. La prueba usa APIs declaradas como simuladas y bloquea proveedores externos; no acredita por sí sola persistencia real, cartografía o GPS físico.

[Evidencia del navegador](evidence/usability-browser.json), [pruebas](evidence/usability-frontend-test.txt), [compilación](evidence/usability-frontend-build.txt), [revisión de fuentes](evidence/usability-source-review.json).

Capturas: [Inicio móvil](evidence/usability-ui/guided-start-390.png), [Inicio de escritorio](evidence/usability-ui/guided-start-1440.png), [Ayuda móvil](evidence/usability-ui/plain-language-help-390.png).

## Integración y publicación

Nuevo Preview web preparado: `dpl_96mKM6xEKxmouQc5KYjRnZc1UqJe`, con 154 archivos comprobados, conectado a la API de staging `dpl_3BG4YRnq1uhMjBuYBKMMK1EQh8Yq`. El primer intento fue rechazado por autorización de Vercel; se renovó la sesión existente y se verificó acceso al proyecto antes del reintento correcto. No fue un rechazo de la revisión automática.

La aceptación real de la pareja final pasó: 20 grupos, 186 respuestas API observadas, cero errores del navegador, 69 eventos de auditoría verificados y datos temporales retirados. [Evidencia real](evidence/readiness-live.json). El enlace [staging](https://backstage-staging-web.vercel.app) ya apunta a esta versión protegida. Pasaron carga acotada y reversión/restablecimiento de staging; producción original se comprobó intacta.

La prueba de carga encontró que JSON inválido se presentaba como indisponibilidad del backend (502). El proxy ahora lo rechaza como dato inválido (400), sin enviarlo al backend ni mostrar el cuerpo o error interno. Conserva cuerpos válidos y cabeceras de reintento. Cuatro pruebas de transporte y la regresión completa de 327 pruebas backend aprobadas (una externa omitida) verifican la corrección; se repitieron carga e integración real sobre la pareja final. [Carga y seguridad](evidence/readiness-load-security.json), [regresión](evidence/readiness-backend-tests.txt).

La publicación en producción requiere los cierres de [preparación operativa](READINESS_REPORT.md) y la aceptación del propietario.

## Prueba de comprensión pendiente con una persona

La automatización verifica funcionamiento y navegación; no demuestra que una persona entienda el producto. Con datos de ensayo, pedir a alguien que nunca haya usado BACKSTAGE que complete lo siguiente sin instrucciones sobre los botones:

1. Entrar e identificar dónde empezar.
2. Buscar un lugar y reconocer cuál quedó seleccionado.
3. Registrar un recurso y comprobar que quedó guardado; corregir un campo requerido si falta.
4. Abrir un proyecto guardado y encontrar la ayuda sin asistencia.
5. Distinguir un resultado, su fuente y el siguiente paso disponible.

Registrar dónde duda, qué entiende de cada término y qué intenta cuando aparece un error. Corregir los obstáculos observados antes de considerar aprobada la comprensión. No se afirma que esa prueba humana ya haya ocurrido ni una certificación completa de accesibilidad.

## Preservación y reversión

Snapshot previo de 105 archivos frontend: `.vercel/backstage-usability-20261024T154150Z/source.zip`, SHA-256 `36d05a22c6d32f773e32c2cda0123931dd92116feb86d875dda9806cd0aa3d34`, relectura verificada. No incluye Atlas. La portada/globo, tokens de marca, autenticación cliente y comparador mantienen sus fuentes previas; cambios intencionales de interfaz se identifican en la revisión.

Para revertir, conservar el estado posterior y revisar selectivamente los archivos de este incremento. No restablecer todo el árbol con cambios anteriores ni tocar motores, IDs o datos. El harness local conserva sus comprobaciones y añade el caso `--usability`; sus salidas usan un prefijo independiente. La aceptación remota abre explícitamente el buscador desplegable del inicio antes de probar la ubicación emulada.
