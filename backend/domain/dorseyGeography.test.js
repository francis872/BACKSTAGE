const test = require('node:test'), assert = require('node:assert/strict');
const { createGeographyService } = require('../services/geography.service');
const context = 'user:1:personal:1';
const place = { id: 'isolated-provider-place', name: 'Isolated place fixture', type: 'city', coordinates: [-76.658, 5.694] };
const noDatabase = { getMongoDatabase: async () => { throw Error('Public geographic search must not access storage'); } };

test('[Dorsey public geography/isolated] explicit search reuses geographic normalization without storage or expanding capabilities', async () => {
  let calls = 0;
  const service = createGeographyService({ mapboxToken: '', photonUrl: '', mongoInfrastructure: noDatabase, resolver: { geocodeTerritories: async (q, options) => { calls++; assert.equal(q, 'Quibdó'); assert.equal(options.limit, 5); return [place]; } } });
  const capabilities = await service.publicSearch(context, 'capabilities');
  assert.equal(capabilities.geocode, true); assert.equal(capabilities.autocomplete, false); assert.deepEqual(capabilities.profiles, []); assert.equal(capabilities.surface, false); assert.equal(capabilities.elevation, false); assert.equal(calls, 0);
  const found = await service.publicSearch(context, 'geocode', { q: 'Quibdó', limit: '5' });
  assert.deepEqual(found.results[0].coordinates, place.coordinates); assert.equal(found.results[0].validation.address, 'provider_match_unverified'); assert.equal(found.validation.requires_selection, true); assert.equal(calls, 1);
  const coordinates = await service.publicSearch(context, 'geocode', { q: '-76.658, 5.694' });
  assert.equal(coordinates.validation.result, 'user_coordinates'); assert.equal(coordinates.results[0].validation.address, 'not_geocoded'); assert.equal(calls, 1);
  for (const operation of ['geocode', 'autocomplete']) await assert.rejects(service[operation](null, { q: 'Quibdó' }), { statusCode: 401 });
  assert.throws(() => service.capabilities(null), { statusCode: 401 });
});

test('[Dorsey public geography/isolated] quota belongs to the validated actor and context and remains process local', async () => {
  let calls = 0, clock = 1000;
  const service = createGeographyService({ now: () => clock, mapboxToken: '', photonUrl: '', mongoInfrastructure: noDatabase, resolver: { geocodeTerritories: async () => { calls++; return []; } } });
  for (let i = 0; i < 30; i++) await service.publicSearch(context, 'geocode', { q: 'Quibdó' });
  await assert.rejects(service.publicSearch(context, 'geocode', { q: 'Quibdó' }), error => error.statusCode === 429 && /contexto autorizado/.test(error.message)); assert.equal(calls, 30);
  await service.publicSearch('user:1:project:501', 'geocode', { q: 'Quibdó' });
  await service.publicSearch('user:2:personal:2', 'geocode', { q: 'Quibdó' }); assert.equal(calls, 32);
  clock += 60001; await service.publicSearch(context, 'geocode', { q: 'Quibdó' }); assert.equal(calls, 33);
});

test('[Dorsey public geography/isolated] operation, query and context allowlists reject unsafe input before contacting providers', async () => {
  let calls = 0;
  const service = createGeographyService({ mapboxToken: '', photonUrl: '', fetchImpl: async () => { calls++; throw Error('unexpected provider'); }, resolver: { geocodeTerritories: async () => { calls++; return []; } } });
  for (const [key, operation, query] of [[null, 'geocode', { q: 'Quibdó' }], ['1', 'geocode', { q: 'Quibdó' }], [context, 'route', { q: 'Quibdó' }], [context, 'surface', { q: 'Quibdó' }], [context, 'geocode', { q: 'Quibdó', url: 'https://untrusted.invalid' }], [context, 'geocode', []], [context, 'capabilities', { q: 'Quibdó' }], [context, 'geocode', { q: 'x' }]]) await assert.rejects(service.publicSearch(key, operation, query), { statusCode: 400 });
  assert.equal(calls, 0);
});

test('[Dorsey public geography/isolated] permanent Mapbox configuration is reused and private failures never reach public results', async () => {
  let calls = 0;
  const service = createGeographyService({ mapboxToken: 'isolated-private-token', mapboxPermanent: true, mongoInfrastructure: noDatabase, fetchImpl: async url => { calls++; const request = new URL(url); assert.equal(request.searchParams.get('permanent'), 'true'); return { ok: true, json: async () => ({ features: [] }) }; } });
  assert.equal((await service.publicSearch(context, 'capabilities')).autocomplete_provider, 'mapbox_geocoding_v6_permanent');
  assert.deepEqual((await service.publicSearch(context, 'autocomplete', { q: 'Quibdó' })).results, []); assert.equal(calls, 1);
  for (const service of [
    createGeographyService({ mapboxToken: '', resolver: { geocodeTerritories: async () => { throw Error('private-fixture https://private.invalid/token'); } } }),
    createGeographyService({ mapboxToken: 'isolated-private-token', mapboxPermanent: true, fetchImpl: async () => ({ ok: false, status: 403 }) }),
  ]) await assert.rejects(service.publicSearch(context, 'geocode', { q: 'Quibdó' }), error => { assert.equal(error.statusCode, 503); assert.match(error.code, /^GEOCODER_/); assert.doesNotMatch(error.message, /private|https?:|token|fixture/); return true; });
});
