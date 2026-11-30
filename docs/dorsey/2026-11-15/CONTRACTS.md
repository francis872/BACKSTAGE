# Contratos y ejecución local de DORSEY

Cierre documental: **29 de noviembre de 2026**. Este documento describe el código de la rama de trabajo. No acredita un despliegue, una migración aplicada ni una validación de Atlas real.

## Fuentes del contrato

- [Rutas HTTP](../../../backend/routes/dorsey.routes.js) y [servicio de mundos](../../../backend/services/dorseyWorld.service.js).
- [OpenAPI DORSEY](../../../backend/infrastructure/dorseyOpenApi.js), incorporado al [OpenAPI del núcleo](../../../backend/infrastructure/coreOpenApi.js). La aplicación lo expone en `GET /operations/openapi` con autenticación y rol organizacional admitido.
- [Catálogo versionado](../../../backend/infrastructure/dorseyCatalog.js): componentes, variantes, tareas, servicios, DTO y capacidades ausentes.
- [Orientación por perfiles declarados](../../../backend/infrastructure/dorseyProfiles.json): intereses y tareas; autoridad de autorización igual a ninguna.
- [Política](../../../backend/domain/dorseyPolicy.js), [autorización vigente](../../../backend/services/dorseyAuthorization.service.js) y [estado validado](../../../backend/domain/dorseyState.js).
- [Contrato del cliente y precarga](CLIENT.md) y [modelo matemático](MATHEMATICS.md).

## Transporte y autoridad

Las rutas del backend comienzan en `/dorsey`. El navegador usa `/api/dorsey` mediante el proxy existente. Todas requieren la sesión nativa de Backstage y responden con `Cache-Control: no-store`; no son endpoints anónimos. Los cuerpos son JSON con campos admitidos expresamente. El cliente no envía funciones, consultas, rutas de importación ni URLs de ejecución.

Un contexto tiene forma `{kind,id}`: `kind` es `personal`, `organization` o `project`; `id` es una cadena de entero positivo. Se recomienda enviarlo explícitamente. La selección de contexto no sustituye la validación de sesión, pertenencia, concesiones, vigencia, recursos y denegaciones del almacenamiento. No se crea una organización para abrir el contexto personal.

La autorización aplica `S ∧ C ∧ G ∧ Q ∧ ¬D`. Un perfil, profesión o preferencia no concede permisos. Un proyecto externo concedido no abre las listas de su organización. Las operaciones de escritura vuelven a comprobar los permisos dentro de la transacción; no se confía en un manifiesto anteriormente recibido.

