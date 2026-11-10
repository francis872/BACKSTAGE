# Aislamiento de BACKSTAGE Demo 1.0

Revisión del 9 de noviembre de 2026, sobre `8395e2a`, rama independiente `stabilization/demo-1-20261109`. No hubo despliegue, publicación, nueva identidad administrativa, cambios de credenciales o uso de datos privados.

## Plataforma real revisada

Se revisaron `auth.routes`, `accountSecurity.service`, `mongoIdentity.service`, el read model `mongoMembership.repository`, `organizationContext`, `feed.routes` y `collaboration.service`.

| Capacidad existente | Evidencia en código | Límite de esta revisión |
| --- | --- | --- |
| Sesiones, MFA y recuperación | Las rutas nativas conservan el verificador de sesión vigente, versión y revocación; MFA conserva sus rutas y servicios. | No se configura un proveedor de correo ni se certifica Atlas mediante lectura de código. |
| Membresías y organizaciones | El middleware consulta membresías actuales, une organizaciones activas y rechaza el contexto ajeno. Los roles de la petición no sustituyen el almacenamiento. | La persistencia real sigue dependiendo de Atlas autorizado. |
| Invitaciones | Se conservan inspección, aceptación y rechazo del destinatario, hash del token y límites de las rutas. | No se crean invitaciones ni cuentas reales para la demo. |
| Cuenta personal sin membresía | El modelo de identidad global y el contexto personal del incremento anterior se conservan. La demo no se registra como una organización. | La nueva interfaz se verifica en los recorridos de la plataforma real del informe general. |
| Feed existente | El dominio exige identidad y organización activas; escribir requiere admin/analyst. Compartir exige administrar ambos espacios; la consulta restringe audiencia y referencias a proyectos autorizados. | No se amplía el Feed a red social o mensajería. |

No se confirmó en esa lectura un nuevo defecto que justificara reimplementar Identity, membresías o Feed. Se agregan únicamente la frontera pública de demostración y sus controles; las APIs privadas continúan utilizando Backstage Identity.

## Frontera de visitante

`BACKSTAGE_DEMO_ENABLED=true` habilita expresamente la API; por defecto responde `DEMO_DISABLED`. La ubicación `/demo` es una entrada del mismo SPA, reutilizando el motor y paneles existentes. No crea otra aplicación, autenticación de usuarios ni roles.

`POST /demo/session` crea una capacidad temporal aleatoria de 256 bits. Su único uso es el header `X-Backstage-Demo-Session`. No es un JWT de identidad ni se acepta en `Authorization`. Solo su hash se conserva en almacenamiento. Los visitantes no proporcionan un identificador de organización, usuario, repositorio o colección. No se crean documentos Identity ni membresías.

| Ruta | Alcance |
| --- | --- |
| `POST /demo/session` | Nueva capacidad temporal, sin cuenta u organización. |
| `GET /demo/session`, `GET /demo/scenario` | Recupera únicamente el escenario de esa capacidad. |
| `PUT /demo/scenario` | Valida el contrato compartido y exige revisión vigente; conflicto devuelve 409. |
| `POST /demo/reset` | Reinicia escenario y rota la capacidad de forma atómica; la anterior queda inválida. |
| `GET /demo/catalog` | Metadatos públicos curados; no da acceso a repositorios privados. |
| `GET /demo/layers/:id`, `GET /demo/search`, `POST /demo/context` | Solo datasets públicos locales permitidos y consultas acotadas; requieren capacidad. |
| `POST /demo/analyze` | Servicio matemático compartido, sin acceso a identidades o repositorios operativos. |
| `POST /demo/measure` | Reutiliza `geometryTools` y validadores WGS84 existentes; hasta 120 vértices. |

No se aceptan URLs o destinos de descarga aportados por el visitante. Las búsquedas utilizan el catálogo oficial curado y sus capacidades reales; una consulta sin coincidencia no se transforma en un predio inventado.

## Almacenamiento y protección

