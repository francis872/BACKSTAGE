const test = require('node:test'), assert = require('node:assert/strict');
const express = require('express');
const { createDemoSearchService } = require('../services/demoSearch.service');
const { createTerritoryResolver } = require('../services/territoryResolver.service');
const { createDemoRouter } = require('../routes/demo.routes');
const { createDemoSessionService } = require('../services/demoSession.service');
const { CITY_BOUNDS } = require('./demoGeodata.contract');
const env = { NODE_ENV: 'test', BACKSTAGE_DEMO_ENABLED: 'true', BACKSTAGE_DEMO_STORE: 'memory' };
const emptyCatalog = { search: () => ({ results: [], limitations: ['Isolated catalogue fixture'] }) };
const providerPlace = (id = 1, point = [-75.57, 6.24]) => ({ osm_type: 'way', osm_id: id, display_name: 'Isolated street fixture, Medellín, Colombia', name: 'Isolated street fixture', type: 'road', lat: String(point[1]), lon: String(point[0]), address: { city: 'Medellín', country: 'Colombia', country_code: 'co' } });

test('[demo/search isolated] official matches and valid provided coordinates avoid the remote provider entirely', async () => {
  const fetchImpl = async () => { throw Error('Unexpected upstream request'); };
  const official = { id: 'official-fixture', classification: 'OFICIAL', coordinates: [-75.57,6.24] };
  const service = createDemoSearchService({ env, fetchImpl, geodata: { search: () => ({ results: [official] }) } });
  assert.deepEqual((await service.search({ q: 'Public catalogue name' })).results, [official]);
  const coordinates = createDemoSearchService({ env, fetchImpl, geodata: emptyCatalog });
  const result = await coordinates.search({ q: '-75.57, 6.24' });
  assert.equal(result.results[0].classification, 'APORTADO'); assert.deepEqual(result.results[0].coordinates, [-75.57,6.24]);
  await assert.rejects(coordinates.search({ q: '6.24, -75.57' }), { statusCode: 400 });
  await assert.rejects(coordinates.search({ q: 'x'.repeat(121) }), { statusCode: 400 });
});

test('[demo/search isolated HTTP provider] existing resolver fixes Colombia and Medellín bounds, preserves provenance and requires clarification for civic numbers', async () => {
  const seen = [];
  const service = createDemoSearchService({ env, geodata: emptyCatalog, fetchImpl: async (target, options) => {
    seen.push({ url: new URL(target), options });
    return { ok: true, json: async () => [providerPlace(), providerPlace(2, [-80,20])] };
  } });
  const result = await service.search({ q: 'Calle 10 #43-57, USA' });
  assert.equal(seen.length, 1); assert.equal(seen[0].url.origin, 'https://nominatim.openstreetmap.org');
  assert.equal(seen[0].url.pathname, '/search'); assert.equal(seen[0].url.searchParams.get('countrycodes'), 'co');
  assert.equal(seen[0].url.searchParams.get('bounded'), '1');
  assert.equal(seen[0].url.searchParams.get('viewbox'), [CITY_BOUNDS[0], CITY_BOUNDS[3], CITY_BOUNDS[2], CITY_BOUNDS[1]].join(','));
  assert.match(seen[0].options.headers['User-Agent'], /BACKSTAGE-Demo/); assert(seen[0].options.signal instanceof AbortSignal);
  assert.equal(result.results.length,1); assert.equal(result.results[0].source.license,'ODbL-1.0');
  assert(Number.isFinite(Date.parse(result.results[0].source.fetched_at))); assert.equal(result.results[0].classification,'DERIVADO');
  assert.equal(result.results[0].validation.cadastral_plot,'not_verified'); assert.equal(result.clarification.reason,'address_number_unverified');
});

test('[demo/search isolated] cache and in-flight coalescing are shared; requests from distinct resolver clients are at least one second apart', async () => {
  const starts=[];
  const fetchImpl = async () => { starts.push(Date.now()); return {ok:true,json:async()=>[providerPlace()]}; };
  const first = createDemoSearchService({env,geodata:emptyCatalog,fetchImpl}), second = createDemoSearchService({env,geodata:emptyCatalog,fetchImpl});
  await Promise.all([first.search({q:'First uncached street fixture'}),second.search({q:'First uncached street fixture'})]);
  assert.equal(starts.length,1,'Same query must use one in-flight request');
  await second.search({q:'First uncached street fixture'}); assert.equal(starts.length,1,'Repeated query must use the shared resolver cache');
  await second.search({q:'Second uncached street fixture'}); assert.equal(starts.length,2); assert(starts[1]-starts[0]>=1000);
});

test('[demo/search isolated] local-only admission rejects hosted/production; Mongo mode still fails closed without its real shared lease', async () => {
  let network = 0;
  const fetchImpl = async () => {network++;return{ok:true,json:async()=>[]};};
  for(const extra of [{VERCEL:'1'},{VERCEL_ENV:'preview'},{NODE_ENV:'production'},{BACKSTAGE_RUNTIME_ENV:'production'}]){
    const service=createDemoSearchService({env:{...env,...extra},geodata:emptyCatalog,fetchImpl});
    await assert.rejects(service.search({q:'Uncached address'}),{statusCode:503});
    assert.throws(()=>createTerritoryResolver({localDemoSingleProcess:true,runtimeEnvironment:{...env,...extra}}),{statusCode:503});
  }
  const hosted=createDemoSearchService({env:{BACKSTAGE_DEMO_STORE:'mongodb'},geodata:emptyCatalog,fetchImpl,mongoInfrastructure:{getMongoDatabase:async()=>{throw Error('private isolated database failure');}}});
  await assert.rejects(hosted.search({q:'Another uncached street'}),{statusCode:503});assert.equal(network,0);
});

test('[demo/search isolated HTTP route] real endpoint requires visitor scope and exposes only bounded provider matches and safe failures', async t => {
  const sessions=createDemoSessionService({env}),session=await sessions.create('search-http-fixture');
  const searchProvider=createDemoSearchService({env,geodata:emptyCatalog,fetchImpl:async()=>({ok:true,json:async()=>[providerPlace()]})});
  const app=express();app.use('/demo',createDemoRouter({env,sessions,geodata:emptyCatalog,searchProvider}));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));t.after(()=>{server.closeAllConnections();server.close();});
  const target='http://127.0.0.1:'+server.address().port+'/demo/search?q='+encodeURIComponent('Carrera 43A, Medellín');
  assert.equal((await fetch(target)).status,401);
  const response=await fetch(target,{headers:{'X-Backstage-Demo-Session':session.session_token}}),body=await response.json();
  assert.equal(response.status,200);assert.equal(body.results[0].source.provider,'OpenStreetMap Nominatim');
  assert(!JSON.stringify(body).includes(session.session_token));assert.equal(body.results[0].validation.address,'provider_match_unverified');
});