| Método y ruta | Entrada principal | Resultado y condiciones |
| --- | --- | --- |
| `GET /dorsey/catalog` | Sesión vigente | `version`, tareas con `id`, `label`, `limitations`, capacidades `unavailable`. Explica disponibilidad; no autoriza recursos. |
| `GET /dorsey/contexts` | Sesión vigente | `data`: contexto personal, organizaciones admitidas y proyectos concedidos que pueden leerse. |
| `GET /dorsey/preferences` | Identidad propia vigente | Revisión y ajustes propios descifrados después de autorizar su lectura. |
| `PUT /dorsey/preferences` | `{revision,settings}` | Guarda preferencias con CAS y cifrado Hebra; devuelve revisión y ajustes. |
| `POST /dorsey/resolve` | Especificación | Manifiesto calculado, especificación normalizada, `scope_key`, versiones, limitaciones y ciclo `AUSENTE`. No escribe ni activa. |
| `POST /dorsey/availability` | Especificación | Misma resolución autorizada, con explicaciones de elegibilidad. No escribe ni activa. |
| `POST /dorsey/prepare` | Especificación | Plan `PREPARADO`, revisión `0`, `persisted:false`, `business_operations:0`, `server_writes:0`. |
| `POST /dorsey/activate` | `{spec,world_id,revision,command_key,intention}` | Recompone y autoriza antes de persistir el mundo; activa únicamente por intención explícita. |
| `GET /dorsey/worlds/{id}` | Identificador de mundo | Recupera únicamente el estado propio vigente; recompone antes de devolverlo. La lectura por sí sola no cambia el ciclo. |
| `PATCH /dorsey/worlds/{id}/state` | `{revision,command_key,state?}` | Guarda estado permitido con CAS. No guarda proyectos, activos ni documentos de negocio por este endpoint. |
| `POST /dorsey/worlds/{id}/suspend` | `{revision,command_key,state?}` | Persiste el estado permitido y cambia a `SUSPENDIDO`. |
| `POST /dorsey/worlds/{id}/recover` | `{revision,command_key,intention}` | Revalida antes de pasar de `SUSPENDIDO` a `RECUPERADO`. |
| `GET /dorsey/projects/{id}` | Identificador canónico del proyecto | Devuelve una proyección del mismo `analysis_runs`, contexto y permiso `update` evaluado independientemente. Requiere `read` sobre ese proyecto. |
| `PATCH /dorsey/projects/{id}` | `{revision,name}` | Cambia el nombre canónico con `update` vigente y CAS; devuelve `dorsey_revision`. |
| `GET /dorsey/projects/{id}/grants` | Identificador del proyecto | Lista concesiones sólo con `manage` vigente sobre ese proyecto. |
| `POST /dorsey/projects/{id}/grants` | Destinatario, operaciones, efecto y vencimiento | Crea una concesión específica. Requiere `manage` y tener cada operación concedida; no crea una membresía. |
| `DELETE /dorsey/grants/{id}` | `{context,revision}` | Revoca la concesión mediante CAS y avanza la versión de autorización. |
| `POST /dorsey/measure` | `{context,geometry}` | Medición exploratoria WGS84 con el motor existente; exige `read` sobre `map:base`. Geometría validada de hasta 16 KB. |
| `POST /dorsey/geography/capabilities` | `{context,query?}`; consulta vacía | Informa sólo búsqueda: geocodificación, disponibilidad de sugerencias y proveedor. Rutas, elevación y superficie no están habilitadas en este adaptador. |
| `POST /dorsey/geography/geocode` | `{context,query}` | Busca con el servicio geográfico existente después de autorizar `read` sobre `map:base`. Sin listas privadas ni persistencia de consultas. |
| `POST /dorsey/geography/autocomplete` | `{context,query}` | Sugerencias del proveedor configurado y autorizado; nunca autocompleta con Nominatim público. |

La especificación acepta `context`, `task`, `intent:{tasks}`, `budgets`, `entry` y `previous_world_id`. Las tareas y variantes deben estar registradas. Los presupuestos admiten `network_kb`, `memory_mb`, `compute_ms` y `visual`; son costes estimados del plan, no límites impuestos al sistema operativo. El servidor completa los valores omitidos y aplica máximos.

El identificador de mundo tiene formato `dorsey_` seguido de 64 caracteres hexadecimales. El manifiesto `dorsey-world-1` incluye identidad, contexto, versiones, componentes, acciones autorizadas, dependencias, navegación, selección, plan de carga e integridad SHA-256 del JSON canónico. El hash detecta cambios; no es una credencial ni prueba de habilitación profesional. El cliente contrasta el manifiesto con su registro permitido y lo vuelve a comprobar antes de usarlo.

## Ciclo, revisión e integridad

`AUSENTE → PREPARADO` es una preparación sin persistencia. La activación explícita abre `ACTIVO`; suspender conserva el estado y recuperarlo explícitamente abre `RECUPERADO`, que también es activo. `INVALIDADO` exige resolver de nuevo. Un mundo suspendido no monta herramientas privadas hasta su recuperación autorizada.

Las intenciones de activación son `open_context`, `open_project`, `open_property` o `request_tool`; recuperación admite `open_context` o `request_tool`. Predicción y precarga no son intenciones de activación. El `command_key` admite de 8 a 100 caracteres alfanuméricos, guion y guion bajo; es una referencia de idempotencia, no un secreto. Se puede repetir el último comando reconocido con el mismo contenido. Reutilizarlo para un cambio distinto o enviar una revisión obsoleta produce conflicto; no se promete un historial ilimitado de idempotencia.

