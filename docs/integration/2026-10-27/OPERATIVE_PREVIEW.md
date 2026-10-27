# BACKSTAGE Intelligence: Preview protegido operativo

**Redespliegue comprobado el 27 de octubre de 2026, 5:17 p. m., hora de Bogotá.** La web y la API completas están desplegadas y aceptadas con MongoDB Atlas de staging. La conexión funciona con Vercel Hobby y Atlas M0, sin contratar servicios ni habilitar `0.0.0.0/0`. Este resultado habilita pruebas protegidas; producción y los datos reales continúan fuera del alcance autorizado.

- **Web:** https://backstage-staging-11wbor7p2-franciscogloopez-8505s-projects.vercel.app
- **API:** https://backstage-staging-qt0lfdgyf-franciscogloopez-8505s-projects.vercel.app
- **Código desplegado:** `ac21ce177b40beb95af56d3c63bf4bf18729c59e`, con runtime idéntico a `f90616abf4375c64a2d9d389a01460c0324eb70d`.
- **Acceso:** cuenta autorizada en Vercel y autenticación nativa de BACKSTAGE. El enlace conserva protección SSO; no es una publicación abierta. Los usuarios sintéticos de aceptación se eliminaron.

Los alias anteriores siguen apuntando a sus despliegues originales. No se publicó en GitHub ni se cambió producción. Se trabajó en el checkout aislado `integration/backstage-comparison-staging-20261027`, conservando los cambios del checkout original. El [plan inicial](PREVIEW_PLAN.json), las autorizaciones y las evidencias históricas conservan sus fechas; la [evidencia actual](execution/live/INDEX.json) sustituye el estado anterior de bloqueo.

El redespliegue solicitado creó esta nueva pareja con el mismo runtime ya aceptado. Pasaron diez comprobaciones nuevas de despliegue, HTTP, Atlas, protección y manifiestos. Las 13 comprobaciones remotas y 16 de navegador de la matriz corresponden a la pareja anterior del mismo código; no se repitió esa batería completa para las nuevas URLs. [Evidencia de este redespliegue](execution/redeploy-2213/README.md).

## Matriz de preparación

