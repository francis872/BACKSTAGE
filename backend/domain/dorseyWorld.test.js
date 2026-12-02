const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
process.env.JWT_SECRET = 'isolated-dorsey-world-test-key-32-bytes';
const { fixture } = require('./helpers/soiMongoMemoryFixture');
const { createDorseyWorldService } = require('../services/dorseyWorld.service');
const { nextState, validateWorldState, validateSettings } = require('./dorseyState');
const { RETENTION_MS } = require('../repositories/dorseyWorlds.repository');
const personal = { kind: 'personal', id: '1' }, organizational = { kind: 'organization', id: '10' };
function setup() {
  const f = fixture({
    identity_users: [{ user_id: 1, name: 'Owner fixture', status: 'active' }, { user_id: 2, name: 'Read-only fixture', status: 'active' }, { user_id: 3, name: 'External fixture', status: 'active' }],
    identity_organizations: [{ organization_id: 10, name: 'Organization A fixture', slug: 'a', status: 'active', membership_revision: 0 }, { organization_id: 20, name: 'Organization B fixture', slug: 'b', status: 'active', membership_revision: 0 }],
    identity_memberships: [{ user_id: 1, organization_id: 10, role: 'admin' }, { user_id: 2, organization_id: 10, role: 'viewer' }, { user_id: 3, organization_id: 20, role: 'admin' }],
    analysis_runs: [{ analysis_run_id: 100, organization_id: 10, project_name: 'Proyecto Quibdó, Chocó, Colombia — fixture', requested_by_user_id: 1, metadata: {}, status: 'draft' }],
  });
  const writes = [];
  const db = { collection(name) { const base = f.options.database.collection(name); return Object.fromEntries(Object.entries(base).map(([method, operation]) => [method, ['insertOne', 'insertMany', 'updateOne', 'updateMany', 'deleteMany', 'findOneAndUpdate'].includes(method) ? async (...args) => { writes.push({ name, method }); return operation(...args); } : operation])); } };
  const infra = { getMongoDatabase: async () => db, withMongoTransaction: work => f.options.transaction((_db, session) => work(db, session)), nextId: f.options.nextId, cleanDocument: value => value };
  const env = { HEBRA_ACTIVE_KEY_ID: 'dorsey_fixture', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ dorsey_fixture: crypto.randomBytes(32).toString('base64') }) };
  let clock = Date.now();
  const service = () => createDorseyWorldService({ infrastructure: infra, env, now: () => clock });
  const user = id => ({ user_id: id, organization_id: id === 3 ? 20 : 10, session_version: 0, session_id: null });
  return { f, db, infra, env, service, writes, user, advance: ms => { clock += ms; } };
}
const activate = (resolution, key = 'intentional_navigation_1') => ({ spec: resolution.spec, world_id: resolution.manifest.world_id, revision: 0, command_key: key, intention: 'open_context' });

test('[Dorsey lifecycle] legal preparation, intentional activation, suspension and recovery are distinct; prediction cannot become activation', () => {
  assert.equal(nextState('AUSENTE', 'prepare'), 'PREPARADO'); assert.equal(nextState('AUSENTE', 'activate'), 'ACTIVO');
  assert.equal(nextState('ACTIVO', 'suspend'), 'SUSPENDIDO'); assert.equal(nextState('SUSPENDIDO', 'recover'), 'RECUPERADO');
  assert.equal(nextState('RECUPERADO', 'suspend'), 'SUSPENDIDO'); assert.equal(nextState('SUSPENDIDO', 'invalidate'), 'INVALIDADO');
  for (const [state, action] of [['PREPARADO', 'save'], ['AUSENTE', 'recover'], ['INVALIDADO', 'activate'], ['ACTIVO', 'prediction']]) assert.throws(() => nextState(state, action), { statusCode: 409 });
});

