# Aceptación humana y trazabilidad de DORSEY

**2 de diciembre de 2026, America/Bogota.** Rama `feature/dorsey-20261115`; HEAD al comenzar `b8fccf00fb2c51f0b71d18210d727c426b2ddde7`, árbol limpio. Runtime identificado `9c0d1a6`; corrección previa del harness `2dd6ef0`. Esta entrega es documental: no modifica producto ni ejecuta suites, renderizados, consultas alojadas o reversión.

## Declaración y alcance confirmados

Se registra la declaración preliminar del propietario sobre **A-01…A-05, B-01…B-05 y D-01…D-05**. Su procedencia y SHA-256 están en [owner-declaration.json](evidence/owner-declaration.json), vinculados al mandato adjunto `4bda9d58-620e-4039-9fe8-578d80e35f6b`.

El propietario decidió expresamente que el primer Preview incluya **A/B completos**. Esa decisión de alcance está confirmada; no se propone una versión profesional reducida. Es distinta de la aceptación formal de resultados: el mismo mandato califica las 15 comprobaciones como preliminares.

La versión/URL, entorno, fechas de ejecución, dispositivos/navegadores, artefactos e incidencias de la sesión del propietario no fueron aportados en ese mandato. Se solicitaron mediante dos preguntas en la conversación. Los valores permanecen sin atribuir mientras se esperan sus datos. **La fecha de esta revisión no es una fecha de ejecución humana.**

## Contraste de evidencias

Se examinaron los [informes anteriores](../2026-12-02-certification/REPORT.md) y [final de certificación](../2026-12-02-final-certification/REPORT.md), contrastando sus artefactos y hashes. El manifiesto final conserva **75/75 coincidencias** al inicio. Del inventario anterior coinciden 147/148: la única diferencia es el índice compartido `READINESS_REPORT.md`, actualizado en el cierre posterior y registrado en su manifiesto. No se presenta esa evolución documental como una alteración del runtime ni se modifica el inventario histórico.

Los registros existentes documentan 630 pruebas backend, 100 frontend, 80 comprobaciones de navegador, 25 verificaciones reales sobre una base Atlas efímera y ocho comprobaciones locales de compatibilidad de reversión. **No son ejecuciones nuevas de esta revisión.** Se conservan fechas, commits y entornos originales. Los 45 artefactos del índice frontend y las referencias administrativas/de reversión fueron cotejados; los hashes prueban integridad del archivo, no identidad del evaluador ni aceptación formal.

La [matriz completa](ACCEPTANCE_MATRIX.json) tiene los 15 campos solicitados para cada criterio; su [vista resumida](ACCEPTANCE_MATRIX.md) muestra:

| Estado de trazabilidad | Cantidad | Alcance |
| --- | --- | --- |
| EVIDENCIA VERIFICADA | 12 | Respaldo técnico de capacidades existentes; aceptación humana separada |
| BLOQUEADO | 2 | A-03 y B-02: alcance completo todavía no acreditado |
| DECLARADO POR EL PROPIETARIO | 1 | D-05 físico: declaración conservada, sin artefacto físico identificado |
| ACEPTADO FORMALMENTE | Ningún registro marcado | No se recibió conformidad formal adicional de cierre |

Todos los registros conservan además la declaración preliminar del propietario. El estado técnico no la reemplaza ni le atribuye observaciones que no proporcionó. El [índice de evidencias](EVIDENCE_INDEX.json) identifica rutas, SHA-256, fechas, commits, entornos y comprobaciones asociadas.

## Escenarios A/B y experiencia transversal

