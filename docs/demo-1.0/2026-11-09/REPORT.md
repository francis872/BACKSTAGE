# BACKSTAGE real + Demo 1.0: entrega local

Informe del **10 de noviembre de 2026**, trabajo iniciado el 9 de noviembre. Base verificada `8395e2a`; referencias `a1aca2c` y `96a2659` conservadas. Rama independiente: **`stabilization/demo-1-20261109`**. El checkout de integración comenzó limpio; se preservó el checkout original con sus modificaciones. No hubo despliegue, publicación en GitHub, fusión, contratación ni cambios remotos de red, credenciales o protecciones.

## Tres evaluaciones independientes

| Ámbito | Evaluación |
| --- | --- |
| **BACKSTAGE REAL** | **VALIDADO localmente en el alcance; BLOQUEADO para aceptación integral por Atlas.** Se conservaron Core Identity, organizaciones, Feed, seguridad y herramientas del Explorador. No se certifica persistencia real de esta rama. |
| **BACKSTAGE DEMO** | **IMPLEMENTADA y VALIDADA en local.** Experiencia de visitante sobre el mismo Explorador, datos oficiales, análisis, comparación y escenarios temporales cifrados. **PENDIENTE** aceptación humana y **BLOQUEADA** la certificación de almacenamiento alojado en Atlas. No está publicada. |
| **PRODUCCIÓN** | **NO APTA.** La demo local no acredita preparación productiva de toda la plataforma. |

Estas son cuatro entregas cerradas del mandato actual, no fases nuevas ni inicio de GIO integral:

| Entrega | Estado y resultado |
| --- | --- |
| **A — Auditoría y estabilización real** | **VALIDADO local / BLOQUEADO Atlas.** Línea base nueva, regresiones de Identity/organizaciones/Feed y Explorador; controles compartidos, aislamiento de experiencia pública y corrección del acceso al proyecto seleccionado. [Auditoría y matriz defecto→corrección→prueba](AUDIT.md). |
| **B — Geodatos y arquitectura** | **VALIDADO.** Seis capas reales, una tabla municipal DANE, licencias, hashes, CRS, normalización, recortes, índices y consultas geométricas. [Geodatos](GEODATA.md) y [arquitectura compartida](ARCHITECTURE.md). |
| **C — Experiencia Map First** | **VALIDADO en local.** Selección libre de propiedades/áreas, contexto, parámetros compactos, comparación, arriendos, explicación financiera y evaluación territorial con revisión normativa pendiente. [Motor reutilizado y contratos](ANALYSIS.md). |
| **D — Calidad y aceptación** | **VALIDADO automatizado / PENDIENTE humano e infraestructura real.** Pruebas completas, navegador sin mocks de API demo, seguridad, retención, responsive y capturas. [Controles de seguridad](SECURITY.md). |

## Qué utiliza realmente el visitante

La ruta `/demo` no solicita registro ni organización. Permite buscar nombres oficiales y direcciones explícitas, seleccionar cualquier punto dentro de la cobertura de Medellín, añadir una propiedad, completar superficie/precio y, opcionalmente, arriendo/gastos/vacancia. Calcula solo lo que permiten las entradas. Se puede editar, seleccionar una segunda ubicación, comparar, delimitar un polígono, consultar su contexto, minimizar/restaurar herramientas, recargar el escenario y reiniciarlo con revocación de su capacidad anterior.

Los ejemplos sintéticos son opcionales y conservan su clasificación aunque se cambie el nombre. Los escenarios del recorrido de aceptación se introdujeron desde el navegador, sin propiedades precargadas ni ofertas reales. Precio/m² y rentabilidades se calculan mediante el motor decimal existente, con fórmulas, fecha, fuente y limitaciones; no se inventan precios de mercado ni ranking de inversiones. La evaluación territorial deja viabilidad normativa en `null` y exige revisión.

El mapa, paneles, barra/bandeja, dibujo, selección, medición y capas usan componentes compartidos de BACKSTAGE real. Se preservan 2D, 3D y globo. La demo muestra el relieve visual existente; no anuncia pendientes o curvas analíticas que no consulta. No se añade navegación organizacional paralela, otra autenticación, microservicios, VELA ni GIO completo.

