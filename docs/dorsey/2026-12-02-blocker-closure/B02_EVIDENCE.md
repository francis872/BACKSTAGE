# B-02: expediente equivalente con el proyecto canónico existente

Se leyó el mandato de cierre definitivo completo. Rama `feature/dorsey-20261115`, HEAD inicial `2551b4cc87ee1ffadece37b5f562c51090e1f2b1`, runtime de producto `9c0d1a6`; el árbol estaba limpio al iniciar este incremento.

El modelo equivalente es **`analysis_runs` con `metadata.analysis_type: operational_project`**. Ya conserva nombre, objetivo, responsable creador, organización, territorio y referencias de análisis según el flujo nativo. No se creó otra entidad ni un módulo de expedientes. El mandato nuevo define diez operaciones verificables y admite un modelo equivalente: por tanto, el nombre «proyecto» no constituye un bloqueo.

La autorización profesional se prueba mediante una identidad nativa con membresía **`analyst`**, creada por el administrador del ensayo. Su perfil declarado `arquitecto` aporta contexto, no autoridad. No se añadió ni simuló un rol «profesional». El rol `viewer` y el actor de otra organización permiten verificar denegaciones independientes.

## Resultado focal local

**VALIDADO en integración local:** una prueba dirigida ejecutó las diez verificaciones con routers, Identity, sesiones, servicios, repositorios y cifrado nativos. El almacenamiento fue el **adaptador Mongo aislado declarado**, sin respuestas HTTP precalculadas ni conexión Atlas. No equivale a una nueva prueba de durabilidad física de MongoDB.

[Ejecución y versión](evidence/b02/local-execution.json), [salida completa](evidence/b02/local-focal.txt). Resultado: **1 prueba aprobada, cero fallos, cero omisiones**; duración de pruebas 2,357 s. No se repitió la suite completa.

| Operación obligatoria | Comprobación ejecutada | Resultado local |
| --- | --- | --- |
| 1. Identificar modelo | Proyecto canónico `analysis_runs`; registro operativo existente, sin entidad adicional. | PASS |
| 2. Crear con autoridad | `POST /analysis/projects` con sesión nativa `analyst` devuelve 201. `viewer` recibe 403; nombre obligatorio ausente recibe 400. | PASS |
| 3. Persistencia backend | Lectura directa de la colección y `GET /analysis/:id` coinciden en ID, creador, organización, objetivo y territorio. Queda un solo registro nuevo para esa creación. | PASS en el adaptador declarado |
| 4. Cerrar/reabrir sesión | `POST /auth/logout` invalida el token anterior: consultar devuelve 401. `POST /auth/login` emite otra sesión nativa, conserva identidad, recupera el mismo expediente y el perfil guardado. | PASS |
| 5. Editar contrato vigente | `PATCH /dorsey/projects/:id` guarda el nombre y aumenta la revisión; una consulta independiente recupera el mismo ID y revisión. | PASS |
| 6. Permisos contextuales | Membresía persistida decide el rol; `viewer` no edita; otra organización no lee mediante la ruta nativa; falsificar su cabecera no elige la organización propietaria. | PASS |
| 7. Tercero no autorizado | Lectura y edición ajenas rechazadas. Una concesión explícita abre solo ese proyecto para lectura; no permite editar ni leer otro expediente. Revocar vuelve a cerrar el acceso. | PASS |
| 8. Conservación | Tras editar y probar accesos ajenos, creador, organización, objetivo y hash de metadatos/territorio permanecen iguales. No se clona el caso de negocio. | PASS |
| 9. Errores y recuperación | Nombre vacío 400, revisión obsoleta 409, caso inexistente 404, ID inválido 404 opaco. El registro válido anterior sigue recuperable. | PASS |
| 10. Trazabilidad B-02 | El helper produce diez resultados `B02-01` a `B02-10`, sin tokens, contraseñas, URI ni contenido privado en sus resultados. | PASS |

La primera versión del verificador esperaba 400 para un identificador de proyecto no numérico. El guard nativo responde 404 para ocultar recursos inválidos/no disponibles. Se corrigió únicamente esa expectativa del ensayo y se conservó el [registro](evidence/b02/initial-verifier-expectation.json). No se identificó un defecto de producto ni se cambió su comportamiento.

## Comprobación con MongoDB real

