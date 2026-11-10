# Auditoría inicial y estabilización de BACKSTAGE real

Trabajo iniciado el 9 de noviembre de 2026 y verificado el 10 de noviembre. El checkout de integración comenzó limpio en `8395e2a`, rama `explorer/phase2-20261102`. Se localizaron `a1aca2c`, `96a2659` y sus correcciones de cierre; se creó la rama independiente `stabilization/demo-1-20261109`. No se fusionó ni sobrescribió el checkout original con cambios locales.

El checkout original permanece en `BACKSTAGE-3.1.0`, rama `recovery/backstage-2-audit-20261021`, HEAD `ce18b6d`. Conserva 505 entradas agrupadas de `git status --short` (1.425 archivos individuales al expandir los no versionados). La implementación y sus commits se encuentran en **`BACKSTAGE-3.1.0/.vercel/github-publication/repository`**. Esa separación permite revisar la entrega sin mezclar ni descartar el trabajo existente.

## Línea base ejecutada

Antes de integrar la demo se ejecutaron las suites existentes y se conservaron sus registros en [evidence/baseline](evidence/baseline/).

| Suite | Resultado observado |
| --- | --- |
| Frontend | 70 aprobadas, cero fallos. |
| Compilación | Correcta, con el aviso existente de chunks grandes. |
| Navegador Core | 45 comprobaciones aprobadas, con API aislada declarada. |
| Navegador Explorador | 19 comprobaciones aprobadas, MapLibre/WebGL y cartografía pública reales; API y DEM analítico de prueba. |
| Backend | 532 aprobadas, una fallida y una omitida, de 534. El puente Python de Moran superó 30 segundos durante la ejecución concurrente con navegador/compilación. |

El fallo científico **no se convierte en un resultado aprobado**. Se conservó el registro y se revisó el entorno: con las bibliotecas geográficas existentes pasó Moran en el reintento dirigido, pero ese primer entorno alternativo no tenía el solver sanitario disponible. La regresión final se ejecuta sin Chrome simultáneo, con Python y los paquetes ya instalados correctamente ordenados en `PYTHONPATH`. No se aumenta el timeout ni se reemplazan resultados del motor. El resultado final está en [SUMMARY.json](evidence/SUMMARY.json).

## Estado de los componentes existentes

- **Navegación y Explorador:** los cuatro destinos, paneles unificados, minimización, borradores, búsqueda/dispositivo/clima separados y controles móviles de `8395e2a` están incorporados. No se reconstruyen. Se revisan contratos y recorridos, además de botones.
- **Core Identity:** sesiones actuales, MFA, invitaciones con aceptación/rechazo, cuenta personal sin membresías, cambio de organización, permisos efectivos y administración técnica separada ya están implementados. Sus pruebas y rutas se conservan; no se crea otro sistema de identidad para la demo.
- **Organizaciones y Feed:** no se confirmó un nuevo defecto que justificara reimplementarlos. Se ejercitan contratos, membresías actuales, audiencias y rechazo de accesos no autorizados. Esa comprobación aislada no certifica persistencia Atlas.
- **GIO:** existen snapshots privados cifrados y contratos GeoJSON/cobertura. La infraestructura integral sigue pendiente. La demo utiliza un adaptador de datos públicos con esos validadores, sin abrir ni duplicar repositorios privados.
- **Atlas:** comprobación administrativa y metadatos Preview de nuevo intentados. La conexión de datos es sensible y no se pudo recuperar para una prueba local; el perfil administrativo expiró. No hubo lecturas/escrituras de documentos reales ni cambios de red/credenciales.
- **Mapbox:** la variable Preview está presente y protegida; el selector permanente está deshabilitado. No se leyó el token ni se repitió el HTTP 401 histórico. La demo utiliza búsqueda oficial local y búsqueda explícita Nominatim; no modifica el proveedor de BACKSTAGE real ni ofrece autocompletado sobre Nominatim.

## Defectos confirmados y cierre

| Defecto | Corrección | Prueba y evidencia |
| --- | --- | --- |
| Los controles compartidos estaban vinculados al workspace organizacional, sin un contexto público seguro. | Extraer `ExplorerTools` manteniendo el mismo gestor `ExplorerPanels`, DOM accesible y callbacks. La experiencia pública inhibe todas las consultas/paneles privados. | Regresiones de Core/Explorador y prueba integral que registra rutas/cabeceras reales. |
| Al extraer el menú, el acceso al proyecto seleccionado podía resolver `open` como `window.open`. | Usar explícitamente `panels.openPanel('portfolio-projects')`. | El recorrido del marcador minimiza Proyectos y lo recupera desde ese acceso; no abre otra navegación. |
| La nueva entrada demo heredaba `width:0` del layout flex de la plataforma, aunque su envoltura era de bloque. El canvas resultaba de 75 px y no era utilizable. | Dimensionar explícitamente el workspace demo a todo el ancho, manteniendo el layout real intacto. | [Diagnóstico y rectángulos](evidence/demo-width-before.json), [imagen del fallo](evidence/demo-width-before.png) y selección con mouse real en la aceptación final. |
| Una selección de punto podía conservar las coordenadas anteriores de la propiedad activa, y la recarga no recuperaba el contexto. | Actualizar la ubicación de la propiedad activa conservando sus parámetros; reconsultar el contexto oficial al restaurar la selección guardada. | Selección libre, edición, segunda propiedad y recarga en el recorrido real. |
| Una captura podía ocurrir con el motor iniciado pero sin teselas pintadas. | Estado de renderizado basado en carga/idle del motor, espera de escena real e inspección de las capturas. | Capturas finales de escritorio/móviles con cartografía visible. Las imágenes vacías no se aceptan como evidencia. |
| Había que distinguir parámetros ficticios, aportes y contexto oficial. | DTO estricto y procedencia persistente por propiedad/indicador; fuentes, períodos, fórmulas y límites visibles. | Pruebas de normalización/cálculo y contexto real municipal, sin imputación predial. |

Las correcciones de pruebas CDP —serialización booleana de esperas y transición explícita durante una recarga— afectan al verificador, no sustituyen ni interceptan las respuestas de la aplicación. Los fallos funcionales se corrigieron en el producto y volvieron a ejecutarse.

## Bloqueos que no se ocultan

La validación de Atlas debe ejecutarse en staging con `backstage_staging_app`, base `backstage_staging_20261027`, permisos `readWrite` limitados y destino distinto de producción. Hace falta renovar el perfil `backstage-preview` con sus permisos actuales y permitir al verificador ejecutarse donde exista el secreto sensible. No se debe convertir ese secreto a un tipo legible ni pegarlo en el chat. Las lecturas administrativas necesarias son `projects.getGroup`, descripción de `Cluster0`, `databaseUsers.getDatabaseUser` y `accessLists.list`, solo en `BACKSTAGE-STAGING`.

Faltan los recorridos reales de cuentas, sesiones, organizaciones, invitaciones, membresías, permisos, proyectos, reinicio, cifrado y aislamiento con esta rama. Los dobles Mongo y la memoria local no resuelven ese bloqueo. El token de Mapbox requiere una prueba desde un entorno autorizado y revisión de su cuenta, restricciones y condiciones; su presencia no acredita funcionamiento.

No se desplegó, publicó, fusionó, contrató ni integró VELA/Sincronía. Las fases posteriores se mantienen fuera del alcance.
