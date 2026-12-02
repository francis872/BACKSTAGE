const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
process.env.JWT_SECRET = 'isolated-dorsey-native-identity-test-key'; process.env.BCRYPT_ROUNDS = '4';
const { fixture } = require('./helpers/soiMongoMemoryFixture');
const { createMongoIdentityService } = require('../services/mongoIdentity.service');
const { createDorseyAuthorizationService } = require('../services/dorseyAuthorization.service');
const { createPersonalFeedService } = require('../services/personalFeed.service');
const { createCollaborationService } = require('../services/collaboration.service');
const { verifyToken, authenticate } = require('../auth');
const policy = require('./dorseyPolicy');
const user = session => { const p = verifyToken(session.token); return { user_id: p.sub, session_id: p.jti, session_version: p.sv, organization_id: p.organization_id }; };
const personalContext = person => ({ kind: 'personal', id: String(person.user.user_id) });
const organizationContext = person => ({ kind: 'organization', id: String(person.user.organization_id) });
const projectContext = id => ({ kind: 'project', id: String(id) });
const resource = id => ({ kind: 'project', id: String(id) });
function setup() {
  const f = fixture(), db = f.options.database;
  const infra = { getMongoDatabase: async () => db, withMongoTransaction: f.options.transaction, nextId: f.options.nextId, cleanDocument: row => row };
  const env = { HEBRA_ACTIVE_KEY_ID: 'dorsey_test', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ dorsey_test: crypto.randomBytes(32).toString('base64') }) };
  return { f, db, infra, env, identity: createMongoIdentityService(infra), authorization: createDorseyAuthorizationService({ infrastructure: infra }), personal: createPersonalFeedService({ infrastructure: infra, env }), collaboration: createCollaborationService(infra) };
}
let suffix = 0;
const input = (organization = false) => ({ name: 'Controlled Dorsey identity', email: `dorsey-${++suffix}@example.invalid`, password: 'Controlled-Dorsey-password-123', ...(organization ? { organization_name: 'Controlled Dorsey organization' } : { account_type: 'personal' }) });
async function actors() {
  const s = setup(), owner = await s.identity.register(input(true)), outsider = await s.identity.register(input());
  await s.db.collection('analysis_runs').insertOne({ analysis_run_id: 701, organization_id: owner.user.organization_id, requested_by_user_id: owner.user.user_id, project_name: 'Canonical controlled project', metadata: {} });
  await s.db.collection('analysis_runs').insertOne({ analysis_run_id: 702, organization_id: owner.user.organization_id, requested_by_user_id: owner.user.user_id, project_name: 'Separate controlled project', metadata: {} });
  return { ...s, owner, outsider };
}

test('[Dorsey/native identity] personal registration creates one identity, no organization or membership, and preserves explicit personal context after memberships exist', async () => {
  const { identity, f } = setup(), person = await identity.register(input());
  assert.equal(person.user.organization_id, null); assert.equal(person.user.role, null); assert.equal(person.organization, null);
  assert.equal(f.data().identity_users.length, 1); assert.equal(f.data().identity_organizations?.length || 0, 0); assert.equal(f.data().identity_memberships?.length || 0, 0);
  const organizationOwner = await identity.register(input(true));
  const personal = await identity.switchOrganization(organizationOwner.user.user_id, null);
  assert.equal(personal.user.user_id, organizationOwner.user.user_id); assert.equal(personal.user.organization_id, null); assert.equal(personal.user.memberships.length, 1);
  assert.equal((await identity.me(personal.user.user_id, null)).organization_id, null);
  assert.equal((await identity.me(personal.user.user_id)).organization_id, organizationOwner.user.organization_id);
  const credentials = input(); delete credentials.account_type;
  assert.equal((await identity.register(credentials)).user.organization_id, null);
  await assert.rejects(identity.register({ ...input(), role: 'admin' }), { statusCode: 400 });
  await assert.rejects(identity.register({ ...input(), organization_name: 'Ambiguous' }), { statusCode: 400 });
});

test('[Dorsey/policy] the executable boolean formula denies each failed term and profession never supplies a grant', () => {
  const all = { session: true, context: true, grant: true, conditions: true, deny: false };
  assert.equal(policy.authorize(all).allowed, true);
  assert.equal(policy.A(all), true); assert.equal(typeof policy.A({ ...all, grant: false }), 'boolean');
  for (const key of ['session','context','grant','conditions']) assert.equal(policy.authorize({ ...all, [key]: false }).allowed, false);
  assert.equal(policy.authorize({ ...all, deny: true }).allowed, false);
  assert.equal(policy.authorize({ ...all, grant: 1, profession: 'administrator' }).allowed, false);
  assert.equal(policy.organizationAllows('administrator', 'organization', 'read'), false);
  assert.equal(policy.organizationAllows('admin', 'project', 'sign'), false);
});

