# Aceptación y cierre de Fase 2

Informe del **3 de noviembre de 2026**. Rama `explorer/phase2-20261102`; referencia verificada `96a2659`, sobre Core API `a1aca2c`. El checkout aislado estaba limpio al comenzar. Se conservó el checkout original con sus cambios sin incorporar ni sobrescribirlos. Esta entrega contiene correcciones locales justificadas y una nueva ejecución de pruebas; no inicia Fase 3.

**Decisión A — Fase 2: BLOQUEADA para aprobación integral.** El Explorador supera las comprobaciones locales descritas; la persistencia, autorización y cifrado reales de este incremento siguen sin evidencia Atlas. La aceptación humana no se ha realizado ni se aprueba en nombre del propietario.

**Decisión B — Producción: NO APTA.** No hubo despliegues, publicaciones en GitHub, fusiones, cambios de alias, dominios, red, credenciales o protecciones de Preview.

## Diagnóstico y correcciones verificables

| Defecto encontrado en la revisión | Corrección acotada | Evidencia |
| --- | --- | --- |
| Un marcador de proyecto podía abrir Proyectos mientras el usuario colocaba un vértice; su listener no tenía las guardas del resto de entidades. | Se respetan editor y selectores activos antes de navegar desde ese marcador. El marcador sigue funcionando fuera de la edición. | Nueva regresión `project_marker_remains_clickable_but_never_steals_geometry_editor_clicks`. |
| Cerrar GIO descartaba campos del formulario sin aviso. | El panel existente participa del seguimiento de cambios, confirmación y retención al minimizar; no se construyó otro repositorio. | Nueva regresión `GIO_import_draft_requires_confirmation_and_survives_minimize_and_switch`. |
| Al redimensionar después de usar varias herramientas, la barra podía estrechar botones y crecer hasta tapar controles. Las pruebas anteriores no cruzaban panel contra controles ni cubrían móviles de poca altura. | Tres columnas estables en móvil, transiciones limitadas a colores y navegación de zoom horizontal. La atribución queda accesible fuera del panel y de la bandeja. | [Rectángulos del fallo](evidence/layout-before-fix.json), recorrido corregido y nuevas capturas. |
| El servicio agrupaba rechazos Mapbox 401/403/429, timeout y red en un mensaje genérico. | Códigos y textos constantes específicos, HTTP 503 conservado y sin URLs, token, cuerpo o mensaje interno del proveedor. El manejador global no cambia. | Dos regresiones backend adicionales y [auditoría Mapbox](MAPBOX_AUDIT.md). |
| La captura histórica denominada «antes WebGL» era completamente blanca. | Se descarta como prueba visual y se regenera desde fuentes de `a1aca2c`, en copia aislada y con revisión de la imagen. | [Captura previa válida](evidence/before-a1aca2c-real-map.png), [procedencia](evidence/before-a1aca2c.json) y [hashes de fuentes](evidence/baseline-sources.json). |

Se conserva el gestor unificado, cuatro destinos, navegación plegable, propietarios de borradores, MapLibre/WebGL, capas, DEM, relieve, pendientes, curvas, edificios, vistas 2D/3D/globo, geometrías, mediciones, proyectos, activos, comparador y rutas. Búsqueda y ubicación del dispositivo siguen separadas; Airheart es contextual. Se revisó el diff anterior y las regresiones de Core API, identidad, sesiones y permisos. [Revisión independiente](UX_REVIEW.md) y [manifiesto de cambios de este cierre](CHANGES.json).

## Pruebas ejecutadas nuevamente

Los resultados finales, fechas, códigos de salida y límites se recogen en [SUMMARY.json](evidence/SUMMARY.json). No se reutilizan las cifras del informe anterior como sustituto de ejecutar las pruebas.