Se preparó [verifyB02](../../../backend/domain/helpers/dorseyB02Certification.js) para recibir infraestructura Mongo del coordinador, sin abrir conexiones ni leer archivos de secretos:

```javascript
verifyB02({
  infrastructure, env,
  owner, other, // contextos de sesiones nativas vigentes, organizaciones distintas
  runId,
  recordCheck: async ({ id, status, evidence }) => { /* metadatos seguros */ }
})
```

El llamador debe establecer la autorización, el destino de pruebas exclusivo, la conexión, TLS y la propiedad de los actores. El helper crea dos identidades de ensayo (`analyst`, `viewer`), dos proyectos canónicos y una concesión de lectura que revoca. Los datos y auditorías quedan exclusivamente en el namespace de ensayo del coordinador, quien debe retirarlos. No borra colecciones ni cambia reglas de red.

Los servicios heredados se vinculan temporalmente a la infraestructura inyectada; debe ejecutarse en un proceso de pruebas dedicado. Los endpoints de autenticación y proyectos siguen siendo los nativos. El resultado del helper por sí solo no certifica que la infraestructura sea Atlas: esa identificación pertenece al preflight/control del coordinador.

**Antecedente al entregar el subinforme del verificador: PENDIENTE de ejecución real por el coordinador.** Este estado histórico quedó superado por el cierre coordinado real que se documenta al final. El resultado local no se presenta como prueba remota ni se reutiliza el ensayo anterior de 25 checks como si incluyera el nuevo recorrido de cierre/reapertura de sesión.

## Alcance de la conclusión

B-02 puede cerrarse sobre este modelo equivalente cuando queden acreditadas las diez operaciones en el entorno autorizado exigido. No necesita otra entidad, pantalla o etiqueta. El anterior bloqueo de definición ya tiene un contrato verificable en este mandato; solo deben conservarse las limitaciones que tengan evidencia concreta.

La edición probada corresponde al contrato existente de nombre/revisión; este ensayo no añade otros campos editables. Un expediente operativo persistente no se presenta como avalúo certificado, habilitación profesional, firma, contratación ni informe técnico firmado. La aceptación humana del propietario continúa siendo un criterio independiente.

Reproducción local focal:

```powershell
node --test backend/domain/dorseyB02Certification.test.js
```

Alcance de la preparación inicial del verificador: helper de verificación, prueba focal y este informe. Esa preparación no modificó producto, Atlas, credenciales activas, red, producción ni despliegues. El ensayo posterior autorizado y el commit local se documentan a continuación; no hubo push ni merge.

## Cierre coordinado real

**B-02: VALIDADO** para el modelo equivalente y las diez operaciones exigidas en este mandato. El ensayo posterior utilizó Atlas real de staging, TLS validado, usuario efímero `readWrite` limitado a su base y servicios HTTP nativos. No utiliza respuestas de fixture ni crea otra entidad de expediente.

[Resultado consolidado](evidence/b02/atlas-final-result.json): diez comprobaciones aprobadas; creación, consulta, logout/login, edición, organización, concesiones y revocación, rechazo de terceros, referencias conservadas y errores. [Regresiones relacionadas](evidence/b02/related-regression.json): **27 PASS, cero fallos**, incluyendo la nueva integración B-02. No se repitió la suite completa.

La ejecución original conserva un estado global bloqueado porque la primera retirada de la regla de red quedó sin confirmar. Los diez checks ya habían pasado y la limpieza de datos/usuario estaba verificada. Una nueva comprobación de retirada confirmó eliminación de la /32 propia y conservación de las reglas existentes; ambos registros se conservan sin sobrescribir el primero. Se retiraron 14 colecciones propias y el usuario. No se usó dropDatabase, no se tocaron datos reales ni secretos activos.

El [código exacto del coordinador](evidence/b02/coordinator-source.txt) se conserva como artefacto de auditoría, no como servicio del producto. Su ejecución requiere el contexto privado original, CLI administrativo autorizado y autorización nueva para cualquier repetición de admisión de red. El helper de comprobación está fijado en `4ee1e99ceb48bff0667ac78e5c3a882cf016ca1f`; el runtime del producto sigue correspondiendo a `9c0d1a6`. El commit del verificador es posterior a la ejecución y coincide por contenido SHA-256.

No se certifica un avalúo, licencia profesional, firma ni aceptación humana con este resultado técnico.
