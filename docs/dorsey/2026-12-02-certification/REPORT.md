# DORSEY: certificación técnica del 2 de diciembre de 2026

Fecha: **2 de diciembre de 2026, America/Bogota**. Rama local `feature/dorsey-20261115`, base `fc0a0b544a5dfeea84c831ed0dc69b465a717405`. El [informe histórico](../2026-11-15/REPORT.md) y sus evidencias se conservan. Este documento registra únicamente la nueva ejecución.

**Validación técnica del alcance automatizado: PASS. Candidato a Preview: BLOCKED.** Pasaron **630 pruebas backend, 100 frontend, 65 comprobaciones nativas de navegador, 15 DORSEY y 25 verificaciones reales en Atlas**. Una integración externa opcional fue omitida. Build y auditorías completas de dependencias aprobados. La aceptación humana independiente, el móvil físico, la custodia de claves alojadas y la protección actual del proveedor todavía no están acreditados. No se hizo push, merge ni despliegue; no se modificó producción. Código fijado en el commit local `9c0d1a6`.

## Arquitectura y alcance

Se conservan el compositor y catálogo DORSEY, el Explorador Territorial, la identidad nativa, la autorización por recurso y contexto, y Hebra. La interfaz materializa componentes registrados; no ejecuta código recibido del servidor. Las preferencias no conceden membresías ni permisos. Proyectos y activos siguen siendo objetos canónicos: guardar un entorno conserva su estado y borradores, sin crear registros de negocio implícitamente.

Se distinguen tres entornos de evidencia:

- Las suites y los recorridos locales usan adaptadores Mongo aislados explícitos. Comprueban componentes, políticas y HTTP reales, pero no certifican Atlas.
- El ejecutor Atlas utiliza el proyecto autorizado `BACKSTAGE-STAGING`, un usuario temporal real con `readWrite` solo sobre una base desechable nueva y un único clúster. TLS valida certificados y nombres. Las claves sintéticas JWT y Hebra se generan en memoria y no acreditan las claves alojadas del producto.
- Los paquetes de Preview se preparan offline. El contrato no acredita la protección alojada, secretos, accesos ni reversión del proveedor y no concede autorización de despliegue.

## Defectos corregidos y regresiones

| Defecto reproducido | Corrección | Evidencia |
| --- | --- | --- |
| Decisiones paralelas con la misma sesión transaccional Mongo | Evaluación secuencial cuando hay sesión; las lecturas independientes conservan paralelismo | [Revisión backend](BACKEND_REVIEW.md), prueba roja anterior y verde posterior |
| Un mundo podía caducar entre dos lecturas y provocar un error 500 | Comprobación de la segunda lectura y rechazo 404 | Prueba con reloj determinista en la revisión backend |
| Campos de zonas sin nombre accesible y acciones incompatibles con el rol | Etiquetas asociadas; consulta, edición y eliminación coherentes con el permiso existente del servidor | [Revisión UX](UX_REVIEW.md), renderizado SSR y DOM vivo |
| Abrir/suspender/recuperar dejaba el foco en un control desmontado | Destinos de foco explícitos; escribir o guardar no roba el foco | Recorrido DORSEY, casos `02a` y auditorías DOM |
| El formulario de proyecto desaparecía tras el primer PATCH parcial | Fusión de los campos confirmados con el registro leído; confirmación y bloqueo del doble envío | Dos cambios consecutivos sobre el mismo proyecto, caso `09a` |
| Consultas fallidas de sesiones/MFA se ocultaban o dejaban carga indefinida | Error específico, reintento independiente y conservación del último resultado válido | Cuatro fallos 503 deliberados del servidor loopback, caso `06a` |
| El nombre inicial de la base de certificación excedía el límite de Atlas Free | Namespace de 36 bytes y rechazo previo por longitud UTF-8 | Contratos negativos del ejecutor; intentos previos conservados |
| Snapshots incluían scripts/fixtures de navegador y suites Python innecesarias | Exclusión de esas fuentes de ensayo, conservando entradas y motores existentes | Pruebas reales de los preparadores con directorios temporales declarados |
| Un snapshot antiguo podía conservar dependencias o fuentes desactualizadas | Cotejo completo de lockfiles y cada fuente copiada con el checkout | Regresión del contrato de Preview y rechazo de ambos paquetes anteriores |

