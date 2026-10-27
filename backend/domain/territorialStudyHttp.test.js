const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
process.env.JWT_SECRET=crypto.randomBytes(32).toString('hex');
const express=require('express'),{createToken}=require('../auth'),{setup}=require('./helpers/computationalFixture');
const {createHebraCipher}=require('../services/hebraCipher.service'),{createTerritorialStudyService}=require('../services/territorialStudy.service');
test('native HTTP studies validate authentication, current roles, encrypted persistence and legacy route separation',async t=>{
 const s=setup(),cipher=createHebraCipher({HEBRA_ACTIVE_KEY_ID:'http_test',HEBRA_ENCRYPTION_KEYS:JSON.stringify({http_test:crypto.randomBytes(32).toString('base64')})}),studies=createTerritorialStudyService(s.infra,{cipher});
 let role='admin';const memberships={getUserMemberships:async()=>[{organization_id:10,role}],resolveMembership:require('../services/organization.service').resolveMembership};
 const app=express();app.use(express.json());app.use('/comparisons',require('../routes/comparisons.routes').createComparisonsRouter(require('../services/comparisons.service').createComparisonService(s.infra),memberships,{studies}));app.use(require('../middleware/errorHandler'));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>server.close());const url=`http://127.0.0.1:${server.address().port}/comparisons`;
 const token=createToken({user_id:1,organization_id:10,role:'admin'}),headers={'Content-Type':'application/json',Authorization:`Bearer ${token}`};
 const {newStudy}=await import('../../shared/territorialStudy.mjs');const study={...newStudy(),selections:[{id:'a',name:'A',geometry:{type:'Point',coordinates:[0,0]}},{id:'b',name:'B',geometry:{type:'Point',coordinates:[0.01,0]}}]};
 assert.equal((await fetch(url+'/studies')).status,401);
 const calculated=await fetch(url+'/studies/preview',{method:'POST',headers,body:JSON.stringify({study})});assert.equal(calculated.status,200);assert(Math.abs((await calculated.json()).data.result.pairwise[0].distance_m-1111.9508)<0.01);
 role='viewer';assert.equal((await fetch(url+'/studies/preview',{method:'POST',headers,body:JSON.stringify({study})})).status,403);role='admin';
 const stored=await fetch(url+'/studies',{method:'POST',headers,body:JSON.stringify({study})});assert.equal(stored.status,201);const saved=(await stored.json()).data;
 assert.equal((await fetch(url+'/studies/'+saved.study_id,{headers})).status,200);assert.equal((await fetch(url+'/'+saved.study_id,{headers})).status,404);
 assert.deepEqual((await(await fetch(url,{headers})).json()).data,[]);assert.equal((await(await fetch(url+'/studies',{headers})).json()).data.length,1);
 assert.equal((await fetch(url+'/studies/preview',{method:'POST',headers,body:JSON.stringify({study:{...study,selections:[study.selections[0],{...study.selections[1],geometry:{type:'Point',coordinates:[500000,4000000]}}]}})})).status,400);
});
test('canonical API mount omits study financial inputs from generic HTTP audit',async t=>{
 const records=[],log=require('../services/auditLogs.service');t.mock.method(log,'logAuditEvent',async e=>records.push(e));
 const site=express(),app=express();app.use(express.json(),require('../middleware/auditLogger'));app.post('/comparisons/studies',(req,res)=>res.json({ok:true}));site.use('/api',app);
 const server=site.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>server.close());
 await fetch(`http://127.0.0.1:${server.address().port}/api/comparisons/studies`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Synthetic confidential study',declared_metrics:{a:{monthly_revenue:'123456789'}}})});
 for(let i=0;i<30&&!records.length;i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(records[0].request_path,'/comparisons/studies');assert.equal(records[0].resource_type,'comparisons');assert.deepEqual(records[0].metadata.body,{content:'omitted_for_privacy'});assert(!JSON.stringify(records).includes('123456789'));assert(!JSON.stringify(records).includes('Synthetic confidential study'));
});
