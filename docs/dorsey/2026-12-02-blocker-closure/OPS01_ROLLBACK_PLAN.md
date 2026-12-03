# OPS-01 — ensayo autorizado condicionado y resultado de preflight

**Estado: BLOQUEADO POR PRECONDICIONES.** El propietario respondió «continua» a la solicitud específica `call_bfd2cdd6ef2148ebb18edb6a481a56cb`, autorizando el ensayo condicionado `OPS01-STAGING-20261202`. Se ejecutó su preflight alojado de solo lectura el 2 de diciembre de 2026: once condiciones, ocho verificaciones de metadatos aprobadas y tres bloqueos. Se detuvo antes de la primera asignación. Cero POST de alias, despliegues o escrituras de datos de aplicación; no se ejecutó una reversión.

Base de trazabilidad: cierre documental `2551b4c`, harness `2dd6ef0`, runtime local `9c0d1a6`. Los [parámetros y autorización](evidence/ops/authorization-plan.json) registran el permiso condicionado y el resultado sin mutaciones; el [preflight real](evidence/ops/preflight-authorized.json) distingue metadatos comprobados de precondiciones abiertas. El [registro de reutilización](evidence/ops/evidence-reuse.json) conserva siete referencias históricas contra los manifiestos previos.

## Entorno y referencias provisionales

Solo se propone operar sobre estos proyectos existentes y protegidos, destino `preview`:

| Tipo | Proyecto exacto | ID | Único alias modificable si se autoriza |
| --- | --- | --- | --- |
| API | `backstage-staging-api` | `prj_b8QR9h6618xv5xhAdAWLGheZhJsO` | `backstage-staging-api.vercel.app` |
| Web | `backstage-staging-web` | `prj_Adl43dUBZ79gEmihyrCVCyYC80eA` | `backstage-staging-web.vercel.app` |

| Papel en el ensayo propuesto | API | Web | Condición |
| --- | --- | --- | --- |
| Baseline realmente servido según la lectura anterior | `dpl_3UCZHLatCJz2cnQ3EsA6gv9VNmnv` | `dpl_6c168X4e52wSU4DdvmKCmSkjFt6K` | Metadatos `ce18b6d`; capturar nuevamente antes de empezar y conservar para el retorno final |
| Origen temporal provisional, último par inmutable existente | `dpl_4mqxrPZZ6f6XdSmoommPx6JMmQkc` | `dpl_A5EqXg42X4uqUHXyGB73wpwvKLKr` | Atribución histórica `1f84b78`; no está activo en los alias y necesitaría un montaje inicial autorizado |
| Destino del rollback y retorno final, baseline activo documentado | `dpl_3UCZHLatCJz2cnQ3EsA6gv9VNmnv` | `dpl_6c168X4e52wSU4DdvmKCmSkjFt6K` | Referencia `ce18b6d`; se confirma de nuevo antes del ensayo, incluida compatibilidad de configuración y claves |
| Otro par inmutable, exclusivamente inventario | `dpl_G9LT67FngUh463xxKtrnsNKVcpXF` | `dpl_UBW2Kz1weV2SJpyHf8p4Xnq2UE5B` | Atribución histórica `1f84b78`; no es destino ni recibe asignaciones en este plan |

Los IDs y URLs proceden inicialmente de [provider-metadata.json](../2026-12-02-final-certification/evidence/hosted/provider-metadata.json), [stability-and-aliases.json](../2026-12-02-final-certification/evidence/hosted/stability-and-aliases.json) y [alias-deployments.json](../2026-12-02-final-certification/evidence/hosted/alias-deployments.json). El nuevo preflight terminó a las **14:45:03 America/Bogota (19:45:03 UTC)** y confirmó pertenencia, `READY`, destino `preview`, protección y alias baseline. El origen sigue sin metadato Git en la respuesta actual: su atribución `1f84b78` es histórica, no una nueva atestación de código.

**Límite de certificación:** el recorrido propuesto es montaje temporal `1f84b78` → reversión al baseline `ce18b6d`, dos referencias de versión distintas sujetas a acreditación. El otro par `1f84b78` queda solo como inventario; no se propone una conmutación entre dos builds atribuidos a la misma versión como reversión entre versiones. Este ensayo tampoco certifica la reversión de `9c0d1a6`: el candidato DORSEY no tiene IDs alojados ni un destino DORSEY anterior aprobado. Esa limitación es estructural mientras no exista un despliegue autorizado del candidato. No se aprobará un par incompatible para aparentar el cierre de OPS-01.

