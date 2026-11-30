const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
process.env.JWT_SECRET = 'isolated-dorsey-http-test-signing-key';
const express = require('express');
const { createToken } = require('../auth');
const { fixture } = require('./helpers/soiMongoMemoryFixture');
const { createDorseyWorldService } = require('../services/dorseyWorld.service');
const { createDorseyRouter } = require('../routes/dorsey.routes');
async function serverFixture(t, { geographyService, seed = {} } = {}) {
  const f = fixture({ identity_users: [{ user_id: 1, name: 'Controlled HTTP owner', status: 'active' }, { user_id: 2, name: 'Controlled HTTP viewer', status: 'active' }], identity_organizations: [{ organization_id: 10, name: 'Controlled HTTP workspace', slug: 'fixture-http', status: 'active', membership_revision: 0 }], identity_memberships: [{ user_id: 1, organization_id: 10, role: 'admin' }, { user_id: 2, organization_id: 10, role: 'viewer' }], ...seed });
  const infra = { getMongoDatabase: async () => f.options.database, withMongoTransaction: work => f.options.transaction(work), nextId: f.options.nextId, cleanDocument: value => value };
  const env = { HEBRA_ACTIVE_KEY_ID: 'http_fixture', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ http_fixture: crypto.randomBytes(32).toString('base64') }) };
  const app = express(); app.use(express.json({ limit: '32kb' })); app.use('/dorsey', createDorseyRouter({ service: createDorseyWorldService({ infrastructure: infra, env }), geographyService })); app.use((error, req, res, next) => res.status(error.statusCode || error.status || 500).json({ error: error.message, code: error.code || null }));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const tokens = [1, 2, 3].map(id => createToken({ user_id: id, organization_id: 10, role: 'admin', session_version: 0 })); // Deliberately forged viewer role: storage must prevail.
  const request = async (route, { method = 'GET', body, token = tokens[0] } = {}) => {
    const response = await fetch(base + '/dorsey' + route, { method, headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json(), cache: response.headers.get('cache-control') };
  };
  return { f, request, tokens };
}

test('[Dorsey actual HTTP/isolated Mongo] declarative reads, intentional lifecycle, CAS drafts and stale sessions use the real router and services', async t => {
  const { request, f } = await serverFixture(t);
  assert.equal((await request('/contexts', { token: null })).status, 401);
  const input = { context: { kind: 'personal', id: '1' }, task: 'read-feed' };
  const resolved = await request('/resolve', { method: 'POST', body: input }); assert.equal(resolved.status, 200); assert.equal(resolved.cache, 'no-store');
  const prepared = await request('/prepare', { method: 'POST', body: input }); assert.equal(prepared.status, 200); assert.equal(prepared.body.server_writes, 0); assert.equal(prepared.body.lifecycle.state, 'PREPARADO');
  assert.equal((f.data().dorsey_worlds || []).length, 0); assert.equal((f.data().soi_audit_events || []).length, 0);
  assert.equal((await request('/prepare', { method: 'POST', body: { ...input, active: true } })).status, 400);
  const activation = { spec: resolved.body.spec, world_id: resolved.body.manifest.world_id, revision: 0, command_key: 'http_navigation_command_1', intention: 'open_context' };
  assert.equal((await request('/activate', { method: 'POST', body: { ...activation, intention: 'prediction' } })).status, 400);
  const active = await request('/activate', { method: 'POST', body: activation }); assert.equal(active.status, 200); assert.equal(active.body.lifecycle.state, 'ACTIVO');
  const state = { drafts: { feed: { text: 'Unsaved controlled HTTP draft' } }, map_camera: { center: [-76.658, 5.694], zoom: 12 } };
  const saved = await request('/worlds/' + activation.world_id + '/state', { method: 'PATCH', body: { revision: 1, command_key: 'http_draft_save_command_1', state } }); assert.equal(saved.status, 200); assert.equal(saved.body.lifecycle.revision, 2);
  const suspended = await request('/worlds/' + activation.world_id + '/suspend', { method: 'POST', body: { revision: 2, command_key: 'http_suspend_command_1', state } }); assert.equal(suspended.status, 200);
  const recovered = await request('/worlds/' + activation.world_id + '/recover', { method: 'POST', body: { revision: 3, command_key: 'http_recover_command_1', intention: 'request_tool' } }); assert.equal(recovered.status, 200); assert.equal(recovered.body.lifecycle.state, 'RECUPERADO'); assert.equal(recovered.body.saved_state.drafts.feed.text, state.drafts.feed.text);
  f.data().identity_users.find(row => row.user_id === 1).session_version = 1;
  assert.equal((await request('/worlds/' + activation.world_id)).status, 401); assert.equal((await request('/resolve', { method: 'POST', body: input })).status, 401);
});

