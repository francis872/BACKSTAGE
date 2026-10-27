const { target } = require('../backend/domain/deploymentTarget');
const { ATLAS } = require('./stagingAtlasTarget');
const USER = 'backstage_staging_app';
const DATABASE = 'backstage_staging_20261027';

function invalid(code = 'STAGING_ATLAS_CONFIGURATION_INVALID') {
  const error = new Error('Atlas de staging requiere la identidad exclusiva, la base autorizada y permisos limitados comprobables.');
  error.code = code;
  return error;
}

function assertStagingIdentity(env) {
  try {
    if (env.BACKSTAGE_RUNTIME_ENV !== 'staging' || env.MONGODB_DB !== DATABASE || env.MONGODB_SPATIAL_DB && env.MONGODB_SPATIAL_DB !== DATABASE) throw invalid();
    const uri = new URL(env.MONGODB_URI);
    if (uri.protocol !== 'mongodb+srv:' || uri.hostname !== ATLAS.host || uri.port || uri.hash || decodeURIComponent(uri.username) !== USER || !uri.password) throw invalid();
    if (!['', '/', '/' + DATABASE].includes(uri.pathname)) throw invalid();
    const options = new Map();
    for (const [key, value] of uri.searchParams) {
      const name = key.toLowerCase();
      if (options.has(name)) throw invalid();
      options.set(name, value);
    }
    for (const key of ['tls', 'ssl']) if (options.has(key) && options.get(key) !== 'true') throw invalid();
    for (const key of ['tlsinsecure', 'tlsallowinvalidcertificates', 'tlsallowinvalidhostnames', 'directconnection']) if (options.has(key) && options.get(key) !== 'false') throw invalid();
    if (options.has('authsource') && options.get('authsource') !== 'admin' || options.has('authmechanism') && options.get('authmechanism') !== 'SCRAM-SHA-256' || options.has('authmechanismproperties')) throw invalid();
    const actual = target(env.MONGODB_URI, DATABASE);
    if (actual !== env.BACKSTAGE_STAGING_TARGET_SHA256 || env.BACKSTAGE_PRODUCTION_TARGET_SHA256 && (!/^[a-f0-9]{64}$/.test(env.BACKSTAGE_PRODUCTION_TARGET_SHA256) || actual === env.BACKSTAGE_PRODUCTION_TARGET_SHA256)) throw invalid();
    return { user: USER, database: DATABASE, target_sha256: actual };
  } catch { throw invalid(); }
}

function assertEffectiveGrants(result) {
  const { authenticatedUsers: users, authenticatedUserRoles: roles, authenticatedUserPrivileges: privileges } = result?.authInfo || {};
  if (result?.ok !== 1 || !Array.isArray(users) || users.length !== 1 || users[0]?.user !== USER || users[0]?.db !== 'admin' || !Array.isArray(roles) || roles.length !== 1 || roles[0]?.role !== 'readWrite' || roles[0]?.db !== DATABASE || !Array.isArray(privileges) || !privileges.length) throw invalid('STAGING_ATLAS_GRANTS_INVALID');
  for (const privilege of privileges) {
    if (privilege?.resource?.db !== DATABASE || privilege.resource.anyResource || privilege.resource.cluster || !Array.isArray(privilege.actions) || !privilege.actions.length) throw invalid('STAGING_ATLAS_GRANTS_INVALID');
  }
  const actions = new Set(privileges.flatMap(privilege => privilege.actions));
  for (const action of ['find', 'insert', 'update', 'remove', 'createCollection', 'createIndex']) if (!actions.has(action)) throw invalid('STAGING_ATLAS_GRANTS_INVALID');
}

// Read-only; no dotenv, old staging journal, application documents or writes.
async function inspectStagingAtlas(env = process.env, dependencies = {}) {
  const identity = assertStagingIdentity(env); // Reject prohibited identities BEFORE creating a client.
  const MongoClient = dependencies.MongoClient || require('../backend/node_modules/mongodb').MongoClient;
  let client;
  try {
    client = new MongoClient(env.MONGODB_URI, { ...require('../backend/infrastructure/mongoDns').configureMongoDns(env), tls: true, maxPoolSize: 1, serverSelectionTimeoutMS: 12000, connectTimeoutMS: 12000, socketTimeoutMS: 12000 });
    await client.connect();
    assertEffectiveGrants(await client.db(DATABASE).command({ connectionStatus: 1, showPrivileges: true }));
    return { checked_at: new Date().toISOString(), status: 'verified', ...identity, roles: [{ role: 'readWrite', db: DATABASE }], command: 'connectionStatus', show_privileges: true, application_documents_read: false, writes: 0, physical_cluster_separation: 'requires_control_plane_evidence', network_access_list: 'requires_control_plane_evidence' };
  } catch (error) {
    if (error?.code === 'STAGING_ATLAS_GRANTS_INVALID') throw error;
    const failure=invalid('STAGING_ATLAS_CONNECTION_UNVERIFIED');
    const code=error?.code||error?.cause?.code;
    failure.diagnostic={driver:typeof error?.name==='string'&&/^(Mongo|Error)/.test(error.name)?error.name:'unknown',code:typeof code==='number'||/^[A-Z_]{2,40}$/.test(code||'')?code:null};
    throw failure;
  } finally { if (client) await client.close().catch(() => {}); }
}

if (require.main === module) inspectStagingAtlas().then(result => console.log(JSON.stringify(result)), error => { console.error(JSON.stringify({ status: 'blocked', code: error.code || 'STAGING_ATLAS_UNVERIFIED' })); process.exitCode = 1; });
module.exports = { USER, DATABASE, assertStagingIdentity, assertEffectiveGrants, inspectStagingAtlas };
