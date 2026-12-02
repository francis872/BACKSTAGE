// Explicit, disposable Atlas namespace only. The default operation is a plan:
// no secrets are read, no connection is made and no records are written.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { MongoClient } = require('mongodb');
const dotenv = require('dotenv');
const ROOT = path.resolve(__dirname, '../..');
const DATABASE = /^bs_dorsey_cert_20261202_[a-f0-9]{12}$/;
const DATABASE_PREFIX = 'bs_dorsey_cert_';
const ATLAS_FREE_DATABASE_BYTES = 38;
const SENTINEL = '__dorsey_cert_owner';
const COLLECTIONS = Object.freeze([SENTINEL, 'soi_schema_versions', 'soi_counters', 'identity_users', 'identity_organizations', 'identity_memberships', 'identity_invitations', 'dorsey_worlds', 'dorsey_preferences', 'dorsey_grants', 'soi_audit_events', 'soi_audit_heads', 'analysis_runs', 'operational_events']);
const ENV_KEYS = ['MONGODB_URI','MONGODB_DB','MONGODB_SPATIAL_DB','MONGODB_DNS_SERVERS'];
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const stateHash = value => hash(require('../services/hebraCipher.service').canonical(value));
class Blocked extends Error { constructor(code) { super('An authorized test precondition is unavailable'); this.code = code; this.status = 'BLOCKED'; } }
const gate = (condition, code) => { if (!condition) throw new Blocked(code); };
const safeCode = error => /^[A-Z0-9_]{1,80}$/.test(String(error?.code || '')) ? String(error.code) : error?.name === 'AssertionError' ? 'ASSERTION_FAILED' : 'VERIFICATION_OPERATION_FAILED';
const inside = (root, target) => { const relative = path.relative(root, target); return relative === '' || relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative); };

function failureDiagnostic(error) {
  const categories = ['AssertionError','MongoServerError','MongoNetworkError','MongoServerSelectionError','MongoNotConnectedError','MongoExpiredSessionError','MongoParseError','TypeError','Error'];
  const result = { category: categories.includes(error?.name) ? error.name : 'Error', ...(Number.isInteger(error?.code) ? { numeric_code: error.code } : {}) };
  if (error?.name === 'AssertionError') {
    const scalar = value => typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value);
    if (scalar(error.actual)) result.actual = error.actual;
    if (scalar(error.expected)) result.expected = error.expected;
    if (['==','===','!=','!==','deepEqual','deepStrictEqual','ok','match','throws','fail'].includes(error.operator)) result.operator = error.operator;
  }
  const frames = [];
  for (const line of String(error?.stack || '').split('\n').slice(1)) {
    const match = /^\s+at\s+(?:(.*?)\s+\()?((?:[A-Za-z]:[\\/]|\/)[^()\n]*):(\d+):(\d+)\)?$/.exec(line);
    if (!match || !inside(ROOT, match[2])) continue;
    frames.push({ file: path.relative(ROOT, match[2]).replaceAll('\\', '/'), line: Number(match[3]), column: Number(match[4]), ...(match[1] && /^[A-Za-z0-9_.$<> ]{1,80}$/.test(match[1]) ? { function: match[1] } : {}) });
    if (frames.length === 6) break;
  }
  if (frames.length) result.frames = frames;
  return result;
}

function plan() {
  return { mode: 'plan_only', connection: false, writes: false, target: 'fresh_exclusive_Atlas_test_database_bound_to_control_plane_attestation',
    modes: ['--preflight', '--execute'], required: ['--test-environment', '--attestation <file>', '--evidence-dir <docs/dorsey/...>'], optional: ['--env-file <private_file>; otherwise filtered process environment'],
    database_pattern: DATABASE.source, maximum_database_name_bytes: ATLAS_FREE_DATABASE_BYTES, permitted_collections: COLLECTIONS, cleanup: 'verified sentinel and exact database nonce; drop only the listed collections in that disposable namespace, never dropDatabase',
    checks: ['TLS_and_verified_test_target', 'fresh_namespace_and_additive_indexes', 'native_identity_and_HTTP_isolation', 'encrypted_persistence_and_independent_process_restart', 'logical_and_physical_TTL', 'revoked_and_expired_sessions_and_grants', 'concurrency_idempotency_and_rollback', 'native_audit_chain', 'owned_namespace_cleanup'],
    provider_disk_encryption_certified: false, human_acceptance_certified: false, Preview_deployed: false, production_modified: false };
}

