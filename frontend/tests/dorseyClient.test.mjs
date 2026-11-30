import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash, webcrypto } from 'node:crypto';
import { canonicalDorsey, createDorseyScope, dorseyCacheKey } from '../src/lib/dorseyScope.mjs';
import { validateDorseyManifest, verifyDorseyManifest } from '../src/lib/dorseyRegistry.mjs';
import { createDorseyClient } from '../src/lib/dorseyClient.mjs';
import { createDorseyPreloader } from '../src/lib/dorseyPreload.mjs';
const require = createRequire(import.meta.url), { composeWorld } = require('../../backend/domain/dorseyComposer.js'), { getTask } = require('../../backend/infrastructure/dorseyCatalog.js');
const tick = () => new Promise(resolve => setImmediate(resolve));
function result({ context = { kind: 'personal', id: '1' }, task = 'read-feed', pinned = [], budgets, entry } = {}) {
  const resources = { self: { kind: 'identity', id: '1' }, map: { kind: 'map', id: 'base' }, ...(context.kind !== 'project' ? { feed: { kind: 'feed', id: context.id } } : {}), ...(context.kind === 'organization' ? { projects: { kind: 'project', id: 'collection' }, assets: { kind: 'asset', id: 'collection' }, comparison: { kind: 'comparison', id: 'collection' }, organization: { kind: 'organization', id: context.id } } : {}) };
  const manifest = composeWorld({ identity: { user_id: 1 }, context, task: getTask(task), intent: { tasks: [task], ...(entry ? { entry } : {}) }, preferences: { pinned }, budgets, resourceBindings: resources, versions: { policy: 'test-native-composer-1' }, authorize: () => true });
  return { manifest, spec: { context, task }, scope_key: createHash('sha256').update(canonicalDorsey({ context, versions: manifest.versions })).digest('hex'), lifecycle: { state: 'AUSENTE', revision: 0, persisted: false } };
}
function resign(manifest) { const { id, world_id, integrity, ...body } = manifest, digest = createHash('sha256').update(canonicalDorsey(body)).digest('hex'); manifest.id = manifest.world_id = 'dorsey_' + digest; manifest.integrity = { algorithm: 'SHA-256', sha256: digest }; return manifest; }

test('Dorsey renderer contract consumes real backend manifests, verifies SHA, and rejects executable registrations even when resigned', async () => {
  const native = result(); assert.equal(validateDorseyManifest(native.manifest), native.manifest); await verifyDorseyManifest(native.manifest, webcrypto);
  const changed = structuredClone(native.manifest); changed.explanations.push('Tampered fixture'); await assert.rejects(verifyDorseyManifest(changed, webcrypto), { code: 'DORSEY_MANIFEST_INVALID' });
  for (const mutate of [m => { m.components[0].component = m.components[0].componentId = 'unknown-component'; }, m => { m.components[0].actions[0].url = 'https://untrusted.invalid'; }, m => { m.components[0].service_refs[0].id = 'free.query'; }, m => { m.components[0].actions[0].resourceKey = 'other-organization'; }, m => { m.components[0].resource_refs[0].key = 'other-organization'; }, m => { m.load_plan.preload_can_activate = true; }, m => { m.selection.variables['feed.read'].e = 0; }, m => { m.load_plan.usage.total.memory_mb = 100000; }]) {
    const invalid = structuredClone(native.manifest); mutate(invalid); resign(invalid); assert.throws(() => validateDorseyManifest(invalid), { code: 'DORSEY_MANIFEST_INVALID' });
  }
});

test('private cache ownership includes identity, context, resource, parameters and authorization versions', () => {
  const base = { userId: 1, context: { kind: 'organization', id: '10' }, resource: { kind: 'project', id: '100' }, parameters: { status: 'draft', page: 1 }, versions: { membership: 2, grants: 'fixture-version' } };
  const key = dorseyCacheKey(base); assert.equal(key, dorseyCacheKey({ ...base, parameters: { page: 1, status: 'draft' } }));
  for (const change of [{ userId: 2 }, { context: { kind: 'project', id: '100' } }, { resource: { kind: 'project', id: '101' } }, { parameters: { page: 2 } }, { versions: { membership: 3 } }]) assert.notEqual(key, dorseyCacheKey({ ...base, ...change }));
  const scope = createDorseyScope(); scope.enter(base); const snapshot = scope.capture(), pending = new AbortController(); scope.attach(pending); scope.enter({ ...base, context: { kind: 'personal', id: '1' } }); assert(pending.signal.aborted); assert.throws(() => scope.assertCurrent(snapshot), { code: 'DORSEY_CONTEXT_CHANGED' });
});

