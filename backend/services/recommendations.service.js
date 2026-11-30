const d=require('../infrastructure/atlasDocuments');
const ApiError=require('../utils/ApiError');
const operationalEvents=require('./operationalEvents.service');
const STATUSES=['proposed','under_review','approved','rejected','in_progress','completed','expired'];
const PRIORITIES=['low','medium','high','critical'];
const TRANSITIONS={proposed:['under_review','approved','rejected'],under_review:['approved','rejected'],approved:['in_progress','expired'],in_progress:['completed','expired'],rejected:[],completed:[],expired:[]};
const scope=(id,org)=>({...d.org(org),recommendation_id:d.id(id)});
async function enrich(row,org,infrastructure=d){const database=await infrastructure.getMongoDatabase(),q=d.org(org);const l=row.location_id?await database.collection('locations').findOne({...q,location_id:row.location_id}):null;const u=row.reviewed_by_user_id?await database.collection('identity_users').findOne({user_id:row.reviewed_by_user_id}):null;const a=row.analysis_run_id?await database.collection('analysis_runs').findOne({...q,analysis_run_id:row.analysis_run_id}):null;return {...row,location_name:l?.name,location_city:l?.city,reviewed_by_name:u?.name,analysis_project_name:a?.project_name};}
async function readableRecommendations(rows,org,user,infrastructure){
 const projectIds=[...new Set(rows.filter(row=>row.analysis_run_id!=null).map(row=>String(row.analysis_run_id)))];
 if(!projectIds.length)return rows;
 if(!user?.user_id)return rows.filter(row=>row.analysis_run_id==null);
 const authorization=require('./dorseyAuthorization.service').createDorseyAuthorizationService({infrastructure});
 const allowed=new Set();
 for(let offset=0;offset<projectIds.length;offset+=200){
  const batch=projectIds.slice(offset,offset+200),decisions=await authorization.evaluateMany(user,{kind:'organization',id:String(org)},batch.map(id=>({operation:'read',resource:{kind:'project',id}})));
  batch.forEach((id,index)=>{if(decisions[index].allowed)allowed.add(id);});
 }
 return rows.filter(row=>row.analysis_run_id==null||allowed.has(String(row.analysis_run_id)));
}
function validate(data){if(data.status&&!STATUSES.includes(data.status))throw new ApiError(400,'status inválido.');if(data.priority&&!PRIORITIES.includes(data.priority))throw new ApiError(400,'priority inválida.');}
async function listRecommendations(org,{status,priority,limit=50}={},user,{infrastructure=d}={}){validate({status,priority});const database=await infrastructure.getMongoDatabase();const rows=(await database.collection('recommendations').find({...d.org(org),...(status?{status}:{}),...(priority?{priority}:{})}).sort({requested_at:-1}).limit(200).toArray()).map(infrastructure.cleanDocument);rows.sort((a,b)=>PRIORITIES.indexOf(b.priority)-PRIORITIES.indexOf(a.priority));const readable=await readableRecommendations(rows,org,user,infrastructure);return Promise.all(readable.slice(0,Math.min(Number(limit)||50,200)).map(r=>enrich(r,org,infrastructure)));}
async function getSummary(org,user,{infrastructure=d}={}){
 const database=await infrastructure.getMongoDatabase();
 const groups=await database.collection('recommendations').aggregate([{$match:d.org(org)},{$group:{_id:{project:'$analysis_run_id',status:'$status'},count:{$sum:1}}}]).toArray();
 const readable=await readableRecommendations(groups.map(row=>({analysis_run_id:row._id.project,status:row._id.status,count:row.count})),org,user,infrastructure);
 const by_status=Object.fromEntries(STATUSES.map(status=>[status,0]));
 for(const row of readable)by_status[row.status]=(by_status[row.status]||0)+row.count;
 return {by_status,total:Object.values(by_status).reduce((a,b)=>a+b,0),pending_review:by_status.proposed+by_status.under_review};
}
async function getRecommendationById(id,org,user,{infrastructure=d}={}){const row=infrastructure.cleanDocument(await(await infrastructure.getMongoDatabase()).collection('recommendations').findOne(scope(id,org)));if(!row||!(await readableRecommendations([row],org,user,infrastructure)).length)throw new ApiError(404,'Recomendación no disponible.');return enrich(row,org,infrastructure);}
async function inputRecord(data,org,database,session){
 validate(data);if(!data.location_id||!data.query_type)throw new ApiError(400,'location_id y query_type son requeridos.');
 const values={...d.pick(data,'location_id query_type parameters result score title priority confidence expected_impact analysis_run_id'),location_id:d.id(data.location_id)};
 if(!await database.collection('locations').findOne({...d.org(org),location_id:values.location_id},{session}))throw new ApiError(404,'Registro no encontrado en la organización activa.');
 if(values.analysis_run_id!=null){values.analysis_run_id=d.id(values.analysis_run_id);if(!await database.collection('analysis_runs').findOne({...d.org(org),analysis_run_id:values.analysis_run_id},{session}))throw new ApiError(404,'Registro no encontrado en la organización activa.');}
 return values;
}
async function requireProjectWrite(projectId,org,user,infrastructure,database,session){
 if(projectId==null)return;
 if(!user?.user_id)throw new ApiError(403,'No tienes autorización vigente para esta operación.');
 const authorization=require('./dorseyAuthorization.service').createDorseyAuthorizationService({infrastructure}),context={kind:'organization',id:String(org)},resource={kind:'project',id:String(projectId)};
 await authorization.requireAccess(user,context,'read',resource,{db:database,session});
 await authorization.requireAccess(user,context,'update',resource,{db:database,session,write:true});
}
async function createRecommendation(data,user,context,{infrastructure=d}={}){
 return infrastructure.withMongoTransaction(async(database,session)=>{
  const values=await inputRecord(data,context.organization_id,database,session);
  await requireProjectWrite(values.analysis_run_id,context.organization_id,user,infrastructure,database,session);
  const now=new Date(),row={...values,...d.org(context.organization_id),recommendation_id:await infrastructure.nextId('recommendations',session),requested_by_user_id:user.user_id,requested_at:now,status:'proposed',created_at:now,updated_at:now};
  await database.collection('recommendations').insertOne(row,{session});
  await require('./platformAudit.service').appendPlatformAudit(infrastructure,database,session,{organizationId:context.organization_id,userId:user.user_id},'recommendation.created','recommendations',row.recommendation_id,{analysis_run_id:row.analysis_run_id||null});
  return infrastructure.cleanDocument(row);
 });
}
async function updateRecommendation(id,data,context,user,{infrastructure=d}={}){
 return infrastructure.withMongoTransaction(async(database,session)=>{
  const current=await database.collection('recommendations').findOne(scope(id,context.organization_id),{session});
  if(!current)throw new ApiError(404,'Registro no encontrado en la organización activa.');
  await requireProjectWrite(current.analysis_run_id,context.organization_id,user,infrastructure,database,session);
  const values=await inputRecord(data,context.organization_id,database,session);
  if(values.analysis_run_id!=null&&values.analysis_run_id!==current.analysis_run_id)await requireProjectWrite(values.analysis_run_id,context.organization_id,user,infrastructure,database,session);
  const changed=await database.collection('recommendations').findOneAndUpdate({...scope(id,context.organization_id),analysis_run_id:current.analysis_run_id??null,updated_at:current.updated_at??null},{$set:{...values,updated_at:new Date()}},{session,returnDocument:'after',includeResultMetadata:false});
  if(!changed)throw new ApiError(409,'La recomendación cambió concurrentemente.');
  await require('./platformAudit.service').appendPlatformAudit(infrastructure,database,session,{organizationId:context.organization_id,userId:user?.user_id},'recommendation.updated','recommendations',changed.recommendation_id,{previous_analysis_run_id:current.analysis_run_id||null,analysis_run_id:changed.analysis_run_id||null});
  return infrastructure.cleanDocument(changed);
 });
}
async function deleteRecommendation(id,context,user,{infrastructure=d}={}){
 return infrastructure.withMongoTransaction(async(database,session)=>{
  const current=await database.collection('recommendations').findOne(scope(id,context.organization_id),{session});
  if(!current)throw new ApiError(404,'Registro no encontrado en la organización activa.');
  await requireProjectWrite(current.analysis_run_id,context.organization_id,user,infrastructure,database,session);
  const removed=await database.collection('recommendations').findOneAndDelete({...scope(id,context.organization_id),analysis_run_id:current.analysis_run_id??null,updated_at:current.updated_at??null},{session,includeResultMetadata:false});
  if(!removed)throw new ApiError(409,'La recomendación cambió concurrentemente.');
  await require('./platformAudit.service').appendPlatformAudit(infrastructure,database,session,{organizationId:context.organization_id,userId:user?.user_id},'recommendation.deleted','recommendations',removed.recommendation_id,{analysis_run_id:removed.analysis_run_id||null});
  return infrastructure.cleanDocument(removed);
 });
}
async function reviewRecommendation(id,organizationId,sessionUser,{decision,notes},{infrastructure=d,emitEvent=operationalEvents.emit}={}){
 const authorization=require('./dorseyAuthorization.service').createDorseyAuthorizationService({infrastructure});
 const row=await infrastructure.withMongoTransaction(async(database,session)=>{
  const current=await database.collection('recommendations').findOne(scope(id,organizationId),{session});
  if(!current)throw new ApiError(404,'Registro no encontrado en la organización activa.');
  if(current.analysis_run_id){
   const context={kind:'organization',id:String(organizationId)},resource={kind:'project',id:String(current.analysis_run_id)};
   await authorization.requireAccess(sessionUser,context,'read',resource,{db:database,session});
   await authorization.requireAccess(sessionUser,context,'update',resource,{db:database,session,write:true});
  }
  if(!TRANSITIONS[current.status]?.includes(decision))throw new ApiError(400,'Transición inválida.');
  if(['approved','rejected'].includes(decision)&&!notes)throw new ApiError(400,'Se requiere una justificación (notes).');
  if(current.analysis_run_id&&['approved','in_progress','completed'].includes(decision))await require('./businessRules.service').service.assertFreshnessIn(database,session,{organizationId,userId:sessionUser.user_id},current.analysis_run_id);
  const changed=d.cleanDocument(await database.collection('recommendations').findOneAndUpdate({...scope(id,organizationId),status:current.status,analysis_run_id:current.analysis_run_id??null,updated_at:current.updated_at??null},{$set:{status:decision,reviewed_by_user_id:sessionUser.user_id,review_notes:notes||null,reviewed_at:new Date(),updated_at:new Date()}},{session,returnDocument:'after',includeResultMetadata:false}));
  if(!changed)throw new ApiError(409,'La recomendación cambió concurrentemente.');
  if(changed.analysis_run_id&&['approved','rejected'].includes(decision))await database.collection('analysis_runs').updateOne({...d.org(organizationId),analysis_run_id:changed.analysis_run_id},{$set:{'metadata.operational_recommendation_reviewed_at':new Date(),'metadata.operational_recommendation_reviewed_by_user_id':sessionUser.user_id,'metadata.operational_recommendation_decision':decision,'metadata.operational_recommendation_id':changed.recommendation_id,updated_at:new Date()}},{session});
  await require('./platformAudit.service').appendPlatformAudit(infrastructure,database,session,{organizationId,userId:sessionUser.user_id},'recommendation.reviewed','recommendations',changed.recommendation_id,{analysis_run_id:changed.analysis_run_id||null,decision});
  return changed;
 });
 if(row.analysis_run_id)await emitEvent({organizationId,analysisRunId:row.analysis_run_id,actorUserId:sessionUser.user_id,eventType:`recommendation.${decision}`,severity:decision==='rejected'?'warning':'info',title:'Recomendación actualizada',message:notes||decision,target:decision==='approved'?'reports':'intelligence-recommendations',payload:{recommendation_id:row.recommendation_id,decision}});
 return row;
}
function inferPriority(rankPosition, riskClassification) {
  if (riskClassification?.severity === 'critical') return 'critical';
  if (riskClassification?.severity === 'high') return 'high';
  if (rankPosition === 1) return 'high';
  if (rankPosition === 2) return 'medium';
  return 'low';
}

