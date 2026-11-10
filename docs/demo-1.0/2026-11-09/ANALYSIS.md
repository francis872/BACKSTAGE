# Análisis inmobiliario y territorial de Demo 1.0

Implementación del 9 de noviembre de 2026 sobre los componentes existentes de BACKSTAGE. No incorpora una estimación de precios de mercado, una recomendación de inversión ni un avalúo certificado. Los datos geográficos oficiales los suministra el adaptador del servidor, separado de los parámetros aportados por el visitante.

## Auditoría y componentes reutilizados

- `shared/territorialStudy.mjs`: validación WGS84 y de polígonos cerrados sin auto cruces.
- `shared/territorialStudyAnalysis.mjs`: `financialMetrics`, el mismo motor que usa el comparador territorial real para precio por m², canon por m², rentabilidad bruta, flujo anual y rentabilidad tras gastos.
- `shared/decimal.mjs`: entradas decimales canónicas, aritmética racional exacta y redondeo de salidas. No se utiliza aritmética binaria flotante para importes o rentabilidades.
- `backend/spatial/geometryTools.js` y `backend/spatial/core.js`: superficie/perímetro esféricos y distancia geodésica existentes, sin presentarlos como levantamientos catastrales, distancias viales o tiempos de acceso.

Se revisó el motor económico de Propiedad Horizontal y su persistencia cifrada. No se expone ese servicio privado al visitante: la demo utiliza únicamente los cálculos puros compartidos y sus propios escenarios aislados. No se duplican Core API, identidad, membresías, repositorios operativos o GIO.

## Contrato de entrada

`normalizeDemoScenario` vive en `shared/demoAnalysis.mjs` y se reutiliza mediante la exportación asíncrona de `backend/services/demoAnalysis.service.js`.

```json
{
  "selection": {
    "name": "Área o punto seleccionado en el mapa",
    "geometry": {"type": "Point", "coordinates": [-75.57, 6.24]}
  },
  "properties": [{
    "id": "one",
    "coordinates": [-75.57, 6.24],
    "kind": "apartment",
    "data_kind": "APORTADO",
    "area_m2": "100",
    "price_cop": "300000000",
    "monthly_rent_cop": "2000000",
    "monthly_costs_cop": "300000",
    "vacancy_pct": "10"
  }]
}
```

Se permite una selección punto/polígono o ninguna, y cero, una o dos propiedades arbitrarias. No hace falta que sean inmuebles precargados ni que el visitante cree una organización. La aplicación puede utilizar también los modos `individual`, `comparison`, `rentals` y `development`; comparten DTO y motor.

El DTO rechaza campos desconocidos, organizaciones, activos privados, sesiones y contexto «oficial» enviado por el cliente. Solo admite parámetros de propiedad `APORTADO` o `SINTETICO`. Una muestra de aprendizaje puede señalarse como `SINTETICO`, sin modificar su carácter ficticio por aparecer sobre un mapa real.

Límites: dos propiedades; identificadores de hasta 40 caracteres; nombres hasta 120; hasta 120 vértices de área según el contrato existente; escenario hasta 30.000 caracteres. Los importes no superan 10^18 COP, la superficie aportada está entre 0,01 y 10^9 m², la vacancia entre 0 y 100 % y la antigüedad entre 0 y 1.000 años. Se conservan los límites decimales existentes de 34 cifras significativas y 18 decimales; una conversión de gastos a importe anual debe seguir siendo representable por ese motor. Estos límites evitan cálculos desproporcionados; no describen rangos de mercado.

## Cálculos y ausencia de datos

| Indicador | Método reutilizado / conversión de unidades | Datos necesarios |
| --- | --- | --- |
| Precio por m² | Precio aportado / superficie aportada | Precio y superficie positiva |
| Canon por m² | Canon mensual / superficie aportada | Canon y superficie positiva |
| Rentabilidad bruta potencial | Canon mensual × 12 / precio × 100 | Canon y precio positivo |
| Ingreso anual con vacancia | Canon mensual × 12 × (1 − vacancia/100) | Canon y vacancia explícitos |
| Gastos anuales | Gastos mensuales × 12 | Gastos explícitos |
| Flujo anual tras gastos | Ingreso anual con vacancia − gastos anuales | Canon, vacancia y gastos explícitos |
| Rentabilidad anual tras gastos | Flujo anual / precio × 100 | Flujo y precio positivo |

