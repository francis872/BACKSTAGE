# Revisión backend DORSEY — 2 de diciembre de 2026

Rama `feature/dorsey-20261115`, estado inicial `fc0a0b5`, implementación anterior `3892be1`. Se leyeron completamente el [informe vigente](../2026-11-15/REPORT.md) y su [arquitectura](../2026-11-15/ARCHITECTURE.md). Ambos documentos históricos permanecen intactos. Esta revisión se limita a autorización, estado y pruebas de concurrencia de DORSEY; no certifica todos los servicios de BACKSTAGE.

## Defectos reproducidos y corregidos

| Criterio | Evidencia inicial | Causa y corrección | Resultado |
| --- | --- | --- | --- |
| Operaciones sobre una misma sesión transaccional | El evaluador inició dos consultas concretas de proyecto simultáneamente; la regresión esperaba una. [Prueba antes de corregir](evidence/backend-review/session-before.txt) | `evaluateMany` utilizaba `Promise.all` incluso con `options.session`. La documentación incorporada en el driver MongoDB instalado indica que la ejecución paralela dentro de una transacción no está soportada. Se evalúan los requisitos secuencialmente cuando hay sesión; las lecturas independientes conservan su paralelismo fuera de transacción. | **PASS** mediante regresión local sobre el servicio real con consultas instrumentadas; aún no es evidencia de transacciones Atlas. |
| Vencimiento entre las dos lecturas de un mundo | Avanzar el reloj controlado después de leer los metadatos y antes de abrir el estado produjo `TypeError` al acceder a `.value`, en lugar de 404. [Prueba antes de corregir](evidence/backend-review/expiry-before.txt) | La segunda lectura podía devolver `null` tras vencer el mundo. `storedIn` comprueba también ese resultado y responde con el mismo 404 genérico. No se amplía la vigencia ni se restituyen datos vencidos. | **PASS** mediante regresión determinista local; la caducidad física de Atlas se comprueba por separado. |

Los dos defectos afectan fiabilidad en límites transaccionales y temporales. No se interpretan como una demostración de acceso indebido ni como una auditoría exhaustiva de vulnerabilidades de toda la plataforma.

## Pruebas ejecutadas

Comando ejecutado en la raíz del checkout autorizado:

```powershell
node --test backend/domain/dorseyMongoCertification.test.js backend/domain/dorseyAuthorization.test.js backend/domain/dorseyWorld.test.js backend/domain/dorseyHttp.test.js
```

**29 PASS, 0 FAIL, 0 SKIP.** [Salida final](evidence/backend-review/final.txt). Son pruebas locales identificadas, con adaptador Mongo aislado cuando corresponde. No se suman como verificaciones de Atlas ni sustituyen la regresión completa coordinada por el agente principal.

## Helper para MongoDB real

Se añadió [dorseyMongoCertification.js](../../../backend/domain/helpers/dorseyMongoCertification.js), sin conexión propia, lectura de archivos de secretos ni cambios de índices. Su contrato de entrada es:

```javascript
runDorseyMongoConcurrency({
  infrastructure, env,
  actors: { owner, other },
  organizationId, projectId,
  recordCheck: async ({ name, status, evidence }) => { /* metadatos sanitizados */ }
})
```

El verificador principal debe establecer el destino exclusivo de pruebas y la propiedad de todas las identidades, organizaciones y proyecto suministrados. Los actores son contextos nativos de petición, sin incluir tokens en los resultados. El actor externo debe pertenecer a otra organización y no tener previamente permiso de edición sobre el proyecto. Puede conservar una concesión previa solo de lectura.

El helper exige una respuesta real de topología Mongo transaccional y los índices únicos de mundos, preferencias y grants antes de escribir. Esa comprobación no demuestra por sí sola que el clúster sea Atlas; la selección de Atlas, TLS, mínimos privilegios y red pertenecen al preflight principal. El helper no crea índices ni usa el adaptador de memoria como sustituto del servidor.

| Caso preparado | Qué comprueba | Estado en este subinforme |
| --- | --- | --- |
| Autorización dentro de una sesión | Dos decisiones de proyecto autorizadas con la misma sesión | **PASS** en Atlas real, ejecuci?n coordinada final |
| Carrera de preferencias | Dos solicitudes con la misma revisión: una confirma, otra recibe 409; queda una fila y una nueva revisión | **PASS** en Atlas real, ejecuci?n coordinada final |
| Activación idéntica simultánea | Dos respuestas correctas, una repetición reconocida, una sola fila/revisión | **PASS** en Atlas real, ejecuci?n coordinada final |
| Carrera de estado | Dos borradores incompatibles con la misma revisión: un ganador completo y un 409 | **PASS** en Atlas real, ejecuci?n coordinada final |
| Comando de estado idéntico | Una sola mutación y una sola entrada de auditoría de dominio | **PASS** en Atlas real, ejecuci?n coordinada final |
| Fallo parcial después de insertar auditoría | Se interrumpe tras una inserción real dentro de la transacción; el estado, la barrera del actor y su auditoría permanecen iguales después del aborto | **PASS** en Atlas real, ejecuci?n coordinada final |
| Revocación entre autorización y escritura | Se detiene al escritor antes de su primera barrera, se confirma la revocación y se libera la escritura; el reintento debe denegarse sin cambiar el nombre/revisión de contenido | **PASS** en Atlas real, ejecuci?n coordinada final |
| Reutilización tras revocación | El mundo antiguo, el guardado de estado y la actualización posterior deben ser rechazados | **PASS** en Atlas real, ejecuci?n coordinada final |

