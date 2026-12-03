const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ApiError = require('../utils/ApiError');
const { createPostgres18, postgresTarget, initializePostgres18, migrationPlan, SCHEMA, MIGRATION_CHECKSUM, INITIAL_SCHEMA_STATEMENTS, COLUMN_CONTRACT, CONSTRAINT_CONTRACT, INDEX_CONTRACT, AUTH_RATE_LIMIT_MIGRATION_CHECKSUM, schemaContracts } = require('../infrastructure/postgres18');

// Pool-contract tests use an explicit double, with no network or pg driver.
// The final schema test additionally runs real embedded PostgreSQL 18 SQL.
const fixtureUrl = 'postgresql://fixture_user:fixture_secret@database.invalid/demo_stage?sslmode=require';
const fixtureEnvironment = extra => ({ BACKSTAGE_DEMO_STORE: 'postgres', BACKSTAGE_RUNTIME_ENV: 'staging', DATABASE_URL: fixtureUrl,
  BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256: postgresTarget(fixtureUrl), ...extra });
const fixtureConstraints = (version = 1) => Object.entries(schemaContracts(version).constraints).flatMap(([table_name, entries]) => Object.entries(entries).map(([constraint_name, definition]) => ({ table_name, constraint_name, definition, validated: true, enforced: true, deferrable: false })));
const fixtureIndexes = (version = 1) => Object.entries(schemaContracts(version).indexes).flatMap(([table_name, entries]) => Object.entries(entries).map(([index_name, definition]) => ({ table_name, index_name, definition, valid: true, ready: true })));
function poolFixture({ version = 180001, fail, respond } = {}) {
  const calls = [], releases = [], configurations = [], handlers = [];
  let pools = 0, closed = 0;
  const client = {
    async query(text, values) {
      calls.push({ text, values });
      if (fail) await fail(text, values);
      const response = respond && await respond(text, values);
      if (response) return response;
      if (text.includes("current_setting('server_version_num')")) return { rows: [{ server_version_num: version }] };
      if (text.includes('AS schema_usage')) return { rows: [{ schema_usage: true, catalog_select: true }] };
      if (text.includes('AS can_select')) return { rows: [{ can_select: true, can_insert: true, can_update: true, can_delete: true }] };
      return { rows: [{ value: 'contract-result' }], rowCount: 1 };
    },
    release(value) { releases.push(value); },
  };
  class Pool {
    constructor(config) { pools++; configurations.push(config); }
    on(name, handler) { assert.equal(name, 'error'); handlers.push(handler); }
    async connect() { return client; }
    async end() { closed++; }
  }
  return { Pool, calls, releases, configurations, handlers, pools: () => pools, closed: () => closed };
}

test('[PostgreSQL18/config] selection and environment fingerprints are required before a pool is constructed', async () => {
  const invalid = [
    fixtureEnvironment({ BACKSTAGE_DEMO_STORE: 'mongodb' }),
    fixtureEnvironment({ BACKSTAGE_RUNTIME_ENV: 'development' }),
    fixtureEnvironment({ BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256: undefined }),
    fixtureEnvironment({ BACKSTAGE_POSTGRES_PRODUCTION_TARGET_SHA256: postgresTarget(fixtureUrl) }),
    fixtureEnvironment({ VERCEL_ENV: 'production' }),
    fixtureEnvironment({ POSTGRES_POOL_MAX: 6 }),
    fixtureEnvironment({ DATABASE_URL: fixtureUrl.replace('sslmode=require', 'sslmode=disable') }),
    fixtureEnvironment({ DATABASE_URL: fixtureUrl + '&options=-c%20search_path%3Dpublic' }),
    fixtureEnvironment({ DATABASE_URL: 'mongodb://fixture.invalid/example' }),
  ];
  for (const env of invalid) {
    const fake = poolFixture(), store = createPostgres18({ env, Pool: fake.Pool });
    await assert.rejects(store.verify(), error => error.statusCode === 503 && /^POSTGRES_/.test(error.code) && !error.message.includes('fixture_secret'));
    assert.equal(fake.pools(), 0);
  }
  const actual = postgresTarget(fixtureUrl), other = postgresTarget(fixtureUrl.replace('/demo_stage', '/demo_other'));
  const production = fixtureEnvironment({ BACKSTAGE_RUNTIME_ENV: 'production', BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256: other, BACKSTAGE_POSTGRES_PRODUCTION_TARGET_SHA256: actual });
  const fake = poolFixture(); assert.equal((await createPostgres18({ env: production, Pool: fake.Pool }).verify()).environment, 'production');
  const operationalOnly = fixtureEnvironment({ BACKSTAGE_DEMO_STORE: 'mongodb', BACKSTAGE_RATE_LIMIT_STORE: 'postgres' });
  assert.equal((await createPostgres18({ env: operationalOnly, Pool: poolFixture().Pool }).verify()).required_schema_version, 2);
  assert.equal(postgresTarget(fixtureUrl.replace('fixture_secret', 'changed_secret')), actual, 'Fingerprint must identify destination, not credentials');
  assert.notEqual(other, actual);
});

