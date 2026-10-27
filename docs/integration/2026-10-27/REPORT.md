# Integración controlada del comparador — 27 de octubre de 2026

**Preparación local validada. Aceptación remota de staging pendiente. Producción bloqueada.**

**Actualización posterior:** el propietario ya autorizó únicamente Preview protegido y confirmó que la conexión Atlas exclusiva de staging todavía no está disponible. Se verificó la lectura de ambos proyectos protegidos y los alias existentes; no se desplegó ni modificó ningún recurso. La autorización no debe pedirse de nuevo para el mismo alcance. [Estado y evidencia posteriores](approval/STATUS.md). Los puntos de preparación que siguen conservan su contexto histórico.

## Checkout y protección

Se localizó el comparador en el checkout aislado `BACKSTAGE-3.1.0/.vercel/github-publication/repository`. El commit `9e2c0bd84c51b78ccff5376bc32e682522e45c8a` existe y es antecesor de la nueva rama `integration/backstage-comparison-staging-20261027`. No fue necesario duplicarlo, reconstruir el comparador ni hacer cherry-pick.

El checkout original está en `recovery/backstage-2-audit-20261021`, con 505 rutas modificadas. No se escribió en él, no se descartaron cambios, no se eliminaron ramas y no se fusionó con main. El informe abierto en el IDE pertenece a ese checkout anterior.

La línea base nueva pasó con 485 pruebas backend y una live omitida, 51 frontend y compilación. Dieciséis archivos del runtime del comparador mantienen exactamente los hashes del incremento anterior. Por tanto, su aceptación anterior con navegador nativo/Atlas es evidencia histórica vinculada a ese código, **no una aceptación remota nueva**.

## Correcciones de preparación

El script histórico de staging no preparaba todas las variables que ahora exige el runtime. Se incorporó un contrato reutilizado por ese mismo script, sin crear otro despliegue de la plataforma:

- Ambos nombres de base MongoDB deben coincidir.
- Se exigen entorno staging, fingerprint de destino y un fingerprint productivo explícito y distinto.
- Se exige una clave de sesión adecuada, configuración RPC y un keyring Hebra válido suministrado explícitamente. Setup no genera ni sustituye claves Hebra históricas.
- Solo se admiten los IDs conocidos de `backstage-staging-api` y `backstage-staging-web`. Se rechazan producción, nombres alternativos y proyectos no revisados.
- Antes de modificar un proyecto se comprueba su protección para todos los despliegues y que ya esté inicializado. Este flujo no crea proyectos ni tolera un bootstrap productivo.
- El frontend solo puede apuntar a un despliegue backend READY, de su proyecto Preview verificado.
- Los comandos mutantes requieren `--apply`. Los errores de la CLI no publican credenciales ni respuestas crudas.

El indicador técnico `--apply` no concede autorización por sí mismo. El mandato del propietario exige autorización expresa antes de usar credenciales y desplegar.

Cambios: `scripts/stagingContract.js`, `scripts/staging-vercel.js`, `backend/domain/stagingContract.test.js` y `frontend/tests/previewIntegration.test.mjs`. Commits locales de código: `0e05641` y `3cd8020`. Sin dependencias nuevas, Docker o instalaciones GIS adicionales.

## Pruebas y evidencia

Resultado: **489 backend aprobadas y una live omitida; 52 frontend; compilación correcta**. Cuatro pruebas nuevas verifican configuración, cifrado requerido, exclusión de producción, proyectos, protección y argumentos Preview.

La integración nueva usa dos servidores HTTP reales de loopback, el proxy del frontend compilado, la entrada API canónica y los servicios nativos de estudios. El almacenamiento MongoDB y la protección del proveedor son fixtures explícitos. Verifica guardado/reapertura cifrados, 401 sin sesión, 404 entre organizaciones, 403 ante organización falsificada o permiso revocado y 503 cuando la configuración deja de ser válida. También comprueba que el proxy usa el bypass configurado por el servidor y no el enviado por un cliente. **No contacta Atlas ni Vercel y no certifica sus servicios remotos.**

Se prepararon fuentes API Node/Python y frontend sin enlaces a proyectos, con 304 y 198 entradas de manifiesto verificadas. No se incluyeron archivos de entorno ni secretos. La preparación de fuentes no instala ni despliega servicios.