test('stateless preparation never activates and deliberate activation is the only client command opening a world', async () => {
  const calls = [], prepared = result(), scope = createDorseyScope();
  const client = createDorseyClient({ userId: 1, scope, cryptoImpl: webcrypto, request: async (path, options) => { calls.push({ path, method: options.method, body: JSON.parse(options.body || '{}') }); return Response.json(path.endsWith('/activate') ? { ...prepared, lifecycle: { state: 'ACTIVO', revision: 1, persisted: true } } : prepared); } });
  const plan = await client.prepare(prepared.spec); assert.deepEqual(calls.map(call => call.path), ['/dorsey/prepare']);
  await assert.rejects(client.activate(plan, { intention: 'prediction' }), { code: 'DORSEY_INTENTION_REQUIRED' }); assert.equal(calls.length, 1);
  const active = await client.activate(plan, { intention: 'open_context', commandKey: 'explicit_navigation_1' }); assert.equal(active.lifecycle.state, 'ACTIVO'); assert.equal(calls[1].body.intention, 'open_context'); assert(!Object.hasOwn(calls[1].body, 'role')); client.dispose();
});

test('late private responses are discarded across contexts and a later explicit task wins over an older pending resolution', async () => {
  const pending = [], scope = createDorseyScope(), client = createDorseyClient({ userId: 1, scope, cryptoImpl: webcrypto, request: (path, options) => new Promise(resolve => pending.push({ path, options, resolve })) });
  client.setContext({ kind: 'personal', id: '1' });
  const first = client.project(100); const failed = assert.rejects(first, { code: 'DORSEY_CONTEXT_CHANGED' }); client.setContext({ kind: 'organization', id: '10' }); assert(pending[0].options.signal.aborted); pending[0].resolve(Response.json({ data: { project_name: 'Old private fixture' } })); await failed;
  const oldTask = client.resolve({ context: { kind: 'organization', id: '10' }, task: 'profile' }), oldFailed = assert.rejects(oldTask);
  const newest = client.resolve({ context: { kind: 'organization', id: '10' }, task: 'read-feed' });
  pending[1].resolve(Response.json(result({ context: { kind: 'organization', id: '10' }, task: 'profile' }))); await oldFailed;
  pending[2].resolve(Response.json(result({ context: { kind: 'organization', id: '10' }, task: 'read-feed' }))); assert.equal((await newest).manifest.task.id, 'read-feed'); client.dispose();
});

test('a different task in the same context cancels private responses belonging to the previous specification', async () => {
  const native = result(), scope = createDorseyScope(); let finish;
  const client = createDorseyClient({ userId: 1, scope, cryptoImpl: webcrypto, request: (path, options) => path === '/dorsey/prepare' ? Promise.resolve(Response.json(result({ task: JSON.parse(options.body).task }))) : new Promise(resolve => { finish = resolve; }) });
  await client.prepare(native.spec);
  const previous = client.project(100), rejected = assert.rejects(previous, { code: 'DORSEY_CONTEXT_CHANGED' });
  await client.prepare({ ...native.spec, task: 'profile' });
  finish(Response.json({ private: 'previous-task' })); await rejected; client.dispose();
});

test('public geography uses only the three registered contextual searches and rejects a result that arrives after navigation', async () => {
  const context = { kind: 'personal', id: '1' }, pending = [], scope = createDorseyScope();
  const client = createDorseyClient({ userId: 1, scope, request: (path, options) => new Promise(resolve => pending.push({ path, options, body: JSON.parse(options.body), resolve })) }); client.setContext(context);
  await assert.rejects(client.publicGeography(context, 'surface', {}), { code: 'DORSEY_ENDPOINT_INVALID' }); assert.equal(pending.length, 0);
  const search = client.publicGeography(context, 'geocode', { q: 'Quibdó', limit: '5' });
  assert.equal(pending[0].path, '/dorsey/geography/geocode'); assert.deepEqual(pending[0].body, { context, query: { q: 'Quibdó', limit: '5' } }); assert.equal(pending[0].options.method, 'POST');
  const rejected = assert.rejects(search, { code: 'DORSEY_CONTEXT_CHANGED' }); client.setContext({ kind: 'project', id: '501' }); assert(pending[0].options.signal.aborted); pending[0].resolve(Response.json({ results: [] })); await rejected; client.dispose();
});

test('server revocation invalidates the active scope but a CAS save conflict preserves the caller draft and remains recoverable', async () => {
  let status = 409, invalidations = 0; const scope = createDorseyScope(), client = createDorseyClient({ userId: 1, scope, onInvalidate: () => invalidations++, request: async () => Response.json({ error: 'Controlled conflict or revocation fixture' }, { status }) });
  client.setContext({ kind: 'personal', id: '1' }); const draft = { drafts: { feed: 'Controlled private draft' } }, world = result().manifest.world_id;
  await assert.rejects(client.save(world, { revision: 1, command_key: 'save_conflict_fixture_1', state: draft }), error => error.status === 409 && error.recoverable); assert.equal(invalidations, 0); assert.equal(draft.drafts.feed, 'Controlled private draft');
  status = 503; await assert.rejects(client.suspend(world, { revision: 1, command_key: 'save_unavailable_fixture_1', state: draft }), error => error.status === 503 && error.recoverable); assert.equal(invalidations, 0); assert.equal(draft.drafts.feed, 'Controlled private draft');
  status = 403; await assert.rejects(client.getWorld(world), error => error.status === 403); assert.equal(invalidations, 1); assert.equal(scope.key, null); client.dispose();
});

