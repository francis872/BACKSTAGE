# Render gratuito y PostgreSQL 18: preparación ejecutable

2 de diciembre de 2026, America/Bogota. Base local `c4424d1`, rama `deployment/render-20261202`. El propietario solicitó desplegar con Render y Neon y después añadió expresamente «PONLE POSGRES 18 TAMBIEN». Esta instrucción autoriza preparar ese alojamiento; los requisitos técnicos pendientes se conservan y no se convierten en aprobaciones.

**Resultado: implementación local verificada; despliegue alojado bloqueado por acceso a las cuentas y configuración externa. No existe un nuevo enlace publicado.** Render y Neon se localizaron como conexiones disponibles, pero la última comprobación no los encontró instalados/conectados. No se crearon servicios, bases alojadas, usuarios de aplicación ni credenciales; no se cambió Vercel, GitHub o producción.

## Implementación real

| Capacidad | Cambio |
| --- | --- |
| Alojamiento | `render.yaml`, servicio Node `free`, región Virginia, despliegue automático desactivado, entorno lógico `staging` y comprobación `/api/health` |
| Entrada nativa | `backend/scripts/render-server.js` sirve el frontend y `/api` en un mismo origen; conserva las rutas, autorización, WebSocket y supervisor existentes |
| Compilación | `scripts/render-build.cjs` ejecuta instalaciones con lock y Vite; excluye secretos del entorno de compilación y rechaza `.env` empaquetados |
| PostgreSQL 18 | `backend/infrastructure/postgres18.js`: controlador `pg`, pool pequeño, TLS con validación de certificado y nombre, versión mayor 18 obligatoria, destinos explícitos y errores sanitizados |
| Integración funcional con Neon | El repositorio existente de escenarios acepta `BACKSTAGE_DEMO_STORE=postgres`; cifra mediante Hebra, conserva revisiones CAS, caducidad, límites y rotación atómica de la capacidad anónima |
| Inicialización | `backend/scripts/initialize-postgres18.js`: plan sin conexión por defecto; `--apply` explícito y transaccional, únicamente en `backstage_pg18` |
| Salud | Si el demo PostgreSQL está activo, exige versión/esquema PostgreSQL correctos antes de delegar la salud a la API Mongo existente; una base no disponible devuelve 503 |

**La operación empresarial, Identity y los datos existentes siguen usando MongoDB Atlas.** PostgreSQL es complementario en este incremento y tiene un consumidor real: los escenarios del demo existente. No se ha migrado la plataforma entera a SQL ni se ha creado otro sistema de identidad. El esquema Mongo auditado tiene 76 colecciones, 201 índices y siete TTL, además de transacciones y contratos espaciales que requieren una migración de equivalencia antes de sustituir Atlas.

Las sesiones del demo se guardan como envolturas AES-256-GCM de Hebra; la base no recibe el token ni el escenario en claro. No admiten organizaciones ni crean identidades. La tabla solo se direcciona mediante el hash de la capacidad aleatoria. La revisión y la caducidad participan en las escrituras; al restablecer, el token anterior se retira dentro de la misma transacción que inserta el nuevo.

PostgreSQL no tiene aquí un TTL automático: cada lectura/escritura rechaza registros vencidos. La creación de una sesión limpia hasta 1000 escenarios y 1000 contadores vencidos, usando índices de caducidad. Si no hay actividad, los registros vencidos pueden permanecer físicamente; no se promete una purga permanente ni se crea un worker de pago.

## Verificaciones

