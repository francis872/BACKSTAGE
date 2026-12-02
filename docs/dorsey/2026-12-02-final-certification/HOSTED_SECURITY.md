# Seguridad alojada: auditoría de lectura

**2 de diciembre de 2026, America/Bogota.** Se utilizó la sesión CLI existente, exclusivamente con solicitudes GET. No se descifraron variables, enviaron bypass al navegador, modificaron claves/redes ni crearon despliegues. Las respuestas completas del proveedor permanecieron en memoria; las evidencias contienen solo campos seleccionados.

| Control | Estado | Resultado |
| --- | --- | --- |
| Identidad de los proyectos Vercel | VALIDADO | Los dos proyectos de staging y los dos productivos corresponden al equipo esperado y son proyectos distintos |
| Protección de staging | VALIDADO | API y web tienen `ssoProtection.deploymentType=all` |
| Desafío de acceso anónimo | VALIDADO | Cuatro URLs inmutables existentes respondieron 302 hacia acceso Vercel; no se siguieron redirecciones ni se enviaron credenciales |
| Ámbito de las variables de staging | VALIDADO | 23 variables API y dos web, todas limitadas a Preview |
| Configuración completa del candidato | FALLIDO | Falta `BACKSTAGE_PRODUCTION_TARGET_SHA256` en la API respecto al contrato de preparación del candidato |
| Igualdad/separación de valores de claves y destinos | BLOQUEADO | Los nombres, tipos y ámbitos no permiten comparar valores ni demostrar que son distintos de producción |
| Rotación, recuperación y segundo custodio de claves alojadas | BLOQUEADO | Falta evidencia vigente del almacén autorizado y del procedimiento aplicado al anillo alojado |
| Políticas de sesión, MFA y autorización del código nuevo | VALIDADO en pruebas locales | La versión nueva no está alojada; esas pruebas no certifican el runtime de los despliegues antiguos |
| Usuario de datos de staging | VALIDADO | Usuario esperado con un solo rol `readWrite`, exclusivamente sobre la base de staging y un ámbito de clúster |
| Red Atlas actual | VALIDADO en metadatos | Una entrada `/32`, sin acceso universal; no se comprobó la conexión de datos actual desde Vercel |
| Limpieza de la certificación anterior | VALIDADO | Sin usuarios temporales de certificación ni su regla de red |
| Rol y caducidad de la cuenta técnica de admisión de red | BLOQUEADO | El usuario de datos no acredita permisos ni vencimiento de esa identidad administrativa |
| Respaldo administrado/restauración | BLOQUEADO | `backupEnabled` es falso en la respuesta del clúster; no se ejecutó una restauración ni se infiere protección de un servicio alternativo |
| Configuración sin cambios durante la auditoría | VALIDADO | Segunda lectura coincide en proyectos, protección y metadatos de variables de los cuatro proyectos |

La protección comprobada corresponde a **despliegues existentes**, no a una publicación del candidato DORSEY. Los últimos Preview inmutables se vinculan históricamente a `1f84b78`; los alias actuales de staging corresponden a `ce18b6d`. El candidato local `9c0d1a6` permanece sin desplegar. [Inventario](evidence/hosted/provider-metadata.json), [desafíos anónimos](evidence/hosted/anonymous-protection.json), [comparación y alias](evidence/hosted/stability-and-aliases.json), [despliegues de los alias](evidence/hosted/alias-deployments.json).

Una primera consulta del proyecto API no pudo completarse; un reintento de lectura recuperó la metadata. Se conserva [el primer resultado](evidence/hosted/provider-metadata-attempt-01.json). No se interpretó el fallo transitorio como prueba de protección.

La [consulta actual de Atlas](evidence/hosted/atlas-control-plane.json) verificó el proyecto/clúster de staging, permisos y red. No consultó documentos, no abrió una conexión de datos, no agregó direcciones ni creó usuarios. Las 25 comprobaciones del informe anterior son antecedentes de una base efímera retirada; no son una nueva ejecución contra la base alojada.

## Evidencia o permiso mínimo pendiente

1. **Referencia productiva del destino:** falta una fuente productiva vigente verificable en el almacén autorizado. El responsable debe obtener/comparar las huellas sin publicar las conexiones y aportar la referencia para su configuración exclusiva en Preview de `backstage-staging-api`. Esta auditoría no calculó ni escribió una referencia a partir de valores históricos o supuestos; la existencia de acceso CLI no resuelve la falta de esa evidencia.
2. **Custodia:** responsable de secretos con acceso a los anillos y sesiones del entorno para realizar una comparación en memoria o aportar atestación verificable. Se necesitan fecha, identidades de claves no secretas, separación, política de retención y evidencia de recuperación/rotación. La presencia de una variable sensible no satisface esos controles. No se pide compartir valores en el chat.
3. **Admisión de red:** lectura administrativa de la identidad técnica y su rol limitado a la red del proyecto de staging, junto con evidencia de caducidad y rotación. No se alteran reglas para probar disponibilidad.
4. **Restauración/reversión alojada:** autorización específica y entorno aislado con una pareja API/web compatible y material histórico recuperable. La revisión metadata y el ensayo local no conceden esa autorización ni prueban el cambio alojado.

La consulta de metadatos productivos fue exclusivamente de lectura. No se usaron datos de usuarios, no se validó operación real productiva ni se declara producción apta.
