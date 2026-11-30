# Revisión visual y funcional

Revisión del 29 de noviembre de 2026. Capturas de Chrome local con software WebGL, interfaz compilada y cartografía pública real. Los nombres y registros de negocio son fixtures identificados de ensayo. No se utilizan imágenes para sustituir componentes operativos.

Antes de capturar y revisar se evaluaron jerarquía, proporciones, densidad, navegación y coherencia con BACKSTAGE. Se conserva la identidad visual y los cuatro destinos existentes; no se crean interfaces por profesión.

| Hallazgo observado | Corrección implementada | Evidencia final |
| --- | --- | --- |
| Un aviso de preferencias seguía pidiendo abrir un entorno ya abierto y consumía el alto móvil | Retirar el aviso al adoptar el mundo; acciones móviles en dos columnas de al menos 44 px | [Feed 320×568](evidence/browser/dorsey-person-mobile-320.png), [Feed escritorio](evidence/browser/dorsey-person-desktop.png) |
| El nombre de un proyecto revocado permanecía en selector y cabecera | Retirar componentes, contexto, borradores, referencias, etiquetas y URL privada; preparar de nuevo solo por acción del usuario | E2E `11_grant_revocation...`, sin excepciones globales |
| El proyecto externo abría el mapa sin usar su ubicación canónica | Leer el proyecto autorizado y utilizar su territorio solo cuando no hay cámara/selección propia recuperada | [Proyecto escritorio](evidence/browser/dorsey-project-desktop.png); comprobación de centro cerca de las coordenadas aportadas de Quibdó |
| Tarjeta y controles 2D/3D/globo coincidían en móvil; la tarjeta tapaba zoom y brújula en escritorio | Tarjeta lateral con separación de navegación y panel inferior reducible en móvil; controles siguen la altura real de herramientas | [Proyecto 390×700](evidence/browser/dorsey-project-mobile-390.png), [tablet 768×960](evidence/browser/dorsey-project-tablet-768.png) |
| Nota extensa podía cubrir atribución y ocupar parte importante del mapa | Detalle compacto «Selección y mediciones», expandible; deja libre la atribución | [Mapa personal](evidence/browser/dorsey-map-desktop.png) |
| Cambiar la altura móvil podía dejar obsoleta la posición calculada de herramientas | Medición agrupada por frame, observación de tamaño y respuesta a resize de ventana/viewport; limpieza al desmontar | Explorador nativo: siete tamaños comprobados, incluyendo 320×568 y 390×700 |
| Cabecera larga del proyecto se cortaba verticalmente en 320 px | Una línea con elipsis visual; el texto completo permanece en el árbol accesible y en el contexto de la cabecera | [Proyecto 320×568](evidence/browser/dorsey-project-mobile-320.png); aserción de cabecera dentro de la tarjeta |
| El espacio personal no podía llegar a invitaciones a través de una tarea de administración | Cuenta reutiliza el formulario Identity, con apertura/aceptación explícitas y guard booleano sin persistir el token | E2E `12_personal_identity_accepts_native_invitation...` |

Las cinco capturas de mapa comprueban: mapa renderizado, ancho principal disponible, alto mínimo de 250 px, controles dentro del viewport, ausencia de solapamientos entre vistas, zoom, herramientas, tarjeta y atribución. El informe guarda las medidas reales. En 320×568 el mapa dispone aproximadamente de 280 px de alto y la tarjeta es compacta/reducible; no se promete la misma densidad de información que en escritorio.

Las capturas previas y los intentos fallidos se conservan en `evidence/iterations/`. Una indisponibilidad de OpenFreeMap produjo un mapa vacío y una captura rechazada; esa imagen no se presenta como resultado aprobado. El mapa mostró su mensaje de indisponibilidad y el resto de los controles siguió disponible.

La aceptación humana sin ayuda, el móvil físico y una evaluación completa con lector de pantalla permanecen pendientes. El usuario aceptó previamente otra demo de escritorio; ese resultado no se traslada a DORSEY.
