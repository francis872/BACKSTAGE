const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');

// PostgreSQL stores explicitly selected encrypted demo scenarios and shared
// access limits. It neither replaces MongoDB nor translates its collections.
const SCHEMA = 'backstage_pg18';
const VERSION_SQL = "SELECT current_setting('server_version_num')::integer AS server_version_num";
const SAFE_SQL_STATES = new Set(['23505', '23514', '40001', '40P01', '57014', '42P01', '3F000', '42501']);
function failure(code = 'POSTGRES_UNAVAILABLE', sqlState) {
  const error = new ApiError(503, 'El almacenamiento PostgreSQL seguro no está disponible.');
  error.code = code;
  if (SAFE_SQL_STATES.has(sqlState)) error.sqlState = sqlState;
  return error;
}
function sanitize(error) {
  if (error instanceof ApiError) return error;
  return failure('POSTGRES_OPERATION_FAILED', error?.code);
}
function parseTarget(uri) {
  try {
    const url = new URL(uri);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hash || !url.username || !url.password || !url.hostname) throw Error();
    const database = decodeURIComponent(url.pathname.slice(1));
    const user = decodeURIComponent(url.username), password = decodeURIComponent(url.password);
    const port = url.port ? Number(url.port) : 5432;
    if (!/^[a-zA-Z0-9_.-]{1,63}$/.test(database) || !Number.isSafeInteger(port) || port < 1 || port > 65535 || /[\u0000-\u0020]/.test(user) || /[\u0000]/.test(password)) throw Error();
    // Never pass connectionString to pg: its sslmode parsing can replace an
    // explicitly supplied ssl object. TLS verification remains mandatory.
    for (const [key, value] of url.searchParams) {
      if (key === 'sslmode' && ['require', 'verify-full'].includes(value)) continue;
      if (key === 'channel_binding' && value === 'require') continue;
      throw Error();
    }
    return { host: url.hostname.toLowerCase(), port, database, user, password, enableChannelBinding: url.searchParams.get('channel_binding') === 'require' };
  } catch { throw failure('POSTGRES_CONFIGURATION_INVALID'); }
}
function postgresTarget(uri) {
  const { host, port, database } = parseTarget(uri);
  return crypto.createHash('sha256').update(JSON.stringify([host, port, database])).digest('hex');
}
function configuration(env) {
  if ((env.BACKSTAGE_DEMO_STORE !== 'postgres' && env.BACKSTAGE_RATE_LIMIT_STORE !== 'postgres') || !['staging', 'production'].includes(env.BACKSTAGE_RUNTIME_ENV)) throw failure('POSTGRES_CONFIGURATION_INVALID');
  const target = parseTarget(env.DATABASE_URL), actual = postgresTarget(env.DATABASE_URL);
  const staging = env.BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256, production = env.BACKSTAGE_POSTGRES_PRODUCTION_TARGET_SHA256;
  const fingerprint = value => /^[a-f0-9]{64}$/.test(value || '');
  if (env.BACKSTAGE_RUNTIME_ENV === 'production') {
    if (!fingerprint(staging) || !fingerprint(production) || actual !== production || production === staging) throw failure('POSTGRES_TARGET_MISMATCH');
  } else if (!fingerprint(staging) || actual !== staging || production && (!fingerprint(production) || production === actual)) throw failure('POSTGRES_TARGET_MISMATCH');
  if (env.VERCEL_ENV && (env.VERCEL_ENV === 'production') !== (env.BACKSTAGE_RUNTIME_ENV === 'production')) throw failure('POSTGRES_TARGET_MISMATCH');
  const max = env.POSTGRES_POOL_MAX === undefined ? 3 : Number(env.POSTGRES_POOL_MAX);
  if (!Number.isInteger(max) || max < 1 || max > 5) throw failure('POSTGRES_CONFIGURATION_INVALID');
  return { ...target, max, target: actual, environment: env.BACKSTAGE_RUNTIME_ENV };
}