test('[Dorsey transaction session] concrete project decisions never overlap database operations on the same session', async () => {
  const f = await actors(), session = { controlled_session: true };
  let concurrent = 0, maximum = 0;
  const wrapped = { collection(name) {
    const collection = f.db.collection(name);
    return name !== 'analysis_runs' ? collection : new Proxy(collection, { get(target, property) {
      if (property !== 'findOne') return typeof target[property] === 'function' ? target[property].bind(target) : target[property];
      return async (...args) => { concurrent++; maximum = Math.max(maximum, concurrent); try { await new Promise(resolve => setImmediate(resolve)); return await target.findOne(...args); } finally { concurrent--; } };
    } });
  } };
  const authorization = createDorseyAuthorizationService({ infrastructure: f.infra });
  const requirements = [701, 702].map(id => ({ action: 'read', resource: resource(id) }));
  const decisions = await authorization.evaluateMany(user(f.owner), organizationContext(f.owner), requirements, { db: wrapped, session });
  assert(decisions.every(decision => decision.allowed));
  assert.equal(maximum, 1, 'MongoDB does not support parallel operations in one transaction session');
  maximum = 0;
  const outside = await authorization.evaluateMany(user(f.owner), organizationContext(f.owner), requirements, { db: wrapped });
  assert(outside.every(decision => decision.allowed));
  assert.equal(maximum, 2, 'Independent reads outside a transaction remain bounded and parallel');
});

test('[Dorsey/live authorization with isolated Mongo] external read grant addresses the same canonical project only, and read/edit/revoke remain separate', async () => {
  const { authorization: a, owner, outsider, f } = await actors();
  await assert.rejects(a.resolveContext(user(outsider), projectContext(701)), { statusCode: 404 });
  const created = (await a.grant(user(owner), organizationContext(owner), 701, { subject_user_id: outsider.user.user_id, operations: ['read'] })).data;
  const access = await a.requireAccess(user(outsider), projectContext(701), 'read', resource(701));
  assert.equal(access.resource.record.analysis_run_id, 701); assert.equal(access.resource.record.project_name, 'Canonical controlled project');
  assert.equal((await a.evaluate(user(outsider), projectContext(701), 'update', resource(701))).allowed, false);
  assert.equal((await a.evaluate(user(outsider), projectContext(701), 'read', { kind: 'project', id: 'collection' })).allowed, false);
  assert.equal((await a.evaluate(user(outsider), projectContext(701), 'read', resource(702))).allowed, false);
  assert.equal((await a.evaluate(user(outsider), projectContext(701), 'read', { kind: 'comparison', id: '701' })).allowed, false);
  assert.equal(f.data().identity_memberships.filter(row => row.user_id === outsider.user.user_id).length, 0);
  assert.equal(f.data().analysis_runs.length, 2);
  await a.revokeGrant(user(owner), organizationContext(owner), created.grant_id, created.revision);
  await assert.rejects(a.resolveContext(user(outsider), projectContext(701)), { statusCode: 404 });
  await assert.rejects(a.revokeGrant(user(owner), organizationContext(owner), created.grant_id, created.revision), { statusCode: 409 });
  await assert.rejects(a.grant(user(owner), organizationContext(owner), 701, { subject_user_id: outsider.user.user_id, operations: ['sign'] }), { statusCode: 403 });
});

test('[Dorsey/authorization] explicit denials dominate organization access; expiry and session revocation invalidate decisions from current storage', async () => {
  const { authorization: a, owner, outsider, db, infra } = await actors();
  await db.collection('identity_users').updateOne({ user_id: outsider.user.user_id }, { $set: { profile: { profession: 'architect', role: 'admin' } } });
  assert.equal((await a.evaluate(user(outsider), personalContext(outsider), 'manage', { kind: 'organization', id: String(owner.user.organization_id) })).allowed, false);
  await a.grant(user(owner), organizationContext(owner), 701, { subject_user_id: owner.user.user_id, operations: ['read'], effect: 'deny' });
  const decision = await a.evaluate(user(owner), organizationContext(owner), 'read', resource(701));
  assert.equal(decision.allowed, false); assert.equal(decision.checks.D, true);
  let now = Date.now(); const clocked = createDorseyAuthorizationService({ infrastructure: infra, now: () => now });
  await clocked.grant(user(owner), organizationContext(owner), 702, { subject_user_id: outsider.user.user_id, operations: ['read'], expires_at: new Date(now + 10000).toISOString() });
  assert.equal((await clocked.evaluate(user(outsider), projectContext(702), 'read', resource(702))).allowed, true);
  now += 10001; await assert.rejects(clocked.resolveContext(user(outsider), projectContext(702)), { statusCode: 404 });
  await db.collection('identity_users').updateOne({ user_id: owner.user.user_id }, { $inc: { session_version: 1 } });
  await assert.rejects(a.evaluate(user(owner), organizationContext(owner), 'read', resource(702)), { statusCode: 401 });
});

