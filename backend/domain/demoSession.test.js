const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
process.env.JWT_SECRET = 'isolated-demo-security-test-signing-key';
const express = require('express');
const { createDemoSessionsRepository, COLLECTION } = require('../repositories/demoSessions.repository');
const { createDemoSessionService, LIFETIME_MS } = require('../services/demoSession.service');
const { createDemoRouter } = require('../routes/demo.routes');
const { fixture } = require('./helpers/soiMongoMemoryFixture');
const localEnv = { NODE_ENV: 'test', BACKSTAGE_DEMO_ENABLED: 'true', BACKSTAGE_DEMO_STORE: 'memory' };
const scenario = name => ({ selection: { geometry: { type: 'Point', coordinates: [-75.57, 6.24] }, name }, properties: [{ id: 'a', name, coordinates: [-75.57, 6.24], area_m2: '80', price_cop: '450000000', monthly_rent_cop: '3000000', monthly_costs_cop: '500000', vacancy_pct: '8', data_kind: 'APORTADO' }] });
const normalizer = async input => structuredClone(input);
function mongoFixture() {
  const f = fixture({ identity_users: [{ user_id: 7, name: 'Unrelated private fixture' }] }), indexes = [], collections = new Set();
  const db = { collection(name) {
    assert.equal(name, COLLECTION, 'Demo attempted to address an operational collection'); collections.add(name);
    const base = f.options.database.collection(name);
    return { ...base, createIndex: async (key, options) => { indexes.push({ key, options }); }, deleteOne: async filter => ({ deletedCount: await base.findOneAndDelete(filter) ? 1 : 0 }) };
  } };
  const infrastructure = { getMongoDatabase: async () => db, withMongoTransaction: work => f.options.transaction((_database, session) => work(db, session)) };
  const key = crypto.randomBytes(32).toString('base64');
  return { f, infrastructure, indexes, collections, env: { NODE_ENV: 'test', BACKSTAGE_DEMO_STORE: 'mongodb', HEBRA_ACTIVE_KEY_ID: 'isolated_demo', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ isolated_demo: key }) } };
}
async function httpFixture(t, overrides = {}) {
  const sessions = overrides.sessions || createDemoSessionService({ env: localEnv, normalizeScenario: normalizer });
  const geodata = overrides.geodata || { catalog: () => ({ datasets: [] }), layer: (id, options) => ({ id, ...options }), search: query => ({ results: [], query }), context: input => ({ selection: input.geometry }) };
  const analysis = overrides.analysis || { analyze: input => ({ scenario: input, mode: 'isolated-test-calculator' }) };
  const app = express(); app.use('/demo', createDemoRouter({ sessions, geodata, analysis, env: overrides.env || localEnv }));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = async (route, { method = 'GET', body, token, headers = {} } = {}) => {
    const response = await fetch(base + route, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { 'X-Backstage-Demo-Session': token } : {}), ...headers }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, body: await response.json() };
  };
  return { sessions, request, create: async () => (await request('/demo/session', { method: 'POST', body: {} })).body };
}

test('[demo/local] independent capabilities retain only their own scenario, reject stale revisions, rotate on reset and expire even without TTL cleanup', async () => {
  let timestamp = Date.UTC(2026, 10, 9);
  const service = createDemoSessionService({ env: localEnv, now: () => timestamp, normalizeScenario: normalizer });
  const first = await service.create('ip-a'), second = await service.create('ip-b');
  assert.match(first.session_token, /^[A-Za-z0-9_-]{43}$/); assert.equal(first.storage, 'memory-local-ephemeral');
  assert.equal(first.persistent_across_restart, false);
  const saved = await service.save(first.session_token, { revision: 0, scenario: scenario('Visitor one') });
  assert.equal(saved.revision, 1); assert.equal(saved.expires_at, first.expires_at);
  assert.deepEqual((await service.read(second.session_token)).scenario, { selection: null, properties: [] });
  await assert.rejects(service.save(first.session_token, { revision: 0, scenario: scenario('Stale input') }), { statusCode: 409 });
  const reset = await service.reset(first.session_token); assert.notEqual(reset.session_token, first.session_token);
  await assert.rejects(service.read(first.session_token), { statusCode: 401 });
  assert.deepEqual(reset.scenario, { selection: null, properties: [] }); assert.equal(reset.revision, 0);
  assert.deepEqual((await service.read(second.session_token)).scenario, { selection: null, properties: [] });
  timestamp += LIFETIME_MS + 1;
  await assert.rejects(service.read(reset.session_token), { statusCode: 401 });
  await assert.rejects(service.read(second.session_token), { statusCode: 401 });
});

