# Matriz definitiva del mandato de cierre

2 de diciembre de 2026. El núcleo del producto sigue correspondiendo a `9c0d1a6`; la comprobación B-02 está fijada en `4ee1e99`. Las verificaciones nuevas se distinguen de las evidencias reutilizadas. No se declara validado un requisito con documentación preparatoria solamente.

| ID | Requisito | Estado | Evidencia y bloqueo restante |
| --- | --- | --- | --- |
| **A-03** | Descubrimiento profesional | **BLOQUEADO** | [Auditoría dirigida](A03_EVIDENCE.md): 19 contratos y nueve artefactos contrastados, diez puntos revisados. Feed y ranking territorial existen; el recorrido profesional requerido no. El propietario decidió mantenerlo bloqueado sin desarrollo; el alcance A/B completo permanece obligatorio |
| **B-02** | Expediente profesional equivalente | **VALIDADO** | [Diez operaciones en Atlas](evidence/b02/atlas-final-result.json), [integración y contrato](B02_EVIDENCE.md), [27 regresiones relacionadas](evidence/b02/related-regression.json). Backend nativo, usuario profesional autorizado, modelo persistente, relogin, edición y aislamiento; datos/usuario/red propios retirados. Aceptación humana separada |
| **INF-01** | Configuración Preview | **FALLIDO** | [Configuración alojada actual](INFRASTRUCTURE_REPORT.md): protección/ámbitos/referencias Config contrastados; falta referencia productiva exigida y atestación de configuración efectiva del candidato |
| **INF-02** | Separación y custodia | **BLOQUEADO** | Nombres DB distintos y referencias de proyectos coherentes no prueban URI/Secret efectivos, custodia ni recuperación. Falta atestación del custodio; no se leyeron los Secret excluidos ni se modificaron |
| **HUM-01** | Aceptación humana | **PENDIENTE** | [Hoja de conformidad](CONFORMITY_SHEET.md): PENDIENTE DE ACEPTACIÓN FORMAL. Las quince declaraciones se conservan; faltan metadatos/evidencia de escritorio y móvil físico y conformidad expresa |
| **OPS-01** | Reversión alojada | **BLOQUEADO** | Autorización condicionada recibida. [Preflight alojado](evidence/ops/preflight-authorized.json): once condiciones, ocho metadatos validados y tres bloqueos por canario/cuentas, compatibilidad y aislamiento/custodia. Cero cambios de alias, sin reversión ejecutada. [Plan acotado](OPS01_ROLLBACK_PLAN.md) |

**DORSEY: BLOQUEADO. PREVIEW: NO LISTO. PRODUCCIÓN: NO APTA.** B-02 ya no es un bloqueo técnico bajo las operaciones concretas de este mandato. Los demás requisitos obligatorios no se sustituyen por su aprobación.
