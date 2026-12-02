# DORSEY — preparación de Preview protegido

Fecha documental: **2 de diciembre de 2026**, America/Bogota. Base de esta validación: `fc0a0b544a5dfeea84c831ed0dc69b465a717405`, rama `feature/dorsey-20261115`. El [informe del incremento anterior](../2026-11-15/REPORT.md) conserva sus resultados históricos. Este plan no autoriza un despliegue.

Commit local del código candidato: `9c0d1a60ab613678baab5641898100a64cb85142`. Las fuentes de los snapshots coinciden con ese commit y el checkout actual, según la [comprobación del pin](evidence/preview-source-pin.json); no se publicó en GitHub.

**Estado actual: BLOCKED para considerarse candidato a Preview.** Las capacidades Atlas se comprobaron en un namespace desechable autorizado con datos sintéticos. La configuración original alojada de Preview, la custodia de sus claves y la aceptación humana independiente siguen sin acreditarse. Ninguna autorización previa de otro commit o Preview se traslada a DORSEY.

## Alcance fijo

Se reutilizan los dos proyectos dedicados definidos por [stagingContract.js](../../../scripts/stagingContract.js):

| Paquete | Proyecto esperado por el contrato | Destino | Protección exigida | Estado del proveedor en esta operación |
| --- | --- | --- | --- | --- |
| API | `backstage-staging-api` | `preview` | Autenticación Vercel en todos los despliegues | NOT TESTED |
| Web/proxy | `backstage-staging-web` | `preview` | Autenticación Vercel en todos los despliegues | NOT TESTED |

Los IDs del [plan JSON](PREVIEW_PLAN.json) proceden del contrato existente, no de una consulta nueva al proveedor. Sus nombres, pertenencia, configuración y alcance deben comprobarse de nuevo antes de cualquier mutación. El contrato exige que los proyectos ya estén inicializados; si no lo están, se registra BLOCKED. Este trabajo no crea un despliegue con `--prod` para inicializarlos.

Se conservan todos los alias y los proyectos productivos. No se crea publicación GitHub, enlace público, dominio, suscripción ni servicio de pago. Los paquetes deben ser fuentes sin `.git`, sin enlace `.vercel/project.json`, sin `.env*`, sin suites/fixtures de pruebas ni helpers de ensayo; el paquete web omite además sus harnesses de navegador. Las cuentas y datos serán exclusivamente sintéticos y autorizados.

## Reutilización y comprobación local

Los preparadores existentes crean snapshots y no despliegan:

```powershell
node scripts/prepare-soi-deployment.js --unlinked
node scripts/prepare-soi-web-deployment.js --unlinked
```

Se ejecutan después de congelar las fuentes y obtener build satisfactorio. La comprobación de paquete verifica los hashes del manifiesto, el contenido completo de sus archivos, las rutas de proxy y la presencia de las fuentes DORSEY/Identity/mapa. También compara cada fuente copiada con su origen actual y el lockfile completo, incluidas las resoluciones transitivas; las dependencias, overrides y dependencias de build web deben coincidir con el checkout. Un cambio posterior de un motor, recurso o lockfile invalida el snapshot aunque sus propios hashes sigan siendo consistentes.

Se corrigió una inclusión innecesaria del preparador web: copiaba `frontend/scripts`, que contiene harnesses y fixtures de API. El snapshot ahora excluye únicamente ese directorio adicional. El build de release usa `vite build frontend --config frontend/vite.config.js`; el proxy usa `frontend/api/index.js`. Ninguno necesita los scripts de test o deploy. La fuente original de esos scripts permanece intacta.

El preparador API también excluye las suites Python `test_*.py`, además de los tests JavaScript y helpers ya excluidos. Se conserva el código ejecutable de BSIE/SOI y el adaptador científico existente. Una regresión ejecuta ambos preparadores sobre entradas aisladas declaradas y comprueba tanto la exclusión de suites/fixtures como la conservación de las fuentes necesarias; no conecta esas entradas de ensayo con Atlas.

Para validar el plan y los paquetes indicados, sin leer secretos ni consultar proveedores:

