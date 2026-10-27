const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),http=require('node:http');
const {ATLAS}=require('./stagingAtlasTarget'),{target}=require('./deploymentTarget'),{publicIPv4,COMMENT,TRIAL_COMMENT,TTL_MS,MAX_MANAGED,createAtlasNetworkAdmission}=require('../infrastructure/atlasNetworkAdmission');
function environment(){const uri=new URL('mongodb+srv://'+ATLAS.host+'/backstage_staging_20261027');uri.username='backstage_staging_app';uri.password=crypto.randomBytes(24).toString('hex');return{NODE_ENV:'production',VERCEL:'1',VERCEL_ENV:'preview',BACKSTAGE_RUNTIME_ENV:'staging',MONGODB_URI:uri.href,MONGODB_DB:'backstage_staging_20261027',MONGODB_SPATIAL_DB:'backstage_staging_20261027',JWT_SECRET:crypto.randomBytes(32).toString('hex'),BACKSTAGE_STAGING_TARGET_SHA256:target(uri.href,'backstage_staging_20261027'),BACKSTAGE_ATLAS_NETWORK_MODE:'dynamic-ip',BACKSTAGE_ATLAS_NETWORK_CLIENT_ID:'mdb_sa_id_'+crypto.randomBytes(12).toString('hex'),BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET:crypto.randomBytes(32).toString('hex')};}
function fixture(initial=[]){let clock=Date.now(),entries=structuredClone(initial),calls=[],discoveries=0,pendingStatuses=0;const ip='100.63.201.115';const request=async(url,options)=>{
 calls.push({url,method:options.method,body:options.body});
 if(url.endsWith('/oauth/token'))return{status:200,data:{access_token:crypto.randomBytes(32).toString('hex'),expires_in:3600}};
 assert(url.startsWith('https://cloud.mongodb.com/api/atlas/v2/groups/'+ATLAS.projectId+'/accessList'));
 if(options.method==='POST'){const created=JSON.parse(options.body);for(const e of created)entries.push({...e,cidrBlock:e.ipAddress+'/32'});return{status:201,data:{results:created}};}
 if(options.method==='DELETE'){entries=entries.filter(e=>e.ipAddress!==ip&&e.cidrBlock!==ip+'/32');return{status:204,data:null};}
 if(url.endsWith('/status'))return{status:200,data:{STATUS:pendingStatuses-->0?'PENDING':'ACTIVE'}};
 if(url.endsWith('?itemsPerPage=500'))return{status:200,data:{results:structuredClone(entries),totalCount:entries.length}};
 const e=entries.find(e=>e.ipAddress===ip||e.cidrBlock===ip+'/32');return e?{status:200,data:structuredClone(e)}:{status:404,data:{}};
 };const options={request,discover:async()=>{discoveries++;return[ip,ip];},now:()=>clock,sleep:async()=>{}};
 return{ip,calls,options,entries:()=>entries,advance:ms=>clock+=ms,now:()=>clock,discoveries:()=>discoveries,pending:n=>pendingStatuses=n};}
