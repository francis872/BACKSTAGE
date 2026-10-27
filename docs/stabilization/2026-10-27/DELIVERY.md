# BACKSTAGE — incrementos de estabilización e inteligencia territorial

Fecha: 27 de octubre de 2026, America/Bogota. Desarrollo sobre `work/backstage-2-stabilization-20261027`, derivado de `d07f469`; se preserva la corrección DEM y el informe histórico de auditoría. **Producción no se modifica y sigue NO_GO para activar la nueva versión con datos reales.**

## Incremento 1: seguridad y dependencias

Se unificó la entrada serverless y los wrappers heredados. La API comprueba JWT, destino MongoDB, coherencia de nombres de base y entorno antes de cargar Express; el arranque directo, worker y monitor reutilizan la misma validación. En producción se requieren los fingerprints productivo/de pruebas distintos. En Preview se exige `BACKSTAGE_RUNTIME_ENV=staging`, `MONGODB_DB` coherente con `MONGODB_SPATIAL_DB` y un `BACKSTAGE_STAGING_TARGET_SHA256` que corresponda al destino configurado. Esto evita destinos accidentales; no certifica clústeres, roles, red o respaldos administrados.

El registro genérico permite únicamente eventos, tipos/códigos reconocidos y una referencia derivada del ID de solicitud. No serializa excepciones, mensajes, causas, pilas ni rutas de solicitud. Se aplicó al manejador de errores, auditoría, supervisor y rechazo de sesiones; el proxy omite el texto de fallos del proveedor. Los wrappers antiguos tampoco imprimen URL, consultas o pilas. Las respuestas inesperadas devuelven errores acotados.

Se actualizaron Vite a 7.3.7, el plugin React a 5.2.0 y esbuild a 0.28.2, y se resolvieron las transitivas afectadas dentro de sus rangos. esbuild ahora es una dependencia de desarrollo explícita porque las pruebas de renderizado lo utilizan. No se cambiaron React, MapLibre ni los motores numéricos.

Validación: **475 backend aprobadas, una live omitida; 47 frontend; compilación correcta; auditoría npm en línea del frontend completo con cero avisos**. Tres pruebas nuevas cubren configuración rechazada, entrada HTTP real sin cargar la aplicación y protección de registros ante contenido sintético confidencial. [Resultados y hashes](evidence/security.json), [backend](evidence/backend-security.txt), [frontend](evidence/frontend-security.txt), [build](evidence/build-security.txt), [npm](evidence/npm-frontend.json).

La CI remota, las credenciales mínimas de Atlas, entrega real de correo, custodia externa, backups productivos y aceptación de operación real permanecen pendientes. No se crearon credenciales ficticias ni se realizaron migraciones o cambios productivos en este incremento.

## Incremento 2: comparador visual sobre el mapa

Inventario previo: existen React, MapLibre, Explorador persistente con panel lateral, botón Comparar, dibujo/medición, inventario de activos, comparador multicriterio decimal, snapshots organizacionales y cifrado/auditoría Hebra. Los comparadores actuales funcionan en los alcances comprobados, pero la captura visual combinada de puntos/áreas y las especializaciones compactas no satisfacen todavía el nuevo mandato.

Se amplió el acceso Comparar conservando sus dos modos anteriores. El usuario selecciona, reemplaza o elimina puntos y dibuja polígonos/círculos sin abandonar el mapa. El panel permanece abierto al cambiar entre 2D, 3D y globo. Siete categorías comparten contrato, servicios, geometrías y comparación decimal; no se presentan como siete motores sectoriales terminados.

Se implementaron cálculos financieros con entradas explícitas, monedas compatibles, fuentes por campo y controles visuales de ponderación. Los datos ausentes no se convierten en ceros ni probabilidades de éxito. El entorno gastronómico opcional reconoce etiquetas de Overpass y del proveedor vectorial existente. La prueba pública real detectó la diferencia entre sus contratos y motivó su corrección; los conteos se identifican como muestras parciales.

