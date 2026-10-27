# BACKSTAGE Intelligence: cierre de Preview protegido

**Estado: parcialmente completado; despliegue bloqueado por Atlas de staging.** La autorización expresa está vigente para `backstage-staging-api` y `backstage-staging-web`. No se crearon despliegues, se cambiaron alias, se publicaron cambios en GitHub ni se modificó producción en este incremento.

El propietario respondió «Crearé el usuario y configuraré Vercel Preview». Es una acción pendiente; no acredita que el nuevo usuario ya exista. La identidad anterior con privilegios globales está expresamente excluida y no se volvió a utilizar. No se realizaron conexiones Atlas durante este incremento.

El trabajo conserva `9e2c0bd` y se realiza en `integration/backstage-comparison-staging-20261027`, dentro del checkout aislado. No se sobrescribió el checkout original. El [plan anterior](PREVIEW_PLAN.json) y los informes previos conservan sus fechas; este informe registra la continuación autorizada. [Evidencia de esta ejecución](execution/PREVIEW_EXECUTION.json).

## Matriz de preparación

| Comprobación | Estado | Evidencia y alcance |
|---|---|---|
| Identidad de los dos proyectos Vercel y protección de acceso | **verificado** | Lectura autenticada con CLI: IDs previstos, protección para todos los despliegues y sin enlace Git. |
| Alcance de los secretos en Vercel | **verificado** | Metadata de 18 variables API y 2 web: exclusivamente Preview. URI, JWT, Hebra, RPC y bypass figuran como `sensitive`. No se solicitaron valores ni descifrados. |
| Alias existentes y producción | **verificado** | Cuatro alias coinciden con la referencia anterior; cero mutaciones de recursos cloud. Esta comprobación no sustituye una auditoría general de producción. |
| Cuenta exclusiva Atlas | **bloqueado** | No hay conexión administrativa, CLI Atlas ni configuración administrativa disponible. Falta verificar `backstage_staging_app`, único rol `readWrite` sobre `backstage_staging_20261027`. |
| Clúster/proyecto de staging y acceso de red | **bloqueado** | Requiere metadata del plano de administración de Atlas; no puede deducirse de los privilegios de la aplicación. |
| Destinos de runtime fijados | **pendiente** | Faltan `BACKSTAGE_STAGING_TARGET_SHA256` y `BACKSTAGE_PRODUCTION_TARGET_SHA256` en la metadata Preview observada. Los nombres y valores de base deben coincidir. |
| Cifrado, autenticación, aislamiento y contrato HTTP local | **verificado** | Regresión backend/frontend aprobada. Las pruebas usan almacenamiento/hosting aislados; no certifican el nuevo Atlas o Vercel remoto. |
| Verificación de permisos antes de configurar y desplegar | **verificado** | Pruebas de rechazo de identidad/base/TLS incorrectos, permisos globales, comprobaciones incompletas y diarios antiguos/vencidos. Se verificó el bloqueo sin credenciales; no se intentó conectar con la cuenta anterior. |
| Compilación y fuentes de entrega | **verificado** | 498 backend aprobadas, una externa omitida; 52 frontend y build aprobados. Los paquetes preparados API/web conservan 304/198 archivos y sus hashes; sus entradas de runtime coinciden con el repositorio actual. |
| Esquema, persistencia, sesiones y cifrado en la nueva base Atlas | **bloqueado** | Falta la identidad válida y acceso de red. Solo se inicializará una base de ensayo autorizada; no se usarán datos reales. |
| Nueva pareja Preview y aceptación en navegador | **bloqueado** | Depende de los controles anteriores. No existe una URL nueva de frontend o backend en este incremento. |
| Rotación de la contraseña compartida anteriormente | **pendiente** | Primero identificar consumidores y coordinar la sustitución. No se cambió la contraseña ni se reutilizó en la aplicación. |

Los estados anteriores están respaldados por [metadata y resultados estructurados](execution/PREVIEW_EXECUTION.json), [backend](execution/backend-final.txt), [frontend](execution/frontend-final.txt) y [compilación](execution/build-final.txt). El aviso del compilador sobre fragmentos mayores de 500 kB sigue presente; no impide compilar y no acredita rendimiento remoto. La prueba OSRM de red es optativa y permaneció omitida.

## Cambios implementados

`scripts/vercelSession.js` usa la sesión del CLI disponible. Se comprobó contra Vercel mediante solicitudes de lectura. Sustituye la lectura directa del token heredado que había recibido HTTP 403; no se asumió que hicieran falta permisos adicionales. Los cuerpos con secretos viajan por stdin, sin shell ni valores secretos en argumentos. Los errores no incluyen respuestas crudas del proveedor. Las escrituras están preparadas y probadas con un proceso de ensayo, pero no se ejecutaron contra Vercel.