| Comprobación | Resultado y alcance | Evidencia |
| --- | --- | --- |
| Backend | **533 aprobadas, 0 fallos, 1 omitida.** Ejecución completa secuencial, incluyendo seguridad, HTTP, aislamiento con dobles Mongo y motores Python reales. La integración de carretera externa omitida es optativa. | [Registro final](evidence/backend-sequential.txt). |
| Frontend y componentes | **70 aprobadas, 0 fallos.** Ejecución nueva de todas las pruebas existentes. | [Registro](evidence/frontend-final.txt). |
| Compilación | Compilación nueva del código corregido; se conserva el aviso conocido de tamaño de chunks. | [Registro](evidence/build-final.txt). |
| Navegador de Core | **45 comprobaciones aprobadas.** Explorador, seguridad de cuenta, comparación e identidad; API aislada declarada. | [Registro](evidence/core-final.txt) y JSON de los cuatro recorridos en `evidence/regression/`. |
| Recorrido específico del Explorador | WebGL y cartografía pública reales, 19 comprobaciones funcionales; API, posición física y DEM analítico aislados. Siete combinaciones de tamaño, incluidas 320×568 y 390×700. | [Resultado](evidence/explorer-phase2-browser.json) y [registro](evidence/explorer-final.txt). |
| Capturas automatizadas | Páginas limpias por tamaño, panel abierto y mapa recuperado; atribución comprobada mediante hit testing. | [Registro visual](evidence/explorer-phase2-visual.json) y [ejecución](evidence/visual-final.txt). |
| Integración externa | Lecturas públicas reales de IGAC, búsqueda explícita Nominatim y Open-Meteo. No equivalen a un recorrido autenticado a través de la API publicada. | [Procedencia y respuestas](evidence/public-sources.json). |
| Atlas | Intento de inspección real por lectura, detenido antes de conectar o escribir. | [Auditoría y diez recorridos bloqueados](ATLAS_AUDIT.md). |

Los primeros intentos de backend detectaron una ruta Python local inexistente y, después, límites de 30 segundos de los motores durante ejecuciones concurrentes con compilaciones y navegador. Se usaron finalmente `C:/Python314/python.exe` y los paquetes ya instalados de `.venv-bsie`, mediante `PYTHONPATH`, sin instalar dependencias ni ampliar el timeout del servicio. La repetición secuencial evita esa competencia; los [fallos bajo concurrencia](evidence/backend-concurrent-attempt.txt) se conservan y **no certificamos capacidad bajo carga**. El [recorrido previo al ajuste móvil](evidence/explorer-before-fix.txt) conserva el fallo que motivó el cambio.

## Evidencia visual antes/después

- [Antes: código `a1aca2c`, mapa real y herramientas anteriores](evidence/before-a1aca2c-real-map.png).
- [Después: móvil 320×568](evidence/explorer-panel-320x568.png) y [390×700](evidence/explorer-panel-390x700.png).
- [Después: tableta 768 px](evidence/explorer-panel-768.png), [portátil 1440 px](evidence/explorer-panel-1440.png) y [escritorio 1920 px](evidence/explorer-panel-1920.png).
- [Después: mapa recuperado al minimizar](evidence/explorer-map-recovered.png).

Las imágenes proceden de Chrome y la aplicación compilada, no de maquetas. La captura anterior se reconstruye durante el cierre desde el commit identificado; no representa una observación histórica del entorno publicado. Los registros de aplicación son fixtures declarados, mientras las teselas cartográficas son públicas reales. El registro visual documenta que 1920 px CSS se rasteriza a proporción 0,75. Las capturas se revisan; la imagen blanca histórica se conserva únicamente como artefacto descartado.

## Matriz de aceptación

APROBADO significa comprobación técnica satisfactoria dentro del alcance indicado; no sustituye aceptación humana ni integración externa.