- **A:** se verifican cuenta personal sin organización, perfil sin privilegios implícitos, permisos de proyectos y continuidad. A-03 deriva a Feed en el catálogo; las pruebas y contratos existentes no acreditan el descubrimiento profesional/personal completo requerido. El ranking territorial organizacional no se presenta como su sustituto. Se registra el bloqueo y no se desarrolla esa capacidad.
- **B:** existen herramientas y proyectos canónicos persistentes, colaboración autorizada, separación de permisos y recuperación. B-02 reconoce creación/recuperación del proyecto y dos ediciones verificadas: no se describe como una demo sin backend. Falta identificar un contrato/recorrido que cierre el expediente profesional completo exigido. Tampoco se confunden estimaciones exploratorias con avalúos certificados.
- **DORSEY:** el registro de navegador contiene 43 manifiestos compuestos por Express/compositor reales y siete selecciones distintas de capacidades consumidas por la interfaz. Las pruebas verifican aritmética, elegibilidad, dependencias, presupuestos, determinismo, activación, precarga e invalidación. No se utilizan tres dashboards estáticos como prueba de composición. El almacenamiento de esos recorridos locales es el adaptador aislado declarado.

El respaldo por criterio está en [technical-ab.json](evidence/technical-ab.json) y [visual-traceability.json](evidence/visual-traceability.json). La revisión se detiene en los bloqueos de A-03/B-02 sin excluirlos del alcance confirmado.

## Escritorio, móvil e incidencias

Los informes de [escritorio](DESKTOP_REPORT.md) y [móvil físico](PHYSICAL_MOBILE_REPORT.md) distinguen inspección técnica, declaración preliminar y conformidad humana. Las capturas móviles existentes son emulación de viewport; no se convierten en evidencia de uso físico. No se afirma que el propietario no utilizó un teléfono: su declaración se conserva y falta vincularla a sus artefactos y contexto.

**Registro de incidencias del propietario: SIN INFORMACIÓN DOCUMENTADA.** No equivale a cero incidencias. El [registro consolidado](INCIDENTS.json) y su [resumen](INCIDENTS.md) separan hallazgos técnicos, brechas de evidencia y el incidente anterior corregido del harness. Incluyen severidad, pasos, esperado/observado, impacto, evidencia, estado y regresión; no los atribuyen al propietario.

## Seguridad alojada y reversión

El [informe de custodia](HOSTED_CUSTODY_REPORT.md) conserva los hechos observados en la auditoría anterior: staging protegido, ámbitos Preview, principal Atlas limitado y red restringida. Faltan la referencia productiva exigida, acreditar valores/separación/custodia y configuración efectiva. Se registra **INCIDENCIA ABIERTA/BLOQUEADO**, sin inventar huellas ni modificar credenciales.

La [reversión](ROLLBACK_REPORT.md) reutiliza las ocho comprobaciones locales y distingue los alias activos `ce18b6d`, los Preview inmutables históricamente asociados a `1f84b78` y el candidato local `9c0d1a6`, sin atribuirle un despliegue. **Reversión alojada: BLOQUEADO POR AUTORIZACIÓN.** No existe autorización específica ni se ejecutó una conmutación. La compatibilidad local no se presenta como rollback alojado.

## Cierre de esta revisión

[Preparación actualizada](READINESS_MATRIX.md) y [decisiones finales](CERTIFICATION_DECISION.md): **DORSEY BLOQUEADO; PREVIEW NO LISTO; PRODUCCIÓN NO APTA**.

Para revisar un cierre formal se necesitan los datos y artefactos solicitados del propietario —pueden incluir un informe suyo con contexto y resultados, no necesariamente vídeo—, resolver la trazabilidad completa de A-03/B-02, acreditar los controles alojados y disponer de autorización y resultado de reversión alojada. La conformidad final debe referirse al alcance, versión y evidencias concretos; no se presupone del mandato preliminar.

Se entregan la matriz, índices, incidencias y los diez documentos/resultados solicitados. [FILES_AND_HASHES.json](FILES_AND_HASHES.json) identifica los archivos de esta entrega. No se amplía desarrollo, no se repiten pruebas para aumentar cifras y no se realiza push, merge, despliegue ni modificación de producción. La revisión se detiene con los bloqueos documentados.
