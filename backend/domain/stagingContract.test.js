const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const contract=require('../../scripts/stagingContract'),{target}=require('./deploymentTarget');
const {ATLAS}=require('../../scripts/stagingAtlasTarget');
const key=crypto.randomBytes(32).toString('base64'),secrets={jwt:crypto.randomBytes(48).toString('hex'),rpc:crypto.randomBytes(48).toString('hex')};
function env(){const uri=new URL('mongodb+srv://'+ATLAS.host+'/');uri.username='backstage_staging_app';uri.password=crypto.randomBytes(20).toString('hex');const e={BACKSTAGE_RUNTIME_ENV:'staging',MONGODB_URI:uri.href,MONGODB_DB:'backstage_staging_20261027',MONGODB_SPATIAL_DB:'backstage_staging_20261027',HEBRA_ACTIVE_KEY_ID:'contract',HEBRA_ENCRYPTION_KEYS:JSON.stringify({contract:key})};e.BACKSTAGE_STAGING_TARGET_SHA256=target(e.MONGODB_URI,e.MONGODB_DB);e.BACKSTAGE_PRODUCTION_TARGET_SHA256=target(e.MONGODB_URI,'separate_production_contract');return e;}
test('Preview environment includes both Mongo names, runtime target and explicitly supplied historical encryption keys',()=>{
 const e=env(),v=contract.apiEnvironment(e,secrets);assert.equal(v.MONGODB_DB,v.MONGODB_SPATIAL_DB);assert.equal(v.BACKSTAGE_RUNTIME_ENV,'staging');assert.equal(v.HEBRA_ENCRYPTION_KEYS,e.HEBRA_ENCRYPTION_KEYS);assert.equal(v.BACKSTAGE_STAGING_TARGET_SHA256,e.BACKSTAGE_STAGING_TARGET_SHA256);assert.equal(v.JWT_SECRET,secrets.jwt);
 require('../infrastructure/runtimeConfiguration').assertRuntimeConfiguration({...v,VERCEL:'1',VERCEL_ENV:'preview'});
});
test('staging preparation rejects missing encryption, mismatched Mongo targets and production without returning private values',()=>{
 for(const override of [{HEBRA_ENCRYPTION_KEYS:''},{HEBRA_ACTIVE_KEY_ID:'missing'},{BACKSTAGE_RUNTIME_ENV:'production'},{MONGODB_DB:'another'},{BACKSTAGE_STAGING_TARGET_SHA256:''},{BACKSTAGE_PRODUCTION_TARGET_SHA256:'invalid'},{BACKSTAGE_PRODUCTION_TARGET_SHA256:env().BACKSTAGE_STAGING_TARGET_SHA256}])assert.throws(()=>contract.apiEnvironment({...env(),...override},secrets),e=>e.code==='STAGING_CONTRACT_INVALID'&&!e.message.includes(key)&&!e.message.includes(secrets.jwt));
 assert.throws(()=>contract.apiEnvironment(env(),{...secrets,jwt:'short'}));assert.throws(()=>contract.apiEnvironment(env(),{...secrets,rpc:''}));
});
test('only the two dedicated protected Preview projects can be targeted; production and arbitrary names are rejected',()=>{
 for(const type of ['api','web']){const p=contract.PROJECTS[type];assert.equal(contract.validateProject(type,p),p);const args=contract.previewArguments('vercel-cli',type,p,'scope');assert.deepEqual(args.slice(1,4),['deploy','--target','preview']);assert(!args.includes('--prod'));
  const metadata={...p,ssoProtection:{deploymentType:'all'},targets:{production:{id:'dpl_bootstrap_fixture'}}};assert.equal(contract.validateProtectedProject(type,metadata),metadata);assert.throws(()=>contract.validateProtectedProject(type,{...metadata,ssoProtection:{deploymentType:'preview'}}));assert.throws(()=>contract.validateProtectedProject(type,{...metadata,targets:{}}));
  for(const override of [{id:'prj_jjeZc5dTOxYm4yD5jgfGfdEAAB4O'},{id:'prj_9IJyARVoFEpyYnhoXmnZ6G0uXtDQ'},{id:'prj_unknown'},{name:'production'}])assert.throws(()=>contract.validateProject(type,{...p,...override}));
 }
 for(const action of ['setup','deploy-api','deploy-web']){assert.throws(()=>contract.requireMutationFlag(action,[]),e=>e.code==='STAGING_APPROVAL_REQUIRED');assert.doesNotThrow(()=>contract.requireMutationFlag(action,['--apply']));}
 assert.throws(()=>contract.requireMutationFlag('alias-staging',['--apply']),e=>e.code==='STAGING_ALIAS_CHANGES_NOT_AUTHORIZED');
 for(const type of ['unknown','__proto__','constructor'])assert.throws(()=>contract.validateProject(type,{}));assert.throws(()=>contract.previewArguments('cli','api',contract.PROJECTS.api,'--prod'));
});
test('a web Preview cannot point to an unverified, production or foreign backend deployment',()=>{
 const d={projectId:contract.PROJECTS.api.id,readyState:'READY',target:null,url:'backstage-staging-isolated-contract.vercel.app'};
 assert.equal(contract.validateDeployment('api',d),d);
 for(const override of [{target:'production'},{projectId:contract.PROJECTS.web.id},{readyState:'BUILDING'},{url:'backend.example.invalid'},{url:'backstage-api.vercel.app'}])assert.throws(()=>contract.validateDeployment('api',{...d,...override}));
});

test('deployments reject old staging journals, broad roles and expired Atlas verification',()=>{
 const e=env(),fingerprint=e.BACKSTAGE_STAGING_TARGET_SHA256,now=Date.now();
 const report={checked_at:new Date(now-1000).toISOString(),status:'verified',user:'backstage_staging_app',database:e.MONGODB_DB,target_sha256:fingerprint,roles:[{role:'readWrite',db:e.MONGODB_DB}],control_plane_verified:true,project_id:ATLAS.projectId,cluster_id:ATLAS.clusterId};
 assert.equal(contract.validateAtlasVerification(report,fingerprint,now),report);
 for(const override of [{status:'pending_configuration'},{user:'other'},{database:'other'},{target_sha256:''},{roles:[{role:'atlasAdmin',db:'admin'}]},{checked_at:new Date(now-3600001).toISOString()},{checked_at:new Date(now+1000).toISOString()},{checked_at:'invalid'}])assert.throws(()=>contract.validateAtlasVerification({...report,...override},fingerprint,now));
 assert.throws(()=>contract.validateAtlasVerification(undefined,fingerprint,now));
 assert.throws(()=>contract.validateAtlasVerification(report,'',now));
 for(const change of [{control_plane_verified:false},{project_id:'other'},{cluster_id:'other'}])assert.throws(()=>contract.validateAtlasVerification({...report,...change},fingerprint,now));
});

test('approved staging authority is enforced without requiring production credentials or an invented production pin',()=>{
 const e=env();delete e.BACKSTAGE_PRODUCTION_TARGET_SHA256;const values=contract.apiEnvironment(e,secrets);assert(!Object.hasOwn(values,'BACKSTAGE_PRODUCTION_TARGET_SHA256'));
 const foreign=new URL(e.MONGODB_URI);foreign.hostname='foreign.mongodb.net';const override={...e,MONGODB_URI:foreign.href,BACKSTAGE_STAGING_TARGET_SHA256:target(foreign.href,e.MONGODB_DB)};
 assert.throws(()=>contract.apiEnvironment(override,secrets));
});
