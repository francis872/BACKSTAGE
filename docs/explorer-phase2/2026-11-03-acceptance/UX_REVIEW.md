# Revisión de interacción y experiencia de Fase 2

Revisión independiente del 3 de noviembre de 2026. Referencia: `96a2659`, comparación con `a1aca2c`. Se inspeccionaron el gestor de paneles, navegación, mapa, búsquedas, clima, geometrías y capturas existentes. Las comprobaciones de navegador usan MapLibre/WebGL y cartografía pública reales con API de aplicación, posiciones y documentos de prueba aislados; no prueban persistencia en Atlas.

## Defectos confirmados y correcciones acotadas

| Hallazgo | Reproducción y efecto | Corrección | Estado |
| --- | --- | --- | --- |
| El marcador de proyecto compite con el editor geométrico | El listener específico de `backstage-project-points` solo detenía la selección del comparador. Un clic sobre un proyecto durante el dibujo también navegaba al formulario de proyecto, pausando la edición. Los otros listeners de capas ya respetaban la prioridad del editor y los pickers. | Se aplican las mismas guardas de dibujo, comparador y pickers al listener de proyectos en `NativeTerritorialExplorer`. | APROBADO en la nueva regresión aislada: primero se comprueba que el marcador abre el proyecto; después, el mismo punto permite dibujar sin cambiar de herramienta. |
| Un archivo GIO sin guardar podía descartarse sin aviso | `GeoRepositoryPanel` mantiene el archivo inspeccionado, nombre y licencia en estado local. Su contenedor no activaba el seguimiento de ediciones, por lo que Cerrar desmontaba el propietario sin confirmación. | `ExplorerPanel` de GIO usa el seguimiento existente `trackChanges`. No se añade almacenamiento ni pipeline. | APROBADO en la nueva regresión aislada: selección de GeoJSON controlado, edición, Cancelar cierre, minimizar, cambiar de herramienta y restaurar conserva el nombre. |
| La captura histórica enlazada como mapa previo está vacía | Inspección visual directa de `evidence/before/map-webgl/explorer-real-webgl-fixture-api.png`: imagen blanca. Las capturas posteriores de 320 y 768 px sí contienen mapa y panel. | El responsable del cierre descartó la imagen y regeneró una captura desde `a1aca2c`, en copia aislada, sin cambiar la aplicación actual. | APROBADO: [nueva imagen revisada](evidence/before-a1aca2c-real-map.png) y procedencia registrada. |
| La barra y controles podían taparse durante cambios de tamaño | La ejecución posterior reprodujo botones de 22 px de anchura, barra de 276 px de altura y zoom intersectando el panel. | Rejilla móvil estable, sin animar el tamaño de controles; zoom horizontal y atribución accesible fuera del panel. | APROBADO en la ejecución final de siete tamaños, incluyendo 320×568 y 390×700, y hit testing de atribución. |

La extensión de las pruebas a alturas móviles de 568 y 700 px pasó en la ejecución final. La evidencia cruza el rectángulo del panel frente a los controles y compara toolbar/vistas/zoom entre sí: [19 comprobaciones y siete layouts](evidence/explorer-phase2-browser.json). La consolidación posterior a la revisión independiente se registra en el informe de aceptación.

## Capacidades conservadas

- Un único panel principal visible, con propietarios retenidos al minimizar o cambiar de herramienta; cerrar elimina solo su propietario. `hidden`, `inert` y `display:none` impiden que paneles ocultos intercepten el mapa.
- Cuatro destinos principales, pliegue de escritorio y navegación móvil existente. La organización forma parte de la clave React del contenido, conservando el reinicio de propietarios al cambiar de organización.
- La instancia cartográfica permanece montada. Se reutilizan MapLibre, cartografía, relieve, fuentes DEM, edificios y gestores de capas existentes; resize observa contenedor y marco.
- La geolocalización puntual sigue separada del campo de búsqueda; consultas obsoletas se cancelan y un resultado requiere selección explícita. Airheart se consulta al abrir su herramienta y presenta origen, fecha y fallo no bloqueante.
- Borradores de proyectos, activos y comparación conservan sus propietarios. La capa de dibujo oculta desactiva su captura; se mantiene la edición por reubicación de vértices, medición y exportación existentes.

## Límites y recomendación

No se ha realizado aceptación humana ni probado GPS físico. Las imágenes comprobadas son evidencia local, con registros de aplicación de prueba declarados. Esta revisión no certifica acceso a Atlas, autorizaciones del proveedor Mapbox, cifrado administrado ni preparación de producción.

La aprobación integral depende de la matriz técnica del cierre. La decisión de aceptación humana corresponde al propietario del proyecto. No se autoriza ni inicia Fase 3 con esta revisión.