test('[PostgreSQL18/pool] initialization is lazy, TLS remains verified and server major 18 is checked before application queries', async () => {
  const fake = poolFixture(), store = createPostgres18({ env: fixtureEnvironment(), Pool: fake.Pool });
  assert.equal(fake.pools(), 0);
  const publicConfig = store.configuration();
  assert.equal(fake.pools(), 0); assert.equal(publicConfig.expected_major_version, 18);
  assert(!JSON.stringify(publicConfig).includes('fixture_secret')); assert(!JSON.stringify(publicConfig).includes('fixture_user'));
  await store.query('SELECT $1::text AS value', ['parameterized-test']);
  assert.equal(fake.pools(), 1);
  assert.equal(fake.configurations[0].ssl.rejectUnauthorized, true);
  assert(!Object.hasOwn(fake.configurations[0], 'connectionString'));
  assert.equal(fake.configurations[0].max, 3);
  assert.equal(fake.calls.length, 2); assert.match(fake.calls[0].text, /server_version_num/);
  await store.verify(); assert.equal(fake.calls.length, 2, 'Same physical client must not need a second version query');
  fake.handlers[0](Error('fixture_secret from private pool event'));
  assert.equal(store.lastPoolError().code, 'POSTGRES_POOL_ERROR');
  assert(!JSON.stringify(store.lastPoolError()).includes('fixture_secret'));
  await store.close(); assert.equal(fake.closed(), 1);
  await store.close(); assert.equal(fake.closed(), 1);
});

test('[PostgreSQL18/version] unsupported major versions are rejected and their client is destroyed before application SQL', async () => {
  for (const version of [170006, 190000, undefined, 'not-a-version']) {
    const fake = poolFixture({ version: version === undefined ? null : version });
    const store = createPostgres18({ env: fixtureEnvironment(), Pool: fake.Pool });
    await assert.rejects(store.query('SELECT private_data'), { code: 'POSTGRES_VERSION_UNSUPPORTED' });
    assert.equal(fake.calls.length, 1); assert.deepEqual(fake.releases, [true]);
  }
});

