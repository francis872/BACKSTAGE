# Plan y resultado de reversión

**Estado de la reversión alojada: BLOQUEADO POR AUTORIZACIÓN.** No existe autorización específica ni se ejecutó una conmutación alojada. Se verificaron los hashes de las evidencias anteriores; no se repitieron sus ocho comprobaciones locales ni se accedió a Vercel o Atlas durante este cierre. [Registro de reutilización](evidence/hosted-rollback-reuse.json).

## Origen y destinos identificables

| Referencia real | API | Web | Uso permitido en este informe |
| --- | --- | --- | --- |
| Alias staging actualmente documentados | `dpl_3UCZHLatCJz2cnQ3EsA6gv9VNmnv` | `dpl_6c168X4e52wSU4DdvmKCmSkjFt6K` | Origen operativo/retorno de referencia, metadatos Git `ce18b6d`; no se cambió |
| Últimos Preview inmutables | `dpl_4mqxrPZZ6f6XdSmoommPx6JMmQkc` | `dpl_A5EqXg42X4uqUHXyGB73wpwvKLKr` | Inventario de posibles referencias, históricamente atribuidas a `1f84b78`; no son el par activo de alias |
| Preview inmutables anteriores | `dpl_G9LT67FngUh463xxKtrnsNKVcpXF` | `dpl_UBW2Kz1weV2SJpyHf8p4Xnq2UE5B` | Referencias anteriores identificadas; no constituyen un destino DORSEY compatible aprobado |
| Candidato DORSEY local | Sin ID alojado | Sin ID alojado | Runtime `9c0d1a6`; harness `2dd6ef0`, cierre documental `b8fccf0`; sin despliegue |

Los alias documentados son `backstage-staging-api.vercel.app` y `backstage-staging-web.vercel.app`. Sus mapeos, URLs inmutables y proyectos exactos están en [stability-and-aliases.json](../2026-12-02-final-certification/evidence/hosted/stability-and-aliases.json) y [alias-deployments.json](../2026-12-02-final-certification/evidence/hosted/alias-deployments.json). El [inventario del proveedor](../2026-12-02-final-certification/evidence/hosted/provider-metadata.json) identifica los otros cuatro despliegues `READY`, `preview`.

No se selecciona automáticamente el último despliegue como origen ni uno antiguo como destino seguro. La asociación histórica a `1f84b78` no sustituye una atestación actual de fuente/build/configuración. Tampoco acredita el vínculo efectivo entre la web y su API. **Aún no existe un par de IDs alojados para ensayar la reversión del candidato local ni un destino DORSEY anterior aprobado.** Un ensayo entre versiones anteriores podría comprobar el mecanismo del proveedor, pero no certificaría la compatibilidad del candidato sin esa evidencia adicional.

## Resultado local recuperado

La [ejecución local](../2026-12-02-final-certification/evidence/rollback/local-rehearsal.json) del 2 de diciembre, 17:47 UTC, registra ocho comprobaciones VALIDADO sobre HEAD `2dd6ef0`: igualdad de 15 fuentes; escritura/suspensión cifrada; lectura con la fuente anterior; reposición del candidato conservando estado; rechazo sin clave histórica y lectura con el anillo retenido; preferencias; contrato de pares; cero operaciones de negocio o red.

El recorrido fue `9c0d1a6 → fc0a0b5 → 9c0d1a6`, con adaptador Mongo en memoria explícito, claves efímeras y dependencias instaladas actuales. No prueba Vercel, Atlas real, TTL físico, reinicio independiente, restauración de backup ni custodia alojada. `fc0a0b5` conserva defectos/dependencias anteriores a las correcciones; compatibilidad de formato no lo aprueba como destino seguro. No hubo migración inversa: esquema Mongo e índices eran iguales en esas dos fuentes.

