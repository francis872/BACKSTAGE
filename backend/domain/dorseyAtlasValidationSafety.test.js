const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const runner = require('../scripts/verify-dorsey-atlas');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

// Deliberately nonfunctional credentials and hostname; these tests never connect.
function configuration() {
  const env = { MONGODB_URI: 'mongodb+srv://controlled_user:controlled_password@controlled.mongodb.net/', MONGODB_DB: 'bs_dorsey_cert_20261202_012345abcdef' };
  const attestation = { status: 'PASS', checked_at: new Date().toISOString(), target: {
    project_is_authorized_staging: true, cluster_matches_configured_connection: true,
    database_name_is_test: true, minimum_privilege_verified: true, no_unrestricted_network: true,
    host_sha256: hash('controlled.mongodb.net'), database_sha256: hash(env.MONGODB_DB), database_user_sha256: hash('controlled_user'),
  } };
  return { env, attestation };
}

test('[Atlas verifier safety/offline] default CLI is a plan even with private environment material', () => {
  const marker = 'PRIVATE_ENV_MUST_NOT_BE_READ_OR_PRINTED';
  const output = execFileSync(process.execPath, [path.resolve(__dirname, '../scripts/verify-dorsey-atlas.js')], { encoding: 'utf8', env: { ...process.env, MONGODB_URI: marker } });
  assert(!output.includes(marker));
  const plan = JSON.parse(output);
  assert.equal(plan.mode, 'plan_only'); assert.equal(plan.connection, false); assert.equal(plan.writes, false);
  assert.equal(plan.production_modified, false); assert.equal(plan.Preview_deployed, false);
  assert.equal(plan.maximum_database_name_bytes, 38); assert.equal(new RegExp(plan.database_pattern).test(configuration().env.MONGODB_DB), true);
  assert(!require.cache[require.resolve('../auth')], 'Importing the safety gates must not capture original authentication keys');
});

test('[Atlas verifier safety/offline] modes and missing values cannot accidentally execute', async () => {
  assert.deepEqual(runner.parseArgs([]), { mode: 'plan', testEnvironment: false });
  for (const flags of [['--execute','--preflight'], ['--execute','--env-file'], ['--execute','--unknown']]) assert.throws(() => runner.parseArgs(flags));
  const report = await runner.execute({ mode: 'execute', env: { MONGODB_URI: 'private-invalid-value' } });
  assert.equal(report.status, 'BLOCKED'); assert.equal(report.failure.code, 'EXPLICIT_TEST_MODE_REQUIRED');
  assert.equal(report.checks.length, 0); assert(!JSON.stringify(report).includes('private-invalid-value'));
});

test('[Atlas verifier safety/offline] exact disposable namespace, TLS and attested host/user/database are mandatory', () => {
  const good = configuration();
  assert.equal(runner.validateConfiguration(good.env, good.attestation).database, good.env.MONGODB_DB);
  const invalidEnvironments = [
    { ...good.env, MONGODB_DB: 'backstage_production' },
    { ...good.env, MONGODB_DB: 'bs_dorsey_cert_20261202_012345abcdef_suffix' },
    { ...good.env, MONGODB_URI: good.env.MONGODB_URI + '?tls=false' },
    { ...good.env, MONGODB_URI: good.env.MONGODB_URI + '?tlsInsecure=true' },
    { ...good.env, MONGODB_URI: good.env.MONGODB_URI + '?tlsAllowInvalidHostnames=true' },
    { ...good.env, MONGODB_URI: good.env.MONGODB_URI.replace('controlled.mongodb.net', 'another.mongodb.net') },
    { ...good.env, MONGODB_URI: good.env.MONGODB_URI.replace('controlled_user:', 'another_user:') },
    { ...good.env, MONGODB_DB: 'bs_dorsey_cert_20261202_ffffffffffff' },
    { ...good.env, MONGODB_URI: good.env.MONGODB_URI.replace('mongodb+srv:', 'mongodb:') },
  ];
  for (const env of invalidEnvironments) assert.throws(() => runner.validateConfiguration(env, good.attestation));
});