| Criterio | Estado | Evidencia o pendiente exacto |
| --- | --- | --- |
| Navegación sin duplicaciones | APROBADO | Cuatro destinos, regresión de Core y recorrido del Explorador. |
| Paneles utilizables, cierre y recuperación | APROBADO | Retención de proyectos/comparador, nuevo aviso GIO, foco y ausencia de interceptación oculta. |
| Mapa dimensionado y controles accesibles | APROBADO | Canvas conservado, pliegue, siete tamaños, rectángulos sin solapamiento crítico y atribución accesible. |
| Búsqueda y geolocalización independientes | APROBADO | Integración de componentes y navegador aislado; no hay GPS físico ni autocomplete remoto certificado. |
| Búsqueda remota y autocompletado en la API del incremento | BLOQUEADO | Token protegido sin prueba nueva de proveedor; alternativa explícita real depende del lease Atlas. |
| Capas y herramientas cartográficas preservadas | APROBADO | Regresiones y WebGL; fuentes visuales reales, DEM analítico de prueba declarado. |
| Experiencia responsive técnica | APROBADO | 320/390/768/1440/1920 px y dos alturas móviles cortas. |
| Ausencia de defectos críticos/altos locales conocidos del Explorador | APROBADO | Defectos confirmados corregidos y recorridos repetidos. No extiende esta conclusión a servicios externos bloqueados ni rendimiento productivo. |
| Uso sin ayuda, teclado y ubicación física en equipos del propietario | PENDIENTE | Teclado automatizado verificado; falta aceptación humana y permiso/hardware GPS real. |
| Persistencia real de este incremento | BLOQUEADO | `MONGODB_URI` sensible no recuperable para el proceso local y sesión Atlas expirada. |
| Autorización y aislamiento reales | BLOQUEADO | Las pruebas aisladas pasan; falta su repetición con Atlas y reinicio. |
| Cifrado en tránsito/en reposo inspeccionado en destino | BLOQUEADO | Configuración defensiva revisada; sin handshake autenticado ni inspección administrativa/documental actual. |
| Mapbox resuelto o alternativa aceptable operativa | BLOQUEADO | Diagnóstico y limitaciones documentados; no se puede declarar la alternativa validada en esta rama sin su lease Atlas. |
| Pruebas automatizadas locales finales | APROBADO | Resumen nuevo y registros enlazados, con omisiones y ensayos fallidos conservados. |

## Reproducción, archivos y siguiente acción

```powershell
$env:BSIE_PYTHON='C:/Python314/python.exe'
$env:PYTHONPATH='C:/Users/Usuario/OneDrive/Escritorio/backstage_v310/BACKSTAGE-3.1.0/.venv-bsie/Lib/site-packages'
node backend/scripts/run-regression.js --test-concurrency=1
cd frontend
npm test
npm run build
npm run test:core-ui
npm run test:explorer-ui
npm run test:explorer-visuals
```

Ejecutar las suites de navegador y ciencia secuencialmente. Se necesitan Chrome, el Python ya instalado y acceso a las fuentes cartográficas públicas; no Docker ni nuevas instalaciones. Los scripts de regresión aíslan las credenciales de Atlas/proveedores. La prueba pública adicional es explícita: `node backend/scripts/verify-explorer-public-sources.js --live` desde la raíz.

Se modifican exclusivamente las guardas de marcadores, seguimiento GIO, CSS y pruebas de distribución, diagnósticos de geocodificación y su regresión; se documentan evidencias y errata del informe anterior. El manifiesto identifica cada fuente y su SHA-256. El hash del commit local final se entrega con el resultado y se puede consultar en `git log` de esta rama; el commit es descendiente de `96a2659`.

Para desbloquear la aprobación integral hacen falta las operaciones exactas descritas en [Atlas](ATLAS_AUDIT.md) y [Mapbox](MAPBOX_AUDIT.md), sin hacer legibles los secretos existentes ni abrir red. El código queda listo para revisión local con las limitaciones indicadas. **Aquí se detiene el cierre: no se inicia GIO/Fase 3 ni se despliega.**
