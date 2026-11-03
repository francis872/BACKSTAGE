# Core API: inventario y diagnóstico inicial

Inspección previa a cambios de runtime. Base local `2c34c09`, derivada de la versión `1f84b78` aceptada en staging; rama independiente `core-api/audit-identity-20261102`. El checkout original conserva 505 rutas modificadas y no se utiliza para esta implementación. No se actualizó GitHub ni se modificaron despliegues o datos remotos durante la auditoría.

## Arquitectura observada

Monolito Express 4/Node 24 con controladores, servicios, ocho repositorios y contratos de dominio. MongoDB driver 6 aporta la persistencia y las transacciones de Atlas; las comprobaciones automáticas no deben heredar conexiones del desarrollador. React 18 y MapLibre comparten el Explorador; Python conserva los motores científicos existentes. No hay razón para reemplazar esta arquitectura por microservicios ni introducir otra base de datos.

El inventario [registrado desde los routers reales](ENDPOINT_INVENTORY_INITIAL.json) contiene **380 combinaciones únicas de ruta y método**, incluidos endpoints heredados y fallbacks; no representa 380 contratos de Core completos. Se resolvieron los montajes dinámicos y no quedaron routers sin identificar. Incluye 24 controladores, 79 servicios, ocho repositorios, 42 archivos de rutas, nueve middleware y 28 archivos de dominio, sin contar pruebas. Las rutas serverless de RPC científico y el transporte WebSocket se conservan aparte del inventario Express.

El OpenAPI compuesto existente declara 88 operaciones, de las que 79 coinciden con los patrones registrados tras normalizar nombres de parámetros. Su propósito original era la fase de orquestación, no documentar toda identidad, membresías y colaboración. Hace falta contrastar y ampliar contratos reales, evitando convertir esquemas genéricos en una afirmación de cobertura completa.

| Área | Implementación reutilizable | Límites observados |
| --- | --- | --- |
| Identidad | `mongoIdentity.service`, `accountSecurity.service`, `identityMfa.service`; DTO público, bcrypt, JWT, sesiones revocables y MFA | Persistencia y reglas conviven en algunos servicios; la separación debe ser gradual y con responsabilidades reales. |
| Organizaciones | Identidad personal global, `identity_memberships`, consulta de membresías actuales y cambio de organización | La identidad con cero membresías queda almacenada pero pierde acceso al login y a invitaciones. |
| Invitaciones | Hash del token, destinatario, vigencia, creación, aceptación y revocación transaccionales; enlace manual | Falta rechazo, consulta contextual del destinatario y entrega de correo comprobada. El enlace permanece en el fragmento hasta su consumo. |
| Permisos | `admin`, `analyst`, `viewer`, con actualización desde membresías almacenadas | Falta una matriz canónica de capacidades; `viewer` es el identificador existente del rol de consulta/consultor y no debe migrarse arbitrariamente. |
| Seguridad transversal | Hebra, auditoría encadenada, límites, contexto organizacional y errores sanitizados | El diagnóstico global `/operations/health` permite los tres roles organizacionales; el frontend lo agrupa con administración de organización. |
| Feed | Publicaciones y comentarios persistentes en eventos operativos; visibilidad explícita y referencias privadas a proyectos | No hay red profesional completa, conexiones o mensajería privada implementadas. No deben presentarse las publicaciones como sustituto de esas capacidades. |
| Geografía | Consultas oficiales, originales cifrados, versiones y referencias a proyectos/estudios; validación CRS y cobertura | Se implementó bajo el nombre anterior GeoRepository. El propietario confirma que GIO aún no existe; debe consolidarse sobre esta base sin crear otro almacén ni borrar datos. Shapefile y GeoPackage no están certificados por esta capa. |
| Frontend | Cuatro destinos principales y Explorador central | La cabecera duplica Feed como «Actividad» y Cuenta. Hay un tab de permisos que repite información de miembros y un diagnóstico técnico bajo administración organizacional. |
| Operación | Telemetría estructurada, healthchecks y módulos de monitoreo existentes | No certifican por sí solos observabilidad independiente, respaldo/restauración o preparación productiva. |

