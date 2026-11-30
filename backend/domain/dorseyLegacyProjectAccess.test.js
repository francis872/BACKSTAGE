const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
process.env.JWT_SECRET = 'isolated-dorsey-legacy-project-access-key';
const { fixture } = require('./helpers/soiMongoMemoryFixture');
const { createComparisonService } = require('../services/comparisons.service');
const { generateFromAnalysisRun, reviewRecommendation, listRecommendations, getRecommendationById, getSummary, createRecommendation, updateRecommendation, deleteRecommendation } = require('../services/recommendations.service');
const user = { user_id: 1, organization_id: 10, session_version: 0 };
const context = { organizationId: 10, userId: 1, role: 'admin', sessionUser: user };
const input = { project_name: 'Controlled comparison', candidates: [{ id: 'a', name: 'A', lat: 0, lng: 0 }, { id: 'b', name: 'B', lat: 1, lng: 1 }], criteria: [{ id: 'cost', name: 'Cost', definition: 'Controlled cost', unit: 'test-unit', source: 'isolated fixture', weight: 1, direction: 'cost', normalization: 'minmax', missing: 'block' }], observations: { a: { cost: { value: 1 } }, b: { cost: { value: 2 } } } };
function setup() {
  const f = fixture({
    identity_users: [{ user_id: 1, status: 'active' }], identity_organizations: [{ organization_id: 10, status: 'active' }], identity_memberships: [{ user_id: 1, organization_id: 10, role: 'admin' }],
    analysis_runs: [{ analysis_run_id: 100, organization_id: 10, project_name: 'Restricted fixture', metadata: { analysis_type: 'operational_project', retained: 'original purpose', probability_result: { selected_distribution: 'normal', observation_evaluation: { percentile: 0.5 } }, risk_reviewed_at: new Date() } }],
    analysis_results: [{ analysis_run_id: 100, organization_id: 10, location_id: 201, candidate_name: 'Controlled candidate', rank_position: 1, score_total: 80, score_by_dimension: { access: 80 } }],
    locations: [{ organization_id: 10, location_id: 201, name: 'Controlled location' }],
    soi_comparisons: [{ comparison_id: 55, organization_id: 10, project_analysis_run_id: 100 }],
  });
  const infra = { getMongoDatabase: async () => f.options.database, withMongoTransaction: f.options.transaction, nextId: f.options.nextId, cleanDocument: row => row };
  const deny = operation => (f.data().dorsey_grants ||= []).push({ grant_id: crypto.randomUUID(), resource_kind: 'project', resource_id: '100', subject_user_id: 1, owner_organization_id: 10, status: 'active', effect: 'deny', operations: [operation], revision: 1, expires_at: new Date(Date.now() + 86400000) });
  return { f, infra, deny, service: createComparisonService(infra) };
}

test('[Dorsey legacy comparison] linked project retrieval respects current read denial and retains tenant/RBAC guards', async () => {
  const { f, service, deny } = setup(); deny('read'); const before = structuredClone(f.data());
  await assert.rejects(service.createProject(context, 55), { statusCode: 403 });
  await assert.rejects(service.createProject(context, 55, { analysis_run_id: 100 }), { statusCode: 403 });
  await assert.rejects(service.createProject({ ...context, role: 'viewer' }, 55), { statusCode: 403 });
  await assert.rejects(service.createProject({ ...context, organizationId: 20 }, 55), { statusCode: 404 });
  assert.deepEqual(f.data(), before);
});

test('[Dorsey legacy comparison] linking requires separate read/update while a read-only retry does not require editing', async () => {
  for (const operation of ['read', 'update']) {
    const { f, service, deny } = setup(); const snapshot = await service.save(context, input); deny(operation); const before = structuredClone(f.data());
    await assert.rejects(service.createProject(context, snapshot.comparison_id, { analysis_run_id: 100 }), { statusCode: 403 });
    assert.deepEqual(f.data(), before, `${operation} denial must leave no link, metadata or authorization writes`);
  }
  const { f, service, deny } = setup(); deny('update'); const before = structuredClone(f.data());
  assert.equal((await service.createProject(context, 55)).analysis_run_id, 100);
  assert.deepEqual(f.data(), before);
});

test('[Dorsey legacy comparison] transaction rechecks concurrent linking and newly denied target permissions', async () => {
  for (const reuse of [false, true]) {
    const { f, service, infra, deny } = setup(); const snapshot = await service.save(context, input);
    const guarded = createComparisonService({ ...infra, withMongoTransaction: work => {
      if (reuse) f.data().soi_comparisons.find(row => row.comparison_id === snapshot.comparison_id).project_analysis_run_id = 100;
      deny(reuse ? 'read' : 'update');
      return infra.withMongoTransaction(work);
    } });
    const projectBefore = structuredClone(f.data().analysis_runs);
    await assert.rejects(guarded.createProject(context, snapshot.comparison_id, { analysis_run_id: 100 }), { statusCode: 403 });
    assert.deepEqual(f.data().analysis_runs, projectBefore);
    assert.equal(f.data().soi_comparisons.find(row => row.comparison_id === snapshot.comparison_id).project_analysis_run_id, reuse ? 100 : undefined);
  }
});

