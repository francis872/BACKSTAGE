# Preview autorizado; Atlas de staging pendiente

**Actualización:** se recibió una conexión y se confirmó autenticación, pero su usuario tiene `atlasAdmin` y escritura global. No se configuró en Vercel ni se usó para pruebas de aplicación o escrituras. Falta una identidad exclusiva y acotada, además del reemplazo de la contraseña expuesta en la conversación. La autorización Preview permanece vigente. [Comprobación y configuración necesaria](ATLAS_SCOPE_CHECK.md). Los párrafos siguientes conservan la evidencia anterior.

El propietario autorizó expresamente usar Vercel para Preview protegido en `backstage-staging-api` y `backstage-staging-web`. Se mantienen excluidos los cambios de alias, publicación en GitHub y modificaciones de producción. Esta autorización queda registrada y no debe solicitarse de nuevo para el mismo alcance.

El propietario confirmó que preparará la conexión exclusiva de MongoDB Atlas de staging y que todavía no está disponible. No se sustituyó por la conexión de pruebas auditada con `atlasAdmin`, ni por una conexión de producción.

## Comprobaciones realizadas tras la autorización

Se consultaron ambos proyectos mediante el cliente autenticado ya instalado. Ambos coinciden con los IDs revisados, están inicializados, mantienen protección Vercel para todos sus despliegues y no tienen integración Git. Se leyeron los cuatro alias existentes como referencia, sin cambiarlos.

La lectura inicial que usaba directamente el token del archivo heredado recibió HTTP 403. La consulta con la sesión del cliente autenticado funcionó. Esto no se presenta como un problema de permisos pendiente del propietario; para futuras operaciones debe utilizarse la sesión comprobada y validarse el resultado.

Se comprobaron otra vez los hashes de ambos paquetes preparados y que siguen sin enlaces locales a proyectos. No se usaron credenciales de Atlas, no se conectó a una base, no se cambiaron variables de proyectos y no se crearon despliegues nuevos. Solo se conserva la proyección permitida de la metadata de Vercel, sin valores de entorno ni respuestas crudas.

[Autorización y evidencia de lectura](AUTHORIZATION.json).

## Condición pendiente para ejecutar la propuesta

El plan revisado exige una conexión Atlas exclusiva de staging antes de publicar y validar una versión operativa. Debe apuntar a la base autorizada, tener permisos limitados a ella y permitir comprobar que no corresponde a producción. Las variables y claves deben configurarse mediante el almacén de secretos autorizado; sus valores no se solicitan por chat.

Con esa condición disponible, la autorización ya recibida permite continuar con la preparación de runtime y el Preview protegido del mismo alcance. Todavía no se declara completado el primer hito ni se habilitan datos o usuarios reales.
