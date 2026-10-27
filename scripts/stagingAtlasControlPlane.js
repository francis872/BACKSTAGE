const { spawn } = require('node:child_process');
const { ATLAS, validateResources, validateUser } = require('./stagingAtlasTarget');
async function inspectStagingControlPlane({ cli, profile = 'backstage-preview' }) {
  if (typeof cli !== 'string' || !cli || !/^[a-zA-Z0-9_-]+$/.test(profile)) throw Object.assign(new Error('Se requiere una sesión administrativa Atlas autorizada.'), { code: 'STAGING_ATLAS_SESSION_REQUIRED' });
  const request = args => new Promise((resolve, reject) => {
    const child = spawn(cli, [...args, '--profile', profile], { windowsHide: true, shell: false, env: { ...process.env, DO_NOT_TRACK: '1', MONGODB_ATLAS_SKIP_UPDATE_CHECK: 'yes' } });
    let stdout = '';
    const fail = () => reject(Object.assign(new Error('No se pudo verificar el recurso de staging en Atlas.'), { code: 'STAGING_ATLAS_CONTROL_PLANE_UNVERIFIED' }));
    const timer = setTimeout(() => { child.kill(); fail(); }, 30000);
    child.stdout.on('data', b => { stdout += b; }); child.stderr.resume(); child.stdin.end();
    child.on('error', () => { clearTimeout(timer); fail(); });
    child.on('close', code => { clearTimeout(timer); let output; try { output = JSON.parse(stdout); } catch { return fail(); } if (code || output.errorCode) return fail(); resolve(output); });
  });
  const [project, cluster, user, network] = await Promise.all([
    request(['api', 'projects', 'getGroup', '--groupId', ATLAS.projectId]),
    request(['clusters', 'describe', ATLAS.clusterName, '--projectId', ATLAS.projectId, '--output', 'json']),
    request(['api', 'databaseUsers', 'getDatabaseUser', '--groupId', ATLAS.projectId, '--databaseName', 'admin', '--username', 'backstage_staging_app']),
    request(['accessLists', 'list', '--projectId', ATLAS.projectId, '--output', 'json']),
  ]);
  const resources = validateResources(project, cluster); validateUser(user);
  const entries = network.results || network;
  if (!Array.isArray(entries) || !entries.length || entries.some(e => ['0.0.0.0/0', '::/0'].includes(e.cidrBlock))) throw Object.assign(new Error('La red de staging requiere una lista de acceso autorizada y acotada.'), { code: 'STAGING_ATLAS_NETWORK_UNVERIFIED' });
  return { checked_at: new Date().toISOString(), ...resources, role_and_cluster_scope_verified: true, network_access_list_verified: true, network_entries: entries.length, permanent_worldwide_access: false };
}
module.exports = { inspectStagingControlPlane };
