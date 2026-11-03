# Core API: incremento de identidad y autorización

**NO APTO PARA PRODUCCIÓN.** El primer incremento está implementado y comprobado localmente. La misión integral continúa pendiente de red profesional, consolidación GIO, validación de esta rama en Atlas y cierre operativo. No hubo despliegue, publicación GitHub, cambio de alias ni modificación de producción.

Fecha local: 2 de noviembre de 2026; algunas evidencias usan UTC del 3 de noviembre. Base `2c34c09`, rama `core-api/audit-identity-20261102`. El checkout original con 505 rutas modificadas se conserva; el desarrollo está en la copia aislada utilizada para publicación. La aceptación anterior de `1f84b78` en staging no certifica esta rama nueva.

## 1. Diagnóstico inicial

Se conserva Express/Node, React/MapLibre, los motores Python, Identity, Security y Hebra, con MongoDB como única persistencia. La [auditoría anterior a las modificaciones](AUDIT_INITIAL.md) registra un bloqueo de login al perder la última membresía, acceso organizacional a diagnóstico técnico global, invitaciones incompletas y duplicación visual. La reproducción inicial utilizó los servicios reales con almacenamiento aislado explícito; no datos operativos.

## 2. Inventario

| Medida | Inicial | Este incremento |
| --- | ---: | ---: |
| Patrones únicos de ruta/método Express, incluidos heredados y fallbacks | 380 | 383 |
| Operaciones declaradas en Core OpenAPI | 88 | 118 |
| Repositorios, sin pruebas | 8 | 9 |
| Middleware, sin pruebas | 9 | 10 |

[Inventario inicial](ENDPOINT_INVENTORY_INITIAL.json) · [Inventario actual](ENDPOINT_INVENTORY_CURRENT.json). Las 118 operaciones documentadas coinciden con rutas registradas. Las nueve diferencias iniciales de comparación literal corresponden a tipos PH atendidos por una ruta parametrizada; se verificó ese cotejo. Los 118 contratos no representan documentación completa de todos los endpoints heredados.

## 3. Problemas y gravedad

| Hallazgo | Gravedad | Resultado |
| --- | --- | --- |
| Última membresía retirada bloqueaba la cuenta y nuevas invitaciones | Alta funcional | Corregido en servicios y frontend; pruebas locales satisfactorias. |
| Roles organizacionales podían consultar salud técnica global | Alta de autorización | Permiso técnico persistido y sesión actual obligatorios; revocación y JWT manipulado comprobados. |
| Invitación sin rechazo ni inspección contextual; registro exigía otro espacio | Media | Inspección, rechazo y registro en organización invitante implementados y probados. |
| Respuestas SPA para rutas API inexistentes y recomendación oculta por fallback | Media | JSON 404 con correlación y recomendación alcanzable, incluidos rewrites serverless. |
| Cabecera y pestañas administrativas duplicadas | Media de usabilidad | Se conservan cuatro destinos; se retiran Actividad/Cuenta duplicados, Permisos redundante y diagnóstico organizacional. |
| Acceso MongoDB mezclado con reglas de negocio | Deuda arquitectónica | Extraída la lectura de membresías a repositorio; la separación integral sigue siendo gradual. |

No se declara que todos los endpoints heredados estén libres de defectos altos: falta completar la auditoría funcional de los incrementos posteriores y la validación remota de esta rama.

## 4. Correcciones implementadas

- Cuenta personal y sesión nativa conservadas con cero membresías; un espacio retirado no se recupera por cambiar parámetros. El frontend no monta herramientas organizacionales sin membresía.
- MFA sigue siendo obligatorio. El factor personal continúa disponible con una sesión cuyo antiguo espacio fue retirado; completar un desafío en esas condiciones produce contexto personal, sin restituir permisos.
- DTO estrictos, matriz versionada de permisos, lectura actual desde MongoDB y separación entre administrador organizacional y capacidad técnica. Ninguna cuenta remota recibió privilegios nuevos.
- Invitación vinculada a correo, rol y organización; inspección y rechazo del destinatario, expiración/revocación, reintento de aceptación sin duplicar membresía y registro por invitación transaccional. Se conservan las protecciones del último administrador y del consentimiento.
- Token de invitación retirado del fragmento y conservado solo en memoria de la página. El resultado de rechazo permanece visible. La entrega sigue siendo enlace manual, sin afirmar envío de correo.
- Contrato Core OpenAPI 1.1.0, controladores HTTP actualizados y errores comunes con código estable. Los consumidores frontend envían los campos admitidos.

