const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { USER, DATABASE, assertStagingIdentity, assertEffectiveGrants, inspectStagingAtlas } = require('../../scripts/stagingAtlasPreflight');
const { target } = require('./deploymentTarget');
const { ATLAS,validateResources,validateUser } = require('../../scripts/stagingAtlasTarget');

function env(change = {}) {
  const uri = new URL('mongodb+srv://'+ATLAS.host+'/');
  uri.username = USER; uri.password = crypto.randomBytes(20).toString('hex');
  return { BACKSTAGE_RUNTIME_ENV: 'staging', MONGODB_URI: uri.href, MONGODB_DB: DATABASE, MONGODB_SPATIAL_DB: DATABASE, BACKSTAGE_STAGING_TARGET_SHA256: target(uri.href, DATABASE), BACKSTAGE_PRODUCTION_TARGET_SHA256: target(uri.href, 'production_fixture'), ...change };
}
function grants() {
  return { ok: 1, authInfo: { authenticatedUsers: [{ user: USER, db: 'admin' }], authenticatedUserRoles: [{ role: 'readWrite', db: DATABASE }], authenticatedUserPrivileges: [{ resource: { db: DATABASE, collection: '' }, actions: ['find', 'insert', 'update', 'remove', 'createCollection', 'createIndex'] }] } };
}

test('Atlas preflight permits only the authorized identity, database, TLS and pinned target', () => {
  const e = env(); assert.equal(assertStagingIdentity(e).database, DATABASE);
  const overrides = [{ BACKSTAGE_RUNTIME_ENV: 'production' }, { MONGODB_DB: 'other' }, { MONGODB_SPATIAL_DB: 'other' }, { BACKSTAGE_STAGING_TARGET_SHA256: '' }, { BACKSTAGE_PRODUCTION_TARGET_SHA256: 'invalid' }, { BACKSTAGE_PRODUCTION_TARGET_SHA256: e.BACKSTAGE_STAGING_TARGET_SHA256 }];
  for (const change of overrides) assert.throws(() => assertStagingIdentity({ ...e, ...change }), error => error.code === 'STAGING_ATLAS_CONFIGURATION_INVALID' && !error.message.includes(e.MONGODB_URI));
  for (const change of [{ username: 'overprivileged_fixture' }, { protocol: 'mongodb:' }, { pathname: '/production_fixture' }, { hostname: 'foreign.example.invalid' }, { password: '' }]) {
    const uri = new URL(e.MONGODB_URI); Object.assign(uri, change);
    assert.throws(() => assertStagingIdentity({ ...e, MONGODB_URI: uri.href }));
  }
  for (const query of ['tls=false', 'ssl=false', 'tlsInsecure=true', 'tlsAllowInvalidCertificates=true', 'tlsAllowInvalidHostnames=true', 'directConnection=true', 'authSource=other', 'authMechanism=MONGODB-AWS', 'authMechanismProperties=fixture', 'tls=true&TLS=false']) {
    const uri = new URL(e.MONGODB_URI); uri.search = query;
    assert.throws(() => assertStagingIdentity({ ...e, MONGODB_URI: uri.href }));
  }
});

test('control-plane evidence binds the project, cluster, authority, role and cluster-specific user scope',()=>{
 const project={id:ATLAS.projectId,name:ATLAS.projectName},cluster={id:ATLAS.clusterId,name:ATLAS.clusterName,groupId:ATLAS.projectId,stateName:'IDLE',paused:false,connectionStrings:{standardSrv:'mongodb+srv://'+ATLAS.host}};
 const user={username:USER,databaseName:'admin',groupId:ATLAS.projectId,roles:[{roleName:'readWrite',databaseName:DATABASE}],scopes:[{type:'CLUSTER',name:ATLAS.clusterName}]};
 assert.equal(validateResources(project,cluster).control_plane_verified,true);assert.equal(validateUser(user),true);
 for(const change of [{id:'foreign'},{groupId:'foreign'},{stateName:'CREATING'},{paused:true},{connectionStrings:{standardSrv:'mongodb+srv://foreign.mongodb.net'}}])assert.throws(()=>validateResources(project,{...cluster,...change}));
 for(const change of [{groupId:'foreign'},{roles:[{roleName:'atlasAdmin',databaseName:'admin'}]},{scopes:[]},{scopes:[{type:'CLUSTER',name:'foreign'}]}])assert.throws(()=>validateUser({...user,...change}));
});