test('[Dorsey contracts] declared profiles cannot carry roles or credentials; drafts are bounded and map zero coordinates survive', () => {
  const settings = validateSettings({ profiles: [{ id: 'baker', profession: 'panadero', needs: ['explore'] }], active_profile: 'baker', preferences: { pinned: ['account.read'] } });
  assert.equal(settings.profiles[0].profession, 'panadero');
  for (const input of [{ roles: ['admin'] }, { profiles: [{ id: 'architect', profession: 'arquitecto', verified: true }] }, { preferences: { pinned: ['account.read'], hidden: ['account.read'] } }]) assert.throws(() => validateSettings(input), { statusCode: 400 });
  assert.deepEqual(validateWorldState({ map_camera: { center: [0, 0], zoom: 0 }, drafts: { feed: { text: 'Controlled unsaved draft' } } }).map_camera.center, [0, 0]);
  for (const input of [{ role: 'admin' }, { filters: JSON.parse('{"__proto__":{"polluted":true}}') }, { map_camera: { center: [Infinity, 0] } }, { drafts: { unknown_component: 'x' } }]) assert.throws(() => validateWorldState(input), { statusCode: 400 });
});

test('[Dorsey integration/isolated Mongo] resolver and preload perform no writes and profession alters relevance without expanding authority', async () => {
  const f = setup(), svc = f.service(), user = f.user(1);
  const before = f.writes.length, first = await svc.resolve(user, { context: personal, task: 'read-feed' });
  const prepared = await svc.prepare(user, first.spec);
  assert.equal(f.writes.length, before); assert.equal(prepared.lifecycle.state, 'PREPARADO'); assert.equal(prepared.lifecycle.persisted, false);
  assert(first.manifest.selected.includes('feed.read')); assert(!first.manifest.selected.includes('organization.read'));
  const settings = await svc.savePreferences(user, { revision: 0, settings: { profiles: [{ id: 'architect', profession: 'arquitecto', needs: ['professional-work'] }], active_profile: 'architect' } });
  assert.equal(settings.revision, 1);
  const professional = await svc.resolve(user, { context: personal, task: 'professional-work' });
  assert.equal(professional.manifest.status, 'infeasible'); assert.equal(professional.credentials.signing_available, false);
  assert(!professional.manifest.selected.includes('projects.read')); assert(!professional.manifest.selected.includes('organization.read'));
  const newProfession = await svc.savePreferences(user, { revision: 1, settings: { profiles: [{ id: 'new', profession: 'oficio nunca configurado', needs: ['read-feed'] }], active_profile: 'new' } });
  assert.equal(newProfession.revision, 2); assert((await svc.resolve(user, { context: personal, task: 'read-feed' })).manifest.selected.includes('feed.read'));
  assert.equal(f.f.data().identity_memberships.length, 3);
});