El catálogo contiene 21 comunas/corregimientos, 332 barrios/veredas, 2.139 equipamientos, 3.743 elementos de espacio público, 2.406 segmentos viales y **945 manzanas catastrales procesadas**, además de una fila DANE del municipio `05001` con **2.372.330 personas censadas en 2018**. La tabla no tenía geometría publicada y se vincula expresamente al municipio; no se fabricó una. El recorte central de manzanas tuvo 955 entradas, 23 reparaciones topológicas y diez geometrías vacías/no aplicables tras el recorte, registrados en el manifiesto. Las fuentes urbanísticas no bastan para certificar viabilidad.

## Pruebas ejecutadas y evidencia

El [resumen verificable](evidence/SUMMARY.json) identifica cifras, fechas, alcance y límites. Los archivos modificados y sus hashes están en [CHANGES.json](CHANGES.json).

| Comprobación nueva | Resultado | Evidencia |
| --- | --- | --- |
| Backend completo, secuencial | **553 aprobadas, 0 fallos, 1 omitida**, de 554. Incluye motores científicos reales, seguridad, HTTP, aislamiento con dobles Mongo y 20 pruebas nuevas demo. | [Registro](evidence/backend-final.txt). |
| Frontend | **80 aprobadas, 0 fallos.** Diez pruebas nuevas de análisis/DTO y transporte visitante, además de las 70 existentes. | [Registro](evidence/frontend-final.txt). |
| Compilación | Correcta; aviso existente de chunks grandes. Sin dependencias nuevas ni instalaciones pesadas. | [Registro](evidence/build-final.txt). |
| Core y Explorador real | **45 + 19 comprobaciones aprobadas.** API aislada declarada; recorrido cartográfico con WebGL/teselas reales. Incluye recuperación contextual del proyecto seleccionado. | [Core](evidence/core-final.txt), [Explorador](evidence/explorer-final.txt) y JSON en `evidence/real-platform/`. |
| Demo completa | **16 comprobaciones aprobadas**, sin mocks de API: los 15 pasos solicitados y consulta/uso de las seis capas desde el mismo mapa. | [Registro](evidence/demo-browser-final.txt) y [resultado estructurado](evidence/browser/demo-browser.json). |
| Seguridad de visitante | Capacidad exclusiva, rechazo de rutas privadas reales, ausencia de cabeceras de organización/Authorization y cuenta ajena de prueba intacta en el navegador. Escenarios con cifrado Hebra, TTL, revisiones y reinicio/revocación. | Suite backend y `violations: []`, `preexisting_account_fixture_untouched: true` en el recorrido real. |
| Formatos e integración geográfica | Shapefile y GeoPackage reales controlados vía GDAL, transformación conocida, lectura/recorte GeoJSON; hashes y geometrías de los siete recursos oficiales. | [Verificación](evidence/geodata-formats.json). |
| Búsqueda de dirección pública | Solicitud real Nominatim, HTTP 200 y coincidencias con aclaración de número predial no verificado. No autocomplete. | [Proveedores](evidence/providers.json). |
| Lanzador local | Página, sesión temporal, seis capas y tabla DANE comprobadas mediante HTTP y servidor cerrado al terminar. | [Registro](evidence/local-launcher.txt). |

La línea base detectó un timeout Python bajo ejecución concurrente y un entorno alternativo sin el solver sanitario. Se conservaron los fallos y se corrigió la selección de paquetes instalados para el ensayo final; **no se aumentó el timeout, instaló otro motor ni sustituyó una respuesta**. La ruta Miami–Los Ángeles es una integración externa optativa omitida, ajena al flujo Medellín. [Línea base y riesgos](AUDIT.md).

La prueba integral utiliza el Express real, React compilado, motores/servicios reales, catálogo adquirido y cartografía pública. Su persistencia es **memoria local cifrada elegida explícitamente**, no Atlas. La recarga prueba el mismo proceso, no un reinicio del servicio. Los controles Mongo se comprueban con un doble acotado, que no sustituye Atlas real.

El informe del navegador registra tiempo de primer mapa, respuestas y percentiles locales, con renderizado WebGL por software. Son mediciones de este recorrido, **no pruebas de carga productiva ni garantía de capacidad concurrente**. La validación espacial distingue recorte visual de totales del contexto; las estadísticas municipales nunca se prorratean sobre propiedades.

## Capturas y defectos resueltos

