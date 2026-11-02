> Cierre posterior: este informe conserva la fase local del 1 de noviembre. El despliegue y la aceptación real en Atlas/Vercel se documentan en el [informe del 2 de noviembre](../2026-11-02/REPORT.md).

# Explorador Territorial y GeoRepository: incremento del 1 de noviembre de 2026

Implementación incremental sobre `f47d837`, en la rama local `stabilization/explorer-georepository-20261101`. Se reutilizan el Explorador, MapLibre, MongoDB, Backstage Identity, la autorización organizacional, Hebra y los motores existentes. El checkout original no se reconstruyó ni se mezcló con este trabajo. No se publicó en GitHub, no se desplegó esta versión y no se modificaron producción, alias ni permisos externos.

**La aceptación local no certifica la persistencia de este incremento en Atlas ni la disponibilidad de producción.** El acceso administrativo a Atlas fue renovado y la conexión del Preview anterior se verificó; esa comprobación corresponde al código anterior. Los nuevos índices, transacciones y recorrido requieren todavía aceptación remota con registros sintéticos en staging.

## Auditoría y fallos corregidos

| Hallazgo | Evidencia y corrección | Alcance de la conclusión |
| --- | --- | --- |
| Un proyecto podía guardarse y después responder como fallido si fallaba el evento operativo | `analysis.repository.js` guarda proyecto, evento durable y auditoría en la misma transacción. La notificación posterior no invalida el commit. Prueba de fallo y reintento en `projectCreation.test.js`. | Fallo reproducido de la secuencia anterior; no se afirma haber inspeccionado el proyecto real «Pepito». |
| Reintentar una respuesta perdida podía duplicar un proyecto o estudio | Clave de comando por usuario y organización, huella del contenido, índice único y reproducción del resultado. Contenido diferente con la misma clave responde 409. | Pruebas aisladas de persistencia; falta verificar la concurrencia MongoDB real de esta versión. |
| Los fallos de transporte quedaban como `Failed to fetch` | Transporte compartido con códigos de configuración, red, tiempo de espera y respuesta no JSON; el proxy distingue 502/504. Se conserva el estado incierto de una mutación; los reintentos automáticos solo se usan con comandos idempotentes. | No se declara CORS como causa universal. Faltan trazas del navegador publicado para atribuir cada fallo histórico de activos, portafolio o terreno. |
| El mapa se estrechaba al abrir herramientas | Un solo canvas ocupa el contenedor; buscador, capas y comparador se superponen. `ResizeObserver` actualiza MapLibre. | Medido en Chrome real a 1600 px y 390 px; capturas en `evidence/`. |
| Una capa oficial esperaba a que todas las teselas terminaran | Se consulta al estar listo el mapa, sin depender de `isStyleLoaded()` durante otras descargas. | La aceptación funciona incluso con las teselas internas de la base aislada indisponibles. |
| El inspector interceptaba clics al dibujar | El contexto anterior se retira durante el dibujo. En móvil, los paneles de fondo no cubren la herramienta abierta. | Clics reales de ratón y verificación del elemento visible; no se inyectan selecciones artificiales. |
| Una dirección numerada podía interpretarse como predio confirmado aunque solo coincidiera la calle | Se conservan fuente y precisión; las coincidencias de calle requieren aclaración. La selección de un resultado es explícita. | La consulta real de Bello no confirmó el número ni un predio. |

No se ocultaron los fallos de proveedores. Una capa indisponible conserva un mensaje específico y no impide continuar con el mapa o las demás fuentes. La descarga interrumpida después de recibir cabeceras también produce un error recuperable, sin exponer detalles internos del transporte.

## Arquitectura del incremento

El usuario sigue trabajando desde el Explorador. «Datos oficiales del lugar» consulta una selección; «Fuentes guardadas», dentro del control de capas, abre un panel contextual. No se añadió una aplicación ni una navegación paralela.