test('automatic admission accepts individual public IPv4 only, rejecting broad CIDRs, private and reserved origins',()=>{
 assert.equal(publicIPv4('100.63.201.115'),'100.63.201.115');
 for(const value of ['0.0.0.0/0','100.63.201.115/24','10.0.0.1','127.0.0.1','169.254.1.2','172.16.0.1','192.168.0.1','100.64.0.1','192.0.2.1','198.51.100.2','203.0.113.1','224.1.1.1','::1','invalid'])assert.throws(()=>publicIPv4(value));
});
test('concurrent requests admit one observed /32 with bounded expiry and wait for ACTIVE',async()=>{
 const f=fixture(),s=createAtlasNetworkAdmission(f.options);f.pending(2);const results=await Promise.all([s.ensure(environment()),s.ensure(environment())].map(p=>p.catch(e=>e)));
 // A changed credential set must not share an in-flight grant.
 assert.equal(results[1].code,'ATLAS_NETWORK_UNAVAILABLE');assert.equal(results[0].verified,true);
 const writes=f.calls.filter(c=>c.method==='POST'&&!c.url.endsWith('/oauth/token'));assert.equal(writes.length,1);const [entry]=JSON.parse(writes[0].body);assert.equal(entry.ipAddress,f.ip);assert(!entry.cidrBlock);assert.equal(Date.parse(entry.deleteAfterDate)-f.now(),TTL_MS);assert.equal(entry.comment,COMMENT);assert(f.calls.filter(c=>c.url.endsWith('/status')).length>=3);
});
test('a single runtime shares work and caches admission without retaining tokens in returned status',async()=>{
 const f=fixture(),s=createAtlasNetworkAdmission(f.options),env=environment();const values=await Promise.all(Array.from({length:12},()=>s.ensure(env)));assert(values.every(v=>v.verified));assert.equal(f.discoveries(),1);assert.equal((await s.ensure(env)).cached,true);assert.equal(f.discoveries(),1);assert(!JSON.stringify(s.status()).includes(env.BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET));
});
test('manual network entries are preserved and only an expiring owned /32 is renewed',async()=>{
 const clock=Date.now(),manual={ipAddress:'8.8.8.8',cidrBlock:'8.8.8.8/32',comment:'Owner entry'},owned={ipAddress:'100.63.201.115',cidrBlock:'100.63.201.115/32',comment:TRIAL_COMMENT,deleteAfterDate:new Date(clock+60000).toISOString()};
 const f=fixture([manual,owned]),s=createAtlasNetworkAdmission(f.options);await s.ensure(environment());assert.equal(f.calls.filter(c=>c.method==='DELETE').length,1);assert.deepEqual(f.entries().find(e=>e.ipAddress===manual.ipAddress),manual);assert.equal(f.entries().find(e=>e.ipAddress===f.ip).comment,COMMENT);
 const g=fixture([{ipAddress:f.ip,cidrBlock:f.ip+'/32',comment:'Owner permanent entry'}]);await createAtlasNetworkAdmission(g.options).ensure(environment());assert.equal(g.calls.filter(c=>['POST','DELETE'].includes(c.method)&&!c.url.endsWith('/oauth/token')).length,0);
});
test('disagreeing IP reflectors or provider errors never fall back to a broad access rule or disclose credentials',async()=>{
 const env=environment(),f=fixture(),writes=[];
 const s=createAtlasNetworkAdmission({...f.options,discover:async()=>['1.1.1.1','8.8.8.8']});await assert.rejects(s.ensure(env),e=>e.reason==='IP_DISCOVERY_DISAGREES');assert.equal(f.calls.length,0);
 const failed=createAtlasNetworkAdmission({...f.options,request:async(url,options)=>{writes.push(options);throw Error(env.MONGODB_URI+env.BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET);}});await assert.rejects(failed.ensure(env),e=>e.code==='ATLAS_NETWORK_UNAVAILABLE'&&!JSON.stringify(e).includes(env.BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET)&&!String(e).includes(env.MONGODB_URI));assert(!writes.some(r=>r.body?.includes('0.0.0.0/0')));
});
test('production, foreign resources, mismatched identities and missing network credentials fail before provider calls',async()=>{
 const env=environment();for(const change of [{BACKSTAGE_RUNTIME_ENV:'production'},{VERCEL_ENV:'production'},{MONGODB_DB:'other'},{BACKSTAGE_STAGING_TARGET_SHA256:''},{BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET:''}]){const f=fixture();await assert.rejects(createAtlasNetworkAdmission(f.options).ensure({...env,...change}));assert.equal(f.calls.length,0);}
 const uri=new URL(env.MONGODB_URI);uri.hostname='foreign.mongodb.net';const f=fixture();await assert.rejects(createAtlasNetworkAdmission(f.options).ensure({...env,MONGODB_URI:uri.href,BACKSTAGE_STAGING_TARGET_SHA256:target(uri.href,env.MONGODB_DB)}));assert.equal(f.calls.length,0);
 for(const query of ['tls=false','tlsInsecure=true','authSource=foreign','tls=true&TLS=false']){const changed=new URL(env.MONGODB_URI);changed.search=query;const g=fixture();await assert.rejects(createAtlasNetworkAdmission(g.options).ensure({...env,MONGODB_URI:changed.href}));assert.equal(g.calls.length,0);}
});
test('a managed-entry limit or any worldwide rule blocks admission instead of widening the network',async()=>{
 const entries=Array.from({length:MAX_MANAGED},(_,i)=>({ipAddress:'8.1.1.'+(i+1),cidrBlock:'8.1.1.'+(i+1)+'/32',comment:COMMENT,deleteAfterDate:new Date(Date.now()+TTL_MS).toISOString()}));
 for(const initial of [entries,[{cidrBlock:'0.0.0.0/0'}]]){const f=fixture(initial);await assert.rejects(createAtlasNetworkAdmission(f.options).ensure(environment()));assert.equal(f.calls.filter(c=>c.method==='POST'&&!c.url.endsWith('/oauth/token')).length,0);}
});
test('API dispatch waits for network admission and returns a safe retryable 503 on failure',async t=>{
 const {createHandler}=require('../api');let loaded=0;const env=environment(),error=Object.assign(Error('private provider response'),{code:'ATLAS_NETWORK_UNAVAILABLE'});
 const handler=createHandler({environment:()=>env,getApp:()=>{loaded++;return()=>{};},admitNetwork:async()=>{throw error;},writeFailure:()=>{}}),server=http.createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const result=await fetch('http://127.0.0.1:'+server.address().port+'/api/assets');assert.equal(result.status,503);assert.equal(result.headers.get('retry-after'),'5');assert.equal((await result.json()).code,'ATLAS_NETWORK_UNAVAILABLE');assert.equal(loaded,0);
});