También se corrigieron los avisos conocidos de dependencias mediante cambios dirigidos y compatibles. [Backend](BACKEND_SECURITY.md) y [frontend](FRONTEND_SECURITY.md) conservan versiones, avisos primarios, cambios de lockfile y auditorías. Una auditoría sin avisos conocidos no equivale a una prueba de penetración ni demuestra ausencia de vulnerabilidades desconocidas.

## Resultados y matriz de preparación

Los estados significan: **PASS**, evidencia aprobada en el alcance indicado; **FAIL**, defecto reproducible; **BLOCKED**, una dependencia impide la comprobación; **NOT TESTED**, no se ejecutó. No se trasladan aprobaciones de versiones anteriores.

| Criterio | Estado | Evidencia y límite |
| --- | --- | --- |
| Regresión backend posterior a correcciones | PASS | 630 PASS, cero fallos y una integración externa opcional omitida; `evidence/validation/backend-regression.txt` |
| Frontend posterior al parche de React Router | PASS | 100 pruebas, cero fallos; [auditoría frontend](FRONTEND_SECURITY.md) |
| Build final local | PASS | Compilación posterior al parche; conserva el aviso de chunks superiores a 500 kB |
| Dependencias backend y frontend, incluidas las de desarrollo | PASS | Auditorías completas reportan cero vulnerabilidades conocidas; alcance limitado a avisos publicados |
| Recorrido automatizado DORSEY | PASS | 15 comprobaciones repetidas con el build y lockfile finales, HTTP nativo y Mongo aislado declarado; `evidence/browser-final/dorsey-browser.json` |
| Regresión nativa de interfaz | PASS | 65 comprobaciones repetidas: 21 navegación, 13 seguridad de cuenta, 5 comparador, 7 continuidad de identidad y 19 Explorador; `evidence/native-final` |
| Autorización y aislamiento local | PASS | Identidades personales, concesiones de proyecto, IDOR/BOLA y revocación en suites y navegador |
| Responsive y accesibilidad técnica acotada | PASS | DOM vivo, teclado, foco y capturas de 1440, 768, 390 y 320 px; no es auditoría WCAG integral |
| TLS de Atlas de pruebas y proyecto autorizado | PASS | Evidencias sanitizadas de control y plano de datos, sin URI ni credenciales |
| Usuario mínimo y red de la ejecución | PASS | `readWrite` solo sobre la base efímera, ámbito de un clúster y admisión `/32` temporal autorizada; sin acceso general |
| Separación de los entornos alojados frente a producción | BLOCKED | La base efímera y su usuario están aislados; falta contrastar configuración, recursos y huellas del Preview alojado con producción |
| Persistencia cifrada e aislamiento HTTP en Atlas | PASS | [25 verificaciones reales finales](evidence/atlas/execution.json), incluida recuperación desde un proceso Node independiente |
| Caducidad, concurrencia, revocación y auditoría integral en Atlas | PASS | TTL lógico antes de borrado físico, TTL físico observado, sesiones/concesiones vencidas y revocadas, ocho casos concurrentes y tres cadenas de auditoría |
| Limpieza del ensayo interrumpido de Atlas | PASS | 14 colecciones propias y los dos usuarios temporales retirados; sentinel y vaciado verificados |
| Limpieza del ensayo final y de su red | PASS | 14 colecciones y usuario retirados; regla `/32` propia eliminada antes de caducar, conservando las reglas anteriores |
| Cifrado de campos y vinculación criptográfica | PASS | AES-256-GCM, ausencia del contenido privado en BSON y rechazo de otra identidad como AAD en Atlas |
| Cifrado de discos del proveedor, inspección independiente | NOT TESTED | No se confunde documentación del proveedor con evidencia de inspección del clúster |
| Separación de claves alojadas y recuperación del anillo real | BLOCKED | Se requieren metadatos/atestación del almacén autorizado de staging y comparación con producción sin divulgar valores |
| Respaldos y restauración administrada del producto | NOT TESTED | La eliminación de una base de ensayo y la recuperación de un mundo no acreditan un respaldo completo |
| Carga controlada de Atlas | PASS | 24 respuestas HTTP correctas con dos trabajadores y pausas de 500 ms; revisión/estado coinciden; no se afirma capacidad productiva |
| Aceptación humana independiente en escritorio | NOT TESTED | [Protocolo y registro](HUMAN_ACCEPTANCE.md); no hay observación nueva de un evaluador |
| Aceptación en móvil físico | NOT TESTED | La emulación responsive no sustituye un dispositivo físico |
| Paquetes y contrato offline de Preview | PASS | API 359 archivos y web 210, regenerados con las fuentes y dependencias finales; diez regresiones del contrato aprobadas; [plan](PREVIEW_PLAN.md) |
| Protección/autorización y reversión alojadas de Preview | NOT TESTED | No se accedió a Vercel ni se cambiaron URLs o alias |
| Autorización para publicar el candidato final | BLOCKED | El mandato exige una autorización expresa posterior; este trabajo no la solicita ni la presupone |

