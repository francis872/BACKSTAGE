# Conexión Atlas comprobada; permisos de staging pendientes

## Resultado de la comprobación

Se autenticó correctamente la identidad suministrada mediante el formato SRV. El servidor confirmó `atlasAdmin` en `admin` y privilegios de escritura de alcance global. **La cuenta no está limitada a una base de staging.**

La prueba ejecutó exclusivamente `connectionStatus` con privilegios para la identidad autenticada. No leyó documentos operativos, creó bases/usuarios, cambió permisos ni escribió datos. No se desplegó ni se configuró esta credencial en Vercel. La contraseña se suministró por entrada estándar con eco desactivado y no se escribió en archivos del proyecto.

La configuración local anterior correspondía a otro clúster y no se reutilizó para esta auditoría. La cadena pegada mezclaba formatos; no se concatenaron las variantes SRV y la lista de miembros.

[Evidencia sin secretos](ATLAS_SCOPE_CHECK.json). El método de inspección está descrito en la [referencia oficial de connectionStatus](https://www.mongodb.com/docs/manual/reference/command/connectionstatus/).

## Configuración que hace falta

Crear un usuario exclusivo de la aplicación de staging con un rol acotado a su base. Propuesta concreta, **todavía no creada ni aplicada**:

| Elemento | Valor propuesto |
|---|---|
| Usuario de aplicación | `backstage_staging_app` |
| Base de staging | `backstage_staging_20261027` |
| Rol | `readWrite`, solo sobre esa base |
| Alcance de clúster | Exclusivamente el clúster aprobado para staging |
| Contraseña | Nueva, generada de forma segura y guardada en el almacén de secretos autorizado |

No usar `atlasAdmin`, roles sobre todas las bases ni la credencial de producción para este despliegue. MongoDB permite definir la pareja de rol/base y el alcance de clúster en la [configuración oficial de usuarios](https://www.mongodb.com/docs/api/doc/atlas-admin-api-v2/operation/operation-creategroupdatabaseuser).

La contraseña compartida en la conversación requiere reemplazo antes de su uso en la aplicación. Si esa cuenta ya alimenta otros servicios, su rotación debe coordinarse con ellos; no se cambió automáticamente para evitar afectar operaciones existentes. No se debe pegar una contraseña nueva en el chat.

Los usuarios de base de datos y los usuarios administrativos de Atlas son distintos. Para crear o modificar este usuario desde una herramienta se requiere acceso de administración del proyecto, por ejemplo `Project Database Access Admin`; no apareció una conexión administrativa Atlas disponible en esta sesión. No se intentó gestionar usuarios mediante comandos de base que Atlas no admite para ese fin. [Permisos y mecanismos oficiales](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/).

## Continuación autorizada

Cuando la conexión acotada esté configurada en el almacén de secretos de staging, se comprobarán de nuevo los roles efectivos, el destino, el esquema y su separación de producción. La autorización Preview ya recibida sigue vigente para esos mismos proyectos y sin cambios de alias. **El primer hito y la operación productiva siguen pendientes.**