function parseArgs(args) {
  const options = { mode: 'plan', testEnvironment: false };
  for (let index = 0; index < args.length; index++) {
    const flag = args[index];
    if (['--preflight','--execute'].includes(flag)) { gate(options.mode === 'plan', 'CLI_MODE_CONFLICT'); options.mode = flag.slice(2); }
    else if (flag === '--test-environment') options.testEnvironment = true;
    else if (['--env-file','--attestation','--evidence-dir'].includes(flag)) { gate(typeof args[index + 1] === 'string' && !args[index + 1].startsWith('--'), 'CLI_VALUE_REQUIRED'); options[({ '--env-file':'envFile', '--attestation':'attestationFile', '--evidence-dir':'evidenceDir' })[flag]] = args[++index]; }
    else if (flag !== '--help') throw new Blocked('CLI_OPTION_NOT_REGISTERED');
  }
  return options;
}

function validateConfiguration(input, attestation, now = Date.now()) {
  gate(input && typeof input.MONGODB_URI === 'string' && input.MONGODB_URI, 'TEST_CONNECTION_REQUIRED');
  let uri; try { uri = new URL(input.MONGODB_URI); } catch { throw new Blocked('TEST_CONNECTION_INVALID'); }
  const database = input.MONGODB_DB || input.MONGODB_SPATIAL_DB;
  gate(typeof database === 'string', 'EXCLUSIVE_TEST_NAMESPACE_REQUIRED');
  gate(Buffer.byteLength(database, 'utf8') <= ATLAS_FREE_DATABASE_BYTES, 'ATLAS_FREE_DATABASE_NAME_TOO_LONG');
  gate(DATABASE.test(database), 'EXCLUSIVE_TEST_NAMESPACE_REQUIRED');
  gate(uri.protocol === 'mongodb+srv:' && uri.hostname.toLowerCase().endsWith('.mongodb.net') && uri.username && uri.password && !uri.port, 'ATLAS_SRV_TLS_TARGET_REQUIRED');
  for (const [name, value] of uri.searchParams) {
    const key = name.toLowerCase(), enabled = String(value).toLowerCase();
    gate(!(['tls','ssl'].includes(key) && enabled !== 'true') && !['tlsallowinvalidcertificates','tlsallowinvalidhostnames','tlsinsecure'].includes(key), 'UNSAFE_TLS_OPTION_REJECTED');
  }
  gate(attestation?.status === 'PASS' && attestation.target, 'CONTROL_PLANE_ATTESTATION_REQUIRED');
  const checked = Date.parse(attestation.checked_at);
  gate(Number.isFinite(checked) && checked <= now + 120000 && checked >= now - 1800000, 'CONTROL_PLANE_ATTESTATION_EXPIRED');
  const expected = ['project_is_authorized_staging','cluster_matches_configured_connection','database_name_is_test','minimum_privilege_verified','no_unrestricted_network'];
  gate(expected.every(key => attestation.target[key] === true), 'CONTROL_PLANE_RESTRICTIONS_UNVERIFIED');
  let username; try { username = decodeURIComponent(uri.username); } catch { throw new Blocked('TEST_CONNECTION_INVALID'); }
  gate(attestation.target.host_sha256 === hash(uri.hostname.toLowerCase()) && attestation.target.database_sha256 === hash(database) && attestation.target.database_user_sha256 === hash(username), 'CONTROL_PLANE_TARGET_MISMATCH');
  return { uri: input.MONGODB_URI, database, hostHash: hash(uri.hostname.toLowerCase()), databaseHash: hash(database), userHash: hash(username), dns: input.MONGODB_DNS_SERVERS || '' };
}

function cleanupScope(database, sentinel, collectionNames) {
  gate(typeof database === 'string' && Buffer.byteLength(database, 'utf8') <= ATLAS_FREE_DATABASE_BYTES && DATABASE.test(database), 'CLEANUP_NAMESPACE_REJECTED');
  const runId = 'dorsey-cert-' + database.slice(DATABASE_PREFIX.length).replace('_', '-');
  gate(sentinel?._id === 'owner' && sentinel.run_id === runId && sentinel.namespace === database, 'CLEANUP_OWNERSHIP_UNVERIFIED');
  gate(collectionNames.every(name => COLLECTIONS.includes(name)), 'CLEANUP_UNEXPECTED_COLLECTION');
  return { runId, collections: collectionNames.filter(name => name !== SENTINEL).concat(collectionNames.includes(SENTINEL) ? [SENTINEL] : []) };
}

