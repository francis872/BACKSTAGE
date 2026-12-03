# Cierre dirigido de bloqueos DORSEY

**2 de diciembre de 2026, America/Bogota.** Rama `feature/dorsey-20261115`; HEAD inicial `2551b4cc87ee1ffadece37b5f562c51090e1f2b1`, árbol limpio. Se contrastaron la certificación final y la aceptación posterior, sus commits y evidencias; se conservan los informes originales. No se reconstruyó el motor ni se inició otra fase de producto.

## Resultado concreto

**B-02 quedó VALIDADO técnicamente** sobre `analysis_runs`, el modelo equivalente ya existente. El nuevo mandato especificó diez operaciones, evitando exigir una entidad adicional por el nombre «expediente». La verificación real en Atlas aprobó creación por un `analyst` autorizado, persistencia, consulta, cierre/reapertura de sesión, recuperación, edición con revisión, permisos por organización/proyecto, concesión/revocación, rechazo de terceros y conservación de referencias. No certifica un avalúo, firma ni habilitación profesional.

Se añadió solo un helper de verificación y una prueba de integración; el producto no cambió. **27 pruebas seleccionadas aprobaron**, incluida esa integración; **diez comprobaciones reales B-02 en Atlas aprobaron**. No se repitieron indiscriminadamente las 630/100/80 anteriores ni se contabilizan como resultados nuevos.

| Destino | Decisión |
| --- | --- |
| DORSEY | **BLOQUEADO** |
| PREVIEW | **NO LISTO** |
| PRODUCCIÓN | **NO APTA** |

La [matriz de seis requisitos](REQUIREMENTS_MATRIX.md) identifica exactamente qué se cerró y qué requiere intervención. Todos deben estar validados para solicitar autorización de despliegue; ninguna solicitud concede permiso para ejecutar el despliegue.

## Ejecuciones nuevas y permisos

- **A-03:** inspección dirigida de diez puntos, 19 contratos y nueve artefactos. No se encontró un recorrido completo de profesionales/perfiles públicos/oportunidades personales. Los filtros opcionales inexistentes no se imponen como requisitos adicionales. No existe un buscador reutilizable que permita una corrección mínima. El propietario decidió expresamente **mantener A-03 bloqueado, sin desarrollarlo**; se conserva el alcance A/B completo. [Evidencia](A03_EVIDENCE.md).
- **B-02:** HTTP y servicios nativos sobre Atlas real de staging, con TLS válido, datos sintéticos y usuario efímero `readWrite` solo sobre una base nueva de ensayo. El perfil «arquitecto» no otorga el rol; este se asigna mediante Identity con autorización organizacional persistida. [Resultado final](evidence/b02/atlas-final-result.json).
- **INF:** nueva auditoría GET de los cuatro proyectos Vercel, ámbitos de variables, cuatro desafíos SSO y control Atlas. Con autorización expresa, se leyeron nueve nombres Config/legacy `encrypted` en memoria y solo se conservaron comparaciones, no valores. Nombres de base distintos y referencias web/backend correctas quedaron acreditados; Secrets efectivos/custodia y referencia productiva siguen pendientes. [Informe](INFRASTRUCTURE_REPORT.md).

La lectura `encrypted` fue rechazada inicialmente por la revisión automática por posible acceso a secretos sin permiso específico; no se ejecutó en ese momento. El propietario aprobó después la lista exacta y su tratamiento en memoria, y se completó exclusivamente esa lectura. También autorizó el ensayo B-02 aislado, consulta de IP y una `/32` por hasta dos horas. En una respuesta posterior, «continua», autorizó el ensayo OPS-01 condicionado descrito en su pregunta específica. El permiso no elimina las precondiciones ni autoriza despliegue o aceptación humana en su nombre. [Autorizaciones registradas](evidence/owner-authorizations.json).

## Limpieza y trazabilidad de B-02

Se retiraron las 14 colecciones propias y el usuario efímero. La primera retirada de la regla de red quedó sin confirmar, por lo que el coordinador conservó su resultado global bloqueado pese a los diez checks aprobados. Una segunda comprobación verificó la eliminación de esa única `/32` y la conservación de las reglas anteriores. Se preservan [ejecución original](evidence/b02/atlas-execution.json), [retirada de red](evidence/b02/network-cleanup.json) y [consolidación final](evidence/b02/atlas-final-result.json). No se oculta el incidente ni se repiten las operaciones para borrar su historia.

La base pertenecía exclusivamente al ensayo y su limpieza verificó nonce/sentinel y allowlist. No se usó `dropDatabase` ni se tocaron documentos operativos o producción. Se generaron claves sintéticas de prueba en memoria; ningún Secret activo se rotó ni se copió de producción a Preview.

## Trabajo detenido en los puntos no autorizados o no acreditados

**A-03** permanece bloqueado por decisión expresa del propietario, sin desarrollo; el alcance A/B completo sigue siendo obligatorio y no se propone una reducción para publicar. **INF-01/02** requieren la referencia/atestación del operador y custodio identificadas en el informe, sin pedir claves en el chat. **HUM-01** dispone de una hoja concreta que separa pruebas y declaraciones; la respuesta «hazlo» no aportó conformidad por criterio, metadatos ni evidencia de escritorio y móvil físico, por lo que continúa pendiente. **OPS-01** recibió autorización condicionada: la comprobación alojada de solo lectura revisó once condiciones, validó ocho de metadatos y detectó tres bloqueos. Se detuvo antes de la primera reasignación, con cero cambios de alias. [Resultado de preflight](evidence/ops/preflight-authorized.json).

El plan autorizado de rollback contempla montar temporalmente el par existente `1f84b78` y regresar al baseline servido `ce18b6d`, con cuatro asignaciones nominales y hasta dos adicionales de reposición ante fallo. Faltan canario y cuentas nativas autorizadas en la base servida, compatibilidad de configuración y claves históricas, y acreditación completa de aislamiento/custodia. Estas precondiciones bloquean cualquier mutación; no se ejecutó la reversión. El mecanismo entre esas versiones anteriores tampoco certifica rollback del candidato DORSEY `9c0d1a6`, todavía sin alojamiento. [Plan y autorización](OPS01_ROLLBACK_PLAN.md).

## Reproducción y archivos

El helper y la prueba de integración están fijados en el commit local **`4ee1e99ceb48bff0667ac78e5c3a882cf016ca1f`**. Ese commit se creó después del ensayo y coincide por SHA-256 con el helper ejecutado. El [coordinador exacto](evidence/b02/coordinator-source.txt) queda como artefacto de auditoría, no como módulo del producto ni un comando que deba ejecutarse sin el contexto y autorización indicados.

Regresión focal reproducible:

```powershell
node backend/scripts/run-regression.js domain/dorseyB02Certification.test.js domain/dorseyAuthorization.test.js domain/dorseyHttp.test.js domain/dorseyWorld.test.js
```

Se mantienen la tecnología MongoDB, Identity, Security y Hebra existentes; no se añadió Docker, un buscador ni otro sistema de expedientes. El [registro de incidencias](INCIDENTS.md) y [FILES_AND_HASHES.json](FILES_AND_HASHES.json) documentan cambios, verificaciones y límites. Los commits son locales: sin push, merge, despliegue ni cambios de producción.

La ejecución termina con un bloqueo técnico cerrado, evidencia de infraestructura ampliada y las intervenciones restantes concretadas. No se inicia otro ciclo de desarrollo para rellenar funcionalidades que este mandato prohíbe crear.
