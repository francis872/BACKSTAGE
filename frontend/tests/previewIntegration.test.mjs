// Real loopback HTTP proxy + canonical API + real study services.
// MongoDB storage and the hosting protection middleware are explicitly isolated fixtures.
import test from 'node:test';import assert from 'node:assert/strict';import crypto from 'node:crypto';import fs from 'node:fs';import{createRequire}from'node:module';import{transformSync}from'esbuild';
const require=createRequire(import.meta.url),express=require('../../backend/node_modules/express');
test('prepared web proxy preserves protected native study operations, current tenancy and every-request runtime guards',async t=>{
 const previous={};for(const key of ['JWT_SECRET','BACKEND_URL','BACKEND_PROTECTION_BYPASS'])previous[key]=process.env[key];
 process.env.JWT_SECRET=crypto.randomBytes(48).toString('hex');
 t.after(()=>{for(const[key,value]of Object.entries(previous))if(value===undefined)delete process.env[key];else process.env[key]=value;});
 const{createToken}=require('../../backend/auth'),{setup}=require('../../backend/domain/helpers/computationalFixture'),s=setup();
 const{target}=require('../../backend/domain/deploymentTarget'),hebra=crypto.randomBytes(32).toString('base64'),protection=crypto.randomBytes(32).toString('hex');
 const runtime={NODE_ENV:'production',VERCEL:'1',VERCEL_ENV:'preview',BACKSTAGE_RUNTIME_ENV:'staging',JWT_SECRET:process.env.JWT_SECRET,MONGODB_URI:'mongodb+srv://loopback-contract.example.invalid/',MONGODB_DB:'isolated_http_contract',MONGODB_SPATIAL_DB:'isolated_http_contract',SPATIAL_STORE:'atlas'};
 runtime.BACKSTAGE_STAGING_TARGET_SHA256=target(runtime.MONGODB_URI,runtime.MONGODB_DB);
 const cipher=require('../../backend/services/hebraCipher.service').createHebraCipher({HEBRA_ACTIVE_KEY_ID:'isolated',HEBRA_ENCRYPTION_KEYS:JSON.stringify({isolated:hebra})});
 const studies=require('../../backend/services/territorialStudy.service').createTerritorialStudyService(s.infra,{cipher});
 const memberships={getUserMemberships:async userId=>s.f.data().identity_memberships.filter(r=>r.user_id===userId),resolveMembership:require('../../backend/services/organization.service').resolveMembership};
 const api=express();api.use(express.json());api.use('/comparisons',require('../../backend/routes/comparisons.routes').createComparisonsRouter(require('../../backend/services/comparisons.service').createComparisonService(s.infra),memberships,{studies}));api.use(require('../../backend/middleware/errorHandler'));
 const hosting=express(),forwarded=[];hosting.use((req,res,next)=>{forwarded.push(req.headers['x-vercel-protection-bypass']);if(req.headers['x-vercel-protection-bypass']!==protection)return res.status(403).json({error:'Explicit hosting protection fixture'});next();});
 hosting.use(require('../../backend/api').createHandler({getApp:()=>api,environment:()=>runtime,writeFailure:()=>{}}));
 const backend=hosting.listen(0,'127.0.0.1');await new Promise(r=>backend.once('listening',r));t.after(()=>{backend.closeAllConnections();backend.close();});
 process.env.BACKEND_URL='http://127.0.0.1:'+backend.address().port;process.env.BACKEND_PROTECTION_BYPASS=protection;
 const compiled=transformSync(fs.readFileSync(new URL('../api/index.js',import.meta.url),'utf8'),{format:'esm',platform:'node'}).code;
 const proxy=(await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'))).default;
 const web=express();web.use(express.json());web.use((req,res)=>proxy(req,res));const frontend=web.listen(0,'127.0.0.1');await new Promise(r=>frontend.once('listening',r));t.after(()=>{frontend.closeAllConnections();frontend.close();});
 const url='http://127.0.0.1:'+frontend.address().port+'/api/comparisons/studies',token=createToken({user_id:1,organization_id:10,role:'admin'}),headers={'Content-Type':'application/json',Authorization:'Bearer '+token,'X-Organization-Id':'10','x-vercel-protection-bypass':'UNTRUSTED_CLIENT_VALUE'};
 const{newStudy}=await import('../../shared/territorialStudy.mjs'),study={...newStudy('properties'),selections:[{id:'a',name:'Declared synthetic A',geometry:{type:'Point',coordinates:[0,0]}},{id:'b',name:'Declared synthetic B',geometry:{type:'Point',coordinates:[.01,0]}}]};
 assert.equal((await fetch(url)).status,401);
 const preview=await fetch(url+'/preview',{method:'POST',headers,body:JSON.stringify({study})});assert.equal(preview.status,200);assert.equal(preview.headers.get('cache-control'),'no-store');assert(Math.abs((await preview.json()).data.result.pairwise[0].distance_m-1111.9508)<.01);
 const save=await fetch(url,{method:'POST',headers,body:JSON.stringify({study})});assert.equal(save.status,201);const saved=(await save.json()).data;
 const opened=await(await fetch(url+'/'+saved.study_id,{headers})).json();assert.equal(opened.data.historical,true);assert.equal(opened.data.integrity.verified,true);assert.equal(s.f.data().soi_comparisons[0].envelope.algorithm,'AES-256-GCM');
 const foreign={...headers,Authorization:'Bearer '+createToken({user_id:5,organization_id:20,role:'admin'}),'X-Organization-Id':'20'};
 assert.equal((await fetch(url+'/'+saved.study_id,{headers:foreign})).status,404);assert.equal((await fetch(url+'/'+saved.study_id,{headers:{...foreign,'X-Organization-Id':'10'}})).status,403);
 s.f.data().identity_memberships.find(m=>m.user_id===1&&m.organization_id===10).role='viewer';assert.equal((await fetch(url+'/preview',{method:'POST',headers,body:JSON.stringify({study})})).status,403);
 runtime.JWT_SECRET='';assert.equal((await fetch(url,{headers})).status,503);assert(forwarded.length>=7);assert(forwarded.every(value=>value===protection));
});