test('[Dorsey/transaction barrier] saving own authorized state serializes access without changing policy versions or creating memberships', async () => {
  const { authorization: a, owner, infra, db } = await actors(), ctx = projectContext(701);
  const before = await a.resolveContext(user(owner), ctx);
  await infra.withMongoTransaction((database, session) => a.requireAccess(user(owner), ctx, 'read', resource(701), { db: database, session, write: true }));
  const after = await a.resolveContext(user(owner), ctx);
  assert.deepEqual(after.versions, before.versions);
  assert.equal((await db.collection('analysis_runs').findOne({ analysis_run_id: 701 })).dorsey_access_revision, 1);
  await assert.rejects(a.requireAccess(user(owner), ctx, 'read', resource(701), { write: true }), { statusCode: 500 });
});

test('[Dorsey/personal Feed] native users publish encrypted private/public content without memberships; private organization posts and private personal posts remain separate', async () => {
  const { personal, collaboration, owner, outsider, f } = await actors();
  const privatePost = await personal.publish(user(outsider), { content: 'Private personal controlled text' });
  const publicPost = await personal.publish(user(outsider), { content: 'Public controlled text', visibility: 'public' });
  await collaboration.publish(owner.user.organization_id, owner.user.user_id, { content: 'Private organizational text', analysis_run_id: 701 });
  assert.equal((await personal.list(user(outsider))).data.length, 2);
  const foreign = (await personal.list(user(owner))).data; assert.equal(foreign.length, 1); assert.equal(foreign[0].operational_event_id, publicPost.operational_event_id);
  assert.equal((await collaboration.list(owner.user.organization_id, owner.user.user_id)).data.length, 1);
  await assert.rejects(personal.comment(user(owner), privatePost.operational_event_id, { content: 'Unauthorized' }), { statusCode: 404 });
  await personal.comment(user(owner), publicPost.operational_event_id, { content: 'Public response' });
  assert.equal((await personal.list(user(outsider))).data.find(row => row.operational_event_id === publicPost.operational_event_id).comments[0].content, 'Public response');
  const stored = f.data().operational_events.filter(row => row.kind === 'dorsey.personal_feed');
  assert(stored.every(row => row.envelope.algorithm === 'AES-256-GCM' && !Object.hasOwn(row, 'content')));
  assert(!JSON.stringify(stored).includes('Private personal controlled text'));
  assert(!JSON.stringify(f.data().soi_audit_events).includes('Private personal controlled text'));
  await assert.rejects(personal.publish(user(outsider), { content: 'Bad privilege', role: 'admin' }), { statusCode: 400 });
  await assert.rejects(personal.publish(user(outsider), { content: 'Bad audience', shared_organization_ids: [owner.user.organization_id] }), { statusCode: 400 });
});

test('[Dorsey/personal Feed] visibility tampering fails integrity and missing protection rolls back the attempted publication', async () => {
  const { personal, outsider, f, infra } = await actors();
  await personal.publish(user(outsider), { content: 'Bound visibility' });
  f.data().operational_events.find(row => row.kind === 'dorsey.personal_feed').visibility = 'public';
  await assert.rejects(personal.list(user(outsider)), { statusCode: 409 });
  const unconfigured = createPersonalFeedService({ infrastructure: infra, env: {} }), before = f.data().operational_events.length;
  await assert.rejects(unconfigured.publish(user(outsider), { content: 'Never plaintext' }), { statusCode: 503 });
  assert.equal(f.data().operational_events.length, before);
});