`scripts/stagingAtlasPreflight.js` exige el usuario, base, URI Atlas con TLS y destinos fijados antes de construir un cliente. Solo ejecuta `connectionStatus` con `showPrivileges`; exige el único rol autorizado y rechaza privilegios sobre otros recursos o bases. Reutiliza la configuración DNS existente. El informe no contiene URI, contraseña ni documentos. La prueba de unidad verifica que una cuenta prohibida no llega a construir el cliente. **La conexión con el usuario nuevo sigue sin verificarse.**

`scripts/staging-vercel.js` verifica los permisos en vivo antes de configurar Preview y registra esa comprobación únicamente después de completar la configuración API. Rechaza despliegues que carezcan de esa evidencia, apunten a otra identidad/base/destino o cuya comprobación tenga más de una hora. Una comprobación antigua no puede habilitar una configuración incompleta. Este diario operativo no reemplaza la evidencia administrativa sobre clúster/red ni la aceptación posterior. Se conservan las claves Hebra explícitas; no se sustituyen automáticamente. Se retiraron el modo debug de despliegue, la copia cruda de salidas del proveedor y la carga automática de `.env` en setup.

Los motores, el Explorador y el comparador conservan sus fuentes de runtime. No se reconstruyeron capacidades ni se añadieron instalaciones.

## Intervención necesaria en Atlas

1. Entrar al proyecto Atlas destinado a staging. Priorizar un proyecto y clúster separados de producción; registrar sus identificadores, sin credenciales. Para administrar usuarios se requiere `Project Database Access Admin` o un rol superior autorizado. No se intentará obtener ese acceso mediante la cuenta de aplicación. [Permisos oficiales](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/).
2. Crear `backstage_staging_app` con contraseña nueva, SCRAM y **solo** la pareja `readWrite` / `backstage_staging_20261027`. Limitar su acceso al clúster de staging mediante **Restrict Access to Specific Clusters**. No seleccionar permisos sobre todas las bases ni añadir roles administrativos. No hace falta introducir datos operativos para crear la base: el esquema se preparará después de verificar el destino y su autorización.
3. Revisar **Network Access** y permitir únicamente los orígenes autorizados para las pruebas y las salidas de la aplicación. No adoptar `0.0.0.0/0` como acceso permanente. Para administrar esa lista se requiere `Project Network Access Manager` o `Project Owner`. Falta confirmar qué salida de red usará Vercel; no se inventaron IP ni se abrieron redes. [Permisos y lista de acceso](https://www.mongodb.com/docs/atlas/security/ip-access-list/).
4. En **Vercel → backstage-staging-api → Settings → Environment Variables → Preview**, guardar `MONGODB_URI` como secreto `sensitive`, con el usuario nuevo y el clúster aprobado. Establecer `MONGODB_DB` y `MONGODB_SPATIAL_DB` en `backstage_staging_20261027`. No asignar estos valores a Production, Development ni al frontend. No concatenar el formato SRV y la lista de servidores.
5. Confirmar los identificadores del proyecto/clúster y que la configuración terminó, sin enviar contraseñas. Aportar por un mecanismo seguro la posibilidad de ejecutar la comprobación con esa identidad. Un secreto `sensitive` ya guardado no puede releerse: no se intentará extraerlo ni reducir su protección. Puede verificarse desde un proceso autorizado que reciba la credencial en memoria al configurarla; el comando disponible es `node scripts/stagingAtlasPreflight.js`, sin contraseña en argumentos ni archivos. [Comportamiento de secretos en Vercel](https://vercel.com/academy/optimize-your-vercel-account/sensitive-env-vars).

No se pide nueva autorización Preview. Falta el acceso técnico que permita verificar sus condiciones. La herramienta no descarga secretos a `.env` ni solicita contraseñas por chat.

## Continuación al disponer del acceso

Comprobar roles efectivos y destino con la cuenta nueva; contrastar la separación del clúster y la red en Atlas. Configurar las dos huellas de runtime a partir de los destinos comprobados, sin inventar un hash de producción. La huella usa autoridad del servidor sin credenciales y nombre de base; acredita la pareja servidor/base, no por sí sola la separación física del clúster.

Preparar el esquema únicamente en la base sintética autorizada. Validar transacciones, persistencia, recuperación, sesiones, aislamiento entre organizaciones y Hebra. Mantener la custodia y las claves históricas necesarias. Con todos los requisitos verificados, crear primero el Preview API, enlazar su URL inmutable desde el proxy web, crear el Preview web y ejecutar aceptación nativa en navegador. No cambiar alias. Una compilación aprobada no sustituye estas pruebas.

**Frontend nuevo:** no desplegado; URL pendiente. **Backend nuevo:** no desplegado; URL pendiente. Las publicaciones anteriores permanecen intactas. La reversión de este incremento consiste en conservarlas y no promover una pareja no aceptada; no se ejecutó reversión ni eliminación de despliegues. Producción sigue sin autorización para esta entrega y no se declara lista.
