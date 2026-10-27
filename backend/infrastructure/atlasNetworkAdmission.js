const https = require('node:https');
const net = require('node:net');
const crypto = require('node:crypto');
const { ATLAS } = require('../domain/stagingAtlasTarget');
const { target } = require('../domain/deploymentTarget');
const BASE = 'https://cloud.mongodb.com/api/atlas/v2/groups/' + ATLAS.projectId + '/accessList';
const COMMENT = 'BACKSTAGE managed Preview egress /32';
const TRIAL_COMMENT = 'BACKSTAGE approved egress trial /32';
const TTL_MS = 2 * 60 * 60 * 1000;
const MAX_MANAGED = 40;
function unavailable(reason = 'NETWORK_ADMISSION_UNVERIFIED', status) {
  const error = new Error('La conexión segura con Atlas no está disponible. Intenta nuevamente.');
  error.code = 'ATLAS_NETWORK_UNAVAILABLE'; error.statusCode = 503; error.reason = reason;
  if (Number.isInteger(status)) error.providerStatus = status;
  return error;
}
function publicIPv4(value) {
  if (typeof value !== 'string' || !net.isIPv4(value)) throw unavailable('PUBLIC_IPV4_REQUIRED');
  const [a,b,c] = value.split('.').map(Number);
  if ([0,10,127].includes(a) || a >= 224 || a===100&&b>=64&&b<=127 || a===169&&b===254 || a===172&&b>=16&&b<=31 || a===192&&b===168 || a===192&&b===0&&[0,2].includes(c) || a===198&&[18,19].includes(b) || a===198&&b===51&&c===100 || a===203&&b===0&&c===113) throw unavailable('PUBLIC_IPV4_REQUIRED');
  return value;
}
function configuration(env) {
  try {
    const uri = new URL(env.MONGODB_URI);
    if (env.BACKSTAGE_RUNTIME_ENV!=='staging' || env.VERCEL_ENV!=='preview' || uri.protocol!=='mongodb+srv:' || uri.hostname!==ATLAS.host || uri.port || uri.hash || !uri.password || decodeURIComponent(uri.username)!=='backstage_staging_app' || env.MONGODB_DB!=='backstage_staging_20261027' || env.MONGODB_SPATIAL_DB&&env.MONGODB_SPATIAL_DB!==env.MONGODB_DB || target(env.MONGODB_URI,env.MONGODB_DB)!==env.BACKSTAGE_STAGING_TARGET_SHA256 || !['','/','/'+env.MONGODB_DB].includes(uri.pathname)) throw Error();
    const parameters=new Map();for(const [key,value]of uri.searchParams){const name=key.toLowerCase();if(parameters.has(name))throw Error();parameters.set(name,value);}
    for(const key of ['tls','ssl'])if(parameters.has(key)&&parameters.get(key)!=='true')throw Error();
    for(const key of ['tlsinsecure','tlsallowinvalidcertificates','tlsallowinvalidhostnames','directconnection'])if(parameters.has(key)&&parameters.get(key)!=='false')throw Error();
    if(parameters.has('authsource')&&parameters.get('authsource')!=='admin'||parameters.has('authmechanism')&&parameters.get('authmechanism')!=='SCRAM-SHA-256'||parameters.has('authmechanismproperties'))throw Error();
    const id=env.BACKSTAGE_ATLAS_NETWORK_CLIENT_ID,secret=env.BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET;
    if (!/^mdb_sa_id_[a-fA-F0-9]{24}$/.test(id||'') || typeof secret!=='string' || Buffer.byteLength(secret)<32) throw Error();
    if (env.BACKSTAGE_ATLAS_NETWORK_SECRET_EXPIRES_AT && !(Date.parse(env.BACKSTAGE_ATLAS_NETWORK_SECRET_EXPIRES_AT)>Date.now())) throw Error();
    return {id,secret,key:crypto.createHash('sha256').update(id+'\n'+secret+'\n'+env.BACKSTAGE_STAGING_TARGET_SHA256).digest('hex')};
  } catch { throw unavailable('NETWORK_CONFIGURATION_INVALID'); }
}
function reflectedIP(url, signal) {
  return new Promise((resolve,reject)=>{
    const request=https.get(url,{family:4,signal},response=>{
      if(response.statusCode!==200){response.resume();return reject(unavailable('IP_DISCOVERY_UNAVAILABLE'));}
      let body='';response.on('data',chunk=>{body+=chunk;if(body.length>1024)request.destroy(unavailable('IP_DISCOVERY_INVALID'));});
      response.on('end',()=>{try{let value=body.trim();try{value=JSON.parse(body).ip;}catch{}resolve(publicIPv4(value));}catch{reject(unavailable('IP_DISCOVERY_INVALID'));}});
    });
    request.once('error',()=>reject(unavailable('IP_DISCOVERY_UNAVAILABLE')));
  });
}
async function discoverIPs(signal) {
  return Promise.all([reflectedIP('https://api.ipify.org?format=json',signal),reflectedIP('https://checkip.amazonaws.com/',signal)]);
}
async function requestJSON(url,options) {
  const response=await fetch(url,{...options,redirect:'error'});
  if(response.status===204)return{status:204,data:null};
  const body=await response.text();if(body.length>512*1024)throw unavailable('ATLAS_RESPONSE_INVALID');
  let data;try{data=JSON.parse(body);}catch{throw unavailable('ATLAS_RESPONSE_INVALID',response.status);}
  return {status:response.status,data};
}
function createAtlasNetworkAdmission({request=requestJSON,discover=discoverIPs,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}) {
  let pending=null,pendingKey=null,cachedUntil=0,cachedKey=null,token=null,tokenUntil=0,tokenKey=null,lastStatus='not_checked';
  async function admit(env,config) {
    const signal=AbortSignal.timeout(40000);
    const observations=await discover(signal);
    if(!Array.isArray(observations)||observations.length!==2||observations[0]!==observations[1])throw unavailable('IP_DISCOVERY_DISAGREES');
    const ip=publicIPv4(observations[0]);
    if(!token||tokenKey!==config.key||tokenUntil<=now()+60000){
      const response=await request('https://cloud.mongodb.com/api/oauth/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(config.id+':'+config.secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:'grant_type=client_credentials',signal});
      if(response.status!==200||typeof response.data?.access_token!=='string'||response.data.access_token.length<20||!Number.isFinite(response.data.expires_in)||response.data.expires_in<=60)throw unavailable('ATLAS_AUTH_UNAVAILABLE',response.status);
      token=response.data.access_token;tokenUntil=now()+response.data.expires_in*1000;tokenKey=config.key;
    }
    const api=async(suffix='',method='GET',body)=>{
      const r=await request(BASE+suffix,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.atlas.2023-01-01+json','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal});
      if(![200,201,202,204,404,409].includes(r.status))throw unavailable('ATLAS_ACCESS_LIST_UNAVAILABLE',r.status);
      return r;
    };
    const listed=await api('?itemsPerPage=500'),entries=listed.data?.results;
    if(listed.status!==200||!Array.isArray(entries)||listed.data.totalCount>entries.length||entries.some(e=>['0.0.0.0/0','::/0'].includes(e.cidrBlock)))throw unavailable('NETWORK_POLICY_REJECTED');
    let entry=entries.find(e=>e.ipAddress===ip||e.cidrBlock===ip+'/32');
    const owned=e=>[COMMENT,TRIAL_COMMENT].includes(e?.comment);
    if(entry&&owned(entry)&&entry.deleteAfterDate&&Date.parse(entry.deleteAfterDate)<=now()+120000){const removed=await api('/'+encodeURIComponent(ip),'DELETE');if(![200,202,204,404].includes(removed.status))throw unavailable('ATLAS_ACCESS_LIST_UNAVAILABLE',removed.status);entry=null;}
    let created=false;
    if(!entry){
      if(entries.filter(e=>owned(e)&&e.ipAddress!==ip&&e.cidrBlock!==ip+'/32').length>=MAX_MANAGED)throw unavailable('MANAGED_IP_LIMIT_REACHED');
      const result=await api('','POST',[{ipAddress:ip,deleteAfterDate:new Date(now()+TTL_MS).toISOString(),comment:COMMENT}]);
      if(![200,201,202,409].includes(result.status))throw unavailable('ATLAS_ACCESS_LIST_UNAVAILABLE',result.status);
      const confirmed=await api('/'+encodeURIComponent(ip));
      if(confirmed.status!==200||confirmed.data?.ipAddress!==ip&&confirmed.data?.cidrBlock!==ip+'/32')throw unavailable('ATLAS_ENTRY_UNVERIFIED');
      entry=confirmed.data;created=true;
    }
    if(owned(entry)&&(!Number.isFinite(Date.parse(entry.deleteAfterDate))||Date.parse(entry.deleteAfterDate)<=now()||Date.parse(entry.deleteAfterDate)>now()+TTL_MS+60000))throw unavailable('ATLAS_ENTRY_EXPIRY_UNVERIFIED');
    let active=false;
    for(let attempt=0;attempt<36;attempt++){
      const state=await api('/'+encodeURIComponent(ip)+'/status');
      if(state.status===200&&(state.data?.STATUS==='ACTIVE'||state.data?.status==='ACTIVE')){active=true;break;}
      if(attempt<35)await sleep(1000);
    }
    if(!active)throw unavailable('ATLAS_ACCESS_LIST_PROPAGATING');
    cachedKey=config.key;cachedUntil=Math.min(now()+60000,entry.deleteAfterDate?Date.parse(entry.deleteAfterDate)-60000:Infinity);lastStatus='verified';
    return {mode:'dynamic-ip',verified:true,created,expires_at:entry.deleteAfterDate||null};
  }
  function ensure(env=process.env) {
    if(!env.BACKSTAGE_ATLAS_NETWORK_MODE||env.BACKSTAGE_ATLAS_NETWORK_MODE==='direct')return Promise.resolve({mode:'direct'});
    if(env.BACKSTAGE_ATLAS_NETWORK_MODE!=='dynamic-ip')return Promise.reject(unavailable('NETWORK_CONFIGURATION_INVALID'));
    let config;try{config=configuration(env);}catch(error){return Promise.reject(error);}
    if(cachedKey===config.key&&cachedUntil>now())return Promise.resolve({mode:'dynamic-ip',verified:true,cached:true});
    if(pending){if(pendingKey!==config.key)return Promise.reject(unavailable('NETWORK_CONFIGURATION_CHANGED'));return pending;}
    pendingKey=config.key;pending=admit(env,config).catch(error=>{cachedUntil=0;lastStatus='unavailable';if(error.code==='ATLAS_NETWORK_UNAVAILABLE')throw error;throw unavailable();}).finally(()=>{pending=null;pendingKey=null;});
    return pending;
  }
  return {ensure,invalidate(){cachedUntil=0;},status(){return{mode:'dynamic-ip',status:lastStatus,cache_valid:cachedUntil>now()};}};
}
const service=createAtlasNetworkAdmission();
module.exports={COMMENT,TRIAL_COMMENT,TTL_MS,MAX_MANAGED,publicIPv4,configuration,createAtlasNetworkAdmission,ensureAtlasNetworkAdmission:service.ensure,invalidateAtlasNetworkAdmission:service.invalidate,atlasNetworkStatus:service.status};
