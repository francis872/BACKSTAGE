// Opt-in native API + Atlas verification. Creates only a new owned synthetic test database; never drops databases.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),privateDirectory=path.join(root,'.vercel/stabilization');
require(path.join(root,'backend/node_modules/dotenv')).config({path:path.join(root,'backend/.env')});

async function main(){
 assert(process.argv.includes('--new-owned-test-database'),'Explicit test database creation flag required');
 assert.equal(process.env.BACKSTAGE_RUNTIME_ENV,'staging','Only an explicitly configured test environment is allowed');
 assert(!process.env.VERCEL&&!process.env.VERCEL_ENV,'This verifier only runs locally');
 const source={MONGODB_URI:process.env.MONGODB_URI,MONGODB_DB:process.env.MONGODB_DB,MONGODB_SPATIAL_DB:process.env.MONGODB_SPATIAL_DB,MONGODB_DNS_SERVERS:process.env.MONGODB_DNS_SERVERS};
 const sourceDb=source.MONGODB_DB||source.MONGODB_SPATIAL_DB;assert(source.MONGODB_URI&&sourceDb,'Explicit authorized test connection and database required');
 const authorizedTarget=require(path.join(root,'backend/domain/deploymentTarget')).target(source.MONGODB_URI,sourceDb);
 assert.equal(authorizedTarget,process.env.BACKSTAGE_STAGING_TARGET_SHA256,'Authorized test target must match its fingerprint');
 assert.notEqual(authorizedTarget,process.env.BACKSTAGE_PRODUCTION_TARGET_SHA256,'Production and test targets must differ');
 fs.mkdirSync(privateDirectory,{recursive:true});
 const file=path.join(privateDirectory,'owned-atlas-private.json');let state;
 if(fs.existsSync(file))state=JSON.parse(fs.readFileSync(file));else{state={database:'bs_compare_'+crypto.randomBytes(6).toString('hex'),owner:crypto.randomUUID(),created_at:new Date().toISOString(),jwt:crypto.randomBytes(48).toString('base64url'),hebra:crypto.randomBytes(32).toString('base64'),accounts:[]};fs.writeFileSync(file,JSON.stringify(state,null,2));}
 assert(/^bs_compare_[a-f0-9]{12}$/.test(state.database)&&state.database!==sourceDb);
 const {target}=require(path.join(root,'backend/domain/deploymentTarget'));
 Object.assign(process.env,{NODE_ENV:'production',BACKSTAGE_RUNTIME_ENV:'staging',SPATIAL_STORE:'atlas',MONGODB_URI:source.MONGODB_URI,MONGODB_DB:state.database,MONGODB_SPATIAL_DB:state.database,BACKSTAGE_STAGING_TARGET_SHA256:target(source.MONGODB_URI,state.database),JWT_SECRET:state.jwt,HEBRA_ACTIVE_KEY_ID:'owned_test',HEBRA_ENCRYPTION_KEYS:JSON.stringify({owned_test:state.hebra}),MONGODB_APP_NAME:'backstage-owned-comparator-validation',PROJ_NETWORK:'OFF'});
 delete process.env.VERCEL;delete process.env.VERCEL_ENV;delete process.env.BACKSTAGE_PRODUCTION_TARGET_SHA256;
 process.env.MONGODB_DNS_SERVERS=source.MONGODB_DNS_SERVERS||'1.1.1.1,8.8.8.8';
 const mongo=require(path.join(root,'backend/infrastructure/platformMongo')),db=await mongo.getMongoDatabase({requireSchema:false}),collections=await db.listCollections({},{nameOnly:true}).toArray();
 const marker=collections.length?await db.collection('_backstage_owned_tests').findOne({_id:'territorial-study'}):null;
 if(collections.length)assert.equal(marker?.owner,state.owner,'Refusing a database not owned by this verification');
 else await db.collection('_backstage_owned_tests').insertOne({_id:'territorial-study',owner:state.owner,created_at:new Date(),synthetic:true,retained_for_review:true});
 if(!state.initialized){const init=await mongo.initializeMongo({apply:true,database:db});state.initialized={schema:init.version,collections:init.collections.length};fs.writeFileSync(file,JSON.stringify(state,null,2));}
 const express=require(path.join(root,'backend/node_modules/express')),site=express(),app=require(path.join(root,'backend/index'));
 site.use('/api',require(path.join(root,'backend/api')));site.use(app);const server=site.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const origin='http://127.0.0.1:'+server.address().port;
 async function request(endpoint,body,session){const r=await fetch(origin+'/api'+endpoint,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.token,'X-Organization-Id':String(session.user.organization_id)}:{})},...(body?{body:JSON.stringify(body)}:{})});const value=await r.json();assert(r.ok,'Native request failed: '+endpoint+' status '+r.status+' code '+(value.code||'unavailable'));return value;}
 for(let i=state.accounts.length;i<2;i++){const credentials={email:'owned-comparator-'+crypto.randomUUID()+'@example.invalid',password:crypto.randomBytes(30).toString('base64url'),name:'Synthetic comparator reviewer '+i,organization_name:'Synthetic territorial study '+state.owner.slice(0,8)+' '+i};const account=await request('/auth/register',credentials);state.accounts.push({...credentials,user:account.user});fs.writeFileSync(file,JSON.stringify(state,null,2));}
 const sessions=[];for(const account of state.accounts)sessions.push(await request('/auth/login',{email:account.email,password:account.password}));
 const {newStudy}=await import(require('node:url').pathToFileURL(path.join(root,'shared/territorialStudy.mjs')).href);const study={...newStudy('restaurants'),title:"Expansión McDonald's Bogotá — prueba sintética",restaurant_model:'quick_service',selections:[{id:'bogota:a',name:'Candidato sintético A',geometry:{type:'Point',coordinates:[-74.08,4.65]}},{id:'bogota:b',name:'Candidato sintético B',geometry:{type:'Point',coordinates:[-74.07,4.66]}}]};
 const requestStarted=new Date(),saved=(await request('/comparisons/studies',{study},sessions[0])).data;
 const historical=(await request('/comparisons/studies/'+saved.study_id,null,sessions[0])).data;assert.equal(historical.historical,true);assert.equal(historical.integrity.verified,true);
 const foreign=await fetch(origin+'/api/comparisons/studies/'+saved.study_id,{headers:{Authorization:'Bearer '+sessions[1].token,'X-Organization-Id':String(sessions[1].user.organization_id)}});assert.equal(foreign.status,404);
 const row=await db.collection('soi_comparisons').findOne({comparison_id:saved.study_id});assert.equal(row.envelope.algorithm,'AES-256-GCM');assert(!JSON.stringify(row).includes(study.title));assert(!Object.hasOwn(row,'study'));assert(!Object.hasOwn(row,'result'));
 const audit=await db.collection('soi_audit_events').findOne({action:'comparison.territorial_study.saved',organization_id:sessions[0].user.organization_id});assert(audit,'Domain audit must be persisted');
 let httpAudit;for(let i=0;i<20;i++){httpAudit=await db.collection('soi_audit_events').findOne({action:'create',request_path:'/comparisons/studies',organization_id:sessions[0].user.organization_id,created_at:{$gte:requestStarted}});if(httpAudit)break;await new Promise(r=>setTimeout(r,250));}assert.equal(httpAudit?.metadata?.body?.content,'omitted_for_privacy');
 const result={checked_at:new Date().toISOString(),provider:'MongoDB Atlas authorized test cluster, new owned database',synthetic_records_only:true,schema:state.initialized.schema,collections:state.initialized.collections,native_register_login:true,encrypted_save:true,historical_reopen:true,integrity_verified:true,foreign_organization_status:foreign.status,persisted_without_plaintext_financial_data:true,audit_found:Boolean(audit),http_request_body_omitted:true,dropped_databases:0,existing_database_writes:0,production_modified:false,deployed:false};
 const out=path.join(root,'docs/stabilization/2026-10-27/evidence');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'study-atlas.json'),JSON.stringify(result,null,2));
 fs.writeFileSync(path.join(privateDirectory,'browser-session-private.json'),JSON.stringify({origin,...sessions[0]},null,2));
 fs.writeFileSync(path.join(privateDirectory,'local-server.json'),JSON.stringify({origin,pid:process.pid,synthetic:true},null,2));console.log(JSON.stringify({status:'ready',...result,origin}));
 async function shutdown(){server.closeAllConnections();await new Promise(r=>server.close(r));await mongo.closeMongoConnection();process.exit(0);}process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);if(!process.argv.includes('--serve'))await shutdown();
}
main().catch(e=>{console.error(JSON.stringify({status:'failed',name:e.name,code:e.code||e.statusCode||'OWNED_VALIDATION_FAILED',diagnostic_code:e.diagnostic?.code||null,assertion:e.operator||null}));process.exit(1);});