- **MongoDB, predeterminado:** utiliza exclusivamente `backstage_demo_sessions`, mediante la infraestructura Mongo existente. La colección contiene escenarios y cuotas temporales; no utiliza `identity_users`, `identity_memberships`, `analysis_runs` ni documentos operativos. Una prueba verifica expresamente ese conjunto de accesos.
- **Caducidad:** 30 minutos, índice TTL con `expireAfterSeconds: 0`, y rechazo de lectura/escritura al caducar aunque el proceso TTL aún no haya retirado el documento. Las consultas no extienden la vigencia. Las cuotas también caducan.
- **Cifrado:** el escenario se sella con el `createHebraCipher` existente: AES-256-GCM, clave de datos por sobre y AAD de ámbito demo/hash de sesión/revisión/caducidad. Alterar el vencimiento también invalida la integridad del sobre. No hay escenario en texto claro en la colección. Mongo requiere las claves Hebra configuradas; si faltan, falla de forma cerrada.
- **Memoria local explícita:** `BACKSTAGE_DEMO_STORE=memory`, únicamente fuera de Vercel y producción. Se anuncia como `memory-local-ephemeral`, sin persistencia tras reiniciar proceso. Reutiliza Hebra con una clave efímera de proceso si no hay un anillo local. No es un fallback ante una caída de Mongo y nunca puede seleccionarse en producción.
- **Reinicio:** en Mongo, insertar la nueva capacidad y retirar la anterior comparte la transacción existente; solo se toca la colección de demo. No se borran datos reales, secuencias compartidas o colecciones operativas.

El token completo, claves y valores financieros no se escriben en registros. La demostración no necesita datos personales; el formulario acepta solamente el contrato de escenario documentado.

## Controles y límites

Cada mutación requiere JSON; el parser de demostración se monta antes del parser general para imponer 32 KB. Se rechazan orígenes no permitidos, tokens en query strings, headers de identidad/organización y campos desconocidos. No se suplantan permisos de organización para facilitar la demo.

La creación admite 12 sesiones por dirección de entrada en 15 minutos; consultas y análisis tienen cuotas por capacidad. Mongo guarda esas cuotas temporales en la misma colección de demo. La memoria local limita a 100 escenarios y 2.000 entradas totales temporales. El almacenamiento Mongo limita nuevas sesiones cuando hay 1.000 escenarios vigentes; ese umbral es una defensa adicional, no una garantía de capacidad ante una creación distribuida masiva.

Errores desconocidos se traducen a una frase constante; cuerpos, conexiones, secretos y mensajes internos no llegan al visitante. No se promete una capacidad productiva por aprobar las pruebas locales.

## Pruebas ejecutadas

Primera ejecución dirigida: `node --test domain/demoSession.test.js` desde `backend`, **7 aprobadas, 0 fallos**. Incluye:

1. Separación de capacidades, revisión concurrente, reinicio, revocación y vencimiento.
2. Cifrado Hebra, ausencia de token/importe en la colección, recuperación con una nueva instancia y preservación de documentos operativos, con doble Mongo identificado.
3. Rechazo de fallback tras fallo Mongo y prohibición de memoria en Vercel/producción.
4. HTTP con separación entre visitantes, ámbito de identidad prohibido, origen/JSON/tamaño, campos SSRF rechazados y reinicio.
5. Capacidad obligatoria en datos/análisis/medición, límites de consultas, error opaco y medición geodésica real del algoritmo existente.
6. Cuota de creación y característica deshabilitada por defecto.
7. Peticiones a **las rutas privadas reales** `/auth/me`, `/auth/organizations`, `/feed`, `/analysis` y `/assets`: tanto el header demo como una capacidad demo colocada en Bearer son rechazados con 401.

Los dobles de Mongo están limitados a pruebas aisladas. No certifican conexión, TLS, permisos efectivos, cifrado administrado o persistencia real de Atlas. El informe general contiene la regresión completa y el recorrido de navegador con el servidor de demostración.

## Estado

**IMPLEMENTADO y VALIDADO en pruebas locales aisladas:** frontera de capacidad, controles HTTP, ámbito de datos, cifrado Hebra, contratos de caducidad y rechazo de las APIs privadas.

**BLOQUEADO:** validación real del adaptador Mongo en Atlas de staging mientras no esté disponible una conexión autorizada y sus controles verificables. La opción de memoria demuestra el flujo local y declara expresamente esa limitación.

**PENDIENTE:** aceptación humana, validación de infraestructura pública, capacidad bajo carga y autorización expresa de publicación. No se ha habilitado una operación con usuarios reales.