No se imputan ceros cuando faltan gastos o vacancia. Un cero introducido explícitamente sí participa en los cálculos. Se conservan flujos negativos y un precio cero impide una rentabilidad porcentual finita. La antigüedad se muestra como parámetro descriptivo; no se inventan depreciación, valorización, tasas de financiación, impuestos o valores de mercado.

Cada indicador devuelve `value` como texto decimal canónico o `null`, `status`, unidad, método, campos ausentes, fecha del cálculo y origen de sus parámetros. Los indicadores calculados se clasifican como `DERIVADO`; el precio o superficie aportados mantienen `APORTADO`/`SINTETICO`. La fecha del cálculo no se presenta como fecha de observación de una transacción o de un dataset.

Ejemplo comprobado: precio 300.000.000 COP, superficie 100 m², canon 2.000.000 COP/mes, gastos 300.000 COP/mes y vacancia 10 % producen 3.000.000 COP/m², rentabilidad bruta potencial 8 %, ingreso anual con vacancia 21.600.000 COP, gastos 3.600.000 COP, flujo 18.000.000 COP y rentabilidad tras esos gastos 6 %. Modificar el precio a 600.000.000 cambia esas rentabilidades a 4 % y 3 %, respectivamente.

## Comparación e interpretación

Dos propiedades producen diferencias descriptivas de indicadores disponibles y de la misma unidad. `comparison.metrics` contiene valor de la primera, valor de la segunda y diferencia primera menos segunda; no tiene ranking, puntuación universal ni una propiedad recomendada. Las diferencias se calculan con los valores decimales mostrados, cuyo método de redondeo está documentado. Los cocientes derivados grandes se conservan como texto exacto y no se revalidan erróneamente con el límite de cifras de una entrada.

La distancia entre ubicaciones usa la función geodésica existente y se marca `road_distance:false`. La presencia cercana de una vía o equipamiento permite describir proximidad, sin inferir acceso vial, tiempos de viaje, disponibilidad de cupos, cobertura completa o demanda.

## Contexto territorial y desarrollo

El servidor obtiene el contexto mediante `createDemoGeodataService().context({geometry,radius_m:750})`; nunca acepta censos o fuentes oficiales aportados por el cliente. Las consultas repetidas de una misma geometría durante un análisis se reutilizan. La salida `territorial_contexts` conserva cada geometría, medición, contexto, fuentes, cobertura y limitaciones.

La demografía mantiene la geografía, periodo y advertencia del dataset original. No se añade población a las propiedades ni se prorratea la población de una comuna al polígono dibujado. La superficie dibujada se mantiene separada de la superficie del inmueble introducida por el visitante.

Una evaluación de área puede mostrar contexto, infraestructura, equipamientos, proximidad y restricciones documentadas disponibles. `regulatory_assessment` permanece en `requires_review`, con `viability:null`: no se ha verificado un expediente normativo suficiente para declarar viable un desarrollo. Un fallo de lectura geográfica se identifica como `coverage.status:unavailable`, con listas vacías y una limitación explícita; los cálculos financieros independientes se mantienen disponibles.

## Verificación ejecutada

Se ejecutaron **nueve pruebas nuevas**, seis compartidas/frontend y tres de servicio backend, con resultado satisfactorio:

```powershell
cd frontend
node --test tests/demoAnalysis.test.mjs
cd ../backend
node scripts/run-regression.js domain/demoAnalysis.test.js
```

Cubren el ejemplo financiero conocido, parámetros ausentes y cero explícito, flujo negativo, precisión decimal, cocientes extremos, recálculo, comparación sin recomendación, clasificación sintética, rechazo de contexto falsificado y referencias privadas, límites y geometrías inválidas, medición de área y fallo geográfico no bloqueante. Los tres ensayos de servicio inyectan un adaptador geográfico de prueba claramente identificado; no certifican por sí mismos una descarga oficial, Atlas ni el recorrido completo de navegador. La validación geoespacial con los datasets reales y el recorrido extremo a extremo se registra en el informe global de la entrega.

Estado de este incremento: cálculos y contratos **IMPLEMENTADOS y VALIDADOS en las pruebas indicadas**. Persistencia, integración geográfica real, aceptación humana y preparación productiva conservan el estado que resulte de sus verificaciones específicas; no se infieren de estas pruebas aisladas.
