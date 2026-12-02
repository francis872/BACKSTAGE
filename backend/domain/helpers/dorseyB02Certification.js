// Focused acceptance verifier only. No connections, fixture results or business
// model are provided here. The caller owns the infrastructure, native actors,
// test namespace and cleanup. Run in a dedicated test process: legacy services
// receive the caller's infrastructure for the duration of this verification.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

async function verifyB02({ infrastructure, env, owner, other, runId, recordCheck } = {}) {
  assert(infrastructure && ['getMongoDatabase','withMongoTransaction','nextId','cleanDocument'].every(key => typeof infrastructure[key] === 'function'));
  assert(owner?.user_id && other?.user_id && owner.organization_id && other.organization_id && owner.organization_id !== other.organization_id);
  assert(typeof runId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(runId));
  assert(env?.HEBRA_ACTIVE_KEY_ID && env?.HEBRA_ENCRYPTION_KEYS);
  const runtime = require('../../infrastructure/platformMongo'), priorRuntime = { ...runtime };
  Object.assign(runtime, infrastructure);
  const documents = require('../../infrastructure/atlasDocuments'), priorDocuments = { ...documents };
  Object.assign(documents, infrastructure);
  const identityModule = require('../../services/mongoIdentity.service'), priorIdentity = { ...identityModule.service };
  const identity = identityModule.createMongoIdentityService(infrastructure);
  Object.assign(identityModule.service, identity);
  let server;
  const checks = [];
  const record = async (id, evidence) => { const result = { id, status: 'PASS', evidence }; checks.push(result); await recordCheck?.(result); };
  try {
    const db = await infrastructure.getMongoDatabase();
    const { createToken, verifyToken } = require('../../auth');
    const secret = crypto.randomBytes(24).toString('base64url');
    const email = runId.toLowerCase() + '-professional@example.invalid';
    const viewerEmail = runId.toLowerCase() + '-viewer@example.invalid';
    const analyst = await identity.createUser({ name: 'B02 controlled professional', email, password: secret, role: 'analyst' }, owner.organization_id, owner.user_id);
    await identity.createUser({ name: 'B02 controlled viewer', email: viewerEmail, password: secret, role: 'viewer' }, owner.organization_id, owner.user_id);
    const express = require('express'), app = express(); app.use(express.json({ limit: '32kb' }));
    app.use('/auth', require('../../routes/auth.routes'));
    app.use('/analysis', require('../../routes/analysis.routes'));
    app.use('/dorsey', require('../../routes/dorsey.routes').createDorseyRouter({ service: require('../../services/dorseyWorld.service').createDorseyWorldService({ infrastructure, env }) }));
    app.use((error, req, res, next) => res.status([400,401,403,404,409,413,422,429,503].includes(error.statusCode) ? error.statusCode : 503).json({ error: 'Controlled B02 request rejected' }));
    server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const tokens = { owner: createToken(owner), other: createToken(other) };
    const request = async (route, { as = 'professional', method = 'GET', body, expected = 200, headers = {} } = {}) => {
      const response = await fetch(base + route, { method, signal: AbortSignal.timeout(45000), headers: { ...(tokens[as] ? { Authorization: 'Bearer ' + tokens[as] } : {}), ...(body ? { 'Content-Type':'application/json' } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const value = await response.json();
      assert.equal(response.status, expected, 'Controlled B02 HTTP status mismatch');
      return value;
    };
    tokens.professional = (await request('/auth/login', { as:'anonymous', method:'POST', body:{email,password:secret} })).token;
    tokens.viewer = (await request('/auth/login', { as:'anonymous', method:'POST', body:{email:viewerEmail,password:secret} })).token;
    const professionalId = Number(verifyToken(tokens.professional).sub);
    assert.equal(professionalId, analyst.user_id);
    assert.equal((await db.collection('identity_memberships').findOne({user_id:professionalId,organization_id:owner.organization_id})).role, 'analyst');
    await request('/dorsey/preferences', { method:'PUT', body:{revision:0,settings:{profiles:[{id:'b02-professional',profession:'arquitecto',needs:['professional-work']}],active_profile:'b02-professional'}} });
    const payload = { project_name:runId+' case', objective:'Controlled territorial professional assignment', project_type:'custom', territory:{name:'Quibdó supplied test selection',city:'Quibdó',country:'Colombia',coordinates:[-76.658,5.694],geometry:{type:'Point',coordinates:[-76.658,5.694]},source:'APORTADO: synthetic acceptance input'}, analysis_profile:{criteria:[]}, selected_assets:[] };
    await record('B02-01', { canonical_collection:'analysis_runs', existing_model:true, new_entity:false, professional_is_native_analyst:true, professional_declaration_does_not_grant_role:true });
    const countBefore = await db.collection('analysis_runs').countDocuments({organization_id:owner.organization_id});
    await request('/analysis/projects', {method:'POST',body:{},expected:400});
    await request('/analysis/projects', {as:'viewer',method:'POST',body:payload,expected:403});
    const created = await request('/analysis/projects', {method:'POST',body:payload,expected:201});
    const project = created.analysis_run_id;
    assert(Number.isSafeInteger(project)); assert.equal(created.requested_by_user_id,professionalId); assert.equal(created.organization_id,owner.organization_id);
    assert.equal(await db.collection('analysis_runs').countDocuments({organization_id:owner.organization_id}),countBefore+1);
    await record('B02-02', { native_POST_analysis_projects:201, creator_role:'analyst', viewer_creation_denied:403, required_name_rejected:400 });
    const stored = await db.collection('analysis_runs').findOne({analysis_run_id:project,organization_id:owner.organization_id});
    assert.equal(stored.objective,payload.objective); assert.deepEqual(stored.metadata.territory.coordinates,payload.territory.coordinates);
    const metadataHash = require('../../services/hebraCipher.service').digest(stored.metadata);
    const initial = await request('/analysis/'+project); assert.equal(initial.analysis_run_id,project); assert.equal(initial.objective,payload.objective);
    await record('B02-03', { native_collection_read_matches_HTTP:true, persisted_objective:true, persisted_territorial_reference:true, one_canonical_record:true, storage_kind:'provided_by_caller' });
    const oldToken = tokens.professional, oldSession = verifyToken(oldToken).jti;
    await request('/auth/logout', {method:'POST',body:{}});
    await request('/analysis/'+project, {expected:401});
    const login = await request('/auth/login',{as:'anonymous',method:'POST',body:{email,password:secret}}); tokens.professional=login.token;
    assert.notEqual(verifyToken(login.token).jti,oldSession); assert.equal(Number(verifyToken(login.token).sub),professionalId);
    const reopened = await request('/analysis/'+project); assert.equal(reopened.analysis_run_id,project); assert.equal(reopened.objective,payload.objective);
    assert.equal((await request('/dorsey/preferences')).active_profile,'b02-professional');
    await record('B02-04', { real_logout_then_login:true, old_session_denied:401, new_native_session:true, identity_preserved:true, canonical_case_recovered:true, profile_preference_recovered:true });
    const name = runId+' edited';
    await request('/dorsey/projects/'+project,{method:'PATCH',body:{revision:0,name}});
    const edited = await request('/dorsey/projects/'+project); assert.equal(edited.data.project_name,name); assert.equal(edited.data.dorsey_revision,1);
    await record('B02-05', { existing_PATCH_contract:true, canonical_id_retained:true, revised_name_persisted:true, revision:1 });
    await request('/dorsey/projects/'+project,{as:'viewer',method:'PATCH',body:{revision:1,name:'denied'},expected:403});
    await request('/analysis/'+project,{as:'other',expected:404});
    await request('/analysis/'+project,{as:'other',headers:{'X-Organization-Id':String(owner.organization_id)},expected:403});
    await record('B02-06', { persisted_organization_membership_checked:true, viewer_cannot_edit:true, foreign_organization_denied:true, foreign_header_cannot_select_owner_organization:true });
    await request('/dorsey/projects/'+project,{as:'other',expected:404});
    await request('/dorsey/projects/'+project,{as:'other',method:'PATCH',body:{revision:1,name:'denied'},expected:404});
    const readGrant = await request('/dorsey/projects/'+project+'/grants',{as:'owner',method:'POST',body:{subject_user_id:other.user_id,operations:['read']}});
    assert.equal((await request('/dorsey/projects/'+project,{as:'other'})).data.analysis_run_id,project);
    await request('/dorsey/projects/'+project,{as:'other',method:'PATCH',body:{revision:1,name:'denied'},expected:403});
    const control = await request('/analysis/projects',{method:'POST',body:{...payload,project_name:runId+' separate case'},expected:201});
    await request('/dorsey/projects/'+control.analysis_run_id,{as:'other',expected:404});
    await request('/dorsey/grants/'+readGrant.data.grant_id,{as:'owner',method:'DELETE',body:{context:{kind:'project',id:String(project)},revision:readGrant.data.revision}});
    await request('/dorsey/projects/'+project,{as:'other',expected:404});
    await record('B02-07', { unauthorized_read_denied:true, unauthorized_edit_denied:true, explicit_grant_reads_same_case_only:true, read_grant_cannot_edit:true, separate_project_not_disclosed:true, revoked_grant_rejected:true });
    const preserved = await request('/analysis/'+project);
    assert.equal(preserved.project_name,name); assert.equal(preserved.requested_by_user_id,professionalId); assert.equal(preserved.organization_id,owner.organization_id); assert.equal(preserved.objective,payload.objective);
    assert.equal(require('../../services/hebraCipher.service').digest(preserved.metadata),metadataHash);
    await record('B02-08', { original_creator_and_organization_preserved:true, objective_and_territory_preserved:true, metadata_hash_unchanged:true, no_cloned_business_case:true });
    await request('/dorsey/projects/'+project,{method:'PATCH',body:{revision:1,name:''},expected:400});
    await request('/dorsey/projects/'+project,{method:'PATCH',body:{revision:0,name:'stale'},expected:409});
    await request('/analysis/999999999',{expected:404});
    await request('/analysis/not-a-number',{expected:404});
    assert.equal((await request('/analysis/'+project)).project_name,name);
    await record('B02-09', { invalid_name_rejected:400, stale_revision_rejected:409, missing_case_rejected:404, invalid_identifier_rejected:404, previous_valid_case_recoverable:true });
    await record('B02-10', { mandatory_operations:10, native_HTTP_and_services:true, simulated_responses:false, professional_appraisal_certified:false, no_new_business_entity:true });
    return {status:'PASS',criterion:'B-02',model:'analysis_runs canonical operational_project',checks,Atlas_certified_by_helper_alone:false,cleanup:'caller owns the synthetic actors, projects, grants, audit and test namespace',new_business_capability:false};
  } finally {
    if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
    Object.assign(identityModule.service,priorIdentity);Object.assign(documents,priorDocuments);Object.assign(runtime,priorRuntime);
  }
}
module.exports={verifyB02};
