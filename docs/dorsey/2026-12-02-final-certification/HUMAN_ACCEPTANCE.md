# DORSEY: aceptación humana del propietario, escenarios A–E

Preparado el 2 de diciembre de 2026, America/Bogota, para el código `9c0d1a60ab613678baab5641898100a64cb85142`. **Escritorio: PENDIENTE. Móvil físico: PENDIENTE. Aprobación del propietario: PENDIENTE.** No se observó una nueva sesión humana ni un dispositivo físico. El [registro preparado](HUMAN_ACCEPTANCE_RECORD.json) contiene campos vacíos y estados pendientes.

El cierre técnico `2dd6ef03d38867adb062694c7c287dc981cb5afb` corrige un harness y conserva esas fuentes runtime; no registra una observación humana.

Las pruebas automatizadas, capturas y viewport responsive son evidencia técnica. No sustituyen estas sesiones ni la decisión del propietario. La confirmación anterior sobre otra demo no se reutiliza para DORSEY. Los enlaces de Preview existentes pertenecen a versiones anteriores; no se presenta ninguno como el candidato local.

## Alcance real y condiciones antes de evaluar

Esta revisión no añade funciones. El catálogo implementado permite usar el Feed personal, declarar perfiles, componer capacidades registradas y acceder a proyectos mediante permisos explícitos. La tarea `find-professionals` reutiliza publicaciones autorizadas del Feed y declara que no hay directorio de profesionales con credenciales verificadas ni contratación automática. Tampoco existe un gestor especializado completo de oportunidades propias.

Por ello, el alcance íntegro de los escenarios A y B del mandato está **BLOQUEADO por cobertura funcional parcial**, independientemente de que una persona complete sus partes disponibles. No se redefine «publicación del Feed» como directorio verificado, oportunidad adjudicada o contratación. Esa ausencia no se corrige desarrollando funciones nuevas durante esta certificación.

| Evaluación | Estado | Condición pendiente |
| --- | --- | --- |
| Observación humana de los escenarios A–E en escritorio | PENDIENTE | Propietario/evaluador y sesión de revisión de la versión identificada |
| Observación humana de los escenarios A–E en móvil físico | PENDIENTE | Teléfono/tablet observado, acceso autorizado y sesión registrada |
| Cobertura íntegra de A: encontrar profesionales y gestionar oportunidades propias | BLOQUEADO | Feed disponible; directorio verificado y gestión especializada completa no implementados |
| Cobertura íntegra de B: oportunidades y entorno profesional completo | BLOQUEADO | Perfil declarado y proyectos autorizados disponibles; capacidades profesionales ausentes conservan sus limitaciones |
| Acceso remoto al candidato local | BLOQUEADO | No se autorizó desplegarlo ni abrir un túnel; los Preview anteriores no prueban esta versión |

El operador debe preparar un entorno de pruebas aislado, autorizado y accesible. Una sesión desktop puede realizarse en loopback si el propietario está en ese equipo. El móvil necesita un endpoint alcanzable y autorizado con el mismo código; `127.0.0.1` en el teléfono no apunta al computador. No se abre automáticamente una red, túnel, Preview ni servicio de pago para suplirlo.

Antes de comenzar, registrar commit, build, origen, backend efectivo, datos sintéticos, fecha y limitaciones de proveedores. La persistencia de un recorrido que la evalúe debe usar almacenamiento de pruebas real y autorizado. Un adaptador en memoria permanece etiquetado como ensayo técnico; no aprueba aceptación de persistencia operativa. Las cuentas preparadas no se crean ni modifican desde este protocolo documental.

## Roles de ensayo y responsabilidades