```powershell
node scripts/verify-dorsey-preview-plan.js docs/dorsey/2026-12-02-certification/PREVIEW_PLAN.json
node backend/scripts/run-regression.js domain/dorseyPreviewPlan.test.js
```

El primer comando admite solo una ruta JSON local dentro de `docs`; no admite `--apply`. `contract_status: PASS` significa que el plan respeta el contrato local. `candidate_for_preview` permanece `false` mientras falte cualquier criterio, el pin del commit o un paquete verificado. La verificación offline no comprueba valores de entorno ni acredita autenticación real del proveedor.

| Comprobación | Estado | Evidencia |
| --- | --- | --- |
| Contrato offline de destino, protección, alcance y nombres de variables | PASS | Validador ejecutado; resultado en `evidence/preview-plan-static.json` |
| Rechazo de producción, cambios de alias, publicación y secretos públicos | PASS | Pruebas de regresión del contrato |
| Rechazo de emulación como móvil físico y de fixture Mongo como Atlas real | PASS | Pruebas de regresión del contrato |
| Integridad del snapshot para las fuentes finales actuales | PASS | Ambos paquetes regenerados después del build y freeze final; [comprobación actual](evidence/preview-packages.json) |
| Pin del commit local de código candidato | PASS | [preview-source-pin.json](evidence/preview-source-pin.json), sin diferencias ni fuentes de entrada sin seguimiento |
| Capacidades de conexión, persistencia, cifrado de aplicación, caducidad, concurrencia, revocación y aislamiento en Atlas de ensayo | PASS | 25 comprobaciones reales en [execution.json](evidence/atlas/execution.json), con alcance delimitado abajo |
| Avisos de seguridad conocidos y regresión automatizada de autorización | PASS | [Índice de evidencias](evidence/preview-security-index.json): ambas auditorías completas con cero avisos; regresión backend aprobada |
| Regresión funcional automatizada | PASS | [Índice de evidencias](evidence/preview-regression-index.json): backend 630 PASS y un SKIP explícito, frontend 100 PASS, DORSEY 15 y capacidades nativas 65 comprobaciones de navegador sin errores de ejecución |
| Custodia del anillo original y separación de claves por entorno | BLOCKED | Las claves del ensayo fueron efímeras y sintéticas; no acreditan las de Preview ni producción |
| Cifrado en reposo del proveedor | NOT TESTED | La ejecución distingue este control del cifrado de aplicación |
| Metadatos y protección actuales de ambos proyectos Vercel | NOT TESTED | No se accedió a Vercel en esta preparación |
| Configuración independiente de secretos alojados | NOT TESTED | No se leyó ni escribió el almacén del proveedor |
| Autorización del propietario para desplegar este candidato | BLOCKED | Debe ser expresa y posterior a las verificaciones |

Después de remediar las dependencias y obtener build y freeze final satisfactorios se regeneraron ambos snapshots. El validador comprobó la integridad del manifiesto completo, la exclusión de archivos de entorno y entradas de ensayo declaradas, las fuentes actuales y sus lockfiles. Las diez pruebas focales del gate pasaron. No se consultó Vercel ni se desplegó ningún paquete.

| Paquete local actual, relativo al checkout | Archivos enumerados | SHA-256 de `source-manifest.json` |
| --- | --- | --- |
| `.vercel/soi-api-1796231637527` | 359 | `ddb49f872d276748bb7ab4d7b176f1cf03ccb9c6d3d4c3df60d7174d528413e2` |
| `.vercel/soi-web-1796231637550` | 210 | `59fbcd7d705b57c3928f80cfec84d6a7ba503fb6c8352b70785f2fb529ec5da0` |

Después del primer build satisfactorio y freeze se habían preparado los snapshots indicados abajo. **Son evidencia histórica; no son los paquetes válidos para el candidato final.** Aquel freeze se revocó para corregir avisos de seguridad de dependencias. Se conserva la [comprobación anterior](evidence/preview-packages-before-audit.json) y sus directorios; el plan activo apunta únicamente a los nuevos paquetes. No existe enlace de proyecto dentro de los paquetes anteriores y no se consultó Vercel. Las suites JavaScript/Python, helpers de ensayo y `frontend/scripts` quedaron excluidos; no se ejecutaron scripts de despliegue.