## 5. Archivos modificados

El [manifiesto de cambios y hashes](CHANGES.json) registra los archivos de aplicación, contratos y pruebas de este incremento. Las áreas principales son identidad/controladores/rutas, `mongoMembership.repository`, política/DTO, autorización técnica, errores y fallback serverless; frontend App, Cuenta, Invitación, Miembros y MissionControl. Las evidencias históricas se preservan: las nuevas capturas y resultados se guardan en esta carpeta fechada.

## 6. Base de datos

No se aplicó migración ni se escribieron datos remotos. Se reutilizan `identity_users`, `identity_memberships`, `identity_organizations`, `identity_invitations`, sesiones y auditoría existentes. Son aditivos el estado `declined`, sus referencias de actor/fecha, metadatos de entrega manual y el campo opcional de permisos técnicos. No se crean usuarios semilla, colecciones paralelas, contraseñas ficticias productivas ni nuevos motores de almacenamiento. Se conserva la versión de esquema y los índices existentes.

## 7. Pruebas ejecutadas

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Línea base backend | 520 aprobadas, 1 externa omitida | [Registro](evidence/backend-baseline.txt) |
| Regresión backend final | 530 aprobadas, 1 externa omitida, 0 fallos | [Registro](evidence/backend-current.txt) |
| Línea base frontend | 57 aprobadas | [Registro](evidence/frontend-baseline.txt) |
| Frontend final | 59 aprobadas, 0 fallos | [Registro](evidence/frontend-current.txt) |
| Compilación frontend | Correcta; permanece aviso de tamaño de chunks | [Registro](evidence/build-current.txt) |
| Explorador y navegación | 21 comprobaciones, 0 errores de runtime | [JSON](evidence/browser/origin-browser.json) |
| Recuperación, verificación y sesiones en UI | 13 comprobaciones; correo ausente indicado y envío deshabilitado | [JSON](evidence/browser/account-security-browser.json) |
| Comparador existente | 5 comprobaciones, 0 errores de runtime | [JSON](evidence/browser/comparison-regression.json) |
| Cuenta personal, permiso técnico e invitaciones | 6 comprobaciones, 0 errores de runtime | [JSON](evidence/browser/identity-continuity-browser.json) |

Los tests backend incluyen servicios reales, HTTP, contratos, MFA, WebSocket, transacciones con adaptadores declarados, aislamiento y rollback de errores de auditoría. La persistencia tras reconstruir el servicio se comprueba sobre almacenamiento aislado compartido; esto no certifica durabilidad tras reiniciar Atlas ni un proceso remoto. Las pruebas de navegador interceptan API y proveedores con fixtures explícitos. El escenario del Explorador desactiva WebGL deliberadamente para comprobar degradación local; no certifica renderizado cartográfico real en esta rama.

La prueba externa omitida es una ruta vial real Miami–Los Ángeles, optativa por diseño. No se realizaron entregas de correo, validaciones de nuevos cambios en Atlas, cambios de red o ensayos productivos. Los primeros intentos fallidos por aislamiento de esbuild y expectativas antiguas se corrigieron y se ejecutaron de nuevo; los registros finales son los indicados en la tabla.

Capturas revisables: [cuenta personal móvil](evidence/browser/identity-continuity-ui/personal-account-mobile.png), [permiso técnico separado](evidence/browser/identity-continuity-ui/personal-technical-permission.png), [rechazo visible](evidence/browser/identity-continuity-ui/invitation-rejected.png), [Explorador a 390 px con degradación gráfica declarada](evidence/browser/origin-ui/explorer-390.png).

## 8. Pendientes y matriz de preparación

