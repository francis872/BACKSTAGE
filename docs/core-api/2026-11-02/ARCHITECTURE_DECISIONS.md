# Core API: decisiones del incremento de identidad

Fecha local: 2 de noviembre de 2026. Rama `core-api/audit-identity-20261102`. Alcance: implementación y pruebas locales; sin despliegue.

## Identidad global y contexto organizacional

Una cuenta pertenece a la persona; una membresía autoriza recursos de una organización. Retirar la última membresía no elimina ni bloquea la identidad. `/auth/me` devuelve `organization_id`, nombre, slug y rol nulos cuando el espacio solicitado dejó de estar disponible. El login sin organización explícita selecciona una membresía vigente si existe; en caso contrario emite una sesión personal. Solicitar expresamente una organización ajena en login o cambio de espacio devuelve 403.

El Explorador y el Feed organizacional requieren membresía. En contexto personal la interfaz conserva Cuenta y Organización, permite aceptar invitaciones y no monta herramientas que consultarían datos organizacionales. El servidor conserva las comprobaciones de sesión y membresía; deshabilitar controles visuales no sustituye autorización.

MFA protege la identidad global. Requiere sesión nativa y las pruebas de contraseña/factor existentes; no depende de conservar una membresía. Una organización retirada durante el desafío no reaparece al completar MFA. La auditoría de MFA y cambios personales utiliza el ámbito global, sin atribuir la acción a una organización que el usuario ya no administra.

## Separación técnica y organizacional

Se conservan los identificadores `admin`, `analyst`, `viewer`; «Consultor» es la etiqueta del último, sin migrar membresías. `authorizationPolicy.js` contiene la matriz descriptiva de capacidades y la política versionada `backstage-authorization-1`. Los recursos existentes siguen usando sus guardas y reglas de negocio actuales; la matriz no certifica la cobertura de cada endpoint heredado.

`platform.diagnostics.read` es una capacidad separada en la identidad persistida. `/operations/health` comprueba la sesión nativa y lee el permiso actual en MongoDB en cada solicitud. El rol organizacional y los campos añadidos a un JWT no lo conceden. Los DTO de registro, perfil y administración de miembros no permiten asignarlo. No se otorgó a ninguna cuenta remota ni se creó un endpoint de autoasignación.

La asignación real de capacidades técnicas queda pendiente de un procedimiento de operación autorizado, con identidad destinataria conocida y auditoría global. Los privilegios usados en pruebas pertenecen únicamente a fixtures aislados. El frontend muestra el diagnóstico en Cuenta solo si el perfil propio declara el permiso; no está en las pestañas de administración de organización.

## Invitaciones

El token aleatorio existente conserva 32 bytes de entropía, hash SHA-256 persistido y vigencia de siete días. Inspección, aceptación y rechazo requieren sesión actual y correo destinatario. El registro por invitación crea la identidad y su membresía en la organización existente dentro de la misma transacción que consume el token y registra la evidencia. Crear el usuario no concede otro rol ni privilegios técnicos.

La aceptación repetida por el mismo usuario devuelve su membresía vigente sin duplicarla; una membresía retirada posteriormente no se restituye. Rechazo, expiración y revocación impiden nuevas aceptaciones. La comprobación del administrador que originó la invitación y la revisión organizacional existente serializan los cambios dentro de las transacciones MongoDB.

La entrega actual es un enlace manual: `delivery.method=manual_link`, `state=ready_to_share`. No significa que se envió un correo. La entrega real sigue pendiente de proveedor y remitente configurados. En el navegador, el token se captura en memoria de la página y se retira del fragmento; no se copia al almacenamiento persistente ni a la navegación. Recargar una página antes de consumirlo requiere volver a abrir el enlace o pegar el código.

## Capas y compatibilidad

Se conserva el monolito Express/Node y MongoDB Atlas. El controlador de identidad gestiona HTTP; el servicio coordina reglas y transacciones; `mongoMembership.repository` encapsula la lectura conjunta de identidad, membresías y organizaciones; DTO y política separan datos públicos y permisos. La extracción es gradual: otras consultas aún permanecen en servicios y no se declara completada toda la separación arquitectónica.

Los contratos existentes se componen con `identityOpenApi.js` en Core OpenAPI 1.1.0. El frontend continúa enviando los campos admitidos; solicitudes antiguas con campos adicionales antes ignorados ahora reciben 400. Los códigos existentes de autenticación se conservan. El error compartido añade `code` y mantiene `error` y `request_id`. El fallback SPA se limita a sus páginas conocidas y una ruta API inexistente devuelve JSON 404, incluso en el handler serverless.

El registro de runtime contiene 383 patrones ruta/método, incluidos aliases y fallbacks. Los 118 contratos OpenAPI coinciden con rutas registradas. El cotejo acepta rutas parametrizadas: las nueve operaciones PH que el primer inventario comparó literalmente se sirven realmente mediante `/:type`; no eran nueve endpoints ausentes. Coincidencia estructural no demuestra autorización ni corrección funcional por sí sola.

## GIO y colaboración

El propietario indicó que GIO aún no existe. La consolidación posterior debe reutilizar adquisición, cifrado, referencias, versionado y colecciones espaciales existentes. Se mantienen los nombres heredados hasta implementar una transición compatible. Este incremento no crea otro GeoRepository, no certifica Shapefile/GeoPackage ni presenta una interfaz vacía como integración.

Las publicaciones y comentarios existentes del Feed se conservan. Conexiones profesionales, mensajes privados y relaciones entre organizaciones siguen pendientes. Su implementación posterior deberá separar participantes/consentimiento social de membresías y permisos sobre proyectos, archivos y documentos.

## Reversión

No hay cambios remotos que revertir. El punto anterior es `2c34c095ab32ba7b448e55a2a02200836dafa5cc`; el incremento queda en una rama separada. No se eliminan cuentas, membresías ni colecciones, no se cambia la versión de esquema y no se incorporan dependencias. El rollback eventual debe considerar registros con estado `declined` y el contexto personal nulo: volver al código anterior puede volver a bloquear esas identidades y hacer desconocido ese estado para una interfaz antigua. No se propone borrar datos para resolver compatibilidad.
