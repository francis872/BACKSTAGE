// Opt-in real-Mongo verification helper. It never opens a connection or reads
// private environment files. The caller must establish the authorized test-only
// target and own every supplied actor, organization and canonical project.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { BSON } = require('mongodb');
const { createDorseyWorldService } = require('../../services/dorseyWorld.service');
const { createDorseyAuthorizationService } = require('../../services/dorseyAuthorization.service');
const { canonical } = require('../../services/hebraCipher.service');

const positive = value => Number.isSafeInteger(value) && value > 0;
const digest = value => crypto.createHash('sha256').update(canonical(BSON.EJSON.serialize(value, { relaxed: false }))).digest('hex');
const code = error => Number(error?.statusCode || error?.status || error?.code) || null;
const settingsOf = value => ({ profiles: value.profiles, active_profile: value.active_profile, preferences: value.preferences });
const projectContext = id => ({ kind: 'project', id: String(id) });
const projectResource = id => ({ kind: 'project', id: String(id) });

function certificationPlan() {
  return { mode: 'injected_real_mongo_only', automatic_connection: false, automatic_indexes: false,
    required_indexes: { dorsey_worlds: ['unique(user_id,world_id)'], dorsey_preferences: ['unique(user_id)'], dorsey_grants: ['unique(grant_id)'] },
    checks: ['transaction_session_authorization', 'preferences_CAS_race', 'activation_identical_command_race', 'state_CAS_race', 'state_identical_command_race', 'rollback_after_audit_insert', 'revocation_between_authorization_and_write', 'recovery_after_grant_revocation'],
    caller_owns: ['two synthetic native identities and sessions', 'owner organization', 'other organization', 'canonical synthetic project'],
    effects: 'only supplied actors preferences/worlds and supplied project grants/name attempt; native authorization and audit barriers are exercised',
    cleanup: 'caller removes its run-owned synthetic records; helper revokes its own grant', Atlas_certified_by_helper_alone: false };
}

function checkedArguments({ infrastructure, env, actors, organizationId, projectId, recordCheck }) {
  assert(infrastructure && ['getMongoDatabase','withMongoTransaction','nextId','cleanDocument'].every(key => typeof infrastructure[key] === 'function'), 'A caller-owned Mongo infrastructure is required');
  assert(env && typeof env.HEBRA_ACTIVE_KEY_ID === 'string' && typeof env.HEBRA_ENCRYPTION_KEYS === 'string', 'Explicit test-environment encryption settings are required');
  assert(actors && positive(actors.owner?.user_id) && positive(actors.other?.user_id) && actors.owner.user_id !== actors.other.user_id, 'Two distinct synthetic actors are required');
  assert(positive(organizationId) && positive(projectId) && actors.owner.organization_id === organizationId && positive(actors.other.organization_id) && actors.other.organization_id !== organizationId, 'The supplied actors must have separate organizations');
  assert(recordCheck === undefined || typeof recordCheck === 'function', 'recordCheck must be a callback');
}

function proxyDatabase(database, wrapCollection) {
  return new Proxy(database, { get(target, property) {
    if (property === 'collection') return name => wrapCollection(name, target.collection(name));
    const value = Reflect.get(target, property, target); return typeof value === 'function' ? value.bind(target) : value;
  } });
}

async function requireIndexes(db, name, expected) {
  const indexes = await db.collection(name).listIndexes().toArray();
  assert(indexes.some(index => index.unique === true && JSON.stringify(index.key) === JSON.stringify(expected)), 'Required unique certification index is missing');
}

function requireRace(results, successCount, deniedCode) {
  const successes = results.filter(result => result.status === 'fulfilled');
  const failures = results.filter(result => result.status === 'rejected');
  assert.equal(successes.length, successCount, 'Unexpected concurrent success count');
  assert(failures.every(result => code(result.reason) === deniedCode), 'Unexpected concurrent rejection class');
  return successes.map(result => result.value);
}