## Atlas: seguridad, intentos y limpieza

La configuración local antigua apuntaba a otro clúster y no acreditaba mínimo privilegio. No se utilizó para escribir ni se copiaron sus claves. Solo se reutilizó la configuración explícita de resolución DNS cuando fue necesaria.

El propietario autorizó consultar la IP pública y admitir únicamente esa IPv4 `/32` durante dos horas en staging. La entrada se añadió con caducidad automática, comentario propio y conservación de las reglas anteriores. No se abrió `0.0.0.0/0`, no se contrataron servicios ni se cambiaron redes productivas. La primera consulta de IP había sido rechazada por la revisión automática; solo se ejecutó después de recibir esta autorización específica.

Los tres primeros intentos fueron rechazados antes de crear colecciones por un nombre de base demasiado largo. La documentación oficial de [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) establece un máximo de 38 bytes; el nombre anterior tenía 43, el nuevo tiene 36. El diagnóstico que distinguió `connect` de `ping` permitió identificar el problema sin imprimir mensajes con datos sensibles. Sus usuarios se retiraron. Las evidencias `attempt-01` a `attempt-03` se conservan sin convertirlas en resultados satisfactorios.

El cuarto intento aprobó conexión, esquema, identidad, Feed privado cifrado, rechazo entre organizaciones, AAD y reinicio independiente. Una aserción posterior interrumpió el recorrido y la limpieza inicial no quedó confirmada. La recuperación comprobó el nonce y el sentinel de propiedad y retiró exclusivamente sus 14 colecciones; también confirmó la retirada del usuario original y del usuario mínimo de recuperación. [Evidencia de limpieza](evidence/atlas/attempt-04-recovery-cleanup.json). No se borró una base compartida ni se reescribieron contadores de otras ejecuciones.

La quinta ejecución final terminó **PASS, 25/25**, con estado y revisión coherentes, ocho casos de concurrencia, idempotencia y rollback real tras insertar auditoría; revocación confirmada antes de liberar una escritura previamente autorizada; rechazo del mundo antiguo y de nuevas escrituras; dos cadenas organizacionales y una personal completas. El TTL físico se observó en seis segundos y se comprobó antes el rechazo lógico con el documento aún presente. Se cerró el cliente y se recuperaron preferencias mediante otra conexión autenticada. [Resultado](evidence/atlas/execution.json) y [control y retirada del usuario](evidence/atlas/control-plane-execution.json).

La primera autenticación de esa ejecución necesitó reintento tras crear el usuario; el siguiente intento funcionó. El diagnóstico `latest_HTTP_rejection` que conserva el resultado final corresponde al rechazo **esperado** de una sesión vencida/revocada; no es un fallo del verificador. La interrupción del cuarto intento se conserva como incidente del ensayo: no se atribuye una causa que sus registros iniciales no permitían demostrar. La nueva ejecución incorpora diagnóstico sanitizado por etapa y completó el recorrido sin ese fallo.

Se retiraron las 14 colecciones del ensayo final, su usuario efímero y la entrada `/32` propia a las **12:15 America/Bogota**, antes de su caducidad. [Evidencia de red](evidence/atlas/network-cleanup.json). La autorización de red fue temporal para este equipo; no constituye conectividad permanente de Vercel ni configuración del usuario alojado de Preview.