test('[Dorsey/HTTP native Feed] account without organization reaches its Feed, cannot forge organizational context, and revoked native sessions are rejected', async t => {
  const { personal, collaboration, identity, outsider, owner, db } = await actors();
  const express = require('express'), app = express(); app.use(express.json());
  const orgService = require('../services/organization.service');
  const organizationContext = require('../middleware/organizationContext').createRequireOrganizationContext({ getUserMemberships: (id, session) => identity.getUserMemberships(id, session), resolveMembership: orgService.resolveMembership });
  app.use('/feed', require('../routes/feed.routes').createFeedRouter({ personal, collaboration, organizationContext }));
  app.use(require('../middleware/errorHandler')); const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); }); const base = 'http://127.0.0.1:' + server.address().port;
  const request = (path, options = {}) => fetch(base + path, { ...options, headers: { Authorization: 'Bearer ' + outsider.token, 'Content-Type': 'application/json', ...options.headers } });
  assert.equal((await request('/feed')).status, 200);
  assert.equal((await request('/feed?context=personal', { method: 'POST', body: JSON.stringify({ content: 'A controlled HTTP publication' }) })).status, 201);
  assert.equal((await request('/feed?context=organization', { headers: { 'X-Organization-Id': String(owner.user.organization_id) } })).status, 403);
  assert.equal((await request('/feed/capabilities?context=personal')).status, 200);
  await db.collection('identity_users').updateOne({ user_id: outsider.user.user_id }, { $inc: { session_version: 1 } });
  assert.equal((await request('/feed')).status, 401);
});

test('[Dorsey/HTTP native identity] register and login support Feed-only users and explicit personal switching preserves one identity', async t => {
  const { identity, personal, collaboration, f } = setup();
  const runtime = require('../services/mongoIdentity.service').service, previous = { ...runtime }; Object.assign(runtime, identity); t.after(() => Object.assign(runtime, previous));
  const express = require('express'), app = express(); app.use(express.json()); app.use('/auth', require('../routes/auth.routes'));
  app.use('/feed', require('../routes/feed.routes').createFeedRouter({ personal, collaboration })); app.use(require('../middleware/errorHandler'));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve)); t.after(() => { server.closeAllConnections(); server.close(); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, body, token) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
  const credentials = input(), response = await post('/auth/register', credentials); assert.equal(response.status, 201);
  const person = await response.json(); assert.equal(person.user.organization_id, null); assert.equal(f.data().identity_users.length, 1);
  assert.equal(f.data().identity_organizations?.length || 0, 0); assert.equal(f.data().identity_memberships?.length || 0, 0);
  assert.equal((await fetch(base + '/feed', { headers: { Authorization: 'Bearer ' + person.token } })).status, 200);
  assert.equal((await post('/auth/login', { email: credentials.email, password: credentials.password })).status, 200);
  const owner = await identity.register(input(true)), switched = await post('/auth/switch-organization', { organization_id: null }, owner.token); assert.equal(switched.status, 200);
  const selected = await switched.json(); assert.equal(selected.user.user_id, owner.user.user_id); assert.equal(selected.user.organization_id, null); assert.equal(selected.user.memberships.length, 1);
  assert.equal((await (await fetch(base + '/auth/me', { headers: { Authorization: 'Bearer ' + selected.token } })).json()).organization_id, null);
  assert.equal((await post('/auth/switch-organization', { organization_id: owner.user.organization_id, role: 'admin' }, selected.token)).status, 400);
});

test('[Dorsey/legacy project HTTP] explicit denials also block native project links and remove list/Feed project references', async t => {
  const { authorization: a, collaboration, owner } = await actors();
  const { createProjectGuard, filterProjectRows } = require('../middleware/dorseyProjectAccess');
  const express = require('express'), app = express(), routes = express.Router();
  routes.use(authenticate, (req, res, next) => { req.organization = { organization_id: owner.user.organization_id }; next(); });
  routes.param('id', createProjectGuard(a)); routes.get('/:id', (req, res) => res.json({ id: req.params.id })); app.use('/analysis', routes); app.use(require('../middleware/errorHandler'));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve)); t.after(() => { server.closeAllConnections(); server.close(); });
  const read = () => fetch('http://127.0.0.1:' + server.address().port + '/analysis/701', { headers: { Authorization: 'Bearer ' + owner.token } });
  await collaboration.publish(owner.user.organization_id, owner.user.user_id, { content: 'Retained legitimate text', analysis_run_id: 701 }); assert.equal((await read()).status, 200);
  await a.grant(user(owner), organizationContext(owner), 701, { subject_user_id: owner.user.user_id, operations: ['read'], effect: 'deny' });
  assert.equal((await read()).status, 403);
  assert.deepEqual((await filterProjectRows(user(owner), owner.user.organization_id, [{ analysis_run_id: 701 }, { analysis_run_id: 702 }], a)).map(row => row.analysis_run_id), [702]);
  const post = (await collaboration.list(owner.user.organization_id, owner.user.user_id)).data[0]; assert.equal(post.project_reference, null); assert.equal(post.content, 'Retained legitimate text');
  await assert.rejects(collaboration.publish(owner.user.organization_id, owner.user.user_id, { content: 'Forbidden project reference', analysis_run_id: 701 }), { statusCode: 403 });
});
