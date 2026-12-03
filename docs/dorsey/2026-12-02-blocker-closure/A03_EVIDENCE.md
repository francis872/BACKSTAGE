# A-03: comprobación dirigida del descubrimiento profesional

**Resultado: BLOQUEADO.** Hay Feed personal persistente y protegido, pero los contratos inspeccionados no implementan el recorrido completo de buscar profesionales registrados, consultar su perfil público y descubrir oportunidades profesionales. No se identifica un defecto mínimo de una función existente que, por sí solo, cierre ese recorrido. No se construye otro buscador ni se modifica el Feed.

Revisión documental del **2 de diciembre de 2026**, America/Bogota. Rama `feature/dorsey-20261115`; HEAD inicial `2551b4cc87ee1ffadece37b5f562c51090e1f2b1`, árbol limpio al comenzar. Runtime referenciado `9c0d1a6`, ajuste previo del harness `2dd6ef0`. El mandato completo y la matriz de aceptación anterior se leyeron antes de revisar código. Los [contratos, fragmentos y hashes](evidence/a03/source-contracts.json) y las [evidencias reutilizadas verificadas](evidence/a03/reused-evidence.json) identifican exactamente el alcance.

## Diez verificaciones obligatorias

| # | Requisito | Hallazgo y evidencia | Estado en su alcance |
| --- | --- | --- | --- |
| 1 | Feed sin organización | `feed.routes.js` permite contexto personal tras validar sesión. El ensayo Atlas existente comprobó identidad sin membresía y Feed persistente; el navegador anterior completó entrada personal | VALIDADO para el Feed existente; se conservan fecha y entorno de esos ensayos |
| 2 | Buscar profesionales registrados | `find-professionals` abre `feed.read`; la interfaz no contiene consulta de personas y el GET personal solo admite `context`, `limit`, `before`. `/users` administra miembros de la organización activa y exige rol administrador | BLOQUEADO: ese contrato de descubrimiento no está implementado en las rutas/capacidades revisadas |
| 3 | Filtros existentes de profesión/especialidad/ubicación | Los perfiles declarados son preferencias DORSEY, no índices públicos. Feed no ofrece esos filtros. Los filtros de ciudad/tipo/categoría de GeoInsights corresponden a ubicaciones, no a profesionales | PENDIENTE de definir el mecanismo de descubrimiento; no se impone un filtro opcional inexistente como requisito adicional |
| 4 | Perfil profesional y datos públicos autorizados | Feed muestra `author_name` como texto; no enlaza a una ficha. `/auth/me` es la cuenta autenticada. `/users/:id` es administración de miembros, no perfil público; puede incluir datos de identidad que no deben publicarse | BLOQUEADO: no hay contrato de perfil público reutilizable acreditado |
| 5 | Oportunidades disponibles para la persona | GeoInsights calcula un ranking persistente de ubicaciones/factores de su organización; sus rutas exigen contexto organizacional. Community busca documentos del activo con permisos organizacionales. No equivalen a oportunidades profesionales personales | BLOQUEADO para el recorrido profesional exigido; no se niegan las oportunidades territoriales existentes |
| 6 | Resultado → recurso | Feed organizacional puede abrir un proyecto autorizado; Feed personal devuelve `project_reference: null`. GeoInsights abre mapa/proyecto de oportunidad territorial. No se localizó resultado de búsqueda profesional que conduzca a un perfil u oportunidad profesional | BLOQUEADO para ese recorrido completo |
| 7 | Visibilidad y autorización | Feed personal consulta lo propio o público; sesión, cifrado y audiencias se verificaron en pruebas existentes. Usuarios/Insights/Community mantienen su aislamiento organizacional | VALIDADO para esos contratos; no certifica una búsqueda profesional que no existe |
| 8 | Datos persistentes, sin listas simuladas | Feed usa `operational_events` con envoltura Hebra y hubo comprobación real Atlas de persistencia/aislamiento. Insights lee `locations` y `location_market_scores`. No existe lista de resultados profesionales que pueda acreditarse de extremo a extremo | VALIDADO parcialmente para las fuentes existentes; A-03 completo permanece BLOQUEADO |
| 9 | Vacío, error e indisponibilidad | Feed implementa carga, lista vacía y error con reintento. Insights contempla carga, vacío y error. No se prueban estados inventados de un buscador/perfil inexistentes | VALIDADO por fuente para estados existentes; recorrido de descubrimiento no ejecutable |
| 10 | Pruebas y evidencias | Se reutilizan hashes, registros y casos concretos del navegador, regresión backend y Atlas ya identificados; se añade inspección dirigida con referencias de fuente | VALIDADO como trazabilidad, no como un nuevo E2E completo |

