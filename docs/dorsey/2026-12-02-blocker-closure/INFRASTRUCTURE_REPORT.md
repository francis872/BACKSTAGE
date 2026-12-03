# INF-01 e INF-02: configuración y custodia

**2 de diciembre de 2026, America/Bogota.** Se efectuó una nueva consulta alojada con la sesión administrativa existente. No se cambió configuración, no se desplegó ni se solicitaron los valores Secret excluidos por el propietario.

## Evidencia actual

| Comprobación | Resultado | Alcance |
| --- | --- | --- |
| Cuatro proyectos Vercel conocidos | Verificado por GET | Dos dedicados a staging y dos productivos usados solo como referencia |
| Protección de staging | Verificada | API/web con protección `all`; cuatro URLs inmutables existentes con desafío SSO |
| Variables por entorno | Verificadas en metadata | 23 API y dos web, limitadas a Preview |
| Base y entorno lógico de staging | Comparación autorizada satisfactoria | Nombres de DB coherentes con la base autorizada, DB/SPATIAL_DB iguales y entorno `staging` |
| Huella declarada de staging | Comparación satisfactoria | Coincide con host/base esperados por el contrato y control de Atlas; no acredita por sí sola el valor de la URI Secret |
| Nombres de base staging/producción | Diferentes | No equivale a demostrar separación física de clústeres o credenciales |
| Referencias web/backend | Coherentes | HTTPS, sin credenciales en URL, inventarios de su proyecto esperado y sin coincidencia con el opuesto |
| Fecha configurada de la identidad de red | No vencida | `2027-01-25T21:03:27Z`; no prueba su rol efectivo ni su vinculación al Secret configurado |
| Referencia productiva requerida en Preview | Ausente | No figura `BACKSTAGE_PRODUCTION_TARGET_SHA256`; no se inventó un valor |
| Usuario de datos de staging | Mínimo privilegio verificado | Un único `readWrite` en su base y un ámbito de clúster |
| Valores Secret JWT/Hebra/RPC y URI | No solicitados | Su separación efectiva, custodia, recuperación y retención requieren evidencia del responsable |

Fuentes nuevas: [metadatos](evidence/hosted/provider-metadata.json), [protección anónima](evidence/hosted/anonymous-protection.json), [comparación en memoria](evidence/hosted/readable-config-comparison.json) y [Atlas administrativo](evidence/hosted/atlas-control-plane.json). No se usan archivos locales como sustituto de configuración alojada. La lectura administrativa no certifica el runtime del candidato DORSEY, que sigue sin despliegue.

## Autorización y tratamiento de valores

La revisión automática rechazó inicialmente la lectura de variables `encrypted` por posible acceso a secretos sin permiso específico. La acción no se ejecutó entonces. El propietario autorizó después una lista exacta de nueve nombres y una comparación en memoria, sin guardar ni mostrar valores; esa lectura se completó. [Registro de autorización](evidence/owner-authorizations.json).

Se excluyeron `MONGODB_URI`, contraseñas, `JWT_SECRET`, anillos de claves, RPC_SECRET y bypass. Las credenciales nuevas del ensayo B-02 pertenecen exclusivamente a su base efímera autorizada y se retiraron; no son copias de secretos productivos.

Vercel distingue Config, legible para miembros autorizados, de Secret, cuyo valor permanece disponible para los despliegues pero no puede recuperarse después de guardarlo. La documentación del proveedor respalda ese límite; no se deduce de una falta genérica de rol ni se intenta eludir. [Tipos Config y Secret](https://vercel.com/changelog/environment-variables-now-use-config-and-secret-types), [API de lectura de variables](https://vercel.com/docs/rest-api/projects/retrieve-the-decrypted-value-of-an-environment-variable-of-a-project-by-id).

## Bloqueos exactos y responsable

| ID | Estado | Falta para cerrar | Responsable/evidencia mínima |
| --- | --- | --- | --- |
| INF-01 | **FALLIDO** | Configuración completa del candidato y correspondencia de la configuración efectiva del despliegue | Operador/custodio: referencia vigente y no secreta de host/base productivos o atestación verificable de sus huellas; completar la referencia requerida únicamente en Preview cuando exista esa evidencia |
| INF-02 | **BLOQUEADO** | Separación efectiva de destinos/credenciales, custodia y recuperación/rotación del anillo alojado | Custodio: atestación fechada por entorno, identificadores/versiones no secretos, retención de claves históricas, registro de recuperación/rotación y correspondencia de la identidad técnica de red |

No se pide pegar claves ni conexiones completas en el chat. Comparar nombres de base, proyectos o etiquetas de claves no demuestra igualdad/desigualdad de sus materiales criptográficos. Una operación futura de rotación o revocación debe identificar qué clave, entorno, dependencias y recuperación autoriza el propietario; esta revisión no la ejecutó.

La referencia del backend leída corresponde a la configuración actual del proyecto, no a una atestación del valor capturado por cada despliegue anterior. Los cambios de variables solo se aplican a despliegues posteriores, según [Vercel](https://vercel.com/docs/environment-variables); no se reconfiguró ni redesplegó para comprobarlo.

La política operativa propuesta conserva sesiones y anillos separados por entorno, retiene las claves históricas necesarias, verifica un canario autorizado antes de retirar una versión y revoca solamente la identidad/clave expresamente seleccionada. Se documenta como procedimiento, sin presentarlo como ensayo realizado ni como custodia certificada.
