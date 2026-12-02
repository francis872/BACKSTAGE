# Certificación final del backend DORSEY

Fecha: 2 de diciembre de 2026, America/Bogota. Esta revisión ejecuta el mandato de certificación final, sin añadir capacidades ni modificar código de producto. Se leyeron completamente el mandato y el [informe precedente](../2026-12-02-certification/REPORT.md), además de la arquitectura y el modelo matemático implementados.

## Continuidad y ejecución nueva

Rama: `feature/dorsey-20261115`. HEAD evaluado: **`b6c522d801a769689f38717980a43416149ceae2`**. Código de implementación: **`9c0d1a60ab613678baab5641898100a64cb85142`**. El árbol estaba limpio al iniciar. Entre ambos commits no hay cambios en `backend`, `frontend` ni `scripts`; el segundo commit conserva documentación y evidencias.

Se verificaron los **148 archivos** del inventario precedente por longitud y SHA-256: ninguno ausente ni distinto. El [resultado de continuidad](evidence/backend/continuity-hashes.json) identifica también el hash del inventario consultado. Se registraron por separado los hashes actuales y blobs de **15 fuentes centrales**, idénticos entre ambos commits: [fuentes](evidence/backend/core-source-hashes.json). Estas verificaciones acreditan continuidad de contenido, no una firma digital ni la vigencia de una configuración alojada.

La nueva regresión se ejecutó de **17:31:57 a 17:33:29 UTC** —12:31:57 a 12:33:29 en Colombia— sobre ese HEAD:

- **631 casos: 630 aprobados, 0 fallidos, 1 omitido, 0 cancelados.** Duración del ejecutor de pruebas: **91,058 segundos**.
- Node **24.13.0** y Python **3.14.2**, utilizando el entorno científico ya existente. No se instaló infraestructura ni se sustituyó el intérprete.
- El único caso omitido es la ruta pública Miami–Los Ángeles, integración externa optativa condicionada a `SOI_LIVE_GEO_TEST=1` en `backend/services/soiGeo.service.test.js`. Su omisión no acredita que el proveedor externo esté disponible.

[Registro completo nuevo](evidence/backend/regression.txt) y [metadatos reproducibles](evidence/backend/regression-run.json). Los resultados anteriores de 630 pruebas no se copiaron como esta ejecución. La suite ejecuta servicios, HTTP y motores Python reales cuando así lo indica cada caso; los adaptadores Mongo aislados se identifican expresamente y no se presentan como Atlas.

El lanzador `backend/scripts/run-regression.js` desactiva la conexión privada Mongo y las credenciales de proveedores para esta suite, establece `NODE_ENV=test` y `PROJ_NETWORK=OFF`. No se abrió Atlas ni se leyeron archivos de secretos en esta revisión. Los tokens y claves sintéticos que necesitan los casos de ensayo pertenecen a sus fixtures.

## Implementación vinculada con pruebas

Todos los casos de backend indicados en esta tabla están incluidos y aprobados en el registro nuevo. **VALIDADO** se limita al criterio y entorno descritos.

