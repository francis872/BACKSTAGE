# Geodatos públicos de Medellín

Adquisición iniciada el 9 de noviembre y validación cerrada el **10 de noviembre de 2026**. No se utilizaron credenciales, Atlas, datos de clientes ni descargas nacionales completas. Los datos se encuentran en `backend/data/demo-medellin/`; el [manifiesto](../../../backend/data/demo-medellin/manifest.json) registra cada URL, consulta paginada, fecha, licencia, hash, cobertura, CRS y transformación.

| Conjunto | Registros | Cobertura y límite de interpretación |
| --- | ---: | --- |
| Comunas y corregimientos | 21 | Unidades publicadas por GeoMedellín, filtradas por municipio. |
| Barrios y veredas | 332 | Delimitaciones oficiales publicadas; no identifican un inmueble. |
| Equipamientos colectivos | 2.139 | Inventario de referencia; no certifica servicio, apertura ni acceso actual. |
| Espacio público existente | 3.743 | Referencia POT; la descripción del servicio remite a inventario de 2011. No acredita estado actual ni acceso efectivo. |
| Segmentos viales | 2.406 | Recorte central `[-75.59,6.23,-75.56,6.26]`. No es una red de rutas ni incluye tiempos, cierres o accesibilidad universal. |
| Manzanas catastrales | 945 | Mismo recorte central. Son manzanas municipales, no unidades censales DANE; sin propietarios ni población por manzana. |
| Personas censadas, Medellín 2018 | 1 fila: 2.372.330 | Tabla DANE del municipio `05001`. El servicio no publica geometría para esa respuesta. No se inventó un polígono ni se atribuye esta cifra a propiedades o áreas dibujadas. |

Las cantidades describen los recursos descargados y no la totalidad de una categoría en el presente. No se integraron precios de mercado, hogares/viviendas actuales, proyecciones, normas urbanísticas computables ni información predial privada. Esas ausencias se presentan como limitaciones, sin rellenarlas con estimaciones.

## Fuentes y licencias

Los seis conjuntos cartográficos proceden de [GeoMedellín](https://www.medellin.gov.co/geomedellin), sus servicios REST y fichas ISO públicas. Las fichas específicas consultadas declaran **CC BY-SA 4.0**; se conservan XML y hashes de esa evidencia. Las adaptaciones de los datos cartográficos se distribuyen bajo esa licencia, con atribución al Distrito/dependencia indicada en la ficha y declaración de transformaciones. Esto no cambia la licencia del código de BACKSTAGE. [Términos CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

La tabla municipal procede del [servicio DANE de población censada 2018](https://geoportal.dane.gov.co/mparcgis/rest/services/INDICADORES_DE_POBLACION/Serv_Mpios_DistribucionPoblacionTotalCen_2018/MapServer/4), con atribución DANE y **CC BY 4.0**, cuya evidencia se conserva como HTML público. [Licencia y condiciones del Geoportal DANE](https://geoportal.dane.gov.co/acerca-del-geoportal/licencia-y-condiciones-de-uso/).

La UI identifica OFICIAL, DERIVADO, APORTADO y SINTÉTICO. Los resultados muestran fuentes y períodos. La tabla DANE se vincula únicamente cuando la geometría seleccionada intersecta una delimitación administrativa de Medellín: se presenta como **referencia del municipio completo en 2018**, sin interpolación ni reparto por superficie. La cartografía adaptada conserva atribución en los controles del mapa y en el catálogo.

## Procesamiento reproducible

```powershell
# Plan: no conexión ni escritura remota
node backend/scripts/demo-geodata.js

# Adquisición pública explícita, limitada y paginada
node backend/scripts/demo-geodata.js --download

# Validación de los archivos adquiridos y de los tres lectores
$env:PYTHONPATH='C:/Users/Usuario/OneDrive/Escritorio/backstage_v310/BACKSTAGE-3.1.0/.vercel/geospatial-tools'
C:/Python314/python.exe backend/scripts/demo-geodata-verify.py
```

La adquisición conserva metadatos, límites de registros y hashes de páginas originales. Los recursos públicos disponibles se descargaron como GeoJSON; el conversor también lee Shapefile y GeoPackage mediante GDAL/pyogrio ya instalado. Esos dos lectores se ejercitan con archivos controlados reales, identificados como pruebas de formato, no como nuevas fuentes públicas.

Las capas municipales se consultan en sus CRS publicados **EPSG:9377** y **EPSG:6257** y se transforman a **EPSG:4326** con `pyproj`, `always_xy=True`. La tabla DANE no tiene CRS geométrico. Se validan coordenadas y topología con Shapely; se registran reparaciones, eliminación de vacíos/duplicados, selección de atributos, recortes y tolerancia de consulta. La generalización de 2 m no es precisión de levantamiento. Las coordenadas resultantes mantienen orden longitud, latitud.

El [verificador ejecutado](evidence/geodata-formats.json) comprueba hashes y geometrías de los siete recursos, transformación conocida EPSG:3857→4326 desde Shapefile y GeoPackage, y lectura/recorte GeoJSON. Las conversiones controladas no sustituyen las verificaciones de los archivos oficiales, que se comprueban por separado en el mismo informe.

## Integración con el Explorador

`demoGeodata.service` es un adaptador de lectura de recursos públicos, compatible con FeatureCollection, validadores y cobertura existentes. No crea un segundo repositorio GIO. Verifica SHA-256 antes de cargar, construye un índice espacial por cuadrícula/BBox y ofrece catálogo, capas limitadas, búsqueda de nombres y contexto punto/área.

La UI consulta las mismas rutas `/demo/layers/:id` y utiliza `useOfficialMapLayers` y el mismo MapLibre del Explorador organizacional. Cada vista está limitada a 300 elementos por capa; la API permite un máximo de 500 y devuelve truncamiento. Las solicitudes antiguas se cancelan, el mapa conserva navegación y los fallos se muestran sin resultados ficticios. El contexto consulta el índice completo del recorte descargado, sin convertir el límite visual de una capa en un total analítico.

Punto-en-polígono respeta huecos y bordes; los polígonos de estudio se cruzan por geometría real, no por su centro. Las cercanías usan una aproximación métrica local a segmentos y límites, identificada como DERIVADO; no son recorridos ni tiempos de viaje. La consulta de área informa manzanas y equipamientos intersectados, con sus coberturas. Un cero fuera del recorte central no demuestra ausencia de infraestructura.

La aceptación de integración requiere que el navegador consulte y consuma las seis capas y que el contexto/análisis use los datos oficiales. Ese resultado se registra en [la prueba integral real](evidence/browser/demo-browser.json), además de las pruebas backend con archivos curados. No se considera integración únicamente por haber descargado archivos.

## Dependencias de GIO y límites

GIO privado conserva sus snapshots, permisos y cifrado. Esta entrega utiliza un catálogo público inmutable local como adaptador temporal; no implementa GeoMerge, GeoSync ni un pipeline completo. En una futura integración autorizada, los identificadores, procedencia, licencia, hash, cobertura y CRS del manifiesto permiten incorporar esos recursos sin duplicar sus datos ni sus motores.

No se certifica vigencia de todos los inventarios, cobertura de calles/direcciones, información urbanística suficiente para declarar viabilidad ni operación continua de los servicios externos. Las licencias y fechas se deben conservar al actualizar la descarga.