| Papel preparado | Alcance mínimo requerido | Condiciones de aislamiento |
| --- | --- | --- |
| Persona individual I0 | Identidad activa, sin membresía organizacional al iniciar A | Feed y preferencias propias; no organización obligatoria |
| Profesional declarado I0 | Misma identidad y perfil declarado; concesión de lectura al proyecto de ensayo A cuando corresponda | Declarar profesión no concede membresía, verificación profesional, firma ni administración |
| Administrador IA | Administrador únicamente de la organización sintética A | Sin acceso global, herramientas técnicas privilegiadas ni organización B |
| Colaborador externo | I0 con concesión explícita limitada a un proyecto de A | No recibe las listas o administración de A por esa concesión |
| Miembro para cambio de contexto | I0, tras aceptar explícitamente una invitación nativa de A con rol de consulta | Se conserva la identidad; no se convierte en administrador por aceptar |
| Organización B de contraste | Datos sintéticos controlados por el operador, fuera de los permisos de I0 e IA | Las comprobaciones técnicas confirman exclusión; no se muestran IDs ajenos al participante para que los manipule |
| Propietario/evaluador | Persona real que observa, describe su experiencia y decide aceptación | No se sustituye por un agente, harness o cuenta sintética |
| Moderador/operador | Prepara entorno, realiza verificaciones de backend y registra hechos | No indica botones ni concede permisos para desbloquear una tarea durante la observación |

Las credenciales se entregan por canal autorizado fuera del acta. No utilizar contraseñas personales, datos reales de clientes ni credenciales ficticias para producción. Preparar documentos/publicaciones de ensayo claramente identificados; ningún perfil sintético debe presentarse como profesional real verificado. La asignación de roles y las revocaciones de control deben estar autorizadas para esa sesión antes de iniciarla.

## Introducción al participante

«Esta es una versión de prueba de BACKSTAGE. Los datos son de ensayo. Queremos comprobar si puedes completar tus tareas por tu cuenta y entender lo que ocurre. Puedes explorar, volver atrás y decir qué esperabas. Si algo no se entiende, indícalo. Durante cada tarea no te diremos qué botón usar.»

No impartir antes una explicación de DORSEY, contextos, precarga, permisos, Atlas o navegación. Registrar experiencia previa. Entregar únicamente la tarjeta del escenario actual; el guion técnico permanece separado.

## Tarjetas del participante

| Escenario | Cuenta | Objetivo presentado sin pasos de interfaz |
| --- | --- | --- |
| A — Usuario individual | I0 sin organización | «Quieres participar en BACKSTAGE por tu cuenta. Deja una nota sin publicarla, interrumpe el trabajo y vuelve a continuar. Busca una forma de conocer ofertas de apoyo y de organizar una oportunidad propia. Explica qué puedes hacer y qué todavía no está disponible.» |
| B — Profesional | I0 y concesión limitada preparada | «Indica a qué te dedicas y qué necesitas hacer. Busca posibles encargos y revisa el proyecto que compartieron contigo. Comprueba qué puedes hacer con ese proyecto y qué ocurre cuando termina el permiso.» |
| C — Organización | IA, solo organización A | «Organiza un proyecto y un recurso de la organización de ensayo. Revisa el acceso de un colaborador y prepara una invitación con el acceso necesario. Interrumpe el trabajo y vuelve a encontrar lo que dejaste pendiente.» |
| D — Cambio de contexto | I0, perfiles y acceso nativo limitado | «Usa tu misma cuenta para retomar tu trabajo personal, tu actividad profesional y el espacio organizacional al que te invitaron. Cambia entre ellos, vuelve a tus notas y explica dónde estás trabajando y quién puede ver la información.» |
| E — Generación dinámica | I0, permisos vigentes | «Describe una ocupación nueva de ensayo y una necesidad que puedas resolver con las herramientas disponibles. Organiza tu espacio para esa necesidad y después cambia a otra. Explica qué cambió y qué se conserva.» |

Escritorio y móvil realizan A–E con registros separados y datos de ensayo nuevos. Las tareas no requieren editar URLs, inspeccionar JSON o manipular IDs. La ubicación del mapa la aporta el participante o la tarjeta de datos sintéticos; un proveedor no disponible se registra, sin inventar un predio, profesional o resultado geográfico.

## Guion reservado del moderador

En A comprobar identidad sin organización, Feed autorizado, borrador recuperado sin publicación implícita y ausencia de consultas privadas ajenas. Registrar por separado la interacción con publicaciones disponibles y los objetivos no implementados de directorio/oportunidades. Completar la parte de Feed no aprueba automáticamente todo A.

En B observar si se entiende el perfil declarado y sus límites. Contrastar en backend que declarar profesión no cambió roles, membresías o verificación. El colaborador solo debe acceder al proyecto concedido. Después de la primera consulta, el operador puede revocar la concesión previamente autorizada desde otro acceso y registrar la hora. Al revalidar, el cliente debe retirar el contenido y explicar el rechazo; el servidor rechaza nuevas operaciones tras la revocación. No se promete borrado retroactivo de información ya descargada ni notificación push. La búsqueda de oportunidades y las capacidades profesionales ausentes mantienen el bloqueo de cobertura completa.