test('[Atlas verifier safety/offline] Atlas Free database byte limit rejects the original long namespace before network access', async () => {
  const { env, attestation } = configuration();
  assert.equal(Buffer.byteLength(env.MONGODB_DB, 'utf8'), 36);
  assert.equal(runner.validateConfiguration(env, attestation).database, env.MONGODB_DB);
  const originalLongName = 'backstage_dorsey_cert_20261202_012345abcdef';
  assert.equal(Buffer.byteLength(originalLongName, 'utf8'), 43);
  const report = await runner.execute({ mode: 'execute', testEnvironment: true, env: { ...env, MONGODB_DB: originalLongName }, attestation });
  assert.equal(report.status, 'BLOCKED'); assert.equal(report.failure.code, 'ATLAS_FREE_DATABASE_NAME_TOO_LONG'); assert.equal(report.checks.length, 0);
  assert.throws(() => runner.validateConfiguration({ ...env, MONGODB_DB: 'é'.repeat(20) }, attestation), error => error.code === 'ATLAS_FREE_DATABASE_NAME_TOO_LONG');
});

test('[Atlas verifier safety/offline] stale or incomplete administrative evidence blocks before connection', () => {
  const { env, attestation } = configuration();
  assert.throws(() => runner.validateConfiguration(env, null));
  assert.throws(() => runner.validateConfiguration(env, { ...attestation, checked_at: new Date(Date.now() - 1800001).toISOString() }));
  assert.throws(() => runner.validateConfiguration(env, { ...attestation, checked_at: new Date(Date.now() + 180000).toISOString() }));
  for (const key of ['project_is_authorized_staging','cluster_matches_configured_connection','database_name_is_test','minimum_privilege_verified','no_unrestricted_network']) {
    assert.throws(() => runner.validateConfiguration(env, { ...attestation, target: { ...attestation.target, [key]: false } }));
  }
});

test('[Atlas verifier cleanup/offline] refuses shared namespaces, missing ownership and unexpected collections', () => {
  const { env } = configuration(), database = env.MONGODB_DB;
  const sentinel = { _id: 'owner', run_id: 'dorsey-cert-20261202-012345abcdef', namespace: database };
  const names = ['identity_users','__dorsey_cert_owner','soi_counters'];
  const scope = runner.cleanupScope(database, sentinel, names);
  assert.deepEqual(scope.collections, ['identity_users','soi_counters','__dorsey_cert_owner']);
  for (const [target, ownership, collections] of [
    ['backstage_production',sentinel,names],
    [database,null,names],
    [database,{ ...sentinel, run_id: 'foreign-run' },names],
    [database,{ ...sentinel, namespace: 'foreign-namespace' },names],
    [database,sentinel,names.concat('unrelated_business_records')],
  ]) assert.throws(() => runner.cleanupScope(target, ownership, collections));
});

test('[Atlas verifier diagnostics/offline] reports numeric assertions and repository frames while omitting secrets and external paths', () => {
  const secret = 'private-fixture-message-and-URI-must-be-omitted';
  const error = new assert.AssertionError({ message: secret, actual: 503, expected: 200, operator: 'strictEqual' });
  error.stack = secret + '\n    at request (' + path.resolve(__dirname, '../scripts/verify-dorsey-atlas.js') + ':200:10)\n    at secretFunction (C:\\outside\\' + secret + ':1:2)';
  const diagnostic = runner.failureDiagnostic(error);
  assert.equal(diagnostic.actual, 503); assert.equal(diagnostic.expected, 200);
  assert.equal(diagnostic.frames.length, 1); assert.equal(diagnostic.frames[0].file, 'backend/scripts/verify-dorsey-atlas.js');
  assert(!JSON.stringify(diagnostic).includes(secret));
  const sensitive = new assert.AssertionError({ message: secret, actual: secret, expected: { token: secret }, operator: secret });
  assert.equal(runner.failureDiagnostic(sensitive).actual, undefined); assert.equal(runner.failureDiagnostic(sensitive).expected, undefined);
  assert(!JSON.stringify(runner.failureDiagnostic(sensitive)).includes(secret));
});
