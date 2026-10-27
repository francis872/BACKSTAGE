# Auditoría previa a integración — BACKSTAGE Intelligence

Fecha: **27 de octubre de 2026, America/Bogota**. Dictamen: **NO APTO PARA FUSIÓN**.

[Comprobación final, resultados y hashes](evidence/final-audit.json).

La auditoría encontró y reprodujo el error geográfico comunicado, preparó una corrección local con pruebas y comprobó la navegación existente. También identificó avisos de seguridad en dependencias de desarrollo, un problema de privacidad del registro genérico de errores y controles de destino/arranque que no se aplican al punto de entrada serverless. Las verificaciones externas y la aceptación completa siguen pendientes. **No se fusionó, publicó ni modificó infraestructura productiva. No se escribieron, reinicializaron ni borraron bases de datos.**

## A. Identificación y comparación

| Referencia | Identificación |
| --- | --- |
| Repositorio | `francis872/BACKSTAGE` |
| `main` remoto, conservado | `aec20ffbf63dd9a82d6e94bedc3c767c085f2ac1` |
| Rama publicada auditada | `review/backstage-2-operational-closure-20261027` |
| Commit publicado auditado, conservado | `c1a53851d472d9193e7b4427e27accb0dd3bb651` |
| Rama local derivada con corrección e informe | `audit/backstage-2-premerge-20261027` |
| Diferencia publicada respecto de `main` | **1.309 añadidos, 235 modificados y 47 eliminados**, 1.591 archivos |
| PR existente | [#2, borrador](https://github.com/francis872/BACKSTAGE/pull/2), sin fusión |

El [inventario completo](evidence/repository-inventory.json) conserva las rutas de todos los archivos, cambios de paquetes/scripts, 39 archivos de rutas API, montajes Express, rutas React, grafo de importaciones de páginas y nombres de variables usados en fuentes. El inventario es estático; no convierte archivos o imports en capacidades operativas. Los hashes de las correcciones y los resultados están en [audit-checks.json](evidence/audit-checks.json).

La comparación de dependencias confirma la eliminación de `pg`, `node-pg-migrate` y `dotenv-cli`; se incorporan `@mapbox/vector-tile`, `pbf` y `@vercel/functions`. No cambian las dependencias declaradas del frontend frente a `main`. Se retiran migraciones/esquemas SQL y configuraciones históricas Docker/Railway/Neon. Eso modifica fuentes y empaquetado; **no se ejecutó una migración de datos**. Los lockfiles se conservaron durante esta auditoría.

La copia de trabajo de desarrollo original y su índice no se reiniciaron. La corrección vive únicamente en la rama local derivada; el commit publicado sigue teniendo el defecto de `bbox` descrito abajo.

## B. Estado real de implementación e integración

Estados: **implementada** significa comportamiento comprobado en el alcance indicado; **parcial** identifica cobertura funcional incompleta; **pendiente de configuración** requiere un recurso externo; **desconectada** significa que no hay montaje o ejecución transversal demostrada; **rota** identifica un fallo reproducido. Ninguno certifica operación productiva completa.

| Capacidad | Estado y conexión efectiva | Evidencia y límite |
| --- | --- | --- |
| Navegación principal | Implementada: Explorador, Feed, Cuenta y Organización | [21 comprobaciones de navegador](evidence/browser-origin.json); cinco anchos, de 320 a 1.920 px. API de ensayo explícita. |
| Explorador como interfaz central | Implementada en UI: `ExplorerWorkspace` conserva el mapa y monta herramientas contextuales | Proyectos, activos, comparadores, SOI, rutas y supervisión se abren desde el Explorador. No se añadió navegación. |
| Mapa 2D, 3D y globo | Parcial: controles y contexto WebGL2 comprobados con aplicación compilada y cartografía pública | [Prueba integrada](evidence/explorer-real-webgl.json): tres modos, cero excepciones JS, 27 respuestas OpenFreeMap y 18 S3 con HTTP 200. La captura del compositor por software no terminó; no acredita aceptación visual completa. |
| Relieve DEM de la cámara | **Rota en el commit publicado** para vistas polares; corrección local implementada | Reproducción real y pruebas antes/después en sección F. El servicio sigue rechazando entradas fuera de contrato. |
| Pendientes, curvas, perfiles e hidrología | Parcial: motores y herramientas conectados, pruebas numéricas locales aprobadas | El Explorador solicita mallas de 8×8 muestras; la resolución nominal de la fuente de 90 m no es la separación entre muestras de esa malla. Curvatura/hidrología usan aproximaciones y no constituyen topografía de ingeniería. |
| Búsqueda, coordenadas y rutas | Implementada con contratos y errores explícitos; integración autenticada completa pendiente | Nominatim y OSRM públicos respondieron; no se equipara eso a una búsqueda de usuario persistida. Rutas son planificación sin tráfico/GPS en vivo. |
| Capas, medición, importación/exportación | Parcialmente comprobada | Rutas `/spatial`, `/layers`, herramientas de dibujo y administración siguen conectadas. Las pruebas locales cubren motores y contratos; no se ejecutó una importación persistente ni una nueva exportación desde Atlas. No se certifica cualquier formato/fuente externa. |
| Activos, proyectos y comparación | Implementada en los recorridos comprobados | Creación de proyecto desde territorio, preservación del contexto al navegar y recuperación tras recarga: navegador de ensayo; controles de persistencia/aislamiento: suites backend. |
| Portafolio inmobiliario y comparador anterior | Conservados | `AssetsWorkspace` monta `RealEstatePortfolio`; `AdvancedComparator` ofrece `LegacyAdvancedComparator`. No se eliminaron para simplificar. |
| Propiedad Horizontal y operaciones | Implementada según contratos y regresión; aceptación Atlas nueva pendiente | Capa en `ExplorerWorkspace`, operaciones y paneles propios del objeto. Se preservan las evidencias Atlas anteriores; en esta auditoría no se crearon ni borraron registros. |
| Inteligencia matemática y espacial | Implementada en motores y conectada a herramientas | 39 pruebas científicas, suites JS y casos de vecindad/Moran/LISA/KDE/regresión/tiempo/optimización. No se certifica que todo conjunto de datos cumpla supuestos ni toda opción mediante un recorrido humano. |
| Inteligencia económica | Implementada y conectada a PH y proyectos | Regresión de dinero exacto, restricciones, escenarios y aislamiento. Datos/controles comerciales reales y aceptación operacional siguen pendientes. |
| Inteligencia normativa colombiana | Implementación versionada y revisión humana presentes; vigencia jurídica completa pendiente | Pruebas de catálogo, reglas y trazabilidad. No se renovó por inferencia la vigencia de todas las fuentes ni se presenta como asesoría jurídica certificada. |
| Community y documentos | Implementada y conectada con selección territorial y permisos | Se reutilizan documentos nativos, Hebra, versiones y evidencias cifradas. Regresión aprobada; no se cargaron documentos reales ni se repitió aceptación Atlas. |
| Colaboración / Colab | Parcial | Feed, comentarios, proyectos referenciados y publicación entre organizaciones administradas están implementados en `collaboration.service.js`. Eso no demuestra el flujo completo de alianzas formales, objetivos, alcance, métricas y acuerdos de intercambio requerido para Colab. |
| Backstage Identity, MFA y sesiones | Implementada en el alcance local comprobado | Pruebas de membresía actual, roles, revocación, desafíos MFA y recuperación. Trece comprobaciones de UI de cuenta; no se usaron sesiones reales. |
| Correo de recuperación y verificación | Pendiente de configuración y entrega real | Adaptador Resend y estados UI presentes. No se enviaron correos, verificaron DNS ni certificaron permisos/dominio de una cuenta. |
| Hebra y cifrado | Implementados en servicios nativos y regresión; custodia externa pendiente | AES-256-GCM, claves por ID, contexto autenticado, integridad y auditoría encadenada. No se rotaron claves reales ni se certificaron almacén independiente, recuperación productiva, IPFS, blockchain o firma digital externa. |
| Observabilidad y trabajos autónomos | Parcial / pendiente de infraestructura | `requestTelemetry` está en Express. Las herramientas `scripts/operations/*` preparan controles, observación y outbox; no son por su existencia un monitor independiente, un panel de alerta recibida ni un worker permanente alojado. |
| `PlatformArchitecture.jsx` | Desconectada como página antigua | No aparece en el grafo de imports de `App`; el diagnóstico interno actual sí se abre en Organización y está comprobado en navegador. No implica pérdida del diagnóstico actual. |

### Montaje real de React

`App.jsx` registra `/`, `/login`, `/signup`, `/dashboard`, `/recover-account`, `/reset-password` y `/verify-email`, además de redirecciones SOI y Clean Com. La selección de herramientas ocurre con `page` en `/dashboard`, no mediante aplicaciones independientes. `ExplorerWorkspace` importa y monta `NativeTerritorialExplorer` y conserva su host al cambiar de herramienta.

El identificador `TerritorialExplorer` declarado en `App.jsx` es una carga perezosa antigua que no se monta allí. **`frontend/src/pages/TerritorialExplorer.jsx` no existe en la rama auditada**; el componente activo es `NativeTerritorialExplorer.jsx`. El inventario encuentra 24 páginas, 23 alcanzables por imports, pero importación estática y montaje efectivo no son equivalentes. Se contrastaron los `case` activos, el registro SOI y los recorridos anteriores.

## C. Pruebas ejecutadas y resultados

Se reinstalaron dependencias en la copia aislada, desde lockfiles y caché: `npm ci --offline --prefix backend --no-audit --no-fund` y el equivalente frontend. Se instalaron 130 y 93 paquetes, respectivamente. No se usaron Docker, bases operativas ni credenciales de producción en pruebas.

| Comprobación / comando | Resultado | Evidencia |
| --- | --- | --- |
| Backend antes de corregir, con intérprete científico configurado | 470 aprobadas, 1 omitida, 0 fallidas | [Línea base](evidence/backend-scientific-env.txt) |
| Frontend antes de corregir, con lectura autorizada para esbuild | 41 aprobadas | [Línea base](evidence/frontend-authorized.txt) |
| `npm test --prefix backend`, con `BSIE_PYTHON` al entorno científico existente | **472 aprobadas, 1 omitida, 0 fallidas** | [Regresión final](evidence/backend-final.txt) |
| `npm test --prefix frontend` | **47 aprobadas** | [Regresión final](evidence/frontend-final.txt) |
| `npm run build --prefix frontend` | Aprobada; advertencias de chunks grandes | [Compilación](evidence/frontend-build-final.txt) |
| `node --test frontend/tests/demViewport.test.mjs backend/domain/demViewport.test.js` | 8 pruebas nuevas aprobadas; incluidas en las suites anteriores | [Código frontend](../../../frontend/tests/demViewport.test.mjs), [backend](../../../backend/domain/demViewport.test.js) |
| `python -m unittest bsie.test_engine bsie.test_advanced bsie.test_temporal sanitary.test_engine deployment.test_science -v`, con Python científico existente | **39 aprobadas** | [Resultados](evidence/scientific.txt) |
| `python -m unittest discover -s probability -p 'test_*.py' -v`, con Python del sistema | **6 aprobadas** | [Resultados](evidence/probability-system.txt) |
| `node frontend/scripts/soi-browser-smoke.mjs --origin` | **21 comprobaciones**, cero excepciones; API de ensayo y WebGL deshabilitado para comprobar degradación | [Recorrido](evidence/browser-origin.json) y [capturas](evidence/browser-origin/explorer-desktop.png) |
| `node frontend/scripts/soi-browser-smoke.mjs --account-security` | **13 comprobaciones**, cero excepciones; no correo real ni Atlas | [Recorrido](evidence/browser-account-security.json) |
| `node frontend/scripts/audit-map-bbox.mjs` | Cámara real MapLibre: cinco casos; dos rechazos 400 demostrados con límites sin adaptar | [Reproducción](evidence/map-bbox-reproduction.json) |
| Adaptador → servicio DEM real, con plano sintético explícito | Ocho casos, nueve cajas aceptadas y una vista sin cobertura; conserva validaciones | [Antes/después](evidence/map-bbox-correction.json) |
| `node frontend/scripts/audit-explorer-browser.mjs` | Tres modos WebGL2, superficies de ensayo aceptadas, sin excepciones JS; captura visual pendiente | [Resultado y limitación](evidence/explorer-real-webgl.json) |
| `node backend/scripts/initialize-soi-mongo.js` | Solo plan: esquema 2, 68 colecciones y 181 definiciones de índice; **sin aplicar ni conectar Atlas** | [Resumen](evidence/mongo-plan-summary.json) |
| Preparadores API/web `--unlinked` y `verify-prepared-backstage.js --phase4` | 298 archivos API y 189 web verificados por manifiesto | [Empaquetado](evidence/packaging-manifests.json) |
| `npm audit --prefix backend --omit=dev --json` y equivalente frontend | Cero avisos de dependencias de ejecución en ambas consultas | [Auditoría en línea](evidence/dependency-audit.json) |
| `npm audit --prefix frontend --json`, incluyendo desarrollo | **3 paquetes con severidad alta y 1 moderada** | Misma evidencia; no se aplicó actualización automática |

Los comandos de empaquetado preparan fuentes; no ejecutan `vercel deploy`. El backend de pruebas vacía `MONGODB_URI` y claves de proveedores en el runner. Los casos científicos usan algoritmos Python reales y los datos definidos por las pruebas. Los fixtures de interfaz se identifican como tales y no acreditan persistencia o resultados de proveedores.

### Intentos fallidos, omisiones y límites conservados

1. El primer backend sin `BSIE_PYTHON` obtuvo 468 aprobadas, **2 fallidas** y 1 omitida: Python del sistema no disponía de todas las dependencias BSIE. Con el entorno científico existente, la línea base pasó. [Intento inicial](evidence/backend-baseline.txt).
2. Las primeras pruebas frontend y compilación fallaron porque esbuild no podía leer un directorio superior bajo el sandbox. La misma fuente pasó con lectura autorizada. [Pruebas iniciales](evidence/frontend-baseline.txt), [compilación inicial](evidence/frontend-build.txt).
3. El entorno científico Python 3.14.2 no incluye `matplotlib`; la suite Probability falló allí y pasó con Python 3.14.2 del sistema que sí dispone de sus dependencias. [Fallo conservado](evidence/probability.txt). El runtime Python **3.12** configurado para el paquete Vercel no se validó aquí con una instalación nueva; la CI remota sigue pendiente.
4. La prueba live opt-in Miami–Los Ángeles se omitió (`SOI_LIVE_GEO_TEST` no habilitado). La consulta pública corta OSRM de esta auditoría no reemplaza esa prueba ni su aceptación persistente.
5. La captura del Explorador con cartografía real agotó el tiempo del compositor WebGL por software. Los cambios de modo y contratos API se comprobaron; **no se cuenta como aceptación visual satisfactoria**. [Intento inicial](evidence/explorer-real-webgl.txt), [resultado final](evidence/explorer-real-webgl.json).
6. La CI remota figura fallida sin pasos de validación ejecutados. No se reintentó ni se modificaron servicios de la cuenta. Las pruebas locales no sustituyen una ejecución limpia en CI.
7. No se repitieron pruebas que escriben/limpian datos Atlas, restauraciones, rotación real de claves, reversión de alias ni entrega de correo. La restricción de no modificar bases e infraestructura se mantuvo.

## D. Despliegue y fuentes externas

### Arquitectura Vercel

La ruta preparada y comprobada consiste en dos paquetes: frontend React/Vite estático con función proxy `/api/*`, y API Express Node **24.x** con función Python separada en `/internal/science`, firmada mediante el contrato RPC existente. El proxy conserva contexto organizacional y devuelve errores explícitos cuando no hay backend.

La configuración de raíz `vercel.json` y la de `backend/vercel.json` **no equivalen** a `deployment/vercel-api.json`: las primeras no incluyen el entrypoint Python separado. Desplegar el árbol crudo con ellas no acredita los motores Python que sí incluye el preparador. No se probó tal despliegue y no debe asumirse compatible por una compilación frontend exitosa.

Las cuatro consultas de configuración confirmaron Node 24.x, ausencia de vínculo Git y conservación de despliegues/protección. Los Preview continúan protegidos con `deploymentType: all`; el acceso anónimo redirige con 302. La web publicada y `/health` productivo respondieron 200, **a la versión anterior**. No se inició sesión ni se modificaron usuarios reales. [Evidencia de lectura](evidence/external-readonly.json). La [comprobación final](evidence/vercel-final.json) volvió a cotejar despliegues, alias, protección y nombres/tipos/destinos de variables con el inventario de cierre: los cuatro proyectos permanecen iguales, sin certificar el contenido de valores secretos remotos.

El workflow actualizado solo valida y empaqueta: permisos `contents: read`, sin trabajo de despliegue, sin servicio PostgreSQL y sin migraciones productivas. Se verificó también que `main` y la rama publicada conservan sus SHA. No se puede garantizar la política futura de la cuenta: esta comprobación corresponde al inventario actual.

Vercel impone límites por función; su documentación separa tamaño de payload y duración. El servidor acepta por defecto JSON de 5 MB, mientras el límite documentado de petición/respuesta de funciones es 4,5 MB. Hace falta probar/reconciliar esos umbrales para cargas y exportaciones; no se ejercieron cargas externas durante esta auditoría. [Límites oficiales](https://vercel.com/docs/functions/limitations).

Los workers persistentes y WebSocket no se certifican como procesos permanentes por desplegar Express en serverless. La aplicación conserva sus mecanismos de polling, colas y herramientas; la disponibilidad autónoma exige el servicio alojado y monitoreo pendientes.

### Proveedores: conexión observada frente a operación de la aplicación

| Proveedor | Finalidad / autenticación | Estado observado y evidencia | Lo que permanece pendiente |
| --- | --- | --- | --- |
| OpenFreeMap / OpenStreetMap | Estilo y teselas públicas, sin credencial en las consultas | Estilo HTTP 200; 27 respuestas de cartografía en el navegador compilado | Cobertura visual completa, rendimiento y disponibilidad continua |
| Mapzen/Terrain Tiles en S3 | Raster DEM Terrarium para terreno 3D; acceso público | 18 respuestas S3 HTTP 200 en navegador | La descarga no certifica altimetría ni aceptación visual completa |
| Open-Meteo / Copernicus DEM | Elevación pública del punto de Bogotá `[-74.07,4.71]` | HTTP 200 y muestra de elevación, consulta de solo lectura | DEM autenticado dentro del flujo persistente, exactitud y derechos de uso empresarial |
| Open-Meteo meteorológico | Pronóstico/modelo para el mismo punto público | HTTP 200, timestamp y unidades presentes | SLA, vigencia comercial y aceptación completa en la aplicación |
| Nominatim | Geocodificación pública; identificador de agente de auditoría | Una consulta, HTTP 200 | Flujo autenticado, cuota compartida y persistencia no repetidos en Atlas |
| OSRM driving / OSM | Ruta vial estimada, sin tráfico en vivo | HTTP 200 y ruta corta calculada | Proveedor operativo/SLA y prueba live Miami–Los Ángeles omitida |
| Mapbox | Sugerencias, clave de servidor y habilitación de almacenamiento permanente | Código y configuración nominal inventariados; no se leyó ni publicó la clave | No se hizo consulta autenticada nueva ni se verificaron derechos de la cuenta |
| Photon | Alternativa opcional para sugerencias | Código presente, sin evidencia de servicio propio disponible | URL y operación autorizadas si se decide usarlo |
| Element84 Earth Search | Catálogo STAC público | Raíz HTTP 200 | Conector habilitado por organización, búsqueda de escenas e imágenes; la raíz no prueba procesamiento satelital |
| Resend | Correo, clave de envío y remitente autorizado | Adaptador probado con respuestas de ensayo | Cuenta, DNS, dominio, permisos mínimos, entrega y recepción reales |
| GPS | Posiciones verificables de vehículos | No hay proveedor operativo acreditado | Fuente autorizada, consentimiento, ingestión y retención verificadas |
| Calidad del aire / tráfico vivo | Datos ambientales o movilidad en tiempo real | No se acreditó una integración activa | Fuente, credenciales cuando proceda, interfaz y evidencia; OSM/meteorología no los sustituyen |

Las seis consultas públicas de diagnóstico respondieron 200. Eso acredita respuesta puntual de esas URL; no autenticación, cuotas globales, titularidad, licencia comercial, completitud de datos o funcionamiento del conjunto de la aplicación. Los fallos siguen mostrándose como indisponibilidad; no se añadieron resultados de reemplazo.

## E. Riesgos y seguridad

| ID / gravedad | Hallazgo | Evidencia / alcance |
| --- | --- | --- |
| A-01 · Alta | `bbox` bruto de cámara provoca 400 en vistas polares; cruce del antimeridiano carecía de adaptación | Reproducción con MapLibre 6.11.2. Corregido **localmente**; GitHub/Preview conservan el commit previo. |
| A-02 · Alta | `vite`, `nanoid` y `source-map-js` afectados en el árbol de desarrollo; `esbuild` moderado | Consulta npm en línea, [detalle](evidence/dependency-audit.json). No se demostró explotación; ambas auditorías `--omit=dev` dan cero. Hay que actualizar y volver a validar la cadena de desarrollo/compilación. |
| A-03 · Alta | El manejador genérico protege la respuesta HTTP, pero registra el objeto `Error` completo | Un ensayo con contenido sintético confirmó respuesta sanitizada y contenido crudo entregado a `console.error`: [prueba](evidence/exception-privacy.json). No se consultaron registros productivos ni se usaron credenciales reales. |
| A-04 · Alta | La guarda de separación de destinos no se aplica en la entrada API; la comprobación de fuerza JWT del arranque directo no cubre el import serverless | `assertRuntimeTarget` se usa en worker y monitor, no en `backend/api/index.js`/`backend/index.js`; la comprobación JWT está bajo `require.main === module`. Las variables y pruebas de la función aislada no prueban una barrera de arranque API. |
| A-05 · Alta | Riesgo de desplegar una arquitectura incompleta usando configuración de raíz/backend en lugar del paquete Node/Python preparado | Configuraciones distintas y manifiestos verificados. No se cambió ninguna configuración remota. |
| A-06 · Alta | CI limpia y aceptación completa de la corrección en entorno autorizado no realizadas | CI sin pasos; Preview conserva código anterior; se respetó la prohibición de cambios externos y escrituras. |
| A-07 · Alta, pendiente externo | Separación Atlas, mínimos privilegios, red y respaldos productivos no acreditados | La evidencia anterior identificó `atlasAdmin` en pruebas; esta auditoría no cambia permisos ni lo confunde con administración Atlas. Falta cuenta administrativa verificable. |
| A-08 · Alta, pendiente externo | Recuperación real de cuenta, monitoreo independiente, custodia y reversión productiva pendientes | No hay entrega de correo/alerta o restauración/reversión nueva certificada. La restricción de uso real sigue siendo operativa; no se atribuye a una detección automática de datos personales. |
| M-01 · Media | Umbrales de carga/capacidad, fallos, concurrencia y SLA comerciales no acreditados para esta versión | Las suites de regresión y respuestas puntuales no son ensayos de carga ni SLO. |
| M-02 · Media | Muestreo DEM grueso y herramientas hidrológicas basadas en celdas aproximadas | No constituyen relieve medido, curvas de levantamiento ni evaluación profesional de amenaza. |
| M-03 · Media | Cuota geográfica en memoria por instancia y límites de payload distintos entre Express y Vercel | No se certifica presupuesto de proveedor distribuido por organización ni carga máxima efectiva. |
| M-04 · Media | Dependencias Python por rangos y runtime local 3.14 frente al paquete 3.12 | Pruebas locales aprobadas con dos entornos existentes; falta instalación limpia/CI Linux 3.12 y verificación del artefacto remoto. |
| B-01 · Baja | Import perezoso sin uso y página antigua de arquitectura sin montar | Deuda de claridad; diagnóstico actual permanece accesible. No se retiraron componentes para ocultarlo. |
| B-02 · Baja / rendimiento por medir | Chunks frontend mayores de 500 kB y captura WebGL por software agotada | Compilación aprobada; no implica rendimiento aceptable en móviles o GPU modestos. |

Las pruebas de seguridad cubren aislamiento entre organizaciones, rol y membresía actuales, sesiones revocadas, MFA, cifrado autenticado, alteración de evidencias y permisos documentales. **No constituyen una certificación completa de seguridad ni una prueba de intrusión.** Se preservan Identity, Security y Hebra; no se añadieron dependencias de SATYA, Vault o Sincronía.

## F. Regresiones y causa de `bbox`

Cadena comprobada:

1. `NativeTerritorialExplorer.jsx` obtiene `getWest/getSouth/getEast/getNorth` de `map.getBounds()`; son grados geográficos de la cámara.
2. En el commit auditado los concatena directamente para `GET /geography/surface`.
3. `geography.routes.js` aplica autenticación/contexto organizacional y llama a `geography.service.surface`.
4. `surface` exige `west < east`, `south < north`, longitudes `[-180,180]` y latitudes `[-85,85]`. Rechaza la solicitud **antes** de consultar Open-Meteo.

MapLibre real devolvió `north=85.051129` en Mercator norte y `north=90` en globo. Ambos casos reproducen exactamente el 400 comunicado. No se observó inversión latitud/longitud en ese recorrido; el defecto es el desacuerdo de dominio entre cámara y análisis. [Reproducción](evidence/map-bbox-reproduction.json). La documentación de [LngLatBounds](https://maplibre.org/maplibre-gl-js/docs/API/classes/LngLatBounds/) y [MercatorCoordinate](https://maplibre.org/maplibre-gl-js/docs/API/classes/MercatorCoordinate/) respalda tratar estas cajas y la proyección como contratos distintos.

`main` pedía `/terrain/surface`, un terreno **procedimental**; la rama cambia a DEM externo real. Esa transición introdujo una incompatibilidad visible, no una razón para volver a alturas ficticias. La corrección mantiene el DEM y conserva las capacidades del mapa.

| Caso | Comportamiento publicado | Corrección local |
| --- | --- | --- |
| Vista regional WGS84 | Aceptada | Conserva el orden y coordenadas exactas |
| Mercator norte a 85,051129° | 400 | Intersecta la cobertura con 85° y explica el límite |
| Globo incluyendo el polo | 400 | Conserva el globo y consulta solamente la cobertura DEM hasta 85° |
| Vista cruzando 180°, expresada `170…190` o `170…−170` | Incompatible con una única caja ordenada | Dos solicitudes, `170…180` y `−180…−170`; no sustituye el área por Greenwich |
| Vista exclusivamente polar, 86…90° | Solicitud inválida | No consulta ni inventa muestras; muestra cobertura no disponible y conserva el mapa |
| Coordenadas proyectadas, cajas invertidas o campo vacío | Fuera de contrato; el campo vacío se convertía en cero | Se rechazan; no se asume reproyección ni se elimina la validación |

Las dos matrices del antimeridiano se conservan separadas; sus polígonos/curvas se dibujan en sus hemisferios. El usuario puede elegir la zona para las herramientas locales de riesgo/hidrología, evitando fabricar una malla continua a través del meridiano. Cambiar esa zona limpia las capas de resultados anteriores y reinicia sus paneles de análisis. Las pruebas comprueban los puntos enviados al servicio, no solo la forma del helper. El último ajuste de limpieza se comprobó con la suite frontend y compilación; el recorrido WebGL registrado es anterior a ese ajuste y no certifica un clic de selección entre hemisferios. Ese recorrido específico queda para aceptación.

No se demostró desaparición del portafolio inmobiliario, comparadores, herramientas SOI, proyectos o Feed en los recorridos comprobados. Los dos archivos de prueba antiguos eliminados en la actualización dependían del contrato SQL/proxy anterior; las suites actuales cubren ausencia de evidencia y proxy, pero eso no acredita equivalencia exhaustiva de todo comportamiento anterior. Las áreas pendientes de configuración se registran como tales, no como funcionalidades operativas ni como regresiones causadas sin evidencia.

## G. Correcciones y siguientes verificaciones necesarias

| Prioridad | Archivos / responsabilidad | Acción concreta |
| --- | --- | --- |
| Preparada localmente | `frontend/src/lib/demViewport.mjs`, `NativeTerritorialExplorer.jsx`, `backend/services/geography.service.js`, dos archivos de pruebas | Revisar la corrección de cobertura/antimeridiano y la validación de campos vacíos; repetir aceptación de interfaz con altura real en un Preview autorizado antes de integrarla. |
| Alta | `frontend/package.json` y `frontend/package-lock.json` | Elegir versiones corregidas compatibles de Vite y dependencias transitivas; reinstalar desde lockfile, repetir auditoría en línea, compilación y navegación. No se cambiaron paquetes en esta auditoría. |
| Alta | `backend/middleware/errorHandler.js` y registros genéricos del proxy/auditoría | Sustituir el registro de excepciones crudas por campos permitidos; probar que URI, tokens y contenidos confidenciales no llegan a logs, sin perder código/correlación necesarios para diagnosticar. |
| Alta | `backend/api/index.js`, `backend/index.js`, `backend/domain/deploymentTarget.js` | Unificar y aplicar validación de entorno al arranque serverless y directo, incluida separación de destino y seguridad JWT; comprobar arranque rechazado ante configuración inválida sin conectar datos. |
| Alta | `deployment/vercel-api.json`, preparadores y documentación de publicación | Exigir la arquitectura de paquete revisada y comprobar sus dos runtimes; no asumir que desplegar la raíz del repo produce el mismo resultado. |
| Alta | CI y entorno autorizado | Ejecutar instalación limpia, Node 24/Python 3.12, pruebas y paquete en CI cuando esté disponible; nueva aceptación Preview con datos sintéticos y sin producción. |
| Alta / externo | Administrador Atlas | Proporcionar acceso de lectura administrativa al proyecto para verificar clústeres, usuarios, roles, IP y respaldos. Cualquier cambio de credenciales/red/respaldo necesita el rol específico y autorización de esa operación; no usar la credencial de datos como sustituto. |
| Alta / externo | Administrador de Resend y DNS | Dominio/remitente autorizados, clave limitada a envío/dominio en el almacén de secretos y destinatario de prueba aprobado; acreditar entrega y recepción. |
| Alta / externo | Operación y custodios | Worker/monitor independiente, canal del administrador, respaldo programado, restauración aislada autorizada, recuperación de claves y reversión ensayadas con evidencia. |
| Media | Importación/documentos, API y proxy | Alinear límites de tamaño y tiempos con Vercel; pruebas de errores, carga, concurrencia y recuperación. Mantener separada la aceptación visual de la comprobación de botones/contexto WebGL. |

Permisos externos que faltan para cerrar controles: Atlas **Project Read Only** para inspección; **Project Database Access Admin**, **Project Network Access Manager**, **Project Backup Manager** y **Project Backup Recovery Operator** solo para las modificaciones o restauraciones respectivas, que no se ejecutan aquí. Para Resend hacen falta lectura de dominio/control DNS y, posteriormente, un permiso de envío restringido. La publicación de un nuevo Preview, un envío real, una restauración o un cambio de infraestructura se detienen hasta su autorización específica.

## H. Recomendación de integración

**NO APTO PARA FUSIÓN.** Hay una corrección local demostrada para una regresión real, pero faltan la remediación/revisión de seguridad, la aplicación efectiva de guardas al runtime API, CI limpia y verificaciones obligatorias de integración/aceptación. Las respuestas públicas, los manifiestos y las pruebas con fixtures no resuelven esos pendientes.

No se solicitó ni realizó fusión, despliegue, activación de datos reales o cambio de configuración productiva. La rama publicada y la producción anterior permanecen intactas. El siguiente paso requiere revisar este diagnóstico y autorizar el incremento de estabilización correspondiente; la transformación visual posterior no forma parte de esta auditoría.