test('[Dorsey integration/isolated Mongo] encrypted CAS state survives a recreated service, suspension and intentional recovery; retries are idempotent', async () => {
  const f = setup(), user = f.user(1), svc = f.service(), resolution = await svc.resolve(user, { context: personal, task: 'read-feed' });
  await assert.rejects(svc.activate(user, { ...activate(resolution), intention: 'prediction' }), { statusCode: 400 });
  const input = activate(resolution), opened = await svc.activate(user, input);
  assert.equal(opened.lifecycle.state, 'ACTIVO'); assert.equal(opened.lifecycle.revision, 1);
  const replay = await svc.activate(user, input); assert.equal(replay.idempotent_replay, true); assert.equal(replay.lifecycle.revision, 1);
  const state = { filters: { query: 'private fixture query' }, map_camera: { center: [0, 0], zoom: 8 }, drafts: { feed: { text: 'private fixture draft' } }, active_component: 'feed' };
  const saved = await svc.save(user, resolution.manifest.world_id, { revision: 1, command_key: 'save_private_draft_1', state });
  assert.equal(saved.lifecycle.revision, 2);
  const raw = JSON.stringify(f.f.data().dorsey_worlds); assert(!raw.includes('private fixture draft')); assert(!raw.includes('private fixture query')); assert(raw.includes('AES-256-GCM'));
  await assert.rejects(svc.save(user, resolution.manifest.world_id, { revision: 1, command_key: 'stale_private_save_1', state }), { statusCode: 409 });
  const suspended = await svc.suspend(user, resolution.manifest.world_id, { revision: 2, command_key: 'suspend_private_draft_1', state });
  assert.equal(suspended.lifecycle.state, 'SUSPENDIDO');
  const restored = await f.service().recover(user, resolution.manifest.world_id, { revision: 3, command_key: 'restore_private_draft_1', intention: 'request_tool' });
  assert.equal(restored.lifecycle.state, 'RECUPERADO'); assert.deepEqual(restored.saved_state, state);
  await assert.rejects(svc.getWorld(f.user(2), resolution.manifest.world_id), { statusCode: 404 });
  const metadata = f.f.data().dorsey_worlds[0]; assert(metadata.expires_at.getTime() > Date.now());
  f.advance(RETENTION_MS + 1000); await assert.rejects(svc.getWorld(user, resolution.manifest.world_id), { statusCode: 404 });
  const renewed = await svc.activate(user, activate(await svc.resolve(user, resolution.spec), 'renew_after_logical_expiry_1'));
  assert(renewed.lifecycle.revision > restored.lifecycle.revision); assert.deepEqual(renewed.saved_state, {});
  assert.equal(f.f.data().dorsey_worlds.length, 1, 'Logical expiry must not depend on physical TTL cleanup');
});

test('[Dorsey expiry boundary] expiry between metadata authorization and encrypted state read is unavailable, never an internal error', async () => {
  const f = setup(), user = f.user(1), svc = f.service();
  const resolution = await svc.resolve(user, { context: personal, task: 'read-feed' });
  await svc.activate(user, activate(resolution, 'expiry_boundary_activation'));
  const collection = f.db.collection.bind(f.db);
  let expired = false;
  f.db.collection = name => {
    const methods = collection(name);
    if (name !== 'dorsey_worlds') return methods;
    return { ...methods, findOne: async (...args) => {
      const value = await methods.findOne(...args);
      if (value && !expired) { expired = true; f.advance(RETENTION_MS + 1000); }
      return value;
    } };
  };
  await assert.rejects(svc.getWorld(user, resolution.manifest.world_id), { statusCode: 404 });
  assert.equal(expired, true);
});

test('[Dorsey integration/isolated Mongo] same project is shared by explicit read grant without membership, editing and direct recovery are denied after revocation', async () => {
  const f = setup(), svc = f.service(), owner = f.user(1), outsider = f.user(3), context = { kind: 'project', id: '100' };
  await assert.rejects(svc.project(outsider, '100'), { statusCode: 404 });
  const grant = await svc.authorization.grant(owner, context, '100', { subject_user_id: 3, operations: ['read'] });
  const first = await svc.project(owner, '100'), second = await svc.project(outsider, '100');
  assert.equal(first.data.analysis_run_id, second.data.analysis_run_id); assert.equal(second.permissions.update, false);
  const resolution = await svc.resolve(outsider, { context, task: 'professional-work' });
  const opened = await svc.activate(outsider, activate(resolution, 'external_project_open_1'));
  assert.equal(opened.lifecycle.state, 'ACTIVO');
  await assert.rejects(svc.updateProject(outsider, '100', { revision: 0, name: 'Forbidden fixture edit' }), { statusCode: 403 });
  assert.equal(f.f.data().identity_memberships.filter(m => m.user_id === 3 && m.organization_id === 10).length, 0);
  await svc.authorization.revokeGrant(owner, context, grant.data.grant_id, grant.data.revision);
  await assert.rejects(svc.project(outsider, '100'), { statusCode: 404 });
  await assert.rejects(svc.save(outsider, resolution.manifest.world_id, { revision: 1, command_key: 'revoked_state_save_1', state: {} }), { statusCode: 404 });
  await assert.rejects(svc.getWorld(outsider, resolution.manifest.world_id), { statusCode: 404 });
});

