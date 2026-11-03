# Fase 2 — revisión del Explorador Territorial

**Nota de revisión del 3 de noviembre:** este informe conserva los resultados del commit `96a2659`. La revisión de cierre encontró una captura previa vacía y defectos adicionales de interacción y distribución móvil. La captura vacía no se acepta como evidencia visual. El [informe de aceptación posterior](../2026-11-03-acceptance/REPORT.md) documenta las correcciones, ejecuciones nuevas y bloqueos externos; prevalece para las decisiones de cierre.

Informe del **3 de noviembre de 2026**, trabajo iniciado el 2 de noviembre. Base `a1aca2c`; rama independiente `explorer/phase2-20261102`. **Implementación local para revisión; aceptación integral pendiente. NO APTO PARA PRODUCCIÓN.** No se inició Fase 3 ni se desplegó, publicó en GitHub, fusionó o modificó infraestructura.

## Diagnóstico y cambios

La [auditoría previa](AUDIT.md) identificó estados independientes de paneles, ventanas que competían por el mismo espacio y pérdida de propietarios React al cambiar de herramienta. El dibujo avanzado podía conservar su manejador aunque su detalle estuviera cerrado. También se detectaron aplicaciones contradictorias del modo/exageración del terreno y consultas de clima implícitas en la cartografía.

Se reutilizan MapLibre, fuentes OpenFreeMap/DEM Terrarium, `NativeTerritorialExplorer`, servicios cartográficos y de terreno, selectores y geometrías existentes, componentes de proyectos/activos/comparación y las correcciones Identity/Security/Hebra de Core API. No se incorporaron dependencias, otro motor de mapas ni un repositorio paralelo.

| Trabajo | Estado | Evidencia y alcance |
| --- | --- | --- |
| Gestor contextual único | VALIDADO | Una herramienta principal visible, minimizar/restaurar, retención del propietario del borrador, cierre con aviso, `hidden`/`inert` y retorno del foco. |
| Cuatro destinos y barra plegable | VALIDADO | Explorador Territorial, Feed, Cuenta y Organización; pliegue de escritorio y panel móvil existente. No se reintrodujeron Actividad/Cuenta duplicados. |
| Espacio del mapa y resize | VALIDADO | Mismo canvas WebGL al cambiar herramientas/vistas. Plegar y expandir recupera anchura; se comprueban dimensiones CSS y buffer. |
| Controles sin superposiciones críticas | VALIDADO | Alto real de la barra medido, zoom fuera del panel, un desplegable compacto para minimizadas y controles dentro del viewport a 320/390/768/1440/1920 px. |
| Búsqueda y geolocalización independientes | VALIDADO | Texto conservado, selección explícita, cancelación de consultas obsoletas, teclado y dispositivo puntual. El dispositivo se verifica con un callback aislado, no con GPS físico. |
| Autocompletado real en el entorno publicado | BLOQUEADO | UI/contrato ejercitados con fixture declarado. Última evidencia remota disponible: rechazo Mapbox 401 del 2 de noviembre; no se verificó una nueva credencial. Se conserva la búsqueda explícita sin habilitar consultas predictivas sobre Nominatim. |
| Capas, 2D, 3D, globo y terreno | VALIDADO | Renderizado WebGL y cartografía/DEM de visualización públicos reales. Relieve, pendiente y curvas analíticas se prueban con DEM aislado declarado; fuentes existentes preservadas. |
| Geometría, medición y edición | VALIDADO | Clics reales para puntos, líneas, polígonos y círculos; cierre, medición y reubicación de vértices. El editor oculto no captura el mapa. No se ofrece arrastre de vértices en esta entrega. |
| Proyectos, activos, comparador y rutas | VALIDADO | Acceso y contratos conservados, borradores/criterios sobreviven al cambio y minimización; guardado del recorrido usa almacenamiento de prueba explícito. |
| Airheart contextual | VALIDADO | Datos/fechas/fuentes y fallo no bloqueante en UI; Open-Meteo real comprobado aparte. `weather=false` permite cartografía sin consulta meteorológica implícita y mantiene la compatibilidad por defecto. |
| Entrada GIO | IMPLEMENTADO | Abre `GeoRepositoryPanel` y sus contratos privados existentes. No se creó pipeline nuevo ni se certificaron formatos adicionales. |
| Aceptación humana y ubicación física de dispositivo | PENDIENTE | Revisión sin ayuda en equipos reales y permiso nativo con hardware; los callbacks aislados no sustituyen esta aceptación. |
| Persistencia Atlas del incremento Core y esta rama | BLOQUEADO | No se usó Atlas ni se desplegó este código. Necesita entorno protegido autorizado con conexión mínima de staging y recorrido de persistencia/cifrado/aislamiento con limpieza. La aceptación de `1f84b78` no certifica esta rama. |

## Archivos y decisiones

El [manifiesto de fuentes modificadas](CHANGES.json) identifica rutas y hashes. Los cambios principales están en `App`, `ExplorerWorkspace`, el nuevo `ExplorerPanels`, controles Native/Layer/Drawing/Official, búsqueda/dispositivo/clima y CSS del Explorador. Se añaden pruebas del gestor, dispositivos, componentes, cámara y geometría; el cambio backend se limita a la opción meteorológica compatible y su regresión.