test('[Dorsey actual HTTP/isolated Mongo] caller role, foreign context and optional edit cannot bypass server permissions', async t => {
  const { request, tokens } = await serverFixture(t);
  const viewer = await request('/resolve', { method: 'POST', token: tokens[1], body: { context: { kind: 'organization', id: '10' }, task: 'manage-projects' } });
  assert.equal(viewer.status, 200); const project = viewer.body.manifest.components.find(item => item.component === 'projects'); assert(project); assert(!project.actions.some(item => item.action === 'update' || item.action === 'create'));
  const org = viewer.body.manifest.components.find(item => item.component === 'organization'); if (org) assert(!org.actions.some(item => item.action === 'manage'));
  for (const body of [{ context: { kind: 'organization', id: '99' }, task: 'manage-projects' }, { context: { kind: 'personal', id: '1' }, task: 'read-feed' }]) assert.equal((await request('/resolve', { method: 'POST', token: tokens[1], body })).status, 404);
  assert.equal((await request('/resolve', { method: 'POST', token: tokens[1], body: { context: { kind: 'personal', id: '2' }, task: 'read-feed', permissions: ['admin'] } })).status, 400);
  const measure = await request('/measure', { method: 'POST', body: { context: { kind: 'personal', id: '1' }, geometry: { type: 'LineString', coordinates: [[-76.658, 5.694], [-76.658, 5.704]] } } }); assert.equal(measure.status, 200); assert(measure.body.distanceM > 1000);
});

test('[Dorsey telemetry privacy] resolver and preparation cause no audit writes, while mutations omit both drafts and query text', async () => {
  const { EventEmitter } = require('node:events'), service = require('../services/auditLogs.service');
  const modulePath = require.resolve('../middleware/auditLogger'), oldModule = require.cache[modulePath], original = service.logAuditEvent, events = [];
  service.logAuditEvent = async value => events.push(value); delete require.cache[modulePath];
  try {
    const middleware = require('../middleware/auditLogger');
    const execute = path => { const res = new EventEmitter(); res.statusCode = 200; let next = false; middleware({ method: 'POST', path, originalUrl: path, body: { state: { drafts: { feed: 'Private draft fixture' } } }, query: { q: 'Private query fixture' }, user: { user_id: 1 }, ip: '127.0.0.1', get: () => 'isolated-fixture' }, res, () => { next = true; }); assert(next); res.emit('finish'); };
    for (const path of ['/dorsey/resolve', '/api/dorsey/prepare', '/dorsey/availability', '/dorsey/geography/geocode', '/api/dorsey/geography/autocomplete', '/dorsey/geography/capabilities']) execute(path);
    await new Promise(resolve => setImmediate(resolve)); assert.equal(events.length, 0);
    execute('/dorsey/activate'); await new Promise(resolve => setImmediate(resolve));
    assert.equal(events.length, 1); assert.deepEqual(events[0].metadata.body, { content: 'omitted_for_privacy' }); assert.equal(events[0].metadata.query, null);
    assert(!JSON.stringify(events).includes('Private draft fixture')); assert(!JSON.stringify(events).includes('Private query fixture'));
  } finally { service.logAuditEvent = original; if (oldModule) require.cache[modulePath] = oldModule; else delete require.cache[modulePath]; }
});

