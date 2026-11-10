const ApiError = require('../utils/ApiError');
const { measureGeometry } = require('../spatial/geometryTools');
const { haversineDistance } = require('../spatial/core');
const core = () => import('../../shared/demoAnalysis.mjs');

async function normalizeDemoScenario(input) {
  try { return (await core()).normalizeDemoScenario(input); }
  catch (error) { throw new ApiError(400, error.message); }
}

// Public mathematical adapter only. No identity, membership or operational
// repository is accessed; the guest router supplies an isolated visitor scope.
function createDemoAnalysisService({ geodata, now = () => new Date() } = {}) {
  const geography = () => geodata ||= require('./demoGeodata.service').createDemoGeodataService();
  async function analyze(input) {
    const scenario = await normalizeDemoScenario(input);
    const result = (await core()).analyzeDemoScenario(scenario, { calculatedAt: new Date(now()).toISOString() });
    const selections = [];
    if (scenario.selection) selections.push({ selection_id: 'territorial-selection', ...scenario.selection });
    for (const property of scenario.properties) selections.push({ selection_id: property.id, property_id: property.id, name: property.name, geometry: { type: 'Point', coordinates: property.coordinates } });
    const cache = new Map();
    const territorial_contexts = [];
    for (const selection of selections) {
      const key = JSON.stringify(selection.geometry);
      if (!cache.has(key)) {
        try { cache.set(key, await geography().context({ geometry: selection.geometry, radius_m: 750 })); }
        catch { cache.set(key, { coverage: { status: 'unavailable', limitations: ['No se pudo obtener el contexto territorial de esta selección.'] }, administrative: [], nearby: { equipment: [], public_space: [], roads: [] }, demographics: [], sources: [], limitations: ['Los indicadores financieros disponibles no sustituyen el contexto territorial que falta.'] }); }
      }
      territorial_contexts.push({ selection_id: selection.selection_id, ...(selection.property_id ? { property_id: selection.property_id } : {}), name: selection.name, geometry: selection.geometry, measurement: { ...measureGeometry(selection.geometry), source_kind: 'DERIVADO', method: 'existing_Backstage_spherical_geometry_measurement', cadastral_survey: false }, context: cache.get(key), demographic_scope: 'original_official_geography_only_not_a_property_observation', accessibility: { status: 'descriptive_proximity_only', road_travel_time_estimated: false, coverage_complete: false } });
    }
    if (scenario.properties.length === 2) {
      const [first, second] = scenario.properties.map(property => ({ lng: property.coordinates[0], lat: property.coordinates[1] }));
      result.comparison.location_distance = { value: haversineDistance(first, second), unit: 'm', source_kind: 'DERIVADO', method: 'existing_Backstage_great_circle_distance', road_distance: false };
    }
    return { ...result, territorial_contexts };
  }
  return { analyze, normalize: normalizeDemoScenario };
}

module.exports = { normalizeDemoScenario, createDemoAnalysisService };
