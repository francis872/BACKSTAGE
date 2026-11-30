# DORSEY — entrega de integración local

**Cierre solicitado: 29 de noviembre de 2026, America/Bogota.** Trabajo iniciado el 15 de noviembre. Rama `feature/dorsey-20261115`, base `e7f06ae`. No se desplegó, publicó, fusionó ni modificó producción. MongoDB sigue siendo la persistencia nativa; no se añadió SQL, Docker, VELA ni proveedor de pago.

**DORSEY implementado y validado para revisión local en el alcance descrito.** Atlas de pruebas permanece bloqueado para certificación remota; aceptación humana y móvil físico pendientes. No se declara producción lista. Las evidencias de Atlas anteriores y la aceptación de otra demo no certifican DORSEY.

## Implementación por incrementos

| Incremento | Resultado concreto | Estado |
| --- | --- | --- |
| 1. Auditoría y modelo | Checkout original y demo previa preservados; capacidades y contratos inspeccionados; invariantes y decisiones documentadas | IMPLEMENTADO y VALIDADO por inspección local |
| 2. Núcleo backend | Fórmula booleana, catálogo versionado, DAG, costes normalizados, cobertura, presupuestos, histéresis, manifiesto determinista y errores explicables | IMPLEMENTADO y VALIDADO con pruebas matemáticas y de integración |
| 3. Chunks y estado | Preparación sin escrituras, activación intencional, suspensión/recuperación, CAS, idempotencia, TTL lógico, estado Hebra y precarga estática | IMPLEMENTADO y VALIDADO en almacenamiento aislado; Atlas PENDIENTE |
| 4. Interfaz | Renderer del manifiesto, componentes existentes, Feed sin organización, contexto de proyecto, perfiles declarados, mapa compartido, invitaciones nativas y borradores con adaptadores | IMPLEMENTADO y VALIDADO localmente |
| 5. Validación integral | Regresión backend y frontend, compilación, rendimiento del motor, recorridos reales locales y revisión de revocación/móvil | VALIDADO en el alcance automatizado y visual; aceptación humana y Atlas PENDIENTES |

El backend superó una barrera de **586 aprobadas, cero fallidas y una omitida antes de comenzar frontend**. Después se añadieron controles para recorridos heredados y búsqueda pública, y se ejecutó la batería final de 608 aprobadas. [Auditoría y orden de ejecución](AUDIT.md).

## Qué cambia para la persona

Una cuenta personal puede registrarse y utilizar el Feed sin crear una organización. La publicación es privada por defecto; hacerla pública requiere elegirlo. Una profesión declarada orienta la composición de herramientas existentes y no concede permisos, acredita estudios ni verifica identidad profesional.

La misma cuenta puede tener varios perfiles declarados y contextos personales, organizacionales o de un proyecto expresamente concedido. Un colaborador externo consulta el mismo proyecto canónico del propietario sin recibir membresía en su organización. La lectura y la edición se autorizan por separado.

Una cuenta personal puede acceder a invitaciones desde Cuenta y mediante los enlaces nativos existentes. El acceso personal a Organización conduce a Cuenta, sin simular autoridad organizacional. El enlace prepara y espera la apertura explícita; aceptar utiliza Identity, conserva la identidad y asigna únicamente el rol invitado. El token de invitación permanece en memoria, fuera de la URL y del estado persistido del mundo.

El contexto activo y la tarea permanecen visibles. La primera apertura es explícita; preparar no activa ni escribe. La navegación posterior solicita otra composición autorizada. Suspender guarda el estado permitido antes de desmontar; recuperar vuelve a comprobar sesión, contexto, versiones, grants y vencimientos.

El renderer usa siete componentes registrados: Cuenta, Feed, Explorador, Proyectos, Activos, Comparación y Organización. No hay dashboards rígidos por profesión ni código ejecutable aportado por un manifiesto. GIO, firmas profesionales, contratación y otras capacidades sin contrato implementado no se anuncian operativas.

## Conservación del trabajo y límites

- **Persistencia cifrada:** borradores del Feed, proyectos/zonas, activos generales, nombre del proyecto externo, cámara, selección y filtros permitidos. Las preferencias y hasta ocho perfiles declarados tienen revisión propia.
- **Sin copia de negocio:** suspender no crea ni elimina proyectos, activos ni documentos. El proyecto compartido conserva su ID en `analysis_runs`.
- **Formularios no persistidos:** cuenta, contraseñas, MFA y sus códigos de recuperación, invitaciones pendientes, ediciones de Propiedad Horizontal/GeoRepositorio nativo, dibujo/búsqueda sin aplicar y formulario inmobiliario abierto conservan su componente montado y bloquean el abandono hasta guardar, cancelar o cerrar la invitación. Los adaptadores no serializan esos secretos en el mundo. No se promete persistencia universal de cualquier formulario ni integración con el futuro motor GIO.
- **Comparador:** reutiliza su conservación existente por usuario y organización. No se crea un segundo motor ni un depósito paralelo de sus datos.
- **Revocación:** el servidor rechaza cada nueva operación sin autoridad vigente. El cliente revalida al recuperar, al volver el foco y cada 20 segundos; no se promete notificación push instantánea ni borrado retroactivo de información ya descargada.
- **Precarga:** código estático registrado, cola acotada, concurrencia, costes residuales y respeto por ahorro de datos. Un import nativo ya iniciado puede terminar su transferencia; se cancelan la cola y sus callbacks.
- **Recursos:** los presupuestos son estimaciones del catálogo, no límites duros de RAM, CPU ni descarga de teselas. La heurística es reproducible y explicable; no afirma optimalidad global.