test('[Dorsey geography HTTP/isolated Mongo] public search revalidates personal and granted project contexts without writes or organizational lists', async t => {
  const calls = [], seed = {
    identity_users: [1, 2, 3].map(user_id => ({ user_id, status: 'active', session_version: 0 })),
    analysis_runs: [{ analysis_run_id: 501, organization_id: 10, project_name: 'Controlled granted project', metadata: { analysis_type: 'operational_project' } }],
    dorsey_grants: [{ grant_id: 'http_search_fixture', resource_kind: 'project', resource_id: '501', owner_organization_id: 10, subject_user_id: 3, operations: ['read'], effect: 'allow', status: 'active', revision: 1, expires_at: new Date(Date.now() + 86400000) }],
  };
  const geographyService = { publicSearch: async (key, operation, query) => { calls.push({ key, operation, query }); return operation === 'capabilities' ? { geocode: true, autocomplete: false, profiles: [], surface: false, elevation: false } : { results: [{ id: 'isolated-search', coordinates: [-76.658, 5.694], source: { name: 'Isolated provider fixture; not external evidence' } }] }; } };
  const { request, tokens, f } = await serverFixture(t, { geographyService, seed });
  const before = structuredClone(f.data()), personal = { kind: 'personal', id: '3' }, project = { kind: 'project', id: '501' };
  for (const [context, operation] of [[personal, 'capabilities'], [personal, 'geocode'], [project, 'autocomplete']]) {
    const answer = await request('/geography/' + operation, { token: tokens[2], method: 'POST', body: { context, ...(operation === 'capabilities' ? {} : { query: { q: 'Quibdó', limit: 5 } }) } });
    assert.equal(answer.status, 200); assert.equal(answer.cache, 'no-store');
  }
  assert.deepEqual(calls.map(call => call.key), ['user:3:personal:3', 'user:3:personal:3', 'user:3:project:501']);
  assert.deepEqual(f.data(), before); assert.equal((f.data().dorsey_worlds || []).length, 0); assert.equal((f.data().soi_audit_events || []).length, 0);
  for (const context of [{ kind: 'personal', id: '1' }, { kind: 'organization', id: '10' }, { kind: 'project', id: '999' }]) assert.equal((await request('/geography/geocode', { token: tokens[2], method: 'POST', body: { context, query: { q: 'Quibdó' } } })).status, 404);
  assert.equal((await request('/geography/geocode', { token: null, method: 'POST', body: { context: personal, query: { q: 'Quibdó' } } })).status, 401);
  assert.equal((await request('/geography/geocode', { token: tokens[2], method: 'POST', body: { context: personal, query: { q: 'Quibdó' }, contextKey: 'admin' } })).status, 400);
  assert.equal(calls.length, 3);
  f.data().dorsey_grants[0].status = 'revoked';
  assert.equal((await request('/geography/geocode', { token: tokens[2], method: 'POST', body: { context: project, query: { q: 'Quibdó' } } })).status, 404); assert.equal(calls.length, 3);
  f.data().identity_users[2].session_version = 1;
  assert.equal((await request('/geography/geocode', { token: tokens[2], method: 'POST', body: { context: personal, query: { q: 'Quibdó' } } })).status, 401); assert.equal(calls.length, 3);
});

test('[Dorsey geography HTTP] provider and transport failures expose only the public geocoder diagnostic catalog', async t => {
  const { geocoderFailure } = require('../utils/geocoderFailure'); let failure = new Error('private-provider-fixture https://untrusted.invalid/?access_token=private-fixture');
  const { request } = await serverFixture(t, { geographyService: { publicSearch: async () => { throw failure; } } });
  for (const code of [null, 'GEOCODER_TOKEN_REJECTED', 'GEOCODER_TIMEOUT', 'GEOCODER_RATE_LIMITED']) {
    if (code) failure = geocoderFailure(code);
    const response = await request('/geography/geocode', { method: 'POST', body: { context: { kind: 'personal', id: '1' }, query: { q: 'Quibdó' } } });
    assert.equal(response.status, 503); assert.equal(response.body.code, code || 'GEOCODER_UNAVAILABLE'); assert.doesNotMatch(JSON.stringify(response.body), /private|https?:|access_token|fixture/);
  }
});
