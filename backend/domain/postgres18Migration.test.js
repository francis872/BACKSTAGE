const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');
const { createHebraCipher } = require('../services/hebraCipher.service');
const { createPostgres18, postgresTarget, initializePostgres18, INITIAL_SCHEMA_STATEMENTS, MIGRATION_CHECKSUM, AUTH_RATE_LIMIT_MIGRATION_CHECKSUM } = require('../infrastructure/postgres18');

const url = 'postgresql://isolated_test:isolated_test@database.invalid/postgres_schema_test?sslmode=require';
const environment = extra => ({ BACKSTAGE_DEMO_STORE: 'postgres', BACKSTAGE_RUNTIME_ENV: 'staging', DATABASE_URL: url,
  BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256: postgresTarget(url), ...extra });
const infrastructureFor = engine => ({ withTransaction: work => engine.transaction(tx => work({ query: (sql, values = []) => tx.query(sql, values) })) });

async function engineFixture(t) {
  const engine = new PGlite(); t.after(() => engine.close());
  const version = Number((await engine.query('SHOW server_version_num')).rows[0].server_version_num);
  assert(version >= 180000 && version < 190000, 'Migration acceptance requires real PostgreSQL 18 SQL');
  for (const statement of INITIAL_SCHEMA_STATEMENTS) await engine.query(statement);
  await engine.query('INSERT INTO backstage_pg18.schema_migrations (version, checksum) VALUES ($1, $2)', [1, MIGRATION_CHECKSUM]);
  const statements = [];
  class EmbeddedPool {
    on() {}
    async connect() { return { query: (sql, values = []) => { statements.push(sql); return engine.query(sql, values); }, release() {} }; }
    async end() {}
  }
  return { engine, statements, store: extra => createPostgres18({ env: environment(extra), Pool: EmbeddedPool }), infrastructure: infrastructureFor(engine) };
}

test('[PostgreSQL18/migration embedded] version 1 remains readable, explicit upgrade preserves encrypted sessions, and failed DDL rolls back atomically', async t => {
  const f = await engineFixture(t), { engine } = f;
  const cipher = createHebraCipher({ HEBRA_ACTIVE_KEY_ID: 'isolated_v1', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ isolated_v1: crypto.randomBytes(32).toString('base64') }) });
  const key = crypto.randomBytes(32).toString('hex'), timestamp = new Date(Date.UTC(2026, 11, 2)), expiry = new Date(timestamp.getTime() + 1800000);
  const binding = { scope: 'backstage-demo', session_hash: key, revision: 0, expires_at: expiry.toISOString() };
  const content = { confidential_synthetic_scenario: 'preserve original encrypted bytes' }, sealed = cipher.seal(content, binding);
  await engine.query(`INSERT INTO backstage_pg18.demo_sessions
    (session_hash, revision, created_at, updated_at, expires_at, envelope, commitment) VALUES ($1, 0, $2, $2, $3, $4::jsonb, $5)`,
    [key, timestamp, expiry, JSON.stringify(sealed.envelope), sealed.commitment]);
  const before = (await engine.query('SELECT * FROM backstage_pg18.demo_sessions')).rows;
  const originalMigration = (await engine.query('SELECT * FROM backstage_pg18.schema_migrations ORDER BY version')).rows[0];
  assert.equal((await f.store().verifySchema()).schema_version, 1);
  const operationalStore = f.store({ BACKSTAGE_DEMO_STORE: 'mongodb', BACKSTAGE_RATE_LIMIT_STORE: 'postgres' });
  f.statements.length = 0;
  await assert.rejects(operationalStore.verifySchema(), { code: 'POSTGRES_SCHEMA_UPGRADE_REQUIRED', statusCode: 503 });
  assert(f.statements.every(sql => sql.startsWith('SELECT')), 'Runtime verification must never upgrade schema');
  assert.equal((await engine.query("SELECT to_regclass('backstage_pg18.auth_rate_limits') AS relation")).rows[0].relation, null);

  const failingInfrastructure = { withTransaction: work => engine.transaction(tx => work({ query: (sql, values = []) => {
    if (sql.startsWith('CREATE INDEX auth_rate_limits_expiry_v2')) throw Error('synthetic interrupted migration');
    return tx.query(sql, values);
  } })) };
  await assert.rejects(initializePostgres18({ apply: true, infrastructure: failingInfrastructure }), /synthetic interrupted migration/);
  assert.equal((await engine.query("SELECT to_regclass('backstage_pg18.auth_rate_limits') AS relation")).rows[0].relation, null);
  assert.deepEqual((await engine.query('SELECT * FROM backstage_pg18.schema_migrations')).rows, [originalMigration]);
  assert.deepEqual((await engine.query('SELECT * FROM backstage_pg18.demo_sessions')).rows, before);

  const result = await initializePostgres18({ apply: true, infrastructure: f.infrastructure });
  assert.equal(result.previous_version, 1); assert.deepEqual(result.applied_versions, [2]);
  assert.equal(result.deleted_records, 0);
  assert.equal((await operationalStore.verifySchema()).schema_version, 2);
  assert.deepEqual((await engine.query('SELECT * FROM backstage_pg18.demo_sessions')).rows, before);
  const migrations = (await engine.query('SELECT * FROM backstage_pg18.schema_migrations ORDER BY version')).rows;
  assert.deepEqual(migrations[0], originalMigration);
  assert.equal(migrations[1].version, 2); assert.equal(migrations[1].checksum, AUTH_RATE_LIMIT_MIGRATION_CHECKSUM);
  const saved = before[0]; assert.deepEqual(cipher.open(saved.envelope, saved.commitment, binding), content);
  const repeated = await initializePostgres18({ apply: true, infrastructure: f.infrastructure });
  assert.equal(repeated.previous_version, 2); assert.deepEqual(repeated.applied_versions, []);
  assert.deepEqual((await engine.query('SELECT * FROM backstage_pg18.schema_migrations ORDER BY version')).rows, migrations);
});