[Auditoría y hashes](evidence/integration.json), [backend](evidence/backend-final.txt), [frontend](evidence/frontend-final.txt), [compilación](evidence/build-baseline.txt), [contrato HTTP](evidence/proxy-contract.txt), [contrato de staging](evidence/staging-contract.txt), [manifiestos](evidence/packaging.json).

## Propuesta concreta para staging

[PREVIEW_PLAN.json](PREVIEW_PLAN.json) identifica el commit de código, los dos directorios preparados y sus hashes de manifiesto. Propone exclusivamente nuevos despliegues Preview protegidos en los dos proyectos de staging ya conocidos. No incluye cambios de alias, publicaciones en GitHub, usuarios/datos reales ni modificaciones productivas.

La operación externa está pendiente de:

1. Autorización expresa del propietario para usar credenciales y desplegar esos paquetes.
2. Una conexión Atlas exclusiva de staging, confirmada como ajena a producción y limitada a su base. La credencial de pruebas auditada tenía `atlasAdmin`; no se reutilizó en esta fase ni se presenta como mínima.
3. Variables de runtime completas y confirmación del origen/custodia de sus claves. No deben compartirse valores por chat.
4. Lectura autorizada del estado actual de ambos proyectos, sus protecciones y la pareja anterior.
5. Validación nativa de registro/sesión de ensayo, estudios, cifrado, separación organizacional y recorrido visual sobre los nuevos URLs inmutables.

El acceso de datos requiere lectura/escritura, colecciones, índices y transacciones únicamente en la base de staging. Si esa base o usuario aún no existen, un administrador Atlas debe crearlos/asignarlos con ese alcance; la conexión de datos existente no concede administración del proyecto. No apareció una herramienta de administración MongoDB Atlas conectada en esta sesión. La aprobación de Vercel por sí sola no resuelve esta dependencia.

La operación Vercel requiere lectura de los dos proyectos/despliegues y autorización para crear despliegues y configurar variables **de Preview** en esos proyectos. No requiere cambiar dominios, alias ni configuraciones productivas. Si falta esa autorización o una condición técnica, se detiene esa operación.

### Reversión

La propuesta conserva la pareja anterior y sus alias. Un Preview nuevo que no pase aceptación no se promueve: se conserva el anterior. No se ejecuta restauración destructiva ni se borra la base de staging. Esta estrategia y los paquetes están preparados; **no se ensayó una reversión remota nueva**.

## Estado de las capacidades

| Capacidad | Clasificación | Alcance comprobado |
|---|---|---|
| Comparador, puntos/áreas y núcleo financiero compartido | IMPLEMENTADA Y VALIDADA | Código y evidencia local de `9e2c0bd`; runtime sin cambios |
| Persistencia cifrada e historial organizacional | IMPLEMENTADA Y VALIDADA | Aceptación Atlas anterior y nueva integración HTTP con almacenamiento de ensayo |
| Preparación segura para los proyectos Preview conocidos | IMPLEMENTADA Y VALIDADA | Contrato local y manifiestos; no prueba un despliegue |
| Nueva versión funcionando en staging remoto | NO VERIFICADA | No se desplegó ni se usaron credenciales |
| Separación/privilegios de Atlas staging y producción | NO VERIFICADA | Requiere acceso autorizado y evidencia externa |
| Ingesta geográfica existente | PARCIALMENTE IMPLEMENTADA | Se conserva; todavía no es una interfaz común de todos los proveedores solicitados |
| Conector y capa sociodemográfica DANE | NO IMPLEMENTADA | Solo investigación preliminar; metadatos consultados respondieron 503 |
| Conectores oficiales completos IGAC, GeoMedellín e IDEAM | NO IMPLEMENTADA | No se atribuye al acceso remoto genérico una integración sectorial completa |
| Inteligencia inmobiliaria/gastronómica completa | PARCIALMENTE IMPLEMENTADA | Núcleo inicial; faltan fuentes y métodos sectoriales documentados |

## Continuación

Primero debe cerrarse la aceptación remota del comparador. Se conserva el orden solicitado: después, interfaz común de conectores, primer conector DANE funcional y capa integrada al Explorador, y luego los demás proveedores. [Investigación y decisiones preliminares](DANE_SOURCE_RESEARCH.md).

No se añadieron pantallas ficticias ni se adelantó un conector sin validar el hito anterior. No se publicaron commits, no se modificó una base compartida y producción permanece sin intervenciones de esta fase.