function createPostgres18({ env = process.env, Pool } = {}) {
  let pool, lastPoolError;
  const verified = new WeakSet();
  const publicConfiguration = () => {
    const config = configuration(env);
    return { environment: config.environment, target_sha256: config.target, schema: SCHEMA, tls_certificate_and_hostname_verification_required: true, pool_max: config.max, expected_major_version: 18, required_schema_version: env.BACKSTAGE_RATE_LIMIT_STORE === 'postgres' ? 2 : 1 };
  };
  function getPool() {
    if (pool) return pool;
    const config = configuration(env), Constructor = Pool || require('pg').Pool;
    pool = new Constructor({ host: config.host, port: config.port, database: config.database, user: config.user, password: config.password,
      ssl: { rejectUnauthorized: true }, enableChannelBinding: config.enableChannelBinding,
      max: config.max, min: 0, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000,
      statement_timeout: 10000, query_timeout: 12000, application_name: 'backstage-pg18', maxLifetimeSeconds: 300 });
    pool.on('error', () => { lastPoolError = { code: 'POSTGRES_POOL_ERROR', at: new Date().toISOString() }; });
    return pool;
  }
  async function checkedClient() {
    let client;
    try {
      client = await getPool().connect();
      if (!verified.has(client)) {
        const result = await client.query(VERSION_SQL), version = Number(result.rows?.[0]?.server_version_num);
        if (!Number.isInteger(version) || version < 180000 || version >= 190000) throw failure('POSTGRES_VERSION_UNSUPPORTED');
        verified.add(client);
      }
      return client;
    } catch (error) {
      if (client) client.release(true);
      throw sanitize(error);
    }
  }
  async function query(text, values = []) {
    const client = await checkedClient();
    try { return await client.query(text, values); }
    catch (error) { throw sanitize(error); }
    finally { client.release(); }
  }
  async function transactionAttempt(operation) {
    if (typeof operation !== 'function') throw failure('POSTGRES_OPERATION_INVALID');
    const client = await checkedClient();
    let started = false, destroy = false;
    try {
      await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE'); started = true;
      await client.query("SELECT set_config('statement_timeout', $1, true), set_config('lock_timeout', $2, true)", ['10000', '3000']);
      const transaction = { query: async (text, values = []) => client.query(text, values) };
      const result = await operation(transaction);
      await client.query('COMMIT'); started = false;
      return result;
    } catch (error) {
      if (started) { try { await client.query('ROLLBACK'); } catch { destroy = true; } }
      throw sanitize(error);
    } finally { client.release(destroy || undefined); }
  }
  async function withTransaction(operation, { retries = 3 } = {}) {
    if (!Number.isInteger(retries) || retries < 0 || retries > 3) throw failure('POSTGRES_OPERATION_INVALID');
    // Callbacks in the repositories contain only transactional SQL. A
    // serialization/deadlock abort may be replayed after rollback and release;
    // no transport/constraint/ambiguous-commit failure is retried.
    for (let attempt = 0; ; attempt++) {
      try { return await transactionAttempt(operation); }
      catch (error) { if (!['40001', '40P01'].includes(error.sqlState) || attempt >= retries) throw error; }
    }
  }
  async function verify({ requireSchema = false } = {}) {
    const client = await checkedClient();
    try {
      let schemaVersion = null;
      if (requireSchema) {
        // Check metadata access before introspection, then data permissions only
        // after confirming the selected consumer's tables actually exist.
        await assertUsagePrivileges(client, env, { phase: 'metadata' });
        schemaVersion = await assertSchemaContract(client, { requireAuthRateLimits: env.BACKSTAGE_RATE_LIMIT_STORE === 'postgres' });
        await assertUsagePrivileges(client, env, { phase: 'payload' });
      }
      return { status: 'ok', postgres_major_version: 18, schema_verified: requireSchema, schema_version: schemaVersion, ...publicConfiguration() };
    } catch (error) { throw sanitize(error); }
    finally { client.release(); }
  }
  async function close() {
    const current = pool; pool = null;
    if (current) { try { await current.end(); } catch { throw failure('POSTGRES_CLOSE_FAILED'); } }
  }
  return { query, withTransaction, verify, verifySchema: () => verify({ requireSchema: true }), close, configuration: publicConfiguration, lastPoolError: () => lastPoolError && { ...lastPoolError } };
}

