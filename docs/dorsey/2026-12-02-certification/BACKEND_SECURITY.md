# Dependencias y comprobaciones de seguridad del backend

Fecha: 2 de diciembre de 2026. Checkout `feature/dorsey-20261115`, base `fc0a0b5`. Este incremento corrige tres avisos conocidos sin cambiar la arquitectura, las reglas de acceso ni los datos de Atlas. No despliega ni modifica producción.

## Hallazgos y correcciones

El [audit inicial](evidence/backend-security/audit-before.json) registró tres dependencias afectadas: una crítica, una alta y una moderada. Se consultaron los avisos oficiales y las cadenas instaladas antes de actualizar.

| Paquete | Antes → instalado | Cadena y compatibilidad | Aviso oficial |
| --- | --- | --- | --- |
| `cross-spawn` | `7.0.6` → `7.1.0` | `@vercel/functions` → `@vercel/oidc` → `@vercel/cli-exec` → `execa@5.1.1`; el rango del padre `^7.0.3` admite `7.1.0`. Se fija un override explícito. | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m): inyección de comandos al ejecutar archivos batch en Windows con argumentos no confiables. |
| `ws` | `8.21.3` → `8.23.1` | Dependencia directa y copia deduplicada de `@vercel/functions`. Se eleva el mínimo declarado a `^8.23.0`; el lock fija `8.23.1`. | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr): agotamiento de memoria mediante respuestas Pong automáticas; corregido desde `8.23.0`. |
| `qs` | `6.16.0` → `6.16.1` | Compartida por `express@4.22.3` y `body-parser@1.20.9`; ambos rangos `~6.16.0` admiten el parche. Se fija un override explícito. | [GHSA-6pq8-jhm2-2vcw](https://github.com/advisories/GHSA-6pq8-jhm2-2vcw): excepción al serializar determinados elementos con `arrayFormat: 'comma'`; corregido en `6.16.1`. |

Estos avisos describen condiciones de explotación de las bibliotecas. Su presencia en el árbol no demuestra por sí sola que todos sus caminos de explotación sean accesibles en BACKSTAGE.

La instalación utilizó `npm install --ignore-scripts --no-audit --no-fund`, con caché local de la tarea. No se ejecutó `npm audit fix` ni una actualización masiva. El [delta del lock](evidence/backend-security/lock-delta.json) muestra exclusivamente esos tres paquetes y el mínimo directo de `ws` en la raíz. Se conservó el override previo de `zod`. El [árbol posterior](evidence/backend-security/dependency-tree-after.json) confirma las versiones resueltas y su deduplicación.

## Verificación ejecutada

| Comprobación | Estado | Evidencia y alcance |
| --- | --- | --- |
| Audit completo del backend, incluidas dependencias de desarrollo | **PASS** | `npm audit --json`: **0 avisos** en 130 dependencias; el proyecto no declara dependencias de desarrollo. [JSON](evidence/backend-security/audit-after.json). |
| Cambio limitado a tres paquetes | **PASS** | [Delta del lock](evidence/backend-security/lock-delta.json) y [versiones anteriores](evidence/backend-security/dependency-targets-before.json). No se cambió ningún paquete no relacionado. |
| Pruebas focales de Dorsey, seguridad de cuentas, HTTP, integraciones, cabeceras, límites y WebSockets | **PASS** | **47 PASS, 0 FAIL, 0 SKIP**, con los paquetes corregidos instalados. [Salida completa](evidence/backend-security/focal-tests.txt). |
| Gates y diagnóstico sanitizado del ejecutor Atlas | **PASS local** | Siete casos incluidos en las pruebas anteriores: autorización explícita, destino, TLS, longitud de nombres, limpieza y omisión de mensajes/campos privados en errores. No equivalen a ejecución de Atlas. |
| Regresión completa posterior al cambio | **NOT TESTED** en este subinforme | La ejecuta el coordinador una vez congeladas todas las fuentes. No se reutiliza como resultado posterior una regresión ejecutada antes de instalar estos parches. |
| Producción, Vercel y pruebas de ataque contra servicios publicados | **NOT TESTED** | No se han desplegado estos cambios ni se han ejecutado ataques contra infraestructura externa. |

Las pruebas focales utilizan los routers y servicios nativos; cuando requieren Mongo aislado lo identifican como tal. Incluyen sockets HTTP reales en localhost para comprobar segregación de organizaciones, canales, roles persistidos, revocación y validez de tokens. Las verificaciones de Atlas real se documentan separadamente con sus propias evidencias y no se deducen de estas pruebas.

Comando focal ejecutado:

```powershell
node --test backend/domain/dorseyAtlasValidationSafety.test.js backend/domain/dorseyAuthorization.test.js backend/domain/dorseyWorld.test.js backend/domain/dorseyHttp.test.js backend/domain/accountSecurity.test.js backend/domain/accountSecurityHttp.test.js backend/domain/websocketIsolation.test.js backend/domain/platformSecurity.test.js backend/domain/integrationsSecurity.test.js
```

## Límites y mantenimiento

La [publicación oficial de cross-spawn 7.1.0](https://github.com/moxystudio/node-cross-spawn/releases/tag/v7.1.0) describe cambios de escape en Windows y rechazo de saltos de línea en argumentos de archivos batch. No se certifica aquí la compatibilidad de todos los scripts batch externos del operador. La [publicación de ws 8.23.1](https://github.com/websockets/ws/releases/tag/8.23.1) añade correcciones de validación de protocolos y manejo de errores dentro de la misma versión mayor.

Un audit sin avisos refleja el catálogo y el lock consultados en esta fecha; no sustituye una auditoría integral, pruebas de capacidad, custodia de claves, aceptación humana ni controles operativos de producción. Los cambios requieren regenerar los paquetes de Preview y repetir las verificaciones que correspondan antes de cualquier autorización de despliegue.

## Verificaci?n coordinada final

La regresi?n completa posterior a estas dependencias termin? con **630 pruebas aprobadas, cero fallos y una integraci?n externa opcional omitida**. [Transcripci?n](evidence/validation/backend-regression.txt). Atlas complet? 25 verificaciones reales y el navegador final 65 comprobaciones nativas m?s 15 DORSEY. Estos resultados no equivalen a una prueba de penetraci?n externa.
