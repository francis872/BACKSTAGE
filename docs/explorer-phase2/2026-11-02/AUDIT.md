# Explorador Territorial: auditoría previa de Fase 2

Base confirmada: `a1aca2c`, primer incremento Core API; rama de trabajo nueva `explorer/phase2-20261102`. El checkout original con sus cambios pendientes no se utiliza para editar. No se despliega, publica, fusiona ni cambia infraestructura en esta fase.

## Componentes reutilizados

- `App.jsx`: cuatro destinos primarios y contexto de usuario/organización, navegación y restauración de proyectos. Se conservan las correcciones de Identity del incremento anterior.
- `ExplorerWorkspace.jsx`: mantiene montado `NativeTerritorialExplorer` y coloca la herramienta activa sobre el mapa. Actualmente reemplaza el componente de herramienta al cambiar de página: los borradores que no tengan almacenamiento propio se pierden.
- `NativeTerritorialExplorer.jsx`: motor existente MapLibre, fuentes cartográficas y DEM, capas oficiales y propias, selección y eventos de cámara. Tiene `ResizeObserver` y no necesita otro motor de mapas.
- `TerritoryLiveBar.jsx`: búsqueda, índice de proyectos/activos, dispositivo y meteorología. Actualmente reúne funciones distintas en un bloque permanente y consulta meteorología aunque el detalle esté cerrado.
- `MapDrawingTools`, `MapLayerControl`, `OfficialSelectionPanel`: componentes reales que deben integrarse al gestor sin duplicar controles ni almacenamiento.
- `GeoRepositoryPanel`: acceso existente a fuentes/versiones geográficas. Se preparará una entrada contextual con identidad GIO; el pipeline integral es Fase 3.

## Estado e interacción

La cámara, selección y referencias de proyectos se propagan por `operationalContext`; los borradores de herramientas usan estado React y, en ciertos casos, almacenamiento del navegador con ámbito por usuario/organización. Los `<details>` de terreno, capas, búsqueda avanzada, dibujo, atributos y fuentes tienen estados independientes. El CSS asigna varias ventanas a coordenadas absolutas similares y no coordina exclusión ni minimización.

| Hallazgo | Consecuencia | Corrección prevista |
| --- | --- | --- |
| Múltiples ventanas sin exclusión | Solapamientos y pérdida de superficie de interacción, especialmente móvil | Un panel contextual visible, herramientas recuperables y contenido minimizado sin interceptar eventos. |
| Dibujo avanzado mantiene su manejador de clic con el detalle cerrado | Herramienta invisible puede modificar geometría | Activación ligada a visibilidad y al espacio del Explorador. |
| Herramientas React reemplazadas al cambiar de página | Riesgo de perder borradores sin almacenamiento propio | Montaje retenido por herramienta; minimizar/cambiar conserva estado y cerrar avisa antes de descartar edición. |
| Buscador, ubicación y clima acoplados | Solicitar ubicación comparte controles de búsqueda y hay peticiones de clima anticipadas | Botón de dispositivo independiente; búsqueda y Airheart bajo demanda. |
| Seleccionar resultado vacía la dirección escrita | Pérdida de contexto de búsqueda | Mantener texto y cancelar resultados obsoletos. |
| Exageración/3D aplicados desde efectos distintos | Activar otras capas puede restablecer exageración o terreno | Derivación coherente y preservación de estado; conservar fuentes de elevación. |
| Barra lateral ancha y sin pliegue de escritorio | Espacio cartográfico fijo ocupado | Navegación compacta/plegable y comprobación de resize real. |

## Conectividad y alcance real

El cliente ya usa `/api` del mismo origen, timeout y errores JSON; no se atribuyen genéricamente los fallos a CORS. La evidencia anterior registra Mapbox rechazado con 401; la capacidad predictiva depende de configuración válida y derechos de almacenamiento, no de que exista un botón. Nominatim explícito tiene un lease compartido de Atlas y no se puede emplear para autocompletado. No se cambiará silenciosamente proveedor ni se contratarán servicios. Las consultas meteorológicas usan el servicio Open-Meteo existente y deben mantener fuente, hora y errores legibles.

La validación de Core API en Atlas continúa pendiente: los tests aislados de esta fase no la resuelven. La integración pública de lectura y el renderizado real se reportarán separados de los fixtures de navegador. Red profesional, mensajería, infraestructura nueva y pipeline integral GIO quedan fuera de Fase 2.

## Línea base ejecutada antes de editar runtime

Backend: 530 aprobadas, 1 externa optativa omitida, 0 fallos. Frontend: 59 aprobadas. Compilación correcta con aviso de chunks existente. Navegador: 45 comprobaciones (21 Explorador, 13 cuenta, 5 comparador, 6 identidad), sin errores de runtime. [Registros y capturas previas](evidence/before/BASELINE.json).