test('[PostgreSQL18/migration embedded] unversioned relations, unknown migrations and weakened operational constraints are rejected without repair', async t => {
  const f = await engineFixture(t), { engine } = f;
  await engine.query('CREATE TABLE backstage_pg18.auth_rate_limits (bucket_key text)');
  await assert.rejects(initializePostgres18({ apply: true, infrastructure: f.infrastructure }), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  assert.equal((await engine.query('SELECT count(*)::integer AS count FROM backstage_pg18.schema_migrations')).rows[0].count, 1);
  // Only this isolated test owns the deliberately conflicting relation.
  await engine.query('DROP TABLE backstage_pg18.auth_rate_limits');
  await initializePostgres18({ apply: true, infrastructure: f.infrastructure });
  const store = f.store({ BACKSTAGE_RATE_LIMIT_STORE: 'postgres' });
  await engine.exec('ALTER TABLE backstage_pg18.auth_rate_limits DROP CONSTRAINT auth_rate_limits_count_check; ALTER TABLE backstage_pg18.auth_rate_limits ADD CONSTRAINT auth_rate_limits_count_check CHECK (count >= 0)');
  await assert.rejects(store.verifySchema(), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  await assert.rejects(initializePostgres18({ apply: true, infrastructure: f.infrastructure }), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  const constraints = await engine.query("SELECT pg_get_constraintdef(oid, true) AS definition FROM pg_constraint WHERE conname = 'auth_rate_limits_count_check'");
  assert.match(constraints.rows[0].definition, />= 0/, 'Verification must not repair a weakened check');
  await engine.exec('ALTER TABLE backstage_pg18.auth_rate_limits DROP CONSTRAINT auth_rate_limits_count_check; ALTER TABLE backstage_pg18.auth_rate_limits ADD CONSTRAINT auth_rate_limits_count_check CHECK (count > 0)');
  await engine.query('INSERT INTO backstage_pg18.schema_migrations (version, checksum) VALUES ($1, $2)', [3, '0'.repeat(64)]);
  await assert.rejects(store.verifySchema(), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  await assert.rejects(initializePostgres18({ apply: true, infrastructure: f.infrastructure }), { code: 'POSTGRES_SCHEMA_CONFLICT' });
  assert.equal((await engine.query('SELECT count(*)::integer AS count FROM backstage_pg18.schema_migrations')).rows[0].count, 3);
});

test('[PostgreSQL18/least privilege embedded] auth-only role verifies metadata and operates counters without permission to read demo payloads', async t => {
  const f = await engineFixture(t), { engine } = f;
  await initializePostgres18({ apply: true, infrastructure: f.infrastructure });
  // This role exists only inside the disposable SQL engine. No hosted account,
  // credential, membership or production permission is created or modified.
  await engine.exec(`CREATE ROLE isolated_auth_only NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
    GRANT USAGE ON SCHEMA backstage_pg18 TO isolated_auth_only;
    GRANT SELECT ON backstage_pg18.schema_migrations TO isolated_auth_only;
    GRANT SELECT, INSERT, UPDATE, DELETE ON backstage_pg18.auth_rate_limits TO isolated_auth_only;
    SET ROLE isolated_auth_only`);
  try {
    const privileges = await engine.query(`SELECT
      has_table_privilege(current_user, 'backstage_pg18.demo_sessions', 'SELECT') AS demo_select,
      has_table_privilege(current_user, 'backstage_pg18.demo_rate_limits', 'SELECT') AS demo_rates_select,
      (has_table_privilege(current_user, 'backstage_pg18.auth_rate_limits', 'SELECT') AND
       has_table_privilege(current_user, 'backstage_pg18.auth_rate_limits', 'INSERT') AND
       has_table_privilege(current_user, 'backstage_pg18.auth_rate_limits', 'UPDATE') AND
       has_table_privilege(current_user, 'backstage_pg18.auth_rate_limits', 'DELETE')) AS auth_access`);
    assert.deepEqual(privileges.rows, [{ demo_select: false, demo_rates_select: false, auth_access: true }]);
    await assert.rejects(engine.query('SELECT envelope FROM backstage_pg18.demo_sessions'), { code: '42501' });
    await assert.rejects(engine.query('SELECT * FROM backstage_pg18.demo_rate_limits'), { code: '42501' });
    const store = f.store({ BACKSTAGE_DEMO_STORE: 'mongodb', BACKSTAGE_RATE_LIMIT_STORE: 'postgres' });
    f.statements.length = 0;
    assert.equal((await store.verifySchema()).schema_version, 2);
    assert(f.statements.every(sql => sql.startsWith('SELECT')));
    assert(f.statements.some(sql => sql.includes('FROM pg_catalog.pg_attribute')));
    assert(!f.statements.some(sql => sql.includes('information_schema.columns')));
    const key = 'auth-rate:login:' + crypto.randomBytes(32).toString('hex');
    await engine.query('INSERT INTO backstage_pg18.auth_rate_limits (bucket_key, count, reset_at) VALUES ($1, $2, $3)', [key, 1, new Date(Date.now() + 60000)]);
    assert.equal((await engine.query('SELECT count FROM backstage_pg18.auth_rate_limits WHERE bucket_key = $1', [key])).rows[0].count, 1);
    await engine.query('UPDATE backstage_pg18.auth_rate_limits SET count = 2 WHERE bucket_key = $1', [key]);
    await engine.query('DELETE FROM backstage_pg18.auth_rate_limits WHERE bucket_key = $1', [key]);

    for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      // Each statement is a fixed test-owned privilege, never caller input.
      await engine.exec(`RESET ROLE; REVOKE ${privilege} ON backstage_pg18.auth_rate_limits FROM isolated_auth_only; SET ROLE isolated_auth_only`);
      f.statements.length = 0;
      await assert.rejects(store.verifySchema(), { code: 'POSTGRES_PRIVILEGES_INSUFFICIENT', statusCode: 503 });
      assert(f.statements.every(sql => sql.startsWith('SELECT')), 'Readiness must not repair missing grants');
      await engine.exec(`RESET ROLE; GRANT ${privilege} ON backstage_pg18.auth_rate_limits TO isolated_auth_only; SET ROLE isolated_auth_only`);
      assert.equal((await store.verifySchema()).schema_verified, true);
    }

    await engine.exec('RESET ROLE; REVOKE SELECT ON backstage_pg18.schema_migrations FROM isolated_auth_only; SET ROLE isolated_auth_only');
    await assert.rejects(store.verifySchema(), { code: 'POSTGRES_PRIVILEGES_INSUFFICIENT', statusCode: 503 });
    await engine.exec('RESET ROLE; GRANT SELECT ON backstage_pg18.schema_migrations TO isolated_auth_only; SET ROLE isolated_auth_only');
    assert.equal((await store.verifySchema()).schema_verified, true);
    await assert.rejects(engine.query('SELECT envelope FROM backstage_pg18.demo_sessions'), { code: '42501' });
    await engine.exec('RESET ROLE; REVOKE USAGE ON SCHEMA backstage_pg18 FROM isolated_auth_only; SET ROLE isolated_auth_only');
    await assert.rejects(store.verifySchema(), { code: 'POSTGRES_PRIVILEGES_INSUFFICIENT', statusCode: 503 });
    await engine.exec('RESET ROLE; GRANT USAGE ON SCHEMA backstage_pg18 TO isolated_auth_only; SET ROLE isolated_auth_only');
    assert.equal((await store.verifySchema()).schema_verified, true);
  } finally { await engine.exec('RESET ROLE'); }
});

test('[PostgreSQL18/usage privileges embedded] inactive consumers need no data grants, while enabled demo requires every permission on both demo tables', async t => {
  const f = await engineFixture(t), { engine } = f;
  await initializePostgres18({ apply: true, infrastructure: f.infrastructure });
  await engine.exec(`CREATE ROLE isolated_demo_only NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
    GRANT USAGE ON SCHEMA backstage_pg18 TO isolated_demo_only;
    GRANT SELECT ON backstage_pg18.schema_migrations TO isolated_demo_only;
    SET ROLE isolated_demo_only`);
  try {
    const inactive = f.store({ BACKSTAGE_DEMO_ENABLED: 'false' });
    assert.equal((await inactive.verifySchema()).schema_verified, true);
    const demo = f.store({ BACKSTAGE_DEMO_ENABLED: 'true' });
    await assert.rejects(demo.verifySchema(), { code: 'POSTGRES_PRIVILEGES_INSUFFICIENT', statusCode: 503 });
    await engine.exec(`RESET ROLE;
      GRANT SELECT, INSERT, UPDATE, DELETE ON backstage_pg18.demo_sessions, backstage_pg18.demo_rate_limits TO isolated_demo_only;
      SET ROLE isolated_demo_only`);
    assert.equal((await demo.verifySchema()).schema_verified, true);
    for (const table of ['demo_sessions', 'demo_rate_limits']) for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      await engine.exec(`RESET ROLE; REVOKE ${privilege} ON backstage_pg18.${table} FROM isolated_demo_only; SET ROLE isolated_demo_only`);
      f.statements.length = 0;
      await assert.rejects(demo.verifySchema(), { code: 'POSTGRES_PRIVILEGES_INSUFFICIENT', statusCode: 503 });
      assert(f.statements.every(sql => sql.startsWith('SELECT')));
      await engine.exec(`RESET ROLE; GRANT ${privilege} ON backstage_pg18.${table} TO isolated_demo_only; SET ROLE isolated_demo_only`);
      assert.equal((await demo.verifySchema()).schema_verified, true);
    }
    await assert.rejects(engine.query('SELECT * FROM backstage_pg18.auth_rate_limits'), { code: '42501' });
  } finally { await engine.exec('RESET ROLE'); }
});