function buildExpectedImpact(candidate, probabilityResult, riskClassification) {
  const dims = Object.entries(candidate.score_by_dimension || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([key]) => key.replace(/_/g, ' '));
  const parts = [];
  if (dims.length > 0) parts.push(`Fortalezas principales: ${dims.join(' y ')}.`);
  if (probabilityResult?.selected_distribution) {
    const survival = Number(probabilityResult.observation_evaluation?.survival_probability);
    parts.push(
      Number.isFinite(survival)
        ? `Motor probabilístico: ${probabilityResult.selected_distribution}, cola derecha ${(survival * 100).toFixed(1)}%.`
        : `Motor probabilístico: ${probabilityResult.selected_distribution}.`
    );
  }
  if (riskClassification?.severity && riskClassification.severity !== 'missing') {
    parts.push(`Riesgo territorial: ${riskClassification.severity} (${((riskClassification.average || 0) * 100).toFixed(1)}% promedio).`);
  }
  return parts.join(' ') || 'Impacto esperado no cuantificado con la información disponible.';
}

function classifyCandidateRisk(candidate, riskRows) {
  const row = (riskRows || []).find((item) => Number(item.location_id) === Number(candidate.location_id));
  if (!row || !row.risk_id) return { severity: 'missing', average: null, max_component: null };
  const values = [row.flood_risk, row.landslide_risk, row.crime_risk, row.climate_exposure]
    .map(Number)
    .filter(Number.isFinite);
  if (!values.length) return { severity: 'missing', average: null, max_component: null };
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const maxComponent = Math.max(...values);
  let severity = 'low';
  if (average >= 0.70 || maxComponent >= 0.80) severity = 'critical';
  else if (average >= 0.40) severity = 'high';
  else if (average >= 0.20) severity = 'medium';
  return { severity, average: Number(average.toFixed(4)), max_component: Number(maxComponent.toFixed(4)) };
}

