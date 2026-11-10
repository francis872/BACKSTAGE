const test = require('node:test');
const assert = require('node:assert/strict');
const { createDemoAnalysisService, normalizeDemoScenario } = require('../services/demoAnalysis.service');
const instant = '2026-11-09T12:00:00.000Z';
const point = { type: 'Point', coordinates: [-75.57, 6.24] };
const property = { id: 'one', coordinates: point.coordinates, area_m2: '100', price_cop: '300000000' };

test('[demo/isolated] analysis obtains geographic context only from its server adapter and keeps aggregate demographics at their original scale', async () => {
  const calls = [], aggregate = { coverage: { status: 'available' }, administrative: [], nearby: { equipment: [], public_space: [], roads: [] }, demographics: [{ geography_label: 'Declared test commune', geography_level: 'commune', metrics: { population: 5000 }, source: { kind: 'OFICIAL', name: 'Declared isolated adapter, not real data' } }], sources: [], limitations: ['Isolated adapter fixture.'] };
  const service = createDemoAnalysisService({ now: () => new Date(instant), geodata: { context(input) { calls.push(input); return aggregate; } } });
  const result = await service.analyze({ selection: { geometry: point }, properties: [property] });
  assert.equal(calls.length, 1, 'Repeated point selection reuses one bounded context query');
  assert.equal(calls[0].radius_m, 750);
  assert.equal(result.territorial_contexts.length, 2);
  assert.equal(result.territorial_contexts[1].context.demographics[0].geography_level, 'commune');
  assert.equal(result.territorial_contexts[1].demographic_scope, 'original_official_geography_only_not_a_property_observation');
  assert.equal(result.properties[0].population, undefined);
  assert.equal(result.properties[0].indicators.asking_price_per_m2.value, '3000000');
  assert.equal(result.provenance.calculated_at, instant);
  await assert.rejects(service.analyze({ properties: [property], context: { forged: 'OFICIAL' } }), { statusCode: 400 });
});

test('[demo/isolated] arbitrary area uses existing geometry measurements without assigning census values or declaring development viable', async () => {
  const geometry = { type: 'Polygon', coordinates: [[[-75.57, 6.24], [-75.569, 6.24], [-75.569, 6.241], [-75.57, 6.241], [-75.57, 6.24]]] };
  const service = createDemoAnalysisService({ now: () => instant, geodata: { context: ({ geometry: selected }) => ({ coverage: { status: 'partial' }, selection: { geometry: selected }, administrative: [], demographics: [], nearby: {}, sources: [] }) } });
  const result = await service.analyze({ selection: { name: 'Área aportada', geometry }, properties: [] });
  assert.equal(result.scenario.mode, 'development');
  assert(result.territorial_contexts[0].measurement.areaM2 > 12000 && result.territorial_contexts[0].measurement.areaM2 < 12500);
  assert.equal(result.territorial_contexts[0].measurement.cadastral_survey, false);
  assert.equal(result.territorial_contexts[0].accessibility.road_travel_time_estimated, false);
  assert.equal(result.regulatory_assessment.status, 'requires_review');
  assert.equal(result.regulatory_assessment.viability, null);
});

test('[demo/isolated] missing geographic resources are explicit and do not fabricate context or discard independently calculated visitor metrics', async () => {
  const service = createDemoAnalysisService({ now: () => instant, geodata: { context() { throw Error('Private filesystem or provider error'); } } });
  const result = await service.analyze({ properties: [property, { ...property, id: 'two', coordinates: [-75.58, 6.25] }] });
  assert.equal(result.territorial_contexts[0].context.coverage.status, 'unavailable');
  assert.deepEqual(result.territorial_contexts[0].context.demographics, []);
  assert.equal(result.properties[0].indicators.asking_price_per_m2.value, '3000000');
  assert(result.comparison.location_distance.value > 0);
  assert.equal(result.comparison.location_distance.road_distance, false);
  assert.doesNotMatch(JSON.stringify(result), /Private filesystem|provider error/);
  await assert.rejects(normalizeDemoScenario({ properties: [property], organization_id: 1 }), { statusCode: 400 });
});
