const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const composer=require('./dorseyComposer'),registry=require('../infrastructure/dorseyCatalog'),{canonicalJson}=require('../services/intelligenceContract.service');
const clone=value=>structuredClone(value);
const kinds={self:'identity',feed:'feed',map:'map',projects:'project',assets:'asset',comparison:'comparison',organization:'organization'};
const bindings=()=>Object.fromEntries(registry.RESOURCE_KEYS.map(key=>[key,{kind:kinds[key],id:key==='map'?'base':key==='self'?'7':key==='projects'?'42':'collection'}]));
function world(overrides={}){return composer.composeWorld({identity:{user_id:7},context:{kind:'organization',id:'12'},task:registry.getTask('read-feed'),intent:{tasks:['read-feed']},resourceBindings:bindings(),authorize:()=>true,versions:{policy:'policy-fixture',membership:3,resource:2},...overrides});}
const variant=(catalog,id)=>catalog.variants.find(item=>item.id===id);
const rehash=manifest=>{const{id,world_id,integrity,...body}=manifest,digest=crypto.createHash('sha256').update(canonicalJson(body)).digest('hex');return{...manifest,id:'dorsey_'+digest,world_id:'dorsey_'+digest,integrity:{algorithm:'SHA-256',sha256:digest}};};

test('[DORSEY math] weighted relevance, normalized cost and objective match independent known arithmetic',()=>{
 const result=world({preferences:{boosted:['feed.read']},profile:{tasks:['read-feed']}}),feed=result.selection.scores['feed.read'],account=result.selection.scores['account.read'];
 assert(Math.abs(feed.relevance-.95)<1e-12);
 const cost=(120/1024+18/128+12/100)/3;
 assert(Math.abs(feed.normalized_cost-cost)<1e-12);assert.equal(feed.normalized_complexity,.4);
 assert(Math.abs(feed.utility-(.95-.10*cost-.05*.4))<1e-12);
 assert.deepEqual(result.selected,['account.read','feed.read']);assert(Math.abs(result.selection.objective-(account.utility+feed.utility-.04*2))<1e-12);
 assert.equal(result.status,'ready');assert.equal(result.selection.global_optimality_claimed,false);
});

test('[DORSEY permission invariant] profiles, preferences and scores cannot create eligibility or optional editing rights',()=>{
 const result=world({context:{kind:'personal',id:'7'},profile:{tasks:['read-feed','manage-organization','professional-work']},preferences:{pinned:['organization.read','projects.read','feed.read']},authorize:({resourceKey,action})=>['self','feed','map'].includes(resourceKey)&&action==='read'});
 assert.equal(result.selection.variables['organization.read'].e,0);assert.equal(result.selection.variables['projects.read'].e,0);
 assert.equal(result.selection.variables['feed.read'].e,1);assert(result.selected.includes('feed.read'));
 assert(result.components.find(item=>item.id==='feed.read').actions.every(action=>action.action==='read'));
 assert(result.selection.reasons.some(reason=>reason.id==='projects.read'&&reason.code==='pinned_unavailable'));
 const denied=world({authorize:()=>Promise.resolve(true)});assert.equal(denied.status,'infeasible');assert(denied.components.length===0);
 const errored=world({authorize:()=>{throw Error('private context details');}});assert(!JSON.stringify(errored).includes('private context details'));assert.equal(errored.status,'infeasible');
});

test('[DORSEY context] a project collaborator receives only the canonical bound project and a read variant',()=>{
 const resources=bindings();resources.projects={kind:'project',id:'42',record:{secret:'MUST_NOT_APPEAR'}};
 const result=world({context:{kind:'project',id:'42'},task:registry.getTask('professional-work'),intent:{tasks:['professional-work']},resourceBindings:resources,authorize:({resourceKey,action})=>['self','map','projects'].includes(resourceKey)&&action==='read'});
 assert.equal(result.status,'ready');assert(result.selected.includes('projects.read'));assert(result.selected.includes('explorer.read'));assert(!result.selected.includes('assets.read'));assert(!result.selected.includes('organization.read'));
 assert.deepEqual(result.components.find(item=>item.id==='projects.read').resource_refs,[{key:'projects',kind:'project',id:'42'}]);assert(!JSON.stringify(result).includes('MUST_NOT_APPEAR'));
 assert.equal(result.components.find(item=>item.id==='projects.read').actions.some(action=>action.action==='update'),false);
});

test('[DORSEY dependency] an unauthorized mandatory dependency removes its dependent without relaxing task coverage',()=>{
 const result=world({task:registry.getTask('manage-projects'),intent:{tasks:['manage-projects']},authorize:({resourceKey,action})=>resourceKey!=='map'&&action==='read'});
 assert.equal(result.selection.variables['explorer.read'].e,0);assert.equal(result.selection.variables['projects.read'].e,0);assert.equal(result.status,'infeasible');assert.equal(result.fallback.task_completed,false);
 assert(result.selection.reasons.some(reason=>reason.id==='projects.read'&&reason.code==='mandatory_dependency_unavailable'));
 assert(result.selection.missing_requirements.some(requirement=>requirement.key==='projects'));assert(!result.navigation.items.some(item=>item.component==='projects'));
});