test('[demo/Mongo isolated] existing Hebra encrypts payloads, repositories touch only demo collection, restart recovers and reset does not affect operational data', async () => {
  const { f, infrastructure, env, indexes, collections } = mongoFixture();
  const repository = createDemoSessionsRepository({ infrastructure, env });
  const first = createDemoSessionService({ repository, env, normalizeScenario: normalizer });
  const session = await first.create('isolated-address'), saved = await first.save(session.session_token, { revision: 0, scenario: scenario('Controlled confidential price fixture') });
  const bytes = JSON.stringify(f.data()[COLLECTION]);
  assert(!bytes.includes(session.session_token)); assert(!bytes.includes('450000000')); assert(!bytes.includes('Controlled confidential price fixture'));
  assert(indexes.some(value => value.key.expires_at === 1 && value.options.expireAfterSeconds === 0));
  const restarted = createDemoSessionService({ repository: createDemoSessionsRepository({ infrastructure, env }), env, normalizeScenario: normalizer });
  assert.deepEqual(await restarted.read(session.session_token), saved);
  const reset = await restarted.reset(session.session_token);
  await assert.rejects(first.read(session.session_token), { statusCode: 401 });
  assert.deepEqual(reset.scenario.properties, []);
  assert.deepEqual(f.data().identity_users, [{ user_id: 7, name: 'Unrelated private fixture' }]);
  assert.deepEqual([...collections], [COLLECTION]);
  const stored = f.data()[COLLECTION].find(value => value.kind === 'scenario');
  const expires = stored.expires_at; stored.expires_at = new Date(expires.getTime() + 60000);
  await assert.rejects(restarted.read(reset.session_token), { statusCode: 409 });
  stored.expires_at = expires; stored.commitment = '0'.repeat(64);
  await assert.rejects(restarted.read(reset.session_token), { statusCode: 409 });
});

test('[demo/Mongo isolated] unavailable Mongo never falls back to memory and memory is forbidden in hosted or production runtime', async () => {
  const { env } = mongoFixture();
  const repository = createDemoSessionsRepository({ env, infrastructure: { getMongoDatabase: async () => { throw Error('isolated private connection detail'); } } });
  const sessions = createDemoSessionService({ repository, env, normalizeScenario: normalizer });
  await assert.rejects(sessions.create(), error => error.statusCode === 503 && !error.message.includes('private connection'));
  for (const extra of [{ NODE_ENV: 'production' }, { VERCEL: '1' }, { BACKSTAGE_RUNTIME_ENV: 'production' }]) assert.throws(() => createDemoSessionsRepository({ env: { ...localEnv, ...extra } }), { statusCode: 503 });
});