test('[Dorsey legacy comparison HTTP] full current session reaches the resource evaluator; revoked sessions fail', async t => {
  const { f, service, deny } = setup();
  const sid = 'a'.repeat(48), sidHash = crypto.createHash('sha256').update(sid).digest('hex');
  Object.assign(f.data().identity_users[0], { session_version: 1, auth_sessions: { [sidHash]: { expires_at: new Date(Date.now() + 3600000) } } });
  const express = require('express'), app = express(); app.use(express.json());
  const organizations = require('../services/organization.service');
  app.use('/comparisons', require('../routes/comparisons.routes').createComparisonsRouter(service, { getUserMemberships: async () => [{ organization_id: 10, role: 'admin' }], resolveMembership: organizations.resolveMembership }));
  app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ error: error.message }));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve)); t.after(() => server.close());
  const headers = { Authorization: `Bearer ${require('../auth').createToken({ ...user, role: 'admin', session_version: 1, session_id: sid })}`, 'Content-Type': 'application/json' };
  const request = () => fetch(`http://127.0.0.1:${server.address().port}/comparisons/55/project`, { method: 'POST', headers, body: '{}' });
  assert.equal((await request()).status, 200);
  deny('read'); assert.equal((await request()).status, 403);
  f.data().identity_users[0].auth_sessions = {}; assert.equal((await request()).status, 401);
});

test('[Dorsey legacy recommendations] read/update/analyze denials and revoked membership prevent all writes', async () => {
  for (const operation of ['read', 'update', 'analyze', 'membership']) {
    const { f, infra, deny } = setup();
    if (operation === 'membership') f.data().identity_memberships.length = 0; else deny(operation);
    const before = structuredClone(f.data()), events = [];
    await assert.rejects(generateFromAnalysisRun(100, 10, user, {}, { infrastructure: infra, emitEvent: async event => events.push(event) }), error => [403, 404].includes(error.statusCode));
    assert.deepEqual(f.data(), before, operation); assert.equal(events.length, 0);
  }
});

test('[Dorsey legacy recommendations] authorized generation keeps canonical ranking, transaction barrier and chained audit', async () => {
  const { f, infra } = setup(), events = [];
  const generated = await generateFromAnalysisRun(100, 10, user, {}, { infrastructure: infra, emitEvent: async event => events.push(event) });
  assert.equal(generated.length, 1); assert.equal(generated[0].analysis_run_id, 100); assert.equal(generated[0].result.score_total, 80);
  assert.equal(f.data().analysis_runs[0].metadata.retained, 'original purpose');
  assert.equal(f.data().analysis_runs[0].metadata.operational_recommendation_count, 1);
  assert.equal(f.data().analysis_runs[0].dorsey_access_revision, 1);
  assert.equal(f.data().identity_users[0].dorsey_access_revision, 1);
  assert.equal(f.data().identity_organizations[0].dorsey_access_revision, 1);
  assert.equal(f.data().soi_audit_events.filter(row => row.action === 'recommendation.generated').length, 1); assert.equal(events.length, 1);
  assert.equal((await generateFromAnalysisRun(100, 10, user, {}, { infrastructure: infra, emitEvent: async () => {} })).length, 0);
  assert.equal(f.data().recommendations.length, 1);
});

test('[Dorsey legacy recommendations] audit failure rolls back recommendations, metadata and authorization barriers', async () => {
  const { f, infra } = setup(), before = structuredClone(f.data()), events = [];
  const failing = { ...infra, withMongoTransaction: work => f.options.transaction((db, session) => work({ collection(name) { const collection = db.collection(name); if (name === 'soi_audit_events') collection.insertOne = async () => { throw new Error('controlled audit failure'); }; return collection; } }, session)) };
  await assert.rejects(generateFromAnalysisRun(100, 10, user, {}, { infrastructure: failing, emitEvent: async event => events.push(event) }), /controlled audit failure/);
  assert.deepEqual(f.data(), before); assert.equal(events.length, 0);
});

test('[Dorsey legacy recommendation review] rejecting a linked recommendation cannot bypass read/update denial', async () => {
  for (const operation of ['read', 'update']) {
    const { f, infra, deny } = setup();
    f.data().recommendations = [{ recommendation_id: 50, organization_id: 10, analysis_run_id: 100, status: 'proposed' }]; deny(operation);
    const before = structuredClone(f.data()), events = [];
    await assert.rejects(reviewRecommendation(50, 10, user, { decision: 'rejected', notes: 'Controlled fixture decision' }, { infrastructure: infra, emitEvent: async event => events.push(event) }), { statusCode: 403 });
    assert.deepEqual(f.data(), before); assert.equal(events.length, 0);
  }
});

