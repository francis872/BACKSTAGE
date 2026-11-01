const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ApiError=require('../utils/ApiError');
const {measureGeometry}=require('../spatial/geometryTools');
const {haversineDistance,pointInPolygon}=require('../spatial/core');
const {createHebraCipher,canonical,digest}=require('./hebraCipher.service');
const {currentActor}=require('./resourceAuthorization.service');
const {appendPlatformAudit}=require('./platformAudit.service');
const kind='territorial.study';
const hash=value=>crypto.createHash('sha256').update(canonical(value)).digest('hex');
let fingerprint;
function engineFingerprint(){return fingerprint||=hash(['shared/territorialStudy.mjs','shared/territorialStudyAnalysis.mjs','shared/comparison.v2.mjs','shared/decimal.mjs','backend/spatial/geometryTools.js','backend/spatial/core.js','backend/services/territorialStudy.service.js','backend/services/geoRepository.service.js','backend/domain/geographicCoverage.js'].map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'../..',file))).digest('hex')})));}
const id=value=>{if(!/^[1-9][0-9]*$/.test(String(value))||!Number.isSafeInteger(Number(value)))throw new ApiError(400,'Identificador de estudio inválido.');return Number(value);};
function createTerritorialStudyService(infrastructure=require('../infrastructure/platformMongo'),{cipher=createHebraCipher(),publicContext=require('./territoryLive.service').createTerritoryLiveService().mapContext,now=()=>new Date()}={}){
 const commandIndexes=new WeakMap();
 async function actor(context,db,session){const a=await currentActor(db,session,context);if(!['admin','analyst'].includes(a.role))throw new ApiError(403,'Los estudios analíticos requieren rol de análisis.');return a;}
 async function normalize(value){try{return(await import('../../shared/territorialStudy.mjs')).normalizeStudy(value,{minimum:2});}catch(e){throw new ApiError(400,e.message);}}
 async function calculate(context,input,{includePublic=false}={}){
  const study=await normalize(input),db=await infrastructure.getMongoDatabase(),a=await actor(context,db);
  const sourceSnapshots=[];
  if(study.dataset_refs?.length){const geo=require('./geoRepository.service').createGeoRepositoryService(infrastructure,{cipher});for(const reference of study.dataset_refs){const s=await geo.read(context,reference);sourceSnapshots.push({snapshot_id:s.snapshot_id,dataset_id:s.dataset_id,revision:s.revision,content_sha256:s.content_sha256,source:s.source,coverage:s.coverage,context_only:true,used_to_invent_metrics:false});}}
  const {studyAnchor,studyGeometry,FINANCIAL_FIELDS}=await import('../../shared/territorialStudy.mjs'),{decimal,compare,fraction}=await import('../../shared/decimal.mjs');
  const resolved=[],selections=[],publicDeadline=Date.now()+16000;
  for(const raw of study.selections){
   let selection={...raw},record=null,financial={},issues=[],financial_provenance={};
   if(raw.asset_id){const [origin,key]=raw.asset_id.split(':'),collection=origin==='platform'?'locations':'soi_assets';record=await db.collection(collection).findOne({organization_id:a.organizationId,location_id:id(key)});if(!record)throw new ApiError(404,'Un activo seleccionado ya no está disponible en esta organización.');
    let geometry=record.geometry;if(!geometry&&Number.isFinite(record.longitude)&&Number.isFinite(record.latitude))geometry={type:'Point',coordinates:[record.longitude,record.latitude]};
    if(geometry){try{geometry=studyGeometry(geometry);}catch{throw new ApiError(422,'La geometría de un activo no es un punto o área compatible con este estudio.');}selection.geometry=geometry;}
    const updatedAt=record.updated_at?new Date(record.updated_at):null;
    selection.name=String(record.name||raw.name).slice(0,160);selection.source={name:'Inventario de BACKSTAGE',kind:'organization_asset',verified:false,record_id:record.location_id,record_updated_at:updatedAt&&Number.isFinite(updatedAt.getTime())?updatedAt.toISOString():null};
    const declared=record.metadata?.financial||record.metadata?.real_estate||{};
    if(typeof declared.currency==='string'&&/^[A-Z]{3}$/.test(declared.currency))financial.currency=declared.currency;
    for(const key of Object.keys(FINANCIAL_FIELDS))if(declared[key]!=null){try{const d=decimal(declared[key]);if(compare(d.ratio,fraction(0n))<0||key==='vacancy_pct'&&compare(d.ratio,fraction(100n))>0)throw Error();financial[key]=d.text;}catch{issues.push(`El indicador ${key} del inventario no es utilizable.`);}}
   }
   for(const field of Object.keys(financial))financial_provenance[field]={kind:'organization_record',verified:false,record_updated_at:selection.source.record_updated_at};
   const declared=study.declared_metrics[raw.id]||{};
   if(declared.currency&&financial.currency&&declared.currency!==financial.currency){
    for(const field of Object.keys(financial))if(!['area_m2','vacancy_pct'].includes(field)){delete financial[field];delete financial_provenance[field];}
    issues.push('La moneda aportada difiere del inventario; los importes del inventario se excluyeron. No se realizó conversión de moneda.');
   }
   financial={...financial,...declared};for(const field of Object.keys(declared))financial_provenance[field]={kind:'user_declared',verified:false};
   const anchor=studyAnchor(selection.geometry),measurement=measureGeometry(selection.geometry);
   const alternative={id:selection.id,name:selection.name,geometry:selection.geometry,asset_id:raw.asset_id,anchor,anchor_role:selection.geometry.type==='Point'?'selected_point':'bounding_box_reference_not_a_property_observation',measurement,financial,financial_provenance,property_identified:record?.type==='property',business_identified:Boolean(record&&['restaurant','cafe','fast_food'].includes(record.type)),source:selection.source,data_issues:issues,environment:{status:'not_requested',restaurant_sample_count:null}};
   if(includePublic&&Date.now()>publicDeadline)alternative.environment={status:'query_time_budget_exhausted',restaurant_sample_count:null};
   else if(includePublic){let radius=1000;if(selection.geometry.type==='Polygon')radius=Math.max(100,...selection.geometry.coordinates[0].map(p=>haversineDistance({lng:anchor[0],lat:anchor[1]},{lng:p[0],lat:p[1]})));
    if(radius>5000)alternative.environment={status:'outside_public_query_budget',restaurant_sample_count:null};
    else{try{const data=await publicContext(anchor[1],anchor[0],radius),types=study.restaurant_model==='coffee'?['cafe']:study.restaurant_model==='quick_service'?['fast_food']:study.restaurant_model==='full_service'?['restaurant']:['restaurant','fast_food','cafe'];
     const features=data.geojson?.features;if(data.status!=='available'||!Array.isArray(features))throw Error();const inside=features.filter(f=>f.geometry?.type==='Point'&&(selection.geometry.type==='Point'||pointInPolygon({lng:f.geometry.coordinates[0],lat:f.geometry.coordinates[1]},selection.geometry.coordinates[0])));
     const tagged=f=>[f.properties?.amenity,f.properties?.subclass,f.properties?.class],restaurants=inside.filter(f=>tagged(f).some(type=>types.includes(type)));
     const ambiguous=inside.filter(f=>f.properties?.class==='food'&&!tagged(f).some(type=>['restaurant','fast_food','cafe'].includes(type))).length;
     alternative.environment={status:'sample_available',restaurant_sample_count:restaurants.length,sampled_places:inside.length,unclassified_food_sample_count:ambiguous,classification_method:'exact_amenity_or_vector_subclass_or_class',limited:data.limited===true,source:data.source,fetched_at:data.fetchedAt,scope:selection.geometry.type==='Point'?`sample_within_${radius}_m`:'sample_points_within_drawn_area',demand_estimated:false,causality_inferred:false,competitor_coverage_complete:false,restaurant_type_filter:types};
    }catch{alternative.environment={status:'unavailable',restaurant_sample_count:null};}}
   }
   selections.push(selection);resolved.push(alternative);
  }
  const canonicalStudy={...study,selections};const pairwise=[];for(let i=0;i<resolved.length;i++)for(let j=i+1;j<resolved.length;j++)pairwise.push({from:resolved[i].id,to:resolved[j].id,distance_m:haversineDistance({lng:resolved[i].anchor[0],lat:resolved[i].anchor[1]},{lng:resolved[j].anchor[0],lat:resolved[j].anchor[1]}),method:'great_circle_between_geometry_reference_points',road_distance:false});
  const {analyzeStudy}=await import('../../shared/territorialStudyAnalysis.mjs'),calculated_at=now().toISOString(),result=analyzeStudy(canonicalStudy,resolved,pairwise,calculated_at);
  return{study:canonicalStudy,result,provenance:{engine:result.engine,engine_sha256:engineFingerprint(),input_sha256:hash(canonicalStudy),result_sha256:hash(result),calculated_at,observed_market_transactions:false,public_context_requested:includePublic,...(sourceSnapshots.length?{dataset_refs:sourceSnapshots}:{})}};
 }
 async function preview(context,input,options){return calculate(context,input,options);}
 async function list(context){const db=await infrastructure.getMongoDatabase(),a=await actor(context,db);return(await db.collection('soi_comparisons').find({organization_id:a.organizationId,kind}).sort({comparison_id:-1}).limit(50).toArray()).map(r=>{let title='Estudio guardado',integrity_status='verified';try{title=open(r).study.title;}catch{title='Estudio que requiere revisión';integrity_status='unverified';}return{study_id:r.comparison_id,title,category:r.category,created_at:r.created_at,engine:r.engine,integrity_status};});}
 function open(row){const binding={organizationId:row.organization_id,comparisonId:row.comparison_id,purpose:kind},body=cipher.open(row.envelope,row.commitment,binding);if(hash(body)!==row.manifest_sha256)throw new ApiError(409,'La evidencia del estudio no coincide.');return{study_id:row.comparison_id,previous_study_id:row.previous_study_id||null,...body,historical:true,created_at:row.created_at,integrity:{verified:true,engine_current:body.provenance.engine_sha256===engineFingerprint()}};}
 async function get(context,value){const db=await infrastructure.getMongoDatabase(),a=await actor(context,db),row=await db.collection('soi_comparisons').findOne({organization_id:a.organizationId,comparison_id:id(value),kind});if(!row)throw new ApiError(404,'Estudio no disponible.');return open(row);}
 async function save(context,input,{includePublic=false,previousId=null,commandKey=null}={}){
  let commandScope,requestHash;const db=await infrastructure.getMongoDatabase(),a=await actor(context,db);
  const replay=existing=>{const value=open(existing);if(value.provenance.request_sha256!==requestHash)throw new ApiError(409,'La solicitud de guardado ya se utilizó con otros datos.');return value;};
  if(commandKey!=null){
   if(typeof commandKey!=='string'||!/^[A-Za-z0-9_-]{16,128}$/.test(commandKey))throw new ApiError(400,'La clave de guardado no es válida.');
   commandScope={organization_id:a.organizationId,created_by:a.userId,study_command_key:commandKey};requestHash=hash({study:await normalize(input),includePublic,previousId:previousId||null});
   if(!commandIndexes.has(db)){const p=db.collection('soi_comparisons').createIndex({organization_id:1,created_by:1,study_command_key:1},{name:'territorial_study_command_v1',unique:true,partialFilterExpression:{study_command_key:{$type:'string'}}}).catch(e=>{commandIndexes.delete(db);throw e;});commandIndexes.set(db,p);}await commandIndexes.get(db);
   const existing=await db.collection('soi_comparisons').findOne(commandScope);if(existing)return replay(existing);
  }
  const calculation=await calculate(context,input,{includePublic});
  if(commandScope)calculation.provenance.request_sha256=requestHash;
  try{return await infrastructure.withMongoTransaction(async(db,session)=>{const a=await actor(context,db,session);if(commandScope){const existing=await db.collection('soi_comparisons').findOne(commandScope,{session});if(existing)return replay(existing);}if(previousId&&!await db.collection('soi_comparisons').findOne({organization_id:a.organizationId,comparison_id:id(previousId),kind},{session}))throw new ApiError(404,'Versión anterior no disponible.');
   const member=await db.collection('identity_memberships').updateOne({organization_id:a.organizationId,user_id:a.userId,role:{$in:['admin','analyst']}},{$inc:{resource_revision:1}},{session});
   const user=await db.collection('identity_users').updateOne({user_id:a.userId,status:{$ne:'disabled'}},{$inc:{resource_revision:1}},{session});
   if(member.matchedCount!==1||user.matchedCount!==1)throw new ApiError(403,'La autorización cambió; vuelve a consultar.');
   const comparison_id=await infrastructure.nextId('soi_comparisons',session),binding={organizationId:a.organizationId,comparisonId:comparison_id,purpose:kind},sealed=cipher.seal(calculation,binding);
   const row={organization_id:a.organizationId,comparison_id,kind,category:calculation.study.category,engine:calculation.result.engine,envelope:sealed.envelope,commitment:sealed.commitment,manifest_sha256:hash(calculation),created_at:now(),created_by:a.userId,previous_study_id:previousId?id(previousId):null,...(commandScope?{study_command_key:commandKey}:{})};
   await db.collection('soi_comparisons').insertOne(row,{session});
   for(const source of calculation.provenance.dataset_refs||[]){if(!await db.collection('geo_snapshots').findOne({organization_id:a.organizationId,snapshot_id:source.snapshot_id,content_sha256:source.content_sha256},{session}))throw new ApiError(409,'Una referencia geográfica cambió durante el guardado.');await db.collection('geo_references').updateOne({organization_id:a.organizationId,snapshot_id:source.snapshot_id,target_kind:'study',target_id:comparison_id},{$setOnInsert:{organization_id:a.organizationId,snapshot_id:source.snapshot_id,dataset_id:source.dataset_id,revision:source.revision,content_sha256:source.content_sha256,target_kind:'study',target_id:comparison_id,created_by:a.userId,created_at:now()}},{upsert:true,session});}
   await appendPlatformAudit(infrastructure,db,session,context,'comparison.territorial_study.saved','soi_comparisons',comparison_id,{manifest_sha256:row.manifest_sha256,previous_study_id:row.previous_study_id});return open(row);
  });}catch(e){if(commandScope&&e.code===11000){await actor(context,db);const existing=await db.collection('soi_comparisons').findOne(commandScope);if(existing)return replay(existing);}throw e;}
 }
 return{preview,save,list,get,recalculate:async(context,value,options)=>{const old=await get(context,value);return{...await calculate(context,old.study,options),recalculated_from:id(value),historical:false};}};
}
module.exports={createTerritorialStudyService,service:createTerritorialStudyService(),kind};
