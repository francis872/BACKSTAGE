const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const express = require('express');
const { createRenderListener } = require('../scripts/render-server');
const { createHandler } = require('../api');
const { buildEnvironment, assertNoEnvironmentFiles } = require('../../scripts/render-build.cjs');

test('native hosting preserves API authorization/404, compiled assets and SPA on one origin', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backstage-render-routing-'));
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.writeFileSync(path.join(dir, 'assets', 'application.js'), '/* compiled static asset fixture */');
  const app = express();
  app.use((req, res, next) => req.backstageApiRequest ? next() : require('../middleware/frontendStatic').frontendStatic(dir)(req, res, next));
  app.get('/assets', (req, res) => res.status(401).json({ code: 'AUTH_REQUIRED' }));
  app.get('/health', (req, res) => res.json({ status: 'fixture' }));
  app.get('/query', (req, res) => res.json({ q: req.query.q }));
  app.get(['/dashboard', '/login'], (req, res, next) => req.backstageApiRequest ? next() : res.type('html').send('<!doctype html>SPA fixture'));
  app.use((req, res) => res.status(404).json({ code: 'NOT_FOUND' }));
  const server = http.createServer(createRenderListener({ getApp: () => app, apiHandler: createHandler({ getApp: () => app, environment: () => ({ NODE_ENV: 'test' }) }) }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await new Promise(resolve => server.close(resolve)); fs.unlinkSync(path.join(dir, 'assets', 'application.js')); fs.rmdirSync(path.join(dir, 'assets')); fs.rmdirSync(dir); });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const denied = await fetch(origin + '/api/assets', { redirect: 'manual' });
  assert.equal(denied.status, 401); assert.equal(denied.headers.get('location'), null); assert.equal((await denied.json()).code, 'AUTH_REQUIRED');
  const asset = await fetch(origin + '/assets/application.js'); assert.equal(asset.status, 200); assert.match(await asset.text(), /compiled static/);
  const page = await fetch(origin + '/dashboard'); assert.equal(page.status, 200); assert.match(await page.text(), /SPA fixture/);
  const unknown = await fetch(origin + '/api/not-a-route'); assert.equal(unknown.status, 404); assert.equal((await unknown.json()).code, 'NOT_FOUND');
  const apiSpa = await fetch(origin + '/api/dashboard'); assert.equal(apiSpa.status, 404);
  const boundary = await fetch(origin + '/apiary'); assert.equal(boundary.status, 404);
  const query = await fetch(origin + '/api/query?q=Quibd%C3%B3'); assert.deepEqual(await query.json(), { q: 'Quibdó' });
  assert.equal((await fetch(origin + '/api/health')).status, 200);
});

test('native API requests retain the existing hosted runtime configuration gate', async t => {
  let dispatched = false;
  const server = http.createServer(createRenderListener({ apiHandler: createHandler({ getApp: () => { dispatched = true; throw Error('Must not load the app'); }, environment: () => ({ NODE_ENV: 'production' }), writeFailure: () => {} }) }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/auth/me');
  assert.equal(response.status, 503); assert.equal((await response.json()).code, 'RUNTIME_CONFIGURATION_INVALID'); assert.equal(dispatched, false);
});

test('Render builds exclude hosted credentials and refuse bundled environment files', t => {
  const env = buildEnvironment({ PATH: 'tool-path', SystemRoot: 'system-path', JWT_SECRET: 'must-not-pass', MONGODB_URI: 'must-not-pass', DATABASE_URL: 'must-not-pass', HEBRA_ENCRYPTION_KEYS: 'must-not-pass', VITE_SERVER_SECRET: 'must-not-pass', NODE_OPTIONS: 'must-not-pass', VERCEL: '1' });
  assert.equal(env.PATH, 'tool-path'); assert.equal(env.NODE_ENV, 'production');
  for (const key of ['JWT_SECRET', 'MONGODB_URI', 'DATABASE_URL', 'HEBRA_ENCRYPTION_KEYS', 'VITE_SERVER_SECRET', 'NODE_OPTIONS', 'VERCEL']) assert.equal(Object.hasOwn(env, key), false);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backstage-render-build-'));
  fs.mkdirSync(path.join(dir, 'backend')); fs.mkdirSync(path.join(dir, 'frontend')); fs.writeFileSync(path.join(dir, '.env.example'), '');
  t.after(() => { fs.unlinkSync(path.join(dir, '.env.example')); fs.unlinkSync(path.join(dir, 'frontend', '.env.production')); fs.rmdirSync(path.join(dir, 'backend')); fs.rmdirSync(path.join(dir, 'frontend')); fs.rmdirSync(dir); });
  assert.doesNotThrow(() => assertNoEnvironmentFiles(dir));
  fs.writeFileSync(path.join(dir, 'frontend', '.env.production'), '');
  assert.throws(() => assertNoEnvironmentFiles(dir), /refuses bundled environment/);
});

test('Render readiness fails for enabled PostgreSQL demo before admitting an otherwise healthy primary API', async t => {
  let available = false, primaryChecks = 0;
  const server = http.createServer(createRenderListener({
    env: { BACKSTAGE_DEMO_ENABLED: 'true', BACKSTAGE_DEMO_STORE: 'postgres' },
    verifyPostgres: async () => { if (!available) throw Error('private connection diagnostic'); },
    apiHandler: (req, res) => { primaryChecks++; res.end(JSON.stringify({ status: 'primary-fixture-ok' })); }
  }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const unavailable = await fetch(origin + '/api/health');
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { status: 'unavailable', code: 'POSTGRES_UNAVAILABLE' });
  assert.equal(primaryChecks, 0);
  available = true;
  assert.equal((await fetch(origin + '/api/health')).status, 200);
  assert.equal(primaryChecks, 1);
});

test('Render readiness requires operational PostgreSQL even when the demo is disabled', async t => {
  let checks = 0;
  const server = http.createServer(createRenderListener({
    env: { BACKSTAGE_DEMO_ENABLED: 'false', BACKSTAGE_RATE_LIMIT_STORE: 'postgres' },
    verifyPostgres: async () => { checks++; throw Error('unavailable operational SQL'); },
    apiHandler: () => assert.fail('primary readiness must not hide failed operational SQL')
  }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/health');
  assert.equal(response.status, 503);
  assert.equal(checks, 1);
});