function clientOptions(config) {
  const options = { tls: true, tlsAllowInvalidCertificates: false, tlsAllowInvalidHostnames: false, serverSelectionTimeoutMS: 15000, connectTimeoutMS: 10000, maxPoolSize: 5, appName: 'backstage-dorsey-authorized-certification' };
  if (config.dns) Object.assign(options, require('../infrastructure/mongoDns').configureMongoDns({ MONGODB_DNS_SERVERS: config.dns }));
  return options;
}

function makeInfrastructure(client, db) {
  return { getMongoDatabase: async () => db, cleanDocument: row => row && Object.fromEntries(Object.entries(row).filter(([key]) => key !== '_id')),
    async withMongoTransaction(work) { const session = client.startSession(); try { return await session.withTransaction(() => work(db, session), { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' }); } finally { await session.endSession(); } },
    async nextId(kind, session) { gate(Object.hasOwn(require('../infrastructure/mongoIndexRegistry').INDEXES, kind) && kind !== 'soi_counters', 'SEQUENCE_NOT_REGISTERED'); const row = await db.collection('soi_counters').findOneAndUpdate({ _id: kind }, { $inc: { value: 1 } }, { upsert: true, session, returnDocument: 'after', includeResultMetadata: false }); assert(Number.isSafeInteger(row.value) && row.value > 0); return row.value; } };
}

async function independentProcessRead(config, attestation, env, actor, worldId, expectedState) {
  const childEnvironment = Object.fromEntries(['SystemRoot','SYSTEMROOT','WINDIR','PATH','Path','TEMP','TMP','APPDATA','LOCALAPPDATA','USERPROFILE'].filter(key => typeof process.env[key] === 'string').map(key => [key, process.env[key]]));
  const child = fork(__filename, ['--internal-reader'], { windowsHide: true, stdio: ['ignore','ignore','ignore','ipc'], env: childEnvironment });
  try { return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Blocked('INDEPENDENT_PROCESS_TIMEOUT')), 30000);
    child.once('error', () => { clearTimeout(timer); reject(new Blocked('INDEPENDENT_PROCESS_UNAVAILABLE')); });
    child.once('exit', () => { clearTimeout(timer); reject(new Blocked('INDEPENDENT_PROCESS_FAILED')); });
    child.once('message', result => { clearTimeout(timer); result?.status === 'PASS' ? resolve(result) : reject(new Blocked('INDEPENDENT_PROCESS_READ_FAILED')); });
    child.send({ input: { MONGODB_URI: config.uri, MONGODB_DB: config.database, MONGODB_DNS_SERVERS: config.dns }, attestation, env, actor, worldId, expectedStateHash: stateHash(expectedState) });
  }); } finally { if (child.connected) child.disconnect(); child.kill(); }
}

async function readerChild() {
  gate(typeof process.send === 'function', 'INTERNAL_READER_IPC_REQUIRED');
  const message = await new Promise(resolve => process.once('message', resolve)); let client;
  try {
    const config = validateConfiguration(message.input, message.attestation); Object.assign(process.env, message.env);
    client = new MongoClient(config.uri, clientOptions(config)); await client.connect();
    const service = require('../services/dorseyWorld.service').createDorseyWorldService({ infrastructure: makeInfrastructure(client, client.db(config.database)), env: message.env });
    const restored = await service.getWorld(message.actor, message.worldId);
    assert.equal(stateHash(restored.saved_state), message.expectedStateHash);
    await new Promise(resolve => process.send({ status: 'PASS', fresh_process: true, independent_connection: true, state_hash_matches: true, revision: restored.lifecycle.revision }, resolve));
  } catch { await new Promise(resolve => process.send({ status: 'FAIL', code: 'INDEPENDENT_READER_REJECTED' }, resolve)); }
  finally { await client?.close(); if (process.connected) process.disconnect(); }
}

