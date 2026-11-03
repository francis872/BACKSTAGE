# Decisiones de Fase 2

Trabajo iniciado el 2 de noviembre y validado el 3 de noviembre de 2026. Base `a1aca2c`. El Explorador existente usa MapLibre y cartografía OpenFreeMap/DEM Terrarium; Mapbox es un proveedor geográfico separado. No se sustituyó el motor ni se cambiaron fuentes de elevación.

## Un solo propietario de los paneles

`ExplorerWorkspace` aloja `ExplorerPanelsProvider`, el mapa, el menú y los paneles. La política en `lib/explorerPanels.mjs` admite un panel principal visible. Buscar, capas, terreno, selección, datos oficiales, proyectos, activos, comparación, rutas, Airheart y fuentes guardadas se excluyen entre sí visualmente. La cámara, selección y resultados cartográficos pueden coexistir con ese panel. El catálogo y la lista compacta de minimizadas son desplegables de elección, no otros espacios de trabajo; al abrir uno se cierra el otro.

Cambiar de herramienta minimiza la anterior. Su propietario React permanece montado, conservando los borradores en memoria. Un panel que nunca se abrió no monta su contenido; uno cerrado explícitamente desmonta su propietario. Las herramientas que ya disponían de almacenamiento propio siguen conservando su política existente; cerrar un panel no elimina registros ni borra esos almacenes. El aviso de edición ofrece minimizar para conservar el panel completo. La recarga y el cierre del navegador conservan las advertencias nativas; no se promete persistencia de todos los borradores tras reiniciar la aplicación.

`hidden`, `inert` y `display:none` impiden que el contenido minimizado intercepte clics, foco o navegación del mapa. Los modos de selección se activan mediante la visibilidad del propietario, no por conservar un formulario oculto. Identity y el cambio de organización siguen controlando la pertenencia al espacio: el contenedor por usuario/organización se desmonta al cambiar, sin reutilizar borradores de otra organización.

## Navegación y dimensiones

Los destinos siguen siendo Explorador Territorial, Feed, Cuenta y Organización. El control de pliegue está fuera de esos cuatro botones. Conserva el panel móvil accesible existente y una preferencia de anchura del navegador sin datos sensibles.

El mapa mantiene el lienzo completo mientras las herramientas se superponen de forma acotada. El gestor mide el alto real de la barra de herramientas para colocar los controles siguientes; no presupone una sola línea de texto a 320 px. MapLibre observa su contenedor y el espacio disponible y recalcula dimensiones en el siguiente frame, incluyendo resize y fullscreen. No se crea otro mapa al abrir herramientas, plegar navegación o cambiar de vista.

El zoom/rotación se ubica a la derecha, fuera del panel principal; escala y atribuciones conservan su acceso. La atribución compacta se inicia plegada y puede abrirse mediante su control nativo. Fuentes y licencias permanecen disponibles.

## Búsqueda, dispositivo y meteorología

La búsqueda conserva la dirección escrita y requiere seleccionar el resultado. Cancela consultas obsoletas y admite teclado en las sugerencias. Una respuesta sin coordenadas válidas se rechaza sin reemplazar el territorio. La disponibilidad de autocompletado depende del proveedor autorizado y sus derechos de almacenamiento; no se habilita Nominatim para consultas predictivas.

`DeviceLocationButton` solicita una posición puntual mediante el navegador, con permiso del usuario, y no abre búsqueda. Los callbacks tardíos se invalidan al cancelar o desmontar. No es un proveedor de seguimiento de vehículos ni una fuente GPS continua.

Airheart reutiliza el servicio meteorológico y muestra proveedor, hora válida y hora de consulta; conserva valores ausentes como ausentes. Se activa bajo demanda. Se añadió la opción compatible `weather=false` a `/spatial/live-context` para que la cartografía no consulte clima implícitamente. La opción omitida conserva el comportamiento anterior. Autenticación y aislamiento del endpoint permanecen iguales y la nueva opción se valida en el controlador.

## Geometría y terreno

Se reutilizan las validaciones y el círculo geodésico de `shared/territorialStudy.mjs`. El editor conserva puntos, líneas, polígonos y círculos; exige cerrar/terminar las geometrías, calcula mediante el servicio existente y no publica un polígono inválido. Los vértices se editan seleccionando cuál ajustar y marcando su posición nueva en el mapa; la alternativa por coordenadas se mantiene en un detalle avanzado accesible por teclado. No se ofrece arrastre de vértices en esta entrega. El mapa mantiene sus gestos nativos de desplazamiento.

Al minimizar, el manejador de dibujo se desactiva y el contorno puede seguir visible; al cerrar el editor se retira su capa transitoria. Terminar la edición precede a medir/exportar. Las consultas obsoletas de medición se cancelan y no reemplazan resultados de otra geometría.

Modo de relieve y exageración se guardan en `mapContext`, usando su persistencia existente. Una única derivación aplica 3D, relieve, pendiente y curvas sin que refrescar activos restablezca inadvertidamente la exageración. Al cambiar de vista se conservan centro, zoom, orientación horizontal, capas y selección; la inclinación adopta el valor apropiado de la vista (3D o plana).

## Límites de validación

El recorrido de navegador utiliza MapLibre/WebGL y cartografía pública reales, con API de aplicación, dispositivo y DEM analítico aislados declarados. Los atributos reales de IGAC, clima y búsqueda pública explícita se verifican aparte por lectura. Esto no certifica las credenciales Mapbox, una posición física de dispositivo ni persistencia Atlas de esta rama. No se abrió acceso a producción y no se inició la Fase 3.