- **33 pruebas focales aprobadas**, cero fallos y cero omisiones. Incluyen PostgreSQL, demo Mongo, API nativa, autorización, secretos del build, WebSocket y seguridad de configuración. [Comando y resultado](evidence/regression.json), [registro](evidence/regression.txt).
- Las pruebas SQL usan **PostgreSQL 18.6 real embebido**, mediante PGlite 0.5.10, sin Docker ni un servidor del sistema. Comprueban cifrado, recuperación con otra instancia del servicio, aislamiento entre visitantes, CAS concurrente en el motor embebido, rollback de rotación, caducidad, cuotas y limpieza por lotes.
- También comprueban que retirar o debilitar restricciones e índices hace fallar la verificación del esquema, sin reparar silenciosamente la base. Las pruebas del pool, TLS y reintentos que inyectan un controlador se distinguen de la ejecución SQL real.
- Auditoría npm del backend: **cero avisos conocidos**, incluidas las dependencias de desarrollo al ejecutarse. El resultado no certifica Neon ni la seguridad completa de producción. [Registro de auditoría](evidence/backend-audit.json).
- El build completo y el smoke nativo quedan registrados en [native-build.json](evidence/native-build.json) y [native-smoke.json](evidence/native-smoke.json). La salud negativa usa conexiones de loopback deliberadamente indisponibles y claves sintéticas solo en memoria; no se presenta como una conexión Atlas/Neon satisfactoria.

El build conserva avisos anteriores por tamaño de chunks e importaciones mixtas. En la ejecución Windows aparece además el aviso del lanzador npm con argumentos constantes; Render ejecuta ese mismo lanzador sin shell en Linux. No se ocultaron avisos ni se declaró una validación de rendimiento alojado.

La persistencia tras reinicio de un servicio alojado, TLS frente a Neon y la concurrencia de múltiples conexiones alojadas siguen pendientes. Una nueva instancia local del servicio recuperando la misma base no se presenta como una prueba de reinicio de Render.

## Configuración necesaria para alojar

Los valores sensibles van únicamente en el almacén de secretos del servicio, sin archivos versionados ni mensajes del chat.

