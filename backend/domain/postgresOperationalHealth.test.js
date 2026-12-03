const test = require('node:test');
const assert = require('node:assert/strict');
const metrics = require('../services/operationalMetrics.service');

test('operational health includes required PostgreSQL independently of the demo and never masks a failed Mongo dependency', async t => {
  const previous = metrics.runtime.supervisor_errors; metrics.runtime.supervisor_errors = 0;
  t.after(() => { metrics.runtime.supervisor_errors = previous; });
  const env = { BACKSTAGE_DEMO_ENABLED: 'false', BACKSTAGE_RATE_LIMIT_STORE: 'postgres' };
  const healthy = async () => ({ status: 'healthy' }), down = async () => ({ status: 'down' });
  const postgresDown = await metrics.health({ env, mongoProbe: healthy, postgresProbe: down });
  assert.equal(postgresDown.status, 'degraded'); assert.equal(postgresDown.components.postgresql.status, 'down');
  const mongoDown = await metrics.health({ env, mongoProbe: down, postgresProbe: healthy });
  assert.equal(mongoDown.status, 'degraded'); assert.equal(mongoDown.components.mongodb.status, 'down');
  assert.equal((await metrics.health({ env, mongoProbe: healthy, postgresProbe: healthy })).status, 'healthy');
  const unused = await metrics.health({ env: {}, mongoProbe: healthy, postgresProbe: () => assert.fail('disabled PostgreSQL must not connect') });
  assert.equal(unused.status, 'healthy'); assert.equal(unused.components.postgresql.status, 'not_configured');
});
