# PostgreSQL 18 en las APIs operativas

3 de diciembre de 2026, America/Bogota. Base local `a74036f`, rama `deployment/render-20261202`. Este incremento continúa la implementación PostgreSQL solicitada; el anterior cubría únicamente escenarios cifrados del demo. Se preservan el repositorio existente y los datos MongoDB.

## Implementación

PostgreSQL 18 ahora es un almacén configurable para los **límites persistentes de acceso de las rutas existentes**: login, registro, MFA, recuperación, invitaciones, análisis espacial PH, inteligencia económica, normativa, Community y operaciones computacionales. No se creó otra navegación ni un sistema de identidad paralelo.

Los ocho routers anteriores elegían entre Atlas en Vercel y RAM en el proceso nativo. El selector central `BACKSTAGE_RATE_LIMIT_STORE=postgres` permite conservar presupuestos en SQL entre instancias de middleware y reinicios del proceso. Sin selección explícita se conserva el comportamiento anterior; un modo desconocido o RAM explícita en un entorno alojado se rechaza. Un fallo PostgreSQL devuelve 503, sin cambiar a RAM.

`postgresRateLimiter.js` reutiliza el contrato existente: sujeto normalizado, HMAC-SHA256 con el secreto de firma, cabeceras `RateLimit-*`, 429 y 503. No almacena email ni IP en claro; las claves seudónimas siguen requiriendo protección y retención adecuada. Las cuotas y ventanas de cada router se conservan. Las tres operaciones de invitación usan explícitamente el usuario autenticado, sin depender de un email en el cuerpo.

El consumo usa un UPSERT atómico y reloj PostgreSQL. Los espacios de nombres y sujetos autorizados separan presupuestos; no otorgan permisos de negocio. Un contador saturado sigue denegando y la configuración rechaza límites incompatibles con su representación. Se limpian como máximo 200 buckets vencidos de otros sujetos por consumo. El bucket actual se reinicia atómicamente al vencer, aunque no haya limpieza previa.

Solo se reintenta un comando abortado inequívocamente por `40001` o `40P01`, hasta dos veces adicionales. No se repite una escritura tras error de transporte o resultado de commit ambiguo. La limpieza y el UPSERT pueden competir entre conexiones; el reintento acotado reduce el impacto y el agotamiento termina con 503, no con admisión sin cuota.

## Esquema y permisos

La migración explícita v1→v2 añade `backstage_pg18.auth_rate_limits`, su clave primaria, restricciones e índice de caducidad. Mantiene los bytes/checksum de v1 y sus escenarios cifrados. Se comprueba el contrato antes del DDL; cambios desconocidos, tablas sin versión o restricciones debilitadas bloquean la operación. La migración fallida revierte en una transacción; no hay DROP ni migración de datos Mongo.

La versión 1 sigue siendo admisible para consumidores antiguos del demo. Las cuotas PostgreSQL exigen versión 2; el arranque y la disponibilidad no aplican DDL automáticamente. La comprobación usa catálogos PostgreSQL para verificar columnas, restricciones e índices sin exigir permiso para leer los payloads del demo.

Un rol solo de contadores necesita USAGE del esquema, SELECT del catálogo de migraciones y SELECT/INSERT/UPDATE/DELETE sobre `auth_rate_limits`. No necesita SELECT sobre escenarios o contadores del demo. Si esos consumidores están activos, sus permisos se comprueban por separado. Una prueba con rol SQL sin permisos de lectura del demo conserva esa denegación; las comprobaciones funcionales no equivalen a una auditoría completa de privilegios, custodia o separación alojada.

`/api/health` en Render comprueba PostgreSQL si las cuotas están activas, incluso con el demo deshabilitado, y después conserva la comprobación Mongo existente. La salud operativa incorpora el componente PostgreSQL y se degrada si falla cualquiera de las dependencias requeridas. La configuración declara TLS obligatorio; no se presenta esa declaración como una conexión Neon comprobada.

## Uso

Configurar en el almacén de secretos del entorno autorizado:

- `BACKSTAGE_RATE_LIMIT_STORE=postgres`.
- `DATABASE_URL`, con PostgreSQL 18 y TLS validado.
- `BACKSTAGE_RUNTIME_ENV` y las huellas `BACKSTAGE_POSTGRES_*_TARGET_SHA256` verificadas.
- El `JWT_SECRET` del entorno, conservando su custodia; es necesario para las claves HMAC de las cuotas.

```powershell
npm run postgres:plan --prefix backend
# Solo con el destino y la identidad de inicialización autorizados:
npm run postgres:init --prefix backend
# Verifica versión/esquema y permisos funcionales sin leer registros de negocio:
npm run postgres:verify --prefix backend
npm run test:postgres18 --prefix backend
```

El blueprint Render selecciona este almacén. Los comandos no incorporan credenciales ficticias y no copian secretos de producción. El inicializador requiere una identidad distinta con permiso de DDL sobre la base autorizada; la identidad de ejecución puede conservar permisos menores.

## Evidencias y límites

**Validación local final: 115 pruebas aprobadas, cero fallos y cero omisiones en 23 archivos seleccionados.** Se verificaron las rutas afectadas, las migraciones PostgreSQL, los permisos y las regresiones de identidad/MFA, seguridad de cuentas, Community, economía, normativa, PH y operaciones computacionales. El servidor nativo completó [seis comprobaciones](evidence/native-smoke.json), incluyendo el rechazo del login y la salud ante fallo SQL con el demo deshabilitado.

La [regresión seleccionada](evidence/regression.json) contiene el comando exacto, el resultado y la huella del [registro](evidence/regression.txt). Las pruebas SQL utilizan PostgreSQL 18.6 real embebido con PGlite, sin Docker; los fallos de transporte y deadlock se inyectan explícitamente. Se separan esas pruebas de una certificación de varias conexiones Neon alojadas. El primer ensayo detectó una falta de secreto sintético en una prueba de indisponibilidad; se corrigió el fixture, sin retirar el guard de firma del producto.

El runner de pruebas ahora elimina también `DATABASE_URL`, las referencias de destino PostgreSQL y la selección de cuotas heredadas. Una prueba ejecuta un proceso hijo real para comprobar que no recibe esas conexiones; los ensayos remotos siguen siendo operaciones separadas y autorizadas, no parte de la regresión local.

El frontend no cambió y se conserva el build de la entrega anterior; los cambios de entrada nativa se comprueban mediante pruebas HTTP y smoke del servidor. Los índices, migraciones, permisos y rechazos se prueban sin datos sensibles reales.

**No es una migración completa a PostgreSQL:** usuarios, organizaciones, proyectos y transacciones empresariales conservan Atlas. No se han creado ni validado la base Neon alojada, sus credenciales ni un nuevo despliegue. Continúan pendientes la conexión autorizada, aprovisionamiento, permisos alojados, TLS real, concurrencia de múltiples conexiones y el ensayo de reinicio del servicio.

Los presupuestos basados en IP conservan su política anterior y dependen del proxy real de Render. No se activó `trust proxy=true` sin verificar la cadena de proxies. Rotar el secreto HMAC cambia las claves de los presupuestos; esa coordinación debe formar parte del procedimiento de rotación. No se rotó ninguna clave activa.

Las tablas SQL no tienen TTL automático en este incremento: los vencidos no conceden acceso, pero la eliminación física es oportunista. Un proveedor gratuito suspendido no acredita procesos de limpieza permanentes. No hubo push, cambios de producción, escrituras Atlas, reglas de red ni servicios de pago.
