const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const { validateDorseyPreviewPlan, verifyPackage, requiredFiles, REQUIRED_KEYS, REQUIRED_GATES } = require('../../scripts/dorseyPreviewContract');
const { PROJECTS } = require('../../scripts/stagingContract');
const fresh = () => ({ schema:'dorsey-protected-preview-plan-1', prepared_on:'2026-12-02', target:'preview', runtime_environment:'staging', real_user_data:false, production_changes:false, alias_changes:false, publish_to_github:false, deployment_authorized:false, secret_values_in_plan:false, source:{baseline_commit:'fc0a0b544a5dfeea84c831ed0dc69b465a717405',candidate_commit:null},projects:Object.fromEntries(['api','web'].map(type=>[type,{...PROJECTS[type],target:'preview',protection_required:'vercel_auth_all_deployments',live_metadata_status:'NOT TESTED'}])),environment_keys:structuredClone(REQUIRED_KEYS),packages:{api:null,web:null},criteria:REQUIRED_GATES.map(id=>({id,status:'NOT TESTED',evidence:null})) });
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function metadataFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'backstage-preview-plan-'));
  t.after(() => { const resolved = path.resolve(root); assert.equal(path.dirname(resolved), path.resolve(os.tmpdir())); assert(path.basename(resolved).startsWith('backstage-preview-plan-')); fs.rmSync(resolved, { recursive: true, force: true }); });
  const directory = '.vercel/soi-web-123456789', absolute = path.join(root, directory), files = [];
  const write = (name, content, source = false) => { const target = path.join(absolute, name); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, content); files.push({ path: name, sha256: digest(content) }); if (source) { const origin = path.join(root, name); fs.mkdirSync(path.dirname(origin), { recursive: true }); fs.writeFileSync(origin, content); } };
  for (const name of requiredFiles.web) write(name, '// Declared isolated package-metadata test only: ' + name + '\n', true);
  const dependencies = { react: '18.3.1' };
  write('package.json', JSON.stringify({ scripts: { build: 'vite build frontend --config frontend/vite.config.js' }, dependencies }));
  write('package-lock.json', JSON.stringify({ packages: { '': { dependencies } } }));
  fs.writeFileSync(path.join(root, 'frontend/package.json'), JSON.stringify({ dependencies })); fs.writeFileSync(path.join(root, 'frontend/package-lock.json'), JSON.stringify({ packages: { '': { dependencies } } }));
  write('vercel.json', JSON.stringify({ routes: [{ src: '/api/(.*)', dest: '/frontend/api/index.js' }] }));
  const manifest = () => { const bytes = JSON.stringify({ files }); fs.writeFileSync(path.join(absolute, 'source-manifest.json'), bytes); return { directory, manifest_sha256: digest(bytes) }; };
  const evidence = path.join(root, 'docs/evidence/observed-session.json'); fs.mkdirSync(path.dirname(evidence), { recursive: true }); fs.writeFileSync(evidence, '{}');
  return { root, absolute, files, write, manifest, evidence: { path: 'docs/evidence/observed-session.json', sha256: digest('{}') } };
}
test('[Dorsey Preview/offline] plan keeps candidate blocked when Atlas, human acceptance, source pin or protection are unverified', () => {
  const result = validateDorseyPreviewPlan(fresh());
  assert.equal(result.contract_status, 'PASS'); assert.equal(result.candidate_status, 'BLOCKED'); assert.equal(result.candidate_for_preview, false); assert.equal(result.deployment_authorized, false); assert.equal(result.no_network_or_external_state_access, true);
  for (const id of ['atlas_connection', 'human_physical_mobile', 'preview_protection', 'provider_api_metadata', 'provider_web_metadata', 'candidate_source_commit', 'prepared_web_package']) assert(result.blockers.some(gate => gate.id === id));
});
test('[Dorsey Preview/offline] protected staging scope cannot become production, public, aliased, or a browser-secret manifest', () => {
  const mutations = [plan => { plan.target = 'production'; }, plan => { plan.deployment_authorized = true; }, plan => { plan.alias_changes = true; }, plan => { plan.production_changes = true; }, plan => { plan.real_user_data = true; }, plan => { plan.publish_to_github = true; }, plan => { plan.projects.api.id = 'another_project'; }, plan => { plan.projects.web.protection_required = 'public'; }, plan => { plan.environment_keys.web.push('VITE_BACKEND_PROTECTION_BYPASS'); }, plan => { plan.environment_keys.api = plan.environment_keys.api.filter(key => key !== 'HEBRA_ENCRYPTION_KEYS'); }, plan => { plan.credentials = 'controlled_unexpected_field'; }];
  for (const mutate of mutations) { const plan = fresh(); mutate(plan); assert.throws(() => validateDorseyPreviewPlan(plan), { code: 'DORSEY_PREVIEW_PLAN_INVALID' }); }
});
test('[Dorsey Preview/offline] screenshots or isolated Mongo fixtures cannot satisfy physical-human or live-Atlas gates', t => {
  const f = metadataFixture(t);
  const human = fresh(), mobile = human.criteria.find(gate => gate.id === 'human_physical_mobile'); mobile.status = 'PASS'; mobile.evidence = { ...f.evidence, kind: 'observed_human_session', automated: false, physical_device: false };
  assert.throws(() => validateDorseyPreviewPlan(human, { root: f.root }), { code: 'DORSEY_PREVIEW_PLAN_INVALID' });
  mobile.evidence.physical_device = true; mobile.evidence.automated = true;
  assert.throws(() => validateDorseyPreviewPlan(human, { root: f.root }), { code: 'DORSEY_PREVIEW_PLAN_INVALID' });
  const atlas = fresh(), connection = atlas.criteria.find(gate => gate.id === 'atlas_connection'); connection.status = 'PASS'; connection.evidence = { ...f.evidence, kind: 'isolated_fixture', fixture: true };
  assert.throws(() => validateDorseyPreviewPlan(atlas, { root: f.root }), { code: 'DORSEY_PREVIEW_PLAN_INVALID' });
});
test('[Dorsey Preview/package] current hashed UI, identity invitation, proxy and map sources are retained in a complete unlinked manifest', t => {
  const f = metadataFixture(t); const result = verifyPackage('web', f.manifest(), f.root);
  assert.equal(result.status, 'PASS'); assert.equal(result.unlinked, true); assert.equal(result.files_verified, requiredFiles.web.length + 3);
  const plan = fresh(); plan.packages.web = f.manifest(); assert.equal(validateDorseyPreviewPlan(plan, { root: f.root }).candidate_for_preview, false);
});
test('[Dorsey Preview/package] fixture/harness inclusion, unmanifested env, linked project and stale source bytes are rejected', t => {
  const f = metadataFixture(t);
  f.write('frontend/scripts/explorer-phase2-fixture.mjs', '// controlled non-runtime fixture'); assert.throws(() => verifyPackage('web', f.manifest(), f.root), { code: 'DORSEY_PREVIEW_PLAN_INVALID' });
  f.files.pop(); fs.unlinkSync(path.join(f.absolute, 'frontend/scripts/explorer-phase2-fixture.mjs'));
  fs.writeFileSync(path.join(f.absolute, '.env.local'), 'CONTROLLED_TEST_SENTINEL=true'); assert.throws(() => verifyPackage('web', f.manifest(), f.root), { code: 'DORSEY_PREVIEW_PLAN_INVALID' }); fs.unlinkSync(path.join(f.absolute, '.env.local'));
  fs.mkdirSync(path.join(f.absolute, '.vercel')); fs.writeFileSync(path.join(f.absolute, '.vercel/project.json'), '{}'); assert.throws(() => verifyPackage('web', f.manifest(), f.root), { code: 'DORSEY_PREVIEW_PLAN_INVALID' }); fs.unlinkSync(path.join(f.absolute, '.vercel/project.json')); fs.rmdirSync(path.join(f.absolute, '.vercel'));
  fs.writeFileSync(path.join(f.root, 'frontend/src/App.jsx'), '// changed after packaging'); assert.throws(() => verifyPackage('web', f.manifest(), f.root), { code: 'DORSEY_PREVIEW_PLAN_INVALID' });
});
test('[Dorsey Preview/offline] skipping package verification never promotes a metadata-only plan', () => {
  const result = validateDorseyPreviewPlan(fresh(), { verifyPackages: false });
  assert.equal(result.candidate_for_preview, false); assert(result.blockers.some(gate => gate.id === 'package_integrity_not_executed'));
});

