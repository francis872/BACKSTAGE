# Una plataforma, dos contextos de uso

La rama `stabilization/demo-1-20261109` parte de `8395e2a`. La demo es la ruta `/demo` de la misma aplicación compilada y backend. Reutiliza MapLibre, `NativeTerritorialExplorer`, `ExplorerPanels`, dibujo, geometrías, `useOfficialMapLayers`, validadores, DTOs, cálculo financiero exacto y Hebra. No existe otra autenticación, base de código cartográfica, Core API, microservicio ni repositorio GIO.

```mermaid
flowchart LR
  R[BACKSTAGE organizacional] --> UI[ExplorerTools y ExplorerPanels]
  D[Ruta pública /demo] --> UI
  UI --> M[NativeTerritorialExplorer / MapLibre]
  R --> I[Identity / autorización vigente]
  I --> P[Repositorios privados actuales]
  D --> G[Capacidad temporal de visitante]
  G --> S[Router demo con cuotas y DTO estricto]
  S --> E[Escenarios cifrados con Hebra y TTL]
  S --> C[Adaptador público de geodatos verificados]
  S --> A[Análisis compartido / decimal exacto]
  C --> M
  A --> UI
```

## Fronteras y estado

`ExplorerTools` extrae el menú, barra y bandeja existentes para compartirlos sin duplicar la interacción. Las cuatro secciones principales de BACKSTAGE real se conservan. La demo tiene una entrada de visitante y herramientas contextuales del mapa; no añade destinos a la navegación organizacional.

`NativeTerritorialExplorer` recibe una experiencia pública explícita. En ese contexto no consulta activos, proyectos, propiedades horizontales, teselas privadas, catálogo privado, contexto privado ni modelos analíticos autenticados. Los paneles privados no se montan. Sus controles visuales, 2D/3D/globo, relieve cartográfico, selección y medición permanecen en el mismo motor. El modo organizacional conserva sus rutas y guardas por defecto.

La sesión demo usa una capacidad opaca distinta de la identidad personal. El transporte dedicado solo admite `/api/demo/*`, omite cookies, Authorization y organización, y conserva las sesiones personales del navegador. Los escenarios cifrados no contienen identificadores de usuarios/organizaciones y no crean membresías. Véase [Security](SECURITY.md).

Las propiedades y su selección viven en un DTO común versionado. El guardado temporal serializa revisiones; minimizar retiene propiedades y borradores, y cerrar una edición avisa. Seleccionar otra ubicación actualiza explícitamente la propiedad activa conservando sus parámetros aportados. Dos propiedades tienen marcadores propios y se pueden seleccionar individualmente en el mismo mapa. Recargar recupera el escenario y vuelve a consultar el contexto oficial.

El repositorio normal es MongoDB, colección demo exclusiva, expiración a 30 minutos y Hebra AES-256-GCM. La visita local utiliza memoria cifrada únicamente mediante selección explícita; está prohibida en Vercel/producción y nunca sustituye automáticamente un fallo de Atlas. La memoria no sobrevive al reinicio. La validación de Atlas real sigue bloqueada y no se afirma persistencia productiva.

## Servicios y errores

Los cálculos reutilizan `financialMetrics` y la aritmética decimal del comparador. No se imputan precios, vacancia, gastos o rentabilidad. Un indicador sin entradas suficientes queda como tal. La comparación no emite ranking ni recomendación de inversión. El contexto demográfico siempre conserva unidad/período y la evaluación normativa requiere revisión, con viabilidad nula.

El adaptador público comparte validadores con GIO, mantiene catálogo con licencia/CRS/hash y consulta índices acotados. La búsqueda primero usa nombres oficiales; la búsqueda explícita de direcciones reutiliza Nominatim y su normalizador, con límites de Medellín/Colombia fijos. No hay autocompletado Nominatim. El modo alojado conserva el lease Mongo entre instancias; solo el modo local explícito puede usar el coordinador global de un único proceso. No se omitieron límites de frecuencia ni se sustituyó Mapbox de la plataforma real.

Un fallo de capa, búsqueda o análisis no desmonta el mapa. Los resultados viejos no se presentan como un nuevo cálculo. Se cancelan consultas obsoletas y se limita tamaño, cantidad de propiedades, vértices, extensión y frecuencia de acciones. El estado de renderizado distingue motor iniciado de teselas/escena listas; las capturas esperan la escena real para evitar evidencia vacía.

## Ejecución local y publicación

```powershell
npm --prefix frontend run build
node backend/scripts/demo-local.js --local
# Abrir http://127.0.0.1:4175/demo
```

El lanzador utiliza el mismo `backend/index`, escucha solo en loopback, no inicia el supervisor operacional y vacía conexiones/secretos externos en su propio proceso. Las claves efímeras son exclusivas del proceso local; no se guardan ni modifican credenciales del entorno. No permite ejecutarse alojado o en producción. `--check` muestra únicamente el plan local, y `--port` permite evitar un puerto ocupado.

La característica permanece deshabilitada por defecto fuera de ese lanzador. La publicación requerirá autorización expresa y verificación del entorno alojado con Atlas, Hebra, retención y acceso de red disponibles. Este mandato no despliega ni habilita visitantes reales en Vercel.