El estado admite `filters`, `selection`, `map_camera`, `drafts` y `active_component`, hasta 24 KB totales. Los borradores sólo pueden usar las claves de componentes registrados, con JSON de profundidad y tamaño limitados. Guardar un borrador no publica su contenido ni confirma una operación de negocio. Los conflictos CAS y fallos recuperables deben conservar el borrador para que el usuario decida cómo resolverlos.

Los mundos y preferencias se protegen con Hebra AES-256-GCM. La vinculación autenticada incluye usuario, contexto, mundo, revisión, estado y vencimiento según corresponda. Los mundos tienen retención de 30 días desde cada escritura; su caducidad lógica se verifica antes de esperar al recolector TTL de MongoDB. Los índices TTL afectan estado de interfaz, no proyectos ni documentación de negocio. Se necesitan las claves históricas correctas para abrir registros antiguos; no existe recuperación mágica sin esas claves.

## Componentes, perfiles y servicios existentes

| Componente registrado | Página existente | Servicio admitido |
| --- | --- | --- |
| `account` | Cuenta | `identity.profile` |
| `feed` | Feed | `feed.entries` |
| `explorer` | Explorador Territorial | `map.context` |
| `projects` | Proyectos | `projects.records` |
| `assets` | Activos | `assets.records` |
| `comparison` | Comparación | `comparison.studies` |
| `organization` | Organización | `organization.members` |

Proyectos, Activos y Comparación dependen del Explorador y se presentan como herramientas contextuales. La organización, los activos y las comparaciones se enlazan a su contexto organizacional; el contrato actual no habilita estudios comparativos de un proyecto externo aislado. Los servicios de negocio conservan sus endpoints y validaciones existentes; DORSEY no ofrece un ejecutor genérico de funciones.

Los ajustes permiten hasta ocho perfiles declarados con `id`, `profession`, `interests` y `needs`, un `active_profile` y preferencias `pinned`, `hidden`, `boosted`, `entry`, `saveData`. La guía de profesiones es configuración versionada de intereses. No verifica credenciales ni autoriza firma, avalúos o contratación. Las capacidades ausentes se publican expresamente en el catálogo.

La consulta geográfica usa los campos existentes `q`, `limit`, `countryBias`, `regionBias`, `viewbox`, `bounded`. `q` tiene entre 2 y 120 caracteres y `limit` entre 1 y 5. Conserva procedencia, precisión y necesidad de selección humana del resultado. Una coincidencia de calle no acredita un número de predio. La clave de cuota sale del actor y contexto autorizados por el servidor. El límite de 30 búsquedas por minuto es local por proceso; no coordina todas las instancias de Vercel. Los tres POST de búsqueda son lecturas y están excluidos de las escrituras de auditoría y de los avisos de mutación del cliente.

## Errores y recuperación

| Estado | Significado real | Tratamiento |
| --- | --- | --- |
| `400` | Campo, contexto, tarea, intención, revisión o geometría inválidos | Corregir la entrada; no ampliar permisos desde el cliente. |
| `401` | Falta sesión o ya no es vigente | Recuperar el acceso nativo. Una respuesta tardía no debe cerrar la sesión nueva. |
| `403` | Operación sin autorización vigente | Invalidar el entorno privado afectado; consultar permisos actuales. |
| `404` | Contexto/recurso no disponible, mundo propio ausente o caducado | No inferir existencia de recursos ajenos. Resolver el contexto autorizado. |
| `409` | CAS, ciclo o composición cambiados, o integridad cifrada no comprobable | Conservar borradores; distinguir conflicto de guardado de invalidación. No incrementar revisiones a ciegas ni ignorar fallos de integridad. |
| `413` | Geometría, estado o registro demasiado grandes | Reducir la entrada conservando el trabajo del usuario. |
| `422` | Tarea sin capacidades o presupuesto factibles | Mostrar la limitación y una alternativa disponible; no afirmar que se completó la tarea. |
| `429` | Cuota o límite de concesiones alcanzado | Esperar o revisar los elementos existentes; evitar reintentos continuos. |
| `503` | Persistencia, claves históricas o proveedor no disponibles | Conservar el borrador y permitir reintento informado. No sustituir resultados por datos inventados. |