async function generateFromAnalysisRun(analysisRunId, organizationId, sessionUser, { topN = 1 } = {}, { infrastructure = d, emitEvent = operationalEvents.emit } = {}) {
  const projectFilter = { ...d.org(organizationId), analysis_run_id: d.id(analysisRunId) };
  const authorization = require('./dorseyAuthorization.service').createDorseyAuthorizationService({ infrastructure });
  const created = await infrastructure.withMongoTransaction(async (database, session) => {
    const resource = { kind: 'project', id: String(projectFilter.analysis_run_id) };
    const context = { kind: 'organization', id: String(organizationId) };
    for (const operation of ['read', 'update', 'analyze']) await authorization.requireAccess(sessionUser, context, operation, resource, { db: database, session, write: operation === 'analyze' });
    const project = await database.collection('analysis_runs').findOne(projectFilter, { session });
    const run = project && { ...project, ranking: await database.collection('analysis_results').find(projectFilter, { session }).sort({ rank_position: 1 }).toArray() };
    if (!run) throw new ApiError(404, 'Análisis no encontrado.');

    const probabilityResult = run.metadata?.probability_result || null;
    const riskReviewed = Boolean(run.metadata?.risk_reviewed_at);
    if (!probabilityResult) {
      throw new ApiError(409, 'Debes completar el Motor Probabilístico antes de generar la recomendación operacional.');
    }
    if (!riskReviewed) {
      throw new ApiError(409, 'Debes completar la revisión de riesgos antes de generar la recomendación operacional.');
    }

    const riskRows = [];
    for (const location_id of new Set(run.ranking.map(row => row.location_id).filter(Boolean))) {
      const risk = await database.collection('risk_assessments').findOne({ ...d.org(organizationId), location_id }, { session, sort: { assessed_at: -1, risk_id: -1 } });
      riskRows.push({ ...risk, location_id });
    }
    const candidates = (run.ranking || []).slice(0, Math.max(1, Math.min(topN, run.ranking.length)));
    if (candidates.length === 0) {
      throw new ApiError(400, 'El análisis no tiene candidatos en su ranking.');
    }

    const created = [];
    for (const candidate of candidates) {
      if (!candidate.location_id) continue;
      if (await database.collection('recommendations').findOne({ ...projectFilter, location_id: candidate.location_id }, { session })) continue;

      const riskClassification = classifyCandidateRisk(candidate, riskRows);
      const probabilityObservation = probabilityResult.observation_evaluation || {};
      const confidenceBase = Number(candidate.score_total || 0) / 100;
      const riskPenalty = riskClassification.severity === 'critical' ? 0.25
        : riskClassification.severity === 'high' ? 0.15
          : riskClassification.severity === 'medium' ? 0.05 : 0;
      const confidence = Math.max(0, Math.min(1, confidenceBase - riskPenalty));

      const resultPayload = {
        candidate_name: candidate.candidate_name,
        score_total: candidate.score_total,
        score_by_dimension: candidate.score_by_dimension,
        probability: {
          dataset_key: probabilityResult.dataset_key,
          selected_distribution: probabilityResult.selected_distribution,
          percentile: probabilityObservation.percentile ?? null,
          cdf: probabilityObservation.cdf ?? null,
          survival_probability: probabilityObservation.survival_probability ?? null,
        },
        risk: riskClassification,
        rationale: {
          ranking_position: candidate.rank_position,
          ranking_score: candidate.score_total,
          risk_adjusted_confidence: Number(confidence.toFixed(4)),
          human_review_required: true,
        },
      };

      const location_id = d.id(candidate.location_id);
      if (!await database.collection('locations').findOne({ ...d.org(organizationId), location_id }, { session })) throw new ApiError(404, 'Registro no encontrado en la organización activa.');
      const now = new Date();
      const row = { location_id, query_type:'operational_decision', parameters:{analysis_run_id:Number(analysisRunId),rank_position:candidate.rank_position,weights:run.criteria_weights,probability_completed_at:run.metadata?.probability_completed_at||null,risk_reviewed_at:run.metadata?.risk_reviewed_at||null}, result:resultPayload, score:candidate.score_total, title:`${run.project_name}: ${candidate.candidate_name}`, priority:inferPriority(candidate.rank_position,riskClassification), confidence:Number(confidence.toFixed(4)), expected_impact:buildExpectedImpact(candidate,probabilityResult,riskClassification), ...projectFilter, recommendation_id: await infrastructure.nextId('recommendations', session), requested_by_user_id: sessionUser.user_id, requested_at: now, status: 'proposed', created_at: now, updated_at: now };
      await database.collection('recommendations').insertOne(row, { session });
      created.push(row);
    }
    await database.collection('analysis_runs').updateOne(projectFilter, { $set: { 'metadata.operational_recommendation_generated_at':new Date(), 'metadata.operational_recommendation_generated_by_user_id':sessionUser.user_id, 'metadata.operational_recommendation_count':created.length, updated_at: new Date() } }, { session });
    await require('./platformAudit.service').appendPlatformAudit(infrastructure, database, session, { organizationId, userId: sessionUser.user_id }, 'recommendation.generated', 'analysis_runs', analysisRunId, { recommendation_count: created.length });
    return created.map(infrastructure.cleanDocument);
  });

  await emitEvent({
    organizationId,
    analysisRunId: Number(analysisRunId),
    actorUserId: sessionUser?.user_id,
    eventType: 'recommendation.generated',
    severity: 'warning',
    title: 'Recomendación pendiente de decisión humana',
    message: `${created.length} recomendación(es) operacional(es) generadas.`,
    target: 'intelligence-recommendations',
    payload: { recommendation_count: created.length },
  });

  return created;
}

async function getExampleRecommendation(){return {message:'No hay datos de ejemplo configurados.'};}
module.exports = {
  STATUSES,
  PRIORITIES,
  listRecommendations,
  getSummary,
  getRecommendationById,
  createRecommendation,
  updateRecommendation,
  deleteRecommendation,
  reviewRecommendation,
  generateFromAnalysisRun,
  getExampleRecommendation,
};
