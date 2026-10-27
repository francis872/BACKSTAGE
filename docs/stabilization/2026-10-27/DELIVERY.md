# BACKSTAGE — incrementos de estabilización e inteligencia territorial

Fecha: 27 de octubre de 2026, America/Bogota. Desarrollo sobre `work/backstage-2-stabilization-20261027`, derivado de `d07f469`; se preserva la corrección DEM y el informe histórico de auditoría. **Producción no se modifica y sigue NO_GO para activar la nueva versión con datos reales.**

## Incremento 1: seguridad y dependencias

Se unificó la entrada serverless y los wrappers heredados. La API comprueba JWT, destino MongoDB, coherencia de nombres de base y entorno antes de cargar Express; el arranque directo, worker y monitor reutilizan la misma validación. En producción se requieren los fingerprints productivo/de pruebas distintos. En Preview se exige `BACKSTAGE_RUNTIME_ENV=staging`, `MONGODB_DB` coherente con `MONGODB_SPATIAL_DB` y un `BACKSTAGE_STAGING_TARGET_SHA256` que corresponda al destino configurado. Esto evita destinos accidentales; no certifica clústeres, roles, red o respaldos administrados.

El registro genérico permite únicamente eventos, tipos/códigos reconocidos y una referencia derivada del ID de solicitud. No serializa excepciones, mensajes, causas, pilas ni rutas de solicitud. Se aplicó al manejador de errores, auditoría, supervisor y rechazo de sesiones; el proxy omite el texto de fallos del proveedor. Los wrappers antiguos tampoco imprimen URL, consultas o pilas. Las respuestas inesperadas devuelven errores acotados.

Se actualizaron Vite a 7.3.7, el plugin React a 5.2.0 y esbuild a 0.28.2, y se resolvieron las transitivas afectadas dentro de sus rangos. esbuild ahora es una dependencia de desarrollo explícita porque las pruebas de renderizado lo utilizan. No se cambiaron React, MapLibre ni los motores numéricos.

Validación: **475 backend aprobadas, una live omitida; 47 frontend; compilación correcta; auditoría npm en línea del frontend completo con cero avisos**. Tres pruebas nuevas cubren configuración rechazada, entrada HTTP real sin cargar la aplicación y protección de registros ante contenido sintético confidencial. [Resultados y hashes](evidence/security.json), [backend](evidence/backend-security.txt), [frontend](evidence/frontend-security.txt), [build](evidence/build-security.txt), [npm](evidence/npm-frontend.json).

La CI remota, las credenciales mínimas de Atlas, entrega real de correo, custodia externa, backups productivos y aceptación de operación real permanecen pendientes. No se crearon credenciales ficticias ni se realizaron migraciones o cambios productivos en este incremento.

## Siguiente incremento: comparador visual sobre el mapa

Inventario previo: existen React, MapLibre, Explorador persistente con panel lateral, botón Comparar, dibujo/medición, inventario de activos, comparador multicriterio decimal, snapshots organizacionales y cifrado/auditoría Hebra. Los comparadores actuales funcionan en los alcances comprobados, pero la captura visual combinada de puntos/áreas y las especializaciones compactas no satisfacen todavía el nuevo mandato.

Se ampliará el acceso Comparar conservando sus modos existentes. El estudio territorial reutilizará geometrías, servicios y núcleo multicriterio; los datos no disponibles permanecerán explícitos. Restaurantes, inmuebles y territorios serán perfiles del mismo núcleo, sin chatbot, proveedores de anuncios inventados ni puntuaciones de éxito comercial. La primera aceptación será local, sin fusión ni producción.
