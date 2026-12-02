# DORSEY: certificación final y decisión de Preview

**2 de diciembre de 2026, America/Bogota.** Rama `feature/dorsey-20261115`. HEAD inicial `b6c522d801a769689f38717980a43416149ceae2`; código del incremento `9c0d1a60ab613678baab5641898100a64cb85142`. Árbol limpio al inicio. Se preservaron el checkout original y el [informe anterior](../2026-12-02-certification/REPORT.md).

## Decisiones

| Destino | Decisión | Motivo |
| --- | --- | --- |
| **DORSEY** | **BLOQUEADO para certificación integral** | Núcleo y capacidades existentes validados; los escenarios obligatorios A/B solo se cumplen parcialmente y falta aceptación humana del propietario |
| **PREVIEW** | **NO LISTO** | Falta una referencia de entorno exigida, acreditar custodia/separación alojada, reversión alojada y aceptación humana |
| **PRODUCCIÓN** | **NO APTA** | No hay aceptación operativa completa ni autorización productiva |

No se necesita reconstruir DORSEY. No se identificó un defecto nuevo del motor en la ejecución actual. Se corrigió únicamente una sincronización defectuosa de su prueba de navegador. La certificación termina con estas decisiones; no inicia otra fase, no crea funciones nuevas y no autoriza publicar.

## Línea base y resultados reproducidos

Se verificaron **148/148 hashes** del manifiesto anterior y la continuidad de las fuentes de runtime entre `9c0d1a6` y el HEAD inicial. Los resultados previos se identificaron por commit, entorno, registros y fecha; no se copiaron como una ejecución nueva.

| Verificación nueva | Resultado | Evidencia |
| --- | --- | --- |
| Regresión backend | **630 aprobadas, cero fallos, una integración externa optativa omitida** | [Registro y entorno](evidence/backend/regression-run.json), [salida](evidence/backend/regression.txt) |
| Frontend | **100 aprobadas** | [Informe frontend](FRONTEND_CERTIFICATION.md) e índice [FRONTEND_EVIDENCE.json](FRONTEND_EVIDENCE.json) |
| Build | **Código de salida 0** | Evidencias frontend; se conserva el aviso de tamaño de chunks |
| Navegador | **80 aprobadas**: 15 DORSEY y 65 nativas | Evidencias nuevas de DORSEY, navegación, cuenta, identidad, comparador y Explorador |
| Accesibilidad técnica | **13 auditorías DOM aprobadas** | Alcance acotado a controles, referencias, foco y visibilidad; no es certificación WCAG integral |
| Dependencias completas | **Cero avisos conocidos en backend y frontend** | [Auditorías nuevas](evidence/dependencies/audit-run.json), sin actualizar paquetes |
| Protección alojada | **Cuatro desafíos anónimos 302 y dos proyectos de staging protegidos** | [Evidencia](evidence/hosted/anonymous-protection.json) |
| Atlas administrativo | **Usuario mínimo, red y limpieza verificados por nueva lectura** | [Evidencia](evidence/hosted/atlas-control-plane.json) |
| Compatibilidad para reversión | **Ocho comprobaciones locales aprobadas** | [Alcance y procedimiento](ROLLBACK.md); no equivale a rollback alojado |
| Integridad de los paquetes preparados | **359 archivos API y 210 web verificados de nuevo** | [Resultado local](evidence/package-integrity.json); no se reutiliza la decisión de preparación del plan histórico |

Las **25 verificaciones reales de Atlas anteriores** terminaron el 2 de diciembre a las 12:14 America/Bogota con el mismo runtime y limpieza confirmada. Se mantienen como antecedente identificado: TLS, cifrado/AAD, reinicio independiente, TTL lógico/físico, concurrencia, idempotencia, rollback transaccional, revocación y auditoría. **No se repitieron escrituras ni se reabrió la red en esta certificación.** Las pruebas locales actuales usan sus adaptadores aislados declarados.

## Matriz de certificación

