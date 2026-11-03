# Preparación de GIO para revisión de Fase 3

La entrada contextual «GIO · fuentes geográficas» abre `GeoRepositoryPanel`, el componente funcional que ya existía. Conserva consultas, inspección GeoJSON, cifrado, versionado, cobertura y vínculos sin duplicar colecciones ni modificar contratos. No representa un pipeline GIO nuevo.

| Responsabilidad existente | Punto de integración | Conservación requerida |
| --- | --- | --- |
| Catálogo y visibilidad | `MapLayerControl`, `useOfficialMapLayers`, `/official/layers` | Un catálogo compartido por el Explorador; disponibilidad, cobertura, fuente y fecha explícitas. |
| Atributos por selección | `OfficialSelectionPanel`, `/official/context` | Geometría validada, consulta acotada, cancelación, estados de proveedor y atribución. |
| Originales, versiones e integridad | `GeoRepositoryPanel`, `/georepository/snapshots`, servicio y contratos existentes | MongoDB, Hebra, cifrado, hashes y organizaciones actuales; ninguna copia paralela del dato. |
| Proyectos, activos y estudios | Referencias `geo_snapshot_refs` y operaciones de vínculo existentes | Autorización del origen y destino; conservar identidad y versión sin trasladar coordenadas. |
| Capa en mapa | `datasetOverlay`, fuentes GeoJSON del mismo MapLibre | Dibujar en ubicación real de la fuente, no en el centro del mapa o en un municipio homónimo. |

Antes de cambiar contratos en Fase 3, se deberá inventariar su uso, definir una transición compatible del nombre heredado y ejecutar persistencia, cifrado, revisiones y aislamiento sobre Atlas autorizado. El pipeline integral, formatos adicionales y reproyección requieren especificación y pruebas: esta fase no certifica Shapefile, GeoPackage, GeoTIFF o GDB.

Las dependencias externas de lanzamiento siguen abiertas: validación de Core API en Atlas de pruebas y proveedor geográfico con cuenta/clave válida para autocompletado y almacenamiento autorizado. La evidencia pública de IGAC/Open-Meteo/Nominatim no sustituye esas comprobaciones. No se crea ninguna dependencia de SATYA, Vault, VELA ni infraestructura nueva.

**Fase 3 no iniciada.** La revisión de Fase 2 debe ocurrir primero, como indicó el propietario.