## Hoja de autorización concreta

| Campo que debe aceptar el propietario | Alcance propuesto |
| --- | --- |
| Operación | Un único ensayo aislado de reasignación y retorno, usando exclusivamente despliegues existentes `READY`/`preview` en los dos proyectos anteriores |
| Ventana | Máximo propuesto de 20 minutos desde el inicio manual acordado; límite operativo del ensayo, no SLA del producto. Identificar operador antes de empezar |
| Efectos posibles | Cambios temporales de lo servido en los dos alias staging, interrupciones o desajuste transitorio entre API/web; las dos asignaciones no son atómicas. No habrá usuarios reales en la ventana |
| Fases nominales | Baseline capturado → montaje temporal del origen `1f84b78` → rollback al baseline `ce18b6d`; cuatro asignaciones nominales en total, dos por cada cambio de pareja |
| Reposición ante fallo | Comprobar siempre el baseline en el cierre; si un fallo lo dejó alterado, hasta dos asignaciones adicionales a sus IDs capturados. Si ya coincide, no escribir de nuevo. Máximo total propuesto: seis asignaciones; nunca explorar destinos arbitrarios |
| Datos | Solo lectura de un canario sintético preexistente, propiedad de la revisión y autorizado; identificarlo por huella. No crear/editar/borrar documentos, usuarios, membresías ni concesiones. Pueden generarse logs técnicos ordinarios |
| Credenciales y permisos | Revisor autorizado del proveedor y cuentas nativas de ensayo ya disponibles; valores fuera de evidencias. Capacidad de asignar/restaurar exclusivamente los dos alias indicados |
| Exclusiones | Sin despliegue nuevo, alias/dominio productivo, cambios de configuración, claves, red o secretos; sin usuarios/datos reales, migraciones, borrados, restauración de base o contratación |
| Evidencia del consentimiento | Respuesta del propietario «continua» a la solicitud específica `call_bfd2cdd6ef2148ebb18edb6a481a56cb`, recibida el 2 de diciembre de 2026. Permiso condicionado al cumplimiento previo de los controles descritos; no se inventa firma ni hora de consentimiento |

Autorizar una revisión, preparar Preview o disponer de credenciales con permiso de escritura no autoriza este ensayo. La autorización de esta hoja tampoco autoriza desplegar DORSEY ni sustituye sus pruebas de compatibilidad. Si cambian IDs, alias o efectos previstos, detener y presentar el alcance actualizado antes de mutar.

## Condiciones obligatorias antes de la primera asignación

1. Aprobación específica recibida para este alcance condicionado; identificar operador y ventana sin usuarios reales ni operaciones de negocio antes de cualquier mutación. El consentimiento no acredita por sí mismo esas condiciones operativas.
2. Revalidación de solo lectura de los proyectos, cuatro despliegues del origen temporal/baseline y los dos alias: pertenencia correcta, `READY`, `preview`, protección `all`, mapeos y fechas. Registrar el baseline realmente servido. Si difiere del listado provisional, no reemplazarlo silenciosamente. El otro par queda solo en inventario.
3. Acreditación de fuente/build y vínculo efectivo API/web de origen y destino; la web debe usar la API coherente. Un desafío SSO 302 no demuestra salud ni dicho vínculo. Si el ensayo se presenta como cierre del rollback DORSEY, exigir sus IDs alojados reales y un destino compatible aceptado; hoy faltan.
4. INF-01/INF-02 cerrados en el alcance necesario: destino de datos staging separado, claves históricas recuperables, sesiones/roles compatibles y acceso de red existente suficiente. No abrir red ni cambiar claves para superar la prueba.
5. Canario sintético preexistente identificado y acceso nativo de lectura autorizado, además de una cuenta de contraste sin autorización. Si no existen, detener: esta hoja no autoriza crearlos ni probar con datos reales.
6. Captura previa de hash/revisión del canario, permiso efectivo, mapeos y assets esperados. Sin migración destructiva ni restauración automática de datos. Retener las claves históricas necesarias; volver a un código anterior no recupera filas caducadas ni elimina revocaciones.

**Estas condiciones todavía no están acreditadas en conjunto:** pareja/configuración efectiva y claves históricas, cuentas y canario autorizados, aislamiento/custodia y salud autenticada de ambos pares. La autorización del alcance sí fue recibida. Las ausencias técnicas bloquean antes de la primera mutación; la aprobación no las convierte en satisfechas.

## Secuencia futura condicionada a esas verificaciones