- `/api/official/layers`, `/layers/:id/features` y `/context`: catálogo fijo y consultas al IGAC; sin URLs arbitrarias aportadas por usuarios.
- `/api/georepository/repositories`, `/inspect`, `/snapshots`, `/snapshots/from-official` y `/snapshots/:id/link`: repositorios privados, validación, originales cifrados, versiones y referencias.
- Proyectos y estudios conservan referencias al identificador, versión y SHA-256 del conjunto. No copian el dataset a cada motor. En esta fase esas fuentes aportan contexto: no generan indicadores financieros ni inferencias no implementadas.
- Referencias de activos conservan su inventario (`platform` o `soi`), evitando confundir identificadores numéricos iguales.

MongoDB continúa siendo la única persistencia. La propuesta condicional de SQL de los documentos no se adoptó, conforme a la instrucción expresa del propietario.

### Persistencia y seguridad

Migración aditiva, sin eliminar colecciones ni modificar documentos anteriores:

| Colección/índice | Responsabilidad |
| --- | --- |
| `geo_repositories` | Repositorio privado por organización; nombre e identificador únicos dentro de ella. |
| `geo_snapshots` | Versiones inmutables, predecesor, huellas, cobertura e índice `2dsphere` de la envolvente cuando corresponde. |
| `geo_chunks` | Original dividido en fragmentos de 48 KB antes de cifrar con Hebra; orden y pertenencia verificables. |
| `geo_references` | Vínculos por versión con proyectos, activos y estudios de la misma organización. |
| `geo_quotas` | Reserva transaccional de bytes y versiones, por organización y global. |
| `project_creation_v1` / `territorial_study_command_v1` | Índices únicos parciales de comandos de guardado. |

La creación de índices se realiza al escribir; una consulta no inicia una migración. Reutilizar Hebra requiere conservar las claves existentes y sus identificadores: no se generaron claves de reemplazo ni se rotaron credenciales de proveedor.

Los originales y metadatos documentales se cifran; identificadores, título y cobertura de catálogo necesarios para listar e indexar permanecen como metadatos organizacionales en MongoDB. No se afirma cifrado de todos los campos del catálogo. La lectura verifica huella del original, tamaño, orden de fragmentos y metadatos. La autenticación AES-GCM vincula además conjunto, número de versión, predecesor y hash del contenido; cambiar esos campos invalida la lectura. Se usa la auditoría encadenada existente para incorporación y vinculación; el cuerpo de una carga geográfica se excluye de la auditoría HTTP genérica.

Identidad y membresía actuales se comprueban por organización. Administrador y analista incorporan; el rol de consulta lee. Las pruebas cubren JWT, cambios de permisos, acceso cruzado, integridad alterada y referencias a recursos ajenos. No se añadieron SATYA, Vault, Docker, cuentas ficticias productivas ni servicios de pago.

### Límites explícitos

GeoJSON UTF-8 en WGS84/CRS84: máximo 2 MB, 500 elementos y 60.000 vértices. Se preservan los bytes originales aportados, incluidos espacios y BOM; el cuerpo JSON de API se identifica separadamente. Se rechazan coordenadas proyectadas sin transformación y anillos sin cerrar. No hay todavía validación topológica completa, reproyección de archivos, shapefile/GDB, ráster ni procesamiento de grandes volúmenes.

Cuotas: 20 MB de originales/100 versiones por organización; 80 MB/500 versiones globales. Son límites de originales de esta aplicación, **no una garantía sobre el espacio físico de Atlas**, que incluye índices, cifrado y otras colecciones. Falta medir capacidad real en staging. No hay eliminación automática de originales.

La cobertura proviene de las geometrías. Una intersección de envolventes se etiqueta «requiere validación», nunca compatibilidad completa. El índice espacial no equivale a un motor de consulta espacial exacta del repositorio. Los datos fuera del territorio activo se advierten y solo se muestran en su ubicación real por acción explícita.

Una nueva consulta oficial puede constituir otra observación aunque conserve geometría idéntica, porque la fecha de consulta forma parte de sus metadatos. La deduplicación exacta comprende original y metadatos; no se afirma sincronización nacional automática ni actualización diferencial.

## Fuentes reales y descargas controladas

