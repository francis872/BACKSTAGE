# Evidencias de la entrega local

Las ejecuciones finales son del **10 de noviembre de 2026**. La adquisición y la línea base comenzaron el día 9. [SUMMARY.json](SUMMARY.json) reúne resultados y límites; [CHANGES.json](../CHANGES.json) registra los hashes de archivos entregados, excluyéndose a sí mismo para evitar una referencia circular.

## Qué se ejecutó

- Backend: `node backend/scripts/run-regression.js --test-concurrency=1`, 553 aprobadas, cero fallos y una integración externa optativa omitida. El runner vacía las conexiones privadas y no convierte estas regresiones en una prueba de Atlas.
- Frontend: `npm --prefix frontend test`, 80 aprobadas. Compilación: `npm --prefix frontend run build`.
- Interfaz existente: `npm --prefix frontend run test:core-ui` y `npm --prefix frontend run test:explorer-ui`, 45 y 19 comprobaciones. Se declaran las respuestas de aplicación aisladas; la segunda utiliza MapLibre/WebGL y teselas públicas reales.
- Demo: `npm --prefix frontend run test:demo-ui`, 16 comprobaciones con el mismo Express, React compilado, motores y geodatos adquiridos. **No hay mocks de su API.** El almacenamiento es memoria cifrada explícita, no Atlas; la recarga usa el mismo proceso. [Resultado completo](browser/demo-browser.json).
- Geografía: `backend/scripts/demo-geodata-verify.py`, cuatro comprobaciones de formatos, transformación conocida y archivos públicos reales. [Resultado](geodata-formats.json).
- Lanzador local: HTTP real a la página, sesión, catálogo y escenario; finalización del servidor al acabar. [Registro](local-launcher.txt).

Para reproducir la suite científica en este equipo se utilizaron las bibliotecas ya instaladas y el siguiente orden; no se instaló software pesado ni se aumentaron tiempos de espera:

```powershell
$env:BSIE_PYTHON='C:/Python314/python.exe'
$env:PYTHONPATH='C:/Python314/Lib/site-packages;C:/Users/Usuario/OneDrive/Escritorio/backstage_v310/BACKSTAGE-3.1.0/.vercel/geospatial-tools;C:/Users/Usuario/OneDrive/Escritorio/backstage_v310/BACKSTAGE-3.1.0/.venv-bsie/Lib/site-packages'
node backend/scripts/run-regression.js --test-concurrency=1
```

Los navegadores y las pruebas científicas se ejecutaron secuencialmente. Los percentiles del navegador corresponden a un recorrido local con WebGL por software, no a carga productiva. Las tres capturas demo finales se inspeccionaron con cartografía visible.

## Fallos y archivos históricos

`baseline/` conserva la primera suite backend fallida por timeout de Moran y el reintento dirigido que detectó un entorno alternativo sin solver. Los fallos no se borraron ni se contabilizan como aprobados. `demo-width-before.json` y su PNG conservan el defecto reproducido de ancho del canvas, corregido y comprobado después con clics reales.

Los resultados nuevos de las suites antiguas se copiaron con verificación SHA-256 a `real-platform/` **antes** de devolver sus archivos de salida históricos a los bytes de `8395e2a`. No se reescribe la evidencia de fechas anteriores. Las imágenes de `origin/`, `account-security/` e `identity/` corresponden a las regresiones aisladas declaradas en sus JSON; no acreditan datos operativos ni cartografía real de ese primer recorrido.

Los siete archivos originales `*.metadata.xml` / `*.metadata.html` conservan los espacios y saltos de línea de sus respuestas oficiales para mantener los hashes de procedencia. La comprobación de whitespace de código, pruebas y documentación los excluye expresamente; no se normalizan silenciosamente esos originales.

`real-platform/explorer/explorer-layout-latest.json` contiene las medidas nuevas de siete viewports. El campo `visual_evidence` del JSON de esa suite es una referencia heredada al [informe visual histórico de Fase 2](../../../explorer-phase2/2026-11-02/evidence/after/explorer-phase2-visual.json); esa colección de capturas no se volvió a ejecutar ni se presenta como nueva. Las capturas nuevas de esta entrega son las de `browser/` y las regresiones copiadas que indican sus modos.

## Operaciones externas y seguridad

[Atlas](atlas-preflight.json) conserva únicamente metadatos seguros de Preview y el intento administrativo con sesión expirada; hubo cero escrituras de aplicación y cero cambios remotos. [Proveedores](providers.json) identifica la solicitud Nominatim real, su necesidad de aclaración y la presencia protegida del token Mapbox, que no se leyó ni se volvió a probar. Los registros no incluyen conexiones, contraseñas, capacidades de visitante ni importes introducidos.

La cuenta ajena usada para comprobar continuidad es un fixture local identificado, no una cuenta ni datos privados reales. El resultado demo confirma que se conservó intacto y que no se enviaron sus credenciales.

**No hubo despliegue, publicación, fusión, cambio de credenciales, modificación de red ni uso de producción.** La revisión humana, Atlas real, almacenamiento alojado y carga pública mantienen sus bloqueos/pendientes; los registros locales no los sustituyen.
