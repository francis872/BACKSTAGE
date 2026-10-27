# Comparación territorial integrada — incremento local

27 de octubre de 2026. Rama `work/backstage-2-stabilization-20261027`, sobre la auditoría `d07f469` y la corrección de seguridad `775bb9b`. **No se publica, fusiona ni despliega este incremento. Producción permanece congelada.**

## Inventario y decisiones

| Capacidad encontrada | Estado antes del incremento | Decisión |
|---|---|---|
| React, MapLibre, Explorador y panel contextual persistente | EXISTENTE Y FUNCIONAL en los recorridos comprobados | Ampliar el botón Comparar; conservar el mismo mapa |
| Comparación territorial y criterios configurables | EXISTENTE Y FUNCIONAL en su alcance documentado | Conservar ambos modos y su núcleo decimal |
| Selección combinada de puntos y áreas para un estudio | EXISTENTE PERO INCOMPLETA | Un modelo compartido con selección, reemplazo y eliminación |
| Identity, Security, cifrado Hebra y auditoría MongoDB | EXISTENTE Y FUNCIONAL en pruebas | Reutilizar autenticación, roles vigentes, transacciones y cadena de auditoría |
| Persistencia de comparaciones | EXISTENTE Y FUNCIONAL | Reutilizar `soi_comparisons`, distinguiendo `kind=territorial.study` |
| Datos gastronómicos del contexto territorial público | EXISTENTE PERO INCOMPLETA | Consulta opcional; muestra OSM parcial, sin inferir demanda |
| Anuncios inmobiliarios autorizados, transacciones, ventas privadas de cadenas | AUSENTE en las fuentes verificadas | Mantener precios y ventas desconocidos; admitir aportes identificados |
| Aceptación cartográfica en todos los dispositivos y condiciones de red | NO VERIFICADA de forma general | Acotar la evidencia al navegador y escenarios ensayados |

No se añade navegación principal, aplicación independiente, IA generativa, SATYA, Vault, SQL, Docker ni una biblioteca geográfica nueva. El perfil adapta indicadores del mismo núcleo; elegir una categoría no certifica un motor sectorial completo.

## Implementación

El panel `TerritorialComparator` vive dentro de `ExplorerWorkspace`. `NativeTerritorialExplorer` recibe los clics reales, dibuja una capa GeoJSON del estudio y conserva el panel al cambiar entre 2D, 3D y globo. Dibujo y selección anteriores son mutuamente excluyentes con la herramienta del estudio. Las selecciones nuevas no duplican los marcadores del comparador anterior.

`shared/territorialStudy.mjs` valida WGS84 y conserva `coordinate_reference_system=EPSG:4326`; no transforma otros CRS silenciosamente. Admite de dos a seis alternativas para calcular; los borradores pueden estar vacíos. Cada alternativa puede ser un punto, polígono de un anillo o círculo geodésico aproximado por 64 segmentos. Un polígono tiene hasta 120 vértices. Se rechazan coordenadas proyectadas, cruces de bordes, áreas degeneradas y polígonos que crucen el antimeridiano; estos últimos deben dividirse. El círculo tiene radio entre 5 m y 500 km.

Reemplazar una alternativa conserva su identidad y las demás selecciones, pero elimina los datos financieros de la ubicación reemplazada. Un punto sin activo identificado nunca se convierte en una propiedad supuesta.

`territorialStudyAnalysis.mjs` reutiliza la comparación multicriterio decimal existente y las primitivas racionales. Las áreas y distancias reutilizan los motores geográficos existentes; son aproximaciones esféricas. La distancia entre áreas usa referencias del rectángulo envolvente, identificadas como tales; no representa una ruta ni distancia a un inmueble observado.

### Indicadores disponibles

| Indicador | Datos indispensables y fórmula |
|---|---|
| Arriendo / precio por superficie | Importe y moneda explícitos / superficie de propiedad aportada o registrada |
| Rendimiento bruto potencial | Arriendo mensual × 12 / precio × 100 |
| Flujo anual bajo supuestos | Arriendo × 12 × (1 − vacancia declarada / 100) − gastos anuales declarados |
| Rendimiento neto bajo supuestos | Flujo anterior / precio × 100 |
| Resultado operativo mensual | Ingresos − costos variables − costos fijos |
| Margen operativo | Resultado operativo / ingresos × 100, con ingresos positivos |
| Ingresos de equilibrio | Costos fijos / (1 − costos variables / ingresos); requiere contribución positiva y supone costos variables proporcionales |