test('[Dorsey legacy recommendation review] permitted rejection writes canonical decision and chained audit atomically', async () => {
  for (const failAudit of [false, true]) {
    const { f, infra } = setup();
    f.data().recommendations = [{ recommendation_id: 50, organization_id: 10, analysis_run_id: 100, status: 'proposed' }];
    const before = structuredClone(f.data()), events = [];
    const infrastructure = failAudit ? { ...infra, withMongoTransaction: work => f.options.transaction((db, session) => work({ collection(name) { const collection = db.collection(name); if (name === 'soi_audit_events') collection.insertOne = async () => { throw new Error('controlled review audit failure'); }; return collection; } }, session)) } : infra;
    const operation = reviewRecommendation(50, 10, user, { decision: 'rejected', notes: 'Controlled fixture decision' }, { infrastructure, emitEvent: async event => events.push(event) });
    if (failAudit) {
      await assert.rejects(operation, /controlled review audit failure/); assert.deepEqual(f.data(), before); assert.equal(events.length, 0);
    } else {
      assert.equal((await operation).status, 'rejected'); assert.equal(f.data().analysis_runs[0].metadata.operational_recommendation_decision, 'rejected');
      assert.equal(f.data().analysis_runs[0].dorsey_access_revision, 1); assert.equal(events.length, 1);
      assert.equal(f.data().soi_audit_events.filter(row => row.action === 'recommendation.reviewed').length, 1);
    }
  }
});

test('[Dorsey legacy recommendation privacy] native project read authorization gates full linked content and preserves unlinked rows', async () => {
  const { f, infra, deny } = setup();
  f.data().recommendations = [
    { recommendation_id: 50, organization_id: 10, analysis_run_id: 100, status: 'proposed', result: { restricted: 'controlled project result' } },
    { recommendation_id: 51, organization_id: 10, status: 'proposed', result: { source: 'controlled standalone result' } },
    { recommendation_id: 52, organization_id: 20, analysis_run_id: 100, status: 'proposed', result: { foreign: true } },
  ];
  assert.equal((await getRecommendationById(50, 10, user, { infrastructure: infra })).analysis_project_name, 'Restricted fixture');
  assert.deepEqual((await listRecommendations(10, {}, user, { infrastructure: infra })).map(row => row.recommendation_id), [50, 51]);
  assert.equal((await getSummary(10, user, { infrastructure: infra })).total, 2);
  deny('read'); const before = structuredClone(f.data());
  await assert.rejects(getRecommendationById(50, 10, user, { infrastructure: infra }), { statusCode: 404 });
  const readable = await listRecommendations(10, {}, user, { infrastructure: infra });
  assert.deepEqual(readable.map(row => row.recommendation_id), [51]); assert(!JSON.stringify(readable).includes('controlled project result'));
  assert.equal((await getRecommendationById(51, 10, user, { infrastructure: infra })).result.source, 'controlled standalone result');
  await assert.rejects(getRecommendationById(52, 10, user, { infrastructure: infra }), { statusCode: 404 });
  await assert.rejects(getRecommendationById(50, 10, undefined, { infrastructure: infra }), { statusCode: 404 });
  assert.deepEqual((await listRecommendations(10, {}, undefined, { infrastructure: infra })).map(row => row.recommendation_id), [51]);
  const summary=await getSummary(10,user,{infrastructure:infra});
  assert.deepEqual(summary,{by_status:{proposed:1,under_review:0,approved:0,rejected:0,in_progress:0,completed:0,expired:0},total:1,pending_review:1});
  assert.equal((await getSummary(10,undefined,{infrastructure:infra})).total,1);
  assert.deepEqual(f.data(), before);
});

