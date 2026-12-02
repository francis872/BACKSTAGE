# DORSEY: reversión de Preview y comprobaciones locales

2 de diciembre de 2026, America/Bogota. Rama `feature/dorsey-20261115`; HEAD documental al comenzar `b6c522d801a769689f38717980a43416149ceae2`, código candidato `9c0d1a60ab613678baab5641898100a64cb85142`, base anterior `fc0a0b544a5dfeea84c831ed0dc69b465a717405`.

Al cierre, `2dd6ef03d38867adb062694c7c287dc981cb5afb` incorpora únicamente una corrección del harness de certificación. Las fuentes runtime evaluadas conservan el código candidato indicado.

**Reversión alojada: BLOQUEADO. Compatibilidad local acotada: VALIDADO, ocho comprobaciones.** No se cambió un alias, despliegue, clave, red ni dato alojado. El ensayo local reemplazó instancias de servicios sobre un adaptador de pruebas declarado; no fue una reversión de Vercel ni una restauración Atlas. La certificación anterior y sus archivos permanecen intactos.

## Versiones y referencias comprobadas

La [lectura actual del proveedor](evidence/hosted/provider-metadata.json), los [mapeos de alias](evidence/hosted/stability-and-aliases.json) y los [despliegues de esos alias](evidence/hosted/alias-deployments.json) permiten distinguir estas referencias:

| Referencia | API | Web | Alcance demostrado |
| --- | --- | --- | --- |
| Alias de staging actualmente servido | `dpl_3UCZHLatCJz2cnQ3EsA6gv9VNmnv` | `dpl_6c168X4e52wSU4DdvmKCmSkjFt6K` | Alias de los dos proyectos esperados, despliegues `READY`, destino `preview`; metadatos Git `ce18b6d7b79867d940e1689d61755446acbf974c` |
| Últimos Preview inmutables disponibles | `dpl_4mqxrPZZ6f6XdSmoommPx6JMmQkc` | `dpl_A5EqXg42X4uqUHXyGB73wpwvKLKr` | `READY`, `preview`, desafío SSO 302 actual; antecedente documental del 2 de noviembre atribuido a `1f84b78d195b64942777f484a1cb1f92ba04a88b` |
| Preview inmutables anteriores a los últimos | `dpl_G9LT67FngUh463xxKtrnsNKVcpXF` | `dpl_UBW2Kz1weV2SJpyHf8p4Xnq2UE5B` | `READY`, `preview`, desafío SSO 302 actual; antecedente documental del 2 de noviembre atribuido a `1f84b78d195b64942777f484a1cb1f92ba04a88b` |
| Candidato local DORSEY | Sin despliegue | Sin despliegue | Código `9c0d1a6`; no se le asigna ninguno de los IDs alojados anteriores |

Los alias actuales **no apuntan al último conjunto de Preview inmutables**. Una reversión futura debe capturar el par realmente servido inmediatamente antes de comenzar; no puede restaurar el último de la lista suponiendo que era el activo. La vinculación actual entre el `BACKEND_URL` capturado en cada web y su API no se acreditó mediante valores de configuración ni una consulta autenticada; ordenar despliegues por fecha no prueba esa vinculación.

URLs inmutables observadas, únicamente como referencias de inventario:

| Referencia | API | Web |
| --- | --- | --- |
| Alias actual | `backstage-staging-qfa549cd9-franciscogloopez-8505s-projects.vercel.app` | `backstage-staging-2umpgob6o-franciscogloopez-8505s-projects.vercel.app` |
| Últimos inmutables | `backstage-staging-o8dpwgy6d-franciscogloopez-8505s-projects.vercel.app` | `backstage-staging-lvl95b9b0-franciscogloopez-8505s-projects.vercel.app` |
| Inmutables anteriores | `backstage-staging-nj4ppfj8c-franciscogloopez-8505s-projects.vercel.app` | `backstage-staging-28p0d8mjs-franciscogloopez-8505s-projects.vercel.app` |

La asociación histórica de los dos últimos conjuntos con `1f84b78` procede de [remote-acceptance.json](../../stabilization/2026-11-02/evidence/remote-acceptance.json) y [two-organization-isolation.json](../../stabilization/2026-11-02/evidence/two-organization-isolation.json). El [postflight histórico](../../stabilization/2026-11-02/evidence/postflight.json) registró salud HTTP 200 y rechazo nativo anónimo 401 entonces. Esos registros no acreditan salud actual, DORSEY alojado, custodia actual ni compatibilidad de datos con `9c0d1a6`. En la consulta actual, los últimos IDs tienen `git_commit=null`; no se completa ese dato con una inferencia.