## Pruebas ejecutadas

| Verificación | Resultado ejecutado | Evidencia |
| --- | --- | --- |
| Línea base backend | 553 PASS, 0 FAIL, 1 SKIP externo optativo | Registro local previo, preservado en el resumen de validación |
| Línea base frontend | 80 PASS, 0 FAIL tras acceso de lectura autorizado para esbuild | Registro local previo |
| Barrera backend antes de frontend | 586 PASS, 0 FAIL, 1 SKIP | `evidence/validation/backend-gate-final.txt` |
| Regresión backend final | **608 PASS, 0 FAIL, 1 SKIP**; 609 casos, 100,18 s | `evidence/validation/backend-final.txt` |
| Regresión frontend final | **94 PASS, 0 FAIL** | `evidence/validation/frontend-final.txt` |
| Compilación Vite | PASS | `evidence/validation/frontend-build.txt` |
| Plan Mongo | PASS sin conexión ni aplicación de índices | `evidence/validation/mongo-plan.txt` |
| Compositor y validador reales | 200 iteraciones, IDs deterministas; p50 2,495 ms, p95 4,382 ms, máximo 49,103 ms | `evidence/validation/composer-performance.json` |
| Navegador con backend real local | **12 recorridos PASS, 0 excepciones JavaScript**; 38 respuestas de manifiesto del servidor real | [E2E, decisiones y medidas](evidence/browser/dorsey-browser.json) |
| Regresión de interfaz nativa | **65 comprobaciones PASS**: inicio 21, seguridad de cuenta 13, comparador 5, continuidad de identidad 7, Explorador 19; cero excepciones | [Evidencias separadas por recorrido](evidence/README.md) |
| Geometría y revisión visual | Escritorio, tablet 768 y móviles 390/320; cinco capturas con mapa renderizado, sin solapamientos de controles ni cabeceras cortadas verticalmente | [Revisión visual y correcciones](VISUAL_REVIEW.md) |

La medición del compositor no incluye Mongo, red ni componentes del navegador. El delta de heap de proceso no es memoria máxima por chunk ni una prueba de capacidad productiva. Vite conserva una advertencia por bundles superiores a 500 KB; no se oculta aumentando su umbral. La disponibilidad y cobertura de los proveedores cartográficos dependen de su servicio y configuración.

El E2E DORSEY utiliza Express, React, Identity, políticas, compositor y Hebra reales sobre un **adaptador Mongo aislado explícito**, con tres identidades y un proyecto sintéticos. No intercepta APIs ni devuelve manifiestos precalculados. La cartografía pública del navegador es real. La búsqueda determinista usa coordenadas aportadas y no se presenta como verificación independiente de una dirección. Los fallos de guardado se inyectan como un 503 de ensayo identificado.

En la ejecución final se midieron 164 respuestas API locales, p50 **4 ms**, p95 **27 ms** y primera apertura del Feed **1304 ms**, incluida la navegación automatizada inicial. Son mediciones de un ensayo local, no SLA ni prueba de carga. Al terminar existían exactamente un proyecto canónico y tres identidades; la tercera membresía se creó únicamente al aceptar la invitación explícita del último recorrido. Los registros sintéticos vivían en el proceso aislado que terminó, no en Atlas.

Los intentos iniciales detectaron una etiqueta residual tras revocación, un rechazo de promesa por cancelación de contexto, colisiones de controles y una medición obsoleta tras cambiar la altura del viewport. Se corrigieron y se repitieron las comprobaciones correspondientes. Una ejecución rechazó una captura por indisponibilidad cartográfica; se conserva en `evidence/iterations/` y no cuenta como aprobada. Los timestamps automáticos están en UTC; la fecha de este cierre corresponde a America/Bogota.

## Matriz de los veinte requisitos