| Comprobación | Estado | Evidencia y alcance |
|---|---|---|
| Web/API completas y protección de Preview | **verificado** | Ambos despliegues `READY`, proyectos previstos, SSO en todos los despliegues. Solicitud sin acceso Vercel: 302. [Proveedor y salud actual](execution/redeploy-2213/verification.json). |
| Proyecto, clúster, usuario y base de staging | **verificado** | Proyecto `BACKSTAGE-STAGING` / `6ae0e2120349e62a8663053c`, clúster `6ae0e23c0349e62a8663ebe8`, base `backstage_staging_20261027`. Usuario `backstage_staging_app`: solo `readWrite` sobre esa base, restringido a `Cluster0`. Plano administrativo y permisos efectivos contrastados. |
| Persistencia y esquema | **verificado** | Base inicialmente vacía, esquema 2 y 68 colecciones inicializadas; prueba acotada de escritura/lectura/eliminación. Guardado y recuperación remotos reales. [Aceptación](execution/live/remote-acceptance-sanitized.json). |
| Conexión gratuita sin acceso mundial | **verificado** | Admisión y renovación automática de `/32` individuales comprobadas desde Vercel. Entradas administradas de dos horas, renovables durante el uso. Las reglas manuales permanecen intactas. [Renovación real](execution/live/current-ip-renewal-sanitized.json). |
| Identidad técnica para la red | **verificado** | Solo `GROUP_NETWORK_ACCESS_MANAGER` en staging; sin permisos de documentos ni concesiones a otros proyectos. Se creó después de la prueba autorizada. [Alcance y caducidad](execution/live/network-identity-sanitized.json). |
| Secretos y configuración por entorno | **verificado** | URI, JWT, claves Hebra, RPC, credencial de red y bypass como `sensitive`, exclusivamente Preview y en el servidor correspondiente. No se guardaron valores en evidencias, argumentos o archivos de entrega. [Metadata](execution/live/final-provider-sanitized.json). |
| Autenticación, cifrado y aislamiento | **verificado** | Contraseña incorrecta rechazada; sesión válida aceptada; acceso anónimo 401; organización ajena 404; contexto suplantado y rol revocado 403. Registro cifrado en Atlas y recuperación con integridad; auditoría Hebra válida. |
| Recorrido real del Explorador | **verificado** | 16 comprobaciones con Chrome, MapLibre real, API desplegada y Atlas: puntos, polígonos, círculo geodésico, edición, historial, datos financieros y continuidad en 2D/3D/globo. Cero errores de ejecución; sin respuestas API interceptadas. [Navegador](execution/live/remote-browser.json), [captura revisada](execution/live/remote-results.png). |
| Regresión y compilación | **verificado** | 509 backend aprobadas de 510; una ruta OSRM externa optativa omitida. 52 frontend aprobadas y build correcto. [Backend](execution/live/backend-release-final.txt), [frontend](execution/live/frontend-release-final.txt), [build](execution/live/build-summary.json). |
| Rotación de la contraseña expuesta | **verificado** | El propietario confirmó que solo se compartió para este trabajo. Contraseña sustituida mediante administración Atlas; la anterior no se reutilizó. Roles y ámbitos preservados; Backstage conserva el usuario mínimo nuevo. [Rotación](execution/live/exposed-user-rotation-sanitized.json). |
| Limpieza de aceptación | **verificado** | Se retiraron dos usuarios, dos organizaciones y doce estudios propios; sesión eliminada devuelve 401. Se conservaron esquema, contadores y metadata operativa global/TTL; no se eliminaron colecciones. [Limpieza](execution/live/synthetic-cleanup-sanitized.json). |
| Alias, versiones anteriores y producción | **verificado** | Los cuatro alias coinciden con la referencia; cero cambios productivos o GitHub. Esta comprobación no certifica la infraestructura productiva completa. |
| Capacidad, continuidad y SLA de la alternativa gratuita | **pendiente** | Se validó funcionamiento y renovación, sin prueba de carga ni garantía de continuidad. La propagación de red produjo 503 transitorios y requirió repetir solicitudes. |
| Rotación futura de la identidad de red | **pendiente** | El secreto vence **2027-01-25 21:03:27 UTC**. Debe sustituirse antes de esa fecha; no se implementó autorrotación de esa credencial. |
| Operación productiva y datos reales | **bloqueado** | Fuera de esta autorización. Continúan pendientes controles productivos de Atlas, respaldo/restauración, custodia y recuperación de claves, correo, alertas independientes, capacidad, aceptación y reversión. No se declara producción lista. |

## Funcionamiento y límites de la conexión

`backend/infrastructure/atlasNetworkAdmission.js` valida primero entorno Preview, proyecto/clúster autorizado, usuario, base y huella del destino. Rechaza configuraciones TLS inseguras. Dos servicios HTTPS fijos deben observar la misma IPv4 pública; no acepta una IP aportada en la solicitud del usuario. Con la cuenta técnica limitada, incorpora únicamente esa dirección como `/32`, comprueba la entrada y espera su estado activo en Atlas. Las entradas propias caducan a las dos horas y se renuevan; las entradas manuales no se modifican. No requiere que el equipo del desarrollador permanezca encendido.

La cache es de un minuto por instancia y la renovación se inicia al atender solicitudes; no existe un proceso residente gratuito ni una IP fija. Tras inactividad, cambio de salida, caída de los servicios de descubrimiento o propagación de Atlas puede haber espera y respuestas 503. La dirección observada por HTTPS tampoco garantiza que toda conexión TCP use esa misma salida: ante discrepancias se rechaza la conexión y no se amplía la red. La admisión limita a 40 las entradas propias observadas; ese control por instantánea no es una cuota distribuida atómica. La aceptación ejecutada no acredita comportamiento bajo alta concurrencia.