El [ensayo de rollback del 24 de octubre](../../backstage-2.0/evidence/readiness-rollback.json) corresponde a otros pares y conserva su fecha. No aprueba esta reversión ni este candidato.

## Artefactos y compatibilidad de datos

El [inventario local](evidence/rollback/local-inventory.json) registra ubicación, manifiesto y hashes comprobados:

| Artefacto | Resultado actual | Limitación |
| --- | --- | --- |
| Snapshots DORSEY `soi-api-1796231637527` y `soi-web-1796231637550` | 359 y 210 archivos enumerados, hashes comprobados; sin enlace de proyecto | Son fuentes preparadas, no despliegues ni artefactos de compilación del proveedor |
| Snapshots históricos del 27 de octubre `soi-api-1793139232928` y `soi-web-1793139340940` | 307 y 198 archivos enumerados, hashes comprobados contra los manifiestos históricos; sin enlace de proyecto | Corresponden al registro de octubre; no se atribuyen a los IDs de noviembre ni a DORSEY |
| Compilación local web actual | Existe `frontend/dist/index.html`; hash en el inventario | No es una compilación anterior ni prueba del contenido servido por Vercel |
| Fuentes Git `fc0a0b5`, `9c0d1a6` y registros históricos | Referencias disponibles localmente | No se reconstruyó una instalación completa desde el lockfile anterior |
| Artefactos compilados de los destinos de reversión alojados | PENDIENTE de vinculación verificable entre despliegue, fuente, configuración y build | `READY` y un desafío SSO no acreditan recuperación funcional ni equivalencia con un snapshot local |

Entre `fc0a0b5` y `9c0d1a6` no cambiaron el repositorio de mundos/preferencias, formato de estado, contrato de cifrado Hebra, esquema Mongo versión 2, registro de índices, rutas DORSEY ni transporte del proxy. Quince fuentes relevantes se compararon byte por byte y sus hashes están en [local-rehearsal.json](evidence/rollback/local-rehearsal.json). No se aplicó ninguna migración. Para esa comparación concreta, deshacer una migración de esquema es **NO APLICA**, porque no existe tal cambio.

La base `fc0a0b5` conserva los defectos confirmados de operaciones paralelas sobre una sesión transaccional y caducidad entre lecturas, además de dependencias anteriores a la remediación. La compatibilidad del formato no convierte esa versión en un destino de rollback aceptado. Los despliegues históricos previos a DORSEY tampoco constituyen una recuperación completa de su ciclo de vida. Antes de seleccionar un destino se necesita demostrar sus controles y comportamiento actuales; no se crea una nueva versión correctiva dentro de esta certificación.

Los índices de unicidad, CAS y TTL se conservan. No deben eliminarse colecciones, índices, barreras de autorización, sesiones revocadas ni cadenas de auditoría para permitir una versión anterior. El TTL de mundos sigue afectando estado de interfaz con retención de 30 días desde la escritura; una reversión no recupera registros ya caducados o eliminados.

## Ensayo local ejecutado

Reproducción desde la raíz del repositorio, con Node y dependencias ya instaladas:

```powershell
node docs/dorsey/2026-12-02-final-certification/evidence/rollback/rehearse-local.cjs
node scripts/verify-staging-rollback.js
```

El primer comando lee las versiones Git indicadas y emplea el adaptador existente `soiMongoMemoryFixture`, declarado en la evidencia. Genera claves efímeras únicamente en memoria, bloquea intentos de red y escribe sus resultados bajo este directorio documental. Carga los servicios anteriores desde Git y reutiliza las dependencias instaladas actuales; no reproduce un build completo del entorno anterior.

| Comprobación ejecutada | Estado |
| --- | --- |
| Igualdad de 15 fuentes de formato, esquema, índices, claves y transporte | VALIDADO |
| Escritura cifrada y suspensión con el código candidato | VALIDADO |
| Recuperación de ese estado con los servicios de la base anterior, sin reiniciar datos | VALIDADO |
| Reposición de servicios candidatos y recuperación del estado escrito por la base anterior | VALIDADO |
| Rechazo 503 sin la clave histórica necesaria y lectura posterior con el anillo retenido, sin reescribir ciphertext | VALIDADO |
| Continuidad de preferencias propias entre ambas fuentes | VALIDADO |
| Contrato de pares históricos; rechazo de proyectos ajenos y destino productivo | VALIDADO |
| Cero intentos de red, proyectos, activos o publicaciones de negocio creados | VALIDADO |

El segundo comando solo emitió el plan del ejecutor heredado: [legacy-plan-only.json](evidence/rollback/legacy-plan-only.json). No se pasó `--apply`. El intento inicial de ejecutar el ensayo con un guard de todo el árbol se detuvo por un cambio ajeno en un harness de navegador; [se conserva](evidence/rollback/local-rehearsal-initial-guard.json). El guard final verifica las fuentes runtime y registra separadamente ese cambio de ensayo, que está excluido del paquete. No se sobrescribió el harness.