async function execute(options = {}) {
  const report = { started_at: new Date().toISOString(), mode: options.mode || 'preflight', status: 'BLOCKED', checks: [], deployment: false, production_modified: false, memory_database_used: false,
    custody: { application_keys: 'ephemeral_synthetic_test_keys_in_process_memory_only', original_environment_keys_certified: false }, provider_at_rest_encryption: { status: 'NOT TESTED' }, human_desktop: { status: 'NOT TESTED' }, physical_mobile: { status: 'NOT TESTED' }, Preview_protection: { status: 'NOT TESTED' } };
  let client, db, server, config, owned = false, stage = 'safety_gate', evidenceDir;
  const emit = name => console.log(JSON.stringify({ event: 'dorsey.certification.progress', stage: name }));
  const record = (name, evidence = {}) => { report.checks.push({ name, status: 'PASS', evidence }); emit(name); };
  try {
    gate(options.testEnvironment === true && ['preflight','execute'].includes(options.mode), 'EXPLICIT_TEST_MODE_REQUIRED');
    const candidate = options.envFile ? dotenv.parse(fs.readFileSync(path.resolve(options.envFile))) : options.env || process.env;
    const input = Object.fromEntries(ENV_KEYS.filter(key => typeof candidate[key] === 'string').map(key => [key, candidate[key]]));
    const attestation = options.attestation || (options.attestationFile && JSON.parse(fs.readFileSync(path.resolve(options.attestationFile), 'utf8')));
    config = validateConfiguration(input, attestation);
    evidenceDir = path.resolve(options.evidenceDir || path.join(ROOT, 'docs/dorsey/2026-12-02-certification/evidence/atlas'));
    gate(inside(path.join(ROOT, 'docs/dorsey'), evidenceDir), 'EVIDENCE_DESTINATION_REJECTED');
    report.target = { host_sha256: config.hostHash, database_sha256: config.databaseHash, database_user_sha256: config.userHash, control_plane_attestation_fresh: true, disposable_namespace: true };
    client = new MongoClient(config.uri, clientOptions(config)); await client.connect(); db = client.db(config.database);
    const hello = await db.command({ hello: 1 }); assert(hello.setName || hello.msg === 'isdbgrid'); await db.command({ ping: 1 });
    record('TLS_and_verified_Atlas_test_target', { tls_required: true, invalid_certificates_rejected: true, invalid_hostnames_rejected: true, authenticated_command_succeeded: true, transactional_topology: true });
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    gate(existing.length === 0, 'FRESH_EMPTY_NAMESPACE_REQUIRED');
    record('fresh_exclusive_namespace', { existing_collections: 0, connection_bound_to_verified_database_and_user: true });
    if (options.mode === 'preflight') { report.status = 'PASS'; return report; }
    gate(!require.cache[require.resolve('../auth')], 'NATIVE_AUTH_ALREADY_LOADED');
    const env = { JWT_SECRET: crypto.randomBytes(48).toString('base64url'), HEBRA_ACTIVE_KEY_ID: 'dorsey_certification', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ dorsey_certification: crypto.randomBytes(32).toString('base64') }) };
    Object.assign(process.env, env, { NODE_ENV: 'test', BCRYPT_ROUNDS: '4' });
    const runId = 'dorsey-cert-' + config.database.slice(DATABASE_PREFIX.length).replace('_', '-'); report.run_id = runId;
    await db.createCollection(SENTINEL); await db.collection(SENTINEL).insertOne({ _id: 'owner', run_id: runId, namespace: config.database, created_at: new Date() }); owned = true;
    const { INDEXES } = require('../infrastructure/mongoIndexRegistry');
    let createdIndexes = 0;
    for (const name of COLLECTIONS.filter(name => name !== SENTINEL)) {
      await db.createCollection(name);
      const indexes = name === 'operational_events' ? INDEXES[name].filter(index => index.options.unique && index.key.operational_event_id === 1 || index.options.name?.startsWith('dorsey_personal_feed_')) : INDEXES[name] || [];
      for (const definition of indexes) { await db.collection(name).createIndex(definition.key, definition.options); createdIndexes++; }
    }
    await db.collection('soi_schema_versions').insertOne({ _id: 'soi', version: 2, initialized_at: new Date(), validation_run_id: runId });
    record('native_schema_and_additive_indexes', { schema_version: 2, collections: COLLECTIONS.length, indexes: createdIndexes, destructive_migration: false });
    let infra = makeInfrastructure(client, db);
    const { createMongoIdentityService } = require('../services/mongoIdentity.service');
    const { createDorseyWorldService } = require('../services/dorseyWorld.service');
    const { createAccountSecurityService } = require('../services/accountSecurity.service');
    const { verifyToken } = require('../auth');
    const identity = createMongoIdentityService(infra), accounts = {}, passwords = {};
    stage = 'native_synthetic_identities';
    for (const role of ['owner','other','person']) { passwords[role] = crypto.randomBytes(24).toString('base64url'); accounts[role] = await identity.register({ name: runId + ' ' + role, email: runId + '-' + role + '@example.invalid', password: passwords[role], ...(role === 'person' ? { account_type: 'personal' } : { organization_name: runId + ' ' + role }) }); }
    const actor = account => { const token = verifyToken(account.token); return { user_id: Number(token.sub), organization_id: token.organization_id, session_id: token.jti, session_version: token.sv }; };
    const actors = Object.fromEntries(Object.entries(accounts).map(([key,value]) => [key, actor(value)]));
    const projectId = await infra.nextId('analysis_runs');
    await db.collection('analysis_runs').insertOne({ analysis_run_id: projectId, organization_id: actors.owner.organization_id, requested_by_user_id: actors.owner.user_id, project_name: runId + ' canonical project', status: 'draft', metadata: { analysis_type: 'operational_project', validation_run_id: runId } });
    const { createDorseyRouter } = require('../routes/dorsey.routes');
    const express = require('express'), http = require('node:http');
    const app = express(); app.use(express.json({ limit: '32kb' }));
    let worlds = createDorseyWorldService({ infrastructure: infra, env });
    app.use('/dorsey', createDorseyRouter({ service: worlds }));
    app.use('/auth', require('../routes/accountSecurity.routes').createAccountSecurityRouter(createAccountSecurityService(infra, { mailer: { configured: () => false, send: async () => { throw new Blocked('EMAIL_TRANSPORT_DISABLED_IN_CERTIFICATION'); } } })));
    app.use('/feed', require('../routes/feed.routes').createFeedRouter({ personal: require('../services/personalFeed.service').createPersonalFeedService({ infrastructure: infra, env }) }));
    app.use((error, req, res, next) => {
      report.latest_HTTP_rejection = { code: safeCode(error), ...failureDiagnostic(error) };
      res.status([400,401,403,404,409,413,422,429,503].includes(error.statusCode) ? error.statusCode : 503).json({ error: 'Controlled verification request rejected', code: safeCode(error) });
    });
    server = http.createServer(app); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const request = async (name, route, { method = 'GET', body, expected = 200, token = accounts[name]?.token } = {}) => {
      delete report.latest_HTTP_rejection;
      const response = await fetch(origin + route, { method, signal: AbortSignal.timeout(45000), headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const value = await response.json();
      if (response.status !== expected) report.latest_HTTP_rejection = { ...report.latest_HTTP_rejection, actual_HTTP_status: response.status, expected_HTTP_status: expected };
      assert.equal(response.status, expected, 'Unexpected controlled HTTP status'); return value;
    };
    record('native_synthetic_identity_creation', { identities: 3, organizations: 2, personal_memberships: (await identity.getUserMemberships(actors.person.user_id)).length, native_sessions: true });
    stage = 'persistence_and_isolation';
    const privateContent = runId + ' confidential post';
    const post = await request('owner', '/feed?context=personal', { method: 'POST', body: { content: privateContent, visibility: 'private' }, expected: 201 });
    await request('owner', '/feed/' + post.operational_event_id + '/comments?context=personal', { method: 'POST', body: { content: runId + ' confidential comment' }, expected: 201 });
    assert((await request('owner', '/feed?context=personal')).data.some(row => row.operational_event_id === post.operational_event_id && row.content === privateContent && row.comments.length === 1));
    assert(!(await request('other', '/feed?context=personal')).data.some(row => row.operational_event_id === post.operational_event_id));
    await request('other', '/feed/' + post.operational_event_id + '/comments?context=personal', { method: 'POST', body: { content: 'denied' }, expected: 404 });
    const encryptedPost = await db.collection('operational_events').findOne({ operational_event_id: post.operational_event_id });
    assert.equal(encryptedPost.envelope.algorithm, 'AES-256-GCM'); assert(!JSON.stringify(encryptedPost).includes(privateContent));
    record('HTTP_personal_Feed_encrypted_persistence_and_isolation', { private_post_persisted: true, owner_comment_recovered: true, foreign_read_excluded: true, foreign_comment_rejected: true, plaintext_absent_in_storage: true });
    const personal = { kind: 'personal', id: String(actors.owner.user_id) };
    const resolved = await request('owner', '/dorsey/prepare', { method: 'POST', body: { context: personal, task: 'read-feed' } }); assert.equal(resolved.server_writes, 0);
    const active = await request('owner', '/dorsey/activate', { method: 'POST', body: { spec: resolved.spec, world_id: resolved.manifest.world_id, revision: 0, command_key: 'native_activation_' + crypto.randomBytes(8).toString('hex'), intention: 'open_context' } });
    const state = { drafts: { feed: { text: runId + ' confidential draft' } }, map_camera: { center: [-76.658, 5.694], zoom: 12 } };
    const saved = await request('owner', '/dorsey/worlds/' + active.manifest.world_id + '/state', { method: 'PATCH', body: { revision: active.lifecycle.revision, command_key: 'native_state_' + crypto.randomBytes(8).toString('hex'), state } });
    await request('other', '/dorsey/worlds/' + saved.manifest.world_id, { expected: 404 });
    await request('other', '/dorsey/resolve', { method: 'POST', body: { context: { kind: 'organization', id: String(actors.owner.organization_id) }, task: 'manage-projects' }, expected: 404 });
    await request('other', '/dorsey/projects/' + projectId, { expected: 404 });
    await request('owner', '/dorsey/resolve', { method: 'POST', body: { context: personal, task: 'read-feed', role: 'admin' }, expected: 400 });
    record('HTTP_canonical_persistence_and_cross_organization_rejection', { persisted_revision: saved.lifecycle.revision, foreign_world_rejected: true, foreign_organization_rejected: true, foreign_project_rejected: true, role_injection_rejected: true });
    const raw = await db.collection('dorsey_worlds').findOne({ user_id: actors.owner.user_id, world_id: saved.manifest.world_id });
    assert.equal(raw.envelope.algorithm, 'AES-256-GCM'); assert(!JSON.stringify(raw).includes(state.drafts.feed.text));
    const { createHebraCipher } = require('../services/hebraCipher.service'), cipher = createHebraCipher(env);
    const binding = row => ({ scope: 'backstage-dorsey-world', user_id: row.user_id, world_id: row.world_id, context: row.context, revision: row.revision, state: row.state, expires_at: row.expires_at.toISOString() });
    assert.throws(() => cipher.open(raw.envelope, raw.commitment, { ...binding(raw), user_id: actors.other.user_id }));
    record('application_ciphertext_and_AAD_integrity', { algorithm: 'AES-256-GCM', plaintext_absent_in_stored_world: true, changed_identity_binding_rejected: true, provider_disk_encryption_certified: false });
    await independentProcessRead(config, attestation, env, actors.owner, saved.manifest.world_id, state);
    record('independent_process_restart_persistence', { new_process: true, new_Mongo_connection: true, original_encrypted_state_recovered: true });
    stage = 'suspend_HTTP';
    const suspended = await request('owner', '/dorsey/worlds/' + saved.manifest.world_id + '/suspend', { method: 'POST', body: { revision: saved.lifecycle.revision, command_key: 'native_suspend_' + crypto.randomBytes(8).toString('hex'), state } });
    stage = 'recover_HTTP';
    const recovered = await request('owner', '/dorsey/worlds/' + saved.manifest.world_id + '/recover', { method: 'POST', body: { revision: suspended.lifecycle.revision, command_key: 'native_recover_' + crypto.randomBytes(8).toString('hex'), intention: 'open_context' } });
    stage = 'recovered_state_integrity'; assert.equal(stateHash(recovered.saved_state), stateHash(state));
    record('suspend_and_recover', { recovered: true, unchanged_state: true });
    stage = 'controlled_load';
    const samples = [], sampleCount = 24; let nextSample = 0;
    await Promise.all([0, 1].map(async () => {
      while (nextSample < sampleCount) {
        nextSample++;
        // Two paced workers exercise real HTTP and Mongo reads without a burst
        // of unrestricted traffic against a free shared cluster.
        await new Promise(resolve => setTimeout(resolve, 500));
        const started = performance.now();
        const response = await request('owner', '/dorsey/worlds/' + recovered.manifest.world_id);
        samples.push(performance.now() - started);
        assert.equal(response.lifecycle.revision, recovered.lifecycle.revision);
        assert.equal(stateHash(response.saved_state), stateHash(state));
      }
    }));
    assert.equal(samples.length, sampleCount); samples.sort((a, b) => a - b);
    const percentile = fraction => Math.round(samples[Math.ceil(samples.length * fraction) - 1] * 10) / 10;
    record('controlled_HTTP_read_load', { requests: sampleCount, concurrent_workers: 2, pacing_ms_per_worker: 500, successful_HTTP_responses: sampleCount, identical_revision_and_state: true, latency_ms: { p50: percentile(0.5), p95: percentile(0.95), maximum: percentile(1) }, SLA_threshold_applied: false, production_capacity_certified: false });
    stage = 'TTL';
    const ttlPlan = await worlds.resolve(actors.person, { context: { kind: 'personal', id: String(actors.person.user_id) }, task: 'profile' });
    const ttl = await worlds.activate(actors.person, { spec: ttlPlan.spec, world_id: ttlPlan.manifest.world_id, revision: 0, command_key: 'native_ttl_' + crypto.randomBytes(8).toString('hex'), intention: 'open_context' });
    const ttlFilter = { user_id: actors.person.user_id, world_id: ttl.manifest.world_id };
    const ttlRaw = await db.collection('dorsey_worlds').findOne(ttlFilter), payload = cipher.open(ttlRaw.envelope, ttlRaw.commitment, binding(ttlRaw));
    const expired = { ...ttlRaw, expires_at: new Date(Date.now() - 1000) }; Object.assign(expired, cipher.seal(payload, binding(expired)));
    await db.collection('dorsey_worlds').replaceOne(ttlFilter, expired);
    assert.equal(await db.collection('dorsey_worlds').countDocuments(ttlFilter), 1);
    await request('person', '/dorsey/worlds/' + ttl.manifest.world_id, { expected: 404 });
    assert.equal(await db.collection('dorsey_worlds').countDocuments(ttlFilter), 1, 'Logical expiry must be observed while the row is still physically present');
    record('logical_TTL_before_physical_deletion', { expired_row_physically_present: true, HTTP_recovery_rejected: true, authenticated_cipher_binding_valid: true });
    const ttlStarted = Date.now();
    while (await db.collection('dorsey_worlds').countDocuments(ttlFilter)) { if (Date.now() - ttlStarted >= 120000) throw new Blocked('PHYSICAL_TTL_NOT_OBSERVED_WITHIN_BOUND'); emit('physical_TTL_wait'); await new Promise(resolve => setTimeout(resolve, 5000)); }
    record('physical_TTL_observed', { deleted_by_server: true, maximum_wait_seconds: 120, elapsed_seconds: Math.ceil((Date.now() - ttlStarted) / 1000) });
    stage = 'grant_and_session_expiry';
    const context = { kind: 'project', id: String(projectId) };
    const revocable = await request('owner', '/dorsey/projects/' + projectId + '/grants', { method: 'POST', body: { subject_user_id: actors.other.user_id, operations: ['read'], expires_at: new Date(Date.now() + 3600000).toISOString() } });
    assert.equal((await request('other', '/dorsey/projects/' + projectId)).data.analysis_run_id, projectId);
    await request('owner', '/dorsey/grants/' + revocable.data.grant_id, { method: 'DELETE', body: { context, revision: revocable.data.revision } });
    await request('other', '/dorsey/projects/' + projectId, { expected: 404 });
    record('HTTP_explicit_grant_then_revocation', { granted_read_succeeded: true, revoked_read_rejected: true });
    const expiring = await worlds.authorization.grant(actors.owner, context, projectId, { subject_user_id: actors.other.user_id, operations: ['read'], expires_at: new Date(Date.now() + 1000).toISOString() });
    await new Promise(resolve => setTimeout(resolve, 1200)); await request('other', '/dorsey/projects/' + projectId, { expected: 404 });
    record('expired_grant_reuse_rejected', { expired_grant_still_retained: await db.collection('dorsey_grants').countDocuments({ grant_id: expiring.data.grant_id }) === 1, HTTP_project_denied: true });
    const extraSession = await identity.login({ email: accounts.person.user.email, password: passwords.person });
    await db.collection('identity_users').updateOne({ user_id: actors.person.user_id }, { $set: { ['auth_sessions.' + hash(actor(extraSession).session_id) + '.expires_at']: new Date(Date.now() - 1000) } });
    await request('person', '/dorsey/contexts', { token: extraSession.token, expected: 401 });
    await request('person', '/auth/logout', { method: 'POST', body: {} }); await request('person', '/dorsey/contexts', { expected: 401 });
    record('expired_and_revoked_native_session_reuse_rejected', { expired_session_denied: true, logged_out_session_denied: true });
    stage = 'concurrency';
    const concurrency = await require('../domain/helpers/dorseyMongoCertification').runDorseyMongoConcurrency({ infrastructure: infra, env, actors: { owner: actors.owner, other: actors.other }, organizationId: actors.owner.organization_id, projectId, recordCheck: result => { report.checks.push(result); emit(result.name); } }); assert.equal(concurrency.status, 'PASS');
    stage = 'audit_and_reconnection';
    const otherWorld = await worlds.resolve(actors.other, { context: { kind: 'organization', id: String(actors.other.organization_id) }, task: 'manage-projects' });
    await worlds.activate(actors.other, { spec: otherWorld.spec, world_id: otherWorld.manifest.world_id, revision: 0, command_key: 'native_other_org_' + crypto.randomBytes(8).toString('hex'), intention: 'open_context' });
    const { createMongoAuditService, hashEntry } = require('../services/mongoAudit.service'), audit = createMongoAuditService(infra);
    for (const organizationId of [actors.owner.organization_id, actors.other.organization_id]) { const verified = await audit.verifyAuditChain(organizationId); assert(verified.valid && verified.complete); }
    // The public audit API intentionally requires an organization. Verify the
    // personal chain directly, using the native hasher, in this owned database.
    await infra.withMongoTransaction(async (database, session) => {
      const rows = await database.collection('soi_audit_events').find({ organization_id: null }, { session }).sort({ audit_log_id: 1 }).toArray();
      const head = await database.collection('soi_audit_heads').findOne({ _id: 'organization:global' }, { session });
      assert(rows.length > 0); let previous = null;
      for (const row of rows) { assert.equal(row.prev_hash, previous); assert.equal(row.event_hash, hashEntry(row, previous)); previous = row.event_hash; }
      assert.equal(head.event_hash, previous); assert.equal(head.version, rows.length); assert.equal(head.audit_log_id, rows.at(-1).audit_log_id);
    });
    record('native_organization_and_personal_audit_chains', { valid_chains: 3, complete: true, native_hash_function_used: true });
    await client.close(); const reconnected = new MongoClient(config.uri, clientOptions(config)); client = reconnected; await client.connect(); db = client.db(config.database); infra = makeInfrastructure(client, db);
    const afterRestart = require('../services/dorseyWorld.service').createDorseyWorldService({ infrastructure: infra, env }); assert.equal((await afterRestart.getPreferences(actors.owner)).revision > 0, true);
    record('real_client_close_and_reconnection', { new_authenticated_client: true, persisted_preferences_recovered: true, memory_fallback: false });
    report.status = 'PASS';
  } catch (error) { report.status = error instanceof Blocked ? 'BLOCKED' : 'FAIL'; report.failure = { stage, code: safeCode(error), ...failureDiagnostic(error) }; }
  finally {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    if (owned && db) {
      try { const scope = cleanupScope(config.database, await db.collection(SENTINEL).findOne({ _id: 'owner' }), (await db.listCollections({}, { nameOnly: true }).toArray()).map(row => row.name)); for (const name of scope.collections) await db.collection(name).drop(); assert.equal((await db.listCollections({}, { nameOnly: true }).toArray()).length, 0); report.cleanup = { status: 'PASS', only_disposable_owned_namespace_touched: true, collections_removed: scope.collections.length, dropDatabase_used: false, external_counters_rewound: false }; }
      catch (error) { report.cleanup = { status: 'BLOCKED', code: safeCode(error), ...failureDiagnostic(error) }; report.status = 'BLOCKED'; }
    }
    await client?.close().catch(() => {}); report.finished_at = new Date().toISOString();
    if (evidenceDir) { fs.mkdirSync(evidenceDir, { recursive: true }); fs.writeFileSync(path.join(evidenceDir, options.mode === 'preflight' ? 'preflight.json' : 'execution.json'), JSON.stringify(report, null, 2) + '\n'); }
  }
  return report;
}

if (require.main === module) {
  if (process.argv.includes('--internal-reader')) readerChild().catch(() => { process.send?.({ status: 'FAIL', code: 'INTERNAL_READER_FAILED' }); process.exitCode = 1; });
  else { let options; try { options = parseArgs(process.argv.slice(2)); } catch (error) { console.log(JSON.stringify({ status: 'BLOCKED', code: safeCode(error) })); process.exitCode = 1; }
    if (options?.mode === 'plan') console.log(JSON.stringify(plan(), null, 2));
    else if (options) execute(options).then(report => { console.log(JSON.stringify(report)); if (report.status !== 'PASS') process.exitCode = 1; }).catch(() => { console.log(JSON.stringify({ status: 'FAIL', code: 'VERIFICATION_REJECTED' })); process.exitCode = 1; }); }
}
module.exports = { plan, parseArgs, validateConfiguration, cleanupScope, failureDiagnostic, execute, COLLECTIONS, DATABASE };
