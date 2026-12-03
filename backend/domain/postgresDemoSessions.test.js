const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');
const { initializePostgres18 } = require('../infrastructure/postgres18');
const { createDemoSessionsRepository } = require('../repositories/demoSessions.repository');
const { createDemoSessionService, LIFETIME_MS } = require('../services/demoSession.service');

async function fixture(t) {
  // A real, embedded PostgreSQL 18 engine. No remote Neon connection, network
  // TLS assertion, multi-connection load claim or Mongo adapter is substituted.
  const engine = new PGlite();
  t.after(() => engine.close());
  const version = Number((await engine.query('SHOW server_version_num')).rows[0].server_version_num);
  assert(version >= 180000 && version < 190000, 'Tests must run on PostgreSQL 18');
  const infrastructure = {
    query: (sql, values = []) => engine.query(sql, values),
    withTransaction: work => engine.transaction(tx => work({ query: (sql, values = []) => tx.query(sql, values) }))
  };
  await initializePostgres18({ apply: true, infrastructure });
  let time = Date.UTC(2026, 11, 2, 12);
  const env = { NODE_ENV: 'test', BACKSTAGE_DEMO_STORE: 'postgres', HEBRA_ACTIVE_KEY_ID: 'isolated_pg18', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ isolated_pg18: crypto.randomBytes(32).toString('base64') }) };
  const repository = () => createDemoSessionsRepository({ env, infrastructure, now: () => time });
  const service = () => createDemoSessionService({ repository: repository(), env, now: () => time, normalizeScenario: async input => structuredClone(input) });
  return { engine, infrastructure, repository, service, advance: ms => { time += ms; } };
}
const scenario = name => ({ selection: { name, geometry: { type: 'Point', coordinates: [-75.57, 6.24] } }, properties: [] });

test('[demo/PostgreSQL18 embedded] native sessions encrypt persisted scenarios, isolate visitors and recover through a fresh service instance', async t => {
  const f = await fixture(t), service = f.service();
  const first = await service.create('synthetic-first-address'), second = await service.create('synthetic-second-address');
  assert.equal(first.storage, 'postgresql18-expiring-encrypted');
  assert.equal(first.persistent_across_restart, true);
  const saved = await service.save(first.session_token, { revision: 0, scenario: scenario('Confidential synthetic scenario') });
  const raw = JSON.stringify((await f.engine.query('SELECT * FROM backstage_pg18.demo_sessions')).rows);
  assert(!raw.includes(first.session_token));
  assert(!raw.includes('Confidential synthetic scenario'));
  assert(!raw.includes('-75.57'));
  assert.deepEqual(await f.service().read(first.session_token), saved);
  assert.deepEqual((await service.read(second.session_token)).scenario, { selection: null, properties: [] });
  await assert.rejects(service.read(crypto.randomBytes(32).toString('base64url')), { statusCode: 401 });
  const reset = await service.reset(first.session_token);
  await assert.rejects(service.read(first.session_token), { statusCode: 401 });
  assert.deepEqual(reset.scenario, { selection: null, properties: [] });
  assert.deepEqual((await service.read(second.session_token)).scenario, { selection: null, properties: [] });
});