test('[DORSEY contracts] unknown components, services, incompatible DTOs, missing IDs, cycles and contradictory dependencies fail registration',()=>{
 for(const mutate of [catalog=>variant(catalog,'feed.read').component='generated-javascript',catalog=>variant(catalog,'feed.read').services[0].id='private-query',catalog=>variant(catalog,'feed.read').services[0].version='unavailable',catalog=>variant(catalog,'feed.read').minimum[0].action='sign',catalog=>variant(catalog,'feed.read').compositionDepends=['missing.read'],catalog=>{variant(catalog,'feed.read').compositionDepends=['account.read'];variant(catalog,'account.read').runtimeDepends=['feed.read'];},catalog=>variant(catalog,'projects.read').incompatible=['explorer.read'],catalog=>catalog.variants.push(clone(catalog.variants[0]))]){const catalog=clone(registry.CATALOG);mutate(catalog);assert.throws(()=>composer.validateCatalog(catalog),{code:'DORSEY_CATALOG_INVALID'});}
 const services=clone(registry.SERVICES);services['feed.entries'].output='missing-contract';assert.throws(()=>composer.validateCatalog(registry.CATALOG,{services}),{code:'DORSEY_CATALOG_INVALID'});
 for(const entry of Object.values(registry.COMPONENTS))assert(fs.existsSync(path.resolve(__dirname,'../..',entry.source)),'Registered frontend component must exist');
 for(const contract of Object.values(registry.CONTRACTS))assert(fs.existsSync(path.resolve(__dirname,'../..',contract.validation_source)),'A registered native DTO must identify its real validator');
 for(const service of Object.values(registry.SERVICES))for(const operation of service.operations)assert.equal(service.effects[operation],operation==='read'?'read-only':operation==='analyze'?'compute-on-explicit-command':'business-write-on-explicit-command');
});

test('[DORSEY resource budgets] composition differs from materialization; only the active closure and static preload consume shared budgets',()=>{
 const result=world({task:registry.getTask('compare'),intent:{tasks:['compare']},preferences:{pinned:['projects.read','comparison.read']},budgets:{network_kb:1200,memory_mb:140,compute_ms:200,visual:10}});
 const fullMemory=result.selected.reduce((sum,id)=>sum+variant(registry.CATALOG,id).costs.memory_mb,0);
 assert(fullMemory>140);assert.equal(result.navigation.entry,'comparison.read');assert.deepEqual(result.load_plan.materialized,['comparison.read','explorer.read']);assert.equal(result.load_plan.usage.materialized.memory_mb,128);assert.equal(result.load_plan.usage.materialized.visual,10);
 for(const key of ['network_kb','memory_mb','compute_ms','visual'])assert(result.load_plan.usage.total[key]<=result.load_plan.budgets[key]);
 assert(result.load_plan.deferred.includes('projects.read'));assert(result.load_plan.stages.some(stage=>stage.entry==='projects.read'&&stage.usage.memory_mb===120));
 assert.equal(result.selection.variables['projects.read'].x,1);assert.equal(result.selection.variables['projects.read'].z,0);
});

test('[DORSEY staged loads] multiple task requirements can load in bounded views while an unstageable tool returns an honest fallback',()=>{
 const staged=world({task:registry.getTask('build-home'),intent:{tasks:['build-home']}});assert.equal(staged.status,'staged');assert.equal(staged.selection.requirements_satisfied,true);assert(staged.load_plan.stages.some(stage=>stage.entry==='projects.read'));
 const limited=world({task:registry.getTask('explore'),intent:{tasks:['explore']},budgets:{network_kb:80,memory_mb:20,compute_ms:10,visual:4}});
 assert.equal(limited.status,'infeasible');assert.equal(limited.fallback.task_completed,false);assert.equal(limited.navigation.entry,'account.read');assert(!limited.navigation.items.some(item=>item.component==='explorer'));assert(limited.selection.reasons.some(reason=>reason.id==='explorer.read'&&reason.code==='runtime_budget_insufficient'));
 const zero=world({budgets:{network_kb:0,memory_mb:0,compute_ms:0,visual:0}});assert.equal(zero.status,'infeasible');assert.equal(zero.navigation.entry,null);assert.deepEqual(zero.load_plan.materialized,[]);
});

