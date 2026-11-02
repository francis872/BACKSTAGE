# Staging de BACKSTAGE: despliegue y aceptación de `1f84b78`

Cierre documentado el **2 de noviembre de 2026, Bogotá**. El despliegue y el recorrido completo de navegador terminaron el 1 de noviembre a las 17:50 de Bogotá. El 2 de noviembre se comprobaron disponibilidad, permisos efectivos y aislamiento en las URLs finales. Las evidencias conservan sus marcas UTC originales; no se presentan las pruebas del día anterior como nuevas ejecuciones.

**Resultado: Preview protegido aceptado para pruebas. Producción conserva su versión anterior y su NO_GO operativo.** No se modificaron los cuatro alias existentes ni se publicaron cambios en GitHub. Los documentos de noviembre 1 y octubre conservan sus resultados históricos.

| Destino autorizado | Versión desplegada | Acceso |
| --- | --- | --- |
| [Web de staging](https://backstage-staging-lvl95b9b0-franciscogloopez-8505s-projects.vercel.app) | `1f84b78d195b64942777f484a1cb1f92ba04a88b` | Protección Vercel y sesión nativa de BACKSTAGE. |
| [API de staging](https://backstage-staging-o8dpwgy6d-franciscogloopez-8505s-projects.vercel.app) | El mismo commit | Protección Vercel y autorización por organización en recursos privados. |

Los destinos son exclusivamente `backstage-staging-api` (`prj_b8QR9h6618xv5xhAdAWLGheZhJsO`) y `backstage-staging-web` (`prj_Adl43dUBZ79gEmihyrCVCyYC80eA`). Los manifiestos tienen **313 archivos API y 204 web** y coinciden con las fuentes del commit solicitado. Los paquetes no heredaron metadatos Git ni incluyeron las funciones diagnósticas temporales. No se cambiaron motores, navegación, almacenamiento MongoDB, Identity, Security o Hebra.

## Matriz de los cuatro objetivos autorizados

| Objetivo | Estado | Evidencia y alcance |
| --- | --- | --- |
| Desplegar `1f84b78` solo en staging | **verificado** | Ambos READY y protegidos; anónimo recibe 302 de Vercel; API privada sin sesión nativa recibe 401. [Aceptación](evidence/remote-acceptance.json), [manifiesto API](evidence/release-api-source-manifest.json), [manifiesto web](evidence/release-web-source-manifest.json). |
| Guardar, recuperar y comprobar cifrado en Atlas | **verificado** | Lectura directa de los registros sintéticos en la base de staging: un original geográfico cifrado, tres estudios cifrados, dos proyectos y cinco referencias; SHA-256, binding de versión y cuotas coherentes. Cadena de auditoría completa y válida: 34 eventos en la aceptación final de noviembre 1. No se extrajeron claves o conexiones. |
| Aislamiento entre organizaciones en la pareja final | **verificado** | El 2 de noviembre se crearon dos organizaciones sintéticas nuevas sobre las URLs finales. La organización ajena no puede recuperar estudio, original ni proyecto; listado sin datos ajenos y contexto organizacional falsificado rechazado. [Prueba dirigida actual](evidence/current-isolation-and-grants.json). |
| Permisos efectivos mínimos de la conexión | **verificado** | `connectionStatus` ejecutado desde el servidor de diagnóstico el 2 de noviembre: una identidad autenticada y únicamente `readWrite` sobre `backstage_staging_20261027`. No se usó una identidad administrativa de datos ni se ampliaron roles. |
| Quibdó → IGAC → selección → proyecto → comparación → guardar → recuperar | **verificado** | **23 comprobaciones de Chrome real** con la web desplegada, API nativa, Atlas y proveedores reales. Búsqueda por nombre aceptada, sin recurrir a coordenadas de reemplazo en la ejecución final. [Navegador](evidence/remote-browser.json), [escritorio](evidence/remote-results.png), [móvil](evidence/remote-mobile.png). |
| Diagnosticar conectividad y terreno | **verificado** | Activos, portafolio, proyectos, estudios y superficie DEM respondieron 200 mediante Vercel. Mapbox devolvía 401; se activó el geocodificador explícito existente mediante configuración exclusiva de Preview. Detalles abajo. |
| Retirar registros y diagnósticos de las comprobaciones | **verificado** | Las siete identidades y organizaciones sintéticas de los intentos y verificaciones fueron retiradas, con cero filas propias restantes. Se liberaron cuotas y se rechazaron sus sesiones. Los cinco despliegues diagnósticos quedaron retirados. [Resumen de limpieza](evidence/cleanup-summary.json). |
| Conservar producción y alias | **verificado** | Los cuatro alias y los destinos productivos de ambos proyectos permanecen iguales al inventario anterior. Sin promoción, apertura a usuarios reales ni modificaciones de producción. [Comprobación del 2 de noviembre](evidence/postflight.json) y finalización de la prueba dirigida. |

La batería de **520 backend y 57 frontend** y la compilación corresponden a la validación local previa del mismo código; no se repitieron para aparentar pruebas adicionales del despliegue. Se ejecutaron comprobaciones remotas nuevas de persistencia, integridad, autorización, reintento y concurrencia. La prueba externa optativa de ruta vial sigue documentada como omitida en la batería local, no aprobada.

### Integridad y comportamiento bajo reintentos

En Atlas se comprobaron los originales fragmentados y cifrados, su orden, cantidad, tamaño y hash. El cifrado autentica organización, conjunto, versión, predecesor y contenido. Los estudios se recuperan desde `envelope` y `commitment`; no se guardan resultados ni títulos de estudio en campos superiores en texto plano. Título y cobertura del catálogo geográfico conservan el tratamiento de metadatos organizacionales ya documentado; no se afirma cifrado de todos los campos del catálogo.

Dos solicitudes concurrentes de creación de proyecto con la misma clave devolvieron **un único proyecto**. Cambiar el contenido usando esa clave recibió 409. El guardado de estudio reprodujo el identificador de la misma versión al reintentar; un contenido diferente con la misma clave también recibió 409. Los códigos 401, 403, 404 y 409 de estas pruebas son rechazos deliberados comprobados, no fallos de disponibilidad.

La prueba del 2 de noviembre verifica nuevamente el aislamiento en las URLs definitivas; ya no depende de reutilizar únicamente la evidencia de la primera pareja de Preview. El recorrido visual completo de 23 pasos permanece fechado el 1 de noviembre y no se volvió a ejecutar innecesariamente: el código cartográfico y de interfaz sigue siendo exactamente `1f84b78`.

## Diagnóstico de conectividad y configuración aplicada

| Observación | Diagnóstico comprobado | Resultado |
| --- | --- | --- |
| Búsqueda y sugerencias respondían 503 | El servidor alcanzaba Mapbox, pero la credencial configurada recibía **401** tanto en consulta permanente como temporal. No era un fallo de CORS del navegador ni indisponibilidad de Atlas. [Prueba del proveedor](evidence/provider-diagnostic.json). | Se conservó la clave sin extraerla o rotarla y se cambió únicamente `MAPBOX_GEOCODING_PERMANENT=false` en **Preview del backend de staging**. El código existente utiliza entonces Nominatim para la búsqueda explícita. |
| Primer intento de navegador detenido en Quibdó | No aparecía resultado seleccionable ante el error del proveedor. | Se conservó el fallo y su limpieza. Un segundo intento por coordenadas permitió verificar las operaciones independientes, pero **no** se contó como aceptación de la búsqueda por nombre. La ejecución final sí resolvió Quibdó por nombre. |
| `ENOTFOUND` intermitente durante algunas solicitudes del cliente de comprobación | Fallo de resolución DNS observado antes de alcanzar Vercel; también ocurrió con un hostname ya existente. No se demostró una causa única en el proveedor DNS. | Reintentos acotados resolvieron el nombre. No se cambiaron DNS del equipo, hosts, TLS, CORS, autenticación ni reglas amplias de red para ocultarlo. |
| Latencia en arranque de funciones | Comprobaciones reales de salud tardaron aproximadamente **18–21 segundos** al iniciar; una comprobación posterior del proxy web tardó unos 1,2 segundos. | Se conserva como limitación medida. No es un ensayo de carga ni una garantía de disponibilidad o SLA. |
| Obtención de terreno | `/geography/surface` respondió 200 con datos de Open-Meteo/Copernicus DEM GLO-90 y procedencia explícita. | La muestra de cuatro celdas se conserva en la evidencia. No se presenta como levantamiento de campo ni elevación del IGAC. |

[Cambio de configuración](evidence/geocoding-configuration.json), [log sanitizado de la búsqueda fallida](evidence/geocoding-logs.json) y [verificación posterior](evidence/postflight.json). No hubo cambios de código del commit publicado, nuevas cuentas de proveedor, contratación de servicios ni activación de facturación.

### Condiciones de la búsqueda gratuita

La búsqueda pública está limitada a consultas explícitas de usuarios, uso moderado y un máximo compartido de **una solicitud por segundo para la aplicación**. El mecanismo existente de MongoDB coordina ese límite entre instancias; hay caché y atribución. **No se usa Nominatim para autocompletado**, consultas masivas o envío de información confidencial. El propietario debe considerar estas condiciones para su uso operativo; no se ofrece este recurso como infraestructura ilimitada. [Política oficial de Nominatim](https://operations.osmfoundation.org/policies/nominatim/).

Las sugerencias de Mapbox siguen **bloqueadas por la credencial no aceptada**. Para recuperarlas hace falta acceso a la cuenta autorizada de Mapbox para emitir un token válido y permiso para actualizar `MAPBOX_ACCESS_TOKEN` como secreto exclusivamente en Preview de `backstage-staging-api`. Antes de reactivar `MAPBOX_GEOCODING_PERMANENT=true`, el titular debe comprobar que su cuenta permite almacenar resultados permanentemente. La documentación de Mapbox exige tarjeta válida o contrato empresarial para ese modo; no se habilitó facturación ni se solicitó tal contratación. Los resultados temporales no se persistieron como sustituto. [API y almacenamiento de Mapbox](https://docs.mapbox.com/api/search/geocoding/), [gestión de tokens](https://docs.mapbox.com/accounts/guides/tokens/).

## Limpieza y custodia de evidencias

Las funciones temporales pertenecieron al mismo proyecto API de staging, con protección Vercel; nunca formaron parte del paquete de la aplicación. Las funciones que verificaban o eliminaban datos exigían sesión nativa válida y comprobaban una identidad sintética, organización exclusiva de una sola membresía y marcador aleatorio de esta prueba. No aceptaban un identificador arbitrario de otra organización. El diagnóstico del proveedor solo devolvió estados y resultados públicos, sin claves.

La limpieza usó transacciones, filtros de pertenencia y ajuste de cuotas por los bytes y versiones realmente retirados. Se eliminaron usuarios, membresías, organizaciones, proyectos, estudios, originales y vínculos propios. No se borraron colecciones, contadores, esquema, datos de terceros ni metadatos técnicos globales de límites/arrendamientos de proveedores. Los tokens y contraseñas sintéticos permanecieron únicamente en memoria; no hay archivos de sesión con secretos entre las evidencias publicables.

El [resumen](evidence/cleanup-summary.json) agrupa los siete usuarios/organizaciones y los cinco diagnósticos, incluidos los intentos fallidos. Las verificaciones posteriores devolvieron cero registros propios y sesiones rechazadas. Los originales geográficos de cada ensayo fueron retirados de Atlas; permanecen las huellas y evidencias sanitizadas. La revisión visual de capturas confirma mapa y panel contextual en escritorio y móvil; la aceptación humana sin ayuda sigue pendiente.

## Pendientes y permisos externos concretos

| Actividad | Estado | Condición exacta |
| --- | --- | --- |
| Sugerencias Mapbox | **bloqueado** | Token aceptado por la cuenta autorizada, almacenamiento permitido y actualización de secretos Preview; no compartir la clave por chat. La búsqueda explícita gratuita ya funciona. |
| Repetir hoy la auditoría administrativa completa de Atlas | **pendiente** | La sesión CLI `backstage-preview` no permitió renovar el control administrativo el 2 de noviembre. Renovar esa sesión con sus permisos existentes para `projects.getGroup`, descripción de `Cluster0`, `databaseUsers.getDatabaseUser` de `backstage_staging_app` y `accessLists.list`, solo en `BACKSTAGE-STAGING` (`6ae0e2120349e62a8663053c`). No se requiere ampliar roles. La última inspección administrativa válida fue el 1 de noviembre; los permisos efectivos de datos sí fueron comprobados nuevamente desde el servidor el 2 de noviembre. |
| Disponibilidad y capacidad productivas | **pendiente** | Monitoreo independiente, carga/concurrencia representativas, respaldo/restauración, aceptación humana y reversión productiva conservan sus requisitos previos. La admisión dinámica de IP `/32` sigue siendo una solución de staging con limitaciones, no una garantía de continuidad. |
| Publicación y datos reales | **bloqueado** | Falta cierre productivo y autorización expresa. Esta entrega no promovió versiones, movió alias ni habilitó operación real. |

MongoDB Atlas continúa siendo la persistencia exclusiva. No se añadieron SQL, Docker, SATYA, Vault, navegación paralela, proveedores GPS o conectores satelitales ficticios. La versión publicada permanece intacta.