async function runDorseyMongoConcurrency(options = {}) {
  checkedArguments(options);
  const { infrastructure: infra, env, actors: { owner, other }, organizationId, projectId, recordCheck } = options;
  const db = await infra.getMongoDatabase();
  assert(typeof db.command === 'function', 'Real MongoDB topology evidence is required before writes');
  const hello = await db.command({ hello: 1 });
  assert(hello.setName || hello.msg === 'isdbgrid', 'A transactional MongoDB topology is required');
  await requireIndexes(db, 'dorsey_worlds', { user_id: 1, world_id: 1 });
  await requireIndexes(db, 'dorsey_preferences', { user_id: 1 });
  await requireIndexes(db, 'dorsey_grants', { grant_id: 1 });
  const project = await db.collection('analysis_runs').findOne({ analysis_run_id: projectId, organization_id: organizationId });
  assert(project, 'The supplied canonical project must belong to the supplied test organization');
  assert.equal(await db.collection('identity_memberships').countDocuments({ user_id: other.user_id, organization_id: organizationId }), 0, 'The external actor must not already belong to the owner organization');
  const service = () => createDorseyWorldService({ infrastructure: infra, env });
  const svc = service(), authorization = createDorseyAuthorizationService({ infrastructure: infra });
  const checks = [], prefix = 'cert_' + crypto.randomBytes(8).toString('hex');
  const record = async (name, evidence) => { const result = { name, status: 'PASS', evidence }; checks.push(result); await recordCheck?.(result); };

  await infra.withMongoTransaction(async (database, session) => {
    const decisions = await authorization.evaluateMany(owner, { kind: 'organization', id: String(organizationId) }, ['read','update'].map(action => ({ action, resource: projectResource(projectId) })), { db: database, session });
    assert(decisions.every(result => result.allowed === true));
  });
  await record('transaction_session_authorization', { decisions: 2, same_session: true });

  const initialPreferences = await svc.getPreferences(owner);
  const inputs = [false, true].map(saveData => ({ revision: initialPreferences.revision, settings: { ...settingsOf(initialPreferences), preferences: { ...initialPreferences.preferences, saveData } } }));
  const preferencesRace = await Promise.allSettled(inputs.map(input => svc.savePreferences(owner, input)));
  const [preferencesWinner] = requireRace(preferencesRace, 1, 409);
  const currentPreferences = await service().getPreferences(owner);
  assert.equal(currentPreferences.revision, initialPreferences.revision + 1);
  assert.equal(currentPreferences.preferences.saveData, preferencesWinner.preferences.saveData);
  assert.equal(await db.collection('dorsey_preferences').countDocuments({ user_id: owner.user_id }), 1);
  await record('preferences_CAS_race', { simultaneous_requests: 2, committed: 1, conflicts: 1, revision_delta: 1, persistent_rows: 1 });

  const resolution = await svc.resolve(owner, { context: { kind: 'personal', id: String(owner.user_id) }, task: 'read-feed' });
  const world = resolution.manifest.world_id;
  assert.equal(await db.collection('dorsey_worlds').countDocuments({ user_id: owner.user_id, world_id: world }), 0, 'The new preferences revision must address a fresh controlled world');
  const activation = { spec: resolution.spec, world_id: world, revision: 0, command_key: prefix + '_activation', intention: 'open_context' };
  const activations = requireRace(await Promise.allSettled([svc.activate(owner, activation), svc.activate(owner, activation)]), 2);
  assert(activations.every(result => result.lifecycle.revision === 1));
  assert(activations.some(result => result.idempotent_replay === true));
  assert.equal(await db.collection('dorsey_worlds').countDocuments({ user_id: owner.user_id, world_id: world }), 1);
  await record('activation_identical_command_race', { simultaneous_requests: 2, successful_responses: 2, revision_delta: 1, persistent_rows: 1, replay_observed: true });

  const stateCommands = ['A','B'].map(label => ({ revision: 1, command_key: prefix + '_state_' + label, state: { drafts: { feed: { text: prefix + '_controlled_' + label } } } }));
  const [stateWinner] = requireRace(await Promise.allSettled(stateCommands.map(input => svc.save(owner, world, input))), 1, 409);
  const afterRace = await service().getWorld(owner, world);
  assert.equal(afterRace.lifecycle.revision, 2);
  assert.equal(afterRace.saved_state.drafts.feed.text, stateWinner.saved_state.drafts.feed.text);
  await record('state_CAS_race', { simultaneous_requests: 2, committed: 1, conflicts: 1, revision_delta: 1 });

  const auditFilter = { user_id: owner.user_id, resource_type: 'dorsey_world', resource_id: world, action: 'dorsey.world.save' };
  const auditBeforeReplay = await db.collection('soi_audit_events').countDocuments(auditFilter);
  const repeated = { revision: 2, command_key: prefix + '_same_command', state: { drafts: { feed: { text: prefix + '_replayed' } } } };
  const replays = requireRace(await Promise.allSettled([svc.save(owner, world, repeated), svc.save(owner, world, repeated)]), 2);
  assert(replays.every(result => result.lifecycle.revision === 3));
  assert(replays.some(result => result.idempotent_replay === true));
  assert.equal(await db.collection('soi_audit_events').countDocuments(auditFilter), auditBeforeReplay + 1);
  await record('state_identical_command_race', { simultaneous_requests: 2, successful_responses: 2, revision_delta: 1, domain_audit_delta: 1, replay_observed: true });

  const beforeFailure = await db.collection('dorsey_worlds').findOne({ user_id: owner.user_id, world_id: world });
  const ownerBarrierBefore = (await db.collection('identity_users').findOne({ user_id: owner.user_id })).dorsey_access_revision || 0;
  const auditBeforeFailure = await db.collection('soi_audit_events').countDocuments(auditFilter);
  let insertedAuditBeforeFailure = false;
  const failingInfra = { ...infra, withMongoTransaction: work => infra.withMongoTransaction((database, session) => work(proxyDatabase(database, (name, collection) => name !== 'soi_audit_events' ? collection : new Proxy(collection, { get(target, property) {
    if (property !== 'insertOne') { const value = Reflect.get(target, property, target); return typeof value === 'function' ? value.bind(target) : value; }
    return async (document, insertOptions) => {
      const result = await target.insertOne(document, insertOptions);
      if (document.action === auditFilter.action && document.resource_id === world && document.user_id === owner.user_id) { insertedAuditBeforeFailure = true; const error = new Error('Controlled certification audit interruption'); error.code = 'DORSEY_CERT_AUDIT_FAILURE'; throw error; }
      return result;
    };
  } })), session)) };
  const failed = createDorseyWorldService({ infrastructure: failingInfra, env });
  await assert.rejects(failed.save(owner, world, { revision: 3, command_key: prefix + '_rollback', state: { drafts: { feed: { text: prefix + '_must_not_commit' } } } }), error => error.code === 'DORSEY_CERT_AUDIT_FAILURE');
  assert(insertedAuditBeforeFailure, 'The interruption must occur after the real audit insert');
  assert.equal(digest(await db.collection('dorsey_worlds').findOne({ user_id: owner.user_id, world_id: world })), digest(beforeFailure));
  assert.equal((await db.collection('identity_users').findOne({ user_id: owner.user_id })).dorsey_access_revision || 0, ownerBarrierBefore);
  assert.equal(await db.collection('soi_audit_events').countDocuments(auditFilter), auditBeforeFailure);
  await record('rollback_after_audit_insert', { state_unchanged: true, actor_barrier_unchanged: true, own_audit_unchanged: true, interruption_after_real_insert: true });

  let previousEdit = false;
  try { previousEdit = (await authorization.evaluate(other, projectContext(projectId), 'update', projectResource(projectId))).allowed; }
  catch (error) { if (![403,404].includes(code(error))) throw error; }
  assert.equal(previousEdit, false, 'The external actor must not already have edit authority on the controlled project');
  const created = await authorization.grant(owner, projectContext(projectId), projectId, { subject_user_id: other.user_id, operations: ['read','update'] });
  let grantRevoked = false, releaseWriter = () => {}, writer;
  try {
    const externalResolution = await svc.resolve(other, { context: projectContext(projectId), task: 'professional-work' });
    const externalWorld = await svc.activate(other, { spec: externalResolution.spec, world_id: externalResolution.manifest.world_id, revision: 0, command_key: prefix + '_external_open', intention: 'open_project' });
    const baseline = await db.collection('analysis_runs').findOne({ analysis_run_id: projectId });
    const otherBarrierBefore = (await db.collection('identity_users').findOne({ user_id: other.user_id })).dorsey_access_revision || 0;
    let reached, first = true;
    const entered = new Promise(resolve => { reached = resolve; });
    const released = new Promise(resolve => { releaseWriter = resolve; });
    const pausedInfra = { ...infra, withMongoTransaction: work => infra.withMongoTransaction((database, session) => work(proxyDatabase(database, (name, collection) => name !== 'identity_users' ? collection : new Proxy(collection, { get(target, property) {
      if (property !== 'updateOne') { const value = Reflect.get(target, property, target); return typeof value === 'function' ? value.bind(target) : value; }
      return async (filter, update, updateOptions) => { if (first && filter.user_id === other.user_id && update.$inc?.dorsey_access_revision === 1) { first = false; reached(); await released; } return target.updateOne(filter, update, updateOptions); };
    } })), session)) };
    const paused = createDorseyWorldService({ infrastructure: pausedInfra, env });
    writer = paused.updateProject(other, projectId, { revision: baseline.dorsey_content_revision || 0, name: prefix + '_must_not_rename' });
    // Attach a rejection handler before awaiting the controlled barrier.
    const outcome = writer.then(value => ({ value }), error => ({ error }));
    let timer;
    try { await Promise.race([entered, outcome.then(result => { throw result.error || new Error('The controlled writer did not reach its authorization barrier'); }), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Controlled authorization barrier timed out')), 15000); })]); }
    finally { clearTimeout(timer); }
    await authorization.revokeGrant(owner, projectContext(projectId), created.data.grant_id, created.data.revision); grantRevoked = true;
    releaseWriter();
    const result = await outcome;
    assert(result.error && [403,404].includes(code(result.error)), 'An operation authorized before revocation must not commit after its conflicting transaction retries');
    const current = await db.collection('analysis_runs').findOne({ analysis_run_id: projectId });
    assert.equal(current.project_name, baseline.project_name);
    assert.equal(current.dorsey_content_revision || 0, baseline.dorsey_content_revision || 0);
    assert.equal((await db.collection('identity_users').findOne({ user_id: other.user_id })).dorsey_access_revision || 0, otherBarrierBefore);
    await record('revocation_between_authorization_and_write', { pause_before_first_authorization_write: true, revocation_committed_first: true, stale_write_rejected: true, canonical_name_unchanged: true, actor_barrier_unchanged: true });
    await assert.rejects(svc.getWorld(other, externalWorld.manifest.world_id), error => [403,404,409].includes(code(error)));
    await assert.rejects(svc.save(other, externalWorld.manifest.world_id, { revision: externalWorld.lifecycle.revision, command_key: prefix + '_revoked_state', state: {} }), error => [403,404,409].includes(code(error)));
    await assert.rejects(svc.updateProject(other, projectId, { revision: current.dorsey_content_revision || 0, name: prefix + '_revoked_write' }), error => [403,404].includes(code(error)));
    await record('recovery_after_grant_revocation', { old_world_rejected: true, old_state_write_rejected: true, new_project_write_rejected: true });
  } finally {
    releaseWriter(); await writer?.catch(() => {});
    if (!grantRevoked) await authorization.revokeGrant(owner, projectContext(projectId), created.data.grant_id, created.data.revision);
  }
  return { status: 'PASS', mode: 'injected_real_mongo_transactions', checks, automatic_connection: false, Atlas_certified_by_helper_alone: false, records_owned_by_caller: true };
}

module.exports = { runDorseyMongoConcurrency, certificationPlan };