Se preservan ceros explícitos; la ausencia de gastos o vacancia no equivale a cero. La aritmética financiera usa racionales y redondea la salida final a ocho decimales. No se convierten monedas: una moneda aportada distinta excluye los importes monetarios del inventario que no fueron aportados de nuevo. Las unidades deben coincidir para comparar.

El origen de cada entrada financiera distingue registro organizacional y aporte del usuario, sin verificación independiente implícita. No se equipara el área dibujada con la superficie construida de un inmueble. Oferta, adquisición declarada y transacción cerrada son conceptos distintos.

El orden multicriterio usa únicamente indicadores completos y con la misma unidad en todas las alternativas. Restaurantes propone pesos iguales para arriendo por superficie y margen; terrenos, precio por superficie; inmuebles/locales/inversión, arriendo por superficie y rendimiento bruto. Zonas y territorios comienzan descriptivos. Estos pesos no están calibrados para un mercado. El usuario puede ajustarlos y calcular de nuevo. Los criterios incompletos se omiten; si no queda ninguno activo, no se fabrica una puntuación.

La consulta pública opcional reutiliza `territoryLive.mapContext`: muestra disponible en un radio de 1 km alrededor de puntos, o puntos muestreados dentro del área dibujada. Para áreas se limita la consulta envolvente a 5 km. Los filtros distinguen cafeterías, comida rápida y restaurantes con servicio según etiquetas OSM. Una muestra vacía, una fuente no disponible y una consulta no realizada tienen estados distintos. Existe un presupuesto de consultas por estudio; las restantes pueden quedar pendientes sin invalidar la comparación descriptiva. Los establecimientos públicos se muestran como contexto cartográfico, no como cobertura exhaustiva o demanda estimada.

## API, permisos y persistencia

Todas las rutas reutilizan la autenticación y la organización activa. Se exige rol vigente de administrador o analista en el servidor, además de validar la sesión y la pertenencia actual a la organización.

| Ruta relativa a `/api/comparisons/studies` | Operación |
|---|---|
| `POST /preview` | Calcula `{study, include_public_context}` sin guardar |
| `POST /` | Calcula y guarda; `previous_study_id` enlaza una versión anterior propia |
| `GET /` | Lista hasta 50 referencias de estudios propios |
| `GET /:id` | Recupera el resultado histórico cifrado y comprueba integridad |
| `POST /:id/recalculate` | Recalcula el estudio guardado con fuentes actuales, sin sobrescribirlo |

El cuerpo del estudio se limita a 95 KB y el sobre cifrado conserva el límite Hebra de 100 KB; una petición mayor se rechaza sin confirmaciones parciales. Los metadatos persistidos contienen identificadores, categoría, versión, hashes y fechas. Entradas, geometrías, fuentes y resultados se guardan dentro del sobre AES-256-GCM existente, vinculado a organización y comparación. Se comprueban compromiso del sobre y hash del manifiesto al abrir. Las claves no se incluyen en el cliente, informes, exportaciones ni repositorio.

Guardar registra evidencia de dominio dentro de la misma transacción que la comparación. La autorización se vuelve a comprobar y participa en la transacción para impedir guardar tras una revocación concurrente. La auditoría genérica HTTP omite el contenido del estudio, también bajo el montaje `/api`.

Los comparadores heredados excluyen este tipo de registro y no intentan interpretar sus sobres. No hay migración destructiva ni transformación de comparaciones anteriores. Sin clave válida, guardar falla y la transacción revierte; no hay persistencia en memoria como sustituto.

Cada ejecución conserva versión, huellas del código de cálculo, entrada, resultado y fecha. Recuperar un histórico no consulta de nuevo sus fuentes. Editar y calcular usa el borrador actual; guardar genera otra versión. La geometría del borrador y la referencia al estudio pueden conservarse en el navegador; los importes aportados sin guardar se excluyen de localStorage y del estado persistido en el historial. Las referencias a borradores completos permanecen en memoria de la pestaña y se limitan. Al recargar, se recuperan importes únicamente del estudio cifrado ya guardado; los aportes sin guardar deben introducirse otra vez.

Exportar descarga deliberadamente los resultados descifrados a petición del usuario autorizado. El archivo contiene datos del estudio y debe tratarse según su política organizacional; no contiene claves.

## Verificación y datos utilizados

