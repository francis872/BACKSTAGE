const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

test('the real regression runner prevents a child test from inheriting PostgreSQL or Atlas credentials and target references', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'backstage-pg-test-isolation-'));
  const file = path.join(directory, 'isolated.test.cjs');
  t.after(() => { fs.unlinkSync(file); fs.rmdirSync(directory); });
  fs.writeFileSync(file, `const test=require('node:test'),assert=require('node:assert/strict');test('isolated child',()=>{for(const key of ['MONGODB_URI','DATABASE_URL','BACKSTAGE_RATE_LIMIT_STORE','BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256','BACKSTAGE_POSTGRES_PRODUCTION_TARGET_SHA256'])assert.equal(process.env[key],'');});`);
  const env = { ...process.env };
  for (const key of ['MONGODB_URI', 'DATABASE_URL', 'BACKSTAGE_RATE_LIMIT_STORE', 'BACKSTAGE_POSTGRES_STAGING_TARGET_SHA256', 'BACKSTAGE_POSTGRES_PRODUCTION_TARGET_SHA256']) env[key] = 'synthetic-inheritance-marker';
  const child = spawnSync(process.execPath, [path.resolve(__dirname, '../scripts/run-regression.js'), file], { env, encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.equal(child.status, 0, 'The child runner must scrub database settings before executing tests');
  assert(!child.stdout.includes('synthetic-inheritance-marker'));
});

test('the PostgreSQL read-only verifier sanitizes invalid connection settings without creating a resource', () => {
  const child = spawnSync(process.execPath, [path.resolve(__dirname, '../scripts/verify-postgres18.js')], {
    env: { ...process.env, BACKSTAGE_RUNTIME_ENV: 'staging', BACKSTAGE_RATE_LIMIT_STORE: 'postgres', DATABASE_URL: 'synthetic-private-invalid-connection' },
    encoding: 'utf8', windowsHide: true, timeout: 15000
  });
  assert.equal(child.status, 1);
  const result = JSON.parse(child.stderr);
  assert.equal(result.code, 'POSTGRES_CONFIGURATION_INVALID');
  assert.equal(result.mode, 'read_only'); assert.equal(result.data_mutations, 0);
  assert(!JSON.stringify(result).includes('synthetic-private'));
});