test('[Dorsey integration/isolated Mongo] optional editing uses the canonical project with CAS and current authorization; stale sessions never recover cached manifests', async () => {
  const f = setup(), svc = f.service(), owner = f.user(1), reader = f.user(2);
  await assert.rejects(svc.updateProject(reader, '100', { revision: 0, name: 'Denied edit' }), { statusCode: 403 });
  const edited = await svc.updateProject(owner, '100', { revision: 0, name: 'Proyecto compartido Quibdó' });
  assert.equal(edited.data.dorsey_revision, 1); assert.equal(f.f.data().analysis_runs.length, 1);
  await assert.rejects(svc.updateProject(owner, '100', { revision: 0, name: 'Stale project edit' }), { statusCode: 409 });
  const resolved = await svc.resolve(owner, { context: organizational, task: 'manage-projects' }), opened = await svc.activate(owner, activate(resolved));
  f.f.data().identity_users.find(row => row.user_id === 1).session_version = 1;
  await assert.rejects(svc.getWorld(owner, opened.manifest.world_id), { statusCode: 401 });
  assert.equal(f.f.data().analysis_runs[0].project_name, 'Proyecto compartido Quibdó');
});

test('[Dorsey persistence/isolated Mongo] missing encryption or database failures never become a successful memory fallback', async () => {
  const f = setup();
  const noKeys = createDorseyWorldService({ infrastructure: f.infra, env: {} });
  const resolved = await noKeys.resolve(f.user(1), { context: personal, task: 'read-feed' });
  await assert.rejects(noKeys.activate(f.user(1), activate(resolved)), { statusCode: 503 });
  const offline = createDorseyWorldService({ infrastructure: { getMongoDatabase: async () => { throw new (require('../utils/ApiError'))(503, 'Storage offline fixture'); } }, env: f.env });
  await assert.rejects(offline.resolve(f.user(1), { context: personal }), { statusCode: 503 });
  assert.equal((f.f.data().dorsey_worlds || []).length, 0);
});

test('[Dorsey command separation] a save retry cannot impersonate suspension with the same key and body', async () => {
  const f = setup(), svc = f.service(), user = f.user(1), resolved = await svc.resolve(user, { context: personal, task: 'read-feed' });
  await svc.activate(user, activate(resolved));
  const body = { revision: 1, command_key: 'different_action_same_key_1', state: { drafts: { feed: { text: 'Controlled retained draft' } } } };
  assert.equal((await svc.save(user, resolved.manifest.world_id, body)).lifecycle.state, 'ACTIVO');
  await assert.rejects(svc.suspend(user, resolved.manifest.world_id, body), { statusCode: 409 });
  assert.equal((await svc.getWorld(user, resolved.manifest.world_id)).lifecycle.state, 'ACTIVO');
});

test('[Dorsey grant retention] revoked and expired history remains intact without blocking a fresh bounded grant', async () => {
  const f = setup(), svc = f.service(), owner = f.user(1), ctx = { kind: 'project', id: '100' };
  const history = Array.from({ length: 180 }, (_, index) => ({ grant_id: crypto.randomUUID(), resource_kind: 'project', resource_id: '100', subject_user_id: 3, owner_organization_id: 10, operations: ['read'], effect: 'allow', status: index < 90 ? 'revoked' : 'active', revision: 1, expires_at: new Date(Date.now() - 60000) }));
  await f.db.collection('dorsey_grants').insertMany(history);
  const created = await svc.authorization.grant(owner, ctx, '100', { subject_user_id: 3, operations: ['read'] });
  assert.equal(created.data.status, 'active'); assert.equal(f.f.data().dorsey_grants.length, 181);
  assert.equal((await svc.authorization.listGrants(owner, ctx, '100')).data.length, 1);
  assert.equal((await svc.project(f.user(3), '100')).data.analysis_run_id, 100);
});
