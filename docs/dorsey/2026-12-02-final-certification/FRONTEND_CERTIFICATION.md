# Certificación final del frontend DORSEY

Fecha: **2 de diciembre de 2026**, America/Bogota. Rama `feature/dorsey-20261115`; HEAD al comenzar `b6c522d801a769689f38717980a43416149ceae2`, implementación anterior `9c0d1a60ab613678baab5641898100a64cb85142`. El árbol estaba limpio al iniciar. Se leyó el mandato final completo y el [informe anterior](../2026-12-02-certification/REPORT.md).

La comprobación de los **148 archivos** del índice anterior encontró cero faltantes y cero diferencias SHA-256 antes de comenzar; [evidencia nueva](evidence/frontend/prior-hashes.json). Los resultados históricos se conservan y no se trasladan como aprobaciones nuevas. En este incremento solo se modificó el harness señalado más adelante; no hubo cambios en componentes, servicios, dependencias ni configuración alojada.

## Ejecución nueva

| Verificación | Estado | Evidencia y alcance |
| --- | --- | --- |
| Regresión frontend | VALIDADO | `evidence/frontend/test.txt`, `test-execution.json`: **100 PASS, 0 FAIL, 0 omitidas**, código 0 |
| Compilación frontend | VALIDADO | `build.txt`, `build-execution.json`: nueva ejecución `npm run build`, código 0, sin señal ni error del ejecutor |
| DORSEY con Express, políticas, compositor y Hebra reales | VALIDADO | `evidence/browser/dorsey-browser.json`, `dorsey-execution.json`: **15 comprobaciones**, código 0; almacenamiento Mongo aislado declarado, sin Atlas |
| Navegación, cuenta, comparador e identidad nativos | VALIDADO | `evidence/native/native.txt`, `native-execution.json`: **46 comprobaciones**, código 0, después de corregir sincronización del harness |
| Explorador nativo | VALIDADO | `evidence/native/explorer/explorer-phase2-browser.json`, `explorer-execution.json`: **19 comprobaciones**, código 0; siete viewports, mapa WebGL real y fixtures de aplicación/DEM declarados |
| Accesibilidad técnica acotada y responsive DORSEY | VALIDADO | 13 auditorías de DOM vivo sin hallazgos, teclado/foco, capturas de escritorio, tablet y móvil emulado; no acredita WCAG completa |
| Inspección visual del agente | VALIDADO con límites | [Revisión de imágenes nuevas](VISUAL_REVIEW.md): geometría comprobada, mayor densidad y elisión de texto a 320 px |
| Aceptación del propietario en escritorio | PENDIENTE | No se observó una nueva sesión humana de esta versión |
| Aceptación en dispositivo móvil físico | PENDIENTE | Emulación y screenshots no la sustituyen |
| Atlas, seguridad alojada, correo real y rollback del proveedor | NO APLICA a este subtrabajo | No se accedió a Atlas, Vercel ni almacenes externos. El informe principal debe resolver esos criterios por separado |

Todas las ejecuciones usan `spawnSync` de Node, conservan stdout/stderr en UTF-8 sin BOM y registran el código de salida real, señal, fechas y comando. El build mantiene avisos de módulos importados estática y dinámicamente y chunks mayores de 500 kB; no se cambió el umbral ni se ocultaron. La regresión mantiene la advertencia previa de detección automática de módulos `.js`.

El total nuevo del navegador es **80 comprobaciones aprobadas**: 15 DORSEY, 21 navegación, 13 seguridad de cuenta, 5 comparador, 7 continuidad de identidad y 19 Explorador. Los navegadores se ejecutaron secuencialmente, una vez cerrado el backend independiente. DORSEY registró 184 respuestas locales (p50 3 ms, p95 19 ms), 13 auditorías DOM sin hallazgos y respuestas de cartografía pública HTTP 200; no son medidas de Vercel, Atlas ni capacidad productiva.

## Escenarios A–E: lo que está operativo

