// Bounded local measurement of the actual pure engine, not a load/capacity claim.
const { performance } = require('node:perf_hooks');
const { composeWorld } = require('../domain/dorseyComposer');
const { getTask } = require('../infrastructure/dorseyCatalog');
const resources = { self: { kind: 'identity', id: '1' }, feed: { kind: 'feed', id: '10' }, map: { kind: 'map', id: 'base' }, projects: { kind: 'project', id: 'collection' }, assets: { kind: 'asset', id: 'collection' }, comparison: { kind: 'comparison', id: 'collection' }, organization: { kind: 'organization', id: '10' } };
function benchmark(iterations = 200) {
  if (!Number.isInteger(iterations) || iterations < 10 || iterations > 2000) throw Error('Use 10 to 2000 iterations.');
  const request = { identity: { user_id: 1 }, context: { kind: 'organization', id: '10' }, task: getTask('manage-projects'), intent: { tasks: ['manage-projects'] }, resourceBindings: resources, versions: { policy: 'benchmark-fixture-1' }, authorize: () => true };
  for (let count = 0; count < 10; count++) composeWorld(request);
  const memory = process.memoryUsage().heapUsed, durations = [];
  let id;
  for (let count = 0; count < iterations; count++) { const started = performance.now(), result = composeWorld(request); durations.push(performance.now() - started); if (id && result.world_id !== id) throw Error('Composition was not reproducible.'); id = result.world_id; }
  durations.sort((a, b) => a - b);
  const at = fraction => Number(durations[Math.min(durations.length - 1, Math.floor(durations.length * fraction))].toFixed(3));
  return { measured_at: new Date().toISOString(), engine: 'actual_dorsey_composer_and_manifest_validator', input: 'explicit_authorized_synthetic_decision_fixture_no_private_records', iterations, p50_ms: at(.5), p95_ms: at(.95), maximum_ms: at(1), process_heap_delta_bytes: process.memoryUsage().heapUsed - memory, deterministic_ids: true, database_access: false, network_access: false, browser_component_memory_measured: false, production_load_or_capacity_certified: false };
}
if (require.main === module) console.log(JSON.stringify(benchmark(), null, 2));
module.exports = { benchmark };