No se suman aprobaciones parciales para declarar A-03 validado. Los resultados de navegador con adaptador aislado se distinguen del ensayo real Atlas; no se presentan fixtures como datos remotos.

## Contratos revisados y límites

- **DORSEY/Feed:** `backend/infrastructure/dorseyCatalog.js`, `frontend/src/components/DorseyWorkspace.jsx`, `frontend/src/pages/Feed.jsx`, `backend/routes/feed.routes.js`, `backend/services/personalFeed.service.js` y `collaboration.service.js`.
- **Identidad y miembros:** rutas `/auth/me` y `/users`, DTO de identidad y métodos de cuenta/miembros de `mongoIdentity.service.js`. Se conservan sus permisos; no se transforma una lista administrativa en directorio público.
- **Oportunidades territoriales:** `GeoInsights.jsx`, rutas/controlador/servicio de Insights. Hay persistencia, filtros y navegación reales dentro de su alcance organizacional, distintos del descubrimiento profesional exigido.
- **Community:** panel documental, rutas anidadas y autorización de activos. Su búsqueda y versionado son documentales, no un mercado de profesionales o trabajos.
- **Rutas registradas:** se inspeccionó el registro de `backend/index.js` y los archivos de rutas/páginas correspondientes a estos dominios. No se afirma una búsqueda exhaustiva de todo el repositorio ni se reinterpretan trabajos técnicos de procesamiento como oportunidades profesionales.

No se exige para A-03 contratar servicios, verificar licencias o implantar un directorio certificado que el requisito no pidió. El bloqueo concreto es la ausencia del recorrido funcional de descubrimiento de personas/oportunidades y de un contrato de datos públicos autorizado; la limitación del catálogo sobre credenciales no es por sí sola la causa del bloqueo.

## Evidencia vigente sin repetición indiscriminada

El índice `reused-evidence.json` verifica bytes y SHA-256 antes de reutilizar: matriz de aceptación previa y sus artefactos A-01/A-03, reporte DORSEY y Atlas. Atlas había aprobado `HTTP_personal_Feed_encrypted_persistence_and_isolation` el 2 de diciembre en un namespace efímero autorizado; se conservan su inicio, alcance y limpieza originales. No se vuelven a conectar Atlas o Vercel, no se generan usuarios ni registros de negocio y no se repiten las 80 comprobaciones.

Esta inspección no descubrió una función de búsqueda profesional ya implementada cuya única carencia fuese un registro de prueba. Por ello no se inventa un E2E ni se aplican cambios de producto. Las nuevas evidencias son de lectura e integridad de contratos, no nuevas pruebas funcionales.

## Decisión recibida del propietario

Al resolver la contradicción entre el recorrido exigido y la prohibición de nuevas funciones, el propietario seleccionó expresamente **«Mantener A-03 bloqueado, sin desarrollarlo»**, en la pregunta `call_12411fa036114a7ba74366b82d2b3ce6`. Se conserva A-03 **BLOQUEADO** y el alcance A/B completo del primer Preview. No se implementa descubrimiento profesional ni se vuelve a solicitar la misma excepción.

La respuesta no reduce el alcance del Preview, cambia permisos administrativos, publica datos privados ni aprueba un rediseño. La ausencia del recorrido continúa impidiendo el cierre integral; solo una instrucción posterior que cambie expresamente esa decisión permitiría retomar su desarrollo.