test('[PostgreSQL18/transaction] all work uses one serializable transaction, bounded timeouts and a single release', async () => {
  const fake = poolFixture(), store = createPostgres18({ env: fixtureEnvironment(), Pool: fake.Pool });
  const returned = await store.withTransaction(async tx => (await tx.query('SELECT $1::text AS value', ['fixture private payload'])).rows[0]);
  assert.deepEqual(returned, { value: 'contract-result' });
  assert.match(fake.calls[1].text, /^BEGIN ISOLATION LEVEL SERIALIZABLE$/);
  assert.match(fake.calls[2].text, /set_config\('statement_timeout'/); assert.deepEqual(fake.calls[2].values, ['10000', '3000']);
  assert.deepEqual(fake.calls[3].values, ['fixture private payload']); assert(!fake.calls[3].text.includes('fixture private payload'));
  assert.equal(fake.calls.at(-1).text, 'COMMIT'); assert.equal(fake.calls.filter(call => call.text === 'ROLLBACK').length, 0);
  assert.equal(fake.releases.length, 1);
});

test('[PostgreSQL18/rollback] failed work rolls back, retains only known SQLSTATE and removes raw database details', async () => {
  const fake = poolFixture({ fail: async text => { if (text === 'SELECT failure') { const error = Error('fixture_secret and private query detail'); error.code = '40001'; throw error; } } });
  const store = createPostgres18({ env: fixtureEnvironment(), Pool: fake.Pool });
  await assert.rejects(store.withTransaction(tx => tx.query('SELECT failure'), { retries: 0 }), error => error.code === 'POSTGRES_OPERATION_FAILED' && error.sqlState === '40001' && !error.message.includes('fixture_secret') && error.cause === undefined);
  assert.equal(fake.calls.at(-1).text, 'ROLLBACK'); assert.equal(fake.calls.some(call => call.text === 'COMMIT'), false);
  assert.equal(fake.releases.length, 1);
  const own = new ApiError(409, 'La revisión cambió.');
  await assert.rejects(store.withTransaction(() => { throw own; }), error => error === own);
});

test('[PostgreSQL18/rollback] an unsuccessful rollback discards the physical client', async () => {
  const fake = poolFixture({ fail: async text => { if (text === 'ROLLBACK') throw Error('private rollback detail'); } });
  const store = createPostgres18({ env: fixtureEnvironment(), Pool: fake.Pool });
  await assert.rejects(store.withTransaction(() => { throw Error('private work detail'); }), { code: 'POSTGRES_OPERATION_FAILED' });
  assert.deepEqual(fake.releases, [true]);
});

test('[PostgreSQL18/retry] only serialization and deadlock aborts replay after rollback/release, with three retries maximum', async () => {
  let failures = 0;
  const fake = poolFixture({ fail: async text => {
    if (text === 'SELECT retry' && failures++ < 2) { const error = Error('private abort detail'); error.code = '40001'; throw error; }
  } });
  const store = createPostgres18({ env: fixtureEnvironment(), Pool: fake.Pool });
  await store.withTransaction(tx => {
    assert.equal(fake.releases.length, Math.min(failures, 2), 'Prior aborted client must be released before replay');
    return tx.query('SELECT retry');
  });
  assert.equal(fake.calls.filter(call => call.text === 'ROLLBACK').length, 2);
  assert.equal(fake.calls.filter(call => call.text === 'COMMIT').length, 1);
  assert.equal(fake.releases.length, 3);
  for (const [sqlState, attempts] of [['40001', 4], ['40P01', 4], ['23505', 1], ['08006', 1]]) {
    const aborted = poolFixture({ fail: async text => { if (text === 'SELECT abort') { const error = Error('private detail'); error.code = sqlState; throw error; } } });
    const target = createPostgres18({ env: fixtureEnvironment(), Pool: aborted.Pool });
    await assert.rejects(target.withTransaction(tx => tx.query('SELECT abort')), { code: 'POSTGRES_OPERATION_FAILED' });
    assert.equal(aborted.releases.length, attempts);
  }
});

test('[PostgreSQL18/health] required schema verification is read-only and rejects missing or drifted structures', async () => {
  const columns = Object.entries(COLUMN_CONTRACT).flatMap(([table_name, entries]) => Object.entries(entries).map(([column_name, data_type]) => ({ table_name, column_name, data_type, is_nullable: 'NO' })));
  const good = poolFixture({ respond: async text => {
    if (text.startsWith('SELECT version, checksum')) return { rows: [{ version: 1, checksum: MIGRATION_CHECKSUM }] };
    if (text.includes('FROM pg_catalog.pg_attribute')) return { rows: columns };
    if (text.includes('FROM pg_constraint')) return { rows: fixtureConstraints() };
    if (text.includes('FROM pg_index')) return { rows: fixtureIndexes() };
  } });
  const store = createPostgres18({ env: fixtureEnvironment(), Pool: good.Pool });
  assert.equal((await store.verify({ requireSchema: true })).schema_verified, true);
  assert(good.calls.every(call => call.text.startsWith('SELECT')));
  const mismatch = poolFixture({ respond: async text => text.startsWith('SELECT version, checksum') ? { rows: [{ version: 1, checksum: '0'.repeat(64) }] } : undefined });
  await assert.rejects(createPostgres18({ env: fixtureEnvironment(), Pool: mismatch.Pool }).verifySchema(), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  assert.equal(mismatch.releases.length, 1);
});

function initializationFixture({ present = false, version = 2, checksum = MIGRATION_CHECKSUM, mutateColumns } = {}) {
  const calls = [];
  let currentVersion = present ? version : 0;
  const infrastructure = { async withTransaction(work) {
    return work({ async query(text, values) {
      calls.push({ text, values });
      if (text.startsWith('SELECT EXISTS')) return { rows: [{ present }] };
      if (text.startsWith('INSERT INTO ' + SCHEMA + '.schema_migrations')) currentVersion = values[0];
      if (text.startsWith('SELECT version, checksum')) return { rows: [{ version: 1, checksum }, ...(currentVersion === 2 ? [{ version: 2, checksum: AUTH_RATE_LIMIT_MIGRATION_CHECKSUM }] : [])] };
      if (text.includes('FROM pg_catalog.pg_attribute')) {
        const columns = Object.entries(schemaContracts(currentVersion).columns).flatMap(([table_name, entries]) => Object.entries(entries).map(([column_name, data_type]) => ({ table_name, column_name, data_type, is_nullable: 'NO' })));
        if (mutateColumns) mutateColumns(columns);
        return { rows: columns };
      }
      if (text.includes('FROM pg_constraint')) return { rows: fixtureConstraints(currentVersion) };
      if (text.includes('FROM pg_index')) return { rows: fixtureIndexes(currentVersion) };
      return { rows: [], rowCount: 0 };
    } });
  } };
  return { infrastructure, calls };
}

test('[PostgreSQL18/initializer] default is a disconnected plan and explicit apply creates only the dedicated PostgreSQL namespace', async () => {
  const noCalls = { withTransaction() { throw Error('Plan must never open a connection'); } };
  assert.deepEqual(await initializePostgres18({ infrastructure: noCalls }), migrationPlan());
  const fixture = initializationFixture(), result = await initializePostgres18({ apply: true, infrastructure: fixture.infrastructure });
  assert.equal(result.mode, 'applied'); assert.equal(result.migrates_MongoDB, false); assert.equal(result.destructive, false);
  assert.equal(result.automatic_postgres_TTL, false); assert.equal(result.deleted_records, 0);
  const statements = fixture.calls.map(call => call.text).join('\n');
  assert(!/\b(DROP|DELETE|TRUNCATE|ALTER|GRANT|CREATE ROLE|CREATE DATABASE)\b/i.test(statements));
  assert.match(statements, /envelope jsonb NOT NULL/); assert.match(statements, /commitment ~ '\^\[a-f0-9\]\{64\}\$'/);
  assert.match(statements, /revision >= 0/); assert.match(statements, /expires_at > created_at/);
  const creation = fixture.calls.filter(call => call.text.startsWith('CREATE TABLE'));
  assert.equal(creation.length, 4); assert(creation.every(call => call.text.startsWith('CREATE TABLE ' + SCHEMA + '.')));
  assert.equal(result.version, 2); assert.deepEqual(result.applied_versions, [1, 2]);
});

test('[PostgreSQL18/initializer] exact existing version is idempotent and incompatible namespaces are never silently adopted', async () => {
  const fixture = initializationFixture({ present: true });
  const result = await initializePostgres18({ apply: true, infrastructure: fixture.infrastructure });
  assert.equal(result.previous_version_present, true); assert(!fixture.calls.some(call => /^(CREATE|INSERT|UPDATE|DELETE|ALTER|DROP)\b/.test(call.text)));
  const wrongChecksum = initializationFixture({ present: true, checksum: '0'.repeat(64) });
  await assert.rejects(initializePostgres18({ apply: true, infrastructure: wrongChecksum.infrastructure }), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  assert(!wrongChecksum.calls.some(call => /^(CREATE|INSERT|UPDATE|DELETE|ALTER|DROP)\b/.test(call.text)));
  for (const mutateColumns of [columns => columns.pop(), columns => { columns[0].is_nullable = 'YES'; }, columns => { columns[0].data_type = 'text'; }]) {
    const incompatible = initializationFixture({ present: true, mutateColumns });
    await assert.rejects(initializePostgres18({ apply: true, infrastructure: incompatible.infrastructure }), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  }
});

test('[PostgreSQL18/CLI] plan needs no connection and unknown arguments never trigger initialization', () => {
  const script = path.resolve(__dirname, '../scripts/initialize-postgres18.js');
  const env = { ...process.env, DATABASE_URL: '', BACKSTAGE_DEMO_STORE: '', BACKSTAGE_RUNTIME_ENV: '' };
  const plan = spawnSync(process.execPath, [script], { env, encoding: 'utf8', windowsHide: true });
  assert.equal(plan.status, 0); assert.equal(JSON.parse(plan.stdout).mode, 'plan'); assert.equal(plan.stderr, '');
  const invalid = spawnSync(process.execPath, [script, '--apply', '--unexpected'], { env, encoding: 'utf8', windowsHide: true });
  assert.equal(invalid.status, 1); assert.equal(JSON.parse(invalid.stderr).code, 'POSTGRES_INITIALIZATION_ARGUMENT_INVALID'); assert.equal(invalid.stdout, '');
});

test('[PostgreSQL18/schema embedded] read-only health detects removed PK, expiry index and weakened checks despite unchanged migration metadata', async t => {
  const { PGlite } = require('@electric-sql/pglite');
  const engine = new PGlite(); t.after(() => engine.close());
  const schemaInfrastructure = { withTransaction: work => engine.transaction(tx => work({ query: (sql, values = []) => tx.query(sql, values) })) };
  await initializePostgres18({ apply: true, infrastructure: schemaInfrastructure });
  const statements = [];
  class EmbeddedPool {
    on() {}
    async connect() { return { query: (sql, values = []) => { statements.push(sql); return engine.query(sql, values); }, release() {} }; }
    async end() {}
  }
  const store = createPostgres18({ env: fixtureEnvironment(), Pool: EmbeddedPool });
  t.after(() => store.close());
  async function healthy() {
    statements.length = 0;
    assert.equal((await store.verifySchema()).schema_verified, true);
    assert(statements.every(sql => sql.startsWith('SELECT')), 'Health must not repair or write schema metadata');
  }
  async function unhealthy() {
    statements.length = 0;
    await assert.rejects(store.verifySchema(), { code: 'POSTGRES_SCHEMA_CONFLICT', statusCode: 503 });
    assert(statements.every(sql => sql.startsWith('SELECT')), 'Failed verification must remain read-only');
  }
  await healthy();
  const migration = (await engine.query('SELECT * FROM backstage_pg18.schema_migrations')).rows;
  await engine.exec('ALTER TABLE backstage_pg18.demo_sessions DROP CONSTRAINT demo_sessions_pkey');
  await unhealthy();
  await engine.exec('ALTER TABLE backstage_pg18.demo_sessions ADD PRIMARY KEY (session_hash)');
  await healthy();
  await engine.exec('DROP INDEX backstage_pg18.demo_sessions_expiry_v1');
  await unhealthy();
  await engine.exec('CREATE INDEX demo_sessions_expiry_v1 ON backstage_pg18.demo_sessions (expires_at)');
  await healthy();
  await engine.exec('ALTER TABLE backstage_pg18.demo_sessions DROP CONSTRAINT demo_sessions_revision_check');
  await unhealthy();
  await engine.exec('ALTER TABLE backstage_pg18.demo_sessions ADD CONSTRAINT demo_sessions_revision_check CHECK (revision >= -1)');
  await unhealthy();
  await engine.exec('ALTER TABLE backstage_pg18.demo_sessions DROP CONSTRAINT demo_sessions_revision_check; ALTER TABLE backstage_pg18.demo_sessions ADD CONSTRAINT demo_sessions_revision_check CHECK (revision >= 0)');
  await healthy();
  assert.deepEqual((await engine.query('SELECT * FROM backstage_pg18.schema_migrations')).rows, migration);
});
