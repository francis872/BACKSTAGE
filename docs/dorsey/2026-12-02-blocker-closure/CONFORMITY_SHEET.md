# Hoja de conformidad del propietario

**PENDIENTE DE ACEPTACIÓN FORMAL.** Preparada el 2 de diciembre de 2026. No está firmada ni aprobada por el agente. Las quince declaraciones preliminares se conservan; no equivalen a las casillas de conformidad de esta hoja.

La [versión estructurada](CONFORMITY_SHEET.json) conserva referencias y SHA-256 de la [matriz anterior](../2026-12-02-human-acceptance/ACCEPTANCE_MATRIX.json). La tabla incorpora la actualización técnica B-02 de esta revisión y conserva los demás antecedentes; ninguna celda equivale a aceptación humana. Runtime de referencia: `9c0d1a6`; harness: `2dd6ef0`; HEAD documental inicial: `2551b4c`. **La versión realmente utilizada por el propietario no está informada.**

## Datos de las sesiones, por completar

| Dato | Escritorio | Móvil físico |
| --- | --- | --- |
| Versión o commit utilizado | Sin informar | Sin informar |
| Entorno y URL | Sin informar | Sin informar |
| Fecha real del recorrido | Sin informar | Sin informar |
| Equipo/dispositivo y sistema | Sin informar | Sin informar |
| Navegador y versión | Sin informar | Sin informar |
| Evidencias (ruta o referencia) | Sin informar | Sin informar |
| Incidencias observadas | SIN INFORMACIÓN DOCUMENTADA | SIN INFORMACIÓN DOCUMENTADA |
| Responsable/observador | Sin informar | Sin informar |

No reemplazar móvil físico por emulación ni completar datos usando las fechas/dispositivos de los ensayos automatizados. Identificar las incidencias no comunicadas como falta de información, no como cero incidencias.

## Quince criterios de conformidad

En cada sesión y criterio, el propietario podrá indicar «Conforme», «No conforme» o «Requiere comprobación», con la referencia concreta de evidencia y las incidencias. Ninguna opción está seleccionada.

| ID | Criterio | Evidencia técnica anterior | Conformidad escritorio | Conformidad móvil físico |
| --- | --- | --- | --- | --- |
| A-01 | Acceso al Feed sin crear organización. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| A-02 | Activación del perfil profesional sin elevación de privilegios. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| A-03 | Descubrimiento de oportunidades y profesionales. | BLOQUEADO | Sin completar | Sin completar |
| A-04 | Acceso a proyectos y recursos autorizados. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| A-05 | Persistencia de datos y navegación entre contextos. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| B-01 | Acceso a herramientas especializadas implementadas. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| B-02 | Creación o gestión de un expediente profesional. | VALIDADO: diez operaciones en Atlas | Sin completar | Sin completar |
| B-03 | Colaboración con usuarios y organizaciones. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| B-04 | Separación entre permisos profesionales y administrativos. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| B-05 | Recuperación del trabajo sin pérdida de información. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| D-01 | Composición dinámica real desde el backend. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| D-02 | Activación intencional y precarga sin efectos de negocio. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| D-03 | Cambio de contexto sin filtración de información. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| D-04 | Interfaz de escritorio sin solapamientos ni navegación duplicada. | EVIDENCIA VERIFICADA | Sin completar | Sin completar |
| D-05 | Móvil físico: navegación, legibilidad, interacción y accesibilidad. | DECLARADO POR EL PROPIETARIO | Sin completar | Sin completar |

La conformidad debe cubrir el alcance A/B completo. A-03 continúa [bloqueado en la revisión dirigida](A03_EVIDENCE.md); no se sustituye por Feed o por rankings territoriales. B-02 se resuelve con su contrato y recorrido específicos; la persistencia genérica de un proyecto no se convierte automáticamente en aceptación profesional. Los demás resultados técnicos pueden reutilizarse cuando su versión e integridad coincidan. No se pide repetir toda la batería: repetir solo los puntos afectados o sin evidencia suficiente.

## Conformidad expresa, sin completar

- Nombre o alias del propietario: ____________________.
- Versión/commit y entorno aceptados: ____________________.
- Referencias de las sesiones de escritorio y móvil físico: ____________________.
- Decisión sobre los quince criterios: ____________________.
- Incidencias abiertas, excepciones y puntos por repetir: ____________________.
- Confirmación del alcance profesional A/B completo: ____________________.
- Fecha y referencia del mensaje de conformidad expresa: ____________________.

Texto orientativo para cuando existan evidencias suficientes: «He revisado la versión ___ en el entorno ___, en escritorio ___ y móvil físico ___. Mi decisión sobre los quince criterios es ___, según las evidencias ___ y las incidencias ___. Confirmo el alcance profesional A/B indicado ___». Es un formulario vacío; no es una declaración emitida por el propietario.

La aceptación humana no modifica por sí sola los bloqueos técnicos ni la matriz de infraestructura. **Esta hoja no autoriza desplegar, publicar, ejecutar rollback alojado ni modificar producción.** La solicitud concreta ya se presentó en `call_bfd2cdd6ef2148ebb18edb6a481a56cb`; la respuesta «hazlo» no aportó decisiones por criterio ni metadatos de las sesiones, por lo que se conserva pendiente y sin firma. La autorización condicionada de OPS-01 se registra separadamente en su plan.

Actualización B-02: [resultado real y limpieza](evidence/b02/atlas-final-result.json), verificador `4ee1e99ceb48bff0667ac78e5c3a882cf016ca1f`. La exigencia de A/B completos está confirmada; la conformidad con su ejecución permanece por completar.