El [inventario local](../2026-12-02-final-certification/evidence/rollback/local-inventory.json) conserva fuentes actuales de 359/210 archivos y fuentes históricas de octubre de 307/198, con hashes de los archivos del manifiesto verificados. Son snapshots de fuentes; no se confunden con builds compilados anteriores del proveedor. El [modo plan del ejecutor](../2026-12-02-final-certification/evidence/rollback/legacy-plan-only.json) no realizó `--apply`.

## Prueba completa preparada, sin ejecución

1. Obtener autorización específica del propietario para un ensayo aislado de Preview: proyectos, alias, IDs, responsable y ventana exactos. La autorización para revisar o desplegar no concede por sí sola autorización para rollback.
2. Volver a capturar mediante lectura el par realmente servido como `origen`; fijar un `destino` anterior aceptado y su retorno. Acreditar fuente/build, `READY`, destino `preview`, proyecto correcto, protección y vínculo API/web. Si se pretende certificar DORSEY, fijar sus IDs reales cuando exista una publicación autorizada; no inventarlos a partir del commit local.
3. Comprobar configuración efectiva, claves históricas necesarias, sesión y revocaciones, base staging aislada, esquema/índices y material de recuperación. Utilizar solo datos sintéticos autorizados; no borrar colecciones/índices ni restaurar contadores o permisos antiguos.
4. Verificar antes de conmutar: barrera del proveedor y, con acceso autorizado, salud API/web, assets del build, rechazo nativo sin sesión y recorrido de un borrador cifrado. Un 302 SSO acredita protección, no salud funcional.
5. Solo con permiso de escritura expreso, efectuar el cambio en el ámbito aislado acordado y registrar respuestas/mapeos. La pareja API/web debe mantenerse coherente; la asignación de dos alias no es atómica. Validar estado, revisiones, autorizaciones, concesión revocada y cadena de auditoría.
6. Restaurar siempre el `origen` capturado, también ante un error, y repetir las validaciones. Conservar errores sanitizados, fechas, códigos HTTP, revisiones, hashes y mapeos antes/durante/después. Si falla el retorno, detener el ensayo y escalar; no probar versiones arbitrarias ni modificar producción.

El [procedimiento detallado anterior](../2026-12-02-final-certification/ROLLBACK.md) conserva los controles de cancelación y recuperación. No ejecutar `verify-staging-rollback.js --apply` con journals antiguos: modifica alias y presupone que su pareja aceptada es la realmente servida. Esa precondición no se acredita tomando simplemente los últimos despliegues.

## Bloqueos, permisos y evidencias mínimas

| Elemento | Estado actual | Para cerrar |
| --- | --- | --- |
| Ocho comprobaciones locales | EVIDENCIA VERIFICADA | Hash coincidente con el manifiesto anterior; no se ejecutaron de nuevo |
| Reversión alojada | BLOQUEADO POR AUTORIZACIÓN | Aprobación expresa del ensayo aislado, IDs efectivos y acceso para cambiar/restaurar exclusivamente los alias staging acordados |
| Destino compatible y configuración | BLOQUEADO | Atestación de fuente/build y vinculación API/web; claves históricas y permisos actuales verificables |
| Integridad y recuperación de datos | BLOQUEADO | Registro de canario sintético, revisiones y auditoría antes/después; respaldo/restauración separados cuando corresponda. No hay restauración completa acreditada |
| Registro de errores del ensayo alojado | SIN INFORMACIÓN DOCUMENTADA | No hubo ejecución; no se registra «cero errores» ni se fabrica una secuencia de retorno |

La revisión previa necesitó lecturas de proyectos, despliegues y alias. Una ejecución futura requiere además capacidad autorizada de asignar esos alias a IDs Preview acotados y restaurarlos, junto con acceso de revisor y cuenta nativa sintética. Tener credenciales capaces de escribir no sustituye la aprobación del propietario. No se solicitan secretos por chat ni se amplía la red para realizar el ensayo.

**Resultado: plan preparado y evidencia local trazada; rollback alojado BLOQUEADO POR AUTORIZACIÓN.** No se declara Preview listo ni producción apta.