[Arquitectura y reglas de coexistencia](ARCHITECTURE.md) · [Dependencias y transición GIO para Fase 3](GIO_PHASE3_PREPARATION.md). Los datos y permisos siguen perteneciendo a sus servicios actuales. La retención de paneles es memoria de interfaz, sin crear persistencia paralela ni prometer guardar todos los borradores después de reiniciar el navegador.

## Validación ejecutada

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Línea base antes de cambiar runtime | 530 backend, 59 frontend, 45 comprobaciones de navegador; una ruta externa opcional omitida | [Resumen y registros previos](evidence/before/BASELINE.json) |
| Backend final | 531 aprobadas, 1 ruta externa opcional omitida, 0 fallos | [Registro](evidence/after/backend-current.txt) |
| Frontend final | 70 aprobadas, 0 fallos | [Registro](evidence/after/frontend-current.txt) |
| Compilación | Correcta; aviso de chunks existente | [Registro](evidence/after/build-current.txt) |
| Regresión de Explorador, cuenta, comparación e identidad | 45 comprobaciones, sin errores de runtime | [Registro](evidence/after/browser-core-current.txt) y JSON de cada recorrido en esta carpeta |
| Recorrido específico Fase 2 | 17 comprobaciones; gestor, resize, texto/ubicación independientes, borradores, vistas, capas, geometrías, fuentes, responsive, teclado y zoom | [JSON](evidence/after/explorer-phase2-browser.json) · [Registro](evidence/after/browser-phase2-current.txt) |
| Fuentes públicas reales | IGAC confirma Quibdó, Open-Meteo devuelve condiciones fechadas y Nominatim resuelve una búsqueda explícita | [Respuesta y procedencia](evidence/after/public-sources.json) |

Las pruebas de aplicación son aisladas y están identificadas como tales. El recorrido Fase 2 usa React/MapLibre/WebGL y teselas cartográficas/DEM visual público reales, mientras API de aplicación, posición del dispositivo y malla DEM analítica son fixtures. El chequeo público separado no utiliza identidades, Atlas ni claves: no certifica el proxy autenticado, el lease Atlas del geocodificador, autocompletado o un número predial. La ruta externa omitida por la regresión es Miami–Los Ángeles, optativa y fuera del objetivo de esta fase.

## Evidencia visual antes/después

- La captura histórica `evidence/before/map-webgl/explorer-real-webgl-fixture-api.png` resultó vacía y queda descartada como prueba visual. Se conserva para trazabilidad. [Nueva captura del código `a1aca2c`, regenerada y revisada](../2026-11-03-acceptance/evidence/before-a1aca2c-real-map.png), con su [procedencia](../2026-11-03-acceptance/evidence/before-a1aca2c.json).
- [Después: mapa recuperado, escritorio amplio](evidence/after/explorer-map-recovered.png).
- [Después: panel móvil a 320 px](evidence/after/explorer-panel-320.png), [390 px](evidence/after/explorer-panel-390.png), [tableta 768 px](evidence/after/explorer-panel-768.png), [portátil 1440 px](evidence/after/explorer-panel-1440.png) y [escritorio 1920 px](evidence/after/explorer-panel-1920.png).

Las capturas proceden del navegador ejecutado en páginas limpias independientes del historial de acciones; no son maquetas. El [registro visual](evidence/after/explorer-phase2-visual.json) identifica las dimensiones y la escala: 1920 px CSS se rasteriza a proporción 0,75 y las demás anchuras a proporción 1. Sus registros de aplicación sintéticos y límites están declarados. Se conservan los artefactos históricos de otras fases y el checkout original.

## Regresiones encontradas y límites

La comprobación real detectó un canvas que tardaba en recuperar anchura al expandir la barra; se coordina resize en el siguiente frame y se observa también el espacio disponible. La prueba geométrica llevó a usar edición por selección y reubicación, conservando los gestos nativos. Se corrigió la superposición de controles que aparecía a 320 px por el texto en dos líneas. El test de preferencias necesitó esperar su restauración asíncrona después de recargar; la preferencia y el aislamiento siguen pasando.

Hubo una indisponibilidad de cartografía pública durante un intento y límites de tiempo de capturas WebGL por software. Se repitieron los ensayos y se separa esa evidencia del chequeo de proveedores. No se certifica rendimiento de producción, carga concurrente ni aceptación física de dispositivos. El autocompletado remoto y Atlas siguen abiertos; no se ocultan con datos inventados.

## Ejecución, commit y revisión siguiente

```powershell
node backend/scripts/run-regression.js
cd frontend
npm test
npm run build
npm run test:core-ui
npm run test:explorer-ui
npm run test:explorer-visuals
```

Las pruebas científicas reutilizan el Python instalado mediante `BSIE_PYTHON`. El navegador requiere Chrome local; el recorrido WebGL necesita acceso a la cartografía pública. El chequeo real opcional se ejecuta desde la raíz con `node backend/scripts/verify-explorer-public-sources.js --live` y realiza una sola búsqueda explícita, además de consultas IGAC y clima. No se ejecuta por defecto al correr unitarias.

La entrega se conserva como commit local en `explorer/phase2-20261102`, con punto anterior `a1aca2c`; el hash de entrega se comunica con el resultado. No hay cambios remotos que revertir y no se modificaron esquemas ni credenciales. La preparación documental de Fase 3 está disponible, pero **Fase 3 no se inicia: se espera la revisión de Fase 2**. La recomendación productiva permanece **NO APTO PARA PRODUCCIÓN**.
