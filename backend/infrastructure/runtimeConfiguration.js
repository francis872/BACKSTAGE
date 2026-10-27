const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname,'../.env') });
const { assertRuntimeTarget, target } = require('../domain/deploymentTarget');
function invalid() { const error=new Error('La configuración segura del servicio no está disponible.');error.code='RUNTIME_CONFIGURATION_INVALID';error.statusCode=503;throw error; }
function assertRuntimeConfiguration(env=process.env) {
  const hosted=Boolean(env.VERCEL || env.VERCEL_ENV), hardened=hosted || env.NODE_ENV==='production';
  if (!hardened) return;
  if (typeof env.JWT_SECRET!=='string' || Buffer.byteLength(env.JWT_SECRET)<32 || !env.MONGODB_URI || (env.SPATIAL_STORE && env.SPATIAL_STORE!=='atlas')) invalid();
  if (!['staging','production'].includes(env.BACKSTAGE_RUNTIME_ENV)) invalid();
  if(env.BACKSTAGE_ATLAS_NETWORK_MODE&&!['direct','dynamic-ip'].includes(env.BACKSTAGE_ATLAS_NETWORK_MODE))invalid();
  if(env.BACKSTAGE_ATLAS_NETWORK_MODE==='dynamic-ip')try{require('./atlasNetworkAdmission').configuration(env);}catch{invalid();}
  if (env.VERCEL_ENV==='production' && env.BACKSTAGE_RUNTIME_ENV!=='production') invalid();
  if (env.VERCEL_ENV && env.VERCEL_ENV!=='production' && env.BACKSTAGE_RUNTIME_ENV==='production') invalid();
  const db=env.MONGODB_DB || env.MONGODB_SPATIAL_DB;
  if (!db || env.MONGODB_DB && env.MONGODB_SPATIAL_DB && env.MONGODB_DB!==env.MONGODB_SPATIAL_DB) invalid();
  try {
    if (env.BACKSTAGE_RUNTIME_ENV==='production') assertRuntimeTarget({...env,MONGODB_DB:db});
    else {
      const actual=target(env.MONGODB_URI,db);
      if (!/^[a-f0-9]{64}$/.test(env.BACKSTAGE_STAGING_TARGET_SHA256||'') || actual!==env.BACKSTAGE_STAGING_TARGET_SHA256 || actual===env.BACKSTAGE_PRODUCTION_TARGET_SHA256) invalid();
    }
  } catch { invalid(); }
}
module.exports = { assertRuntimeConfiguration };
