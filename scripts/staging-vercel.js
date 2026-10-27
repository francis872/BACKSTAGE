// Dedicated protected Preview projects. Never changes an existing production project.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const os = require('node:os');
const contract=require('./stagingContract');
const root = path.resolve(__dirname, '..');
const stateFile = path.join(root, '.vercel/backstage-staging-private.json');
const evidenceFile = process.argv.includes('--intelligence') ? path.join(root,'docs/integration/2026-10-27/execution/protected-preview-deployment.json') : path.join(root, `docs/backstage-2.0/evidence/${process.argv.includes('--backend-phase2') ? 'backend-phase2' : process.argv.includes('--unified') ? 'unified' : process.argv.includes('--origin') ? 'origin' : process.argv.includes('--readiness') ? 'readiness' : process.argv.includes('--spatial') ? 'phase-5-spatial' : process.argv.includes('--engines') ? 'phase-5-engines' : process.argv.includes('--phase5') ? 'phase-5' : 'staging'}-deployment.json`);
const originals = { api: 'prj_jjeZc5dTOxYm4yD5jgfGfdEAAB4O', web: 'prj_9IJyARVoFEpyYnhoXmnZ6G0uXtDQ' };
const teamId = 'team_ZhNzYGEKOt2giE4lhRQdm1Lp';
const scope = 'franciscogloopez-8505s-projects';
const action = process.argv[2];
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { created_at: new Date().toISOString(), projects: {}, baseline: {} };
const save = () => fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), { mode: 0o600 });
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const progress = (stage, detail = {}) => console.log(JSON.stringify({ stage, ...detail }));
async function api(endpoint, method = 'GET', body) {
  const cliIndex=process.argv.indexOf('--cli');
  const cli=cliIndex>=0?process.argv[cliIndex+1]:process.env.BACKSTAGE_VERCEL_CLI;
  return require('./vercelSession').createVercelApi({cli,teamId,cwd:root})(endpoint,method,body);
}
function baseline(project, domains) {
  return { id: project.id, production: project.targets?.production ? { id: project.targets.production.id, url: project.targets.production.url } : null, domains: domains.domains.map(d => ({ name: d.name, redirect: d.redirect || null, gitBranch: d.gitBranch || null })).sort((a, b) => a.name.localeCompare(b.name)) };
}
async function originalSnapshot(type) {
  return baseline(await api(`/v9/projects/${originals[type]}`), await api(`/v9/projects/${originals[type]}/domains`));
}
function writeEvidence() {
  const origin = process.argv.includes('--origin');
  fs.writeFileSync(evidenceFile, JSON.stringify({ updated_at: new Date().toISOString(), mode: 'dedicated_protected_staging_preview', target_fingerprint: state.target_fingerprint, original_projects: origin ? state.origin_production_verified?.baseline || null : state.baseline,
    projects: Object.fromEntries(Object.entries(state.projects).map(([type, p]) => [type, { id: p.id, name: p.name, protection: 'vercel_auth_all_deployments', environment: 'preview', configured_keys: p.configured_keys, source: p.source, manifest_sha256: p.manifest_sha256, deployment: p.deployment, staging_alias: p.staging_alias, bootstrap_deployment: p.bootstrap_deployment }])), production_unchanged: origin ? state.origin_production_verified?.unchanged ?? null : state.production_unchanged ?? null }, null, 2));
}
async function configure(type, values) {
  const project = contract.validateProject(type,state.projects[type]);
  contract.validateProtectedProject(type,await api(`/v9/projects/${project.id}`));
  for (const [key, value] of Object.entries(values)) {
    await api(`/v10/projects/${project.id}/env?upsert=true`, 'POST', { key, value: String(value), type: /SECRET|URI|BYPASS|ENCRYPTION_KEYS/.test(key) ? 'sensitive' : 'encrypted', target: ['preview'] });
    project.configured_keys = [...new Set([...(project.configured_keys || []), key])]; save();
  }
  progress('preview_configuration_ready', { type, keys: Object.keys(values) });
}
async function deploy(type) {
  contract.validateAtlasVerification(state.atlas_scope_check,state.target_fingerprint);
  const project=contract.validateProject(type,state.projects[type]);
  const current=await api(`/v9/projects/${project.id}`);
  contract.validateProtectedProject(type,current);
  const cli = process.argv[process.argv.indexOf('--cli') + 1]; assert(process.argv.includes('--cli') && fs.existsSync(cli));
  const prepare = type === 'api' ? 'prepare-soi-deployment.js' : 'prepare-soi-web-deployment.js';
  const prepared = require('node:child_process').spawnSync(process.execPath, [path.join(__dirname, prepare), '--unlinked'], { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.equal(prepared.status, 0, 'Source preparation failed');
  const preparedSource = JSON.parse(prepared.stdout.trim().split(/\r?\n/).at(-1)).directory;
  const manifest=JSON.parse(fs.readFileSync(path.join(preparedSource,'source-manifest.json'),'utf8'));
  const source=fs.mkdtempSync(path.join(os.tmpdir(),`backstage-preview-${type}-`));
  // A Git-free source prevents implicit branch aliases and source-provider publication.
  for(const file of manifest.files){const input=path.resolve(preparedSource,file.path),output=path.resolve(source,file.path);assert(input.startsWith(preparedSource+path.sep)&&output.startsWith(source+path.sep));assert.equal(hash(fs.readFileSync(input)),file.sha256);fs.mkdirSync(path.dirname(output),{recursive:true});fs.copyFileSync(input,output);}
  fs.copyFileSync(path.join(preparedSource,'source-manifest.json'),path.join(source,'source-manifest.json'));
  const gitCheck=require('node:child_process').spawnSync('git',['rev-parse','--show-toplevel'],{cwd:source,encoding:'utf8',windowsHide:true});assert(gitCheck.status!==0&&gitCheck.stderr.includes('not a git repository'),'Preview source must not inherit Git metadata');
  fs.mkdirSync(path.join(source, '.vercel'), { recursive: true });
  fs.writeFileSync(path.join(source, '.vercel/project.json'), JSON.stringify({ orgId: teamId, projectId: project.id, projectName: project.name }));
  project.source=source;project.prepared_source=path.relative(root,preparedSource).replaceAll('\\','/');project.manifest_sha256 = hash(fs.readFileSync(path.join(source, 'source-manifest.json'))); save(); writeEvidence();
  progress('building_preview', { type, source: project.prepared_source,git_metadata:false });
  const args = contract.previewArguments(cli,type,project,scope);
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: source, windowsHide: true, shell: false }); let stdout = '', stderr = '';
    child.stdout.on('data', b => { stdout += b; }); child.stderr.on('data', b => { stderr += b; });
    child.on('error', reject); child.on('close', status => resolve({ status, stdout, stderr }));
  });
  // Build output can contain provider payloads. Keep it in memory only.
  fs.writeFileSync(path.join(root, `.vercel/backstage-staging-${type}-build.log`), JSON.stringify({type,exit_code:result.status,raw_output_saved:false}));
  let output; try { output = JSON.parse(result.stdout); } catch {}
  const d = output?.deployment;
  if (d?.id) project.deployment = { id: d.id, url: d.url, readyState: d.readyState, target: d.target ?? null };
  save(); writeEvidence();
  assert.equal(result.status, 0, `Preview ${type} build failed; inspect the authorized Vercel build console`);
  assert.equal(d?.readyState, 'READY');
  const inspected = await api(`/v13/deployments/${d.id}`); assert.equal(inspected.projectId, project.id);
  contract.validateDeployment(type,inspected);
  project.deployment = { id: inspected.id, url: inspected.url, readyState: inspected.readyState, target: inspected.target ?? 'preview' }; save(); writeEvidence();
  progress('preview_ready', { type, ...project.deployment });
}
async function main() {
  contract.requireMutationFlag(action,process.argv);
  if (action === 'setup') {
    state.jwt_secret ||= crypto.randomBytes(48).toString('hex');state.rpc_secret ||= crypto.randomBytes(48).toString('hex');
    // Validate the full runtime contract before accessing provider credentials or changing cloud settings.
    // Historical Hebra keys must be supplied explicitly: never rotate or replace them in setup.
    const values=contract.apiEnvironment(process.env,{jwt:state.jwt_secret,rpc:state.rpc_secret});
    for(const type of ['api','web'])contract.validateProject(type,state.projects[type]);
    const atlasScope=await require('./stagingAtlasPreflight').inspectStagingAtlas(process.env);
    const atlasCliIndex=process.argv.indexOf('--atlas-cli');
    const controlPlane=await require('./stagingAtlasControlPlane').inspectStagingControlPlane({cli:atlasCliIndex>=0?process.argv[atlasCliIndex+1]:process.env.BACKSTAGE_ATLAS_CLI});
    Object.assign(atlasScope,controlPlane,{physical_cluster_separation:'verified_dedicated_staging_project',network_access_list:'verified_control_plane'});
    state.target_fingerprint=atlasScope.target_sha256;delete state.atlas_scope_check;
    for (const type of ['api', 'web']) {
      const current = await originalSnapshot(type); if (state.baseline[type]) assert.deepEqual(current, state.baseline[type]); else state.baseline[type] = current;
      save();
      const p = state.projects[type];
      contract.validateProtectedProject(type,await api(`/v9/projects/${p.id}`));
      if (!p.bypass_configured) {
        p.bypass = crypto.randomBytes(16).toString('hex'); save();
        await api(`/v1/projects/${p.id}/protection-bypass`, 'PATCH', { generate: { secret: p.bypass, note: 'BACKSTAGE authorized staging verification' } });
        p.bypass_configured = true; save();
      }
    }
    state.jwt_secret ||= crypto.randomBytes(48).toString('hex'); state.rpc_secret ||= crypto.randomBytes(48).toString('hex'); save();
    // Preserve an explicit DNS override when the authorized test connection uses it.
    for (const key of ['MONGODB_DNS_SERVERS']) if (process.env[key]) values[key] = process.env[key];
    await configure('api', values);
    state.atlas_scope_check=atlasScope;save();writeEvidence();
  } else if (action === 'deploy-api') await deploy('api');
  else if (action === 'deploy-web') {
    contract.validateAtlasVerification(state.atlas_scope_check,state.target_fingerprint);
    assert.equal(state.projects.api.deployment.readyState, 'READY');
    contract.validateProject('api',state.projects.api);
    const backend=contract.validateDeployment('api',await api(`/v13/deployments/${state.projects.api.deployment.id}`));
    const metadata=await api(`/v9/projects/${contract.PROJECTS.api.id}`);contract.validateProtectedProject('api',metadata);
    const bypass=state.projects.api.bypass||Object.entries(metadata.protectionBypass||{}).find(([key,value])=>value.scope==='automation-bypass')?.[0];assert(typeof bypass==='string'&&bypass.length>=16,'Authorized backend automation access required');
    await configure('web', { BACKEND_URL:`https://${backend.url}`, BACKEND_PROTECTION_BYPASS:bypass });
    await deploy('web');
  } else if (action === 'verify-production') {
    if (process.argv.includes('--origin')) {
      // The authorized production release superseded the initial staging baseline.
      // Verify against that release without rewriting either historical journal.
      const release = JSON.parse(fs.readFileSync(path.join(root, '.vercel/production-release-private.json'), 'utf8'));
      const baseline = {};
      for (const type of ['api', 'web']) {
        const expected = release.projects[type], current = await originalSnapshot(type);
        assert.equal(current.production?.id, expected.deployment.id);
        assert(current.domains.some(domain => domain.name === expected.domain));
        const alias = await api(`/v4/aliases/${expected.domain}`); assert.equal(alias.deploymentId, expected.deployment.id);
        baseline[type] = current;
      }
      state.origin_production_verified = { unchanged: true, checked_at: new Date().toISOString(), baseline };
    } else {
      for (const type of ['api', 'web']) assert.deepEqual(await originalSnapshot(type), state.baseline[type], `Original ${type} project changed`);
      state.production_unchanged = true;
    }
    save(); writeEvidence(); progress('original_production_targets_and_domains_unchanged');
  } else if (action === 'alias-staging') {
    if(process.argv.includes('--backend-phase2')){
      assert(process.argv.includes('--origin'),'Backend phase 2 also requires the existing Origin regression guard');
      const acceptance=JSON.parse(fs.readFileSync(path.join(root,'docs/evidence/phase2-staging-live.json'),'utf8'));
      assert.equal(acceptance.status,'passed');assert.equal(acceptance.cleanup?.passed,true);assert.equal(acceptance.api_interception,false);
      for(const type of ['api','web'])assert.equal(acceptance.deployments[type].id,state.projects[type].deployment.id);
    }
    if (process.argv.includes('--unified')) {
      assert(process.argv.includes('--origin'), 'Unified increment also requires the Origin regression guard');
      const security = JSON.parse(fs.readFileSync(path.join(root, 'docs/evidence/account-security-live.json'), 'utf8'));
      assert.equal(security.status, 'passed'); assert.equal(security.cleanup?.passed, true); assert.equal(security.api_interception, false);
      for (const type of ['api', 'web']) assert.equal(security.deployments[type].id, state.projects[type].deployment.id);
    }
    if (process.argv.includes('--origin')) {
      const acceptance = JSON.parse(fs.readFileSync(path.join(root, 'docs/evidence/origin-live.json'), 'utf8'));
      assert.equal(acceptance.status, 'passed'); assert.equal(acceptance.cleanup?.passed, true);
      assert.equal(acceptance.api_interception, false);
      for (const type of ['api', 'web']) assert.equal(acceptance.deployments[type].id, state.projects[type].deployment.id);
    }
    for (const type of ['api', 'web']) {
      const p = contract.validateProject(type,state.projects[type]);assert.equal(p.deployment.target,'preview');
      contract.validateProtectedProject(type,await api(`/v9/projects/${p.id}`));
      contract.validateDeployment(type,await api(`/v13/deployments/${p.deployment.id}`));
      const alias = `${p.name}.vercel.app`;
      const domains = await api(`/v9/projects/${p.id}/domains`); assert(domains.domains.some(d => d.name === alias), 'Alias must already belong to our staging project');
      const assigned = await api(`/v2/deployments/${p.deployment.id}/aliases`, 'POST', { alias }); assert.equal(assigned.alias, alias);
      p.staging_alias = alias; save(); progress('staging_alias_assigned', { type, alias });
    }
    writeEvidence();
  } else throw new Error('Use setup, deploy-api, deploy-web or verify-production');
}
if (require.main === module) main().catch(error => { console.error(JSON.stringify({failed:true,code:error.code||'STAGING_ACTION_FAILED',message:'La operación no se completó; no se publican credenciales ni respuestas crudas.'})); process.exitCode = 1; });
module.exports = { api, state, root, stateFile };