| Fase | Acción propuesta, nunca ejecutada aquí | Verificación |
| --- | --- | --- |
| 0 | Captura de baseline y metadatos completada; preflight detenido por tres precondiciones | Registro sanitizado sin secretos; salud autenticada, compatibilidad y canario no acreditados |
| 1 | Asignar API y luego web del origen experimental a los dos alias acordados | Leer de nuevo ambos mapeos, comprobar salud autorizada, assets, misma revisión/hash y denegación a la cuenta de contraste |
| 2 | Revertir API y luego web al destino `ce18b6d`, el baseline capturado | Repetir verificaciones; el canario y los permisos no cambian; conservar códigos y errores sanitizados |
| Cierre, siempre | Leer ambos mapeos y asegurar que coinciden exactamente con el baseline capturado | Si ya coinciden, no escribir; ante fallo parcial, hasta dos asignaciones adicionales al mismo baseline y nueva comprobación de servicios/datos/permisos |

La operación existente de asignación es `POST /v2/deployments/{id}/aliases`; su mera descripción no la ejecuta. El ejecutor heredado `verify-staging-rollback.js --apply` no debe usarse con journals antiguos: su pareja aceptada y su retorno implícito pueden diferir del baseline realmente servido. El [procedimiento previo](../2026-12-02-final-certification/ROLLBACK.md) aporta los controles, pero no acredita esa precondición actual.

**Aborto y recuperación:** detener nuevas fases si falta una condición, cambia una referencia, aparece un destino productivo, falla una asignación parcial o no coinciden salud, datos o permisos. La recuperación usa únicamente los IDs del baseline capturado, sin restaurar bases, contadores ni autorizaciones antiguas. Comprobar los mapeos y usar, si hace falta, las dos asignaciones adicionales previstas para volver al baseline. Si el retorno no se acredita dentro de ese alcance, conservar IDs, etapa, códigos HTTP y horas; escalar al operador responsable y suspender el ensayo. No probar otros despliegues ni ampliar por cuenta propia el número de escrituras. El vencimiento de la ventana impide iniciar fases nuevas y no elimina el intento de retorno seguro acordado.

## Evidencia local recuperada y resultado pendiente

La [ejecución local anterior](../2026-12-02-final-certification/evidence/rollback/local-rehearsal.json), iniciada el 2 de diciembre a las 17:47:23 UTC sobre `2dd6ef0`, conserva **ocho comprobaciones VALIDADO** y SHA-256 `eba2397f9c123fbf0613fe04526b64ff6e04581f09a0795b8815a5bb61472f0d`. Se verificó nuevamente su hash, sin volver a ejecutarla: formatos/esquema/índices; escritura y suspensión cifrada; recuperación con fuente anterior; retorno al candidato; clave histórica; preferencias; contrato de pares; ausencia de operaciones de negocio/red.

Fue un ensayo `9c → fc0 → 9c` con adaptador Mongo en memoria y claves efímeras, reutilizando dependencias actuales. No acredita Vercel, Atlas real, un backup/restauración, anillo alojado ni rollback DORSEY desplegado. `fc0a0b5` mantiene defectos/dependencias anteriores y no queda aprobado como destino seguro por compartir formato.

| Resultado | Estado |
| --- | --- |
| Preparación documental y trazabilidad de los ocho checks | Preparadas; evidencia recuperada y hash verificado |
| Autorización del ensayo | RECIBIDA, CONDICIONADA; no autoriza ignorar los bloqueos |
| Preflight alojado de solo lectura | Once condiciones: ocho verificaciones de metadatos validadas y tres bloqueadas; cero mutaciones |
| Compatibilidad actual y IDs DORSEY alojados | BLOQUEADO; requieren evidencia, no se deducen de los pares históricos |
| Ejecución alojada, errores y retorno real | No ejecutados; **SIN INFORMACIÓN DOCUMENTADA** de una ejecución nueva |
| OPS-01 en la matriz final | **BLOQUEADO**; no se usa VALIDADO para este plan |

Para un resultado futuro se necesitan las precondiciones pendientes y evidencia baseline `ce18b6d` → origen temporal `1f84b78` → rollback al baseline `ce18b6d`, con fechas, mapeos, verificaciones de servicios, integridad del canario y rechazo a la cuenta sin permiso. Los campos de ejecución de rollback permanecen vacíos y el preflight queda registrado por separado. No fue necesario restaurar el baseline porque no se modificó. El permiso ya recibido no certifica el rollback del candidato DORSEY ni declara Preview listo.
