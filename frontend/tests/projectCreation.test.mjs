import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const moduleUrl = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const authUrl = moduleUrl(fs.readFileSync(new URL('../src/lib/auth.js', import.meta.url), 'utf8'));
const auth = await import(authUrl);
const apiUrl = moduleUrl(fs.readFileSync(new URL('../src/lib/api.js', import.meta.url), 'utf8')
  .replace("'./auth'", JSON.stringify(authUrl))
  .replace("'./requestTransport.mjs'", JSON.stringify(new URL('../src/lib/requestTransport.mjs', import.meta.url).href))
  .replace("'./dorseyScope.mjs'", JSON.stringify(new URL('../src/lib/dorseyScope.mjs', import.meta.url).href)));
const source = fs.readFileSync(new URL('../src/lib/projectCreation.js', import.meta.url), 'utf8')
  .replace("'./api'", JSON.stringify(apiUrl)).replace("'./auth'", JSON.stringify(authUrl));
let generation = 0;
const load = () => import(moduleUrl(source + `\n// isolated browser reload ${++generation}`));

function setup(t) {
  const previous = { window: globalThis.window, fetch: globalThis.fetch, sessionStorage: globalThis.sessionStorage };
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
  globalThis.window = { localStorage: storage, dispatchEvent() {} };
  globalThis.sessionStorage = { ...storage, setItem: (key, value) => values.set(key, String(value)) };
  auth.setSession('isolated-native-session', { user_id: 71, organization_id: 31 });
  t.after(() => Object.assign(globalThis, previous));
  return values;
}

test('a response lost after project commit reuses its command and reports one acknowledged project', async t => {
  setup(t);
  const { submitProject } = await load();
  const commands = [];
  globalThis.fetch = async (_url, options) => {
    commands.push(options.headers.get('Idempotency-Key'));
    if (commands.length === 1) throw new TypeError('connection lost after commit');
    return Response.json({ analysis_run_id: 19, project_name: 'Synthetic recovery' }, { status: 201 });
  };
  assert.equal((await submitProject({ project_name: 'Synthetic recovery' })).analysis_run_id, 19);
  assert.equal(commands.length, 2);
  assert.equal(commands[0], commands[1]);
});

test('an uncertain save preserves its command across a browser reload without storing project data', async t => {
  const storage = setup(t), commands = [], payload = { project_name: 'Private project name must stay out of storage' };
  globalThis.fetch = async (_url, options) => { commands.push(options.headers.get('Idempotency-Key')); throw new TypeError('offline'); };
  await assert.rejects((await load()).submitProject(payload), { code: 'PROJECT_OUTCOME_UNKNOWN' });
  const pending = [...storage.entries()].filter(([key]) => key.startsWith('backstage:project-request:'));
  assert.equal(pending.length, 1);
  assert(!JSON.stringify(pending).includes(payload.project_name));
  globalThis.fetch = async (_url, options) => { commands.push(options.headers.get('Idempotency-Key')); return Response.json({ analysis_run_id: 19 }); };
  await (await load()).submitProject(payload);
  assert.equal(new Set(commands).size, 1);
  assert.equal([...storage.keys()].filter(key => key.startsWith('backstage:project-request:')).length, 0);
});

test('a save is not retried after the organization changes while its response is in flight', async t => {
  setup(t);
  let calls = 0;
  globalThis.fetch = async () => { calls++; auth.setSession('different-native-session', { user_id: 71, organization_id: 32 }); return Response.json({ analysis_run_id: 19 }); };
  await assert.rejects((await load()).submitProject({ project_name: 'Synthetic context change' }), { code: 'SESSION_CONTEXT_CHANGED' });
  assert.equal(calls, 1);
});