test('[Dorsey Preview/package] changing current transitive lock resolution or noncritical runtime source invalidates an earlier snapshot', t => {
  const f = metadataFixture(t), before = f.manifest(); assert.equal(verifyPackage('web', before, f.root).status, 'PASS');
  const lockFile = path.join(f.root, 'frontend/package-lock.json'), original = fs.readFileSync(lockFile);
  fs.writeFileSync(lockFile, JSON.stringify({ packages: { '': { dependencies: { react: '18.3.1' } }, 'node_modules/runtime-transitive': { version: '2.0.1' } } }));
  assert.throws(() => verifyPackage('web', before, f.root), { code: 'DORSEY_PREVIEW_PLAN_INVALID' }); fs.writeFileSync(lockFile, original);
  f.write('frontend/src/runtime-support.mjs', '// Prior implementation\n', true); const newer = f.manifest(); assert.equal(verifyPackage('web', newer, f.root).status, 'PASS');
  fs.writeFileSync(path.join(f.root, 'frontend/src/runtime-support.mjs'), '// Current patched implementation\n');
  assert.throws(() => verifyPackage('web', newer, f.root), { code: 'DORSEY_PREVIEW_PLAN_INVALID' });
});
test('[Dorsey Preview/CLI] deployment flags and paths outside documentation are rejected before reading private files', () => {
  const { main } = require('../../scripts/verify-dorsey-preview-plan');
  for (const args of [['--apply'], ['--prod'], ['backend/.env'], ['../outside-plan.json'], ['docs/plan.json', 'docs/another.json']]) assert.throws(() => main(args));
});
test('[Dorsey Preview/web preparer] the actual copy script excludes browser harnesses while retaining current UI, proxy and shared sources', t => {
  const f = metadataFixture(t), child = require('node:child_process');
  fs.mkdirSync(path.join(f.root, 'scripts')); fs.copyFileSync(path.resolve(__dirname, '../../scripts/prepare-soi-web-deployment.js'), path.join(f.root, 'scripts/prepare-soi-web-deployment.js'));
  const dependencies = { react: '18.3.1' };
  fs.writeFileSync(path.join(f.root, 'frontend/package.json'), JSON.stringify({ name: 'controlled-packaging-input', dependencies }));
  fs.writeFileSync(path.join(f.root, 'frontend/package-lock.json'), JSON.stringify({ packages: { '': { dependencies } } }));
  fs.mkdirSync(path.join(f.root, 'frontend/scripts')); fs.writeFileSync(path.join(f.root, 'frontend/scripts/explorer-phase2-fixture.mjs'), '// Declared isolated source fixture, never runtime');
  const result = JSON.parse(child.execFileSync(process.execPath, [path.join(f.root, 'scripts/prepare-soi-web-deployment.js'), '--unlinked'], { cwd: f.root, encoding: 'utf8', windowsHide: true, timeout: 10000 }));
  const manifestBytes = fs.readFileSync(path.join(result.directory, 'source-manifest.json')), manifest = JSON.parse(manifestBytes);
  assert(!manifest.files.some(file => file.path.startsWith('frontend/scripts/')));
  for (const expected of ['frontend/src/App.jsx', 'frontend/api/index.js', 'frontend/src/lib/dorseyRegistry.mjs', 'shared/comparison.mjs']) assert(manifest.files.some(file => file.path === expected));
  assert.equal(verifyPackage('web', { directory: path.relative(f.root, result.directory).replaceAll('\\', '/'), manifest_sha256: digest(manifestBytes) }, f.root).status, 'PASS');
});

