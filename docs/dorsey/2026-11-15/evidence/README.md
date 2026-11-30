# Evidencias de la entrega local

Los timestamps de ejecución son UTC. El cierre documental corresponde al 29 de noviembre de 2026 en America/Bogota. Las pruebas utilizan datos sintéticos identificados y no certifican Atlas ni producción.

- `validation/backend-baseline.txt`, `frontend-baseline.txt`: línea base, 553 backend y 80 frontend aprobadas; una integración externa optativa omitida.
- `validation/backend-gate-final.txt`: 586 aprobadas antes de autorizar el desarrollo frontend, cero fallidas y una omitida.
- `validation/backend-final.txt`: 608 aprobadas, cero fallidas y una omitida.
- `validation/frontend-final.txt`, `frontend-build.txt`: 94 aprobadas y compilación Vite correcta.
- `validation/mongo-plan.txt`: plan de índices, sin aplicación ni conexión real.
- `validation/composer-performance.json`: 200 ejecuciones del compositor/validador reales sobre decisiones sintéticas explícitas; no es prueba de carga.
- `validation/original-checkout.json`: rama, HEAD y cantidades de cambios preexistentes preservados en el checkout original.
- `browser/dorsey-browser.json`: doce recorridos con Express, React, Identity, políticas, compositor y Hebra reales; adaptador Mongo aislado declarado; sin intercepción de API ni manifiestos precalculados. Incluye decisiones, peticiones sin cuerpos/credenciales, tiempos, medidas y capturas.
- `regression/origin-browser.json`: 21 comprobaciones del inicio y navegación nativos.
- `regression/account-security-browser.json`: 13 comprobaciones de seguridad de cuenta con fixtures explícitos de API/correo, sin envío real.
- `regression/comparison-regression.json`: cinco comprobaciones del comparador existente.
- `regression/identity-continuity-browser.json`: siete comprobaciones de identidad, Feed personal e invitaciones.
- `regression/explorer/explorer-phase2-browser.json`: 19 comprobaciones del Explorador, con API y DEM aislados declarados y cartografía pública real; siete tamaños de pantalla.
- `regression/harness-*.json`: metadatos del harness heredado. Sus listas genéricas no se suman como pruebas adicionales; los conteos anteriores proceden de los reportes específicos.
- `iterations/` y `regression/initial-native/`: resultados iniciales y preservación exacta de artefactos históricos tras archivar las nuevas ejecuciones. Los fallos no se cuentan como aprobados.

El [inventario y los hashes](../FILES_AND_HASHES.json) enlazan fuentes y evidencias con el commit local de implementación. Los logs textuales omiten secretos; la revisión de patrones se limita a los archivos de esta entrega y no se presenta como garantía absoluta de detección.

Los logs se transcriben a UTF-8 conservando el espaciado capturado de la consola. La regla local de atributos omite únicamente la comprobación de espacios en archivos `.txt` de evidencias; no deshabilita comprobaciones del código fuente ni de la documentación.