test('per-world mutation calls are serialized without rewriting stale caller revisions', async () => {
  const native = result(), pending = [], scope = createDorseyScope();
  const client = createDorseyClient({ userId: 1, scope, cryptoImpl: webcrypto, request: (path, options) => path === '/dorsey/prepare' ? Promise.resolve(Response.json(native)) : new Promise(resolve => pending.push({ path, body: JSON.parse(options.body), resolve })) }); await client.prepare(native.spec);
  const first = client.save(native.manifest.world_id, { revision: 1, command_key: 'queued_first_save_1', state: {} });
  const second = client.save(native.manifest.world_id, { revision: 2, command_key: 'queued_second_save_1', state: {} }); await tick(); assert.equal(pending.length, 1);
  pending[0].resolve(Response.json({ ...native, lifecycle: { state: 'ACTIVO', revision: 2, persisted: true } })); await first; await tick(); assert.equal(pending.length, 2); assert.equal(pending[1].body.revision, 2);
  pending[1].resolve(Response.json({ ...native, lifecycle: { state: 'ACTIVO', revision: 3, persisted: true } })); assert.equal((await second).lifecycle.revision, 3); client.dispose();
});

test('queued mutations from an old context are cancelled before transport after navigation', async () => {
  const native = result(), pending = [], scope = createDorseyScope();
  const client = createDorseyClient({ userId: 1, scope, cryptoImpl: webcrypto, request: (path, options) => path === '/dorsey/prepare' ? Promise.resolve(Response.json(native)) : new Promise(resolve => pending.push({ path, body: JSON.parse(options.body), resolve })) });
  await client.prepare(native.spec);
  const first = client.save(native.manifest.world_id, { revision: 1, command_key: 'queued_old_context_1', state: {} });
  const second = client.save(native.manifest.world_id, { revision: 2, command_key: 'queued_old_context_2', state: {} });
  const rejected = [assert.rejects(first, { code: 'DORSEY_CONTEXT_CHANGED' }), assert.rejects(second, { code: 'DORSEY_CONTEXT_CHANGED' })];
  await tick(); assert.equal(pending.length, 1);
  client.setContext({ kind: 'project', id: '20' });
  pending[0].resolve(Response.json(native)); await Promise.all(rejected); await tick();
  assert.equal(pending.length, 1); assert.equal(client.getContext().id, '20'); client.dispose();
});

test('static preloading enforces resource plans, concurrency, cancellation and explicit user priority without any business transport', async () => {
  const manifest = result({ context: { kind: 'organization', id: '10' }, task: 'read-feed', pinned: ['account.read', 'explorer.read', 'projects.read', 'assets.read', 'comparison.read', 'organization.read'] }).manifest;
  const jobs = [], loader = createDorseyPreloader({ connection: () => ({ effectiveType: '4g' }), loadComponent: (component, options) => new Promise(resolve => jobs.push({ component, options, resolve })) });
  const planned = loader.schedule(manifest); await tick(); assert.equal(jobs.length, Math.min(manifest.load_plan.preload_concurrency, manifest.load_plan.preload.length)); assert(jobs.every(job => job.options.speculative === true)); assert(loader.status().active <= manifest.load_plan.preload_concurrency);
  const explicit = loader.prioritize('feed', manifest); assert(jobs.every(job => job.options.signal.aborted)); for (const job of [...jobs]) job.resolve({ fixture_static_module: true }); await tick(); await tick();
  const urgent = jobs.at(-1); assert.equal(urgent.component, 'feed'); assert.equal(urgent.options.speculative, false); urgent.resolve({ fixture_static_module: true }); assert.equal((await explicit).status, 'loaded'); assert((await planned).every(item => item.status === 'cancelled'));
  await assert.rejects(loader.prioritize('assets', manifest), { code: 'DORSEY_COMPONENT_NOT_MATERIALIZED' });
  assert.equal(loader.status().transfer_cancellation_guaranteed, false); loader.cancel();
});

test('data-saving connections and zero speculative concurrency disable preloading without disabling deliberate navigation', async () => {
  const manifest = result({ pinned: ['account.read', 'explorer.read'] }).manifest;
  for (const connection of [{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }]) { let loads = 0; const loader = createDorseyPreloader({ connection: () => connection, loadComponent: async () => { loads++; return {}; } }); assert.deepEqual(await loader.schedule(manifest), []); assert.equal(loads, 0); const requested = await loader.prioritize('feed', manifest); assert.equal(requested.status, 'loaded'); assert.equal(loads, 1); loader.cancel(); }
});