- Pruebas unitarias: geometrías, selección/reemplazo/borrado, decimales grandes, ceros, datos omitidos, moneda incompatible, fuentes parciales y fallo de cifrado.
- Integración HTTP: autenticación, rol vigente, rutas heredadas, entradas inválidas y omisión de datos financieros en auditoría bajo `/api`.
- Seguridad: acceso cruzado rechazado, modificación de sobre detectada, sesión revocada y autorización actual.
- Integración real: API nativa, registro e inicio de sesión nativos, nueva base propiedad del ensayo en Atlas autorizado de pruebas, cifrado, reapertura histórica, evento de auditoría y rechazo 404 de otra organización.
- Navegador: React compilado, MapLibre/WebGL, cartografía pública, clics de mapa, puntos/polígono/círculo, reemplazo y eliminación, cambios de vista, datos ausentes, guardado/reapertura y controles financieros.

El caso «Expansión McDonald's Bogotá» usa candidatos e importes **sintéticos identificados**, coordenadas de ensayo en Bogotá y cartografía pública de OpenFreeMap/OSM. No se consultaron ni inventaron ventas privadas, precios de McDonald's o probabilidades comerciales. Los hechos sintéticos se conservaron para revisión en una base nueva: no se escribieron registros en las bases preexistentes, no se eliminaron bases y no se reutilizaron claves productivas.

[Resultados consolidados](stabilization/2026-10-27/evidence/study.json), [Atlas](stabilization/2026-10-27/evidence/study-atlas.json), [navegador](stabilization/2026-10-27/evidence/study-browser.json). La prueba de navegador requiere un archivo privado explícito con `origin` local, `token` y `user` de una cuenta real de ensayo; el archivo no se publica. Rechaza destinos distintos de `http://127.0.0.1`. Las pruebas de dominio usan fixtures declarados, nunca respuestas de producción.

### Repetir las verificaciones

`npm test --prefix backend`, `npm test --prefix frontend`, `npm run build --prefix frontend` y `npm run test:core-ui --prefix frontend` ejecutan los controles locales sin escribir en Atlas. El backend científico requiere el intérprete ya preparado del proyecto, configurable mediante `BSIE_PYTHON`.

Con una conexión **autorizada de pruebas** ya configurada localmente, `node scripts/verify-territorial-study-atlas.cjs --new-owned-test-database --serve` comprueba la API nativa y deja el servidor de revisión enlazado solo a `127.0.0.1`. Exige `BACKSTAGE_RUNTIME_ENV=staging`, URI, nombre de base y fingerprint de pruebas coincidente; rechaza entornos Vercel y un destino que coincida con el fingerprint productivo. La base de la conexión sirve para comprobar el destino: las escrituras se hacen en una nueva base `bs_compare_…`, o en esa misma base del ensayo al repetir. Antes de reutilizarla comprueba su marca de propiedad y se niega a operar sobre una base preexistente sin ella.

Necesita permisos de lectura/escritura, creación de colecciones e índices y transacciones **en la base del ensayo**, no administración de un proyecto Atlas. La credencial disponible durante esta validación sigue sobredimensionada; esta prueba no certifica mínimos privilegios productivos. Se generan claves y cuentas reales de ensayo con aleatoriedad criptográfica; no se envía correo a los identificadores reservados `example.invalid`. Los archivos privados de revisión se guardan exclusivamente bajo `.vercel/stabilization`, que Git excluye. No deben publicarse.

Mientras el servidor esté abierto, establecer `BACKSTAGE_STUDY_BROWSER_SESSION_FILE` a la ruta privada generada `browser-session-private.json` y ejecutar `node frontend/scripts/study-browser-smoke.mjs` comprueba el recorrido nativo. Sin `--serve`, el verificador de Atlas termina después de sus comprobaciones. Cerrar el servidor no elimina la base, los estudios ni sus claves locales; su retención/limpieza posterior requiere gestión explícita.

## Pendientes y límites

Este incremento entrega el núcleo visual y financiero inicial, **no toda Restaurant/Real Estate Intelligence**. Permanecen pendientes: diagnóstico temporal con ventas internas autorizadas, demografía y movilidad trazables, cobertura/canibalización validada, anuncios autorizados, comparables de mercado, rangos de valoración y detección de precios atípicos con muestra suficiente. No hay avalúo certificado ni recomendación de inversión automática.

Los conectores oficiales IGAC, GeoMedellín e IDEAM y formatos adicionales de biblioteca geográfica siguen pendientes de implementación/verificación. Los motores científicos preexistentes se conservan; no se afirma que sus análisis probabilísticos o espaciales avanzados ya estén conectados a cada perfil de este panel.

La prueba tiene límites acotados; no certifica capacidad de producción, todos los dispositivos, operación desconectada o disponibilidad permanente de proveedores públicos. Continúan los requisitos externos de separación/roles/red y respaldos administrados de Atlas, correo, monitoreo independiente, custodia/rotación y recuperación productiva de claves, reversión y aceptación operativa. **No se habilitan usuarios reales.**
