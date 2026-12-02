# Revisión UX y accesibilidad de DORSEY

Fecha: **2 de diciembre de 2026**, America/Bogota. Rama `feature/dorsey-20261115`; base inspeccionada `fc0a0b5`. Se leyó completo el [informe vigente anterior](../2026-11-15/REPORT.md) y su [arquitectura](../2026-11-15/ARCHITECTURE.md). La evidencia histórica no se sustituye ni se utiliza para certificar cambios nuevos.

## Alcance y estado

Se revisaron los componentes reales de DORSEY, Feed, Cuenta, invitaciones, proyectos, sesiones y MFA. Las correcciones conservan componentes y servicios nativos; no agregan navegación ni aplicaciones por perfil. La autoridad permanece en el backend. Los datos de prueba usados por SSR no son usuarios ni registros de Atlas.

| Criterio | Estado de esta revisión | Evidencia y límite |
| --- | --- | --- |
| Nombres persistentes de campos de proyecto y zona | PASS | El test del markup SSR real falló antes de la corrección y pasó después; asocia todos los campos mediante `id`/`htmlFor` |
| Acciones de zona coherentes con el rol | PASS en SSR | Consulta sin formulario de creación; analista puede editar; eliminación disponible únicamente a administración. Las rutas nativas continúan autorizando cada operación |
| Respuestas fallidas/incompletas de sesiones y MFA | PASS en pruebas focales de los lectores usados por los componentes | HTTP 503 y DTO incompletos se rechazan; `false`, estado no disponible y lista vacía válida no se convierten en resultados inventados |
| Cancelación de lecturas del contexto o sesión anterior | PASS en pruebas focales | Los lectores propagan la misma cancelación; el componente trata como silenciosos únicamente AbortError y los códigos de cambio de contexto/sesión |
| Error visible, reintento y última respuesta válida conservada en el navegador | NOT TESTED en el momento de esta entrega parcial | Implementado en Cuenta/MFA; requiere la ejecución E2E coordinada con fallos HTTP explícitos |
| Foco tras abrir, suspender y recuperar | NOT TESTED en el momento de esta entrega parcial | Implementado sin mover el foco durante preparación, escritura de texto, guardado ordinario ni revalidación; pendiente comprobación del DOM real |
| Edición repetida del nombre del proyecto canónico | NOT TESTED en el momento de esta entrega parcial | Corrección del consumo de la respuesta PATCH implementada; debe verificarse guardar dos veces con el API real local/Atlas autorizado |
| Auditoría básica de accesibilidad en DOM vivo | NOT TESTED en el momento de esta entrega parcial | Helper entregado al recorrido de navegador; no se ejecutó otro Chrome en paralelo |
| Evaluación humana de escritorio | NOT TESTED | No se recibió evidencia de un evaluador para esta versión |
| Dispositivo móvil físico y lector de pantalla | NOT TESTED | No se sustituyen por emulación, SSR ni por el recorrido humano de otra demo |
| Consistencia frontend/backend/Atlas | NOT TESTED por esta revisión UX | La validación de Atlas corresponde al flujo independiente de certificación; no se afirma acceso ni resultado remoto |

Los estados de navegador deben actualizarse con el informe y los artefactos de la ejecución principal. `PASS` en SSR o en un lector aislado no equivale a certificación de accesibilidad completa ni de MongoDB Atlas.

## Defectos y causas corregidas

1. **Campos sin nombre asociado.** `RetailZones` mostraba etiquetas separadas sin `htmlFor` ni identificadores de control. El placeholder no reemplaza un nombre persistente. Se usan identificadores `useId` y etiquetas asociadas; el perfil de análisis tiene una agrupación nombrada.
2. **Acciones que el rol no puede ejecutar.** La herramienta secundaria de zonas mostraba creación y edición a usuarios de consulta y eliminación a analistas, aunque POST/PUT exigen analista o administrador y DELETE exige administrador. Se conservó la consulta y se limitaron sus controles de escritura, sin reducir las comprobaciones del servidor.
3. **Pérdida de continuidad del foco.** Abrir, suspender y recuperar reemplazan el botón de la acción y pueden desmontar la vista enfocada. Tras éxito intencional, abrir/recuperar enfocan la región «Contenido del entorno»; suspender enfoca «Recuperar entorno». La invalidación cancela cualquier petición de foco pendiente.
4. **Formulario que desaparecía tras renombrar un proyecto.** El PATCH devuelve campos parciales. Reemplazar con ellos todo el resultado del GET eliminaba `permissions`, estado y metadatos, retirando el formulario después del primer guardado. Ahora se fusionan los campos confirmados en el registro leído; se muestra confirmación, se impide editar durante el envío y se evita una segunda solicitud simultánea desde ese formulario. El backend sigue verificando permisos y revisión.
5. **Lecturas de seguridad sin respuesta visible.** Sesiones ignoraba HTTP no exitosos y MFA podía permanecer consultando indefinidamente. Ahora cada lector valida su resultado, muestra error/reintento y conserva la última respuesta válida. Una consulta posterior fallida no borra una confirmación de mutación ya realizada. La indisponibilidad no se presenta como lista vacía o MFA desactivado.

