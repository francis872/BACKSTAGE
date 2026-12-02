const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');
const { validateSessionIn } = require('./accountSecurity.service');
const { findActiveMemberships } = require('../repositories/mongoMembership.repository');
const { createDorseyGrantsRepository } = require('../repositories/dorseyGrants.repository');
const P = require('../domain/dorseyPolicy');
const { appendPlatformAudit } = require('./platformAudit.service');
const validId = value => typeof value !== 'boolean' && /^[1-9][0-9]*$/.test(String(value)) && Number.isSafeInteger(Number(value));
const id = value => { if (!validId(value)) throw new ApiError(400, 'Referencia de contexto no válida.'); return Number(value); };
const unavailable = () => new ApiError(404, 'El contexto o recurso no está disponible.');
function createDorseyAuthorizationService({ infrastructure, now = Date.now } = {}) {
  const infra = () => infrastructure || require('../infrastructure/platformMongo');
  const grants = createDorseyGrantsRepository({ now });
  const database = options => options.db || infra().getMongoDatabase();
  function contextInput(user, input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['kind', 'id'].includes(key)) || !['personal', 'project', 'organization'].includes(input.kind)) throw new ApiError(400, 'Selecciona un contexto válido.');
    const contextId = input.kind === 'personal' && input.id == null ? String(user.user_id) : String(input.id);
    if (!validId(contextId) || input.kind === 'personal' && Number(contextId) !== Number(user.user_id)) throw unavailable();
    return { kind: input.kind, id: contextId };
  }
  function active(row) { return row.status === 'active' && (!row.expires_at || new Date(row.expires_at).getTime() > now()); }
  const grantVersion = rows => P.digest(rows.map(row => ({ id: row.grant_id, revision: row.revision, status: row.status, effective_active: active(row), effect: row.effect, operations: row.operations, expires_at: row.expires_at || null })).sort((a, b) => a.id.localeCompare(b.id)));
  async function resolveIn(db, user, requested, session) {
    const current = await validateSessionIn(db, user, session, now());
    const context = contextInput(current, requested), memberships = (await findActiveMemberships(db, current.user_id, session)).filter(row => ['admin','analyst','viewer'].includes(row.role));
    let organization = null, project = null, membership = null, projectGrants = [];
    if (context.kind === 'organization') {
      membership = memberships.find(row => row.organization_id === id(context.id));
      if (!membership) throw unavailable();
      organization = await db.collection('identity_organizations').findOne({ organization_id: membership.organization_id, status: 'active' }, { session });
      if (!organization) throw unavailable();
      projectGrants = (await grants.subjects(db, current.user_id, session)).filter(row => row.owner_organization_id === organization.organization_id);
    }
    if (context.kind === 'project') {
      project = await db.collection('analysis_runs').findOne({ analysis_run_id: id(context.id) }, { session });
      if (!project || project.metadata?.archived === true) throw unavailable();
      membership = memberships.find(row => row.organization_id === project.organization_id) || null;
      if (project.organization_id != null) {
        organization = await db.collection('identity_organizations').findOne({ organization_id: project.organization_id, status: 'active' }, { session });
        if (!organization) throw unavailable();
      }
      projectGrants = await grants.list(db, project.analysis_run_id, current.user_id, session);
      const personalOwner = project.organization_id == null && Number(project.requested_by_user_id) === current.user_id;
      if (!membership && !personalOwner && !projectGrants.some(row => active(row) && row.effect === 'allow')) throw unavailable();
    }
    const publicContext = { ...context, organization_id: organization?.organization_id ?? null, project_id: project?.analysis_run_id ?? null };
    return { actor: { user_id: current.user_id, role: membership?.role || null }, context: publicContext,
      versions: { policy: P.VERSION, session: current.session_version ?? 0, membership: organization?.membership_revision ?? 0, resource: project?.dorsey_authorization_revision ?? 0, grants: grantVersion(projectGrants), credential: 'unverified' },
      profile: { ...(current.profile || {}) }, _current: current, _project: project, _organization: organization, _membership: membership, _grants: projectGrants };
  }
  function present(resolved) { const { _current, _project, _organization, _membership, _grants, ...publicResolved } = resolved; return publicResolved; }
  function resourceInput(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['kind', 'id'].includes(key)) || !P.KINDS.includes(input.kind) || typeof input.id !== 'string' || input.id.length > 100) throw new ApiError(400, 'Referencia de recurso no válida.');
    return { kind: input.kind, id: input.id };
  }
  async function resourceIn(db, resolved, requested, session) {
    const resource = resourceInput(requested), context = resolved.context;
    if (resource.kind === 'identity') return resource.id === String(resolved.actor.user_id) ? { ...resource, organization_id: null, record: null } : null;
    if (resource.kind === 'map') return resource.id === 'base' ? { ...resource, organization_id: context.organization_id, record: null } : null;
    if (resource.kind === 'feed') {
      const expected = context.kind === 'personal' ? resolved.actor.user_id : context.kind === 'organization' ? context.organization_id : null;
      return expected != null && resource.id === String(expected) ? { ...resource, organization_id: context.organization_id, record: null } : null;
    }
    if (resource.kind === 'organization') return context.kind === 'organization' && resource.id === String(context.organization_id) ? { ...resource, organization_id: context.organization_id, record: resolved._organization } : null;
    if (resource.id === 'collection') return context.kind === 'organization' && ['project', 'asset', 'comparison'].includes(resource.kind) ? { ...resource, organization_id: context.organization_id, record: null } : null;
    // A project ID is not a comparison ID. Only the existing organizational
    // collection is exposed until a canonical comparison binding is supplied.
    if (resource.kind === 'comparison') return null;
    if (resource.kind === 'project') {
      if (!validId(resource.id)) return null;
      const project = context.kind === 'project' ? resolved._project : await db.collection('analysis_runs').findOne({ analysis_run_id: id(resource.id), organization_id: context.organization_id }, { session });
      if (!project || project.analysis_run_id !== id(resource.id) || project.metadata?.archived) return null;
      if (context.kind === 'personal' && (project.organization_id != null || project.requested_by_user_id !== resolved.actor.user_id)) return null;
      return { ...resource, organization_id: project.organization_id ?? null, record: project };
    }
    if (resource.kind === 'asset') {
      const parsed = /^(platform|soi):([1-9][0-9]*)$/.exec(resource.id); if (!parsed || !validId(parsed[2]) || context.kind !== 'organization') return null;
      const row = await db.collection(parsed[1] === 'platform' ? 'locations' : 'soi_assets').findOne({ location_id: Number(parsed[2]), organization_id: context.organization_id }, { session });
      return row && row.metadata?.archived !== true ? { ...resource, organization_id: context.organization_id, record: row } : null;
    }
    // There is no generic document authority: future document grants must bind
    // the canonical document and its project explicitly, not infer ownership.
    return null;
  }
  async function decisionIn(db, resolved, operation, requested, session) {
    operation = P.canonicalOperation(operation);
    if (!P.OPERATIONS.includes(operation)) throw new ApiError(400, 'Operación no registrada.');
    const resource = await resourceIn(db, resolved, requested, session);
    let grant = false, deny = false;
    if (resource) {
      if (resource.kind === 'identity') grant = ['read', 'update', 'manage'].includes(operation);
      else if (resource.kind === 'map') grant = operation === 'read' || resolved._membership && P.organizationAllows(resolved._membership.role, 'map', operation);
      else if (resolved.context.kind === 'personal') grant = resource.kind === 'feed' && ['read', 'create', 'publish'].includes(operation) || resource.kind === 'project' && resource.record?.organization_id == null && ['read', 'update', 'manage', 'create', 'analyze'].includes(operation);
      else if (resolved._membership) grant = P.organizationAllows(resolved._membership.role, resource.kind, operation);
      if (resource.kind === 'project' && resource.record || resolved.context.kind === 'project' && resource.kind === 'comparison') {
        const targetProject = resource.kind === 'project' ? resource.record : resolved._project;
        const personalOwner = targetProject.organization_id == null && targetProject.requested_by_user_id === resolved.actor.user_id;
        if (personalOwner) grant = ['read', 'create', 'update', 'publish', 'manage', 'analyze'].includes(operation);
        const projectId = resource.kind === 'project' ? resource.record.analysis_run_id : resolved.context.project_id;
        const rows = resolved.context.kind === 'project' ? resolved._grants : await grants.list(db, projectId, resolved.actor.user_id, session);
        const applicable = rows.filter(row => active(row) && row.operations?.includes(operation));
        // A project grant never opens a personal or organization collection.
        if (resolved.context.kind === 'project') grant ||= applicable.some(row => row.effect === 'allow');
        deny = applicable.some(row => row.effect === 'deny');
      }
    }
    const authorization = P.authorize({ session: true, context: true, grant: Boolean(grant), conditions: Boolean(resource) && operation !== 'sign', deny });
    return { ...authorization, reason: authorization.allowed ? 'authorized' : !resource ? 'resource_unavailable' : deny ? 'explicit_denial' : operation === 'sign' ? 'verified_professional_evidence_required' : 'no_applicable_grant', versions: resolved.versions, context: resolved.context, operation, resource: { kind: requested.kind, id: requested.id }, _resource: resource };
  }
  async function barrier(db, resolved, resource, session) {
    if (!session) throw new ApiError(500, 'La escritura requiere una transacción de autorización.');
    await db.collection('identity_users').updateOne({ user_id: resolved.actor.user_id }, { $inc: { dorsey_access_revision: 1 } }, { session });
    if (resolved.context.organization_id != null) await db.collection('identity_organizations').updateOne({ organization_id: resolved.context.organization_id }, { $inc: { dorsey_access_revision: 1 } }, { session });
    const projectId = resolved.context.project_id || resource?.kind === 'project' && resource.record?.analysis_run_id;
    if (projectId) await db.collection('analysis_runs').updateOne({ analysis_run_id: projectId }, { $inc: { dorsey_access_revision: 1 } }, { session });
  }
  async function resolveContext(user, requested, options = {}) { return present(await resolveIn(await database(options), user, requested, options.session)); }
  async function evaluate(user, requested, operation, resource, options = {}) {
    const db = await database(options), resolved = await resolveIn(db, user, requested, options.session);
    const { _resource, ...decision } = await decisionIn(db, resolved, operation, resource, options.session); return decision;
  }
  async function evaluateMany(user, requested, requirements, options = {}) {
    if (!Array.isArray(requirements) || requirements.length > 200) throw new ApiError(400, 'Demasiados permisos solicitados.');
    const db = await database(options), resolved = await resolveIn(db, user, requested, options.session);
    const evaluateEntry = async entry => { const { _resource, ...decision } = await decisionIn(db, resolved, entry.operation || entry.action, entry.resource, options.session); return decision; };
    // MongoDB's driver does not support concurrent operations on one transaction
    // session. Independent nontransactional reads may still run in parallel.
    if (options.session) { const decisions = []; for (const entry of requirements) decisions.push(await evaluateEntry(entry)); return decisions; }
    return Promise.all(requirements.map(evaluateEntry));
  }
  async function requireAccess(user, requested, operation, resource, options = {}) {
    const db = await database(options), resolved = await resolveIn(db, user, requested, options.session);
    const { _resource, ...decision } = await decisionIn(db, resolved, operation, resource, options.session);
    if (!decision.allowed) throw new ApiError(decision.reason === 'resource_unavailable' ? 404 : 403, 'No tienes autorización vigente para esta operación.');
    if (options.write) { if (!options.db || !options.session) throw new ApiError(500, 'La escritura requiere una transacción de autorización.'); await barrier(db, resolved, _resource, options.session); }
    return { ...present(resolved), resource: _resource, decision };
  }
  async function listContexts(user, options = {}) {
    const db = await database(options), current = await validateSessionIn(db, user, options.session, now());
    const memberships = (await findActiveMemberships(db, current.user_id, options.session)).filter(row => ['admin','analyst','viewer'].includes(row.role));
    const contexts = [{ kind: 'personal', id: String(current.user_id), label: 'Personal' }, ...memberships.map(row => ({ kind: 'organization', id: String(row.organization_id), label: row.organization_name }))];
    const incoming = await grants.subjects(db, current.user_id, options.session);
    for (const projectId of [...new Set(incoming.filter(row => active(row) && row.effect === 'allow').map(row => row.resource_id))]) {
      try { const resolved = await resolveIn(db, user, { kind: 'project', id: projectId }, options.session); const decision = await decisionIn(db, resolved, 'read', { kind: 'project', id: projectId }, options.session); if (decision.allowed) contexts.push({ kind: 'project', id: projectId, label: resolved._project.project_name || 'Proyecto compartido' }); } catch (error) { if (![403,404].includes(error.statusCode)) throw error; }
    }
    return { data: contexts };
  }
  const transact = (options, work) => options?.db && options?.session ? work(options.db, options.session) : infra().withMongoTransaction(work);
  async function grant(user, context, projectId, input = {}, options = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['subject_user_id', 'operations', 'effect', 'expires_at'].includes(key)) || !validId(input.subject_user_id) || !Array.isArray(input.operations) || !input.operations.length || input.operations.length > P.OPERATIONS.length || input.operations.some(op => !P.OPERATIONS.includes(op)) || new Set(input.operations).size !== input.operations.length || !['allow','deny'].includes(input.effect || 'allow')) throw new ApiError(400, 'La concesión requiere destinatario y operaciones explícitas.');
    const expires = input.expires_at == null ? new Date(now() + 7 * 86400000) : new Date(input.expires_at);
    if (!Number.isFinite(expires.getTime()) || expires.getTime() <= now() || expires.getTime() > now() + 366 * 86400000) throw new ApiError(400, 'Vigencia de concesión no válida.');
    return transact(options, async (db, session) => {
      const access = await requireAccess(user, context, 'manage', { kind: 'project', id: String(projectId) }, { db, session, write: true });
      if ((await grants.list(db, projectId, null, session)).length >= 180) throw new ApiError(429, 'Revisa las concesiones existentes antes de añadir más.');
      for (const operation of input.operations) {
        const own = await evaluate(user, context, operation, { kind: 'project', id: String(projectId) }, { db, session });
        if (!own.allowed) throw new ApiError(403, 'No puedes conceder una operación que no tienes autorizada.');
      }
      if (!await db.collection('identity_users').findOne({ user_id: Number(input.subject_user_id), status: { $ne: 'disabled' } }, { session })) throw unavailable();
      const row = { grant_id: crypto.randomUUID(), resource_kind: 'project', resource_id: String(projectId), subject_user_id: Number(input.subject_user_id), owner_organization_id: access.resource.organization_id, operations: [...input.operations].sort(), effect: input.effect || 'allow', expires_at: expires, status: 'active', revision: 1, created_by: access.actor.user_id, created_at: new Date(now()), updated_at: new Date(now()) };
      await grants.insert(db, row, session);
      await db.collection('analysis_runs').updateOne({ analysis_run_id: id(projectId) }, { $inc: { dorsey_authorization_revision: 1 } }, { session });
      await appendPlatformAudit(infra(), db, session, { organizationId: row.owner_organization_id, userId: access.actor.user_id }, 'dorsey.project_grant.created', 'analysis_runs', projectId, { grant_id: row.grant_id, effect: row.effect, operation_count: row.operations.length });
      return { data: row };
    });
  }
  async function revokeGrant(user, context, grantId, expectedRevision, options = {}) {
    if (typeof grantId !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(grantId) || !Number.isSafeInteger(expectedRevision) || expectedRevision < 1) throw new ApiError(400, 'La concesión requiere su revisión vigente.');
    return transact(options, async (db, session) => {
      const current = await grants.get(db, grantId, session); if (!current) throw unavailable();
      const access = await requireAccess(user, context, 'manage', { kind: 'project', id: current.resource_id }, { db, session, write: true });
      if (current.revision !== expectedRevision) throw new ApiError(409, 'La concesión cambió; recupérala antes de revocar.');
      const result = await grants.update(db, grantId, expectedRevision, { status: 'revoked', revision: expectedRevision + 1, revoked_by: access.actor.user_id, updated_at: new Date(now()) }, session);
      if (result.matchedCount !== 1) throw new ApiError(409, 'La concesión cambió; recupérala antes de revocar.');
      await db.collection('analysis_runs').updateOne({ analysis_run_id: id(current.resource_id) }, { $inc: { dorsey_authorization_revision: 1 } }, { session });
      await appendPlatformAudit(infra(), db, session, { organizationId: access.resource.organization_id, userId: access.actor.user_id }, 'dorsey.project_grant.revoked', 'analysis_runs', current.resource_id, { grant_id: grantId });
      return { data: { grant_id: grantId, revision: expectedRevision + 1, status: 'revoked' } };
    });
  }
  async function listGrants(user, context, projectId, options = {}) { const db = await database(options); await requireAccess(user, context, 'manage', { kind: 'project', id: String(projectId) }, { ...options, db }); return { data: await grants.list(db, projectId, null, options.session) }; }
  return { resolveContext, evaluate, evaluateMany, requireAccess, listContexts, grant, revokeGrant, listGrants };
}
module.exports = { createDorseyAuthorizationService };
