# Aceptación de escritorio: declaración y evidencia disponible

Informe preparado el **2 de diciembre de 2026**, America/Bogota. Fecha de la sesión humana: **SIN INFORMACIÓN DOCUMENTADA**. HEAD consultado: `b8fccf00fb2c51f0b71d18210d727c426b2ddde7`, rama `feature/dorsey-20261115`; árbol limpio al comenzar esta revisión documental.

**Estado de aceptación humana: DECLARADO POR EL PROPIETARIO.** El mandato informa quince criterios comprobados preliminarmente; no expresa una aceptación formal respaldada por una sesión identificada. No se asigna **ACEPTADO FORMALMENTE** a ninguno de los criterios mediante este informe.

## Procedencia y alcance

Se leyeron los informes [anterior](../2026-12-02-certification/REPORT.md) y [final](../2026-12-02-final-certification/REPORT.md), la [certificación frontend](../2026-12-02-final-certification/FRONTEND_CERTIFICATION.md) y la [inspección visual técnica](../2026-12-02-final-certification/VISUAL_REVIEW.md). Los **45 artefactos** del [índice frontend](../2026-12-02-final-certification/FRONTEND_EVIDENCE.json), más el hash del harness que identifica, coinciden con sus registros SHA-256. El [índice de esta revisión](evidence/visual-traceability.json) conserva la verificación y las referencias por criterio.

La ejecución técnica corresponde al runtime `9c0d1a6`, con ajuste del harness fijado en `2dd6ef0` y cierre documental `b8fccf0`. Sus registros contienen 100 pruebas frontend, 80 comprobaciones de navegador y 13 auditorías DOM acotadas. **No se volvieron a ejecutar esas pruebas ni se generaron capturas nuevas.** Los códigos, fechas y entornos de esos ensayos siguen siendo los originales; no se atribuyen al propietario.

## Experiencia de escritorio

| Aspecto | Estado de la evidencia técnica | Respaldo y límite |
| --- | --- | --- |
| Navegación y composición | EVIDENCIA VERIFICADA | DORSEY consume manifiestos reales y tareas registradas; los recorridos nativos conservan Feed/Cuenta/Organización/Explorador. No equivale a haber observado al propietario navegar |
| Jerarquía visual | EVIDENCIA VERIFICADA | Captura `dorsey-person-desktop.png`: contexto/tarea, título del Feed, etiquetas y visibilidad «Solo yo» diferenciados. No se midió comprensión humana |
| Paneles y mapa principal | EVIDENCIA VERIFICADA | `dorsey-map-desktop.png` y `dorsey-project-desktop.png`, mediciones DOM sin solapamientos de controles en los casos probados; tarjeta limitada al proyecto autorizado |
| Interacción y recuperación | EVIDENCIA VERIFICADA | DORSEY `02`/`02a`/`04`/`09`/`09a`: apertura intencional, foco, suspensión, reintento, recuperación y dos cambios sobre el proyecto canónico |
| Accesibilidad técnica | EVIDENCIA VERIFICADA | Nombres de controles, referencias ARIA, teclado y foco en 13 puntos; no es evaluación WCAG completa, lector de pantalla ni aceptación humana |
| Escenarios profesionales A/B completos | BLOQUEADO | El catálogo remite descubrimiento profesional al Feed; el respaldo técnico no demuestra un directorio profesional completo ni un expediente profesional nativo. Un proyecto canónico o ranking territorial no cierra esos requisitos |
| Aceptación personal de D-04 y del recorrido completo | DECLARADO POR EL PROPIETARIO | La declaración preliminar existe; faltan los datos de su sesión, artefactos identificables y conformidad formal del alcance |

Las capturas citadas están en [evidence/browser de la certificación final](../2026-12-02-final-certification/evidence/browser/). La imagen de acceso llamada `login-desktop.png` utiliza el tamaño predeterminado del navegador; su nombre no demuestra un dispositivo o resolución del propietario.

## Información humana que falta

No se han proporcionado versión/commit utilizado por el propietario, URL o entorno de esa revisión, fecha de ejecución, equipo/sistema, navegador ni sus versiones, rutas de capturas/vídeo/trazas, pasos observados ni conformidad formal. El responsable de la declaración es el propietario; no se añade un nombre o identidad de evaluador que no haya comunicado. Las preguntas necesarias ya están abiertas en la conversación principal; no se duplican aquí.

**Incidencias de la sesión del propietario: SIN INFORMACIÓN DOCUMENTADA.** Esto no significa cero incidencias. Se conserva por separado el incidente técnico anterior de sincronización del harness, con dos fallos y ejecución posterior aprobada; tampoco se atribuye al propietario.

Para cerrar **ACEPTADO FORMALMENTE** se debe vincular la sesión humana a la versión/entorno, a evidencias reales y al alcance profesional obligatorio, registrar incidencias y recibir la conformidad expresa del propietario. La declaración preliminar no elimina los bloqueos funcionales de A/B ni las verificaciones alojadas pendientes. Sin nuevas funciones, pruebas redundantes, commit, publicación o despliegue en esta revisión.