test('[demo/HTTP isolated] guest APIs require their own capability, reject identity/org scope, enforce JSON/origin/size and isolate visitors', async t => {
  const { request, create } = await httpFixture(t), first = await create(), second = await create();
  assert.equal((await request('/demo/scenario')).status, 401);
  assert.equal((await request('/demo/scenario?session_token=' + first.session_token)).status, 400);
  assert.equal((await request('/demo/scenario', { token: first.session_token, headers: { 'X-Organization-Id': '7' } })).status, 400);
  assert.equal((await request('/demo/scenario', { token: first.session_token, headers: { Authorization: 'Bearer unrelated-account-token' } })).status, 400);
  assert.equal((await request('/demo/scenario', { token: first.session_token, headers: { Origin: 'https://unrelated-origin.invalid' } })).status, 403);
  assert.equal((await request('/demo/session', { method: 'POST', headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await request('/demo/scenario', { method: 'PUT', token: first.session_token, body: { scenario: scenario('private by capability'), revision: 0 } })).status, 200);
  assert.deepEqual((await request('/demo/scenario', { token: second.session_token })).body.scenario.properties, []);
  assert.equal((await request('/demo/scenario', { method: 'PUT', token: first.session_token, body: { scenario: scenario('stale'), revision: 0 } })).status, 409);
  assert.equal((await request('/demo/scenario', { method: 'PUT', token: first.session_token, body: { scenario: {}, revision: 1, organization_id: 7 } })).status, 400);
  assert.equal((await request('/demo/context', { method: 'POST', token: first.session_token, body: { geometry: { type: 'Point', coordinates: [0,0] }, url: 'http://127.0.0.1/internal' } })).status, 400);
  assert.equal((await request('/demo/scenario', { method: 'PUT', token: first.session_token, body: { scenario: 'x'.repeat(40000), revision: 1 } })).status, 413);
  assert.equal((await request('/demo/organizations', { token: first.session_token })).status, 404);
  const reset = await request('/demo/reset', { method: 'POST', body: {}, token: first.session_token }); assert.equal(reset.status, 200);
  assert.equal((await request('/demo/scenario', { token: first.session_token })).status, 401);
  assert.equal((await request('/demo/scenario', { token: reset.body.session_token })).status, 200);
});

test('[demo/HTTP isolated] data, analysis and geometry endpoints share scoped capabilities, limits and opaque unknown failures', async t => {
  const { request, create } = await httpFixture(t, { analysis: { analyze: () => { throw Error('private infrastructure detail must remain internal'); } } }), session = await create();
  for (const [path, method, body] of [['/demo/layers/communes','GET'],['/demo/search?q=Medellin','GET'],['/demo/context','POST',{geometry:{type:'Point',coordinates:[-75.57,6.24]}}],['/demo/analyze','POST',{scenario:{}}],['/demo/measure','POST',{geometry:{type:'Point',coordinates:[-75.57,6.24]}}]]) assert.equal((await request(path,{method,body})).status,401);
  assert.equal((await request('/demo/search?q=Medellin&url=https://unexpected.invalid', { token: session.session_token })).status, 400);
  assert.equal((await request('/demo/layers/communes?limit=9999', { token: session.session_token })).status, 400);
  const analysis = await request('/demo/analyze', { token: session.session_token, method: 'POST', body: { scenario: {} } });
  assert.equal(analysis.status, 503); assert(!JSON.stringify(analysis.body).includes('private infrastructure'));
  const measure = await request('/demo/measure', { token: session.session_token, method: 'POST', body: { geometry: { type: 'LineString', coordinates: [[-75.57,6.24],[-75.57,6.25]] } } });
  assert.equal(measure.status,200); assert(measure.body.distanceM>1000 && measure.body.distanceM<1200); assert.equal(measure.body.source.kind,'DERIVADO');
  assert.equal((await request('/demo/measure', { token: session.session_token, method:'POST',body:{geometry:{type:'LineString',coordinates:[[0,0],[Infinity,0]]}} })).status,400);
});

test('[demo/HTTP isolated] session creation has a bounded quota and the feature remains disabled by default', async t => {
  const enabled = await httpFixture(t);
  for (let index=0;index<12;index++) assert.equal((await enabled.request('/demo/session',{method:'POST',body:{}})).status,201);
  assert.equal((await enabled.request('/demo/session',{method:'POST',body:{}})).status,429);
  const disabled = await httpFixture(t,{env:{NODE_ENV:'test'}});
  assert.equal((await disabled.request('/demo/session',{method:'POST',body:{}})).status,404);
  assert.equal((await disabled.request('/demo/catalog')).status,404);
});

test('[demo/HTTP actual private routes] guest header and capability cannot become an Identity session or reach private organizations, Feed or projects', async t => {
  const app = require('../index'), server = app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));t.after(()=>{server.closeAllConnections();server.close();});
  const local = createDemoSessionService({env:localEnv,normalizeScenario:normalizer}), session = await local.create();
  const base='http://127.0.0.1:'+server.address().port;
  for(const route of ['/auth/me','/auth/organizations','/feed','/analysis','/assets'])for(const headers of [{'X-Backstage-Demo-Session':session.session_token},{Authorization:'Bearer '+session.session_token}])assert.equal((await fetch(base+route,{headers})).status,401);
});
