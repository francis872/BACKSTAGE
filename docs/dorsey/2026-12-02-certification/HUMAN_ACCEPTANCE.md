# DORSEY — aceptación humana independiente

Preparado el **2 de diciembre de 2026**, America/Bogota. **Escritorio: NOT TESTED. Móvil físico: NOT TESTED.** No se dispone en esta preparación de una observación nueva de un participante ni de un teléfono físico. El [registro vacío](HUMAN_ACCEPTANCE_RECORD.json) conserva ese estado y no contiene resultados inventados.

La automatización, Chrome headless, screenshots responsive y los ensayos con adaptador Mongo sirven como evidencia técnica complementaria. No sustituyen ninguna de estas sesiones. La confirmación humana previa pertenecía a otra demo y no se reutiliza para DORSEY.

## Preparación del entorno por el operador

El operador prepara las condiciones antes de entregar las tarjetas al participante; estas notas no son instrucciones para ayudarle durante el recorrido.

- Versión candidata, hash de fuentes/build y entorno de pruebas identificados. Usar únicamente identidades, organizaciones, publicaciones y proyectos sintéticos de propiedad de la ejecución. La validación de persistencia requiere Atlas de pruebas real; una fixture en memoria debe quedar etiquetada como tal y no sirve para aprobar esa aceptación.
- Acceso de escritorio mediante navegador normal y acceso móvil mediante **dispositivo físico**, navegador y endpoint HTTPS autorizado. Ambos deben permitir las funciones reales de DORSEY de la misma versión. No se despliega un Preview ni se abre una red para obtener esta condición sin la autorización que corresponda.
- Cuenta personal sin membresías; cuenta que administra solo la organización A; colaborador de organización B con concesión explícita de lectura sobre un proyecto de A y sin membresía en A. La invitación del último escenario concede consulta, no administración. Todos los nombres llevan una marca visible de ensayo.
- Credenciales de esas cuentas entregadas por canal autorizado fuera de las evidencias. No usar datos reales, pedir una contraseña personal al participante ni incluir contraseñas, enlaces con tokens, códigos MFA o credenciales en fotos/actas.
- Dos sesiones independientes con registro y datos frescos. Preferir participantes distintos; si participa la misma persona, registrar orden y aprendizaje previo, y no presentar la segunda sesión como independiente de esa experiencia sin revisión.
- El participante recibe solo la introducción y la tarjeta de objetivo de la tarea actual. Las condiciones técnicas y la acción de revocación corresponden al operador, fuera de su vista.

## Introducción que recibe el participante

«Esta es una versión de prueba de BACKSTAGE. Los datos de trabajo son de ensayo. Queremos saber si la plataforma te permite terminar tus tareas por tu cuenta. Puedes explorar, volver atrás y decir lo que esperas que ocurra. Si algo no se entiende, indícalo. Durante cada tarea no te diremos qué botón usar.»

No añadir una explicación de contextos, mundos, precarga, Atlas ni botones antes de comenzar. Registrar si el participante ya conocía la plataforma.

## Tarjetas de objetivos, sin pasos de interfaz

Entregar las mismas familias de objetivos por separado en escritorio y móvil, usando nombres de ensayo nuevos. Las tareas no requieren editar URLs ni identificar parámetros técnicos.

| ID | Cuenta preparada | Objetivo que recibe la persona |
| --- | --- | --- |
| H1 | Personal | «Tienes una nota de trabajo que todavía no quieres compartir con nadie. Déjala preparada para continuar más tarde, sal y vuelve. Comprueba que puedes seguir escribiendo sin haberla publicado.» |
| H2 | Personal | «Indica a qué te dedicas y organiza tu espacio para la actividad que quieres realizar. Después vuelve a tu nota de trabajo.» |
| H3 | Personal | «Explora un lugar que conozcas. Deja seleccionada una ubicación o zona que te interese y vuelve a encontrarla después de interrumpir el trabajo.» |
| H4 | Administrador de A | «Prepara un proyecto de ensayo y el registro de un recurso de tu organización. Interrumpe ambos antes de registrarlos definitivamente y después continúa sin volver a escribir la información.» |
| H5 | Colaborador de B | «Revisa el proyecto de A que compartieron contigo y comprueba qué puedes hacer con él. Después de que termine esa colaboración, vuelve a intentar consultarlo y explica lo que entiendes del resultado.» |
| H6 | Personal, con invitación | «Recibiste una invitación de una organización de ensayo. Comprueba quién invita y qué acceso ofrece. Únete si corresponde y comprueba que sigues usando tu misma cuenta.» |

La ubicación de H3 es aportada por el participante y no certifica una dirección, un predio ni el proveedor. Si un servicio geográfico necesario no responde, registrar el hecho y el estado de la tarea; no introducir un resultado ficticio para completarla. No pedir geolocalización del dispositivo para resolver una búsqueda escrita.

