// Offline metadata validation only. This module never reads private env/state,
// loads provider clients, connects to Atlas, deploys, or moves an alias.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { PROJECTS } = require('./stagingContract');
const STATES = Object.freeze(['PASS', 'FAIL', 'BLOCKED', 'NOT TESTED']);
const REQUIRED_GATES = Object.freeze(['atlas_connection', 'least_privilege', 'encryption', 'persistence', 'expiry', 'concurrency', 'revocation', 'tenant_isolation', 'security_findings', 'functional_regression', 'human_desktop', 'human_physical_mobile', 'preview_protection', 'preview_environment_isolation', 'rollback_plan']);
const REQUIRED_KEYS = Object.freeze({ api: ['MONGODB_URI', 'MONGODB_DB', 'MONGODB_SPATIAL_DB', 'BACKSTAGE_RUNTIME_ENV', 'BACKSTAGE_STAGING_TARGET_SHA256', 'BACKSTAGE_PRODUCTION_TARGET_SHA256', 'JWT_SECRET', 'HEBRA_ACTIVE_KEY_ID', 'HEBRA_ENCRYPTION_KEYS', 'SOI_SCIENCE_RPC_SECRET'], web: ['BACKEND_URL', 'BACKEND_PROTECTION_BYPASS'] });
const requiredFiles = Object.freeze({
  api: ['backend/api/index.js', 'backend/routes/dorsey.routes.js', 'backend/services/dorseyWorld.service.js', 'backend/services/dorseyAuthorization.service.js', 'backend/repositories/dorseyWorlds.repository.js', 'backend/infrastructure/dorseyCatalog.js', 'backend/infrastructure/dorseyProfiles.json', 'backend/infrastructure/dorseyOpenApi.js', 'backend/middleware/dorseyProjectAccess.js', 'shared/comparison.mjs'],
  web: ['frontend/src/App.jsx', 'frontend/src/components/DorseyWorkspace.jsx', 'frontend/src/components/DorseyWorkspace.css', 'frontend/src/components/InvitationJoin.jsx', 'frontend/src/lib/dorseyClient.mjs', 'frontend/src/lib/dorseyRegistry.mjs', 'frontend/src/lib/dorseyScope.mjs', 'frontend/src/pages/NativeTerritorialExplorer.jsx', 'frontend/api/index.js', 'shared/comparison.mjs'],
});
const inside = (root, file) => { const relative = path.relative(path.resolve(root), path.resolve(file)); return relative !== '' && relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative); };
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
function invalid() { const error = new Error('El plan de Preview requiere revisión del alcance, evidencias y paquete local.'); error.code = 'DORSEY_PREVIEW_PLAN_INVALID'; throw error; }
const keys = (value, allowed) => { if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !allowed.includes(key))) invalid(); };
function forbiddenFile(name) {
  return typeof name !== 'string' || path.isAbsolute(name) || /^[A-Za-z]:/.test(name) || name.includes('\\') || name.split('/').some(part => part === '..' || part === '.git' || part === '.vercel' || part.startsWith('.env')) || /(?:^|\/)tests(?:\/|$)|\.test\.[cm]?js$|(?:^|\/)test_[^/]*\.py$|^backend\/domain\/helpers\/|^frontend\/scripts\//i.test(name);
}
function verifyPackage(type, packageInfo, root) {
  if (!Object.hasOwn(PROJECTS, type) || !packageInfo || typeof packageInfo.directory !== 'string' || !/^\.vercel\/soi-(?:api|web)-\d+$/.test(packageInfo.directory) || !packageInfo.directory.startsWith('.vercel/soi-' + type + '-') || !/^[a-f0-9]{64}$/.test(packageInfo.manifest_sha256 || '')) invalid();
  const directory = path.resolve(root, packageInfo.directory), manifestFile = path.join(directory, 'source-manifest.json');
  if (!inside(root, directory) || !fs.existsSync(manifestFile) || fs.lstatSync(directory).isSymbolicLink() || !inside(fs.realpathSync(root), fs.realpathSync(directory)) || fs.existsSync(path.join(directory, '.vercel', 'project.json')) || fs.existsSync(path.join(directory, '.git'))) invalid();
  const bytes = fs.readFileSync(manifestFile); if (hash(bytes) !== packageInfo.manifest_sha256) invalid();
  const manifest = JSON.parse(bytes.toString('utf8'));
  if (!Array.isArray(manifest.files) || !manifest.files.length || new Set(manifest.files.map(file => file.path)).size !== manifest.files.length) invalid();
  const actualFiles = [];
  function walk(folder) { for (const item of fs.readdirSync(folder, { withFileTypes: true })) { const target = path.join(folder, item.name); if (item.isSymbolicLink()) invalid(); if (item.isDirectory()) walk(target); else if (item.isFile()) actualFiles.push(path.relative(directory, target).replaceAll('\\', '/')); } }
  walk(directory);
  if (actualFiles.length !== manifest.files.length + 1 || actualFiles.some(file => file !== 'source-manifest.json' && !manifest.files.some(entry => entry.path === file))) invalid();
  for (const file of manifest.files) {
    if (forbiddenFile(file.path) || !/^[a-f0-9]{64}$/.test(file.sha256 || '')) invalid();
    const target = path.resolve(directory, file.path);
    if (!inside(directory, target) || !fs.existsSync(target) || fs.lstatSync(target).isSymbolicLink() || hash(fs.readFileSync(target)) !== file.sha256) invalid();
    const source = /^(?:backend|frontend|shared|bsie|sanitary)\//.test(file.path) ? file.path : file.path === 'package-lock.json' ? (type === 'api' ? 'backend' : 'frontend') + '/package-lock.json' : type === 'api' && file.path === 'api/science.py' ? 'deployment/science.py' : type === 'api' && file.path === 'vercel.json' ? 'deployment/vercel-api.json' : null;
    if (source && (!fs.existsSync(path.join(root, source)) || hash(fs.readFileSync(path.join(root, source))) !== file.sha256)) invalid();
  }
  for (const expected of requiredFiles[type]) if (!manifest.files.some(file => file.path === expected) || !fs.existsSync(path.join(root, expected)) || hash(fs.readFileSync(path.join(root, expected))) !== hash(fs.readFileSync(path.join(directory, expected)))) invalid();
  const release = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(directory, 'package-lock.json'), 'utf8'));
  if (JSON.stringify(Object.entries(release.dependencies || {}).sort()) !== JSON.stringify(Object.entries(lock.packages?.['']?.dependencies || {}).sort())) invalid();
  const current = JSON.parse(fs.readFileSync(path.join(root, type === 'api' ? 'backend/package.json' : 'frontend/package.json'), 'utf8'));
  for (const field of type === 'api' ? ['dependencies', 'overrides'] : ['dependencies', 'devDependencies', 'overrides']) if (JSON.stringify(release[field] || {}) !== JSON.stringify(current[field] || {})) invalid();
  const config = JSON.parse(fs.readFileSync(path.join(directory, 'vercel.json'), 'utf8'));
  if (type === 'web') {
    if (release.scripts?.build !== 'vite build frontend --config frontend/vite.config.js' || !config.routes?.some(route => route.src === '/api/(.*)' && route.dest === '/frontend/api/index.js')) invalid();
  } else if (release.dependencies?.pg || !release.dependencies?.mongodb || release.scripts?.['vercel-build'] !== 'node backend/scripts/initialize-soi-mongo.js' || !config.routes?.some(route => route.dest === '/backend/api/index.js')) invalid();
  return { type, status: 'PASS', files_verified: manifest.files.length, manifest_sha256: packageInfo.manifest_sha256, unlinked: true, private_env_and_test_harnesses_excluded: true };
}
function validateDorseyPreviewPlan(plan, { root = path.resolve(__dirname, '..'), verifyPackages = true } = {}) {
  keys(plan, ['schema','prepared_on','target','runtime_environment','real_user_data','production_changes','alias_changes','publish_to_github','deployment_authorized','secret_values_in_plan','source','projects','environment_keys','packages','criteria']);
  if (plan?.schema !== 'dorsey-protected-preview-plan-1' || plan.target !== 'preview' || plan.runtime_environment !== 'staging' || plan.real_user_data !== false || plan.production_changes !== false || plan.alias_changes !== false || plan.publish_to_github !== false || plan.deployment_authorized !== false || plan.secret_values_in_plan !== false) invalid();
  keys(plan.source, ['baseline_commit','candidate_commit']); keys(plan.projects, ['api','web']); keys(plan.environment_keys, ['api','web']); keys(plan.packages, ['api','web']);
  if (!/^[a-f0-9]{40}$/.test(plan.source?.baseline_commit || '') || plan.source.candidate_commit !== null && !/^[a-f0-9]{40}$/.test(plan.source.candidate_commit || '')) invalid();
  for (const type of ['api', 'web']) {
    const project = plan.projects?.[type];
    keys(project, ['id','name','target','protection_required','live_metadata_status']);
    if (project?.id !== PROJECTS[type].id || project.name !== PROJECTS[type].name || project.target !== 'preview' || project.protection_required !== 'vercel_auth_all_deployments' || !STATES.includes(project.live_metadata_status)) invalid();
    const envKeys = plan.environment_keys?.[type];
    if (!Array.isArray(envKeys) || new Set(envKeys).size !== envKeys.length || envKeys.some(key => typeof key !== 'string' || !/^[A-Z][A-Z0-9_]*$/.test(key) || key.startsWith('VITE_')) || REQUIRED_KEYS[type].some(key => !envKeys.includes(key))) invalid();
  }
  if (!Array.isArray(plan.criteria) || plan.criteria.length !== REQUIRED_GATES.length || new Set(plan.criteria.map(gate => gate.id)).size !== REQUIRED_GATES.length) invalid();
  for (const gate of plan.criteria) {
    keys(gate, ['id','status','evidence']);
    if (!REQUIRED_GATES.includes(gate.id) || !STATES.includes(gate.status)) invalid();
    if (gate.status === 'PASS' && (!gate.evidence || typeof gate.evidence.path !== 'string' || !/^[a-f0-9]{64}$/.test(gate.evidence.sha256 || ''))) invalid();
    if (gate.evidence) {
      keys(gate.evidence, ['path','sha256','kind','automated','physical_device','fixture']);
      const file = path.resolve(root, gate.evidence.path);
      if (!inside(path.join(root, 'docs'), file) || !fs.existsSync(file) || fs.lstatSync(file).isSymbolicLink() || !inside(fs.realpathSync(path.join(root, 'docs')), fs.realpathSync(file)) || hash(fs.readFileSync(file)) !== gate.evidence.sha256) invalid();
    }
    if (gate.status === 'PASS' && gate.id.startsWith('human_') && (gate.evidence.kind !== 'observed_human_session' || gate.evidence.automated !== false || gate.id === 'human_physical_mobile' && gate.evidence.physical_device !== true)) invalid();
    if (gate.status === 'PASS' && ['atlas_connection','least_privilege','encryption','persistence','expiry','concurrency','revocation','tenant_isolation'].includes(gate.id) && (gate.evidence.kind !== 'live_atlas_test' || gate.evidence.fixture !== false)) invalid();
  }
  const packages = [];
  for (const type of ['api', 'web']) if (plan.packages?.[type]) { keys(plan.packages[type], ['directory','manifest_sha256']); if (verifyPackages) packages.push(verifyPackage(type, plan.packages[type], root)); }
  const blockers = plan.criteria.filter(gate => gate.status !== 'PASS').map(gate => ({ id: gate.id, status: gate.status }));
  for (const type of ['api', 'web']) if (plan.projects[type].live_metadata_status !== 'PASS') blockers.push({ id: 'provider_' + type + '_metadata', status: plan.projects[type].live_metadata_status });
  if (!plan.source.candidate_commit) blockers.push({ id: 'candidate_source_commit', status: 'BLOCKED' });
  for (const type of ['api', 'web']) if (!plan.packages?.[type]) blockers.push({ id: 'prepared_' + type + '_package', status: 'NOT TESTED' });
  if (!verifyPackages) blockers.push({ id: 'package_integrity_not_executed', status: 'NOT TESTED' });
  return { contract_status: 'PASS', candidate_status: blockers.length ? 'BLOCKED' : 'PASS', candidate_for_preview: blockers.length === 0, deployment_authorized: false, provider_protection_verified: false, environment_values_verified: false, packages, blockers, no_network_or_external_state_access: true };
}
module.exports = { STATES, REQUIRED_GATES, REQUIRED_KEYS, requiredFiles, forbiddenFile, verifyPackage, validateDorseyPreviewPlan };
