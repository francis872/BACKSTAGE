# Aceptación de móvil físico: declaración y límite de las capturas

Informe preparado el **2 de diciembre de 2026**, America/Bogota. Fecha, teléfono, sistema operativo, navegador, versión y URL de la sesión del propietario: **SIN INFORMACIÓN DOCUMENTADA**. La fecha de este informe no se presenta como fecha de esa sesión.

**D-05: DECLARADO POR EL PROPIETARIO.** El propietario declara preliminarmente comprobadas navegación, legibilidad, interacción y accesibilidad en móvil físico. Se conserva esa declaración; no se afirma que el agente utilizó u observó un teléfono ni se asigna **ACEPTADO FORMALMENTE** sin su conformidad y evidencia vinculada.

## Evidencia existente recuperada

Se verificaron los hashes de los 45 artefactos del [índice frontend previo](../2026-12-02-final-certification/FRONTEND_EVIDENCE.json), sin diferencias. Sus capturas móviles proceden de **Chrome headless con emulación de viewport**, no de un dispositivo físico. Los metadatos técnicos registran `physical_mobile_or_GPS_certified: false` y `human_acceptance: false` en el recorrido DORSEY. Se conserva la procedencia, incluso después de recibir la declaración preliminar.

| Aspecto solicitado | Evidencia disponible y observación anterior | Estado y alcance |
| --- | --- | --- |
| Adaptación responsive | Capturas DORSEY 390×700 y 320×568; el mapa utiliza el ancho disponible. No se detecta desbordamiento horizontal en los casos probados | EVIDENCIA VERIFICADA, exclusivamente emulación |
| Navegación táctil | Controles registrados, menús y recorridos automatizados; no hay observación física del toque, gestos, teclado del sistema o mano del usuario | DECLARADO POR EL PROPIETARIO para uso físico |
| Legibilidad | A 320 px existen selectores y títulos elididos, botones en varias líneas y mayor densidad; a 390 px el formulario del Feed requiere desplazamiento vertical | EVIDENCIA VERIFICADA sobre las imágenes; comodidad física no acreditada |
| Gestión de paneles | Geometría medida sin tapar las vistas, zoom o atribución; tarjeta de proyecto inferior y de altura limitada en el viewport estrecho | EVIDENCIA VERIFICADA, no aceptación física |
| Formularios | Etiquetas persistentes y capturas de recuperación/cuenta; el ensayo declara explícitamente la ausencia de proveedor de correo | EVIDENCIA VERIFICADA para el fixture; no demuestra entrega real ni teclado móvil físico |
| Accesibilidad | Auditoría DOM acotada, foco y teclado; sin lector de pantalla físico, magnificación del sistema ni evaluación de contraste completa | EVIDENCIA VERIFICADA en su alcance técnico; D-05 físico solo declarado |
| Continuidad de sesión | Suspensión/recuperación y persistencia en navegador de ensayo; no se registró cambio de red, suspensión del teléfono o retorno desde otra aplicación | EVIDENCIA VERIFICADA para ese navegador; recorrido físico sin artefacto identificado |

Capturas de referencia: `dorsey-person-mobile-390.png`, `dorsey-person-mobile-320.png`, `dorsey-project-mobile-390.png` y `dorsey-project-mobile-320.png` en [evidence/browser](../2026-12-02-final-certification/evidence/browser/). Las mediciones del mapa fueron 390×426 y 320×280 px; muestran cuánto espacio quedaba tras los controles, no una calificación humana. El [informe visual original](../2026-12-02-final-certification/VISUAL_REVIEW.md) conserva las observaciones de inspección del agente. No se hicieron nuevos renders ni repeticiones de pruebas.

## Cierre humano pendiente de evidencia

No hay artefacto identificado de primera persona que vincule D-05 con el móvil del propietario, la versión/commit y el entorno concretos. Las capturas emuladas permanecen **EVIDENCIA VERIFICADA de emulación**; no se convierten en prueba física ni en aprobación del propietario. La documentación original sigue siendo vigente por sus hashes y su alcance, sin elevar ese alcance.

Se esperan los datos solicitados en la conversación principal: dispositivo/sistema y navegador, versión/URL/fecha del recorrido, ubicación de artefactos reales e incidencias, y confirmación formal al cierre. No se inventan user-agent, identidad, fecha, resultados ni URL. Si esos artefactos existen, se localizarán y verificarán antes de actualizar el estado; si no existen, se registrará su ausencia.

**Incidencias del recorrido físico: SIN INFORMACIÓN DOCUMENTADA.** La mayor densidad técnica de 320 px es una observación del agente en emulación, no una incidencia notificada por el propietario. La severidad de eventuales problemas físicos tampoco se presume.

**Resultado:** declaración preliminar conservada, evidencia técnica emulada localizada y verificada, aceptación física formal sin cerrar. No autoriza Preview o producción ni elimina los bloqueos profesionales A/B. Sin servicios externos, cambios de fuente, commit ni despliegue.
