import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDemoScenario, analyzeDemoScenario, DEMO_SCENARIO_VERSION } from '../../shared/demoAnalysis.mjs';

const calculatedAt = '2026-11-09T12:00:00.000Z';
const property = changes => ({ id: 'one', name: 'Ubicación aportada', coordinates: [-75.57, 6.24], kind: 'apartment', area_m2: '100', price_cop: '300000000', monthly_rent_cop: '2000000', monthly_costs_cop: '300000', vacancy_pct: '10', ...changes });
const calculate = properties => analyzeDemoScenario({ properties }, { calculatedAt });

test('demo reuses exact existing property metrics and computes the declared rental scenario without market prices', () => {
  const result = calculate([property()]), metrics = result.properties[0].indicators;
  assert.equal(result.version, 'backstage-demo-analysis-1');
  assert.equal(metrics.asking_price_per_m2.value, '3000000');
  assert.equal(metrics.rent_per_m2.value, '20000');
  assert.equal(metrics.gross_yield_pct.value, '8');
  assert.equal(metrics.annual_rent_before_vacancy.value, '24000000');
  assert.equal(metrics.annual_collected_rent.value, '21600000');
  assert.equal(metrics.annual_expenses.value, '3600000');
  assert.equal(metrics.annual_cash_flow.value, '18000000');
  assert.equal(metrics.net_yield_pct.value, '6');
  assert.equal(metrics.asking_price.source.kind, 'APORTADO');
  assert.equal(metrics.net_yield_pct.source.kind, 'DERIVADO');
  assert.equal(metrics.net_yield_pct.source.calculated_at, calculatedAt);
  assert.equal(result.provenance.market_prices_estimated, false);
  assert.equal(result.regulatory_assessment.viability, null);
});

test('missing expenses and vacancy remain missing, while explicit zero, negative cash flow and decimal arithmetic are retained', () => {
  const absent = calculate([property({ monthly_costs_cop: undefined, vacancy_pct: undefined })]).properties[0].indicators;
  assert.equal(absent.annual_cash_flow.value, null);
  assert.equal(absent.net_yield_pct.status, 'insufficient_data');
  assert.deepEqual(absent.annual_cash_flow.missing_fields, ['monthly_costs_cop', 'vacancy_pct']);
  const zero = calculate([property({ monthly_costs_cop: '0', vacancy_pct: '0' })]).properties[0].indicators;
  assert.equal(zero.net_yield_pct.value, zero.gross_yield_pct.value);
  const precise = calculate([property({ monthly_rent_cop: '0.3', monthly_costs_cop: '0.1', vacancy_pct: '0' })]).properties[0].indicators;
  assert.equal(precise.annual_cash_flow.value, '2.4');
  const negative = calculate([property({ monthly_rent_cop: '1', monthly_costs_cop: '2', vacancy_pct: '0' })]).properties[0].indicators;
  assert.equal(negative.annual_cash_flow.value, '-12');
  assert.equal(calculate([property({ price_cop: '0' })]).properties[0].indicators.gross_yield_pct.value, null);
});

test('two arbitrary locations compare only available equal-unit metrics and recalculate when visitor inputs change', () => {
  const first = property(), second = property({ id: 'two', coordinates: [-75.59, 6.26], area_m2: '50', price_cop: '200000000', monthly_rent_cop: '1200000', monthly_costs_cop: '200000', vacancy_pct: '0' });
  const comparison = calculate([first, second]).comparison;
  assert.equal(comparison.status, 'descriptive_comparison');
  assert.equal(comparison.metrics.find(row => row.key === 'asking_price_per_m2').difference, '-1000000');
  assert.equal(comparison.metrics.find(row => row.key === 'net_yield_pct').difference, '0');
  assert.equal(comparison.ranking, null);
  assert.equal(comparison.preferred_property, null);
  const updated = calculate([{ ...first, price_cop: '600000000' }, second]);
  assert.equal(updated.properties[0].indicators.asking_price_per_m2.value, '6000000');
  assert.equal(updated.properties[0].indicators.gross_yield_pct.value, '4');
  assert.equal(updated.properties[0].indicators.net_yield_pct.value, '3');
  assert.equal(first.price_cop, '300000000');
});

test('derived ratios remain exact and comparable even when their significant digits exceed the input policy', () => {
  const tinyPrice = property({ price_cop: '0.000000000000000001', monthly_rent_cop: '1000000000000000000' });
  const result = calculate([tinyPrice, { ...tinyPrice, id: 'two' }]);
  assert.equal(result.properties[0].indicators.gross_yield_pct.value, '1200000000000000000000000000000000000000');
  assert.equal(result.comparison.metrics.find(row => row.key === 'gross_yield_pct').difference, '0');
});

test('synthetic learning inputs retain their origin and cannot impersonate official observations', () => {
  const result = calculate([property({ data_kind: 'SINTETICO' })]);
  assert.equal(result.properties[0].source.label, 'SINTÉTICO');
  assert.equal(result.properties[0].indicators.asking_price.source.kind, 'SINTETICO');
  assert(result.properties[0].indicators.gross_yield_pct.source.inputs.every(row => row.kind === 'SINTETICO' && row.verified === false));
  assert.throws(() => normalizeDemoScenario({ properties: [property({ data_kind: 'OFICIAL' })] }));
  assert.throws(() => normalizeDemoScenario({ properties: [], context: { population: 999999, kind: 'OFICIAL' } }));
});

test('demo DTO rejects private references, unsafe values, excess properties and invalid WGS84 or self-crossing areas', () => {
  const normalized = normalizeDemoScenario({ properties: [], selection: null });
  assert.equal(normalized.schema_version, DEMO_SCENARIO_VERSION);
  assert.equal(analyzeDemoScenario(normalized, { calculatedAt }).status, 'awaiting_selection');
  for (const input of [
    { organization_id: 42, properties: [] },
    { properties: [property({ asset_id: 'platform:1' })] },
    { properties: [property({ id: '__proto__' })] },
    { properties: [property(), property(), property()] },
    { properties: [property({ coordinates: [500000, 600000] })] },
    { properties: [property({ price_cop: Number.MAX_SAFE_INTEGER + 1 })] },
    { properties: [property({ price_cop: '1000000000000000001' })] },
    { properties: [property({ area_m2: '0' })] },
    { properties: [property({ vacancy_pct: '101' })] },
    { properties: [property({ monthly_rent_cop: true })] },
    { properties: [property({ monthly_costs_cop: '999999999999999999.9999999999999999' })] },
    { selection: { geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 1], [1, 0], [0, 1], [0, 0]]] } } },
  ]) assert.throws(() => normalizeDemoScenario(input));
});
