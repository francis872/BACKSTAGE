# DANE: investigación preliminar para el siguiente hito

27 de octubre de 2026. **No hay conector ni capa DANE implementados en este incremento.** El mandato ordena validar primero la integración remota del comparador. Esta investigación pública no usa credenciales ni descarga un conjunto estadístico.

## Fuentes identificadas

| Fuente oficial | Uso previsto | Verificación y límites actuales |
|---|---|---|
| [Herramientas CNPV 2018](https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/censo-nacional-de-poblacion-y-vivenda-2018/herramientas) | Referencia metodológica y productos censales | Información censal histórica; no representa población contada en 2026 |
| [Geovisor de servicios](https://geoportal.dane.gov.co/geovisores/territorio/servicios-web-geograficos/) | Descubrir servicios y sus niveles geográficos | Referencia oficial localizada; no demuestra disponibilidad técnica de cada endpoint |
| [Servicio MGN 2018 integrado con CNPV 2018](https://portalgis.dane.gov.co/mparcgis/rest/services/MARCO_INTEGRADO/Serv_DatosCNPV2018_Integrados_MGN2018/MapServer) | Candidato inicial municipal | La descripción oficial indexada enumera Municipio 317 y Municipios Integrados 800. La consulta directa actual del servicio y ambas capas devolvió HTTP 503 con contenido no JSON |
| [Política de licencia del Geoportal](https://geoportal.dane.gov.co/acerca-del-geoportal/licencia-y-condiciones-de-uso/) | Comprobar condiciones y atribución | Se localizó la política general oficial sobre Creative Commons y atribución. La consulta directa no respondió en esta sesión; la revisión actual del texto y las condiciones particulares del conjunto siguen pendientes |
| [Instructivo de integración MGN/CNPV](https://www.dane.gov.co/files/geoportal-provisional/MGN2018_Integrado_CNPV2018_InstructivoUso.pdf) | Revisar variables y unidades antes del mapeo | Referencia metodológica identificada; no sustituye la validación del esquema vivo |

[Evidencia de las tres consultas de metadatos](evidence/dane-metadata.json). Se registraron URL, momento, estado, tamaño y hash de respuesta. No se guardó el HTML recibido, no se interpretó como un conjunto vacío y no se extrajo población de una página de error.

La indisponibilidad registrada se limita a esas consultas y ese momento. No permite afirmar que todo el DANE esté fuera de servicio. Tampoco convierte un resultado indexado de búsqueda en un servicio funcional.

## Decisiones preliminares, pendientes de implementación

1. Comenzar por una unidad municipal compatible, con código territorial oficial estable. No prometer barrios o manzanas antes de comprobar cobertura, variables y resolución.
2. Etiquetar CNPV 2018 como censo histórico. Mantener separados conteos censales, ajustes de cobertura y proyecciones; no extrapolar automáticamente a 2026.
3. Leer capacidades y diccionario antes de configurar campos. Los nombres exactos de población, hogares y vivienda, su fecha de publicación, el CRS y el último cambio permanecen sin verificar en la consulta técnica actual. Un año en el nombre no es una fecha de actualización.
4. No activar descargas ni reutilización del conjunto hasta comprobar sus condiciones y atribución aplicables. La política general no sustituye la verificación específica.
5. Pedir transformación al CRS del Explorador únicamente cuando el servicio anuncie que la admite y conservar el CRS original. Para otros casos, evaluar el motor científico/proyección ya existente; no añadir una instalación GIS pesada ni reinterpretar coordenadas proyectadas como longitud/latitud.

## Reutilización propuesta

Se encontraron `backend/spatial/ingestion.js`, `store.js` y `remoteSources.js`. La descarga remota actual controla HTTPS, dominios, credenciales en URL, redirecciones, tiempo y tamaño. Su lista actual no autoriza DANE; **no se amplió** durante esta fase.

El diseño siguiente debe adaptar esos componentes a un contrato de proveedor con identificación del conjunto, capacidades, consulta acotada, validación de esquema/CRS, normalización, caché versionada, actualización y procedencia. Las consultas deben usar proveedores y capas fijados por el servidor, sin una URL arbitraria suministrada desde el navegador. Los límites y errores no deben producir datos inventados.

El registro propuesto conservará institución, conjunto/versión, periodo de referencia, publicación y actualización cuando existan, unidad estadística, resolución, cobertura, licencia revisada, método, recuperación, integridad y calidad. Los campos no comprobados seguirán nulos con motivo explícito.

## Geometrías personalizadas y comparación

Un punto puede consultar el perfil de su unidad oficial; no convierte el total municipal en población de su radio de influencia. Un círculo que atraviesa parcialmente una unidad no admite un conteo exacto por mera intersección.

La primera versión debe preferir unidades completas compatibles, no duplicadas y del mismo periodo. Si una geometría personalizada solo recorta una parte de una unidad, se conservará esa limitación y no se asignará población por superficie automáticamente. Cualquier interpolación posterior necesita elección explícita, supuestos, incertidumbre y validación; su resultado será una estimación, nunca un conteo oficial del área.

Las razones y densidades requieren denominadores compatibles, superficies justificadas y unidades visibles. No se mezclarán niveles geográficos, poblaciones censadas y proyectadas o fechas incompatibles sin indicarlo.

La futura capa se activará en el control de capas y utilizará el panel contextual y el estudio ya existentes. No añadirá otro mapa, cuestionario o navegación. Los indicadores demográficos describirán territorios; no inferirán ventas, ingresos, poder adquisitivo o características de una vivienda individual, ni se usarán para ordenar oportunidades residenciales por atributos protegidos.

## Criterio para iniciar el conector real

Cerrar la aceptación de staging, recuperar metadatos y consultas oficiales acotadas, verificar condiciones/esquema/cobertura y comprobar agregaciones con casos conocidos. Hasta entonces, la capa sociodemográfica permanece pendiente y el comparador conserva su funcionamiento actual.