| Escenario del mandato | Comprobación nueva / fuente real | Estado y límite |
| --- | --- | --- |
| A — Persona sin organización | DORSEY `01`–`04` y `08`; identidad nativa: Feed personal y cuenta sin consultas privadas de organización, borrador cifrado, recuperación y mapa personal | **VALIDADO para el flujo existente; PENDIENTE el escenario completo.** Buscar apoyo usa publicaciones del Feed. No existe directorio profesional verificado ni gestión acreditada de oportunidades profesionales personales |
| B — Profesional | DORSEY `05`, `10`, `11`: profesión libre, proyecto canónico mediante concesión explícita, solo lectura para externo y retirada del acceso al revocar | **VALIDADO para el acceso existente; PENDIENTE oportunidades profesionales.** No se equipara una declaración de profesión a verificación, membresía o derecho de edición |
| C — Organización | DORSEY `09`, `09a`, `12` y recorridos nativos: borradores de proyectos/activos, dos cambios de nombre canónico, invitación explícita, permisos de administración de la organización y consulta externa limitada | **VALIDADO en automatización local.** Ausencia de privilegio global se acredita junto con las pruebas backend independientes; aceptación humana PENDIENTE |
| D — Cambio de contexto de una identidad | Perfil declarado sin concesión de permisos, personal→organización por invitación con la misma identidad; recuperación de borradores y retiro por revocación; identidad nativa confirma continuidad | **VALIDADO en los recorridos ejecutados.** No se ejecutó una sesión humana que alternara repetidamente los tres contextos; ese criterio sigue PENDIENTE |
| E — Necesidad/profesión nueva | DORSEY `05`: «Restaurador de ecosistemas» se compone con capacidades registradas, sin membresía nueva ni dashboard dedicado; manifiestos consumidos desde el backend real | **VALIDADO en el catálogo existente.** No genera código ni capacidades inexistentes; necesidades fuera del catálogo pueden no tener solución |

La fuente del alcance es `backend/infrastructure/dorseyCatalog.js`: siete componentes registrados, tareas `find-professionals`/`offer-services` que remiten al Feed y limitaciones explícitas. Las oportunidades territoriales existentes en `GeoInsights` y estudios de inversión no equivalen a un flujo personal de oportunidades profesionales. No se borran ni se declaran inexistentes esas otras capacidades; tampoco se presentan como aceptación de A/B. No se desarrollaron funcionalidades nuevas para completar artificialmente estos escenarios.

## Incidente del ensayo nativo y corrección puntual

Se conservaron **dos ejecuciones fallidas** en `evidence/native/native-attempt-01*` y `native-attempt-02*`. Ambas completaron 15 comprobaciones y fallaron al buscar el menú de herramientas después de recargar; la espera previa solo exigía que la vista «Globo» estuviera restaurada. La consulta DOM del control devolvió ausencia. No se observaron excepciones del runtime como causa en esos registros.

Se corrigió únicamente `frontend/scripts/origin-browser-scenarios.mjs`: antes de usar una herramienta comprueba el control real visible con la función de espera acotada ya existente. No amplía timeout, añade un bucle ilimitado, elimina aserciones, inventa respuestas ni suprime errores. Conserva diagnóstico si encuentra el menú ausente. En la ejecución verde el menú ya estaba disponible cuando se sondeó, de modo que no se atribuye una duración de espera no observada ni una causa interna más precisa. El recorrido afectado y los demás nativos se completaron después, con 46 comprobaciones y código 0.

El contraste entre las dos ejecuciones rojas conservadas y la nueva ejecución verde sirve como regresión del harness sobre el navegador real. El componente de producción permanece igual; no se rehízo el build por una modificación de un script de ensayo que no entra en el bundle.

## Reproducción y preservación

Desde `frontend`: `npm test` y `npm run build`. Para DORSEY: definir `DORSEY_UI_EVIDENCE_DIR` al destino autorizado nuevo dentro de `docs` y ejecutar `node frontend/scripts/dorsey-browser.mjs` desde la raíz. Para nativos: definir `SOI_UI_EVIDENCE_DIR` al destino nuevo y ejecutar secuencialmente `node frontend/scripts/core-browser-regression.mjs` y `node frontend/scripts/soi-browser-smoke.mjs --explorer-phase2`. No lanzar navegadores en paralelo. Los escenarios nativos declaran sus fixtures de API; los del Explorador distinguen cartografía pública real de API/DEM de ensayo.

La carpeta de esta ejecución es `docs/dorsey/2026-12-02-final-certification/evidence/{frontend,browser,native}`. Los informes de noviembre y de la certificación anterior se conservan sin modificaciones. No hubo commit, push, merge, despliegue, modificación de reglas de red, acceso a producción ni datos reales desde este subtrabajo.

**Conclusión del frontend:** automatización del alcance existente VALIDADA; aceptación humana y móvil físico PENDIENTES, y escenarios A/B completos PENDIENTES por el alcance funcional indicado. Esta conclusión no autoriza Preview ni producción.
