import { coordinate, studyGeometry } from './territorialStudy.mjs';
import { financialMetrics, STUDY_ENGINE } from './territorialStudyAnalysis.mjs';
import { decimal, fraction, multiply, subtract, divide, compare, roundedUnits, DECIMAL_POLICY } from './decimal.mjs';

export const DEMO_SCENARIO_VERSION = 'backstage-demo-scenario-1';
export const DEMO_ANALYSIS_VERSION = 'backstage-demo-analysis-1';
export const DEMO_INPUT_LIMITS = Object.freeze({ properties: 2, price_or_monthly_amount_cop: '1000000000000000000', minimum_property_area_m2: '0.01', maximum_property_area_m2: '1000000000', age_years: '1000' });
const zero = fraction(0n), hundred = fraction(100n), twelve = fraction(12n);
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const has = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const missing = value => value == null || value === '';
function record(value, keys, label) {
  if (!object(value) || Object.keys(value).some(key => !keys.includes(key))) throw TypeError(`${label}: campos no admitidos.`);
  return value;
}
function text(value, fallback, maximum = 120) {
  if (value == null) return fallback;
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) throw TypeError('El nombre no es válido.');
  return value.trim();
}
function exactText(value, places = 18) {
  const units = roundedUnits(value, places), digits = (units < 0n ? -units : units).toString().padStart(places + 1, '0');
  return `${units < 0n ? '-' : ''}${digits.slice(0, -places)}.${digits.slice(-places)}`.replace(/0+$/, '').replace(/\.$/, '');
}
// Financial output may legitimately contain more significant digits than an
// accepted input (for example a ratio with a very small positive denominator).
// Decode only the engine's bounded canonical output; do not revalidate it as input.
function outputRatio(value) {
  if (typeof value !== 'string' || value.length > 100 || !/^-?\d+(?:\.\d+)?$/.test(value)) throw TypeError('Resultado decimal fuera del contrato.');
  const negative = value.startsWith('-'), [whole, places = ''] = (negative ? value.slice(1) : value).split('.');
  return fraction(BigInt(whole + places) * (negative ? -1n : 1n), 10n ** BigInt(places.length));
}
const NUMERIC = ['area_m2', 'price_cop', 'monthly_rent_cop', 'monthly_costs_cop', 'vacancy_pct', 'age_years'];
function providedNumber(value, field) {
  const result = decimal(value);
  if (compare(result.ratio, zero) < 0 || field === 'area_m2' && compare(result.ratio, zero) <= 0) throw TypeError(`${field}: valor fuera de rango.`);
  if (field === 'vacancy_pct' && compare(result.ratio, hundred) > 0 || field === 'age_years' && compare(result.ratio, fraction(1000n)) > 0) throw TypeError(`${field}: valor fuera de rango.`);
  if (field === 'area_m2' && (compare(result.ratio, decimal(DEMO_INPUT_LIMITS.minimum_property_area_m2).ratio) < 0 || compare(result.ratio, decimal(DEMO_INPUT_LIMITS.maximum_property_area_m2).ratio) > 0) || field.endsWith('_cop') && compare(result.ratio, decimal(DEMO_INPUT_LIMITS.price_or_monthly_amount_cop).ratio) > 0) throw TypeError(`${field}: supera los límites de un escenario de demostración.`);
  if (field === 'monthly_costs_cop') {
    try { decimal(exactText(multiply(result.ratio, twelve))); }
    catch { throw TypeError('Reduce la precisión de los gastos mensuales para conservar el contrato decimal del motor anual.'); }
  }
  return result.text;
}

