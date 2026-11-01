const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {setup}=require('./helpers/computationalFixture');
const {createTerritorialStudyService}=require('../services/territorialStudy.service');
const {createHebraCipher}=require('../services/hebraCipher.service');
async function sample(){const {newStudy,normalizeStudy}=await import('../../shared/territorialStudy.mjs');return normalizeStudy({...newStudy('restaurants'),title:"Expansión McDonald's Bogotá — datos sintéticos de integración",restaurant_model:'quick_service',selections:[{id:'a',name:'Candidato sintético A',geometry:{type:'Point',coordinates:[-74.07,4.71]}},{id:'b',name:'Candidato sintético B',geometry:{type:'Point',coordinates:[-74.06,4.72]}}]});}
test('a saved study replays an acknowledged command without duplicating history; changed input with the same command conflicts',async()=>{
 const s=setup(),original=s.infra.getMongoDatabase,db=await original();s.infra.getMongoDatabase=async()=>({...db,collection:name=>({...db.collection(name),createIndex:async()=>''})});
 const cipher=createHebraCipher({HEBRA_ACTIVE_KEY_ID:'isolated-retry',HEBRA_ENCRYPTION_KEYS:JSON.stringify({'isolated-retry':crypto.randomBytes(32).toString('base64')})}),studies=createTerritorialStudyService(s.infra,{cipher}),input=await sample(),key='owned-study-command-1234';
 const first=await studies.save(s.owner,input,{commandKey:key}),again=await studies.save(s.owner,input,{commandKey:key});assert.equal(first.study_id,again.study_id);assert.equal(s.f.data().soi_comparisons.length,1);assert.equal(s.f.data().soi_audit_events.length,1);assert.equal(s.f.data().soi_comparisons[0].study_request_sha256,undefined);await assert.rejects(studies.save(s.owner,{...input,title:'Changed'},{commandKey:key}),{statusCode:409});
});
function fixture(){const s=setup(),cipher=createHebraCipher({HEBRA_ACTIVE_KEY_ID:'fixture',HEBRA_ENCRYPTION_KEYS:JSON.stringify({fixture:crypto.randomBytes(32).toString('base64')})});const publicContext=async()=>({status:'available',geojson:{features:[{type:'Feature',geometry:{type:'Point',coordinates:[-74.07,4.71]},properties:{amenity:'fast_food'}},{type:'Feature',geometry:{type:'Point',coordinates:[-74.07,4.71]},properties:{amenity:'cafe'}}]},source:{name:'Explicit synthetic OSM fixture'},fetchedAt:'2026-10-27T00:00:00Z',limited:true});return{...s,cipher,studies:createTerritorialStudyService(s.infra,{cipher,publicContext})};}
test('Bogota expansion uses the shared geometric core and does not invent private company sales or success probabilities',async()=>{
 const s=fixture(),input=await sample(),result=await s.studies.preview(s.owner,input,{includePublic:true});
 assert(result.result.pairwise[0].distance_m>1500&&result.result.pairwise[0].distance_m<1600);assert.equal(result.result.ranking,null);assert.equal(result.result.commercial_success_probability,null);
 assert.equal(result.result.alternatives[0].property_identified,false);assert.equal(result.result.alternatives[0].environment.restaurant_sample_count,1);assert.equal(result.result.alternatives[0].environment.competitor_coverage_complete,false);assert.deepEqual(Object.keys(result.result.alternatives[0].metrics),[]);
 const coffee=await s.studies.preview(s.owner,{...input,restaurant_model:'coffee'},{includePublic:true});assert.deepEqual(coffee.result.alternatives[0].environment.restaurant_type_filter,['cafe']);
});
test('financial calculations use known exact inputs, preserve zero and refuse to fabricate omitted operating expenses',async()=>{
 const {financialMetrics}=await import('../../shared/territorialStudyAnalysis.mjs');
 const m=financialMetrics({currency:'COP',area_m2:'100',monthly_rent:'12000',purchase_price:'2000000',annual_expenses:'20000',vacancy_pct:'10',monthly_revenue:'10000',monthly_variable_cost:'4000',monthly_fixed_cost:'2000'});
 assert.equal(m.rent_per_m2.value,'120');assert.equal(m.gross_yield_pct.value,'7.2');assert.equal(m.annual_cash_flow.value,'109600');assert.equal(m.net_yield_pct.value,'5.48');assert.equal(m.operating_profit.value,'4000');assert.equal(m.operating_margin_pct.value,'40');assert.equal(m.break_even_revenue.value,'3333.33333333');
 assert.equal(financialMetrics({currency:'COP',monthly_rent:'0',purchase_price:'100'}).gross_yield_pct.value,'0');assert.equal(financialMetrics({currency:'COP',monthly_rent:'5'}).annual_cash_flow,undefined);
 const big=financialMetrics({currency:'COP',monthly_revenue:'9007199254740993',monthly_variable_cost:'1',monthly_fixed_cost:'1'});assert.equal(big.operating_profit.value,'9007199254740991');
 assert.equal(financialMetrics({currency:'COP',monthly_revenue:'100',monthly_variable_cost:'100',monthly_fixed_cost:'10'}).break_even_status.data_status,'infeasible');
});
test('saved studies are encrypted in the existing collection, organization scoped, immutable and reproducibly versioned',async()=>{
 const s=fixture(),input=await sample();input.declared_metrics={a:{currency:'COP',monthly_rent:'1000',area_m2:'10'},b:{currency:'COP',monthly_rent:'3000',area_m2:'10'}};
 const saved=await s.studies.save(s.owner,input);assert.equal(saved.historical,true);assert.equal(saved.result.ranking.ranking[0].id,'a');
 const row=s.f.data().soi_comparisons[0];assert.equal(row.kind,'territorial.study');assert(!JSON.stringify(row).includes(input.title));assert(!row.study&&!row.input&&!row.result);assert.equal(s.f.data().soi_audit_events[0].action,'comparison.territorial_study.saved');
 assert.equal((await s.studies.get(s.owner,saved.study_id)).integrity.verified,true);
 await assert.rejects(s.studies.get(s.other,saved.study_id),{statusCode:404});await assert.rejects(s.studies.get(s.viewer,saved.study_id),{statusCode:403});
 const next=await s.studies.save(s.owner,{...input,title:'Otra versión sintética'},{previousId:saved.study_id});assert.notEqual(next.study_id,saved.study_id);assert.equal(next.previous_study_id,saved.study_id);assert.equal((await s.studies.get(s.owner,saved.study_id)).study.title,input.title);
 row.envelope.data.ciphertext='AAAA';await assert.rejects(s.studies.get(s.owner,saved.study_id),{statusCode:409});
});
test('asset facts require actual organization ownership and historical facts do not change when inventory is recalculated',async()=>{
 const s=fixture(),input=await sample();s.f.data().locations=[{organization_id:10,location_id:1,type:'property',name:'Owned fixture property',geometry:{type:'Point',coordinates:[-74.07,4.71]},metadata:{financial:{currency:'COP',monthly_rent:'1000',area_m2:'20'}}},{organization_id:20,location_id:2,name:'Foreign fixture',geometry:{type:'Point',coordinates:[0,0]}}];
 input.selections[0].asset_id='platform:1';const saved=await s.studies.save(s.owner,input);assert.equal(saved.result.alternatives[0].metrics.rent_per_m2.value,'50');assert(saved.result.alternatives[0].property_identified);
 s.f.data().locations[0].metadata.financial.monthly_rent='2000';const current=await s.studies.recalculate(s.owner,saved.study_id);assert.equal(current.result.alternatives[0].metrics.rent_per_m2.value,'100');assert.equal((await s.studies.get(s.owner,saved.study_id)).result.alternatives[0].metrics.rent_per_m2.value,'50');
 input.selections[0].asset_id='platform:2';await assert.rejects(s.studies.preview(s.owner,input),{statusCode:404});
});
test('public source outage leaves descriptive comparisons available, and absent encryption prevents every persistent mutation',async()=>{
 const s=fixture(),input=await sample(),unavailable=createTerritorialStudyService(s.infra,{cipher:s.cipher,publicContext:async()=>{throw Error('Synthetic outage');}});
 const r=await unavailable.preview(s.owner,input,{includePublic:true});assert.equal(r.result.status,'descriptive_comparison');assert.equal(r.result.alternatives[0].environment.restaurant_sample_count,null);assert.equal(r.result.alternatives[0].environment.status,'unavailable');
 const broken=createTerritorialStudyService(s.infra,{cipher:createHebraCipher({})});await assert.rejects(broken.save(s.owner,input),{statusCode:503});assert.equal(s.f.data().soi_comparisons?.length||0,0);assert.equal(s.f.data().soi_audit_events?.length||0,0);assert.equal(s.f.data().identity_memberships[0].resource_revision,undefined);
});
test('revoked membership and session versions are checked rather than trusting a stored study reference',async()=>{
 const s=fixture(),input=await sample(),saved=await s.studies.save(s.owner,input);s.f.data().identity_memberships[0].role='viewer';await assert.rejects(s.studies.get(s.owner,saved.study_id),{statusCode:403});s.f.data().identity_memberships[0].role='admin';s.f.data().identity_users[0].session_version=1;
 await assert.rejects(s.studies.get({...s.owner,session:{session_version:0}},saved.study_id),{statusCode:401});
});
test('declared currency overrides cannot relabel inventory monetary amounts and every input retains its origin',async()=>{
 const s=fixture(),input=await sample();s.f.data().locations=[{organization_id:10,location_id:1,type:'property',name:'Synthetic mixed currency record',geometry:{type:'Point',coordinates:[-74.07,4.71]},metadata:{financial:{currency:'COP',monthly_rent:'1000000',purchase_price:'200000000',area_m2:'100'}},updated_at:'invalid'}];input.selections[0].asset_id='platform:1';input.declared_metrics={a:{currency:'USD',monthly_rent:'500'}};
 const data=await s.studies.preview(s.owner,input),a=data.result.alternatives[0];assert.equal(a.financial.purchase_price,undefined);assert.equal(a.metrics.gross_yield_pct,undefined);assert.equal(a.metrics.rent_per_m2.value,'5');assert.equal(a.metrics.rent_per_m2.unit,'USD/m²/mes');assert.equal(a.financial_provenance.area_m2.kind,'organization_record');assert.equal(a.financial_provenance.monthly_rent.kind,'user_declared');assert.equal(a.source.record_updated_at,null);assert(a.data_issues.some(i=>i.includes('No se realizó conversión')));
});
test('restaurant samples recognize actual vector subclass contracts as well as Overpass amenity tags without guessing ambiguous food',async()=>{
 const s=fixture(),input=await sample(),properties=[{class:'food',subclass:'fast_food'},{amenity:'fast_food'},{class:'food',subclass:'cafe'},{class:'food',subclass:null},{class:'shop',subclass:'supermarket'}];
 const publicContext=async()=>({status:'available',geojson:{features:properties.map(p=>({type:'Feature',geometry:{type:'Point',coordinates:[-74.07,4.71]},properties:p}))},fetchedAt:'2026-10-27T00:00:00Z',source:{name:'Explicit synthetic vector/Overpass contract fixture'}});
 const studies=createTerritorialStudyService(s.infra,{cipher:s.cipher,publicContext}),r=await studies.preview(s.owner,input,{includePublic:true});assert.equal(r.result.alternatives[0].environment.restaurant_sample_count,2);assert.equal(r.result.alternatives[0].environment.unclassified_food_sample_count,1);
 const coffee=await studies.preview(s.owner,{...input,restaurant_model:'coffee'},{includePublic:true});assert.equal(coffee.result.alternatives[0].environment.restaurant_sample_count,1);assert.equal(coffee.result.alternatives[0].environment.competitor_coverage_complete,false);
});