test('[Dorsey Preview/API preparer] the actual copy script excludes Python suites and retains native API and science runtime', t => {
  const f = metadataFixture(t), child = require('node:child_process');
  const source = (name, content) => { const target = path.join(f.root, name); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, content); };
  source('scripts/prepare-soi-deployment.js', fs.readFileSync(path.resolve(__dirname, '../../scripts/prepare-soi-deployment.js')));
  for (const name of requiredFiles.api) source(name, '// Declared isolated package-metadata input: ' + name + '\n');
  source('backend/index.js', 'module.exports = {}; // Isolated module-load fixture; no database or network.\n');
  const dependencies = { mongodb: '6.18.0' };
  source('backend/package.json', JSON.stringify({ dependencies })); source('backend/package-lock.json', JSON.stringify({ packages: { '': { dependencies } } }));
  source('deployment/science.py', '# Isolated packaging fixture for the existing science entrypoint\n');
  source('deployment/vercel-api.json', JSON.stringify({ routes: [{ dest: '/backend/api/index.js' }] }));
  for (const directory of ['bsie', 'sanitary']) { source(directory + '/requirements.txt', '# Isolated metadata fixture\n'); source(directory + '/engine.py', '# Runtime source retained\n'); source(directory + '/test_engine.py', '# Python test suite excluded\n'); }
  source('bsie/test_temporal.py', '# Python test suite excluded\n'); source('backend/domain/helpers/fixture.js', '// Declared isolated helper must never enter release\n');
  const result = JSON.parse(child.execFileSync(process.execPath, [path.join(f.root, 'scripts/prepare-soi-deployment.js'), '--unlinked'], { cwd: f.root, encoding: 'utf8', windowsHide: true, timeout: 15000 }));
  const manifestBytes = fs.readFileSync(path.join(result.directory, 'source-manifest.json')), manifest = JSON.parse(manifestBytes);
  assert(!manifest.files.some(file => /(?:^|\/)test_[^/]*\.py$|^backend\/domain\/helpers\//.test(file.path)));
  for (const expected of ['backend/api/index.js', 'backend/services/dorseyWorld.service.js', 'bsie/engine.py', 'sanitary/engine.py', 'api/science.py']) assert(manifest.files.some(file => file.path === expected));
  assert.equal(verifyPackage('api', { directory: path.relative(f.root, result.directory).replaceAll('\\', '/'), manifest_sha256: digest(manifestBytes) }, f.root).status, 'PASS');
  const rejected = metadataFixture(t); assert.equal(verifyPackage('web', rejected.manifest(), rejected.root).status, 'PASS');
  rejected.write('bsie/test_engine.py', '# Deliberate invalid inclusion for rejection regression\n');
  assert.throws(() => verifyPackage('web', rejected.manifest(), rejected.root), { code: 'DORSEY_PREVIEW_PLAN_INVALID' });
});