/** Shared DTO: only visitor inputs, never organization, session or official context. */
export function normalizeDemoScenario(input = {}) {
  record(input, ['schema_version', 'selection', 'properties', 'mode'], 'Escenario');
  if (JSON.stringify(input).length > 30000 || input.schema_version && input.schema_version !== DEMO_SCENARIO_VERSION) throw TypeError('Escenario o versión fuera de los límites permitidos.');
  let selection = null;
  if (input.selection != null) {
    const value = record(input.selection, ['geometry', 'name'], 'Selección');
    selection = { geometry: studyGeometry(value.geometry), name: text(value.name, 'Selección del mapa') };
  }
  const rows = input.properties ?? [];
  if (!Array.isArray(rows) || rows.length > 2) throw TypeError('La demo permite hasta dos propiedades por escenario.');
  const properties = rows.map((row, index) => {
    record(row, ['id', 'name', 'coordinates', 'kind', 'data_kind', ...NUMERIC], 'Propiedad');
    if (typeof row.id !== 'string' || !/^[a-zA-Z0-9:_-]{1,40}$/.test(row.id) || ['__proto__', 'prototype', 'constructor'].includes(row.id)) throw TypeError('Identificador de propiedad inválido.');
    const data_kind = row.data_kind ?? 'APORTADO';
    if (!['APORTADO', 'SINTETICO'].includes(data_kind)) throw TypeError('Los parámetros de propiedades solo pueden ser APORTADO o SINTETICO.');
    const property = { id: row.id, name: text(row.name, `Propiedad ${index + 1}`), coordinates: coordinate(row.coordinates), kind: text(row.kind, 'unspecified', 60), data_kind };
    for (const key of NUMERIC) if (!missing(row[key])) property[key] = providedNumber(row[key], key);
    return property;
  });
  if (new Set(properties.map(row => row.id)).size !== properties.length) throw TypeError('Las propiedades necesitan identificadores diferentes.');
  const mode = input.mode ?? (selection?.geometry.type === 'Polygon' ? 'development' : properties.length === 2 ? 'comparison' : 'individual');
  if (!['individual', 'comparison', 'rentals', 'development'].includes(mode)) throw TypeError('Modo de análisis no admitido.');
  return { schema_version: DEMO_SCENARIO_VERSION, mode, selection, properties };
}

const DESCRIPTORS = Object.freeze({
  property_area_m2: { label: 'Superficie aportada', unit: 'm²', fields: ['area_m2'], identity: true },
  asking_price: { label: 'Precio aportado', unit: 'COP', fields: ['price_cop'], identity: true },
  rent_per_m2: { label: 'Canon por metro cuadrado', unit: 'COP/m²/mes', fields: ['monthly_rent_cop', 'area_m2'] },
  asking_price_per_m2: { label: 'Precio por metro cuadrado', unit: 'COP/m²', fields: ['price_cop', 'area_m2'] },
  gross_yield_pct: { label: 'Rentabilidad bruta anual potencial', unit: '%', fields: ['monthly_rent_cop', 'price_cop'] },
  annual_cash_flow: { label: 'Flujo anual tras vacancia y gastos', unit: 'COP/año', fields: ['monthly_rent_cop', 'monthly_costs_cop', 'vacancy_pct'] },
  net_yield_pct: { label: 'Rentabilidad anual tras gastos aportados', unit: '%', fields: ['monthly_rent_cop', 'monthly_costs_cop', 'vacancy_pct', 'price_cop'] },
  annual_rent_before_vacancy: { label: 'Canon anual potencial', unit: 'COP/año', fields: ['monthly_rent_cop'] },
  annual_collected_rent: { label: 'Ingreso anual bajo la vacancia aportada', unit: 'COP/año', fields: ['monthly_rent_cop', 'vacancy_pct'] },
  annual_expenses: { label: 'Gastos anuales aportados', unit: 'COP/año', fields: ['monthly_costs_cop'] },
});
const displaySource = kind => ({ kind, label: kind === 'SINTETICO' ? 'SINTÉTICO' : 'APORTADO', verified: false, observed_at: null });
function analyzeProperty(property, calculatedAt) {
  const financial = { currency: 'COP' };
  for (const [source, target] of [['area_m2', 'area_m2'], ['price_cop', 'purchase_price'], ['monthly_rent_cop', 'monthly_rent'], ['vacancy_pct', 'vacancy_pct']]) if (has(property, source)) financial[target] = property[source];
  if (has(property, 'monthly_costs_cop')) financial.annual_expenses = exactText(multiply(decimal(property.monthly_costs_cop).ratio, twelve));
  const raw = financialMetrics(financial);
  if (has(property, 'monthly_rent_cop')) {
    const yearly = multiply(decimal(property.monthly_rent_cop).ratio, twelve);
    raw.annual_rent_before_vacancy = { value: exactText(yearly), method: 'declared_monthly_rent * 12' };
    if (has(property, 'vacancy_pct')) raw.annual_collected_rent = { value: exactText(multiply(yearly, subtract(fraction(1n), divide(decimal(property.vacancy_pct).ratio, hundred)))), method: 'declared_monthly_rent * 12 * (1 - declared_vacancy_pct / 100)' };
  }
  if (has(financial, 'annual_expenses')) raw.annual_expenses = { value: financial.annual_expenses, method: 'declared_monthly_costs * 12' };
  const indicators = {};
  for (const [id, descriptor] of Object.entries(DESCRIPTORS)) {
    const value = raw[id], absent = descriptor.fields.filter(field => !has(property, field));
    const invalidDenominator = ['gross_yield_pct', 'net_yield_pct'].includes(id) && property.price_cop === '0';
    indicators[id] = {
      id, label: descriptor.label, value: value?.value ?? null, unit: descriptor.unit,
      status: value ? 'available' : 'insufficient_data', method: value?.method ?? null,
      source: { kind: descriptor.identity ? property.data_kind : 'DERIVADO', engine: STUDY_ENGINE, calculated_at: calculatedAt, inputs: descriptor.fields.filter(field => has(property, field)).map(field => ({ field, value: property[field], ...displaySource(property.data_kind) })) },
      missing_fields: absent,
      limitation: value ? 'Resultado de parámetros aportados; no verifica precios de mercado, transacciones ni gastos no declarados.' : invalidDenominator ? 'El cálculo requiere un precio aportado mayor que cero.' : 'Faltan parámetros explícitos. No se suponen gastos, vacancia o ingresos iguales a cero.',
    };
  }
  return { ...property, source: displaySource(property.data_kind), financial_inputs: financial, indicators, property_identified: false, valuation_certified: false };
}