| Configuración | Procedencia/uso |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DB` | Usuario mínimo de una base de staging autorizada y preparada; conserva la aplicación existente |
| `BACKSTAGE_STAGING_TARGET_SHA256`, `BACKSTAGE_PRODUCTION_TARGET_SHA256` | Referencias verificadas del destino Atlas; no se inventa una huella productiva |
| `JWT_SECRET`, `JWT_ISSUER` | Identidad nativa del entorno; conservar separación y custodia |
| `HEBRA_ENCRYPTION_KEYS`, `HEBRA_ACTIVE_KEY_ID` | Anillo del entorno con las claves históricas necesarias para sus registros; no copiar secretos productivos |
| `DATABASE_URL` | Usuario mínimo de la base Neon **PostgreSQL 18** correspondiente al demo de staging |
| `BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256` | Huella del destino PostgreSQL autorizado; función `postgresTarget` calcula SHA-256 de `[host, puerto, base]` normalizados, sin guardar los valores |
| `BACKSTAGE_POSTGRES_PRODUCTION_TARGET_SHA256` | Requerida adicionalmente si se aprovisiona después un entorno PostgreSQL productivo separado; no habilitado por este blueprint |

El blueprint activa explícitamente el demo y su repositorio PostgreSQL. Ambos destinos deben existir antes de iniciar. El guard de PostgreSQL rechaza otros mayores, TLS debilitado y parámetros de conexión no autorizados. Las consultas usan parámetros; los identificadores de tablas no provienen del usuario. Se usan transacciones SERIALIZABLE con hasta tres reintentos adicionales únicamente para serialización/deadlock, liberando cada conexión.

La huella de host/base identifica el destino lógico declarado; **no prueba por sí sola aislamiento físico ni separación de ramas Neon**. Un endpoint directo y otro con pool pueden apuntar a la misma base. El operador debe acreditar proyecto/rama, roles, recursos y custodia antes de declarar esa separación.

El usuario de ejecución necesita `CONNECT` a su base, `USAGE` del esquema y `SELECT`, `INSERT`, `UPDATE`, `DELETE` en las dos tablas del demo, más `SELECT` en el catálogo de migraciones. No necesita administrar proyectos, roles ni esquemas. La inicialización requiere una identidad separada con permiso de crear el namespace/tablas/índices en **esa base**, sin acceso a bases operativas ni claves ajenas. No se provisionó ningún rol ni contraseña ficticia.

Revisión local del plan, sin conexión:

```powershell
node backend/scripts/initialize-postgres18.js
```

Aplicación del esquema, solo con el destino y la identidad administrativa ya autorizados en el entorno seguro:

```powershell
node backend/scripts/initialize-postgres18.js --apply
```

El proceso no carga una conexión administrativa del chat, no migra datos Mongo ni aplica el esquema al arrancar. Un namespace existente con contrato diferente se rechaza. Antes de aplicar, el operador debe comprobar versión 18, base/rama correctas y ausencia de datos ajenos al alcance.

## Pasos alojados pendientes

1. Instalar y conectar Render y Neon con las cuentas del propietario. Se necesitan permisos para crear un proyecto Neon gratuito PostgreSQL 18 y un servicio Render gratuito; no se autoriza contratar planes de pago.
2. Dar a Render acceso de lectura al repositorio y a la rama de entrega. Publicar la rama candidata de manera acotada cuando la cuenta esté conectada; no cambiar la rama principal ni la publicación Vercel existente. En esta entrega no hubo push.
3. Aprovisionar las bases y usuarios mínimos, preparar el esquema explícitamente y custodiar sus conexiones y claves en Render. Acreditar los destinos y la separación; no rellenar referencias con valores inventados para conseguir un arranque.
4. Obtener del servicio Render creado sus rangos de salida reales en **Connect → Outbound**. Atlas requiere admitir ese alcance concreto: la autorización anterior de `/32` efímera no demuestra autorización de rangos compartidos permanentes. No se modificó la red ni se abrió `0.0.0.0/0`.
5. Ejecutar el despliegue solicitado, observar su URL asignada, comprobar HTTPS, salud positiva de ambas bases, acceso nativo, aislamiento, guardado/recuperación y reinicio. Retirar únicamente los datos sintéticos propios del ensayo.

Los bloqueos de certificación DORSEY y la aceptación humana anterior se conservan como antecedentes. Esta preparación de proveedor no cierra A-03, INF-01/02, HUM-01 u OPS-01 ni declara producción lista.

El nombre propuesto del servicio es `backstage-staging-20261202`. Antes de crearlo se debe comprobar que no coincide con un recurso ajeno existente. Un servicio web gratuito de Render es públicamente accesible: sus APIs privadas conservan Identity, y el demo utiliza capacidades anónimas limitadas; este alojamiento no se presenta como el Preview con protección SSO de Vercel. El endpoint combinado de disponibilidad es `/api/health`; el legado `/health` continúa comprobando Mongo únicamente.

## Coste y límites verificados del proveedor

Render asigna un subdominio `onrender.com` y TLS al servicio. El enlace exacto se comunicará después de su creación y comprobación; el nombre del blueprint no garantiza que un subdominio concreto esté disponible. [Servicios web](https://render.com/docs/web-services).

El plan gratuito tiene 512 MB, suspende tras 15 minutos sin tráfico, puede tardar aproximadamente un minuto en despertar y comparte 750 horas mensuales entre servicios gratuitos. Su disco es efímero y no proporciona un worker permanente gratuito. No se prometen disponibilidad empresarial ni trabajos continuos cuando el servicio duerma. [Límites gratuitos](https://render.com/docs/free), [planes del blueprint](https://render.com/docs/blueprint-spec).

Render publica rangos de salida compartidos por región que pueden servir para limitar la red Atlas; se deben obtener del servicio real y autorizar expresamente, sin copiar rangos de ejemplo. [Rangos de salida](https://render.com/docs/outbound-ip-addresses).

Neon permite seleccionar PostgreSQL 18 al crear el proyecto y administra sus actualizaciones menores. La aplicación comprueba el mayor real del servidor, en vez de asumirlo por una etiqueta. [Versiones PostgreSQL de Neon](https://neon.com/docs/postgresql/postgres-version-support).

La configuración TLS evita el problema documentado de `connectionString` que puede sustituir opciones SSL: la URL se valida y descompone antes de construir el pool con validación obligatoria. [TLS de node-postgres](https://node-postgres.com/features/ssl).
