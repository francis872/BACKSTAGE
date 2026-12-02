# Seguridad de dependencias del frontend

Fecha: **2 de diciembre de 2026**, America/Bogota. Repositorio existente, rama `feature/dorsey-20261115`. Alcance exclusivo de este informe: dependencias del frontend y su regresión local. Sin build, navegador, cambios externos ni despliegue desde este subtrabajo.

## Resultado

| Comprobación | Estado | Evidencia |
| --- | --- | --- |
| Auditoría completa anterior, incluyendo desarrollo | FAIL | `evidence/frontend-security/audit-before.json`: 2 paquetes afectados, 1 high y 1 moderate; `npm audit` terminó con código 1 |
| Versión compatible verificada en registro primario | PASS | `registry-react-router-dom.json`: 7.18.7, dependiente exactamente de `react-router` 7.18.7 y Node >=20; proyecto declara Node 24.x |
| Actualización limitada de dependencias | PASS | `lock-scope.json`: únicamente `react-router-dom` y `react-router`, 7.18.3 → 7.18.7; entrada raíz actualizada a `^7.18.7` |
| Auditoría completa posterior | PASS | `audit-after.json`: 0 vulnerabilidades conocidas, 146 dependencias contabilizadas; código 0 |
| Regresión completa de frontend posterior | PASS | `tests-after.txt`: 100 PASS, 0 FAIL, 0 omitidas; código 0 |
| Nuevo build y recorridos del navegador | NOT TESTED por este subtrabajo | Deben ejecutarse sobre las dependencias corregidas; un build anterior no acredita esta versión |
| Seguridad general de la plataforma y producción | NOT TESTED por este subtrabajo | Un resultado limpio de npm audit no prueba ausencia de vulnerabilidades ni valida Atlas o producción |

Los archivos de evidencia de la tabla están en [evidence/frontend-security](evidence/frontend-security/). Las salidas se conservaron como UTF-8 sin BOM.

## Justificación y alcance del parche

Los avisos primarios [GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) y [GHSA-qhgm-jj2j-75wj](https://github.com/advisories/GHSA-qhgm-jj2j-75wj) identifican respectivamente consumo excesivo durante procesamiento de rutas en modos con servidor y contaminación de prototipos en deserialización. Ambos fijan la primera corrección de la rama 7 en **7.18.5**. La auditoría anterior también identificó [GHSA-mjj8-rxh9-q8f5](https://github.com/advisories/GHSA-mjj8-rxh9-q8f5), corregido desde 7.18.4.

El registro oficial de npm ofreció **7.18.7** como último parche 7.18.x consultado. Se eligió ese parche conservando la misma versión mayor y menor. El [changelog mantenido por React Router](https://github.com/remix-run/react-router/blob/v7/CHANGELOG.md#v7187) confirma las correcciones acumuladas y declara cambios de parche en esa rama. El código inspeccionado utiliza `BrowserRouter`; no se ejecutó una explotación ni se infiere de ese uso que los avisos puedan ignorarse.

La instalación específica fue `npm install react-router-dom@7.18.7 --save-prefix=^ --ignore-scripts --no-audit --no-fund`. No se utilizó `npm audit fix`. npm intentó avanzar también `set-cookie-parser` de 2.7.2 a 2.7.3; esa modificación ajena al alcance se devolvió a **2.7.2** y se reificó el árbol. La comparación estructural del lock y las versiones realmente instaladas confirmó que ningún otro paquete cambió. No se agregaron dependencias directas, scripts de instalación ni herramientas.

## Reproducción y límites

Desde `frontend`, se ejecutaron `npm audit --json` y `npm test` después de fijar el árbol. `audit-after.json` contiene el resultado completo, incluidas dependencias de desarrollo; no se utilizó `--omit=dev`. Las consultas al registro limitaron reintentos y tiempo de espera. El primer intento de consulta en el sandbox falló por acceso de red; la consulta y las operaciones necesarias se repitieron con la aprobación automática de la herramienta, sin cambiar cuentas ni permisos externos.

La regresión emitió la advertencia existente de Node sobre detección automática de módulos en archivos `.js`; las 100 pruebas terminaron correctamente. No se modificó la política de módulos del proyecto para silenciarla.

**Pendiente de coordinación:** reconstruir el frontend y repetir los recorridos de navegador sobre este lock. Se conservan separados los resultados de pruebas locales, aceptación humana, Atlas y producción. No se declara producción lista.