La pausa controlada precede a la primera escritura de autorización. No se mantiene un bloqueo de organización mientras se espera que el revocador confirme, lo que evitaría introducir un interbloqueo artificial en la prueba. El helper crea y revoca únicamente su propia concesión de prueba; el verificador principal retira los registros de sus identidades y organizaciones al terminar.

Las tres pruebas de contrato del helper comprueban que su plan no afirma certificación Atlas, que entradas incompletas fallan antes de consultar la base y que un adaptador de memoria sin evidencia de topología no puede iniciar estas pruebas. El resultado **PASS** de esas pruebas de contrato no cambia el estado **NOT TESTED** de los ocho casos de servidor.

## Ejecutor de Atlas y límites de limpieza

Se preparó [verify-dorsey-atlas.js](../../../backend/scripts/verify-dorsey-atlas.js). Sin opciones solo muestra el plan y no lee secretos ni abre conexiones. `--preflight` es de lectura; `--execute` requiere además `--test-environment`, conexión de pruebas y evidencia administrativa reciente que vincule por hashes el host, la base y el usuario verificados. No acepta TLS inseguro ni una base compartida o de producción.

El destino obligatorio es una base nueva y vacía con nombre `bs_dorsey_cert_20261202_<12 hex>` (36 bytes), dentro del clúster de staging autorizado. El nombre original de 43 bytes excedía el límite de 38 bytes de los [clústeres gratuitos de Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/). El ejecutor ahora verifica ese límite antes de abrir conexiones; se conservan las evidencias de los intentos anteriores. El coordinador debe crear un usuario temporal con `readWrite` limitado exclusivamente a esa base y eliminarlo al terminar. La contraseña se puede entregar mediante el entorno del proceso, sin escribirla en archivos. JWT y claves Hebra utilizados por la prueba se generan en memoria; **no certifican la custodia de claves reales**.

El ejecutor prepara índices nativos exclusivamente en las colecciones enumeradas en su plan. Crea tres identidades nativas sintéticas, dos organizaciones, una cuenta personal y un proyecto canónico, todos dentro de su base desechable. Comprueba el router HTTP real, Feed privado cifrado, aislamiento, persistencia recuperada por otro proceso Node, suspensión, recuperación, caducidad lógica y física, sesiones, concesiones, las ocho verificaciones concurrentes y las cadenas de auditoría de las dos organizaciones y del contexto personal. Incluye 24 lecturas HTTP del mundo propio con dos trabajadores, pausas de 500 ms entre sus solicitudes y comprobación de estado/revisión idénticos; registra p50, p95 y máximo sin inventar un SLA ni certificar capacidad productiva. La observación del TTL físico tiene un máximo de 120 segundos y emite progreso sin bloquear el proceso coordinador.

Antes de retirar las colecciones, vuelve a comprobar el nombre exacto, el nonce y el documento de propiedad `__dorsey_cert_owner`. Rechaza la limpieza si aparece cualquier colección no reconocida. Retira el documento de propiedad al final; no usa `dropDatabase`, no accede a otras bases y no reescribe contadores compartidos. Los contadores de esta base son exclusivos de la ejecución. La ejecución real y la eliminación del usuario temporal corresponden al coordinador, no a estas pruebas locales.

**PASS local inicial:** cinco pruebas negativas de seguridad del ejecutor: plan sin conexión ni exposición del entorno, modos explícitos, namespace/TLS/vinculación administrativa, vigencia de la autorización y límites de limpieza. [Salida](evidence/backend-review/runner-safety.txt). La ejecución focal conjunta con los casos anteriores produjo **34 PASS, 0 FAIL, 0 SKIP**. Se añadió una sexta prueba para rechazar por bytes el namespace original antes de la red y aceptar el nuevo nombre corto: **6 PASS, 0 FAIL, 0 SKIP** en la [validación posterior](evidence/backend-review/runner-safety-short-namespace.txt). Estos resultados **no certifican Atlas**. El ejecutor deja explícitamente sin certificar cifrado de discos del proveedor, custodia real, aceptación humana, móvil físico y protección de Preview.

```powershell
node --test backend/domain/dorseyAtlasValidationSafety.test.js
```

## Archivos de esta revisión

- `backend/services/dorseyAuthorization.service.js`
- `backend/services/dorseyWorld.service.js`
- `backend/domain/dorseyAuthorization.test.js`
- `backend/domain/dorseyWorld.test.js`
- `backend/domain/dorseyMongoCertification.test.js`
- `backend/domain/helpers/dorseyMongoCertification.js`
- `backend/domain/dorseyAtlasValidationSafety.test.js`
- `backend/scripts/verify-dorsey-atlas.js`

No se ejecutó ninguna operación de red, administración de Atlas, cambio de producción, despliegue, publicación o commit desde esta revisión. Los estados de Atlas deben actualizarse únicamente después de ejecutar el verificador principal y conservar su evidencia real.

## Cierre coordinado posterior

La ejecuci?n final en Atlas aprob? **25 comprobaciones**, incluidos los ocho casos de la tabla anterior. Se confirm? retirada de las 14 colecciones propias y del usuario temporal. La /32 temporal autorizada tambi?n se retir?. [Resultado final](evidence/atlas/execution.json), [control y usuario](evidence/atlas/control-plane-execution.json), [red](evidence/atlas/network-cleanup.json). La regresi?n global final tuvo **630 PASS, 0 FAIL y 1 SKIP externo opcional**; no se confunde con los contratos offline. El ensayo usa claves ef?meras y no acredita custodia alojada ni aceptaci?n humana.
