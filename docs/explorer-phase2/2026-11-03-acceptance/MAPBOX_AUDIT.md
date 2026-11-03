# Diagnóstico de búsqueda y Mapbox — cierre de Fase 2

Revisión del 3 de noviembre de 2026 sobre `96a2659`, rama `explorer/phase2-20261102`. Alcance limitado al proveedor existente, la búsqueda y sus errores; sin activación, despliegue, cambio de proveedor ni modificaciones de credenciales o infraestructura.

## Evidencia actual e histórica

| Observación | Estado | Evidencia y límites |
| --- | --- | --- |
| Proyecto dedicado y protección Preview | APROBADO | Consulta de solo lectura al proyecto esperado `backstage-staging-api`; se conserva su protección. [Comprobación actual](evidence/mapbox-readonly.json). |
| Selector actual de proveedor | APROBADO | En Preview existe `MAPBOX_ACCESS_TOKEN`; `MAPBOX_GEOCODING_PERMANENT=false` y no existe `SOI_PHOTON_URL`. La presencia de una variable no acredita una cuenta autorizada ni un servicio disponible. |
| Inspección de la credencial actual | BLOQUEADO | Vercel declara la variable `sensitive`, visibilidad `secret`. La lectura específica devuelve `decrypted:false` y omite su valor. No se degradó la protección ni se buscaron copias en artefactos de build o historiales. |
| Rechazo HTTP de Mapbox | BLOQUEADO | La [prueba histórica](../../stabilization/2026-11-02/evidence/provider-diagnostic.json) obtuvo 401 tanto con almacenamiento temporal como permanente. La [configuración histórica](../../stabilization/2026-11-02/evidence/geocoding-configuration.json), fechada `2026-11-01T22:43:40.462Z`, deshabilitó el selector permanente. No hubo una nueva solicitud Mapbox hoy: `requests:[]` en la comprobación actual. |
| Restricciones, dominios, permisos y consumo de la cuenta | BLOQUEADO | No existe sesión administrativa de Mapbox disponible para inspeccionar esos controles. No se infieren del prefijo del token ni del código 401 histórico. |
| Integración del campo de búsqueda | APROBADO en aislamiento | `TerritoryLiveBar` consulta capacidades al abrir; solo solicita sugerencias cuando `autocomplete=true`, a partir de 3 caracteres, con espera de 600 ms y cancelación de consultas obsoletas. La búsqueda explícita sigue siendo independiente; un error conserva el territorio seleccionado. Las pruebas de navegador emplean API aislada declarada. |
| Autocompletado real en Preview | BLOQUEADO | El selector permanente está deshabilitado y el token actual no es inspeccionable. Ninguna prueba aislada certifica su activación remota. |

La fecha del directorio histórico es el 2 de noviembre; las marcas UTC de sus pruebas identifican cuándo se ejecutaron realmente. El 401 no se presenta como una respuesta nueva del 3 de noviembre.

## Causa y clasificación

La integración tiene endpoint y parámetros de Geocoding v6 implementados, validación WGS84, atribución y selección explícita. El bloqueo remoto conocido es de autorización del proveedor; el selector permanente deshabilitado impide actualmente anunciar sugerencias. La credencial protegida no puede volver a probarse desde este proceso local. No existe evidencia nueva para atribuir el fallo a CORS, dominios, cuota o una caída del proveedor.