La cuenta técnica tiene una responsabilidad administrativa real sobre la red de **ese proyecto**; su secreto debe custodiarse y rotarse. No equivale al usuario de datos ni concede administración de usuarios o acceso documental. No se emplearon servicios de pago, pruebas comerciales, IP estáticas o redes abiertas. El objetivo US$0 depende de permanecer dentro de las cuotas y condiciones de los planes gratuitos existentes. [Salidas de Vercel](https://vercel.com/kb/guide/how-to-allowlist-deployment-ip-address), [lista de acceso Atlas](https://www.mongodb.com/docs/atlas/security/ip-access-list/), [cuentas de servicio](https://www.mongodb.com/docs/atlas/api/service-accounts/overview/).

Durante la aceptación cambió la IP pública del equipo local y su conexión MongoDB fue rechazada. No se agregó esa nueva IP. Las comprobaciones pendientes de cifrado, revocación, auditoría y limpieza se ejecutaron desde un Preview auxiliar protegido del mismo proyecto, con comprobación adicional de secreto RPC y operaciones acotadas a las dos identidades sintéticas. Ese despliegue auxiliar se retiró al terminar; no forma parte de las URLs operativas. [Retiro comprobado](execution/live/validation-retirement-sanitized.json).

## Cambios y decisiones

Se reutilizaron Identity, Hebra, el almacenamiento MongoDB, los motores y el Explorador existentes. Se añadió la admisión de red descrita y su cobertura de rechazo, renovación y preservación de reglas. También se corrigió la redirección del directorio estático `assets`, que podía interceptar la ruta nativa `/api/assets` al servir el frontend compilado.

El empaquetado verifica manifiestos y despliega desde directorios sin repositorio Git, con los dos IDs permitidos y destino Preview. Se prohíbe modificar alias desde la herramienta de staging. La API completa contiene 307 archivos de manifiesto y la web 198; [registro de entrega actual](execution/redeploy-2213/deployment.json). Las salidas crudas del proveedor no se guardan y el proxy web conserva su credencial de acceso al backend exclusivamente en servidor.

La separación de staging se comprueba positivamente con los IDs administrativos, host, base y credencial mínima autorizados. La revisión automática rechazó leer una URI productiva para derivar su huella; esa operación no se ejecutó. Se descartó ese procedimiento y se mantuvieron las restricciones del runtime productivo. No se obtuvo una credencial de producción para completar este Preview.

## Migración posterior y reversión

Para usar salida fija posteriormente: preparar y autorizar el origen fijo; incorporarlo a Atlas con alcance mínimo; comprobar conexión real; cambiar `BACKSTAGE_ATLAS_NETWORK_MODE=direct` en una entrega protegida y repetir aceptación. Después retirar la credencial administrativa de red del runtime y revocar la identidad técnica cuando ningún despliegue activo dependa de ella. No cambia el almacenamiento, el modelo de datos ni las APIs de Backstage. No se contrató ni activó esa infraestructura.

Las URLs inmutables anteriores y sus cuatro alias permanecieron intactos. Para dejar de evaluar esta entrega basta con volver a esas URLs y detener el uso de la pareja nueva; no hubo promoción que revertir. No se ejecutó una reversión productiva ni una restauración de Atlas. La eventual promoción, cualquier cambio de alias y la aceptación de datos reales requieren autorización expresa y sus comprobaciones productivas.

Los límites funcionales anteriores se conservan: este comparador calcula con los datos aportados y muestra sus faltantes; no certifica demanda, precios de mercado ni cobertura completa de negocios. DANE/conectores oficiales, ampliaciones sectoriales y las demás fases pendientes no se declaran implementadas por este despliegue.