| # | Requisito | Implementación y comprobación | Estado local |
| --- | --- | --- | --- |
| 1 | Feed sin organización | Registro nativo personal, `/feed?context=personal`, autorización y publicación cifrada; `dorseyAuthorization.test.js` y E2E | VALIDADO localmente |
| 2 | Entorno profesional pertinente | Señales del perfil y tarea, capacidades reales; compositor y `dorseyWorld.test.js` | VALIDADO |
| 3 | Profesión sin privilegios | `dorseyPolicy`, DTO de perfiles y pruebas de tokens/preferencias alterados | VALIDADO |
| 4 | Administrador sin autoridad global | Membresía nativa vigente y restricciones entre organizaciones; pruebas de autorización y HTTP | VALIDADO |
| 5 | Colaborador limitado al proyecto | Grant explícito, recurso canónico, listas organizacionales cerradas y revocación | VALIDADO backend y navegador local |
| 6 | Contextos con una identidad | Cambio personal/organización nativo, perfiles propios, invitación real local y cachés por ámbito | VALIDADO |
| 7 | Dos perspectivas del mismo proyecto | Propietario y externo leen el mismo ID; edición independiente con CAS | VALIDADO |
| 8 | Profesión nueva extensible | Profesión libre con tareas registradas, sin nuevo dashboard ni rol | VALIDADO |
| 9 | Precarga sin escrituras | Preparación HTTP sin auditoría/escrituras; scheduler sin transporte de negocio | VALIDADO |
| 10 | Intención obligatoria | Separación `prepare`/`activate` y rechazo de predicción como intención | VALIDADO |
| 11 | Revocación efectiva | Sesión y grants actuales, barreras de escritura, invalidación de manifiestos y referencias | VALIDADO backend y navegador local |
| 12 | Sin fuga por cambio de ámbito | Epoch antes y después de JSON, cancelación, descarte de colas y respuestas tardías incluso 401 | VALIDADO |
| 13 | Dependencias correctas | DAG, cierre obligatorio, rechazo de ciclos e incompatibilidades | VALIDADO |
| 14 | Presupuestos respetados | `z ≤ x ≤ e`, estimaciones normalizadas, carga activa y residual de precarga | VALIDADO en el modelo declarado |
| 15 | Suspensión y recuperación | Hebra, CAS, idempotencia, reinicio del servicio, retención y borradores | VALIDADO en adaptador aislado; Atlas PENDIENTE |
| 16 | Reproducibilidad | Manifiesto canónico, SHA-256, desempate estable y benchmark de 200 ejecuciones | VALIDADO |
| 17 | Recuperación ante red | 503 controlado, input conservado, reintento y recarga; cancelación sin excepción global | VALIDADO |
| 18 | Nada inexistente como operativo | Registro cerrado, validación de contratos y alteraciones aun con hash recalculado | VALIDADO |
| 19 | Móvil | 390×700 y 320×568, tablet 768, teclado, ausencia de desbordamiento y controles sin colisión | VALIDADO en navegador emulado y revisión visual; móvil físico PENDIENTE |
| 20 | Regresión nativa | 608 backend, 94 frontend, build, 65 comprobaciones de interfaz nativa y 12 E2E DORSEY | VALIDADO en el alcance local declarado |

## Pendientes y bloqueos externos

| Actividad | Estado | Evidencia o condición necesaria |
| --- | --- | --- |
| Persistencia real, cifrado y aislamiento de este código en Atlas de pruebas | BLOQUEADO para certificación remota | Conexión protegida vigente exclusiva de pruebas; usuario de datos con `readWrite` solo en esa base, red autorizada y claves Hebra del mismo entorno. No se usaron credenciales antiguas del chat |
| Índices únicos/TTL y concurrencia transaccional en Mongo real | PENDIENTE, dependiente de Atlas | Revisar el plan y autorizar aplicación no destructiva en pruebas; ejecutar conflictos simultáneos y vencimiento/reinicio contra ese servidor |
| Aceptación humana DORSEY sin ayuda | PENDIENTE | Recorrer Feed, perfiles, contexto, borrador, suspensión, recuperación y revocación; la aceptación previa fue de otra demo |
| Móvil físico y evaluación completa de accesibilidad | PENDIENTE | Dispositivo real, lector de pantalla y evaluación adicional; las capturas emuladas no sustituyen estas pruebas |
| Editor visual de preferencias avanzadas | PENDIENTE | `pinned`, `hidden`, `boosted` y `entry` tienen contrato backend; la UI actual ofrece perfiles, profesión libre y ahorro de datos |
| Firma/verificación profesional y GIO | BLOQUEADO por falta de contrato/fuente verificable | No se inventan credenciales, integración ni resultados |
| Publicación, Preview y producción | NO EJECUTADO por instrucción expresa | Requiere autorización nueva; esta entrega se detiene en revisión local |

No se requiere conectar Atlas para revisar el código ni repetir las pruebas aisladas. La validación real se detuvo únicamente en esa operación externa; se completaron las actividades locales independientes. No se declara producción lista.

## Documentación y reproducción

- [Auditoría](AUDIT.md), [arquitectura implementada](ARCHITECTURE.md) y [decisiones técnicas](DECISIONS.md).
- [Modelo matemático y límites de la heurística](MATHEMATICS.md).
- [Contratos, configuración y comandos locales](CONTRACTS.md).
- [Cliente, invalidación y precarga](CLIENT.md).

Commit local de implementación: **`3892be11c671eb59b942ace6d71d6332129ea170`**, con 78 archivos de backend, frontend y pruebas. El [inventario de fuentes, documentación, evidencias y SHA-256](FILES_AND_HASHES.json) registra la base y ese commit. El commit documental posterior conserva este informe y las evidencias; ambos se identifican mediante `git log -2` en la rama local. Los informes históricos permanecen separados y conservan sus resultados originales. La comprobación del checkout original conserva HEAD `ce18b6d`, su rama y las 505 entradas agrupadas/1425 expandidas de cambios preexistentes.