Este resultado no certifica transacciones Mongo reales, TTL físico, reinicio de proceso independiente, backup/restauración, disponibilidad de APIs alojadas ni cambio/restauración de alias. La sustitución local de servicios fue ejecutada; el rollback alojado permanece **BLOQUEADO**.

## Configuración y claves requeridas

La lectura actual del proveedor confirma nombres y ámbitos Preview de las variables existentes, no sus valores ni los valores capturados por despliegues anteriores. La clave `BACKSTAGE_PRODUCTION_TARGET_SHA256` no figura entre las variables del backend Preview. No se inventa esa huella ni se consulta una conexión productiva para completarla sin el acceso autorizado correspondiente.

| Requisito antes de una reversión alojada | Comprobación necesaria |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DB`, `MONGODB_SPATIAL_DB`, huellas de destino y entorno lógico | Misma base staging autorizada, separada de producción; identidad mínima y red permitida verificadas para cada despliegue efectivo |
| `HEBRA_ACTIVE_KEY_ID`, `HEBRA_ENCRYPTION_KEYS` | Conservar cada clave histórica necesaria para registros existentes; demostrar lectura de un canario autorizado sin extraer claves ni contenido sensible a logs |
| `JWT_SECRET`, `JWT_ISSUER` y política de sesión | Compatibilidad con sesiones vigentes y rechazo de las vencidas/revocadas; una reversión no debe restablecer permisos ni tokens anulados |
| `SOI_SCIENCE_RPC_SECRET`, `SOI_SCIENCE_RPC_URL` | Correspondencia del adaptador científico de la misma pareja de staging; sin derivar operaciones hacia producción |
| `BACKEND_URL`, `BACKEND_PROTECTION_BYPASS` | Web vinculada a la API inmutable aceptada y protegida; bypass exclusivo del servidor, sin valores en navegador ni evidencias |

El ensayo demuestra la necesidad de retener claves, pero no acredita el anillo alojado. No se rotaron ni revocaron claves activas. La [lectura actual de Atlas](evidence/hosted/atlas-control-plane.json) confirma usuario mínimo y red restringida del proyecto; también registra `provider_backups_enabled=false` y `restore_drill_verified=false`. Por ello no existe evidencia de restauración administrada del producto. La recuperación de un mundo cifrado y la restauración de un respaldo completo son operaciones distintas.

## Procedimiento alojado condicionado a una autorización futura

Los pasos siguientes describen la operación reproducible; **no se ejecutaron**. Requieren permiso expreso para un ensayo aislado de Preview y acceso operativo a ambos proyectos, no autorización productiva.

1. **Fijar el origen real.** Leer nuevamente proyectos, despliegues y mapeos de ambos alias. Guardar sus IDs inmutables y hashes de evidencia como `original_served_pair`; no sustituirlos por los últimos listados. Confirmar `READY`, `preview`, proyecto esperado y protección en todos los despliegues. El código candidato local no se considera alojado sin su propio registro de despliegue autorizado.
2. **Acreditar el destino.** Seleccionar una pareja anterior con fuente/build/configuración verificables y aprobación funcional vigente. Verificar la vinculación de su web con su API. Si falta ese vínculo, las claves históricas, compatibilidad de autorización o un destino sin defectos conocidos bloqueantes, detener el ensayo y registrar BLOQUEADO. No elegir automáticamente `fc0a0b5` o un despliegue anterior a DORSEY.
3. **Preparar integridad y recuperación.** Usar únicamente datos sintéticos de una ejecución identificada. Registrar revisiones, estado, autorizaciones y cadenas de auditoría. Comprobar que el cambio de aplicación no exige migración destructiva. Mantener la base y el anillo; no restaurar una copia antigua por defecto, porque se perderían escrituras y revocaciones posteriores. Un ensayo de restauración de datos necesita respaldo cifrado, destino aislado y autorización propios.
4. **Delimitar el cambio autorizado.** Registrar responsable, ventana, dos alias de staging exactos, cuatro IDs efectivos y condición de cancelación. Mantener fuera del alcance los proyectos `backstage-api` y `backstage-web`, sus dominios productivos y los targets `production` existentes incluso dentro de los proyectos de staging. El ensayo no necesita desactivar SSO, abrir la red ni desplegar otra compilación.
5. **Comprobar antes de conmutar.** Con acceso autorizado al proveedor, verificar las URLs inmutables y el rechazo anónimo SSO; luego salud autenticada y rechazo nativo de API sin sesión Backstage. Leer, guardar, suspender y recuperar un estado sintético; comprobar aislamiento y rechazo de una concesión revocada. Ausencia de errores de red no sustituye estas comprobaciones.
6. **Conmutar exclusivamente en el ámbito autorizado.** Pausar nuevas operaciones de la sesión sintética. Si la autorización permite alias, asignar primero la API de destino al alias de staging previsto y luego la web coherente. El mecanismo existente utiliza `POST /v2/deployments/{id}/aliases`; la asignación de dos alias no es atómica. Verificar cada respuesta y cada mapeo leído de nuevo. Si no se dispone de una ventana aislada o no se puede controlar el intervalo entre ambos cambios, detenerse antes de escribir.
7. **Validar la versión recuperada.** Comprobar mapeos, protección, salud, assets de la web correspondientes al despliegue inmutable, sesiones, autorización del servidor, borrador cifrado, conservación de revisiones y auditoría. Cero borrados o ampliaciones de permiso. Registrar respuestas sanitizadas y hashes; un `302` SSO solo acredita la barrera del proveedor, no salud ni persistencia.
8. **Restaurar siempre la pareja de origen capturada.** En un bloque de recuperación final, restablecer los dos IDs de `original_served_pair`, incluso si falló una comprobación intermedia. Repetir validaciones de mapeos, web, API y datos. Si esta reposición falla, detener tráfico de ensayo y escalar al responsable con los IDs ya capturados; no probar despliegues arbitrarios ni cambiar producción.
9. **Cerrar la evidencia.** Solo declarar reversión alojada VALIDADO si existe la secuencia completa origen → destino → origen, comprobaciones funcionales y de datos satisfactorias y evidencia de restauración de ambos mapeos. Conservar fallos e intentos anteriores. Si solo se revisaron documentos/contratos o no hubo permiso para conmutar, conservar BLOQUEADO.

El script heredado `verify-staging-rollback.js --apply` escribe alias y lee un estado operativo privado. Exige que su pareja `accepted` ya sea la activa en ambos alias y que su baseline sea el destino correcto. El inventario actual demuestra que «últimos despliegues» y «alias activos» son referencias diferentes; no se ha acreditado ese estado privado. **No ejecutar `--apply` con los journals antiguos.** En esta certificación solo se invocó su modo plan.

## Matriz y permisos/evidencias pendientes

| Criterio | Estado | Evidencia o bloqueo preciso |
| --- | --- | --- |
| Fuentes y artefactos locales identificados | VALIDADO | Inventario con hashes; se distingue fuente de build |
| Esquema/formato y ensayo local de compatibilidad `9c → fc0 → 9c` | VALIDADO | Ocho comprobaciones; adaptador y dependencias compartidas declarados |
| Metadatos, IDs y mapeos actuales de staging | VALIDADO | Lecturas actuales del proveedor sin mutaciones |
| SSO actual de los cuatro Preview inmutables revisados | VALIDADO | [anonymous-protection.json](evidence/hosted/anonymous-protection.json); HTTP 302 y redirección del proveedor |
| Fuente/build y vinculación API-web exactas del destino elegido | BLOQUEADO | Faltan atestación del artefacto desplegado y configuración efectiva de la pareja; los registros históricos no sustituyen comprobación actual |
| Custodia y recuperación del anillo alojado | BLOQUEADO | Acceso del custodio al almacén autorizado y evidencia de lectura de canario con claves históricas, sin divulgarlas |
| Respaldo completo y restauración aislada del producto | BLOQUEADO | Backups del proveedor no habilitados y ningún ensayo de restauración acreditado; requiere destino y autorización independientes |
| Cambio y restauración de alias de Preview | BLOQUEADO | Falta autorización expresa para la operación aislada y una pareja anterior aceptable; no hay nueva versión DORSEY alojada |
| Migración inversa `9c ↔ fc0` | NO APLICA | No cambió esquema/registro de índices en esas fuentes; no autoriza una degradación a versiones alojadas anteriores distintas |
| Reversión productiva | NO APLICA | Fuera del mandato y sin autorización |

Los permisos externos concretos para continuar son: lectura de despliegues/configuración efectiva y alias de los dos proyectos de staging; acceso autorizado del custodio para las pruebas de claves; y, solo tras aprobación expresa de un ensayo aislado, capacidad de asignar los dos alias de staging a IDs Preview permitidos y restaurarlos. Los endpoints de consulta son `GET /v13/deployments/{id}`, `GET /v9/projects/{id}` y `GET /v4/aliases/{alias}`. Tener un token capaz de escribir no concede autorización del propietario para hacerlo.

**Decisión: el procedimiento está preparado y las comprobaciones locales se ejecutaron; la reversión alojada no está probada y permanece BLOQUEADO.**