| Criterio | Implementación ejecutada | Pruebas y resultado |
| --- | --- | --- |
| Autoridad contextual en el servidor | `dorseyPolicy.authorize` ejecuta `S ∧ C ∧ G ∧ Q ∧ ¬D`; `dorseyAuthorization.resolveIn`, `decisionIn` y `requireAccess` consultan sesión, membresía, recurso y concesiones vigentes. | **VALIDADO.** `dorseyAuthorization.test.js`: denegación de cada término, declaración profesional sin privilegios, contexto personal, concesiones externas, expiración, revocación y rol persistido. `dorseyHttp.test.js`: inyección de rol, contexto ajeno y solicitudes sin sesión. |
| Registro y elegibilidad reales | `dorseyCatalog` registra siete componentes existentes; `dorseyComposer.validateCatalog` valida contratos, DAG e incompatibilidades. `composeWorld` elimina mínimos no autorizados y sus dependientes. | **VALIDADO.** `dorseyComposer.test.js`: dependencias no autorizadas, ciclos, contratos desconocidos, DTO incompatibles y componentes no implementados. No basta un valor truthy ni una promesa como autorización. |
| Relevancia y función objetivo | `composeWorld` calcula las señales de intención, tarea, preferencias y perfil, costes normalizados, utilidad y penalización de Hamming; esas cifras intervienen en las ganancias marginales de la selección. | **VALIDADO.** Caso `[DORSEY math]`: aritmética conocida e independiente; prueba de estabilidad por histéresis. No son ecuaciones utilizadas solo en documentación. |
| Cobertura, presupuestos y reproducibilidad | El compositor diferencia elegibilidad `e`, selección `x` y materialización `z`, comprueba `z ≤ x ≤ e`, cierres, cobertura y consumos de carga/precarga. Ordena empates y calcula SHA-256 del manifiesto canónico. | **VALIDADO.** Pruebas de recursos, carga escalonada, presupuesto imposible/cero, reproducibilidad con entradas equivalentes y cambios de identidad/versiones. La alternativa incompleta declara `task_completed:false`. |
| Conexión entre servicio y matemática | `dorseyWorld.resolve` obtiene decisiones de `evaluateMany`, construye referencias canónicas, invoca `composeWorld` y valida el manifiesto. `/dorsey/resolve` y `/prepare` usan ese servicio. | **VALIDADO.** `dorseyWorld.test.js` y `dorseyHttp.test.js` ejercitan el servicio y router reales, no manifiestos precalculados. |
| Preparación y activación distintas | `prepare` solo resuelve; devuelve `PREPARADO`, cero escrituras y cero operaciones de negocio. `mutate` exige intención admitida para activar. | **VALIDADO.** Preparación sin filas/auditoría nuevas; rechazo de `prediction` como intención; perfil y preferencias no crean permisos. |
| Suspensión, recuperación e invalidación | `dorseyState.nextState` aplica transiciones; `dorseyWorld.mutate/getWorld` revalidan autorización y composición. El repositorio cifra el estado permitido con Hebra, aplica CAS, idempotencia y caducidad lógica. | **VALIDADO local.** `dorseyWorld.test.js`: estado recuperado tras recrear servicio, suspensión sin borrar el proyecto, reintentos, cambios de autorización, conflicto CAS, mundo vencido, fallo de cifrado/base sin fallback y separación entre guardar/suspender. |
| Protección de proyectos canónicos | Los permisos externos se limitan a `analysis_runs` y operaciones explícitas; los endpoints heredados también verifican denegaciones y barreras transaccionales. | **VALIDADO local.** `dorseyLegacyProjectAccess.test.js` y pruebas HTTP/servicios: lectura/edición diferenciadas, IDOR/BOLA, referencias del Feed, recomendaciones y rollback de mutaciones ante fallo de auditoría. |
| Feed personal y aislamiento | Registro personal nativo sin organización; `personalFeed.service` usa identidad, cifrado y auditoría existentes; las consultas privadas pertenecen al usuario. | **VALIDADO local.** Registro/login/Feed HTTP real con Mongo aislado, comentarios, visibilidad privada/pública, rechazo de contexto organizacional forjado y sesiones revocadas. |
| Precarga sin acciones de negocio | El compositor produce únicamente módulos estáticos registrados y `business_operations:[]`. `dorseyPreload.mjs` ejecuta una cola limitada, ahorro de datos, prioridad explícita y cancelación de trabajos obsoletos; no dispone de transporte de negocio. | **VALIDADO backend e inspección de cliente.** Pruebas de compositor y preparación HTTP aprobadas. La ejecución nueva de las pruebas del cliente corresponde al subinforme frontend; no se suma aquí su resultado antes de recibirlo. |
| Consumo del manifiesto por el cliente | `dorseyClient.mjs` verifica hash, identidad y contexto; `dorseyRegistry.mjs` limita componentes/imports a registros compilados; `DorseyWorkspace` materializa el plan recibido. | **VALIDADO por trazabilidad de código.** La aceptación visual y las pruebas actuales del cliente se documentan por separado; esta revisión del backend no las sustituye. |

Fuentes principales: [compositor](../../../backend/domain/dorseyComposer.js), [catálogo](../../../backend/infrastructure/dorseyCatalog.js), [política](../../../backend/domain/dorseyPolicy.js), [autorización](../../../backend/services/dorseyAuthorization.service.js), [servicio de mundos](../../../backend/services/dorseyWorld.service.js), [repositorio](../../../backend/repositories/dorseyWorlds.repository.js) y [router](../../../backend/routes/dorsey.routes.js).

La heurística es determinista, con cierre de dependencias y ganancia marginal positiva: **no demuestra optimalidad global ni inexistencia matemática de toda alternativa**. Los costes son estimaciones del catálogo, no límites de RAM, CPU o tráfico cartográfico del dispositivo. Los valores predeterminados del compositor puro son distintos de los aportados por el orquestador: el servicio usa 2048 KiB, 256 MiB, 100 ms y 10 unidades visuales, dentro de sus límites validados; el manifiesto conserva los presupuestos efectivamente aplicados. Un import estático ya iniciado puede terminar su transferencia; cancelar descarta cola/resultados, sin prometer retirar bytes descargados.

## Escenarios solicitados y capacidades ausentes

