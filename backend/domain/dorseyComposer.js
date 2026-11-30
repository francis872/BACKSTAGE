// Framework-independent DORSEY composition. Authorization is a server-owned
// decision supplied to this pure function; scores can never substitute it.
const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');
const { canonicalJson } = require('../services/intelligenceContract.service');
const registry = require('../infrastructure/dorseyCatalog');

/** @typedef {{kind:'personal'|'project'|'organization',id:string}} Context */
/** @typedef {{network_kb:number,memory_mb:number,compute_ms:number,visual:number}} Costs */
/** @typedef {{resourceKey:string,action:string,serviceId:string,label?:string}} Operation */
/** @typedef {{id:string,minimum:Operation[],optional:Operation[],component:string,costs:Costs,compositionDepends:string[],runtimeDepends:string[]}} Variant */
const SCHEMA_VERSION = 'dorsey-world-1';
const RESOURCE_DIMENSIONS = Object.freeze(['network_kb', 'memory_mb', 'compute_ms']);
const DIMENSIONS = Object.freeze([...RESOURCE_DIMENSIONS, 'visual']);
const ACTIONS = new Set(['read','create','update','publish','sign','manage','analyze']);
const CONTEXTS = new Set(['personal','project','organization']);
const DEFAULT_BUDGETS = Object.freeze({ network_kb: 1200, memory_mb: 140, compute_ms: 200, visual: 10 });
const DEFAULT_CONFIGURATION = Object.freeze({
  weights: Object.freeze({ intent: .50, task: .25, preferences: .20, profile: .05 }),
  lambda: .10, mu: .05, nu: .04,
  normalization: Object.freeze({ network_kb: 1024, memory_mb: 128, compute_ms: 100, visual: 10 }),
  preloadConcurrency: 2,
});
const ID = /^[a-z][a-z0-9.-]{0,79}$/;
const own = (value,key) => Object.hasOwn(value,key);
const same = (a,b) => canonicalJson(a) === canonicalJson(b);
const hash = value => crypto.createHash('sha256').update(canonicalJson(value)).digest('hex');
const sorted = values => [...new Set(values)].sort();
const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
function reject(code,message='El contrato de composición no es válido.',status=400) { const error=new ApiError(status,message);error.code=code;throw error; }
function object(value) { return value && typeof value==='object' && !Array.isArray(value) && [Object.prototype,null].includes(Object.getPrototypeOf(value)); }
function keys(value,allowed,code='DORSEY_INPUT_INVALID') { if(!object(value)||Object.keys(value).some(key=>!allowed.includes(key)))reject(code); }
function identifier(value) { return typeof value==='string' && ID.test(value); }
function strings(values,max=128) { return Array.isArray(values) && values.length<=max && values.every(identifier) && new Set(values).size===values.length; }
function costs(value) { return object(value) && Object.keys(value).length===4 && DIMENSIONS.every(key=>finite(value[key])); }
function contextValue(value) {
  keys(value,['kind','id']);
  if(!CONTEXTS.has(value.kind)||typeof value.id!=='string'||!value.id.length||value.id.length>120||/[\x00-\x1f]/.test(value.id))reject('DORSEY_CONTEXT_INVALID');
  return {kind:value.kind,id:value.id};
}
function configuration(input={}) {
  keys(input,['weights','lambda','mu','nu','normalization','preloadConcurrency']);
  if(own(input,'weights')&&!object(input.weights)||own(input,'normalization')&&!object(input.normalization))reject('DORSEY_CONFIGURATION_INVALID');
  const value={...DEFAULT_CONFIGURATION,...input,weights:{...DEFAULT_CONFIGURATION.weights,...input.weights},normalization:{...DEFAULT_CONFIGURATION.normalization,...input.normalization}};
  keys(value.weights,['intent','task','preferences','profile']);keys(value.normalization,DIMENSIONS);
  if(!Object.values(value.weights).every(finite)||Math.abs(Object.values(value.weights).reduce((a,b)=>a+b,0)-1)>1e-10||!['lambda','mu','nu'].every(key=>finite(value[key]))||!DIMENSIONS.every(key=>finite(value.normalization[key])&&value.normalization[key]>0)||!Number.isInteger(value.preloadConcurrency)||value.preloadConcurrency<1||value.preloadConcurrency>4)reject('DORSEY_CONFIGURATION_INVALID');
  return value;
}
function compatible(ids,byId) {
  for(const id of ids)for(const other of byId.get(id).incompatible)if(ids.has(other))return false;
  return true;
}
function closure(id,byId,mode='composition',result=new Set()) {
  if(result.has(id))return result;result.add(id);
  const item=byId.get(id),edges=mode==='runtime'?item.runtimeDepends:[...item.compositionDepends,...item.runtimeDepends];
  for(const dependency of edges)closure(dependency,byId,mode,result);
  return result;
}
/** Validate a server registration, including its contracts and mandatory DAG. */
function validateCatalog(catalog=registry.CATALOG,{components=registry.COMPONENTS,services=registry.SERVICES,contracts=registry.CONTRACTS}={}) {
  const invalid=()=>reject('DORSEY_CATALOG_INVALID','El registro de capacidades requiere revisión.',503);
  if(!object(catalog)||typeof catalog.version!=='string'||!catalog.version||!Array.isArray(catalog.variants)||!catalog.variants.length||catalog.variants.length>128||!strings(catalog.baseline)||!catalog.baseline.length||!object(components)||!object(services))invalid();
  const byId=new Map();
  for(const item of catalog.variants){
    if(!object(item)||!identifier(item.id)||byId.has(item.id)||typeof item.version!=='string'||!item.version||typeof item.purpose!=='string'||!item.purpose||typeof item.implemented!=='boolean'||!own(components,item.component)||!strings(item.tasks)||!Array.isArray(item.contexts)||!item.contexts.length||item.contexts.some(kind=>!CONTEXTS.has(kind))||new Set(item.contexts).size!==item.contexts.length||!costs(item.costs))invalid();
    for(const key of ['compositionDepends','runtimeDepends','optionalDepends','incompatible'])if(!strings(item[key]))invalid();
    if(!object(item.coverage)||Object.entries(item.coverage).some(([key,value])=>!identifier(key)||!finite(value)||value>1))invalid();
    if(!Array.isArray(item.services)||!item.services.length||item.services.length>16||!Array.isArray(item.minimum)||!item.minimum.length||!Array.isArray(item.optional)||item.minimum.length+item.optional.length>32)invalid();
    const declared=new Set();
    for(const entry of item.services){
      const known=services[entry.id];
      if(!object(entry)||declared.has(entry.id)||!known||entry.version!==known.version||!Array.isArray(known.operations)||!known.operations.every(action=>ACTIONS.has(action))||!known.input||!known.output||contracts&&(!own(contracts,known.input)||!own(contracts,known.output)))invalid();
      declared.add(entry.id);
    }
    for(const op of [...item.minimum,...item.optional])if(!object(op)||!registry.RESOURCE_KEYS.includes(op.resourceKey)||!ACTIONS.has(op.action)||!declared.has(op.serviceId)||!services[op.serviceId].operations.includes(op.action))invalid();
    if(!object(item.preload)||typeof item.preload.allowed!=='boolean'||item.preload.kind!=='static'||!costs(item.preload.costs)||item.preload.costs.visual!==0||!object(item.persistence)||!object(item.data)||typeof item.data.required!=='boolean'||!['empty','deny'].includes(item.data.onMissing)||!['show-date-and-limitations','deny'].includes(item.data.onStale))invalid();
    byId.set(item.id,item);
  }
  for(const item of catalog.variants)for(const id of [...item.compositionDepends,...item.runtimeDepends,...item.optionalDepends,...item.incompatible])if(!byId.has(id)||id===item.id)invalid();
  if(catalog.baseline.some(id=>!byId.has(id)))invalid();
  const colors=new Map();
  const visit=id=>{if(colors.get(id)===1)invalid();if(colors.get(id)===2)return;colors.set(id,1);for(const dependency of [...byId.get(id).compositionDepends,...byId.get(id).runtimeDepends])visit(dependency);colors.set(id,2);};
  for(const id of byId.keys())visit(id);
  for(const id of byId.keys())if(!compatible(closure(id,byId),byId))invalid();
  const basic=new Set();for(const id of catalog.baseline)for(const member of closure(id,byId))basic.add(member);if(!compatible(basic,byId))invalid();
  return structuredClone(catalog);
}
function normalizePreferences(input={}) {
  keys(input,['pinned','hidden','boosted','entry','saveData']);
  const result={pinned:[],hidden:[],boosted:[],entry:null,saveData:false,...input};
  if(!['pinned','hidden','boosted'].every(key=>strings(result[key]))||result.entry!==null&&!identifier(result.entry)||typeof result.saveData!=='boolean')reject('DORSEY_PREFERENCES_INVALID');
  for(const key of ['pinned','hidden','boosted'])result[key]=sorted(result[key]);return result;
}
function taskValue(task) {
  if(typeof task==='string')task=registry.getTask(task);
  if(!object(task)||!identifier(task.id)||!Array.isArray(task.requirements)||!task.requirements.length||task.requirements.length>32)reject('DORSEY_TASK_INVALID');
  const seen=new Set();
  for(const requirement of task.requirements){if(!object(requirement)||!identifier(requirement.key)||seen.has(requirement.key)||!finite(requirement.min)||requirement.min<=0||requirement.min>128)reject('DORSEY_TASK_INVALID');seen.add(requirement.key);}
  return{id:task.id,requirements:task.requirements.map(value=>({key:value.key,min:value.min})).sort((a,b)=>a.key.localeCompare(b.key)),...(identifier(task.entry)?{entry:task.entry}:{}),...(typeof task.label==='string'?{label:task.label.slice(0,120)}:{}),limitations:Array.isArray(task.limitations)?task.limitations.filter(value=>typeof value==='string').map(value=>value.slice(0,500)).slice(0,12):[]};
}
function resourceReference(key,bindings) {
  const value=bindings[key];
  if(!object(value)||typeof value.kind!=='string'||!identifier(value.kind)||!['string','number'].includes(typeof value.id)||!String(value.id).length||String(value.id).length>120||/[\x00-\x1f]/.test(String(value.id)))return null;
  return{key,kind:value.kind,id:String(value.id)};
}
function consumption(ids,byId,preload=false) {
  const result=Object.fromEntries(DIMENSIONS.map(key=>[key,0]));for(const id of sorted(ids)){const cost=preload?byId.get(id).preload.costs:byId.get(id).costs;for(const key of DIMENSIONS)result[key]+=cost[key];}return result;
}
const fits=(usage,budget)=>DIMENSIONS.every(key=>usage[key]<=budget[key]+1e-9);
const combine=(first,second)=>Object.fromEntries(DIMENSIONS.map(key=>[key,first[key]+second[key]]));
const overlap=(tasks,signals)=>signals.length?tasks.filter(task=>signals.includes(task)).length/Math.max(1,signals.length):0;
function safeVersions(input) {
  if(!object(input)||Object.keys(input).length>20||Object.entries(input).some(([key,value])=>!identifier(key)||!['string','number','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value)||String(value).length>160))reject('DORSEY_VERSIONS_INVALID');
  return Object.fromEntries(Object.keys(input).sort().map(key=>[key,input[key]]));
}
/** Compose a reproducible world; this function performs no I/O or writes. */
function composeWorld({catalog=registry.CATALOG,context,task,intent={},preferences={},profile={},previousSelected=[],budgets={},authorize,versions={},resourceBindings={},configuration:settings={},dataAvailability={},identity=null,registrations}={}) {
  const registration=validateCatalog(catalog,registrations),byId=new Map(registration.variants.map(item=>[item.id,item])),items=[...byId.values()].sort((a,b)=>a.id.localeCompare(b.id));
  const current=contextValue(context),work=taskValue(task),prefs=normalizePreferences(preferences),config=configuration(settings),revision=safeVersions(versions);
  keys(intent,['tasks','entry']);keys(profile,['tasks']);keys(budgets,DIMENSIONS);
  if(!strings(intent.tasks||[])||!strings(profile.tasks||[])||intent.entry!=null&&!identifier(intent.entry)||!strings(previousSelected)||!object(resourceBindings)||!object(dataAvailability)||typeof authorize!=='function')reject('DORSEY_INPUT_INVALID');
  const budget={...DEFAULT_BUDGETS,...budgets};if(!costs(budget))reject('DORSEY_BUDGET_INVALID');
  const actor=identity==null?null:(()=>{keys(identity,['user_id']);if(!['string','number'].includes(typeof identity.user_id)||!/^[1-9][0-9]{0,18}$/.test(String(identity.user_id)))reject('DORSEY_IDENTITY_INVALID');return{user_id:String(identity.user_id)};})();
  const previous=new Set(previousSelected),reasons=[],eligibility={},operationCache=new Map(),scores={},actions={};
  const authorized=op=>{const key=op.resourceKey+':'+op.action;if(!operationCache.has(key)){const bound=resourceReference(op.resourceKey,resourceBindings);let allowed=false;if(bound){try{allowed=authorize({resourceKey:op.resourceKey,action:op.action})===true;}catch{allowed=false;}}operationCache.set(key,allowed);}return operationCache.get(key);};
  for(const item of items){
    const missingBinding=item.minimum.some(op=>!resourceReference(op.resourceKey,resourceBindings));
    const data=dataAvailability[item.id]||'available';if(!['available','missing','stale'].includes(data))reject('DORSEY_DATA_STATUS_INVALID');
    let reason=!item.implemented?'not_implemented':!item.contexts.includes(current.kind)?'incompatible_context':missingBinding?'resource_unbound':!item.minimum.every(authorized)?'minimum_operation_denied':item.data.required&&data==='missing'&&item.data.onMissing==='deny'?'required_data_missing':data==='stale'&&item.data.onStale==='deny'?'stale_data_denied':null;
    eligibility[item.id]=reason?0:1;
    if(reason)reasons.push({id:item.id,code:reason});
    actions[item.id]=[...item.minimum,...item.optional].map(op=>({id:op.resourceKey+':'+op.action,resourceKey:op.resourceKey,action:op.action,service:op.serviceId,allowed:eligibility[item.id]===1&&authorized(op),label:op.label||op.action}));
    const signals={intent:Math.min(1,overlap(item.tasks,intent.tasks||[])),task:item.tasks.includes(work.id)?1:0,preferences:prefs.pinned.includes(item.id)?1:prefs.boosted.includes(item.id)?.75:0,profile:Math.min(1,overlap(item.tasks,profile.tasks||[]))};
    const relevance=Object.keys(config.weights).reduce((sum,key)=>sum+config.weights[key]*signals[key],0);
    const normalizedCost=RESOURCE_DIMENSIONS.reduce((sum,key)=>sum+Math.min(1,item.costs[key]/config.normalization[key]),0)/RESOURCE_DIMENSIONS.length;
    const complexity=Math.min(1,item.costs.visual/config.normalization.visual);
    scores[item.id]={signals,relevance,normalized_cost:normalizedCost,normalized_complexity:complexity,utility:relevance-config.lambda*normalizedCost-config.mu*complexity};
    if(eligibility[item.id]&&data!=='available')reasons.push({id:item.id,code:data==='missing'?'empty_data_state':'stale_data_disclosed'});
  }
  // Mandatory runtime dependencies also belong to the composition, so a
  // selected tool can later activate without introducing unauthorized units.
  let changed=true;while(changed){changed=false;for(const item of items)if(eligibility[item.id]&&[...item.compositionDepends,...item.runtimeDepends].some(id=>!eligibility[id])){eligibility[item.id]=0;actions[item.id]=actions[item.id].map(action=>({...action,allowed:false}));reasons.push({id:item.id,code:'mandatory_dependency_unavailable'});changed=true;}}
  let selected=new Set(),basicFailure=false;
  const addClosure=(target,id)=>{const result=new Set([...target,...closure(id,byId)]);return [...result].every(member=>eligibility[member]===1)&&compatible(result,byId)?result:null;};
  for(const id of registration.baseline){const next=addClosure(selected,id);if(next)selected=next;else basicFailure=true;}
  const base=new Set(selected);
  const hidden=new Set(prefs.hidden.filter(id=>!registration.baseline.includes(id)&&!prefs.pinned.includes(id)));
  for(const id of prefs.pinned){if(!byId.has(id)||!eligibility[id]){reasons.push({id,code:'pinned_unavailable'});continue;}const next=addClosure(selected,id);if(next)selected=next;else reasons.push({id,code:'pinned_incompatible'});}
  const coverage=ids=>Object.fromEntries(work.requirements.map(requirement=>[requirement.key,[...ids].reduce((sum,id)=>sum+(byId.get(id).coverage[requirement.key]||0),0)]));
  const missing=ids=>{const values=coverage(ids);return work.requirements.filter(requirement=>values[requirement.key]+1e-9<requirement.min).map(requirement=>({...requirement,actual:values[requirement.key]}));};
  const objective=ids=>[...ids].reduce((sum,id)=>sum+scores[id].utility,0)-config.nu*items.reduce((sum,item)=>sum+(ids.has(item.id)!==previous.has(item.id)?1:0),0);
  while(!basicFailure&&missing(selected).length){
    const absent=missing(selected),before=coverage(selected),candidates=[];
    for(const item of items)if(eligibility[item.id]&&!selected.has(item.id)&&!hidden.has(item.id)){const next=addClosure(selected,item.id);if(!next)continue;const after=coverage(next),gain=absent.reduce((sum,r)=>sum+Math.min(r.min-before[r.key],after[r.key]-before[r.key]),0);if(gain>0)candidates.push({id:item.id,next,gain,delta:objective(next)-objective(selected)});}
    candidates.sort((a,b)=>b.gain-a.gain||b.delta-a.delta||a.id.localeCompare(b.id));if(!candidates.length)break;selected=candidates[0].next;
  }
  // Add only positive marginal-utility optional closures; hysteresis is part of
  // the same explicit objective, rather than a post-hoc profession rule.
  if(!basicFailure&&!missing(selected).length){let progress=true;while(progress){progress=false;const candidates=[];for(const item of items)if(eligibility[item.id]&&!selected.has(item.id)&&!hidden.has(item.id)){const next=addClosure(selected,item.id);if(next){const delta=objective(next)-objective(selected);if(delta>1e-10)candidates.push({id:item.id,next,delta});}}candidates.sort((a,b)=>b.delta-a.delta||a.id.localeCompare(b.id));if(candidates.length){selected=candidates[0].next;progress=true;}}}
  const compositionMissing=missing(selected),compositionFeasible=!basicFailure&&!compositionMissing.length;
  if(!compositionFeasible){selected=new Set(base);const feed=items.find(item=>item.component==='feed'&&eligibility[item.id]&&!hidden.has(item.id));if(feed){const next=addClosure(selected,feed.id);if(next)selected=next;}reasons.push({id:null,code:basicFailure?'authorized_baseline_unavailable':'task_coverage_unavailable'});}
  const ordered=sorted(selected),preferred=[intent.entry,work.entry,prefs.entry].filter(id=>id&&selected.has(id));
  const rank=(a,b)=>scores[b].relevance-scores[a].relevance||a.localeCompare(b);
  const candidates=sorted([...preferred,...ordered]).sort((a,b)=>{const ai=preferred.indexOf(a),bi=preferred.indexOf(b);return(ai<0?999:ai)-(bi<0?999:bi)||rank(a,b);});
  let entry=null,materialized=new Set();
  for(const id of candidates){const loaded=closure(id,byId,'runtime');if([...loaded].every(member=>selected.has(member))&&fits(consumption(loaded,byId),budget)){entry=id;materialized=loaded;break;}}
  const stages=[];let impossibleLoad=false;
  for(const id of ordered){const ids=closure(id,byId,'runtime'),usage=consumption(ids,byId);if(fits(usage,budget))stages.push({entry:id,materialized:sorted(ids),usage});else{impossibleLoad=true;reasons.push({id,code:'runtime_budget_insufficient'});}}
  if(entry!==preferred[0]&&preferred.length)reasons.push({id:preferred[0],code:'entry_loading_deferred'});
  const requiredProviders=ordered.filter(id=>work.requirements.some(requirement=>(byId.get(id).coverage[requirement.key]||0)>0));
  const unstageable=requiredProviders.filter(id=>!stages.some(stage=>stage.entry===id));
  const loadCoverage=coverage(materialized),loadMissing=work.requirements.filter(requirement=>loadCoverage[requirement.key]+1e-9<requirement.min);
  let status=!compositionFeasible||!entry||unstageable.length?'infeasible':loadMissing.length?'staged':'ready';
  // A load plan cannot pretend that selected-but-impossible units are usable.
  // Exclude those from navigation, retain the failed variables in diagnostics.
  const visible=new Set(materialized),usage=consumption(materialized,byId),preload=[],preloadUsage=Object.fromEntries(DIMENSIONS.map(key=>[key,0]));
  if(!prefs.saveData&&entry){const speculative=ordered.filter(id=>!materialized.has(id)&&byId.get(id).preload.allowed&&byId.get(id).preload.kind==='static'&&stages.some(stage=>stage.entry===id)).map(id=>({id,priority:scores[id].relevance+(byId.get(entry).optionalDepends.includes(id)?.1:0)})).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));for(const candidate of speculative){const next=combine(preloadUsage,byId.get(candidate.id).preload.costs);if(!fits(combine(usage,next),budget))continue;Object.assign(preloadUsage,next);preload.push({id:candidate.id,component:byId.get(candidate.id).component,kind:'static',priority:candidate.priority,priority_unit:'deterministic_score_not_probability',costs:{...byId.get(candidate.id).preload.costs},business_operations:[]});}}
  const components=ordered.filter(id=>stages.some(stage=>stage.entry===id)).map(id=>{const item=byId.get(id);return{id,component:item.component,componentId:item.component,version:item.version,slot:['projects','assets','comparison'].includes(item.component)?'contextual':'primary',service_refs:item.services.map(value=>({...value})),resource_refs:sorted([...item.minimum,...item.optional].map(op=>op.resourceKey)).map(key=>resourceReference(key,resourceBindings)).filter(Boolean),actions:actions[id].filter(action=>action.allowed),dependencies:{composition:[...item.compositionDepends].sort(),runtime:[...item.runtimeDepends].sort(),optional:[...item.optionalDepends].sort()},materialized:materialized.has(id),visible:visible.has(id),persistence:structuredClone(item.persistence),data:structuredClone(item.data)};});
  const pageOrder={'territorial-explorer':0,feed:1,profile:2,'organization-settings':3};
  const navigation=components.map(component=>{const entry=registry.COMPONENTS[component.component]||registrations?.components?.[component.component];return{id:component.id,variant:component.id,component:component.component,page:entry.page,label:entry.label||byId.get(component.id).purpose,group:component.slot};}).sort((a,b)=>(pageOrder[a.page]??10)-(pageOrder[b.page]??10)||a.id.localeCompare(b.id));
  const variables=Object.fromEntries(items.map(item=>[item.id,{e:eligibility[item.id],x:selected.has(item.id)?1:0,z:materialized.has(item.id)?1:0}]));
  const body={schema_version:SCHEMA_VERSION,identity:actor,context:current,task:work,versions:{...revision,catalog:registration.version,composer:'dorsey-greedy-1'},status,navigation:{entry,items:navigation},components,selected:ordered,
    layout:{kind:entry&&byId.get(entry).component==='explorer'||entry&&['projects','assets','comparison'].includes(byId.get(entry).component)?'map-contextual':'content-contextual',primary:entry,contextual:components.filter(item=>item.slot==='contextual').map(item=>item.id)},
    load_plan:{materialized:sorted(materialized),visible:sorted(visible),deferred:ordered.filter(id=>!materialized.has(id)&&stages.some(stage=>stage.entry===id)),preload,usage:{materialized:usage,preload:preloadUsage,total:combine(usage,preloadUsage)},budgets:budget,preload_concurrency:prefs.saveData?0:config.preloadConcurrency,stages,activation:'explicit_navigation_only',preload_can_activate:false},
    selection:{eligibility,variables,scores,objective:objective(selected),configuration:config,previous_selected:sorted(previousSelected),coverage:coverage(selected),requirements_satisfied:compositionFeasible&&status!=='infeasible',missing_requirements:compositionFeasible?[]:compositionMissing,unstageable_requirements:unstageable,heuristic:'deterministic_dependency_closure_greedy_positive_marginal_utility',global_optimality_claimed:false,global_infeasibility_proved:false,reasons:reasons.sort((a,b)=>(a.id||'').localeCompare(b.id||'')||a.code.localeCompare(b.code))},
    fallback:status==='infeasible'?{kind:'authorized_alternative',entry,selected:ordered.filter(id=>stages.some(stage=>stage.entry===id)),task_completed:false,reason:!compositionFeasible?'coverage_or_authorization_unavailable':!entry?'no_component_fits_budget':'required_component_exceeds_budget'}:null,
    recoverable:{fields:['filters','selection','map_camera','preferences','drafts'],authorization_rechecked_on:['activate','recover','action'],local_private_cache_scope:['identity','context','resource','parameters','versions']},
    explanations:[...work.limitations,...(!compositionFeasible?['El selector no encontró una composición completa con las restricciones actuales. La alternativa no da por completada la tarea.']:[]),...(status==='staged'?['Las herramientas se cargan por vistas para respetar los recursos disponibles.']:[]),...(impossibleLoad?['Una o más herramientas no caben en este presupuesto y no se pueden abrir con esta configuración.']:[]),...(prefs.saveData?['El ahorro de datos desactiva la precarga especulativa.']:[])],
  };
  const digest=hash(body),manifest={id:'dorsey_'+digest,world_id:'dorsey_'+digest,...body,integrity:{algorithm:'SHA-256',sha256:digest}};
  validateManifest(manifest,{catalog:registration,registrations});return manifest;
}

/** Validate output before it becomes an executable rendering plan. */
function validateManifest(manifest,{catalog=registry.CATALOG,registrations}={}) {
  const invalid=()=>reject('DORSEY_MANIFEST_INVALID','El manifiesto de capacidades no es válido.',503);
  try {
    if(!object(manifest)||manifest.schema_version!==SCHEMA_VERSION)invalid();
    const allowed=['id','world_id','schema_version','identity','context','task','versions','status','navigation','components','selected','layout','load_plan','selection','fallback','recoverable','explanations','integrity'];if(Object.keys(manifest).some(key=>!allowed.includes(key)))invalid();
    canonicalJson(manifest);contextValue(manifest.context);taskValue(manifest.task);
    keys(manifest.navigation,['entry','items'],'DORSEY_MANIFEST_INVALID');keys(manifest.layout,['kind','primary','contextual'],'DORSEY_MANIFEST_INVALID');keys(manifest.load_plan,['materialized','visible','deferred','preload','usage','budgets','preload_concurrency','stages','activation','preload_can_activate'],'DORSEY_MANIFEST_INVALID');
    const registration=validateCatalog(catalog,registrations),byId=new Map(registration.variants.map(item=>[item.id,item])),selected=new Set(manifest.selected),materialized=new Set(manifest.load_plan.materialized),visible=new Set(manifest.load_plan.visible);
    if(!strings(manifest.selected)||!strings(manifest.load_plan.materialized)||!strings(manifest.load_plan.visible)||!['ready','staged','infeasible'].includes(manifest.status)||!costs(manifest.load_plan.budgets)||!compatible(selected,byId)||!Array.isArray(manifest.components)||manifest.components.length>selected.size)invalid();
    for(const id of selected){if(!byId.has(id)||manifest.selection.eligibility[id]!==1||byId.get(id).compositionDepends.some(dep=>!selected.has(dep))||byId.get(id).runtimeDepends.some(dep=>!selected.has(dep)))invalid();}
    for(const id of materialized)if(!selected.has(id)||byId.get(id).runtimeDepends.some(dep=>!materialized.has(dep)))invalid();
    for(const id of visible)if(!materialized.has(id))invalid();
    for(const [id,bits]of Object.entries(manifest.selection.variables))if(!byId.has(id)||![bits.e,bits.x,bits.z].every(value=>value===0||value===1)||bits.z>bits.x||bits.x>bits.e||bits.x!==(selected.has(id)?1:0)||bits.z!==(materialized.has(id)?1:0))invalid();
    const seen=new Set();
    for(const component of manifest.components){keys(component,['id','component','componentId','version','slot','service_refs','resource_refs','actions','dependencies','materialized','visible','persistence','data'],'DORSEY_MANIFEST_INVALID');const item=byId.get(component.id);if(!item||!selected.has(item.id)||seen.has(item.id)||component.component!==item.component||component.componentId!==item.component||component.materialized!==materialized.has(item.id)||component.visible!==visible.has(item.id)||!same(component.service_refs,item.services)||component.actions.some(action=>!action.allowed||![...item.minimum,...item.optional].some(op=>op.resourceKey===action.resourceKey&&op.action===action.action&&op.serviceId===action.service))||component.resource_refs.some(ref=>!same(ref,{key:ref.key,kind:ref.kind,id:ref.id})))invalid();seen.add(item.id);}
    if(manifest.navigation.entry!==null&&(!seen.has(manifest.navigation.entry)||!materialized.has(manifest.navigation.entry)))invalid();
    for(const item of manifest.navigation.items){keys(item,['id','variant','component','page','label','group'],'DORSEY_MANIFEST_INVALID');const registration=(registrations?.components||registry.COMPONENTS)[item.component];if(!registration||!seen.has(item.id)||item.page!==registration.page)invalid();}
    if(manifest.load_plan.preload_can_activate!==false||manifest.load_plan.activation!=='explicit_navigation_only'||!Number.isInteger(manifest.load_plan.preload_concurrency)||manifest.load_plan.preload_concurrency<0||manifest.load_plan.preload_concurrency>4)invalid();
    const preload=new Set();
    for(const item of manifest.load_plan.preload){keys(item,['id','component','kind','priority','priority_unit','costs','business_operations'],'DORSEY_MANIFEST_INVALID');const variant=byId.get(item.id);if(!variant||!selected.has(item.id)||materialized.has(item.id)||!variant.preload.allowed||item.kind!=='static'||item.component!==variant.component||!same(item.costs,variant.preload.costs)||!Array.isArray(item.business_operations)||item.business_operations.length||preload.has(item.id))invalid();preload.add(item.id);}
    const actual=consumption(materialized,byId),speculative=consumption(preload,byId,true),total=combine(actual,speculative);
    if(!same(manifest.load_plan.usage,{materialized:actual,preload:speculative,total})||!fits(total,manifest.load_plan.budgets))invalid();
    if(manifest.status!=='infeasible'&&manifest.task.requirements.some(requirement=>[...selected].reduce((sum,id)=>sum+(byId.get(id).coverage[requirement.key]||0),0)+1e-9<requirement.min))invalid();
    if(manifest.status==='infeasible'&&(!manifest.fallback||manifest.fallback.task_completed!==false))invalid();
    const {id,world_id,integrity,...body}=manifest,digest=hash(body);if(id!=='dorsey_'+digest||world_id!==id||integrity?.algorithm!=='SHA-256'||integrity.sha256!==digest)invalid();
    return manifest;
  } catch(error) { if(error?.code==='DORSEY_MANIFEST_INVALID')throw error;invalid(); }
}
module.exports={SCHEMA_VERSION,DEFAULT_CONFIGURATION,DEFAULT_BUDGETS,validateCatalog,composeWorld,validateManifest};
