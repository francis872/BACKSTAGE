// Certification-only rehearsal. No deployment, network, Atlas or provider clients.
// Uses the repository's explicitly declared in-memory Mongo test double.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const cp = require('node:child_process'), vm = require('node:vm'), assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../../../../..');
const git = (...args) => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const previous = git('rev-parse', 'fc0a0b5'), candidate = git('rev-parse', '9c0d1a6'), head = git('rev-parse', 'HEAD');
const output = { started_at: new Date().toISOString(), status: 'PENDIENTE', scope: 'offline_local_source_and_declared_adapter_only', dependency_environment: 'existing_current_installation_not_rebuilt_from_previous_lockfile', previous_source: previous, candidate_source: candidate, observed_HEAD: head, checks: [], hosted_rollback_executed: false, independent_process_restart: false, Atlas_accessed: false, provider_accessed: false, business_data_used: false, production_modified: false, deployed: false };
function source(commit, file) { return cp.execFileSync('git', ['show', commit + ':' + file], { cwd: root, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
function check(name, operation) { return Promise.resolve().then(operation).then(evidence => { output.checks.push({ name, status: 'VALIDADO', evidence: evidence || {} }); }); }
function oldModule(file) {
  const filename = path.join(root, file), module = { exports: {} };
  const wrapper = vm.runInThisContext('(function(require,module,exports,__filename,__dirname){' + source(previous, file) + '\n})', { filename: file + '@' + previous });
  wrapper(createRequire(filename), module, module.exports, filename, path.dirname(filename)); return module.exports;
}
async function run() {
  const relative = path.relative(root, fs.realpathSync(__dirname)); assert(relative.startsWith('docs' + path.sep)); assert(!relative.split(path.sep).includes('..'));
  const changes = git('diff', '--name-only', candidate, '--', 'backend', 'frontend', 'shared', 'bsie', 'sanitary', 'deployment').split(/\r?\n/).filter(Boolean);
  const isDeclaredTestInput = name => /^frontend\/(?:scripts|tests)\//.test(name) || /^backend\/domain\/helpers\//.test(name) || /\.test\.[cm]?js$/.test(name) || /(?:^|\/)test_[^/]*\.py$/.test(name);
  const runtimeChanges = changes.filter(name => !isDeclaredTestInput(name)); assert.equal(runtimeChanges.length, 0);
  output.runtime_sources_match_candidate = true; output.test_only_source_changes_outside_release = changes.filter(isDeclaredTestInput);
  for (const name of Object.keys(process.env)) if (/^(?:MONGODB|HEBRA|JWT|BACKSTAGE_ATLAS|SOI_SCIENCE_RPC|DATABASE_URL)/.test(name)) delete process.env[name];
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex'); process.env.JWT_ISSUER = 'isolated-rollback-rehearsal';
  let networkAttempts = 0;
  const denyNetwork = () => { networkAttempts++; throw Error('NETWORK_FORBIDDEN_IN_LOCAL_REHEARSAL'); };
  globalThis.fetch = denyNetwork;
  for (const module of ['node:http', 'node:https']) require(module).request = denyNetwork;
  require('node:net').connect = denyNetwork; require('node:tls').connect = denyNetwork;
  const unchanged = ['backend/repositories/dorseyWorlds.repository.js', 'backend/domain/dorseyState.js', 'backend/services/hebraCipher.service.js', 'backend/services/intelligenceContract.service.js', 'backend/utils/ApiError.js', 'backend/infrastructure/platformMongo.js', 'backend/infrastructure/mongoIndexRegistry.js', 'backend/services/accountSecurity.service.js', 'backend/services/identityMfa.service.js', 'backend/routes/dorsey.routes.js', 'frontend/src/lib/dorseyClient.mjs', 'frontend/api/index.js', 'deployment/vercel-api.json', 'backend/infrastructure/runtimeConfiguration.js', 'scripts/stagingContract.js'];
  await check('unchanged_storage_cipher_schema_indexes_and_transport_sources', () => {
    const files = unchanged.map(file => { const before = source(previous, file), after = source(candidate, file); assert.equal(before, after, file); return { path: file, sha256: digest(after) }; });
    assert.match(source(candidate, 'backend/infrastructure/platformMongo.js'), /const SCHEMA_VERSION = 2;/);
    return { files, schema_version: 2, comparison_only: true, applied_migration: false };
  });
  const { fixture } = require(path.join(root, 'backend/domain/helpers/soiMongoMemoryFixture'));
  const currentFactory = require(path.join(root, 'backend/services/dorseyWorld.service')).createDorseyWorldService;
  const currentAuth = require(path.join(root, 'backend/services/dorseyAuthorization.service')).createDorseyAuthorizationService;
  const previousFactory = oldModule('backend/services/dorseyWorld.service.js').createDorseyWorldService;
  const previousAuth = oldModule('backend/services/dorseyAuthorization.service.js').createDorseyAuthorizationService;
  const f = fixture({ identity_users: [{ user_id: 1, name: 'Synthetic rollback owner', status: 'active' }], identity_memberships: [], identity_organizations: [] });
  const db = f.options.database, infra = { getMongoDatabase: async () => db, withMongoTransaction: work => f.options.transaction((_db, session) => work(db, session)), nextId: f.options.nextId, cleanDocument: value => value };
  const keys = { prior: crypto.randomBytes(32).toString('base64'), current: crypto.randomBytes(32).toString('base64') };
  const currentEnv = { HEBRA_ACTIVE_KEY_ID: 'current', HEBRA_ENCRYPTION_KEYS: JSON.stringify(keys) }, previousEnv = { HEBRA_ACTIVE_KEY_ID: 'prior', HEBRA_ENCRYPTION_KEYS: JSON.stringify(keys) };
  const user = { user_id: 1, session_version: 0, session_id: null }, context = { kind: 'personal', id: '1' }, now = () => Date.now();
  const create = (factory, authorization, env) => factory({ infrastructure: infra, authorization: authorization({ infrastructure: infra, now }), env, now });
  let current = create(currentFactory, currentAuth, currentEnv), world, state;
  await check('candidate_writes_encrypted_suspended_state_in_declared_adapter', async () => {
    const resolution = await current.resolve(user, { context, task: 'read-feed' }); world = resolution.manifest.world_id;
    const active = await current.activate(user, { spec: resolution.spec, world_id: world, revision: 0, command_key: 'rollback_local_open_1', intention: 'open_context' });
    state = { drafts: { feed: { text: 'Synthetic retained rollback draft' } }, map_camera: { center: [0, 0], zoom: 4 }, active_component: 'feed' };
    const saved = await current.save(user, world, { revision: active.lifecycle.revision, command_key: 'rollback_local_save_1', state });
    await current.suspend(user, world, { revision: saved.lifecycle.revision, command_key: 'rollback_local_suspend_1', state });
    assert(!JSON.stringify(f.data().dorsey_worlds).includes('Synthetic retained rollback draft'));
    assert.equal(f.data().dorsey_worlds.length, 1);
    return { encrypted: true, state: 'SUSPENDIDO', persisted_in: 'declared_in_memory_test_double', real_Atlas: false };
  });
  await check('previous_source_recovers_candidate_state_without_data_reset', async () => {
    const prior = create(previousFactory, previousAuth, previousEnv), stored = await prior.getWorld(user, world);
    const recovered = await prior.recover(user, world, { revision: stored.lifecycle.revision, command_key: 'rollback_previous_recover_1', intention: 'request_tool' });
    assert.deepEqual(recovered.saved_state, state); assert.equal(recovered.lifecycle.state, 'RECUPERADO');
    await prior.suspend(user, world, { revision: recovered.lifecycle.revision, command_key: 'rollback_previous_suspend_1' });
    return { source_loaded_from_git: previous, service_instance_replaced: true, same_world_and_state: true, active_key_id: 'prior', schema_or_collection_reset: false };
  });
  await check('candidate_source_restored_and_recovers_previous_written_state', async () => {
    current = create(currentFactory, currentAuth, currentEnv);
    const stored = await current.getWorld(user, world), recovered = await current.recover(user, world, { revision: stored.lifecycle.revision, command_key: 'rollback_candidate_recover_2', intention: 'request_tool' });
    assert.deepEqual(recovered.saved_state, state); assert.equal(recovered.lifecycle.state, 'RECUPERADO'); assert.equal(f.data().dorsey_worlds.length, 1);
    return { source: candidate, current_service_recreated: true, same_world_and_state: true, active_key_id: 'current' };
  });
  await check('historical_key_absence_rejects_and_retained_ring_recovers_without_rewrite', async () => {
    const before = digest(JSON.stringify(f.data().dorsey_worlds));
    const incomplete = create(previousFactory, previousAuth, { HEBRA_ACTIVE_KEY_ID: 'prior', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ prior: keys.prior }) });
    await assert.rejects(incomplete.getWorld(user, world), { statusCode: 503 });
    assert.equal(digest(JSON.stringify(f.data().dorsey_worlds)), before);
    assert.deepEqual((await create(previousFactory, previousAuth, previousEnv).getWorld(user, world)).saved_state, state);
    return { missing_wrapping_key_denied: true, ciphertext_unchanged: true, retained_synthetic_ring_reads: true, hosted_keys_certified: false };
  });
  await check('preferences_cross_source_continuity', async () => {
    const saved = await current.savePreferences(user, { revision: 0, settings: { profiles: [{ id: 'rollback-local', profession: 'Synthetic occupation', needs: ['read-feed'] }], active_profile: 'rollback-local' } });
    const prior = create(previousFactory, previousAuth, previousEnv), read = await prior.getPreferences(user); assert.deepEqual(read, saved);
    return { own_preferences_recovered: true, same_identity: true };
  });
  await check('historical_staging_pair_contract_accepts_recorded_shapes_only', () => {
    const { validatePair } = require(path.join(root, 'scripts/verify-staging-rollback'));
    const recorded = JSON.parse(fs.readFileSync(path.join(root, 'docs/backstage-2.0/evidence/readiness-rollback.json'), 'utf8'));
    validatePair(recorded.previous); validatePair(recorded.accepted);
    const foreign = structuredClone(recorded.previous); foreign.api.project_id = 'not-authorized'; assert.throws(() => validatePair(foreign));
    const production = structuredClone(recorded.previous); production.api.deployment.target = 'production'; assert.throws(() => validatePair(production));
    return { historical_record_date: recorded.started_at, record_format_valid: true, foreign_and_production_rejected: true, deployment_exists_now_verified: false, alias_switched: false };
  });
  await check('local_rehearsal_performed_no_network_or_canonical_business_creation', () => {
    assert.equal(networkAttempts, 0); assert.equal((f.data().analysis_runs || []).length, 0); assert.equal((f.data().soi_assets || []).length, 0); assert.equal((f.data().operational_events || []).length, 0);
    return { network_attempts: networkAttempts, canonical_projects_created: 0, canonical_assets_created: 0, Feed_publications_created: 0, adapter_discarded_with_process: true };
  });
  const historicalFiles = ['docs/integration/2026-10-27/execution/protected-preview-deployment.json', 'docs/integration/2026-10-27/execution/redeploy-2213/deployment.json', 'docs/backstage-2.0/evidence/readiness-rollback.json'];
  const references = historicalFiles.map(file => ({ path: file, sha256: digest(fs.readFileSync(path.join(root, file))) }));
  const currentPackages = JSON.parse(fs.readFileSync(path.join(root, 'docs/dorsey/2026-12-02-certification/evidence/preview-packages.json'), 'utf8'));
  const historicalDeployment = JSON.parse(fs.readFileSync(path.join(root, historicalFiles[1]), 'utf8'));
  const manifestCandidates = [...currentPackages.packages.map(p => ({ kind: 'current_source_snapshot', type: p.type, directory: p.directory, expected_sha256: p.manifest_sha256 })), ...Object.entries(historicalDeployment.projects).map(([type, p]) => ({ kind: 'historical_source_snapshot', type, directory: p.prepared_source, expected_sha256: p.manifest_sha256 }))];
  const inventory = { checked_at: new Date().toISOString(), mode: 'local_artifact_metadata_only', previous_source: previous, candidate_source: candidate, source_refs_available: true, historical_records: references, artifacts: [], deployment_commit_mapping_certified: false, full_previous_build_reproduced: false, hosted_artifacts_downloaded: false };
  for (const item of manifestCandidates) {
    for (const [location, base] of [['isolated_repository', root], ['original_checkout', path.resolve(root, '../../..')]]) {
      const file = path.join(base, item.directory, 'source-manifest.json'), present = fs.existsSync(file);
      let verified = 0, linkingMetadata = false;
      if (present) {
        assert.equal(digest(fs.readFileSync(file)), item.expected_sha256);
        const manifest = JSON.parse(fs.readFileSync(file, 'utf8')), directory = path.dirname(file);
        for (const entry of manifest.files) {
          assert.equal(typeof entry.path, 'string'); assert(!path.isAbsolute(entry.path)); assert(!entry.path.includes('\\'));
          assert(!entry.path.split('/').some(part => part === '..' || part.startsWith('.env') || part === '.git'));
          const target = path.resolve(directory, entry.path), relativeTarget = path.relative(directory, target);
          assert(relativeTarget && !relativeTarget.startsWith('..') && !path.isAbsolute(relativeTarget)); assert(!fs.lstatSync(target).isSymbolicLink());
          assert.equal(digest(fs.readFileSync(target)), entry.sha256); verified++;
          if (entry.path === '.vercel/project.json') linkingMetadata = true;
        }
      }
      inventory.artifacts.push({ ...item, location, kind: item.kind, source_only_not_compiled_build: true, manifest_present: present, manifest_sha256_matches: present ? true : null, full_manifest_payload_hashes_verified: present, files_verified: verified, project_linking_metadata_present: linkingMetadata });
    }
  }
  const compiledIndex = path.join(root, 'frontend/dist/index.html');
  inventory.current_local_web_build = { index_present: fs.existsSync(compiledIndex), index_sha256: fs.existsSync(compiledIndex) ? digest(fs.readFileSync(compiledIndex)) : null, previous_version_build: false, source_attestation_from_provider: false };
  const metadataPath = path.join(__dirname, '../hosted/provider-metadata.json');
  if (fs.existsSync(metadataPath)) {
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    inventory.provider_metadata_reference = { path: path.relative(root, metadataPath).replaceAll('\\', '/'), sha256: digest(fs.readFileSync(metadataPath)), checked_at: metadata.checked_at };
    inventory.existing_deployment_references = Object.fromEntries(['preview_api', 'preview_web'].map(type => [type, metadata.projects[type].deployments.items.slice(0, 2).map(item => ({ id: item.id, url: item.url, ready_state: item.ready_state, target: item.target, git_commit: item.git_commit, API_web_binding_certified: false, candidate_9c0_mapping_certified: false }))]));
  }
  fs.writeFileSync(path.join(__dirname, 'local-inventory.json'), JSON.stringify(inventory, null, 2) + '\n');
  output.status = 'VALIDADO'; output.limitations = ['Local service-source replacement with an explicitly declared adapter; not an executed Vercel rollback.', 'The current dependency installation is reused; this is not a full reconstruction of the previous lockfile environment.', 'Previous code still contains confirmed defects and earlier dependency advisories; compatibility does not make it an approved rollback target.', 'Synthetic ephemeral key retention does not certify hosted key custody or recovery.', 'No Mongo transaction, physical TTL, independent Node restart, backup restoration or provider artifact recovery is certified by this rehearsal.'];
}
run().catch(() => { output.status = 'FALLIDO'; output.failure = { code: 'LOCAL_ROLLBACK_REHEARSAL_FAILED', details_redacted: true }; process.exitCode = 1; }).finally(() => { output.finished_at = new Date().toISOString(); fs.writeFileSync(path.join(__dirname, 'local-rehearsal.json'), JSON.stringify(output, null, 2) + '\n'); console.log(JSON.stringify({ status: output.status, checks: output.checks.length, hosted_rollback_executed: false, Atlas_accessed: false, provider_accessed: false })); });
