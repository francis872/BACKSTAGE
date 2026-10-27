// Pure contract for the existing dedicated Preview projects. No credentials or network reads.
const {target}=require('../backend/domain/deploymentTarget');
const PROJECTS=Object.freeze({
 api:Object.freeze({id:'prj_b8QR9h6618xv5xhAdAWLGheZhJsO',name:'backstage-staging-api'}),
 web:Object.freeze({id:'prj_Adl43dUBZ79gEmihyrCVCyYC80eA',name:'backstage-staging-web'}),
});
function reject(){const e=new Error('La preparación de Preview no coincide con el contrato de staging. Revisa las variables requeridas y el destino autorizado.');e.code='STAGING_CONTRACT_INVALID';throw e;}
function validateProject(type,project){if(!Object.hasOwn(PROJECTS,type))reject();const expected=PROJECTS[type];if(project?.id!==expected.id||project?.name!==expected.name)reject();return project;}
function validateProtectedProject(type,project){validateProject(type,project);if(project.ssoProtection?.deploymentType!=='all'||!project.targets?.production?.id)reject();return project;}
function requireMutationFlag(action,args){if(action==='alias-staging'){const e=new Error('El alcance autorizado conserva los alias existentes.');e.code='STAGING_ALIAS_CHANGES_NOT_AUTHORIZED';throw e;}if(['setup','deploy-api','deploy-web'].includes(action)&&!args.includes('--apply')){const e=new Error('La operación de staging requiere autorización expresa y el indicador --apply.');e.code='STAGING_APPROVAL_REQUIRED';throw e;}}
function previewArguments(cli,type,project,scope){validateProject(type,project);if(typeof cli!=='string'||!cli||cli.startsWith('-')||typeof scope!=='string'||!/^[a-z0-9][a-z0-9-]{0,100}$/.test(scope))reject();return[cli,'deploy','--target','preview','--yes','--scope',scope,'--format','json'];}
function validateDeployment(type,deployment){
 if(!Object.hasOwn(PROJECTS,type)||deployment?.projectId!==PROJECTS[type].id||deployment?.readyState!=='READY'||!['preview',null,undefined].includes(deployment.target))reject();
 if(typeof deployment.url!=='string'||!/^backstage-staging-[a-z0-9-]+\.vercel\.app$/.test(deployment.url))reject();
 return deployment;
}
function validateAtlasVerification(report,fingerprint,now=Date.now()){
 const {USER,DATABASE}=require('./stagingAtlasPreflight'),checked=Date.parse(report?.checked_at),age=now-checked;
 const {ATLAS}=require('./stagingAtlasTarget');
 if(report?.control_plane_verified!==true||report.project_id!==ATLAS.projectId||report.cluster_id!==ATLAS.clusterId)reject();
 if(report?.status!=='verified'||report.user!==USER||report.database!==DATABASE||!/^[a-f0-9]{64}$/.test(fingerprint||'')||report.target_sha256!==fingerprint||!Number.isFinite(age)||age<0||age>3600000||report.roles?.length!==1||report.roles[0]?.role!=='readWrite'||report.roles[0]?.db!==DATABASE)reject();
 return report;
}
function apiEnvironment(env,secrets){
 try{require('./stagingAtlasPreflight').assertStagingIdentity(env);}catch{reject();}
 const database=env.MONGODB_DB||env.MONGODB_SPATIAL_DB;
 if(env.BACKSTAGE_RUNTIME_ENV!=='staging'||!env.MONGODB_URI||!database||env.MONGODB_DB&&env.MONGODB_SPATIAL_DB&&env.MONGODB_DB!==env.MONGODB_SPATIAL_DB)reject();
 let actual;try{actual=target(env.MONGODB_URI,database);}catch{reject();}
 if(actual!==env.BACKSTAGE_STAGING_TARGET_SHA256||env.BACKSTAGE_PRODUCTION_TARGET_SHA256&&(!/^[a-f0-9]{64}$/.test(env.BACKSTAGE_PRODUCTION_TARGET_SHA256)||actual===env.BACKSTAGE_PRODUCTION_TARGET_SHA256))reject();
 const values={
  MONGODB_URI:env.MONGODB_URI,MONGODB_DB:database,MONGODB_SPATIAL_DB:database,
  JWT_SECRET:secrets?.jwt,JWT_ISSUER:'backstage-staging',NODE_ENV:'production',BACKSTAGE_RUNTIME_ENV:'staging',
  BACKSTAGE_STAGING_TARGET_SHA256:actual,SPATIAL_STORE:'atlas',BACKSTAGE_DATA_STORE:'mongodb',
  HEBRA_ENCRYPTION_KEYS:env.HEBRA_ENCRYPTION_KEYS,HEBRA_ACTIVE_KEY_ID:env.HEBRA_ACTIVE_KEY_ID,
  SOI_SCIENCE_RPC_SECRET:secrets?.rpc,SOI_SCIENCE_RPC_URL:'self',BSIE_REQUEST_WORKER:'true',VERCEL_SUPPORT_LARGE_FUNCTIONS:'1',
 };
 if(typeof secrets?.rpc!=='string'||Buffer.byteLength(secrets.rpc)<32)reject();
 if(!require('../backend/services/hebraCipher.service').createHebraCipher(values).configured())reject();
 try{require('../backend/infrastructure/runtimeConfiguration').assertRuntimeConfiguration({...values,VERCEL:'1',VERCEL_ENV:'preview'});}catch{reject();}
 if(env.MONGODB_DNS_SERVERS)values.MONGODB_DNS_SERVERS=env.MONGODB_DNS_SERVERS;
 if(env.BACKSTAGE_PRODUCTION_TARGET_SHA256)values.BACKSTAGE_PRODUCTION_TARGET_SHA256=env.BACKSTAGE_PRODUCTION_TARGET_SHA256;
 if(env.BACKSTAGE_ATLAS_NETWORK_MODE){
  if(!['direct','dynamic-ip'].includes(env.BACKSTAGE_ATLAS_NETWORK_MODE))reject();values.BACKSTAGE_ATLAS_NETWORK_MODE=env.BACKSTAGE_ATLAS_NETWORK_MODE;
  if(env.BACKSTAGE_ATLAS_NETWORK_MODE==='dynamic-ip'){
   try{require('../backend/infrastructure/atlasNetworkAdmission').configuration({...env,VERCEL_ENV:'preview'});}catch{reject();}
   for(const key of ['BACKSTAGE_ATLAS_NETWORK_CLIENT_ID','BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET','BACKSTAGE_ATLAS_NETWORK_SECRET_EXPIRES_AT'])if(env[key])values[key]=env[key];
  }
 }
 return values;
}
module.exports={PROJECTS,validateProject,validateProtectedProject,validateDeployment,validateAtlasVerification,requireMutationFlag,previewArguments,apiEnvironment};