Guardar reutiliza `soi_comparisons`, cifrado Hebra, sesión/autorización vigente y auditoría transaccional. Las versiones son inmutables, se pueden reabrir, editar y recalcular expresamente. Las rutas y listas heredadas excluyen los sobres nuevos. Los importes sin guardar no se copian a localStorage ni al historial persistente del navegador. La auditoría HTTP también omite el contenido cuando la API está montada bajo `/api`.

Validación: **485 pruebas backend aprobadas, una live omitida; 51 frontend; compilación correcta; 16 comprobaciones del flujo nativo en navegador y 39 de navegación/cuentas/comparadores con APIs de ensayo**. Atlas: base nueva exclusiva, cuentas/organizaciones sintéticas, registro y sesión nativos, cifrado, reapertura, rechazo de otra organización y cadena de auditoría comprobada. Las claves del ensayo son aleatorias y distintas de las productivas; no se eliminaron bases ni modificaron registros de bases preexistentes. [Evidencia consolidada](evidence/study.json), [Atlas](evidence/study-atlas.json), [postflight](evidence/study-postflight.json), [navegador](evidence/study-browser.json), [compatibilidad](evidence/comparison-regression.json).

La ejecución histórica `--phase4` todavía buscaba navegación retirada. Se conserva como antecedente, sin contarse como prueba superada. El control actual `npm run test:core-ui --prefix frontend` ejecuta recorridos del Explorador unificado, cuentas y ambos comparadores; CI utiliza ese control. La preparación local de fuentes Node/Python y frontend comprobó sus manifiestos e incluye los nuevos contratos/componentes. Preparar fuentes no despliega.

[Arquitectura, fórmulas, API, archivos y límites](../../BACKSTAGE_TERRITORIAL_COMPARISON.md). [Selecciones en el mapa](evidence/study-browser.png), [puntos y áreas](evidence/study-areas.png), [resultados con datos sintéticos](evidence/study-results.png). La revisión visual se limita al recorrido de escritorio documentado; no certifica todos los dispositivos o condiciones de red.

### Matriz de preparación

| Actividad | Estado | Evidencia o condición pendiente |
|---|---|---|
| Núcleo visual y financiero inicial, sin abandonar el Explorador | verificado | Pruebas unitarias, HTTP y recorrido nativo; informe del incremento |
| Cifrado, historia, sesión y separación organizacional del estudio | verificado | Atlas de ensayo, rechazo 404 cruzado y auditoría válida en postflight |
| Consulta pública gastronómica con límites explícitos | verificado | Solicitudes reales en postflight y pruebas de ambos contratos; muestra parcial |
| Comparadores anteriores, cuentas y navegación actual | verificado | 39 controles de `test:core-ui`; las APIs de ese recorrido son fixtures declarados |
| Compilación y manifiestos de fuentes preparadas | verificado | Build y `packaging-study.json`; sin vínculo ni despliegue Vercel |
| Inteligencia sectorial completa, comparables de mercado y conectores oficiales GIS | pendiente | No están implementados por elegir una categoría; requieren los incrementos siguientes |
| Aceptación ampliada de accesibilidad, dispositivos y capacidad operativa | pendiente | Este recorrido es local y acotado; hay avisos de tamaño de bundles |
| CI remota | bloqueado | No se obtuvo ejecución remota nueva; la validación local no la sustituye |
| Atlas productivo: separación administrada, mínimos privilegios, red, backup y restauración | bloqueado | Falta acceso administrativo de Atlas; la conexión de datos no concede esos permisos |
| Resend, dominio/remitente, alertas independientes y custodia externa de claves | bloqueado | Faltan cuentas/configuración administrativa y evidencias externas |
| Activación de usuarios/datos reales y reversión productiva comprobada | bloqueado | Controles operativos y aceptación sin cerrar; no hay autorización para publicar este incremento |

Para permisos externos y operaciones que no pueden ejecutarse con una conexión de datos, se conserva la [matriz de cierre operativo](../../BACKSTAGE_OPERATIONS_CLOSURE.md). **NO_GO productivo vigente. No se publicó código ni se desplegó este incremento.**