| Área | Estado | Evidencia y límite |
| --- | --- | --- |
| Backend matemático DORSEY | VALIDADO | Elegibilidad, relevancia, dependencias, incompatibilidades, presupuestos, determinismo y manifiestos conectados con las rutas/servicios ejecutados |
| Identidad y autorización contextual | VALIDADO | Cuenta personal sin membresía; organización propia; colaborador externo con concesión; cambio de profesión sin privilegios; rechazo entre organizaciones |
| Composición frontend | VALIDADO | Consume manifiestos reales; componentes registrados; sin dashboards inventados por profesión |
| Precarga | VALIDADO | Código estático autorizado, presupuestos y cancelación; sin crear proyectos, publicar, enviar mensajes ni cambiar permisos |
| Ciclo de vida y continuidad | VALIDADO | Preparación sin escrituras, apertura intencional, suspensión, recuperación e invalidación con revalidación de permisos |
| Persistencia | VALIDADO en el alcance probado | Regresión aislada nueva y antecedente Atlas íntegro de código idéntico; operación del candidato alojado todavía no probada |
| Escenario A: individuo | PENDIENTE en su totalidad | Feed personal funciona; no existe directorio profesional verificado ni gestión personal de oportunidades acreditada |
| Escenario B: profesional | PENDIENTE en su totalidad | Perfil/contexto y proyecto externo autorizado funcionan; las capacidades profesionales pendientes no se sustituyen por Feed |
| Escenario C: organización | VALIDADO técnicamente | Miembros, proyectos/recursos y autoridad de la organización probados; no concede rol global |
| Escenario D: cambio de contexto | VALIDADO técnicamente | Misma identidad, estado y permisos contextuales comprobados sin mezcla de organizaciones |
| Escenario E: necesidad nueva | VALIDADO técnicamente | Recomposición desde capacidades existentes; profesión declarada no crea funciones ni autoridad |
| Responsive y revisión visual | VALIDADO en automatización e inspección | [Revisión visual](VISUAL_REVIEW.md); 320 px conserva mayor densidad y selectores abreviados |
| Aceptación humana de escritorio | PENDIENTE | No hubo sesión nueva de revisión del propietario; protocolo preparado |
| Aceptación humana en móvil físico | PENDIENTE | No hubo dispositivo físico observado; la emulación no se usa como aprobación |
| Protección Vercel de staging existente | VALIDADO | Configuración `all` y desafíos sin credenciales; no es un despliegue del candidato |
| Variables requeridas del candidato | FALLIDO | No figura `BACKSTAGE_PRODUCTION_TARGET_SHA256` en la API |
| Separación/custodia/rotación alojada | BLOQUEADO | Ámbitos y proyectos distintos no prueban valores de claves distintos ni recuperación; falta evidencia del responsable |
| Atlas: principal y restricciones actuales | VALIDADO en control administrativo | Un rol `readWrite` en su base y clúster; una `/32`, sin acceso universal ni residuos de prueba |
| Rollback local de compatibilidad | VALIDADO | Ensayo aislado con estado sintético y claves efímeras conservadas; no restaura un respaldo completo |
| Rollback de la pareja alojada | BLOQUEADO | Cambiar/republicar despliegues o alias requiere autorización; no se ejecutó |
| Producción y publicación | NO APLICA como acción autorizada | No se ejecutaron push, merge, despliegue, cambio de alias, claves ni reglas de red |

El ranking de oportunidades **territoriales** existente en GeoInsights no equivale a un directorio de profesionales o a gestión de encargos personales. Esta diferencia se documenta para A/B; el mandato prohíbe desarrollarla como parte de la certificación. Las limitaciones declaradas del catálogo no se presentan como operaciones realizadas.

## Hallazgos y corrección puntual

1. **Prueba de navegador tras recargar:** el control de vista ya podía estar presente mientras el menú de herramientas aún no estaba disponible. Dos intentos con la aserción inmediata fallaron y se conservaron. Se añadió la espera acotada existente sobre el control visible, sin aumentar el timeout ni retirar ninguna aserción. El recorrido posterior aprobó las 80 comprobaciones. Esto corrige la sincronización del harness, no modifica el producto. No se atribuye al ensayo verde una duración de espera que no midió.
2. **Referencia productiva ausente:** la nueva lectura de variables identificó la ausencia del nombre exigido por la preparación del candidato. Se detuvo esa operación de configuración; no se inventó una huella ni se copiaron secretos. [Permisos/evidencias mínimos pendientes](HOSTED_SECURITY.md).
3. **Diferencia entre URL y alias:** los alias actuales de staging corresponden a `ce18b6d`; las últimas parejas Preview inmutables se atribuyen históricamente a `1f84b78`. Ambos difieren del candidato local. El procedimiento de reversión los identifica por separado y no asume que el último despliegue controla el alias.

Los proyectos, protección y metadatos de variables de los cuatro proyectos Vercel se comprobaron dos veces y coincidieron. Se registraron los cuatro alias mediante lectura. Producción no se modificó ni se consultaron sus documentos. No se descifraron ni expusieron valores secretos. [Auditoría alojada](HOSTED_SECURITY.md).

## Reproducción y cierre

Los informes de [backend](BACKEND_CERTIFICATION.md), [frontend](FRONTEND_CERTIFICATION.md), [seguridad alojada](HOSTED_SECURITY.md), [reversión](ROLLBACK.md) y [aceptación humana](HUMAN_ACCEPTANCE.md) contienen comandos, entornos, casos, riesgos y límites. Se usan Node/Python y dependencias ya existentes; no se incorporó Docker, VELA, infraestructura ni motores nuevos.

Para repetir localmente: `node backend/scripts/run-regression.js --test-concurrency=1`; `npm test` y `node node_modules/vite/bin/vite.js build` en frontend; después los harnesses `dorsey-browser.mjs`, `core-browser-regression.mjs` y `soi-browser-smoke.mjs --explorer-phase2` secuencialmente, con destinos de evidencia nuevos dentro de `docs`. No se debe apuntar esos fixtures a Atlas ni copiar variables de producción.

Única fuente modificada: `frontend/scripts/origin-browser-scenarios.mjs`, fijada en el commit local **`2dd6ef03d38867adb062694c7c287dc981cb5afb`**. El runtime sigue siendo el de `9c0d1a6`; `b6c522d` es el cierre documental previo. El resto de esta entrega son informes y evidencias nuevas, más la actualización del índice de preparación. [Archivos y hashes](FILES_AND_HASHES.json) identifican el alcance. El commit documental de cierre se registra por encima de `2dd6ef0` en `git log`; no se hizo push.

**Recomendación técnica:** conservar el candidato local y el Preview bloqueado. Para solicitar autorización faltan cerrar los escenarios A/B o acordar explícitamente su alcance, aportar la evidencia alojada indicada, comprobar reversión autorizada y realizar la aceptación del propietario en escritorio y móvil físico. Este informe no autoriza esas mutaciones ni inicia su desarrollo.
