# Modelo ejecutable de composición DORSEY

Implementación iniciada el 15 de noviembre y completada el 16 de noviembre de 2026. El motor puro está en `backend/domain/dorseyComposer.js`; el catálogo y los contratos de registro están en `backend/infrastructure/dorseyCatalog.js`. La selección no depende de un modelo de IA, no realiza llamadas de red y no escribe documentos. Los permisos provienen del evaluador del backend, no de estas puntuaciones.

## Entradas, contratos y elegibilidad

`composeWorld` recibe contexto validado, identidad, tarea y requisitos de cobertura, intención explícita, preferencias, señales de perfil, selección anterior, presupuestos, versiones y referencias de recursos enlazadas por el servidor. El callback `authorize({resourceKey, action})` debe devolver el booleano `true` para permitir una operación; valores truthy, promesas, errores o ausencia de una referencia concreta deniegan.

Cada variante declara implementación, contextos, componente registrado, servicios/contratos versionados, operaciones mínimas y opcionales, dependencias de composición y ejecución, incompatibilidades, cobertura, costos, precarga, persistencia y comportamiento de datos. `validateCatalog` comprueba identificadores, versiones de servicio, acciones, referencias y el grafo acíclico de dependencias obligatorias. Un ciclo, servicio desconocido o dependencia contradictoria impide utilizar el registro. No se aceptan consultas, código generado ni URLs de servicios aportadas por el cliente.

Los IDs de contrato son versiones de adaptación DORSEY hacia DTO nativos: `validation_source` identifica el validador/servicio existente que continúa validando sus payloads. No se presentan como esquemas de red implementados por el compositor ni autorizan consultas libres. Los efectos se declaran por operación: las escrituras y los cálculos requieren comandos explícitos; registrar lectura y edición en un mismo servicio no convierte sus escrituras en lecturas precargables.

Para una variante `i`:

```text
e_i = implementación_i ∧ contexto_compatible_i
      ∧ recursos_enlazados_i ∧ operaciones_mínimas_autorizadas_i
      ∧ condiciones_de_datos_obligatorias_i
      ∧ elegibilidad_de_dependencias_i
```

Cada resultado es binario. Las acciones opcionales se autorizan individualmente: no poder editar una ficha no elimina su variante de lectura. La elección de una profesión, una preferencia fijada y una puntuación alta nunca cambian un `e_i = 0` a `1`. Los nombres de recursos de la composición son referencias canónicas; no se copian registros de proyecto ni documentos privados dentro del manifiesto.

La autorización formal `A(u,c,a,r,v)` pertenece al evaluador de políticas integrado por el backend. El compositor consume sus resultados y vuelve a requerirlos al resolver un mundo; el manifiesto no reemplaza las comprobaciones de cada endpoint o comando.

## Relevancia y objetivo realmente utilizados

`scores[id].signals` conserva cuatro señales en `[0,1]`:

- Intención: fracción de las tareas solicitadas explícitamente que la variante puede atender.
- Tarea: `1` si la variante declara la tarea actual; `0` en otro caso.
- Preferencias: `1` si está fijada, `0,75` si fue destacada y `0` si ninguna condición aplica.
- Perfil: fracción de las tareas de interés declaradas que la variante puede atender. La profesión debe convertirse en estas señales mediante configuración; no se programa un dashboard por profesión.

```text
R_i = 0,50 I_i + 0,25 T_i + 0,20 P_i + 0,05 F_i
```

Los pesos no negativos suman uno. Son **decisiones iniciales de diseño configurables en el servidor**, no parámetros aprendidos ni resultados científicos. La tarea explícita conserva cobertura obligatoria y prioridad de entrada incluso cuando existan señales de perfil distintas.

Los costos de red, memoria y cómputo se normalizan por separado antes de combinarlos:

```text
Cost_i = (min(1, red_KiB_i/1024)
        + min(1, memoria_MiB_i/128)
        + min(1, cómputo_ms_i/100)) / 3

Complex_i = min(1, complejidad_visual_i/10)

U_i = R_i − 0,10 Cost_i − 0,05 Complex_i

J(X) = Σ_i x_i U_i − 0,04 Σ_i |x_i − Previous_i|
```

El código calcula ese mismo `J` para medir las ganancias marginales de cada cierre de dependencias. Los coeficientes y normalizadores están en `DEFAULT_CONFIGURATION`; el manifiesto conserva los usados. La penalización de Hamming evita añadir o retirar capacidades con una ganancia demasiado pequeña. No se suman bytes y milisegundos directamente.

## Heurística determinista y límites

La primera versión aplica:

1. Filtrar por implementación, contexto, concesiones mínimas y requisitos de datos.
2. Eliminar dependientes de capacidades obligatorias no elegibles.
3. Añadir el entorno básico autorizado y los cierres de preferencias fijadas compatibles.
4. Cubrir requisitos pendientes mediante cierres elegibles: mayor cobertura marginal, luego mayor ganancia de `J`, luego identificador estable.
5. Añadir cierres opcionales solamente si aumentan `J`.
6. Elegir la entrada explícita, la entrada de tarea o la preferencia compatible y construir su cierre de ejecución dentro del presupuesto.

