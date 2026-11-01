const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
process.env.JWT_SECRET=crypto.randomBytes(32).toString('hex');
const express=require('express'),{createToken}=require('../auth'),{fixture}=require('./helpers/soiMongoMemoryFixture'),{createHebraCipher}=require('../services/hebraCipher.service'),{createGeoRepositoryService}=require('../services/geoRepository.service');
test('native GeoRepository HTTP enforces signed identity, tenant context, current roles and private audit payloads',async t=>{
 const f=fixture({identity_users:[{user_id:1},{user_id:2}],identity_organizations:[{organization_id:10,status:'active'},{organization_id:20,status:'active'}],identity_memberships:[{organization_id:10,user_id:1,role:'admin'},{organization_id:20,user_id:2,role:'admin'}]});const wrap=db=>({collection:n=>({...db.collection(n),createIndex:async()=>''})}),db=wrap(f.options.database),infra={getMongoDatabase:async()=>db,withMongoTransaction:fn=>f.options.transaction((tx,s)=>fn(wrap(tx),s)),nextId:f.options.nextId,cleanDocument:r=>r};
 const cipher=createHebraCipher({HEBRA_ACTIVE_KEY_ID:'isolated',HEBRA_ENCRYPTION_KEYS:JSON.stringify({isolated:crypto.randomBytes(32).toString('base64')})}),service=createGeoRepositoryService(infra,{cipher});
 const organizations={getUserMemberships:async user=>(await db.collection('identity_memberships').find({user_id:user}).toArray()),resolveMembership:require('../services/organization.service').resolveMembership};
 const logs=[],audit=require('../services/auditLogs.service');t.mock.method(audit,'logAuditEvent',async value=>logs.push(value));delete require.cache[require.resolve('../middleware/auditLogger')];
 const app=express();app.use(express.json(),require('../middleware/auditLogger'));app.use('/api/georepository',require('../routes/geoRepository.routes').createGeoRepositoryRouter(service,organizations));app.use(require('../middleware/errorHandler'));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>server.close());const base='http://127.0.0.1:'+server.address().port+'/api/georepository';
 const tokens=[1,2].map((id)=>createToken({user_id:id,organization_id:id===1?10:20,role:'admin'}));
 const call=(route,{body,user=0,org}={})=>fetch(base+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tokens[user],...(org?{'X-Organization-Id':String(org)}:{})},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal((await fetch(base+'/snapshots')).status,401);assert.equal((await call('/snapshots',{org:20})).status,403);
 const geojson={type:'FeatureCollection',features:[{type:'Feature',properties:{private:'isolated-secret-attribute'},geometry:{type:'Point',coordinates:[-76.66,5.69]}}]};
 const saved=await call('/snapshots',{body:{title:'Isolated dataset',geojson}});assert.equal(saved.status,201);const id=(await saved.json()).data.snapshot_id;assert.equal((await call('/snapshots/'+id)).status,200);assert.equal((await call('/snapshots/'+id,{user:1})).status,404);
 await db.collection('identity_memberships').updateOne({user_id:1,organization_id:10},{$set:{role:'viewer'}});assert.equal((await call('/snapshots',{body:{title:'No privilege',geojson}})).status,403);
 for(let i=0;i<20&&!logs.length;i++)await new Promise(r=>setTimeout(r,5));assert(logs.length);assert(!JSON.stringify(logs).includes('isolated-secret-attribute'));assert(logs.every(r=>r.metadata.body.content==='omitted_for_privacy'));
});