| Actividad | Estado | Evidencia o condición de cierre |
| --- | --- | --- |
| Identidad personal, invitaciones y autorización del incremento | verificado | Pruebas locales de dominio, HTTP, seguridad y navegador anteriores. |
| Compilación y regresión de capacidades existentes | verificado | Backend/frontend y recorridos previos preservados. |
| Integración de esta rama con Atlas de pruebas | pendiente | Preview protegido nuevo y recorrido sintético completo con limpieza y lectura cifrada/aislada; no cubierto por evidencia de `1f84b78`. |
| Entrega real de invitaciones, recuperación y verificación | bloqueado | Proveedor/remitente aún no configurados. Requiere cuenta Resend autorizada, dominio verificado y permiso DNS para sus registros; clave solo en secretos del entorno de pruebas. |
| Asignación operativa de privilegios técnicos | pendiente | Identificar destinatario y procedimiento autorizado con auditoría global; el código no autoasigna privilegios a administradores de organización. |
| Red profesional y mensajes privados | pendiente | Modelar conexiones/consentimiento/participantes, mensajes persistentes, notificaciones y controles de abuso; no conceder acceso privado por conexión social. |
| Consolidación GIO | pendiente | GIO no existía según el propietario; reutilizar los datos, cifrado, versiones y consultas espaciales actuales. No crear otro almacén. |
| Shapefile y GeoPackage mediante GIO | pendiente | Importación real, CRS, límites, autorización y pruebas comparativas; no certificados por este incremento. |
| Cobertura de contratos y capas del resto del backend | pendiente | El inventario completo excede el alcance de los 118 contratos actuales. |
| Controles productivos Atlas, custodia, respaldo/restauración, monitor independiente y reversión real | bloqueado | No se revalidó administración externa ni se ejecutaron operaciones remotas. Consultar usuarios/roles, red, entorno y política de respaldo del proyecto autorizado; cualquier restauración debe usar destino aislado y permisos expresos sobre ese destino. No se requiere ni se usa acceso a producción para estas comprobaciones locales. |
| Despliegue y apertura a usuarios reales | pendiente | Sin autorización nueva ni evidencia suficiente; conservar versión publicada y deshabilitado el uso de datos reales de esta rama. |

## 9. Riesgos técnicos

La API de identidad ahora rechaza campos adicionales antes ignorados; clientes externos deben respetar el contrato. Las herramientas técnicas requieren capacidad explícita y por defecto quedarán ocultas para cuentas sin ella. Los nombres heredados geoespaciales se conservan hasta realizar una transición GIO comprobada. No se asume que una conexión social o una invitación pendiente autoricen datos privados. Las pruebas aisladas no sustituyen carga, concurrencia y aceptación reales en el entorno autorizado.

## 10. Arquitectura y API

[Decisiones y compatibilidad](ARCHITECTURE_DECISIONS.md). El contrato está en `backend/infrastructure/coreOpenApi.js` y se sirve mediante el endpoint existente `/operations/openapi` con sesión y membresía vigentes. La política canónica es `backend/domain/authorizationPolicy.js`; los identificadores de rol permanecen compatibles.

## 11. Ejecución y reversión

Desde la raíz de la copia de desarrollo:

```powershell
node backend/scripts/run-regression.js
cd frontend
npm test
npm run build
npm run test:core-ui
```

La regresión científica necesita el Python ya instalado indicado mediante `BSIE_PYTHON`; no se introduce una instalación pesada. Las pruebas de navegador usan Chrome local y datos interceptados declarados. Para el inventario: `node backend/scripts/inventory-core-api.js docs/core-api/2026-11-02/ENDPOINT_INVENTORY_CURRENT.json`.

No se ejecutó ningún comando de despliegue. El punto de retorno local es el commit base `2c34c095ab32ba7b448e55a2a02200836dafa5cc`; la rama conserva un incremento separado. Un futuro rollback debe contemplar el contexto personal nulo y el nuevo estado de invitación, sin borrar datos. No se ha comprobado la reversión de este incremento en Vercel porque aún no se desplegó.

## 12. Recomendación

**NO APTO PARA PRODUCCIÓN.** El incremento de identidad puede pasar a validación controlada en Atlas de pruebas cuando se autorice su Preview protegido. Los siguientes incrementos son colaboración profesional y consolidación GIO, conservando el Explorador como interfaz central. Los controles operativos externos y la aceptación humana permanecen abiertos. No se incorpora ninguna dependencia de SATYA, Vault, Sincronía o VELA.