En C comprobar que datos, proyectos, recursos e invitaciones pertenecen a A; el rol no abre administración global ni B. Diferenciar guardar un borrador de crear un registro de negocio. Cualquier creación de proyecto o invitación debe ser una acción explícita, con datos sintéticos autorizados. La falta de proveedor de correo no se representa como entrega exitosa: el envío real permanece fuera de la capacidad si no está configurado.

En D usar la misma identidad I0. La invitación no produce membresía antes de aceptarla; aceptar mantiene la cuenta y el rol limitado. Comprobar conservación del estado permitido, cancelación de consultas anteriores, exclusión de información de otros contextos y ausencia de elevación de permisos al cambiar un perfil. El administrador IA es otra identidad de ensayo; no se usa su sesión para «resolver» el acceso de I0.

En E seleccionar necesidades expresables mediante tareas registradas —por ejemplo Feed o exploración— sin programar una página nueva. El participante evalúa comprensión y utilidad; el operador contrasta que el backend produjo un manifiesto válido y que la profesión nueva no añadió autoridad. Una tarea inexistente debe explicar su limitación; no se fuerza una respuesta precalculada ni se declara una herramienta operativa por mostrar una etiqueta.

Durante cada escenario no proporcionar pasos, nombres de controles ni ayuda técnica. Puede repetirse literalmente el objetivo. Registrar solicitudes de ayuda, abandonos, errores y las palabras del participante de forma sanitizada. Una demostración guiada posterior no transforma la observación inicial en finalización autónoma.

## Criterios y estados

| Estado | Aplicación a una observación humana |
| --- | --- |
| VALIDADO | Persona observada completa los objetivos implementados sin guía de interfaz, entiende la confirmación y el operador acredita los efectos y permisos; cobertura íntegra del escenario identificada |
| PENDIENTE | No existe observación, dispositivo o sesión; una tarea no se ejecutó. Es el estado actual de escritorio y móvil físico |
| BLOQUEADO | Dependencia/entorno o capacidad requerida ausente impide completar el objetivo; registrar la causa exacta y no convertir una parte satisfactoria en aprobación integral |
| FALLIDO | Se observó un defecto de uso, pérdida de información, confirmación falsa, fuga de datos o acción incompatible con los permisos |
| NO APLICA | Exclusión expresamente justificada y aceptada por el propietario; no se usa para retirar del mandato un objetivo obligatorio ausente |

Registrar legibilidad, foco/teclado, controles táctiles, paneles, cargas, errores, continuidad, privacidad, recuperación y capacidad de explicar el resultado. Medir la duración real y las esperas. No usar latencias de pruebas técnicas como SLA humano. Cualquier umbral comercial debe acordarse antes del inicio y no ajustarse tras observar resultados.

Una sesión no es VALIDADO si contiene un escenario obligatorio pendiente, bloqueado o fallido. En particular, los límites conocidos de A/B impiden certificar la experiencia integral mientras permanezcan en el alcance obligatorio. Una revisión parcial de capacidades existentes puede documentarse como tal, conservando el estado integral correspondiente. El propietario puede decidir alcance posterior; este protocolo no lo cambia unilateralmente.

## Registro, evidencias y cierre

Completar una copia del JSON preparado para cada revisión. Registrar alias del participante/observador, experiencia previa, versión/build/origen, navegador, dispositivo observado, fechas, duración, ayudas y evidencias con hashes. No registrar nombres, correos personales, tokens, enlaces de invitación completos, contraseñas, códigos MFA ni contenido privado en capturas.

Marcar `physical_device_observed=true` solo después de observar un teléfono o tablet real. El ancho de pantalla, user-agent, Chrome headless o captura remota no acreditan un móvil físico. Si participa la misma persona en ambas sesiones, registrar el orden y aprendizaje previo; no presentarlas como experiencias independientes de ese aprendizaje.

Al terminar, pedir que la persona explique qué ocurrió y qué le resultó confuso. El propietario registra por separado aceptación de escritorio y móvil. La aprobación humana, la certificación técnica y la autorización para publicar son decisiones distintas. Este protocolo no concede autorización de Preview ni de producción.