test('[Dorsey legacy recommendation HTTP privacy] list/get pass the current actor and hide denied project derivatives', async t => {
  const { f, infra, deny } = setup();
  f.data().recommendations = [{ recommendation_id: 50, organization_id: 10, analysis_run_id: 100, status: 'proposed', result: { restricted: 'controlled project result' } }, { recommendation_id: 51, organization_id: 10, status: 'proposed' }];
  const service = require('../services/recommendations.service'), organizations = require('../services/organization.service');
  const originals = { list: service.listRecommendations, get: service.getRecommendationById, summary:service.getSummary, memberships: organizations.getUserMemberships };
  service.listRecommendations = (org, query, actor) => originals.list(org, query, actor, { infrastructure: infra });
  service.getRecommendationById = (id, org, actor) => originals.get(id, org, actor, { infrastructure: infra });
  service.getSummary=(org,actor)=>originals.summary(org,actor,{infrastructure:infra});
  organizations.getUserMemberships = async () => [{ organization_id: 10, role: 'admin' }];
  t.after(() => { service.listRecommendations = originals.list; service.getRecommendationById = originals.get; service.getSummary=originals.summary; organizations.getUserMemberships = originals.memberships; });
  const express = require('express'), app = express(); app.use(express.json()); app.use('/recommendations', require('../routes/recommendations.routes'));
  app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ error: error.message }));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve)); t.after(() => server.close());
  const headers = { Authorization: `Bearer ${require('../auth').createToken({ ...user, role: 'admin' })}` };
  const request = path => fetch(`http://127.0.0.1:${server.address().port}/recommendations${path}`, { headers });
  assert.equal((await request('/50')).status, 200);
  assert.deepEqual((await (await request('')).json()).map(row => row.recommendation_id), [50, 51]);
  assert.equal((await(await request('/summary')).json()).total,2);
  deny('read'); assert.equal((await request('/50')).status, 404);
  assert.deepEqual((await (await request('')).json()).map(row => row.recommendation_id), [51]);
  assert.equal((await(await request('/summary')).json()).total,1);
  assert.equal((await request('/51')).status, 200);
});

test('[Dorsey legacy recommendation CRUD] current project read/update denials block create/update/delete without leaking full rows', async () => {
  for(const deniedOperation of ['read','update'])for(const action of ['create','update','unlink','delete']){
    const {f,infra,deny}=setup();
    f.data().recommendations=[{recommendation_id:50,organization_id:10,analysis_run_id:100,status:'proposed',result:{restricted:'controlled private result'}}];
    deny(deniedOperation);const before=structuredClone(f.data());
    const data={location_id:201,query_type:'controlled',...(action==='create'?{analysis_run_id:100}:action==='unlink'?{analysis_run_id:null}:{})};
    const operation=action==='create'?createRecommendation(data,user,{organization_id:10},{infrastructure:infra}):action==='delete'?deleteRecommendation(50,{organization_id:10},user,{infrastructure:infra}):updateRecommendation(50,data,{organization_id:10},user,{infrastructure:infra});
    await assert.rejects(operation,{statusCode:403});assert.deepEqual(f.data(),before,`${action} with ${deniedOperation} denied`);
  }
});

test('[Dorsey legacy recommendation CRUD] changing a link requires read/update on its destination and current project', async () => {
  for(const deniedOperation of ['read','update']){
    const {f,infra,deny}=setup();
    f.data().analysis_runs.push({analysis_run_id:101,organization_id:10,project_name:'Current allowed fixture',metadata:{}});
    f.data().recommendations=[{recommendation_id:50,organization_id:10,analysis_run_id:101,status:'proposed',result:{controlled:true}}];
    deny(deniedOperation);const before=structuredClone(f.data());
    await assert.rejects(updateRecommendation(50,{location_id:201,query_type:'controlled',analysis_run_id:100},{organization_id:10},user,{infrastructure:infra}),{statusCode:403});
    assert.deepEqual(f.data(),before);
  }
});

test('[Dorsey legacy recommendation CRUD] authorized linked and standalone mutations retain contracts and roll back on audit failure', async () => {
  for(const linked of [false,true]){
    const {f,infra}=setup(),options={infrastructure:infra},org={organization_id:10};
    const created=await createRecommendation({location_id:201,query_type:'controlled',result:{controlled:true},...(linked?{analysis_run_id:100}:{})},user,org,options);
    assert.equal(created.status,'proposed');assert.equal(created.organization_id,10);
    const updated=await updateRecommendation(created.recommendation_id,{location_id:201,query_type:'controlled',title:'Controlled new title'},org,user,options);
    assert.equal(updated.title,'Controlled new title');assert.deepEqual(updated.result,{controlled:true});
    const before=structuredClone(f.data());
    const failing={...infra,withMongoTransaction:work=>f.options.transaction((db,session)=>work({collection(name){const collection=db.collection(name);if(name==='soi_audit_events')collection.insertOne=async()=>{throw new Error('controlled CRUD audit failure');};return collection;}},session))};
    await assert.rejects(deleteRecommendation(created.recommendation_id,org,user,{infrastructure:failing}),/controlled CRUD audit failure/);assert.deepEqual(f.data(),before);
    assert.deepEqual((await deleteRecommendation(created.recommendation_id,org,user,options)).result,{controlled:true});
    assert.equal(f.data().recommendations.length,0);
    for(const action of ['recommendation.created','recommendation.updated','recommendation.deleted'])assert(f.data().soi_audit_events.some(row=>row.action===action));
  }
});