- [Escritorio: mapa, área libre y contexto real](evidence/browser/demo-desktop-1440.png).
- [Móvil 390×700](evidence/browser/demo-mobile-390.png) y [320×568](evidence/browser/demo-mobile-320.png), con cierre y controles accesibles.
- [Fallo inicial de ancho de la demo](evidence/demo-width-before.png) y [diagnóstico](evidence/demo-width-before.json), corregidos antes de aceptación.

Las capturas finales esperan teselas/escena listas y se inspeccionan visualmente. No se aceptan imágenes vacías como evidencia del mapa. La UI conserva fuente/período, indicadores DERIVADO y parámetros APORTADO/SINTÉTICO. Las pruebas no aprueban la aceptación humana en nombre del propietario.

## Atlas, Mapbox y preparación pública

[Atlas](evidence/atlas-preflight.json): consulta de metadatos Preview y lectura administrativa intentadas de nuevo. `MONGODB_URI` permanece sensible, sin valor recuperable para el proceso local, y el perfil Atlas expiró. Cero escrituras de aplicación, modificaciones de red o cambios de credenciales. Falta verificar en Atlas autorizado cuentas/sesiones, organizaciones/invitaciones/membresías, proyectos, roles efectivos, aislamiento, reinicio y cifrado administrado con el código de esta rama.

[Mapbox](evidence/providers.json): token presente como sensible, selector permanente deshabilitado; **no se leyó ni probó de nuevo el token**. No se presenta el 401 histórico como resultado actual. La alternativa demo conserva el catálogo oficial y Nominatim explícito con atribución ODbL, ámbito Medellín/Colombia fijo, caché y coordinación de frecuencia. El modo alojado exige el lease Mongo compartido; la coordinación por proceso se permite exclusivamente en la visita local de una sola instancia. Las direcciones ambiguas o numeradas requieren confirmación; no se certifica un predio.

El repositorio demo está preparado para colección Mongo exclusiva, Hebra y expiración de 30 minutos; el acceso se rechaza al vencer y la eliminación TTL es asíncrona. El modo RAM está prohibido en Vercel/producción y no aparece como fallback ante un fallo de Atlas. La característica permanece deshabilitada por defecto; este mandato no habilita visitantes reales.

Para desbloquear Atlas: renovar `backstage-preview` con permisos existentes y ejecutar el verificador donde esté disponible el secreto sensible de staging, conservando su protección. No convertirlo a texto legible, extraerlo de builds ni compartir claves en chat. La [auditoría](AUDIT.md) precisa usuario, base, destino y lecturas administrativas necesarias. Para Mapbox, falta acceso autorizado a la cuenta/configuración y prueba acotada desde un runtime autorizado, respetando sus condiciones y restricciones.

## Ejecutar y revisar

```powershell
npm --prefix frontend run build
node backend/scripts/demo-local.js --local
# Abrir http://127.0.0.1:4175/demo
```

El lanzador sirve el mismo programa solo en `127.0.0.1`, con escenario temporal cifrado, sin Atlas ni supervisor operativo. Se cierra con Ctrl+C. `--port 4180` permite elegir otro puerto local y `--check` verifica el plan sin iniciar un servicio. No necesita Python para usar los datos curados y análisis demo; Python se usa para la ciencia existente y reproducir conversiones geográficas.

Ejecutar desde el checkout de entrega **`BACKSTAGE-3.1.0/.vercel/github-publication/repository`**, donde está la rama independiente. El checkout original con trabajo local permanece intacto. La URL de loopback permite revisión en este equipo y no es un enlace público compartible.

Pruebas: `node backend/scripts/run-regression.js --test-concurrency=1`, `npm --prefix frontend test`, `npm --prefix frontend run test:core-ui`, `npm --prefix frontend run test:explorer-ui` y `npm --prefix frontend run test:demo-ui`. Las suites de navegador/ciencia deben ejecutarse secuencialmente en este equipo. [Entorno científico, alcance y archivos históricos](evidence/README.md) y [reproducción de la adquisición pública](GEODATA.md).

La entrega queda en commits locales de `stabilization/demo-1-20261109`, descendientes de `8395e2a`; el hash final se comunica con la entrega y se obtiene con `git log -1`. No hay cambios remotos que revertir. Aceptación humana, Atlas real, carga alojada y autorización de publicación quedan pendientes/bloqueados según la matriz. GIO integral, GeoMerge/GeoSync, mensajería y fases posteriores permanecen en el backlog, **sin iniciarse**.