Los fallos públicos de búsqueda utilizan el [catálogo seguro](../../../backend/utils/geocoderFailure.js): `GEOCODER_TOKEN_REJECTED`, `GEOCODER_ACCESS_DENIED`, `GEOCODER_RATE_LIMITED`, `GEOCODER_TIMEOUT` y `GEOCODER_UNAVAILABLE`. No se devuelven credenciales, URLs de proveedor ni cuerpos de error externos. El cliente descarta respuestas privadas antiguas al cambiar usuario, contexto, parámetros o versiones, incluso si la lectura JSON termina después de navegar.

## Ejecución local

Usar Node.js 24 y las dependencias fijadas en los lockfiles. Los comandos siguientes se ejecutan desde la raíz del repositorio. No requieren Docker. Si las dependencias aún no están instaladas:

```powershell
npm --prefix backend ci
npm --prefix frontend ci
```

Para operar contra un Atlas de pruebas autorizado, configurar los secretos fuera del repositorio y sin imprimir sus valores: `MONGODB_URI`, un `MONGODB_DB` explícito, `JWT_SECRET`, `HEBRA_ACTIVE_KEY_ID` y `HEBRA_ENCRYPTION_KEYS`. Las claves deben ser propias del entorno y conservar su custodia histórica. La base necesita el esquema existente y soporte de transacciones. El servicio no usa persistencia en memoria cuando fallan Atlas o las claves. No se proporcionan cuentas, contraseñas ni tokens de ejemplo para producción.

En dos terminales independientes:

```powershell
npm --prefix backend start
```

```powershell
npm --prefix frontend run dev -- --host 127.0.0.1
```

El backend utiliza el puerto 4000 por defecto y Vite el 5173. Vite redirige `/api` al backend; `VITE_LOCAL_API_TARGET` permite especificar otro destino local autorizado. Las búsquedas externas dependen de la configuración real del proveedor; Mapbox requiere cuenta y permiso de almacenamiento permanente para el flujo que conserva ubicaciones. No se deben introducir secretos en variables públicas del frontend.

## Comprobaciones reproducibles

La regresión del backend borra del proceso hijo las conexiones y credenciales externas relevantes y utiliza las fixtures identificadas de cada prueba. No certifica Atlas real:

```powershell
npm --prefix backend test
```

Una selección acotada de DORSEY se puede ejecutar sin repetir toda la plataforma:

```powershell
node backend/scripts/run-regression.js domain/dorseyComposer.test.js domain/dorseyAuthorization.test.js domain/dorseyWorld.test.js domain/dorseyHttp.test.js domain/dorseyGeography.test.js domain/dorseyLegacyProjectAccess.test.js
```

Pruebas unitarias del frontend y compilación:

```powershell
npm --prefix frontend test
npm --prefix frontend run build
```

El benchmark usa el compositor y validador reales con una decisión sintética autorizada, sin datos privados, MongoDB ni red. Informa percentiles de duración y variación del heap del proceso; no certifica capacidad productiva ni memoria de componentes del navegador:

```powershell
node backend/scripts/benchmark-dorsey.js
```

El plan de índices sólo muestra el registro de índices y versión; no conecta a Atlas ni aplica cambios:

```powershell
npm --prefix backend run mongo:plan
```

Este procedimiento no incluye `mongo:init` ni `--apply`. Aplicar índices y verificar las transacciones, el TTL, el cifrado, el reinicio y el aislamiento en Atlas requieren un entorno de pruebas autorizado y evidencia separada. Un plan correcto no acredita una migración aplicada.

El recorrido automatizado de navegador requiere una compilación vigente y Chrome o un navegador compatible indicado mediante `SOI_TEST_BROWSER`:

```powershell
node frontend/scripts/dorsey-browser.mjs
```

Utiliza Express, React, autorización, composición y Hebra reales con un adaptador Mongo aislado declarado. Genera sus cuentas y claves efímeras dentro de la fixture de prueba; no configura credenciales ficticias de producción. Escribe evidencias en `evidence/browser`. Puede consultar cartografía pública; no debe interpretarse como prueba de todos los proveedores externos. No acredita Atlas, aceptación humana ni un teléfono físico. No despliega, publica ni modifica producción. Los resultados finales del incremento corresponden al informe de cierre y sus evidencias.
