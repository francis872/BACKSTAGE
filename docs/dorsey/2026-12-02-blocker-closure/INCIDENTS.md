# Incidencias y bloqueos de cierre

2 de diciembre de 2026. **Incidencias de las sesiones humanas: SIN INFORMACIÓN DOCUMENTADA**, no cero incidencias. La severidad indica impacto sobre el cierre; una ausencia de evidencia no se presenta como vulnerabilidad explotada.

| ID | Severidad | Estado actual | Evidencia y resolución |
| --- | --- | --- | --- |
| A03-ALCANCE | Alta | BLOQUEADO POR DECISIÓN DEL PROPIETARIO | Faltan contratos de búsqueda de profesionales/perfiles públicos y recorrido profesional completo. [Diez verificaciones](A03_EVIDENCE.md). El propietario decidió mantener el bloqueo sin desarrollo; no se construye otro buscador |
| B02-ANTERIOR | Media | RESUELTA TÉCNICAMENTE | El nuevo mandato define operaciones verificables para el modelo equivalente. Diez operaciones reales en Atlas aprobaron; [resultado](evidence/b02/atlas-final-result.json). No se requiere otra entidad ni avalúo certificado |
| B02-EXPECTATIVA | Baja | RESUELTA EN EL VERIFICADOR | El ID no numérico devuelve 404 opaco; la expectativa inicial 400 del ensayo se corrigió al contrato real. [Registro](evidence/b02/initial-verifier-expectation.json). No se modificó el producto |
| B02-RED-RETIRADA | Baja | RESUELTA Y VERIFICADA | La ejecución original conservó estado global bloqueado al no confirmar la primera retirada de red. Datos/usuario y diez checks ya estaban aprobados. La segunda comprobación confirmó retirada de la única `/32` propia y conservación de las anteriores; [evidencia](evidence/b02/network-cleanup.json) |
| INF01-REFERENCIA | Alta | ABIERTA / FALLIDO | La referencia productiva exigida no figura en la configuración actual auditada. No se inventa ni se deriva de un Secret no leído |
| INF02-CUSTODIA | Alta | BLOQUEADO | Falta acreditar separación efectiva, custodia, retención y recuperación; los resultados de Config se conservan como evidencia parcial |
| HUM01-CONFORMIDAD | Media | PENDIENTE DE ACEPTACIÓN FORMAL | Hoja concreta sin completar: faltan sesión/versión/dispositivos/artefactos y conformidad del propietario. Sus quince declaraciones preliminares permanecen registradas |
| OPS01-PRECONDICIONES | Alta para habilitación | BLOQUEADO POR PRECONDICIONES | Autorización condicionada recibida. [Preflight real](evidence/ops/preflight-authorized.json): ocho comprobaciones de metadatos pasan, tres condiciones siguen abiertas (canario/cuentas, compatibilidad, aislamiento/custodia). Se detuvo antes de modificar alias; no hubo reversión |

Los informes y registros anteriores se conservan. Ninguna corrección de código de producto fue necesaria en esta revisión: se añadió una integración focal y un helper de verificación. Las 27 regresiones relacionadas aprobaron, sin repetir toda la batería.