Los empates no dependen del orden del catálogo. Los requisitos y conjuntos equivalentes se normalizan. La heurística **no afirma optimalidad global ni completitud de búsqueda**; una combinación que esta búsqueda no encuentre se informa como no compuesta, sin relajar autorizaciones. No es una certificación matemática de que ninguna combinación imaginable exista.

Las preferencias fijadas se mantienen si son elegibles y compatibles. Una fijación revocada o incompatible produce un motivo explícito. La ausencia de una composición completa devuelve `status: infeasible`, los requisitos faltantes y una alternativa autorizada con `task_completed: false`. Esa alternativa no da por cumplida la tarea.

## Composición, materialización y precarga

`selection.variables[id]` contiene los bits `e`, `x`, `z` y valida:

```text
z_i ≤ x_i ≤ e_i
x_i ≤ x_j para dependencias de composición
z_i ≤ z_j para dependencias necesarias en ejecución
x_i + x_j ≤ 1 para incompatibilidades
Σ_i coverage_mi x_i ≥ requirement_m
```

Las dependencias de ejecución también se incluyen en el mundo seleccionado para que una activación posterior no introduzca herramientas fuera de su composición autorizada. Proyectos, activos y comparador dependen del Explorador porque sus vistas existentes trabajan en el mismo workspace cartográfico. El Feed activo no materializa el mapa.

Los presupuestos iniciales del plan son 1.200 KiB de red, 140 MiB de memoria, 200 ms estimados de cómputo y 10 unidades de complejidad visual. Los números del catálogo son **estimaciones de planificación**, no mediciones de heap o latencia reales de cada usuario. Las mediciones de aceptación deben registrarse aparte.

El código cobra solamente el cierre materializado y la precarga estática admitida. Las unidades seleccionadas que se abrirán después no se suman como activas. La complejidad visual se aplica a los componentes visibles; esta primera versión hace visible todo el cierre materializado. Otros componentes se difieren. Las etapas de `load_plan.stages` caben individualmente en el presupuesto, sin prometer que todas puedan mostrarse a la vez.

- `ready`: la tarea tiene cobertura y su vista materializada cubre los requisitos actuales.
- `staged`: el mundo completo tiene cobertura, pero requiere pasar por vistas acotadas.
- `infeasible`: falta autorización/capacidad/cobertura o una unidad necesaria no cabe ni individualmente. La navegación solo incluye componentes que se pueden abrir y la alternativa declara sus límites.

La precarga contiene exclusivamente IDs de componentes estáticos permitidos, sin callbacks ni operaciones de negocio. Su prioridad es una puntuación determinista de relevancia y relación declarada; **no es una probabilidad**. Comparte los presupuestos residuales de red/memoria/cómputo del plan, no consume complejidad visual y tiene concurrencia máxima inicial de dos. El ahorro de datos la desactiva. La ejecución cliente debe cancelar la cola obsoleta y dar prioridad a solicitudes explícitas; un import ya iniciado puede haber transferido bytes que no se pueden deshacer retroactivamente.

## Manifiesto e integridad

El resultado incluye identidad/contexto, tarea, versiones, navegación, layout, componentes, operaciones permitidas, referencias canónicas, dependencias, plan de carga, estado recuperable, ecuación/configuración/variables y explicaciones seguras. `validateManifest` vuelve a comprobar referencias permitidas, bits, dependencias, consumos, cobertura y ausencia de operaciones de negocio especulativas.

`world_id` e `integrity.sha256` se calculan sobre el JSON canónico existente de BACKSTAGE. No se incluyen fechas de reloj ni números aleatorios en la composición. Identidad, contexto, versiones y datos de decisión iguales producen exactamente el mismo manifiesto. El manifiesto es inmutable: el orquestador debe envolver metadatos adicionales fuera de él o volver a componerlo. Un hash identifica integridad/reproducibilidad; no concede permisos ni sustituye una firma digital.

El ciclo de vida, MongoDB/Hebra, comandos intencionales, invalidación y restauración pertenecen al servicio orquestador, no al motor puro. Precargar, activar y crear un proyecto siguen siendo operaciones distintas.

## Alcance del catálogo inicial

Se registran Cuenta, Feed, Explorador, Proyectos, Activos, Comparación y Organización, reutilizando páginas y contratos existentes. Las tareas combinan capacidades; no son plantillas completas por profesión. Un nuevo oficio puede aportar tareas compatibles sin otra aplicación.

El comparador permanece organizacional: no existe todavía un contrato de estudios limitado a un proyecto externo. La contratación, verificación de credenciales profesionales y emisión de avalúos se identifican como ausentes. Una tarea de apoyo profesional puede abrir el Feed autorizado y explica que no constituye un buscador de profesionales acreditados ni contratación.

## Pruebas ejecutadas

```powershell
node backend/scripts/run-regression.js domain/dorseyComposer.test.js
```

Las pruebas del motor contrastan cifras conocidas de relevancia/costos/objetivo, mínimos frente a edición opcional, permisos y referencias, dependencias no autorizadas, registros inválidos, composición distinta de carga, presupuestos imposibles, carga escalonada, histéresis, reproducibilidad por conjuntos equivalentes, precarga sin escrituras, profesiones nuevas y manifiestos manipulados. Son pruebas matemáticas y de contratos; no certifican Atlas real ni la aceptación de la interfaz.