const INITIAL_SCHEMA_STATEMENTS = Object.freeze([
  `CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`,
  `CREATE TABLE ${SCHEMA}.schema_migrations (
    version integer PRIMARY KEY CHECK (version > 0),
    checksum text NOT NULL CHECK (checksum ~ '^[a-f0-9]{64}$'),
    applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE ${SCHEMA}.demo_sessions (
    session_hash text PRIMARY KEY CHECK (session_hash ~ '^[a-f0-9]{64}$'),
    revision integer NOT NULL CHECK (revision >= 0),
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    envelope jsonb NOT NULL CHECK (jsonb_typeof(envelope) = 'object' AND octet_length(envelope::text) <= 200000),
    commitment text NOT NULL CHECK (commitment ~ '^[a-f0-9]{64}$'),
    CHECK (expires_at > created_at), CHECK (updated_at >= created_at)
  )`,
  `CREATE INDEX demo_sessions_expiry_v1 ON ${SCHEMA}.demo_sessions (expires_at)`,
  `CREATE TABLE ${SCHEMA}.demo_rate_limits (
    rate_key text PRIMARY KEY CHECK (octet_length(rate_key) BETWEEN 1 AND 250),
    count integer NOT NULL CHECK (count > 0),
    expires_at timestamptz NOT NULL
  )`,
  `CREATE INDEX demo_rate_limits_expiry_v1 ON ${SCHEMA}.demo_rate_limits (expires_at)`,
]);
const MIGRATION_CHECKSUM = crypto.createHash('sha256').update(INITIAL_SCHEMA_STATEMENTS.join('\n')).digest('hex');
const COLUMN_CONTRACT = Object.freeze({
  schema_migrations: { version: 'integer', checksum: 'text', applied_at: 'timestamp with time zone' },
  demo_sessions: { session_hash: 'text', revision: 'integer', created_at: 'timestamp with time zone', updated_at: 'timestamp with time zone', expires_at: 'timestamp with time zone', envelope: 'jsonb', commitment: 'text' },
  demo_rate_limits: { rate_key: 'text', count: 'integer', expires_at: 'timestamp with time zone' },
});
const CONSTRAINT_CONTRACT = Object.freeze({
  schema_migrations: {
    schema_migrations_pkey: 'PRIMARY KEY (version)',
    schema_migrations_version_check: 'CHECK (version > 0)',
    schema_migrations_checksum_check: "CHECK (checksum ~ '^[a-f0-9]{64}$'::text)",
  },
  demo_sessions: {
    demo_sessions_pkey: 'PRIMARY KEY (session_hash)',
    demo_sessions_session_hash_check: "CHECK (session_hash ~ '^[a-f0-9]{64}$'::text)",
    demo_sessions_revision_check: 'CHECK (revision >= 0)',
    demo_sessions_envelope_check: "CHECK (jsonb_typeof(envelope) = 'object'::text AND octet_length(envelope::text) <= 200000)",
    demo_sessions_commitment_check: "CHECK (commitment ~ '^[a-f0-9]{64}$'::text)",
    demo_sessions_check: 'CHECK (expires_at > created_at)',
    demo_sessions_check1: 'CHECK (updated_at >= created_at)',
  },
  demo_rate_limits: {
    demo_rate_limits_pkey: 'PRIMARY KEY (rate_key)',
    demo_rate_limits_rate_key_check: 'CHECK (octet_length(rate_key) >= 1 AND octet_length(rate_key) <= 250)',
    demo_rate_limits_count_check: 'CHECK (count > 0)',
  },
});
const INDEX_CONTRACT = Object.freeze({
  schema_migrations: { schema_migrations_pkey: `CREATE UNIQUE INDEX schema_migrations_pkey ON ${SCHEMA}.schema_migrations USING btree (version)` },
  demo_sessions: {
    demo_sessions_pkey: `CREATE UNIQUE INDEX demo_sessions_pkey ON ${SCHEMA}.demo_sessions USING btree (session_hash)`,
    demo_sessions_expiry_v1: `CREATE INDEX demo_sessions_expiry_v1 ON ${SCHEMA}.demo_sessions USING btree (expires_at)`,
  },
  demo_rate_limits: {
    demo_rate_limits_pkey: `CREATE UNIQUE INDEX demo_rate_limits_pkey ON ${SCHEMA}.demo_rate_limits USING btree (rate_key)`,
    demo_rate_limits_expiry_v1: `CREATE INDEX demo_rate_limits_expiry_v1 ON ${SCHEMA}.demo_rate_limits USING btree (expires_at)`,
  },
});
// Version 1 statements and their checksum above are immutable. Operational
// counters are a separate, forward-only version, applied only by the CLI.
const AUTH_RATE_LIMIT_STATEMENTS = Object.freeze([
  `CREATE TABLE ${SCHEMA}.auth_rate_limits (
    bucket_key text PRIMARY KEY CHECK (bucket_key ~ '^auth-rate:[a-z_-]{1,40}:[a-f0-9]{64}$'),
    count integer NOT NULL CHECK (count > 0),
    reset_at timestamptz NOT NULL
  )`,
  `CREATE INDEX auth_rate_limits_expiry_v2 ON ${SCHEMA}.auth_rate_limits (reset_at)`,
]);
const AUTH_RATE_LIMIT_MIGRATION_CHECKSUM = crypto.createHash('sha256').update(AUTH_RATE_LIMIT_STATEMENTS.join('\n')).digest('hex');
const AUTH_RATE_LIMIT_COLUMN_CONTRACT = Object.freeze({ bucket_key: 'text', count: 'integer', reset_at: 'timestamp with time zone' });
const AUTH_RATE_LIMIT_CONSTRAINT_CONTRACT = Object.freeze({
  auth_rate_limits_pkey: 'PRIMARY KEY (bucket_key)',
  auth_rate_limits_bucket_key_check: "CHECK (bucket_key ~ '^auth-rate:[a-z_-]{1,40}:[a-f0-9]{64}$'::text)",
  auth_rate_limits_count_check: 'CHECK (count > 0)',
});
const AUTH_RATE_LIMIT_INDEX_CONTRACT = Object.freeze({
  auth_rate_limits_pkey: `CREATE UNIQUE INDEX auth_rate_limits_pkey ON ${SCHEMA}.auth_rate_limits USING btree (bucket_key)`,
  auth_rate_limits_expiry_v2: `CREATE INDEX auth_rate_limits_expiry_v2 ON ${SCHEMA}.auth_rate_limits USING btree (reset_at)`,
});
function schemaContracts(version) {
  if (version === 1) return { columns: COLUMN_CONTRACT, constraints: CONSTRAINT_CONTRACT, indexes: INDEX_CONTRACT };
  if (version === 2) return {
    columns: { ...COLUMN_CONTRACT, auth_rate_limits: AUTH_RATE_LIMIT_COLUMN_CONTRACT },
    constraints: { ...CONSTRAINT_CONTRACT, auth_rate_limits: AUTH_RATE_LIMIT_CONSTRAINT_CONTRACT },
    indexes: { ...INDEX_CONTRACT, auth_rate_limits: AUTH_RATE_LIMIT_INDEX_CONTRACT },
  };
  throw failure('POSTGRES_SCHEMA_CONFLICT');
}
const normalizedDefinition = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
function assertDefinitions(rows, expected, key, valid) {
  const actual = {};
  for (const row of rows || []) {
    if (!valid(row) || !Object.hasOwn(expected, row.table_name)) throw failure('POSTGRES_SCHEMA_CONFLICT');
    (actual[row.table_name] ||= {})[row[key]] = normalizedDefinition(row.definition);
  }
  for (const [table, definitions] of Object.entries(expected)) {
    const received = actual[table] || {};
    if (Object.keys(received).length !== Object.keys(definitions).length || Object.entries(definitions).some(([name, definition]) => received[name] !== normalizedDefinition(definition))) throw failure('POSTGRES_SCHEMA_CONFLICT');
  }
}
async function assertUsagePrivileges(transaction, env, { phase } = {}) {
  if (phase !== 'payload') {
    const metadata = await transaction.query(`SELECT
      has_schema_privilege(current_user, $1, 'USAGE') AS schema_usage,
      CASE WHEN has_schema_privilege(current_user, $1, 'USAGE')
        THEN has_table_privilege(current_user, $2, 'SELECT') ELSE false END AS catalog_select`, [SCHEMA, `${SCHEMA}.schema_migrations`]);
    const permissions = metadata.rows?.[0];
    if (permissions?.schema_usage !== true || permissions?.catalog_select !== true) throw failure('POSTGRES_PRIVILEGES_INSUFFICIENT');
  }
  if (phase === 'metadata') return;
  const tables = [];
  if (env.BACKSTAGE_RATE_LIMIT_STORE === 'postgres') tables.push('auth_rate_limits');
  if (env.BACKSTAGE_DEMO_ENABLED === 'true' && env.BACKSTAGE_DEMO_STORE === 'postgres') tables.push('demo_sessions', 'demo_rate_limits');
  for (const table of tables) {
    // A comma-separated privilege list means ANY privilege to PostgreSQL.
    // Each required permission is checked separately, with AND semantics.
    const result = await transaction.query(`SELECT
      has_table_privilege(current_user, $1, 'SELECT') AS can_select,
      has_table_privilege(current_user, $1, 'INSERT') AS can_insert,
      has_table_privilege(current_user, $1, 'UPDATE') AS can_update,
      has_table_privilege(current_user, $1, 'DELETE') AS can_delete`, [`${SCHEMA}.${table}`]);
    const permissions = result.rows?.[0];
    if (!permissions || ['can_select', 'can_insert', 'can_update', 'can_delete'].some(key => permissions[key] !== true)) throw failure('POSTGRES_PRIVILEGES_INSUFFICIENT');
  }
}
async function assertSchemaContract(transaction, { requireAuthRateLimits = false } = {}) {
  const record = await transaction.query(`SELECT version, checksum FROM ${SCHEMA}.schema_migrations ORDER BY version`);
  const migrations = record.rows || [];
  if (![1, 2].includes(migrations.length) || migrations[0]?.version !== 1 || migrations[0].checksum !== MIGRATION_CHECKSUM ||
      migrations.length === 2 && (migrations[1].version !== 2 || migrations[1].checksum !== AUTH_RATE_LIMIT_MIGRATION_CHECKSUM)) throw failure('POSTGRES_SCHEMA_CONFLICT');
  const version = migrations.length, contract = schemaContracts(version);
  // information_schema hides columns for relations whose data the caller may
  // not read. Inspect catalog metadata instead: an access-counter role must
  // verify the complete schema without SELECT on encrypted demo payloads.
  const columns = await transaction.query(`SELECT t.relname AS table_name, a.attname AS column_name,
    pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type,
    CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END AS is_nullable
    FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class t ON t.oid = a.attrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = $1 AND t.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY t.relname, a.attnum`, [SCHEMA]);
  const actual = {};
  for (const column of columns.rows || []) {
    if (column.is_nullable !== 'NO') throw failure('POSTGRES_SCHEMA_CONFLICT');
    (actual[column.table_name] ||= {})[column.column_name] = column.data_type;
  }
  for (const [table, expected] of Object.entries(contract.columns)) {
    const received = actual[table] || {};
    if (Object.keys(received).length !== Object.keys(expected).length || Object.entries(expected).some(([name, type]) => received[name] !== type)) throw failure('POSTGRES_SCHEMA_CONFLICT');
  }
  if (Object.keys(actual).length !== Object.keys(contract.columns).length) throw failure('POSTGRES_SCHEMA_CONFLICT');
  const constraints = await transaction.query(`SELECT t.relname AS table_name, c.conname AS constraint_name,
    c.convalidated AS validated, c.condeferrable AS deferrable, c.conenforced AS enforced,
    pg_get_constraintdef(c.oid, true) AS definition
    FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = $1 AND c.contype <> 'n' ORDER BY t.relname, c.conname`, [SCHEMA]);
  assertDefinitions(constraints.rows, contract.constraints, 'constraint_name', row => row.validated === true && row.enforced === true && row.deferrable === false);
  const indexes = await transaction.query(`SELECT t.relname AS table_name, i.relname AS index_name,
    x.indisvalid AS valid, x.indisready AS ready, pg_get_indexdef(x.indexrelid) AS definition
    FROM pg_index x JOIN pg_class t ON t.oid = x.indrelid JOIN pg_class i ON i.oid = x.indexrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace WHERE n.nspname = $1 ORDER BY t.relname, i.relname`, [SCHEMA]);
  assertDefinitions(indexes.rows, contract.indexes, 'index_name', row => row.valid === true && row.ready === true);
  if (requireAuthRateLimits && version < 2) throw failure('POSTGRES_SCHEMA_UPGRADE_REQUIRED');
  return version;
}
function migrationPlan() {
  return { mode: 'plan', schema: SCHEMA, version: 2, checksum: AUTH_RATE_LIMIT_MIGRATION_CHECKSUM,
    migrations: [{ version: 1, checksum: MIGRATION_CHECKSUM }, { version: 2, checksum: AUTH_RATE_LIMIT_MIGRATION_CHECKSUM }],
    tables: Object.keys(schemaContracts(2).columns), automatic_schema_changes: false, migrates_MongoDB: false, destructive: false,
    automatic_postgres_TTL: false, expiry_contract: 'Demo operations enforce expires_at; access counters atomically reset expired windows. Cleanup is explicit and bounded.' };
}
async function initializePostgres18({ apply = false, infrastructure } = {}) {
  if (!apply) return migrationPlan();
  const store = infrastructure || getPostgres18();
  return store.withTransaction(async transaction => {
    // Serialize explicit initialization only. No advisory lock is retained by a
    // pooled connection after commit/rollback.
    await transaction.query('SELECT pg_advisory_xact_lock($1)', [18003101]);
    const existing = await transaction.query('SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS present', [SCHEMA]);
    const appliedVersions = [];
    if (!existing.rows?.[0]?.present) {
      for (const statement of INITIAL_SCHEMA_STATEMENTS) await transaction.query(statement);
      await transaction.query(`INSERT INTO ${SCHEMA}.schema_migrations (version, checksum) VALUES ($1, $2)`, [1, MIGRATION_CHECKSUM]);
      appliedVersions.push(1);
    }
    // An existing namespace without an exact known contract is never adopted
    // or repaired. Verify the previous version before applying forward DDL.
    const previousVersion = await assertSchemaContract(transaction);
    if (previousVersion === 1) {
      for (const statement of AUTH_RATE_LIMIT_STATEMENTS) await transaction.query(statement);
      await transaction.query(`INSERT INTO ${SCHEMA}.schema_migrations (version, checksum) VALUES ($1, $2)`, [2, AUTH_RATE_LIMIT_MIGRATION_CHECKSUM]);
      appliedVersions.push(2);
      await assertSchemaContract(transaction, { requireAuthRateLimits: true });
    }
    return { ...migrationPlan(), mode: 'applied', previous_version_present: !!existing.rows[0].present,
      previous_version: existing.rows[0].present ? previousVersion : 0, applied_versions: appliedVersions, deleted_records: 0 };
  });
}
let singleton;
function postgresRequired(env = process.env) {
  return env.BACKSTAGE_RATE_LIMIT_STORE === 'postgres' || env.BACKSTAGE_DEMO_ENABLED === 'true' && env.BACKSTAGE_DEMO_STORE === 'postgres';
}
function getPostgres18() { return singleton ||= createPostgres18(); }
async function closePostgres18() { const current = singleton; singleton = null; if (current) await current.close(); }

module.exports = { createPostgres18, getPostgres18, closePostgres18, postgresTarget, initializePostgres18, migrationPlan, SCHEMA, MIGRATION_CHECKSUM, INITIAL_SCHEMA_STATEMENTS, COLUMN_CONTRACT, CONSTRAINT_CONTRACT, INDEX_CONTRACT,
  AUTH_RATE_LIMIT_STATEMENTS, AUTH_RATE_LIMIT_MIGRATION_CHECKSUM, AUTH_RATE_LIMIT_COLUMN_CONTRACT, AUTH_RATE_LIMIT_CONSTRAINT_CONTRACT, AUTH_RATE_LIMIT_INDEX_CONTRACT, schemaContracts, postgresRequired };