| Paquete local histórico, relativo al checkout | Archivos enumerados | SHA-256 de `source-manifest.json` |
| --- | --- | --- |
| `.vercel/soi-api-1796226036479` | 359 | `271d1a4269d42c8fe1a2f842ab75f266c39a98ed5ca4af7967b53c2c0b7e829f` |
| `.vercel/soi-web-1796226036500` | 210 | `89c91c9676fef3190cbd31d74f97bcbd2e6d9202824ad125dad6b2ef7f9a3c84` |

El contrato offline del plan activo conserva `PASS` para el alcance y la integridad de los paquetes nuevos; el candidato sigue `BLOCKED` por las verificaciones remotas/humanas pendientes. El `PASS` histórico solo describe los archivos existentes en aquel freeze. La [revisión posterior de los paquetes anteriores](evidence/preview-stale-package-rejection.json) demuestra que ambos son rechazados por la validación contra las fuentes actuales. Cualquier cambio posterior en las fuentes o lockfiles empaquetados requiere preparar y verificar snapshots nuevos.

Los índices automatizados conservan los hashes de cada archivo de evidencia específico. Su `PASS` cubre los avisos conocidos de dependencias y los recorridos técnicos ejecutados; no acredita una prueba de penetración externa, ausencia de vulnerabilidades desconocidas, aceptación humana ni un teléfono físico. Los casos nativos con fixtures conservan ese alcance declarado y no sustituyen la ejecución real Atlas separada.

## Evidencia Atlas con alcance delimitado

La [ejecución real](evidence/atlas/execution.json) terminó `PASS` con 25 comprobaciones. Empleó una base desechable exclusiva de ensayo, tres identidades y dos organizaciones sintéticas, un usuario temporal de datos de privilegio mínimo y claves de aplicación efímeras. El [control plane](evidence/atlas/control-plane-attestation.json) acreditó el objetivo autorizado y privilegio mínimo; la [ejecución administrativa](evidence/atlas/control-plane-execution.json) registra la retirada del usuario propio. Las 14 colecciones creadas fueron retiradas, sin `dropDatabase` ni cambios de usuarios existentes. No se reutilizaron datos operativos.

El plan enlaza evidencias con hash; esta tabla identifica las comprobaciones exactas que respaldan sus ocho criterios Atlas:

| Criterio del plan | Comprobaciones observadas |
| --- | --- |
| `atlas_connection` | `TLS_and_verified_Atlas_test_target`, `fresh_exclusive_namespace`, `real_client_close_and_reconnection` |
| `least_privilege` | `control-plane-attestation.json`: `status=PASS`, `target.minimum_privilege_verified=true`, objetivo de staging autorizado y red sin acceso irrestricto |
| `encryption` | `application_ciphertext_and_AAD_integrity`, `HTTP_personal_Feed_encrypted_persistence_and_isolation`; AES-256-GCM, sin texto plano almacenado y rechazo de AAD alterada |
| `persistence` | `HTTP_canonical_persistence_and_cross_organization_rejection`, `independent_process_restart_persistence`, `suspend_and_recover`, `real_client_close_and_reconnection` |
| `expiry` | `logical_TTL_before_physical_deletion`, `physical_TTL_observed`, `expired_grant_reuse_rejected`, `expired_and_revoked_native_session_reuse_rejected` |
| `concurrency` | `transaction_session_authorization`, `preferences_CAS_race`, `activation_identical_command_race`, `state_CAS_race`, `state_identical_command_race`, `rollback_after_audit_insert`, `revocation_between_authorization_and_write` |
| `revocation` | `HTTP_explicit_grant_then_revocation`, `expired_and_revoked_native_session_reuse_rejected`, `revocation_between_authorization_and_write`, `recovery_after_grant_revocation` |
| `tenant_isolation` | `HTTP_personal_Feed_encrypted_persistence_and_isolation`, `HTTP_canonical_persistence_and_cross_organization_rejection`, `native_organization_and_personal_audit_chains` |