Según la documentación oficial, 401 corresponde a token ausente o inválido, 403 puede indicar problemas de cuenta o restricciones URL y 429 indica límite de uso. El almacenamiento permanente requiere condiciones de cuenta y la documentación vincula los resultados a mapas Mapbox. Es necesario revisar esas condiciones con el titular antes de habilitarlos sobre el mapa existente MapLibre/OpenFreeMap; esta auditoría no es un dictamen jurídico ni autoriza un cambio de motor. [Geocoding API](https://docs.mapbox.com/api/search/geocoding/).

Las restricciones URL pueden bloquear solicitudes desde servidor sin un origen permitido. No se eliminaron ni se suplantaron cabeceras para evitarlas. [Gestión de tokens y restricciones URL](https://docs.mapbox.com/accounts/guides/tokens/).

## Defecto confirmado y corrección local

En `96a2659`, `geography.service.request()` transformaba indiscriminadamente HTTP 401, 403, 429, errores de red y tiempos de espera en la misma frase «Mapbox no está disponible». La ruta geográfica **tiene su propio manejador de errores**, que preserva los mensajes `ApiError` conocidos; no pasa estos casos por el manejador global.

Se corrige únicamente esa pérdida de diagnóstico:

| Fallo de la consulta Mapbox | Código público nuevo | Respuesta HTTP de Backstage |
| --- | --- | --- |
| HTTP 401 del proveedor | `GEOCODER_TOKEN_REJECTED` | 503; indica revisar la credencial con el administrador. |
| HTTP 403 del proveedor | `GEOCODER_ACCESS_DENIED` | 503; indica revisar cuenta y restricciones de acceso. |
| HTTP 429 del proveedor | `GEOCODER_RATE_LIMITED` | 503; informa de la limitación y permite reintentar. |
| Tiempo de espera | `GEOCODER_TIMEOUT` | 503; conserva el mapa y comunica la demora. |
| Red o indisponibilidad restante | `GEOCODER_UNAVAILABLE` | 503; comunica el fallo sin una ubicación de reemplazo. |

`backend/utils/geocoderFailure.js` contiene una lista cerrada de códigos y textos constantes. El manejador de `geography.routes.js` reconstruye el mensaje desde ese catálogo: incluso si una capa sobrescribe `error.message`, no copia URLs, tokens, cuerpos del proveedor, cabeceras ni detalles de transporte. No se leen cuerpos de respuesta de Mapbox cuando su HTTP falla. El estado 401 de la sesión de Backstage permanece distinto de un 401 del proveedor.

Se conserva HTTP 503 para el contrato de indisponibilidad geográfica. El manejador global, los errores 500 ajenos, las guardas de autenticación y membresía y los demás proveedores no cambian. No se activa un fallback automático que oculte el diagnóstico ni se producen lugares inventados.

Prueba dirigida ejecutada: **7 aprobadas, 0 fallos**, incluyendo dos nuevas regresiones en `backend/domain/originMapbox.test.js` y `backend/routes/soiGeo.routes.test.js`. Cubren estados diferenciados, errores de red con una URL que contiene una credencial de prueba, tiempo de espera, alteración del mensaje interno, catálogo público fijo y preservación del 500 desconocido. Estas son pruebas unitarias y HTTP locales aisladas, sin Mapbox real ni Atlas. La ejecución completa y sus registros pertenecen al informe de aceptación del incremento.

## Alternativa real que se conserva

Con `MAPBOX_GEOCODING_PERMANENT=false`, la búsqueda explícita usa el adaptador Nominatim existente. El usuario escribe una consulta y pulsa **Buscar lugar**; confirma el resultado y se muestra su atribución. Las direcciones numeradas sin coincidencia de dirección se marcan como no verificadas y requieren aclaración. No se declara identificado un predio por resolver una calle.

Esta alternativa no ofrece autocompletado público: Nominatim lo prohíbe. El código conserva una espera compartida de una solicitud por segundo y un lease en MongoDB entre instancias; si Atlas no está disponible, falla de forma cerrada. Su uso público se limita a tráfico moderado, sin garantía de disponibilidad ni búsqueda exhaustiva. [Política oficial de Nominatim](https://operations.osmfoundation.org/policies/nominatim/).

Una consulta HTTP directa al servicio público acredita únicamente ese proveedor. La búsqueda autenticada completa de esta rama requiere Atlas operativo para el lease, sesión, organización y permisos; no queda certificada por esa consulta ni por las respuestas aisladas del navegador.

## Acciones concretas para desbloquear

1. Validar en un entorno de ejecución de staging autorizado que ya tenga acceso a la variable protegida, o suministrar el secreto de staging mediante un mecanismo seguro en memoria. No es necesario hacer legible una variable `sensitive`, pegar claves en el chat ni extraerlas de builds históricos.
2. Obtener acceso de lectura a la cuenta Mapbox para revisar vigencia del token, restricciones URL, autorización de almacenamiento permanente, condiciones aplicables al mapa, límites y consumo. No se necesita autorizar cambios de producción ni contratar servicios para documentar esos controles.
3. Ejecutar una solicitud acotada, conservar solo HTTP/código/clase de resultado y comprobar la ruta autenticada completa con una organización de prueba. Si no se autoriza la integración, conservar **Buscar lugar** con Nominatim y sus límites.

**Resultado de este diagnóstico:** mensajes locales corregidos y alternativa documentada; **autocompletado real BLOQUEADO**. No se afirma que se haya corregido la credencial ni que la Fase 2 esté aceptada por el propietario.