El ejecutor comienza en modo plan sin conexión. Para ejecutar exige modo de prueba explícito, base nueva vacía, autorización administrativa reciente vinculada por hashes a host/base/usuario y TLS seguro. La limpieza rechaza colecciones desconocidas, verifica propiedad y nunca usa `dropDatabase`. Las credenciales se transfieren por memoria/stdin y no se registran. El TTL físico se observa con un límite de 120 segundos y separado del rechazo lógico; el [monitor TTL de MongoDB](https://www.mongodb.com/docs/manual/core/index-ttl/) es asíncrono y un plazo observado no garantiza el mismo tiempo bajo cualquier carga.

## Experiencia y rendimiento

Las capturas finales verificables están en [evidence/browser-final](evidence/browser-final), además de las iniciales conservadas. La revisión visual comprobó mapa principal, controles de vista y navegación, tarjeta contextual y atribución sin solapamiento. En 320 px aumenta la densidad y algunas etiquetas se distribuyen en varias líneas; sigue pendiente comprobar comprensión y manejo con una persona en un teléfono físico. Se conservó la identidad visual de BACKSTAGE.

El navegador DORSEY inicial realizó 185 respuestas locales, con p50 de 3 ms y p95 de 20 ms. Es un ensayo local con adaptador de almacenamiento declarado; no es un SLA ni una medición de Vercel/Atlas. El benchmark del compositor ejecuta 200 composiciones reales deterministas sin red ni base; sus métricas y límites se conservarán en la evidencia final. El tamaño del bundle sigue requiriendo seguimiento; no se cambió el umbral para ocultar el aviso.

En la carga real Atlas, 24 GET con dos trabajadores tuvieron p50 **2669,2 ms**, p95 **3179,2 ms** y máximo **3483,9 ms**; todas las respuestas conservaron estado y revisión. Estas latencias corresponden al entorno gratuito de pruebas, sin umbral comercial aprobado. El benchmark puro de 200 composiciones tuvo p50 **1,704 ms**, p95 **3,220 ms** y máximo **3,911 ms**. Son cargas distintas; ninguna acredita rendimiento productivo ni tiempos de una persona.

El [protocolo humano](HUMAN_ACCEPTANCE.md) separa preparación del moderador y objetivos del participante. La confirmación previa del usuario correspondía a otra demo: no se reutiliza como aceptación de esta versión. Se necesitan seis tareas completas en escritorio y seis en móvil físico, observadas y sin instrucciones de interfaz durante el recorrido.

## Pendientes y reproducción

1. Verificar custodia de claves y configuración alojada mediante acceso al almacén autorizado. El usuario de datos mínimo no concede administración de esos servicios.
2. Proporcionar entorno de revisión autorizado, evaluador de escritorio y móvil físico. No se abre un túnel público ni se despliega para suplirlos sin autorización.
3. Verificar protección del proveedor, separación con producción y reversión de la pareja API/web antes de solicitar autorización expresa de Preview. Producción sigue fuera del alcance.

Los archivos modificados y sus SHA-256 se enumeran en [FILES_AND_HASHES.json](FILES_AND_HASHES.json). Las evidencias anteriores y las finales se distinguen por ruta y fecha. El checkout original, con sus cambios previos, se conserva; este desarrollo ocurrió en la copia aislada ya existente.

Las pruebas reproducibles del repositorio son `node backend/scripts/run-regression.js --test-concurrency=1`, `npm test` en frontend, `vite build`, los harnesses `dorsey-browser.mjs`, `core-browser-regression.mjs` y `soi-browser-smoke.mjs --explorer-phase2`. Los motores Python se probaron con el intérprete y las bibliotecas ligeras ya existentes; no se instaló Docker ni infraestructura adicional. Los harnesses locales usan fixtures declarados y sus destinos de evidencia se confinan a `docs`, preservando noviembre. El ejecutor `backend/scripts/verify-dorsey-atlas.js` sin opciones documenta los gates para una nueva ejecución autorizada; nunca se debe reutilizar la conexión productiva para satisfacerlos.

El acceso externo mínimo pendiente corresponde a **consultar los metadatos y la protección de ambos proyectos Vercel de staging**, comprobar el ámbito de sus variables en el almacén autorizado y comparar huellas con producción sin extraer valores a evidencias. Cualquier cambio de configuración, prueba de reversión alojada o despliegue queda fuera de esta ejecución. La restauración de un respaldo completo requiere su propia instancia aislada y autorización; no se extrapola desde las pruebas de persistencia de DORSEY.