La carga observada fue de 24 lecturas HTTP, dos trabajadores y pausas de 500 ms; no certifica capacidad productiva ni un SLA. Se observó eliminación física TTL en seis segundos dentro de esa ejecución, sin prometer ese plazo como regla del servicio. Los `PASS` anteriores acreditan capacidades del código probado; no acreditan la base original configurada en Preview, la separación respecto de producción, la custodia de claves alojadas, el cifrado de disco del proveedor ni disponibilidad permanente. Esos controles conservan su estado pendiente independiente.

## Variables independientes, sin valores en el plan

Todas se configurarían únicamente en el ámbito **Preview** del proyecto correspondiente. Los valores permanecen en un almacén de secretos autorizado, nunca en código, terminal, capturas, JSON del plan ni variables `VITE_*`.

| API: nombre | Condición que debe verificarse |
| --- | --- |
| `MONGODB_URI` | TLS válido y usuario de datos limitado a la base de staging autorizada, sin `atlasAdmin` ni privilegios de clúster |
| `MONGODB_DB`, `MONGODB_SPATIAL_DB` | Misma base explícita de pruebas admitida por `stagingAtlasPreflight`; no una base o clúster operativo |
| `BACKSTAGE_RUNTIME_ENV` | Entorno lógico de staging; proveedor con `VERCEL_ENV=preview` |
| `BACKSTAGE_STAGING_TARGET_SHA256`, `BACKSTAGE_PRODUCTION_TARGET_SHA256` | Huella de staging actual comprobada y distinta de la de producción; comparación por huellas, sin divulgar conexión productiva |
| `JWT_SECRET`, `JWT_ISSUER` | Sesiones exclusivas del entorno; secreto robusto distinto de producción, conforme al contrato nativo |
| `HEBRA_ACTIVE_KEY_ID`, `HEBRA_ENCRYPTION_KEYS` | Anillo exclusivo de staging y custodia verificable; conservar las claves históricas necesarias, sin rotarlas implícitamente |
| `SOI_SCIENCE_RPC_SECRET`, `SOI_SCIENCE_RPC_URL` | Autenticación del adaptador científico existente, limitada a la pareja de Preview; no enviar cálculos a producción |
| `SPATIAL_STORE`, `BACKSTAGE_DATA_STORE` | Persistencia Atlas/MongoDB nativa; sin fallback de éxito en memoria |

| Web/proxy: nombre | Condición que debe verificarse |
| --- | --- |
| `BACKEND_URL` | URL HTTPS inmutable de la API Preview aceptada, en el proyecto esperado; no dominio ni alias de producción |
| `BACKEND_PROTECTION_BYPASS` | Solo en el proxy de servidor, válido para ese proyecto de staging; nunca en cliente, URL, respuesta ni almacenamiento del navegador |

Opcionales según la configuración existente: `MONGODB_DNS_SERVERS`; `CORS_ORIGIN` con el origen autorizado; `BACKSTAGE_ATLAS_NETWORK_MODE` y las credenciales/fecha de vencimiento de su identidad de red si se usa admisión dinámica; proveedores geográficos autorizados. La ruta directa solo es viable si la red está autorizada. La admisión dinámica existente necesita permisos administrativos de red limitados al proyecto de staging y tiene sus propias restricciones de disponibilidad. Este plan no habilita `0.0.0.0/0`, no añade IPs ni crea una cuenta de red.

Correo, GPS, firmas profesionales y GIO no se vuelven disponibles por generar un paquete. Las capacidades sin proveedor/contrato seguirán mostrándose indisponibles. No se introducen claves ficticias ni resultados de reemplazo.

## Protección y aislamiento: verificación necesaria antes de publicar

