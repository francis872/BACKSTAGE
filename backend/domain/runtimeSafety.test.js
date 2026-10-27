const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),crypto=require('node:crypto');
const {assertRuntimeConfiguration}=require('../infrastructure/runtimeConfiguration');
const {target}=require('./deploymentTarget');
const {failureRecord}=require('../infrastructure/safeLogger');
const {createHandler}=require('../api');
const mongo='mongodb+srv://fixture:fixture@cluster.example.invalid/';
const key=crypto.randomBytes(32).toString('hex');
function config(mode='production') {const env={NODE_ENV:'production',JWT_SECRET:key,MONGODB_URI:mongo,MONGODB_DB:mode,MONGODB_SPATIAL_DB:mode,SPATIAL_STORE:'atlas',BACKSTAGE_RUNTIME_ENV:mode};env.BACKSTAGE_PRODUCTION_TARGET_SHA256=target(mongo,'production');env.BACKSTAGE_STAGING_TARGET_SHA256=target(mongo,'staging');return env;}
test('production and Preview configuration cannot omit or bypass target and signing checks',()=>{
 assert.doesNotThrow(()=>assertRuntimeConfiguration(config()));assert.doesNotThrow(()=>assertRuntimeConfiguration({...config('staging'),VERCEL:'1',VERCEL_ENV:'preview'}));
 for(const override of [{JWT_SECRET:''},{JWT_SECRET:'short'},{BACKSTAGE_RUNTIME_ENV:undefined},{MONGODB_URI:''},{MONGODB_SPATIAL_DB:'staging'},{BACKSTAGE_PRODUCTION_TARGET_SHA256:target(mongo,'staging')},{BACKSTAGE_STAGING_TARGET_SHA256:target(mongo,'production')},{VERCEL_ENV:'preview'},{SPATIAL_STORE:'memory'}])assert.throws(()=>assertRuntimeConfiguration({...config(),...override}),e=>e.code==='RUNTIME_CONFIGURATION_INVALID'&&!e.message.includes(key));
 assert.throws(()=>assertRuntimeConfiguration({...config('staging'),VERCEL_ENV:'production'}));
 assert.throws(()=>assertRuntimeConfiguration({...config('staging'),BACKSTAGE_STAGING_TARGET_SHA256:undefined}));
});
test('serverless entry rejects unsafe environments before app loading and preserves valid rewritten query routing',async t=>{
 let loaded=0;const bad=createHandler({environment:()=>({...config(),JWT_SECRET:''}),getApp:()=>{loaded++;throw Error('Must not load');},writeFailure:()=>{}});
 function adapt(handler){return http.createServer((req,res)=>{res.status=n=>{res.statusCode=n;return res;};res.json=v=>res.end(JSON.stringify(v));handler(req,res);});}
 const server=adapt(bad).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>server.close());
 const denied=await fetch(`http://127.0.0.1:${server.address().port}/api/health`);assert.equal(denied.status,503);assert.equal(loaded,0);assert(!JSON.stringify(await denied.json()).includes(key));
 const good=adapt(createHandler({environment:()=>config('staging'),getApp:()=>{loaded++;return(req,res)=>res.json({url:req.url});}})).listen(0,'127.0.0.1');await new Promise(r=>good.once('listening',r));t.after(()=>good.close());
 const r=await fetch(`http://127.0.0.1:${good.address().port}/api/index?__vercel_path=auth/me&probe=kept`);assert.deepEqual(await r.json(),{url:'/auth/me?probe=kept'});assert.equal(loaded,1);
});
test('generic production errors never copy exception content, stack, causes, untrusted names or request IDs to logs',()=>{
 const sentinel='SYNTHETIC_PRIVATE_SENTINEL_NOT_A_REAL_SECRET',err=Object.assign(new Error(sentinel),{code:sentinel,name:sentinel,cause:{token:sentinel},statusCode:500});
 const record=failureRecord('api.request.failed',err,{requestId:sentinel});assert(!JSON.stringify(record).includes(sentinel));assert.equal(record.code,'UNEXPECTED_ERROR');
 const prior=console.error,logs=[];console.error=v=>logs.push(v);let body,status;
 try{require('../middleware/errorHandler')(err,{requestId:sentinel},{status(n){status=n;return this;},json(v){body=v;}},()=>{});}finally{console.error=prior;}
 assert.equal(status,500);assert(!body.error.includes(sentinel));assert.equal(logs.length,1);assert(!logs[0].includes(sentinel));assert(!logs[0].includes('stack'));assert(!logs[0].includes('cause'));
});