test('[demo/PostgreSQL18 embedded] CAS allows one competing edit; failed token rotation rolls back without losing either visitor', async t => {
  const f = await fixture(t), service = f.service();
  const first = await service.create('synthetic-cas-first'), second = await service.create('synthetic-cas-second');
  const edits = await Promise.allSettled([
    service.save(first.session_token, { revision: 0, scenario: scenario('Edit A') }),
    service.save(first.session_token, { revision: 0, scenario: scenario('Edit B') })
  ]);
  assert.equal(edits.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(edits.find(result => result.status === 'rejected').reason.statusCode, 409);
  const hash = token => crypto.createHash('sha256').update(token).digest('hex');
  const secondRow = await f.repository().read(hash(second.session_token));
  await assert.rejects(f.repository().rotate(hash(first.session_token), secondRow), { statusCode: 503 });
  assert.equal((await service.read(first.session_token)).revision, 1);
  assert.equal((await service.read(second.session_token)).revision, 0);
  assert.equal((await f.engine.query('SELECT count(*)::integer AS count FROM backstage_pg18.demo_sessions')).rows[0].count, 2);
});

test('[demo/PostgreSQL18 embedded] expiry is enforced without cleanup, cleanup stays in demo tables and quotas persist across service instances', async t => {
  const f = await fixture(t), service = f.service();
  await f.engine.exec('CREATE TABLE public.unrelated_operational_data (id integer PRIMARY KEY); INSERT INTO public.unrelated_operational_data VALUES (7)');
  const first = await service.create('synthetic-expiry');
  const one = f.repository(), two = f.repository();
  await one.consume('synthetic-limited-scope', 'analysis', 1);
  await assert.rejects(two.consume('synthetic-limited-scope', 'analysis', 1), { statusCode: 429 });
  f.advance(LIFETIME_MS + 1);
  await assert.rejects(service.read(first.session_token), { statusCode: 401 });
  const key = crypto.createHash('sha256').update(first.session_token).digest('hex');
  assert.equal((await f.engine.query('SELECT count(*)::integer AS count FROM backstage_pg18.demo_sessions WHERE session_hash = $1', [key])).rows[0].count, 1);
  await service.create('synthetic-after-expiry');
  assert.equal((await f.engine.query('SELECT count(*)::integer AS count FROM backstage_pg18.demo_sessions WHERE session_hash = $1', [key])).rows[0].count, 0);
  assert.deepEqual((await f.engine.query('SELECT * FROM public.unrelated_operational_data')).rows, [{ id: 7 }]);
});

test('[demo/PostgreSQL18 embedded] initialization is explicit and repeatable; tampered ciphertext fails and outages never select RAM', async t => {
  const f = await fixture(t);
  assert.equal((await initializePostgres18({ apply: true, infrastructure: f.infrastructure })).previous_version_present, true);
  const service = f.service(), session = await service.create('synthetic-integrity');
  const hash = crypto.createHash('sha256').update(session.session_token).digest('hex');
  await f.engine.query('UPDATE backstage_pg18.demo_sessions SET commitment = $2 WHERE session_hash = $1', [hash, '0'.repeat(64)]);
  await assert.rejects(service.read(session.session_token), { statusCode: 409 });
  const broken = createDemoSessionsRepository({ env: { BACKSTAGE_DEMO_STORE: 'postgres' }, infrastructure: { query: async () => { throw Error('private URI and password diagnostic'); } } });
  await assert.rejects(broken.read(hash), error => error.statusCode === 503 && !error.message.includes('private URI'));
  assert.equal(broken.mode, 'postgres');
  const before = (await f.engine.query('SELECT checksum FROM backstage_pg18.schema_migrations')).rows;
  const plan = await initializePostgres18();
  assert.equal(plan.mode, 'plan');
  assert.deepEqual((await f.engine.query('SELECT checksum FROM backstage_pg18.schema_migrations')).rows, before);
});

test('[demo/PostgreSQL18 embedded] admission rejects the 1001st active scenario and prunes at most one batch of expired rate buckets', async t => {
  const f = await fixture(t), service = f.service();
  await service.create('synthetic-quota-seed');
  const seed = (await f.engine.query('SELECT * FROM backstage_pg18.demo_sessions LIMIT 1')).rows[0];
  await f.engine.query(`INSERT INTO backstage_pg18.demo_sessions
    (session_hash, revision, created_at, updated_at, expires_at, envelope, commitment)
    SELECT lpad(to_hex(n), 64, '0'), 0, $1, $1, $2, $3::jsonb, $4 FROM generate_series(1, 999) AS n`,
    [seed.created_at, seed.expires_at, JSON.stringify(seed.envelope), seed.commitment]);
  await assert.rejects(service.create('synthetic-over-capacity'), { statusCode: 429 });
  assert.equal((await f.engine.query('SELECT count(*)::integer AS count FROM backstage_pg18.demo_sessions')).rows[0].count, 1000);
  await f.engine.query(`INSERT INTO backstage_pg18.demo_rate_limits (rate_key, count, expires_at)
    SELECT 'synthetic-expired-' || n, 1, $1 FROM generate_series(1, 1500) AS n`, [seed.created_at]);
  f.advance(LIFETIME_MS + 1);
  await service.create('synthetic-after-cleanup');
  const remaining = await f.engine.query("SELECT count(*)::integer AS count FROM backstage_pg18.demo_rate_limits WHERE rate_key LIKE 'synthetic-expired-%'");
  assert.equal(remaining.rows[0].count, 500);
});