/** Exact existing financial engine; available indicators only, with no market imputation. */
export function analyzeDemoScenario(input, { calculatedAt = new Date().toISOString() } = {}) {
  const scenario = normalizeDemoScenario(input);
  if (typeof calculatedAt !== 'string' || !Number.isFinite(Date.parse(calculatedAt))) throw TypeError('Fecha de cálculo inválida.');
  const properties = scenario.properties.map(property => analyzeProperty(property, calculatedAt));
  const metrics = [];
  if (properties.length === 2) for (const [key, descriptor] of Object.entries(DESCRIPTORS)) {
    const [first, second] = properties.map(property => property.indicators[key]);
    if (first.status !== 'available' || second.status !== 'available') continue;
    metrics.push({ key, label: descriptor.label, unit: descriptor.unit, first: { property_id: properties[0].id, value: first.value }, second: { property_id: properties[1].id, value: second.value }, difference: exactText(subtract(outputRatio(first.value), outputRatio(second.value)), 8), method: 'first_displayed_value_minus_second_displayed_value', source: { kind: 'DERIVADO', input_kinds: properties.map(property => property.data_kind) } });
  }
  return {
    version: DEMO_ANALYSIS_VERSION, scenario, status: !scenario.selection && !properties.length ? 'awaiting_selection' : 'exploratory_analysis', properties,
    comparison: { status: properties.length === 2 ? 'descriptive_comparison' : 'requires_two_properties', metrics, preferred_property: null, ranking: null, limitation: 'Diferencias descriptivas de los parámetros aportados; no existe recomendación automática de inversión.' },
    regulatory_assessment: { status: 'requires_review', viability: null, reason: 'No se ha verificado un expediente normativo suficiente para afirmar la viabilidad de un desarrollo.' },
    provenance: { calculated_at: calculatedAt, source_kind: 'DERIVADO', engine: STUDY_ENGINE, decimal_policy: DECIMAL_POLICY, currency: 'COP', observed_market_transactions: false, market_prices_estimated: false },
    limitations: [
      'Los importes y características son APORTADO o SINTÉTICO según su origen; no constituyen precios de mercado verificados.',
      'Las rentabilidades son escenarios aritméticos bajo los ingresos, gastos y vacancia introducidos; no son una promesa de retorno ni un avalúo certificado.',
      'No se descuentan impuestos, financiación u otros gastos ausentes de los parámetros. La antigüedad se conserva como dato descriptivo y no genera una depreciación inventada.',
      'La información demográfica de una unidad territorial se conserva a su escala oficial; no se asigna a un inmueble ni se prorratea por un área dibujada.',
    ],
  };
}
