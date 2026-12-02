# Separación y custodia alojada

Revisión de trazabilidad del 2 de diciembre de 2026, America/Bogota. Base documental `b8fccf0`, harness `2dd6ef0`, runtime `9c0d1a6`. Se contrastaron los [informes anteriores](../2026-12-02-final-certification/HOSTED_SECURITY.md) y **11 referencias mediante sus hashes**, según el [registro de reutilización](evidence/hosted-rollback-reuse.json). No se consultó de nuevo el proveedor, ejecutaron pruebas, descifraron variables ni modificaron servicios.

Los resultados siguientes conservan la fecha de la observación original: Vercel, 2 de diciembre entre 17:33 y 17:42 UTC; Atlas, 17:37 UTC. Verificar los bytes de una evidencia no constituye una nueva inspección alojada ni aceptación humana.

| Control | Estado de trazabilidad | Hecho acreditado y límite |
| --- | --- | --- |
| Proyectos y destinos previstos | EVIDENCIA VERIFICADA | `backstage-staging-api` y `backstage-staging-web` son proyectos distintos de `backstage-api` y `backstage-web`. Producción fue solo referencia de lectura |
| Protección de staging | EVIDENCIA VERIFICADA | API/web con protección `all`; cuatro URLs Preview inmutables existentes respondieron 302 a acceso Vercel, sin credenciales ni seguir redirecciones |
| Ámbitos de variables | EVIDENCIA VERIFICADA | 23 variables API y dos web, limitadas a Preview; metadatos estables entre las dos lecturas anteriores |
| Configuración completa del candidato | INCIDENCIA ABIERTA | No figura `BACKSTAGE_PRODUCTION_TARGET_SHA256` en la API, aunque el contrato de preparación del candidato lo exige. No se inventó ni escribió la huella |
| Separación de valores y referencias cruzadas | BLOQUEADO | No se descifraron valores; nombres/proyectos distintos no acreditan destinos Mongo, JWT, claves Hebra o backend distintos de producción |
| Custodia, rotación y recuperación | BLOQUEADO | Sin atestación del anillo alojado, custodios, retención histórica ni recuperación; las claves efímeras de ensayos no lo prueban |
| Principal de datos de Atlas | EVIDENCIA VERIFICADA | Usuario esperado con un único `readWrite` sobre la base staging autorizada y un ámbito de clúster |
| Red y limpieza Atlas | EVIDENCIA VERIFICADA | Una ACL `/32`, sin acceso universal; cero usuarios temporales de certificación y sin la regla de red propia de aquella ejecución |
| Conectividad efectiva desde Vercel | BLOQUEADO | La lectura administrativa no abrió conexión de datos ni comprobó la admisión dinámica en ejecución |
| Identidad técnica de red | BLOQUEADO | Falta evidencia de su rol limitado al proyecto, custodia, caducidad y rotación; el usuario de datos no acredita esa identidad |
| Respaldo y restauración del producto | BLOQUEADO | El registro indica `provider_backups_enabled=false` y `restore_drill_verified=false`; no hay evidencia aportada de una alternativa restaurada |

Fuentes: [metadatos Vercel](../2026-12-02-final-certification/evidence/hosted/provider-metadata.json), [cuatro desafíos SSO](../2026-12-02-final-certification/evidence/hosted/anonymous-protection.json), [estabilidad y alias](../2026-12-02-final-certification/evidence/hosted/stability-and-aliases.json) y [control administrativo Atlas](../2026-12-02-final-certification/evidence/hosted/atlas-control-plane.json). Sus hashes coinciden con el manifiesto documental previo. El SSO acreditado corresponde a versiones alojadas anteriores; el candidato local DORSEY no fue publicado.

## Evidencia y acceso mínimos para cerrar

| Bloqueo | Evidencia mínima solicitada al responsable | Acceso estrictamente necesario |
| --- | --- | --- |
| Referencia productiva y separación | Atestación fechada de huellas de destinos obtenidas de configuración autorizada, distintas entre staging/producción; identificación del proyecto y ámbito previsto de la variable ausente | Custodio con lectura autorizada de la configuración para comparar en memoria. Configurar posteriormente Preview es otra operación; no autorizada aquí |
| Custodia de JWT/Hebra/RPC | Responsable identificado, versiones/identificadores no secretos, separación por entorno, retención de claves históricas, procedimiento y registro de recuperación/rotación | Custodio del almacén; aportar resultados sanitizados y un canario autorizado verificable. No entregar claves, conexiones, tokens o bypass por chat |
| API/web efectiva | Atestación de que el `BACKEND_URL` capturado por la web corresponde a la API Preview aceptada y su protección; prueba autenticada con cuenta de ensayo autorizada | Lectura de configuración efectiva y acceso de revisor al proveedor. Sin exponer el bypass al navegador |
| Admisión de red | Metadatos de la identidad técnica, rol acotado al proyecto staging, fecha de caducidad y procedimiento de revocación | Lectura administrativa de esa identidad; no requiere abrir la red ni cambiar credenciales |
| Respaldo/restauración | Registro de respaldo cifrado, custodia y restauración comprobada en destino aislado autorizado | Responsable de respaldos y autorización específica del ensayo; no alterar la base operativa |

No se dispone de valores para certificar su igualdad o separación, ni se deduce ausencia de incidentes de esos metadatos. Para errores o incidentes operativos alojados adicionales: **SIN INFORMACIÓN DOCUMENTADA** en la evidencia recibida para este cierre.

**Resultado: custodia y separación completas BLOQUEADO.** La protección y los metadatos identificados cuentan con evidencia verificada; no se declara el candidato listo ni producción apta.