| Escenario | Parte comprobada | Estado y límite |
| --- | --- | --- |
| A: persona individual | Registro/uso de Feed sin organización, publicaciones propias y perfil. | **VALIDADO** para esa parte. **PENDIENTE** el recorrido completo que exige un buscador profesional y oportunidades profesionales personales: no están implementados como tales. |
| B: arquitecto o avaluador | Perfil declarado que orienta herramientas existentes; acceso al mismo proyecto canónico mediante concesión explícita. | **VALIDADO** para composición y permisos. **PENDIENTE** descubrimiento/gestión de encargos profesionales y verificación de credenciales; la declaración no acredita habilitación ni emite avalúos. |
| C: administrador | Membresía y rol vigentes, recursos de su organización y rechazo de operaciones ajenas. | **VALIDADO local** por las pruebas de autorización/HTTP. La administración alojada actual se evalúa aparte. |
| D: una identidad y varios contextos | Identidad conservada entre contexto personal/organizacional, varios perfiles declarados y proyecto compartido sin membresía implícita. | **VALIDADO backend**. La continuidad interactiva y comprensión humana requieren sus evidencias propias. |
| E: nueva necesidad | Tareas/perfiles recombinan componentes registrados sin dashboard adicional por oficio. | **VALIDADO** por extensión de señales y manifiestos reales. Una capacidad inexistente no aparece como funcional para satisfacer artificialmente la tarea. |

`find-professionals` está implementada como apertura del Feed y declara expresamente que no es un buscador de profesionales verificados ni contratación. `offer-services` no crea encargos. Sí existe un ranking **territorial** de oportunidades en `insights.service`/`opportunities.js`, consumido por `GeoInsights`, con contexto organizacional obligatorio; no equivale a un mercado de oportunidades profesionales personales. No se reconstruyó ni extendió ninguno de esos servicios para completar ficticiamente los escenarios A/B.

## Matriz de cierre y límites externos

| Criterio | Estado | Condición y evidencia |
| --- | --- | --- |
| Continuidad de fuentes e inventario previo | **VALIDADO** | 148 hashes y 15 fuentes centrales cotejadas; commits identificados. |
| Regresión backend nueva | **VALIDADO** | 630 aprobadas, cero fallidas; una integración externa optativa omitida. |
| Matemática, permisos y ciclo de vida en alcance local | **VALIDADO** | Implementación y casos concretos vinculados arriba. No se identificó un defecto nuevo confirmado que requiriera modificar producto. |
| Registro de la integración externa omitida | **PENDIENTE** | No se ejecutó una nueva ruta pública Miami–Los Ángeles. No es condición matemática de Dorsey. |
| Persistencia/concurrencia nuevas en Atlas | **PENDIENTE** en esta revisión | No se ejecutaron operaciones Atlas. Las 25 comprobaciones reales del informe precedente son antecedentes de código identificado y conservado, no una nueva ejecución ni prueba de la configuración actual de Preview. |
| Seguridad y custodia alojadas | **BLOQUEADO** desde la evidencia local | Se requieren metadatos vigentes del proveedor, separación por entorno, políticas y custodia autorizada. Ni los hashes ni claves de prueba certifican esos controles. |
| Escenarios A/B completos | **PENDIENTE** | Capacidades profesionales ausentes; no se inició su desarrollo en esta certificación. |
| Aceptación humana escritorio/móvil físico | **PENDIENTE** | Solo el propietario/evaluador puede aceptarla; corresponde al protocolo humano, no a esta suite. |
| Reversión alojada efectivamente probada | **BLOQUEADO** | Requiere un entorno y operación autorizados. Este subinforme no confunde instrucciones con ejecución. |
| Integración VELA, módulos nuevos y rediseño | **NO APLICA** | Expresamente excluidos del mandato; no se añadieron. |

No hay criterios nuevos **FALLIDO** en la regresión ejecutada. Esta ausencia no convierte en validados los criterios pendientes o bloqueados.

**Conclusión acotada:** backend DORSEY validado técnicamente para las capacidades locales descritas. No habilita por sí solo Preview ni producción y no certifica los escenarios profesionales no implementados. Las tres decisiones globales solicitadas deben integrar este subinforme con seguridad alojada, rollback y aceptación humana; desde este alcance no procede declarar producción apta.

## Reproducción y archivos

Desde la raíz del checkout, usando el Python científico existente mediante `BSIE_PYTHON`:

```powershell
node backend/scripts/run-regression.js --test-concurrency=1
```

El registro de esta ejecución identifica versiones, argumentos, fechas y código exactos. Solo se añadieron este subinforme y sus evidencias nuevas en `evidence/backend`; no se sobrescribieron los informes/evidencias anteriores, no se cambió código de producto y no se hizo commit, push, merge, despliegue, cambio de red ni operación de producción desde esta revisión.
