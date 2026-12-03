const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const express = require('express');
const { PGlite } = require('@electric-sql/pglite');
const postgres = require('../infrastructure/postgres18');
const { createPostgresRateLimiter, consumePostgresBucket } = require('../middleware/postgresRateLimiter');
const { selectRateLimiter } = require('../middleware/rateLimiter');

async function database(t) {
  const engine = new PGlite();
  t.after(() => engine.close());
  const version = Number((await engine.query('SHOW server_version_num')).rows[0].server_version_num);
  assert(version >= 180000 && version < 190000);
  const store = {
    query: (text, values = []) => engine.query(text, values),
    withTransaction: operation => engine.transaction(tx => operation({ query: (text, values = []) => tx.query(text, values) }))
  };
  await postgres.initializePostgres18({ apply: true, infrastructure: store });
  const old = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('base64url');
  t.after(() => { if (old === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = old; });
  return { engine, store };
}
function response() {
  return { headers: {}, statusCode: 200, setHeader(key, value) { this.headers[key] = value; }, status(value) { this.statusCode = value; return this; }, json(body) { this.body = body; return this; } };
}
const request = email => ({ body: { email }, requestId: 'isolated-rate-check', ip: '192.0.2.7' });

test('[PostgreSQL18/access] explicit selection preserves legacy defaults and rejects unsafe or misspelled configurations', () => {
  assert.equal(selectRateLimiter({ env: { BACKSTAGE_RATE_LIMIT_STORE: 'postgres' } }), createPostgresRateLimiter);
  assert.equal(selectRateLimiter({ env: { VERCEL: '1' } }), require('../middleware/atlasRateLimiter').createAtlasRateLimiter);
  assert.equal(selectRateLimiter({ env: {} }), require('../middleware/platformSecurity').createRateLimiter);
  for (const env of [{ BACKSTAGE_RATE_LIMIT_STORE: 'postgress' }, { BACKSTAGE_RATE_LIMIT_STORE: 'memory', NODE_ENV: 'production' }]) assert.throws(() => selectRateLimiter({ env }));
  assert.throws(() => createPostgresRateLimiter({ namespace: 'login', max: 2147483647, windowMs: 1000 }));
  assert.throws(() => createPostgresRateLimiter({ namespace: 'login', max: 10, windowMs: Number.MAX_SAFE_INTEGER }));
});

test('[PostgreSQL18/access real SQL] separate middleware instances share normalized account budgets across addresses without persisting the account', async t => {
  const { engine, store } = await database(t);
  const options = { namespace: 'login', windowMs: 60000, max: 3, getDatabase: () => store };
  const first = createPostgresRateLimiter(options), restarted = createPostgresRateLimiter(options);
  let accepted = 0; const replies = [];
  for (let index = 0; index < 8; index++) {
    const res = response(), req = request(index % 2 ? ' PERSON@example.invalid ' : 'person@example.invalid');
    req.ip = '192.0.2.' + index;
    await (index % 2 ? first : restarted)(req, res, () => { accepted++; }); replies.push(res);
  }
  assert.equal(accepted, 3); assert.equal(replies.filter(res => res.statusCode === 429).length, 5);
  assert.equal(replies[2].headers['RateLimit-Remaining'], '0');
  assert(replies[3].headers['Retry-After']);
  const rows = (await engine.query('SELECT * FROM backstage_pg18.auth_rate_limits')).rows;
  assert.equal(rows.length, 1); assert.equal(rows[0].count, 8);
  const raw = JSON.stringify(rows);
  assert(!raw.includes('person')); assert(!raw.includes('example.invalid')); assert(!raw.includes('192.0.2.'));
});

test('[PostgreSQL18/access real SQL] namespaced actor budgets remain independent and only expired database-clock windows reset', async t => {
  const { engine, store } = await database(t);
  const make = namespace => createPostgresRateLimiter({ namespace, windowMs: 60000, max: 1, subject: req => String(req.organization.organization_id), getDatabase: () => store });
  const read = make('bco_reads'), write = make('bco_commands');
  const run = async (handler, organization) => { const res = response(); await handler({ organization: { organization_id: organization } }, res, () => {}); return res; };
  assert.equal((await run(read, 7)).statusCode, 200);
  assert.equal((await run(read, 8)).statusCode, 200);
  assert.equal((await run(write, 7)).statusCode, 200);
  assert.equal((await run(read, 7)).statusCode, 429);
  await engine.query("UPDATE backstage_pg18.auth_rate_limits SET reset_at = statement_timestamp() - interval '1 second'");
  assert.equal((await run(read, 7)).statusCode, 200);
  const rows = (await engine.query('SELECT * FROM backstage_pg18.auth_rate_limits')).rows;
  assert.equal(rows.length, 1, 'Other expired buckets are removed opportunistically');
  assert.equal(rows[0].count, 1);
});

test('[PostgreSQL18/access real SQL] parallel statements cannot overspend a budget; saturated counters still deny and cleanup stays bounded', async t => {
  const { engine, store } = await database(t);
  const limiter = createPostgresRateLimiter({ namespace: 'login', windowMs: 60000, max: 5, getDatabase: () => store });
  let accepted = 0;
  const replies = await Promise.all(Array.from({ length: 20 }, async () => { const res = response(); await limiter(request('race@example.invalid'), res, () => { accepted++; }); return res; }));
  assert.equal(accepted, 5); assert.equal(replies.filter(res => res.statusCode === 429).length, 15);
  const row = (await engine.query('SELECT * FROM backstage_pg18.auth_rate_limits')).rows[0];
  await engine.query('UPDATE backstage_pg18.auth_rate_limits SET count = 2147483647 WHERE bucket_key = $1', [row.bucket_key]);
  const saturated = response(); await limiter(request('race@example.invalid'), saturated, () => assert.fail('saturated budget cannot pass'));
  assert.equal(saturated.statusCode, 429);
  await engine.query(`INSERT INTO backstage_pg18.auth_rate_limits (bucket_key, count, reset_at)
    SELECT 'auth-rate:expired:' || lpad(to_hex(n), 64, '0'), 1, statement_timestamp() - interval '1 second'
    FROM generate_series(1, 250) AS n`);
  await consumePostgresBucket(store, row.bucket_key, 60000);
  assert.equal((await engine.query("SELECT count(*)::integer AS count FROM backstage_pg18.auth_rate_limits WHERE bucket_key LIKE 'auth-rate:expired:%'")).rows[0].count, 50);
});

test('[PostgreSQL18/access] invalid subjects never touch storage and an outage fails closed without exposing its diagnostic or using RAM', async t => {
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('base64url');
  t.after(() => { if (previous === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previous; });
  let calls = 0;
  const limiter = createPostgresRateLimiter({ namespace: 'login', windowMs: 60000, max: 5, getDatabase: () => { calls++; throw Error('private connection credential'); } });
  const invalid = response(); await limiter(request({ $ne: null }), invalid, () => assert.fail());
  assert.equal(invalid.statusCode, 400); assert.equal(calls, 0);
  const unavailable = response(); await limiter(request('unavailable@example.invalid'), unavailable, () => assert.fail());
  assert.equal(unavailable.statusCode, 503); assert.equal(calls, 1);
  assert(!JSON.stringify(unavailable).includes('private connection'));
});

test('[PostgreSQL18/access SQL fault injection] only definite statement aborts retry; an ambiguous transport failure never repeats a write', async t => {
  const { engine, store } = await database(t);
  let attempts = 0;
  const key = 'auth-rate:login:' + 'a'.repeat(64);
  const retryable = { query: async (sql, values) => { attempts++; if (attempts < 3) throw Object.assign(Error('injected abort'), { sqlState: '40P01' }); return store.query(sql, values); } };
  assert.equal((await consumePostgresBucket(retryable, key, 60000)).count, 1);
  assert.equal(attempts, 3);
  let ambiguousAttempts = 0;
  const other = 'auth-rate:login:' + 'b'.repeat(64);
  const ambiguous = { query: async (sql, values) => { ambiguousAttempts++; await store.query(sql, values); throw Object.assign(Error('injected lost response'), { code: 'ECONNRESET' }); } };
  await assert.rejects(consumePostgresBucket(ambiguous, other, 60000));
  assert.equal(ambiguousAttempts, 1);
  assert.equal((await engine.query('SELECT count FROM backstage_pg18.auth_rate_limits WHERE bucket_key = $1', [other])).rows[0].count, 1);
});

test('[PostgreSQL18/native HTTP] the existing login router uses persistent SQL limits with demo disabled, before rejecting invalid credentials', async t => {
  const { store } = await database(t);
  const previous = Object.fromEntries(['BACKSTAGE_RATE_LIMIT_STORE', 'AUTH_RATE_LIMIT_MAX', 'BACKSTAGE_DEMO_ENABLED'].map(key => [key, process.env[key]]));
  Object.assign(process.env, { BACKSTAGE_RATE_LIMIT_STORE: 'postgres', AUTH_RATE_LIMIT_MAX: '2', BACKSTAGE_DEMO_ENABLED: 'false' });
  const originalProvider = postgres.getPostgres18;
  postgres.getPostgres18 = () => store; // Explicit SQL engine injection, not a remote Neon claim.
  const modulePath = require.resolve('../routes/auth.routes');
  const previousModule = require.cache[modulePath]; delete require.cache[modulePath];
  t.after(() => {
    postgres.getPostgres18 = originalProvider;
    delete require.cache[modulePath]; if (previousModule) require.cache[modulePath] = previousModule;
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  });
  const app = express(); app.use(express.json()); app.use('/auth', require('../routes/auth.routes')); app.use(require('../middleware/errorHandler'));
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const send = () => fetch('http://127.0.0.1:' + server.address().port + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'native-route@example.invalid' }) });
  assert.equal((await send()).status, 400);
  assert.equal((await send()).status, 400);
  const limited = await send(); assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('ratelimit-limit'), '2');
});