test('effective grants reject global, additional, foreign-database and incomplete privileges', () => {
  assert.doesNotThrow(() => assertEffectiveGrants(grants()));
  const bad = [undefined, { ok: 1, authInfo: {} }];
  for (const role of ['atlasAdmin', 'root', 'readWriteAnyDatabase', 'dbAdminAnyDatabase']) { const g = grants(); g.authInfo.authenticatedUserRoles = [{ role, db: 'admin' }]; bad.push(g); }
  for (const resource of [{ anyResource: true }, { cluster: true }, { db: '', collection: '' }, { db: 'other', collection: '' }]) { const g = grants(); g.authInfo.authenticatedUserPrivileges.push({ resource, actions: ['find'] }); bad.push(g); }
  const extra = grants(); extra.authInfo.authenticatedUserRoles.push({ role: 'read', db: 'other' }); bad.push(extra);
  const user = grants(); user.authInfo.authenticatedUsers[0].user = 'other'; bad.push(user);
  const incomplete = grants(); incomplete.authInfo.authenticatedUserPrivileges[0].actions = ['find']; bad.push(incomplete);
  for (const g of bad) assert.throws(() => assertEffectiveGrants(g), error => error.code === 'STAGING_ATLAS_GRANTS_INVALID');
});

test('a prohibited account is rejected before client construction or any network operation', async () => {
  const e = env(), uri = new URL(e.MONGODB_URI); uri.username = 'overprivileged_fixture';
  let constructed = 0;
  await assert.rejects(inspectStagingAtlas({ ...e, MONGODB_URI: uri.href }, { MongoClient: class { constructor() { constructed++; } } }), error => error.code === 'STAGING_ATLAS_CONFIGURATION_INVALID');
  assert.equal(constructed, 0);
});

test('read-only verification checks the authenticated connection and always closes it', async () => {
  const calls = [];
  class Client {
    constructor(uri, options) { assert.equal(options.tls, true); }
    async connect() { calls.push('connect'); }
    db(name) { assert.equal(name, DATABASE); return { command: async command => { calls.push(command); return grants(); } }; }
    async close() { calls.push('close'); }
  }
  const report = await inspectStagingAtlas(env(), { MongoClient: Client });
  assert.deepEqual(calls, ['connect', { connectionStatus: 1, showPrivileges: true }, 'close']);
  assert.equal(report.writes, 0); assert.equal(report.application_documents_read, false);
  assert.equal(report.physical_cluster_separation, 'requires_control_plane_evidence');
  assert(!JSON.stringify(report).includes('mongodb+srv:'));
});

test('connection failures redact driver messages, and rejected grants still close the connection', async () => {
  const e = env(); let closed = 0;
  class FailedClient { async connect() { throw Object.assign(new Error(e.MONGODB_URI),{code:18}); } async close() { closed++; } }
  await assert.rejects(inspectStagingAtlas(e, { MongoClient: FailedClient }), error => error.code === 'STAGING_ATLAS_CONNECTION_UNVERIFIED' && error.diagnostic.code===18 && !JSON.stringify(error).includes(e.MONGODB_URI) && !String(error).includes(e.MONGODB_URI));
  class BroadClient { async connect() {} db() { return { command: async () => { const g = grants(); g.authInfo.authenticatedUserRoles[0].role = 'atlasAdmin'; return g; } }; } async close() { closed++; } }
  await assert.rejects(inspectStagingAtlas(e, { MongoClient: BroadClient }), error => error.code === 'STAGING_ATLAS_GRANTS_INVALID');
  assert.equal(closed, 2);
});