1. Fijar el commit candidato y los manifiestos de ambos paquetes. Comprobar que los índices y cambios de datos son compatibles con la pareja anterior; no introducir migraciones destructivas.
2. Obtener evidencia vigente de control de Atlas de pruebas: clúster/proyecto exclusivos, permisos efectivos `readWrite` solo para la base autorizada, acceso de red y custodia de claves. Conectar con TLS y comprobar las operaciones DORSEY reales, incluyendo concurrencia, TTL y revocación. Una prueba aislada local no satisface esos criterios.
3. Revisar metadatos actuales de los dos proyectos dedicados y confirmar protección en **todos** sus despliegues. Los miembros del equipo/revisores autorizados deben poder entrar y los demás no. Preparar el proveedor no demuestra que la protección ya esté activa.
4. Comprobar las rutas inmutables sin autenticación del proveedor: deben desafiar o denegar el acceso. Un timeout, CORS o «Failed to fetch» no acredita protección. Con acceso autorizado al proveedor, verificar salud y luego el rechazo nativo de la API sin sesión Backstage. Son controles distintos.
5. Verificar que el proxy utiliza exclusivamente la API protegida de staging; el navegador nunca recibe el bypass. Revisar caché `no-store`, separación de sesiones/organizaciones y no exposición de credenciales en respuestas ni logs.
6. Completar los dos [recorridos humanos](HUMAN_ACCEPTANCE.md) sobre la misma versión y fuentes verificadas. Cada uno necesita registro propio; emulación responsive no equivale al dispositivo físico.
7. Registrar los criterios con `PASS`, `FAIL`, `BLOCKED` o `NOT TESTED`, enlazar evidencias sanitizadas y obtener autorización expresa del propietario para el despliegue. El plan no concede esa autorización aunque las comprobaciones estén aprobadas.

No ejecutar `scripts/deploy-soi-cloud.js`: su modo heredado usa `--prod`. Tampoco ejecutar `staging-vercel.js setup/deploy-*`, `deploy-community-preview.js` ni `verify-staging-rollback.js --apply` durante esta preparación. Los primeros crean/configuran despliegues; el último cambia alias. La preparación actual no ejecutó ninguno.

## Reversión preparada sin cambiar alias ni datos

Antes de un despliegue futuro autorizado, registrar la pareja inmutable previamente aceptada: IDs de despliegues, proyectos de staging, hashes de sus manifiestos, contrato API/web, protección y requisitos de claves. Si no existe una pareja compatible verificable, la reversión ejecutable queda BLOCKED; no se inventa un ID previo.

El Preview nuevo se evaluaría mediante su URL inmutable y sus accesos autorizados, dejando intactos todos los alias. Si falla la aceptación, se detiene su uso y se conserva como referencia únicamente la pareja previa protegida y verificada. La web y su backend se revierten como pareja; no se apunta una web nueva a una API anterior sin comprobar contratos, sesiones, MFA y claves.

Volver a una URL previa no restaura Atlas ni elimina registros. Las colecciones DORSEY y su estado se conservan según las reglas de negocio; no se borran bases, índices o proyectos para «revertir». Una restauración de datos requiere respaldo y prueba aislada propios. Un ensayo que cambie alias, borre despliegues o reconfigure secretos necesitará autorización específica y evidencia independiente.

La comprobación offline de la reversión revisa estas precondiciones y el alcance permitido. La conmutación alojada permanece **NOT TESTED** y no se presenta como ejecutada.

## Riesgos residuales

- La nueva ejecución acredita persistencia, transacciones, TTL físico y cifrado de aplicación en la base desechable autorizada. La base original de Preview, su separación productiva, custodia de claves y cifrado de disco del proveedor requieren evidencia propia.
- La protección de Vercel y los secretos de Preview no se verifican con una inspección del repositorio. Un proyecto con el nombre correcto no es evidencia suficiente.
- El acceso de los evaluadores depende de que el proveedor permita autorizarlos en el plan actual. Si no es posible, se registra `BLOCKED`; no se comparten la cuenta del propietario ni el bypass con el navegador, ni se contrata una función de pago automáticamente.
- El plan mantiene costo de infraestructura cero y no asume IP fija. El acceso de red gratuito y los proveedores externos pueden interrumpirse; no se declara un SLA.
- El frontend conserva el aviso de tamaño de bundles y las limitaciones de importación nativa en vuelo descritas en el informe anterior; los presupuestos son estimaciones, no límites duros del navegador.
- El dispositivo físico requiere un endpoint de revisión HTTPS alcanzable y autorizado. No se expone automáticamente el servidor de desarrollo, no se abre un túnel público y no se usa `127.0.0.1` del computador como URL del teléfono. Sin ese entorno y evaluador, el recorrido se registra `NOT TESTED` y el candidato sigue bloqueado.