## Defectos y faltantes priorizados

| Prioridad | Hallazgo | Evidencia inicial / criterio de cierre |
| --- | --- | --- |
| Alta funcional | Una cuenta pierde el login tras retirar su última membresía, aunque su identidad sigue almacenada | Reproducido con servicios reales y adaptador de almacenamiento explícitamente aislado: cuenta conservada, cero membresías, login 403. Debe acceder a su cuenta personal e invitaciones manteniendo prohibido todo recurso organizacional. |
| Alta de autorización | Estado técnico global disponible para roles organizacionales | Router `/operations/health` y servicio `operationalMetrics.health()` exponen información global de supervisor y recuperación. Separar permiso técnico persistido, sin que pertenecer a una organización otorgue ese privilegio. |
| Media | Ciclo de invitación incompleto | Incorporar inspección y rechazo del destinatario, expiración/revocación/reintento comprobados y manejo privado del token. El correo requiere configuración real; no declarar envío por generar un enlace. |
| Media | Contratos y errores incompletos | Expandir OpenAPI de los flujos corregidos; comprobar rutas inexistentes, parámetros, DTO, paginación, correlación y compatibilidad con consumidores. |
| Media de arquitectura | Acceso MongoDB mezclado con reglas en algunos servicios | Extraer responsabilidades justificadas gradualmente, conservando las transacciones y los identificadores existentes. No añadir clases vacías. |
| Funcional pendiente | Relaciones profesionales y mensajería | Incorporar servicios persistentes con consentimiento, participantes y permisos independientes de membresías y recursos privados. |
| Integración pendiente | GIO aún no implementado | Confirmación del propietario y búsqueda local/connected repository sin implementación identificada. Consolidar la base espacial existente como GIO, manteniendo contratos de compatibilidad y datos; certificar formatos uno por uno. |

La preservación del enlace de invitación a través de login/registro/MFA **ya existe**; no se reporta como rota sin prueba. El defecto confirmado es la imposibilidad de autenticación cuando desaparece la última membresía. La protección del último administrador y las comprobaciones de membresía actual también existen y se conservarán.

## Línea base ejecutada

- Backend: 521 pruebas, **520 aprobadas**, una ruta externa optativa omitida, cero fallos.
- Frontend: **57 aprobadas**, cero fallos; compilación correcta con aviso de tamaño de chunks existente.
- Reproducción del bloqueo de identidad: almacenamiento en memoria declarado, sin Atlas ni datos reales. No se presenta como integración remota.
- La aceptación previa de staging permanece en el [informe anterior](../../stabilization/2026-11-02/REPORT.md); no certifica el código nuevo de esta rama.

## Plan incremental

1. Cerrar identidad personal, pérdida de membresías, ciclo de invitaciones y permisos técnicos separados; pruebas de autorización, persistencia y regresión.
2. Consolidar DTO, matriz de permisos, OpenAPI y errores de los endpoints corregidos; actualizar frontend y retirar accesos redundantes.
3. Completar relaciones y mensajes profesionales con aislamiento y consentimiento explícito; conservar Feed y auditoría existentes.
4. Consolidar GIO sobre la persistencia geográfica ya implementada; comprobar CRS, cobertura, recursos y formatos reales sin duplicar almacenamiento.
5. Ejecutar pruebas finales, registrar alcance y bloqueos externos y actualizar la recomendación productiva.

**Estado inicial: NO APTO PARA PRODUCCIÓN.** Se conserva MongoDB Atlas como persistencia exclusiva y VELA queda excluida de la implementación. La auditoría y los incrementos locales no autorizan cambios de producción, migraciones destructivas ni publicación en GitHub.