test('[DORSEY stability] positive Hamming hysteresis preserves an otherwise removable compatible capability',()=>{
 const input={context:{kind:'personal',id:'7'},task:registry.getTask('profile'),intent:{tasks:['profile']},profile:{tasks:['read-feed']},configuration:{lambda:.4,mu:.1,nu:.1}};
 const cold=world(input),previous=world({...input,previousSelected:['feed.read']});assert(!cold.selected.includes('feed.read'));assert(previous.selected.includes('feed.read'));assert(previous.selection.scores['feed.read'].utility<0);
});

test('[DORSEY reproducibility] equal set-like inputs, versions and grants produce exact manifests with stable tie breaks',()=>{
 const input={preferences:{pinned:['projects.read','feed.read'],boosted:['comparison.read','assets.read']},previousSelected:['feed.read','account.read']},first=world(input),catalog=clone(registry.CATALOG);catalog.variants.reverse();
 const second=world({...input,catalog,preferences:{pinned:['feed.read','projects.read'],boosted:['assets.read','comparison.read']},previousSelected:['account.read','feed.read']});assert.deepEqual(first,second);
 assert.match(first.world_id,/^dorsey_[a-f0-9]{64}$/);assert.notEqual(world({...input,versions:{policy:'changed'}}).world_id,first.world_id);assert.notEqual(world({...input,identity:{user_id:8}}).world_id,first.world_id);
});

test('[DORSEY preloading] speculative plans contain only registered static modules, no writes, and honor data-saving and residual budgets',()=>{
 const result=world();assert(result.load_plan.preload.length>0);
 for(const item of result.load_plan.preload){assert.equal(item.kind,'static');assert.deepEqual(item.business_operations,[]);assert.equal(item.priority_unit,'deterministic_score_not_probability');assert(!result.load_plan.materialized.includes(item.id));}
 assert.equal(result.load_plan.preload_can_activate,false);assert.equal(result.load_plan.activation,'explicit_navigation_only');assert.equal(result.load_plan.preload_concurrency,2);
 const saved=world({preferences:{saveData:true}});assert.deepEqual(saved.load_plan.preload,[]);assert.equal(saved.load_plan.preload_concurrency,0);assert.equal(saved.navigation.entry,result.navigation.entry);
 const tight=world({budgets:{network_kb:120,memory_mb:18,compute_ms:12,visual:4}});assert.deepEqual(tight.load_plan.preload,[]);
});

test('[DORSEY extensibility] a new profession is a set of task signals, without a profession-specific dashboard or authorization branch',()=>{
 const baker=world({task:registry.getTask('explore'),intent:{tasks:['explore']},profile:{tasks:['explore','compare']}}),firefighter=world({task:registry.getTask('explore'),intent:{tasks:['explore']},profile:{tasks:['explore','manage-assets']}});
 assert.equal(baker.navigation.entry,'explorer.read');assert.equal(firefighter.navigation.entry,'explorer.read');assert(baker.components.every(component=>registry.COMPONENTS[component.component]));assert(firefighter.components.every(component=>registry.COMPONENTS[component.component]));
 const absent=clone(registry.CATALOG);variant(absent,'explorer.read').implemented=false;const result=world({catalog:absent,task:registry.getTask('explore'),intent:{tasks:['explore']}});assert.equal(result.selection.variables['explorer.read'].e,0);assert(!result.components.some(item=>item.component==='explorer'));assert.equal(result.status,'infeasible');
});

test('[DORSEY manifest boundary] tampered code, navigation, resource fields, runtime bits and speculative side effects are rejected even with a recomputed hash',()=>{
 const good=world();assert.equal(composer.validateManifest(good),good);
 for(const change of [value=>value.executable='alert(1)',value=>value.components[0].code='eval(1)',value=>value.navigation.items[0].url='https://foreign.example.invalid',value=>value.load_plan.preload[0].business_operations.push('create-project'),value=>value.components[0].resource_refs[0].record={private:true},value=>value.selection.variables['organization.read'].z=1,value=>value.load_plan.budgets.memory_mb=0,value=>value.navigation.entry='arbitrary-script']){const changed=clone(good);change(changed);assert.throws(()=>composer.validateManifest(rehash(changed)),{code:'DORSEY_MANIFEST_INVALID'});}
});

test('[DORSEY invalid inputs] missing resource bindings, unsafe configuration and malformed budgets are never replaced with permissions or arbitrary defaults',()=>{
 assert.equal(world({resourceBindings:{}}).status,'infeasible');
 assert.equal(registry.getTask('constructor'),null);assert.equal(registry.getTask('__proto__'),null);
 for(const input of [{budgets:{memory_mb:-1}},{budgets:{network_kb:Infinity}},{configuration:{weights:{intent:1,task:1}}},{configuration:{normalization:{memory_mb:0}}},{configuration:{weights:1}},{preferences:{pinned:['feed.read','feed.read']}},{identity:{user_id:NaN}},{task:{id:'empty',requirements:[]}},{versions:{policy:{claimed:true}}},{intent:{tasks:['read-feed'],activate:true}}])assert.throws(()=>world(input));
});
