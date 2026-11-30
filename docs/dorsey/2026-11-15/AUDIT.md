# Auditoría de integración DORSEY

Trabajo iniciado el 15 de noviembre; cierre y revisión solicitada el 29 de noviembre de 2026. Este documento distingue la inspección de código de las pruebas ejecutadas, cuyos resultados están en [REPORT.md](REPORT.md).

## Línea de trabajo preservada

Se trabaja en `feature/dorsey-20261115`, desde `e7f06ae17ea3285df4f25ed0f0692e7e7aaf6c3c`, en el checkout aislado `.vercel/github-publication/repository`. El checkout original conserva su rama `recovery/backstage-2-audit-20261021`, HEAD `ce18b6d` y sus cambios existentes. No se restableció, limpió ni fusionó ese árbol.

El trabajo anterior de demo quedó conservado en el commit local `bbea7f9`, rama `stabilization/demo-1-20261109`. La confirmación humana «Pude completar el recorrido sin ayuda» pertenece a esa demo de escritorio, no a DORSEY. Los informes anteriores de Atlas y Vercel conservan su fecha y alcance; no certifican este incremento.

## Capacidades reutilizadas

| Responsabilidad | Implementación existente reutilizada | Decisión |
| --- | --- | --- |
| Identidad, contraseñas, sesiones y MFA | `mongoIdentity.service`, `accountSecurity.service`, autenticación nativa | Extender cuenta personal y contexto explícito; no crear otro login |
| Organización y roles técnicos | Membresías Mongo, middleware organizacional y RBAC | Comprobar almacenamiento vigente; profesión declarada no participa en autoridad |
| Proyectos | `analysis_runs`, rutas de análisis y servicios nativos | Conceder operaciones sobre el mismo ID, sin copiar proyectos por perfil |
| Activos y comparaciones | Servicios y páginas existentes | Disponibles en contexto organizacional autorizado; no inferir un vínculo externo inexistente |
| Cartografía | `NativeTerritorialExplorer`, MapLibre y paneles compartidos | Mismo motor; mapa personal limitado a funciones públicas autorizadas |
| Medición | `spatial/geometryTools` y validación GeoJSON | Medición exploratoria de geometría aportada; no certificación predial |
| Búsqueda pública | `geography.service`, resolver geográfico y proveedores configurados | Reutilizar geocodificación; separar cuota/contexto de listas privadas |
| Feed | Rutas y `operational_events` existentes | Feed personal cifrado, privado por defecto; publicación pública explícita |
| Integridad y cifrado | Sobres Hebra, `platformAudit.service`, cadena de auditoría | AES-256-GCM con AAD y auditoría mínima; no criptografía inventada |
| Persistencia | Infraestructura MongoDB nativa y registro de índices | Nuevas colecciones de estado y preferencias en la misma base configurada; sin SQL |
| Contratos | Core OpenAPI y validación de DTO en ejecución | Extensiones aditivas `/dorsey`; registro de componentes cerrado |

No se encontraron contratos implementados de GIO para este incremento; no se creó una integración vacía. No se integran VELA, SATYA, Vault ni servicios de Sincronía.

## Orden de validación

1. Línea base anterior a cambios: 553 pruebas backend aprobadas y una integración externa optativa omitida. Frontend: 80 aprobadas tras ejecutar esbuild con acceso de lectura autorizado; el primer intento tuvo errores del sandbox.
2. Núcleo matemático, autorización, persistencia y HTTP antes de iniciar frontend: 586 pruebas backend aprobadas, ninguna fallida y una omitida. Las tres incompatibilidades iniciales de fixtures se corrigieron para usar identidad y almacenamiento nativos coherentes, conservando los casos negativos de permisos.
3. Renderer y transporte se desarrollaron después de esa barrera. Las ejecuciones finales posteriores, sus fechas y limitaciones se registran por separado; las cantidades anteriores no sustituyen la regresión final.

## Hallazgos corregidos durante la revisión

- Un rol contenido en un token no debe sustituir la membresía actual. DORSEY consulta sesión, organización, grants, vencimientos y revisiones en cada operación sensible.
- La creación/enlace de proyectos desde comparaciones y la generación/revisión de recomendaciones tenían recorridos heredados que no comprobaban las nuevas denegaciones de proyecto. Se reutilizan la política actual y barreras transaccionales; las pruebas verifican denegación, resultado autorizado y reversión ante fallos.
- Las lecturas indirectas de recomendaciones deben filtrar todo contenido derivado de un proyecto restringido, no solo su etiqueta. Los agregados deben conservar coherencia con las filas autorizadas.
- Un historial de grants revocados o vencidos no debe agotar permanentemente el límite de concesiones vigentes. Se conserva el historial y se limita el conjunto actual.
- Una clave de idempotencia debe incluir la acción: repetir un guardado no puede convertirse en una suspensión.
- El vencimiento lógico de un mundo se aplica aunque Mongo todavía no haya eliminado su fila TTL. Su reutilización conserva revisiones monótonas y no restaura borradores vencidos.
- Un cambio de contexto durante `fetch` o durante la lectura JSON debe descartar la respuesta anterior. Un 401 tardío no puede cerrar la sesión del nuevo contexto.
- Los planes y borradores no deben aparecer en logs HTTP. Las consultas declarativas no generan escrituras de auditoría; las mutaciones registran únicamente metadatos mínimos, con contenido omitido.

La revisión local no acredita la serialización real del servidor Mongo ni las reglas administrativas de Atlas. Esas comprobaciones requieren un entorno de pruebas autorizado y están expresamente separadas en el informe.
