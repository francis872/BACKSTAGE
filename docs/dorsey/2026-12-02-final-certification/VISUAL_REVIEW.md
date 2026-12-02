# Revisión visual técnica de la certificación final

Fecha: **2 de diciembre de 2026**, America/Bogota. Inspección visual realizada por el agente sobre las capturas nuevas del navegador, después de la nueva compilación. **No constituye aceptación humana del propietario ni observación de un móvil físico.**

Antes de renderizar se fijaron estos criterios: mapa como espacio principal disponible, paneles y controles accesibles sin solaparse, jerarquía clara entre contexto/tarea/contenido, navegación que conserve el trabajo y revisión explícita de densidad y legibilidad móvil. Se conserva la identidad visual de BACKSTAGE; no se diseñó otra interfaz.

## Capturas nuevas inspeccionadas

| Evidencia | Observación de la imagen | Estado técnico / límite |
| --- | --- | --- |
| `evidence/browser/dorsey-person-desktop.png` | Feed con título principal, formulario con etiquetas persistentes y visibilidad «Solo yo»; barra de contexto y acciones diferenciadas | VALIDADO para esta captura; no prueba comprensión humana |
| `dorsey-person-mobile-390.png` y `dorsey-person-mobile-320.png` en la misma carpeta | Menú compacto y formulario con desplazamiento vertical. A 320 px, algunas opciones de selectores se recortan y «Suspender entorno» ocupa dos líneas; el botón de publicar queda más abajo en la página | Responsive técnico VALIDADO; densidad/comprensión móvil PENDIENTE |
| `dorsey-map-desktop.png` | Cartografía real renderizada, marcador de ubicación aportada y mapa ocupando el espacio de trabajo; herramientas, vistas 2D/3D/globo, zoom y atribución diferenciados | VALIDADO para render/layout; no certifica direcciones, predios ni proveedor GPS |
| `dorsey-project-desktop.png` | Tarjeta contextual a la derecha, identificada como acceso limitado, sin formulario de edición para el colaborador de consulta; mapa principal conservado | VALIDADO para este rol y captura |
| `dorsey-project-tablet-768.png` | La tarjeta pasa a la parte inferior; las vistas y el zoom siguen separados. El selector de contexto recorta texto largo | Layout VALIDADO; lectura completa del contexto por una persona PENDIENTE |
| `dorsey-project-mobile-390.png` | Tarjeta inferior con texto desplazable y acción «Reducir» visible; no tapa las vistas ni el zoom | Layout VALIDADO; operación táctil física PENDIENTE |
| `dorsey-project-mobile-320.png` | Tarjeta de altura limitada con título elidido. Herramientas distribuidas en varias líneas. El área cartográfica restante es estrecha verticalmente | No hay solapamiento técnico detectado; comodidad y comprensión PENDIENTE en teléfono físico |
| `evidence/native/account-security-ui/login-desktop.png` | Acceso con fondo neutro, título y campos claros; la captura tiene el tamaño predeterminado del navegador, no se infiere un ancho de 1440 px de su nombre | Inspección de imagen VALIDADA; aceptación del formulario PENDIENTE |
| `evidence/native/account-security-ui/recovery-mobile.png` | Se explica que falta el correo, sin fingir entrega; campo, acción y retorno al inicio visibles | Mensaje técnico VALIDADO; entrega de correo BLOQUEADA por proveedor no configurado en el fixture |
| `evidence/native/origin-ui/explorer-320.png` | Ensayo con WebGL deshabilitado expresamente: mensaje local de aceleración gráfica y panel de capas operativo. El panel puede cubrir parte del mensaje mientras permanece abierto | No se usa como prueba de mapa renderizado. La continuidad de navegación se verifica separadamente |

## Proporciones y accesibilidad

Las mediciones del DOM nuevo de DORSEY registran mapa de **1264×757 px** en el escritorio personal, **1264×818 px** en proyecto de escritorio, **768×734 px** en tablet, **390×426 px** y **320×280 px** en los móviles emulados. Ocupa todo el ancho disponible después de navegación; en 320×568 el encabezado y las herramientas reducen el espacio útil visible. No se convierte ese resultado en aprobación de usabilidad.

En las cinco capturas cartográficas DORSEY no se detectaron superposiciones entre tarjeta, herramientas, vistas, navegación o atribución, ni controles esenciales fuera del viewport. Las **13 auditorías acotadas del DOM vivo** terminaron sin hallazgos en nombres persistentes, referencias ARIA, identificadores, tabulación positiva y foco oculto/inerto. Las acciones intencionales abrir/suspender/recuperar tienen destinos de foco comprobados; escribir conserva el foco.

Estas comprobaciones no miden contraste conforme a WCAG, comprensión de etiquetas, manejo con lector de pantalla ni precisión táctil. Esos criterios siguen **PENDIENTES**. Las capturas y la automatización no representan una persona que haya aprobado el producto.

## Decisión de revisión

**Geometría y continuidad técnica verificadas en el alcance automatizado. Aceptación visual y funcional humana PENDIENTE en escritorio y móvil físico.** La densidad a 320 px, el texto elidido de selectores/tarjeta y el contraste percibido del mapa oscuro deben incluirse en la revisión del propietario. No se introducen rediseños durante esta certificación.