## Pruebas focales ejecutadas

Archivo: [dorseyAccessibilityRendering.test.mjs](../../../frontend/tests/dorseyAccessibilityRendering.test.mjs).

- Antes de modificar etiquetas: **1 FAIL**, por un campo real sin nombre asociado.
- Después de las correcciones: **6 PASS, 0 FAIL**.
- Los bundles SSR compilan los componentes reales en memoria; no usan HTML precalculado ni ejecutan escrituras de negocio.
- Se comprobó sintaxis JSX en memoria y formato del diff. No se ejecutó build ni otro navegador desde este subtrabajo.

Transcripciones sanitizadas: `evidence/ux/labels-before.txt` y `evidence/ux/focal-after.txt`. Las verificaciones globales, el build y los recorridos reales corresponden al cierre coordinado principal.

Se comprobó además el fixture mediante **HTTP loopback y rutas reales**, sin navegador: sesiones válidas, estado MFA explícito, concesión propia `read/update`, concesión profesional independiente `read`, dos PATCH parciales que restauran el nombre y mantienen el mismo proyecto y sus metadatos. La ejecución desde archivo terminó con código **0**; evidencia en `evidence/ux/fixture-http.txt`. Esto confirma el contrato del ensayo, no la interacción visual ni Atlas. Una ejecución previa por stdin completó esas comprobaciones y después falló al forzar `process.exit` por una aserción de libuv en Windows; la repetición desde archivo utilizó cierre natural.

## Recorrido de navegador preparado

`frontend/scripts/dorsey-browser.mjs` ahora guarda por defecto en `docs/dorsey/2026-12-02-certification/evidence/browser`. `DORSEY_UI_EVIDENCE_DIR` permite elegir el destino exacto dentro de `docs`; `SOI_UI_EVIDENCE_DIR` mantiene compatibilidad y añade la subcarpeta `dorsey-browser`. El harness rechaza destinos fuera de `docs`, el directorio raíz `docs` y cualquier destino dentro de la evidencia histórica del 15 de noviembre.

Se añadieron comprobaciones del DOM real tras apertura, suspensión y recuperación; auditoría básica antes de capturas; fallos HTTP 503 declarados exclusivamente en el servidor loopback para sesiones y MFA, con reintentos independientes y conservación de la última respuesta válida; y dos cambios consecutivos del nombre del proyecto que restauran el original. El fixture usa una concesión propia separada para editar; no amplía la concesión profesional de consulta. El smoke legado entrega DTO explícitos para sesiones y MFA cuando no usa su fixture específico de seguridad.

Estas comprobaciones nuevas están **preparadas, pendientes de ejecución del navegador coordinado**. `API_interception: false` indica que el navegador no intercepta respuestas: los éxitos proceden de Express y sus servicios; los fallos deliberados del servidor loopback quedan identificados separadamente en `controlled_loopback_fault_injection`.

## Auditoría DOM entregada

[dorsey-accessibility.mjs](../../../frontend/scripts/dorsey-accessibility.mjs) exporta `auditDorseyAccessibility(document, options)`, función autocontenida y serializable para CDP. Comprueba controles visibles con nombres persistentes, referencias ARIA existentes, identificadores únicos, ausencia de orden de tabulación positivo y foco fuera de elementos ocultos o inertes.

No registra valores de campos, tokens, nombres de personas, etiquetas seleccionadas ni contenido de documentos. Devuelve reglas e identificadores de controles. Estas comprobaciones acotadas complementan la evaluación humana; no implementan todo el algoritmo de nombre accesible ni una auditoría WCAG completa.

Para comprobar foco en el recorrido real:

- Tras abrir o recuperar: `document.activeElement === document.querySelector('.dorsey-materialized')`.
- Tras suspender: el elemento activo coincide con `[data-dorsey-action="recover"]`.
- Guardar, preparar o refrescar no solicitan ese cambio de foco.

Para probar recuperación de lecturas, expandir «Mis sesiones abiertas» o «Proteger mi acceso con un segundo factor». Los reintentos se llaman «Volver a consultar sesiones» y «Volver a consultar protección»; con resultado válido pasan a «Actualizar sesiones» y «Actualizar protección».

## Archivos del subtrabajo

- `frontend/src/pages/RetailZones.jsx`: nombres y permisos de controles de zonas.
- `frontend/src/App.jsx`: prop de eliminación limitada al rol administrador.
- `frontend/src/components/DorseyWorkspace.jsx`: continuidad de foco y conservación de la respuesta canónica al renombrar.
- `frontend/src/components/AccountSecurityPanel.jsx`: estados de lectura de sesiones.
- `frontend/src/components/IdentityMfaPanel.jsx`: estados de lectura de MFA.
- `frontend/scripts/dorsey-accessibility.mjs`: auditoría del DOM vivo.
- `frontend/tests/dorseyAccessibilityRendering.test.mjs`: regresiones focales.

Sin cambios en producción, publicación, despliegue, configuración externa, credenciales ni contratos de autorización del servidor.