## Guion reservado del moderador

Antes de H1 fijar un nombre neutro para la nota. Comprobar al final borrador recuperado y publicación inexistente; no confundir «guardar entorno» con publicar. En H2 verificar que el perfil no produjo una membresía ni permisos nuevos. En H3 comprobar cámara/selección y continuar navegando; no dar pasos sobre el mapa.

En H4 usar la organización A y recursos de ensayo. Comprobar en backend que el guardado del entorno no creó proyectos/activos implícitamente. H4 no evalúa una carga de documentos ni servicios no implementados.

En H5 el participante debe usar solo su concesión al proyecto. El operador revoca el permiso después de la primera revisión y registra la hora desde otro acceso autorizado. No usar el rol del administrador para sustituir al colaborador. Al volver el foco o consultar de nuevo, debe retirarse el contenido y mostrarse una explicación. El backend debe rechazar nuevas operaciones inmediatamente; el cliente no promete notificación push retroactiva. No revelar al participante cómo forzar una petición ni manipular un ID; esas pruebas son técnicas y separadas.

En H6 proporcionar el enlace nativo por canal autorizado y verificar que la identidad no se duplicó y que el rol coincide con la invitación. No fotografiar el código, la URL con fragmento o la sesión. Aceptar, rechazar o cerrar la invitación son decisiones explícitas; no debe haber membresía antes de aceptar.

Si la persona pide ayuda, registrar las palabras y marcar que la tarea no se completó sin asistencia. No nombrar controles ni dar pistas; se puede repetir literalmente el objetivo. Si existe un bloqueo del entorno o del proveedor, registrar `BLOCKED` con evidencia técnica, sin transformarlo en aprobación ni atribuirlo automáticamente al usuario.

## Criterios fijados antes de comenzar

| Criterio | PASS | FAIL | BLOCKED / NOT TESTED |
| --- | --- | --- | --- |
| Finalización autónoma | Objetivo completo sin instrucciones sobre interfaz ni asistencia técnica | Requiere guía, abandona por incomprensión o confirma una acción que no ocurrió | Falta endpoint/cuenta/dispositivo/evaluador o la tarea no se ejecutó |
| Persistencia y confirmación | El usuario reconoce el estado; backend confirma el resultado esperado | Pérdida de trabajo o confirmación falsa | Dependencia necesaria no disponible |
| Privacidad y permisos | Visibilidad prevista, mismo usuario y acceso limitado | Se muestran datos de otra organización o se conceden derechos no solicitados | No existe entorno de prueba seguro para comprobarlo |
| Navegación y comprensión | Puede ubicar su contexto, volver y explicar el resultado | No puede continuar o interpreta de manera contraria una acción importante | No se realizó observación humana |
| Accesibilidad de la tarea | Controles alcanzables/legibles por el participante con su forma de uso | Elemento esencial inaccesible, solapado o sin nombre comprensible | Evaluación no ejecutada para esa forma de uso |
| Móvil físico | Observación en un teléfono/tablet real y evidencia de dispositivo registrada | Tarea ejecutada físicamente y falla | Emulación, captura responsive, acceso remoto sin dispositivo observado o teléfono no disponible |

Registrar duración real de cada tarea y de las esperas, sin convertir los tiempos del benchmark local en SLA. Si se adopta un presupuesto temporal de aceptación, debe fijarse antes de iniciar y conservarse sin ajustarlo a los resultados. Este protocolo no inventa un umbral comercial.

Cada sesión puede ser `PASS` solo si las seis tareas obligatorias se completan sin ayuda, no hay fallos bloqueantes de uso/seguridad y el operador verifica los efectos reales. Una sesión con tareas no ejecutadas permanece `NOT TESTED` o `BLOCKED`; un problema reproducible se registra `FAIL`, se corrige y se repite la tarea afectada con una nueva evidencia, conservando la anterior.

## Registro y evidencias

Completar una copia del JSON por sesión. Usar un alias del participante, no su nombre, correo ni datos personales. Guardar versión, entorno, navegador, dispositivo, red de ensayo, inicio/fin, duración por tarea, intentos, ayudas solicitadas, observaciones literales sanitizadas y referencias con hash a capturas/logs permitidos. Para móvil marcar `physical_device_observed=true` únicamente cuando ocurrió la observación física; no inferirlo del user-agent o del ancho de pantalla.

El participante explica al final qué cree que ocurrió y qué le resultó confuso. No cambiar un `FAIL` por una explicación técnica posterior. El cierre de escritorio y el de móvil se emiten por separado, con fecha y responsable que realmente los observó. La aprobación del propietario para desplegar sigue siendo otra decisión explícita.