Se consultaron el [catálogo oficial de datos abiertos](https://www.igac.gov.co/datos-abiertos/datos-abiertos-geoespaciales), el [servicio de límites](https://mapas2.igac.gov.co/server/rest/services/limites/limites/MapServer) y la [cartografía básica 2019](https://mapas2.igac.gov.co/server/rest/services/carto/carto100000colombia2019/MapServer). El catálogo enlaza la [política de atribución y uso del IGAC](https://sigi.igac.gov.co/colombia-mapas/preguntas-frecuentes-faq/index.html). No se conectó una fuente privada ni se asumió autorización catastral.

Capas registradas: municipios (1), departamentos (2), vías (15) e hidrografía (25) de esos servicios. Las consultas de prueba descargaron **dos límites municipales, tres elementos viales y un elemento hidrográfico** dentro de una extensión de Quibdó; una consulta puntual posterior devolvió **Quibdó, Chocó, código 27001**, dos vías y ningún cauce en el entorno inmediato. Cero resultados no prueba ausencia en el terreno.

El servicio declara EPSG:9377 de origen; las consultas solicitan al servidor `inSR=4326` y `outSR=4326`, y conservan CRS84 de respuesta, URL, fecha de consulta, SHA-256 y metadatos. Generalización de visualización declarada: `maxAllowableOffset=0.0001` grados y cinco decimales. No se atribuye precisión de levantamiento. La altitud municipal no se presenta como elevación del punto.

Consultas limitadas a medio grado por dimensión, 100 elementos, 2 MB y 10 segundos por descarga; caché de respuestas públicas terminadas durante cinco minutos y hasta cuatro consultas simultáneas por proceso. Son límites locales a cada instancia serverless, no un límite distribuido global. Se cancelan solicitudes obsoletas. Vías e hidrografía conservan periodo 2019; fecha de actualización y versión oficial desconocidas siguen sin inventarse.

Catastro público autorizado y elevación del IGAC: **PENDIENTE**. El relieve existente de otros proveedores se conserva con su fuente original. Una búsqueda pública explícita de `Calle 46A #60-38, Bello, Antioquia, Colombia` devolvió tres segmentos de calle, sin verificar número ni establecimiento. Nominatim no se usa como autocompletado. Las sugerencias mientras se escribe requieren la configuración autorizada de Mapbox y sus condiciones de almacenamiento.

Los originales acotados permanecen en `.vercel/`, fuera de Git. Las evidencias publicables contienen consultas públicas, fechas, atributos y hashes, sin credenciales: [descargas](evidence/igac-query-probe.json), [selección real](evidence/official-selection-live.json), [búsqueda explícita](evidence/address-provider-live.json) y [comprobación reproducible](evidence/igac-reproducible-probe.json).

## Verificación

Línea base: 509 pruebas backend aprobadas, una externa optativa omitida; 52 pruebas frontend aprobadas. Resultado final: **520 backend aprobadas, una externa optativa omitida; 57 frontend aprobadas; compilación correcta**. La prueba omitida es una ruta vial real optativa, no un fallo convertido en éxito. Persiste el aviso de tamaño de algunos chunks del empaquetador.

El navegador ejecuta la interfaz compilada, API nativa, cifrado y MapLibre; consulta realmente IGAC y el geocodificador. El almacenamiento local de este recorrido es un adaptador aislado con registros sintéticos. No intercepta respuestas de API para fabricar atributos oficiales. Las teselas internas que necesitan una base espacial real responden 503 en ese adaptador: se registra esa limitación y se comprueba que no bloquea la navegación. No equivale a aceptación de Atlas ni a un ensayo de disponibilidad integral de todas las fuentes.

| Criterio de aceptación | Estado | Evidencia |
| --- | --- | --- |
| 1. Mapa como espacio principal | VALIDADO local | Canvas cubre el contenedor en escritorio y móvil; sin reducirse al abrir el comparador. |
| 2. Buscar Quibdó | VALIDADO con proveedor real | Selección explícita del resultado geográfico. |
| 3. Activar capa IGAC | VALIDADO con proveedor real | Elementos oficiales dibujados en el mismo MapLibre. |
| 4. Seleccionar punto/área | VALIDADO local | Clics reales; puntos, polígono y círculo geodésico conservado. |
| 5. Consultar atributos | VALIDADO con proveedor real | Código 27001 y fuente/fechas/límites visibles. |
| 6. Incorporar a proyecto/comparación | VALIDADO local | Referencias a una versión privada, sin duplicar el conjunto. |
| 7. Guardar/recuperar estudio | VALIDADO local; PENDIENTE Atlas nuevo | API nativa y registros cifrados en almacenamiento aislado. |
| 8. Continuar navegando | VALIDADO local | 2D/3D/globo, edición y reapertura sin excepciones JavaScript. |

Las 23 comprobaciones de navegador incluyen móvil a 390 px. Pasaron además las regresiones visuales aisladas de [navegación](evidence/core-origin.json), [seguridad de cuentas](evidence/core-account-security.json) y [comparadores anteriores](evidence/core-comparisons.json). Esas tres pruebas usan respuestas declaradas de ensayo y no acreditan servicios externos. Sus informes históricos se conservaron sin cambios.

[Resultado del navegador](evidence/acceptance.json), [detalle de comprobaciones](evidence/study-browser.json), [escritorio](evidence/study-results.png) y [móvil](evidence/study-mobile.png). La revisión visual forma parte de esta comprobación; no sustituye la aceptación humana sin instrucciones que pidió el propietario.

### Repetir las comprobaciones

Desde `backend`: configurar `BSIE_PYTHON` con el intérprete existente del proyecto, `PROJ_NETWORK=OFF` y ejecutar `node scripts/run-regression.js`. Desde `frontend`: `npm test` y `npm run build`. Desde la raíz: `node scripts/verify-explorer-local.cjs --synthetic-only` para el recorrido con Chrome y fuentes públicas reales. Requiere las dependencias existentes y acceso de red; no requiere Atlas ni datos reales de usuarios.

`node scripts/check-igac-selection.cjs --live` repite la descarga oficial acotada, verifica SHA-256 y conserva los originales e informe bajo `.vercel/official-source-check/`. No utiliza cuentas de proveedor ni una conexión de base de datos.

## Preparación operativa y siguientes incrementos

| Actividad | Estado | Evidencia o condición pendiente |
| --- | --- | --- |
| Renovar acceso administrativo a Atlas | verificado | Inicio de sesión oficial completado; ningún cambio de roles. Los códigos anteriores vencidos no deben reutilizarse. |
| Conexión y permisos del Preview anterior | verificado | [Prueba de staging](evidence/staging-proof.json): conexión real, usuario mínimo, proyecto/clúster y entradas individuales; sin acceso mundial permanente. |
| Persistencia y nuevos índices de este incremento en Atlas | pendiente | Aplicar únicamente en staging autorizado; comprobar cifrado, concurrencia, aislamiento y limpieza sintética. |
| Nueva aceptación protegida Vercel | pendiente | Esta versión sigue local; conservar protección, destinos y alias existentes. |
| Diagnóstico remoto individual de fallos históricos | pendiente | Recoger códigos y trazas sanitizadas del navegador/servidor; no atribuirlos todos a CORS o red. |
| Producción, datos reales y publicación | bloqueado | No existe evidencia de cierre productivo ni autorización para modificarlo en este incremento. Se conserva la versión publicada. |
| GeoRepository compartido, permisos de colaboración y sincronización | pendiente | Implementar posteriormente, con autorización y trazabilidad por versión. |
| GeoDiff/Fork/Merge, importadores y análisis avanzados | pendiente | No hay implementaciones simuladas ni motores separados. |

La validación completa del criterio adicional del usuario permanece **PENDIENTE** hasta completar persistencia y recorrido remoto de este incremento. Respaldo/restauración productivos, correo, monitoreo independiente y custodia/rotación operativa conservan sus requisitos anteriores; este trabajo no los declara resueltos.
