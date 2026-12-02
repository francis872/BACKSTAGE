const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');
const { canonical } = require('./hebraCipher.service');
const { createDorseyWorldsRepository, WORLDS } = require('../repositories/dorseyWorlds.repository');
const { createDorseyAuthorizationService } = require('./dorseyAuthorization.service');
const { object, validateWorldState, validateSettings, nextState, VERSION: STATE_VERSION } = require('../domain/dorseyState');
const guidance = require('../infrastructure/dorseyProfiles.json');
const hash = value => crypto.createHash('sha256').update(canonical(value)).digest('hex');
const worldId = value => typeof value === 'string' && /^dorsey_[a-f0-9]{64}$/.test(value);
const revision = value => Number.isSafeInteger(value) && value >= 0 && value < 1000000000;
const emptySettings = () => validateSettings({});
const DEFAULT_BUDGETS = Object.freeze({ network_kb: 2048, memory_mb: 256, compute_ms: 100, visual: 10 });
const LIMITS = Object.freeze({ network_kb: 16384, memory_mb: 1024, compute_ms: 2000, visual: 20 });

function createDorseyWorldService({ infrastructure, env = process.env, now = Date.now, authorization } = {}) {
  const infra = () => infrastructure || require('../infrastructure/platformMongo');
  const auth = authorization || createDorseyAuthorizationService({ infrastructure, now });
  const repository = createDorseyWorldsRepository({ env, now });
  const catalog = () => require('../infrastructure/dorseyCatalog');
  const composer = () => require('../domain/dorseyComposer');
  const optionsDb = options => options?.db || infra().getMongoDatabase();
  const personal = user => ({ kind: 'personal', id: String(user.user_id) });
  function anchor(context, user) {
    return context.kind === 'personal' ? { kind: 'identity', id: String(user.user_id) } : { kind: context.kind, id: context.id };
  }
  function contextInput(user, value) {
    if (value === undefined) return user.organization_id ? { kind: 'organization', id: String(user.organization_id) } : personal(user);
    object(value, ['kind', 'id']);
    if (!['personal', 'organization', 'project'].includes(value.kind) || typeof value.id !== 'string' || !/^[1-9][0-9]*$/.test(value.id)) throw new ApiError(400, 'Selecciona un contexto válido.');
    return { kind: value.kind, id: value.id };
  }
  function specification(user, input = {}) {
    object(input, ['context', 'task', 'intent', 'budgets', 'entry', 'previous_world_id']);
    const ctx = contextInput(user, input.context), taskId = input.task || (ctx.kind === 'project' ? 'professional-work' : 'read-feed');
    if (typeof taskId !== 'string' || !catalog().getTask(taskId)) throw new ApiError(400, 'La tarea no está registrada.');
    const intent = input.intent || { tasks: [taskId] };
    object(intent, ['tasks']);
    if (!Array.isArray(intent.tasks) || intent.tasks.length > 12 || intent.tasks.some(value => typeof value !== 'string' || !catalog().getTask(value))) throw new ApiError(400, 'La intención requiere tareas registradas.');
    const budgets = { ...DEFAULT_BUDGETS };
    if (input.budgets !== undefined) {
      object(input.budgets, Object.keys(LIMITS));
      for (const [key, value] of Object.entries(input.budgets)) {
        if (!Number.isFinite(value) || value < 0 || value > LIMITS[key]) throw new ApiError(400, 'El presupuesto de carga no es válido.');
        budgets[key] = value;
      }
    }
    if (input.entry !== undefined && !catalog().CATALOG.variants.some(value => value.id === input.entry)) throw new ApiError(400, 'La herramienta no está registrada.');
    if (input.previous_world_id !== undefined && !worldId(input.previous_world_id)) throw new ApiError(400, 'Referencia de entorno no válida.');
    return { context: ctx, task: taskId, intent: { tasks: [...new Set(intent.tasks)].sort() }, budgets, ...(input.entry ? { entry: input.entry } : {}), ...(input.previous_world_id ? { previous_world_id: input.previous_world_id } : {}) };
  }
  async function settingsIn(db, user, session) {
    const stored = await repository.readPreferences(db, Number(user.user_id), session);
    return { revision: stored?.row.revision || 0, ...(stored?.value || emptySettings()) };
  }
  async function getPreferences(user) {
    const db = await optionsDb();
    await auth.requireAccess(user, personal(user), 'read', { kind: 'identity', id: String(user.user_id) }, { db });
    return settingsIn(db, user);
  }
  async function publicCatalog(user) {
    await auth.resolveContext(user, personal(user));
    return { version: catalog().VERSION, tasks: Object.values(catalog().TASKS).map(task => ({ id: task.id, label: task.label, limitations: task.limitations || [] })), unavailable: catalog().UNAVAILABLE, availability: 'evaluated_per_resource_and_context', profile_declarations_grant_permissions: false };
  }
  async function savePreferences(user, input) {
    object(input, ['revision', 'settings']);
    if (!revision(input.revision)) throw new ApiError(400, 'Las preferencias requieren su revisión vigente.');
    const value = validateSettings(input.settings);
    const known = new Set(catalog().CATALOG.variants.map(item => item.id));
    if (['pinned', 'hidden', 'boosted'].some(key => value.preferences[key].some(id => !known.has(id))) || value.preferences.entry && !known.has(value.preferences.entry)) throw new ApiError(400, 'Las preferencias contienen herramientas no registradas.');
    return infra().withMongoTransaction(async (db, session) => {
      await auth.requireAccess(user, personal(user), 'update', { kind: 'identity', id: String(user.user_id) }, { db, session, write: true });
      const current = await settingsIn(db, user, session);
      if (current.revision !== input.revision) throw new ApiError(409, 'Tus preferencias cambiaron en otra vista. Consérvalas y vuelve a consultarlas.');
      const saved = await repository.savePreferences(db, Number(user.user_id), input.revision, value, session);
      await require('./platformAudit.service').appendPlatformAudit(infra(), db, session, { organizationId: null, userId: user.user_id }, 'dorsey.preferences.saved', 'dorsey_preferences', user.user_id, { revision: saved.revision, profile_count: value.profiles.length });
      return saved;
    });
  }
  function bindings(context, user) {
    const org = context.kind === 'organization', project = context.kind === 'project';
    return {
      self: { kind: 'identity', id: String(user.user_id) }, map: { kind: 'map', id: 'base' },
      ...(context.kind !== 'project' ? { feed: { kind: 'feed', id: context.id } } : {}),
      ...(org || project ? { projects: { kind: 'project', id: project ? context.id : 'collection' } } : {}),
      ...(org ? { comparison: { kind: 'comparison', id: 'collection' } } : {}),
      ...(org ? { assets: { kind: 'asset', id: 'collection' }, organization: { kind: 'organization', id: context.id } } : {}),
    };
  }
  async function resolve(user, input = {}, options = {}) {
    const spec = specification(user, input), db = await optionsDb(options), session = options.session;
    const resolved = await auth.resolveContext(user, spec.context, { db, session });
    await auth.requireAccess(user, spec.context, 'read', anchor(spec.context, user), { db, session });
    const settings = await settingsIn(db, user, session), profile = settings.profiles.find(item => item.id === settings.active_profile);
    const declaredTasks = profile ? [...new Set([...(guidance.professions[profile.profession.trim().toLocaleLowerCase('es')] || []), ...profile.interests, ...profile.needs])].filter(id => catalog().getTask(id)) : [];
    const resourceBindings = bindings(spec.context, user), requirements = [], operations = new Map();
    for (const item of catalog().CATALOG.variants) for (const op of [...item.minimum, ...item.optional]) {
      const key = op.resourceKey + ':' + op.action;
      if (resourceBindings[op.resourceKey] && !operations.has(key)) { operations.set(key, requirements.length); requirements.push({ action: op.action, resource: resourceBindings[op.resourceKey] }); }
    }
    const decisions = await auth.evaluateMany(user, spec.context, requirements, { db, session });
    let previousSelected = [];
    if (spec.previous_world_id) {
      const previous = await repository.readWorld(db, Number(user.user_id), spec.previous_world_id, session);
      if (previous && canonical(previous.row.context) === canonical(spec.context)) previousSelected = previous.value.manifest.selected;
    }
    const task = catalog().getTask(spec.task), versions = { ...resolved.versions, identity: String(user.user_id), settings: settings.revision, state: STATE_VERSION, 'profile-guidance': guidance.version };
    const preferences = { ...settings.preferences, ...(spec.entry ? { entry: spec.entry } : {}) };
    const manifest = composer().composeWorld({ identity: { user_id: Number(user.user_id) }, context: spec.context, task, intent: { ...spec.intent, ...(spec.entry ? { entry: spec.entry } : {}) }, preferences, profile: { tasks: declaredTasks }, previousSelected, budgets: spec.budgets, versions, resourceBindings,
      authorize: op => decisions[operations.get(op.resourceKey + ':' + op.action)]?.allowed === true });
    composer().validateManifest(manifest);
    return { manifest, spec, scope_key: hash({ user: user.user_id, context: spec.context, versions, resources: resourceBindings }), declared_profile: profile ? { id: profile.id, profession: profile.profession, verified: false } : null,
      credentials: { professional_verification: 'not_configured', signing_available: false }, lifecycle: { state: 'AUSENTE', revision: 0, persisted: false }, settings_revision: settings.revision,
      limitations: [...(task.limitations || []), 'Los presupuestos son estimaciones de planificación de componentes; no son límites del sistema operativo ni certificación de ancho de banda cartográfico.'] };
  }
  async function prepare(user, input) {
    const result = await resolve(user, input);
    return { ...result, lifecycle: { state: nextState('AUSENTE', 'prepare'), revision: 0, persisted: false }, business_operations: 0, server_writes: 0 };
  }
  function present(stored, resolution) {
    return { manifest: stored.value.manifest, scope_key: resolution.scope_key, spec: stored.value.spec, lifecycle: { state: stored.row.state, revision: stored.row.revision, persisted: true }, saved_state: stored.value.saved_state || {}, restored_after_authorization: stored.row.state === 'RECUPERADO' };
  }
  async function storedIn(db, user, id, session) {
    if (!worldId(id)) throw new ApiError(400, 'Referencia de entorno no válida.');
    const metadata = await db.collection(WORLDS).findOne({ user_id: Number(user.user_id), world_id: id, expires_at: { $gt: new Date(now()) } }, { session });
    if (!metadata) throw new ApiError(404, 'El entorno no está disponible.');
    await auth.requireAccess(user, metadata.context, 'read', anchor(metadata.context, user), { db, session });
    const current = await repository.readWorld(db, Number(user.user_id), id, session);
    if (!current) throw new ApiError(404, 'El entorno no está disponible.');
    return current;
  }
  async function getWorld(user, id) {
    const db = await optionsDb(), stored = await storedIn(db, user, id);
    const resolution = await resolve(user, stored.value.spec, { db });
    if (resolution.manifest.world_id !== id || stored.row.state === 'INVALIDADO') throw new ApiError(409, 'La autorización o las preferencias cambiaron. Vuelve a resolver el entorno.');
    return present(stored, resolution);
  }
  function command(input, isActivation) {
    object(input, isActivation ? ['spec', 'world_id', 'revision', 'command_key', 'intention'] : ['revision', 'command_key', 'state', 'intention']);
    if (!revision(input.revision) || typeof input.command_key !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(input.command_key)) throw new ApiError(400, 'El cambio requiere revisión y un identificador de comando.');
    if (isActivation && !['open_context', 'open_project', 'open_property', 'request_tool'].includes(input.intention)) throw new ApiError(400, 'Abre el entorno mediante una navegación intencional. La precarga no lo activa.');
    if (input.state !== undefined) validateWorldState(input.state);
  }
  async function mutate(user, id, action, input) {
    const isActivation = action === 'activate'; command(input, isActivation);
    if (isActivation && !worldId(input.world_id) || !isActivation && !worldId(id)) throw new ApiError(400, 'Referencia de entorno no válida.');
    const target = isActivation ? input.world_id : id;
    const result = await infra().withMongoTransaction(async (db, session) => {
      let stored, spec;
      if (isActivation) {
        spec = specification(user, input.spec);
        await auth.requireAccess(user, spec.context, 'read', anchor(spec.context, user), { db, session });
        stored = await repository.readWorld(db, Number(user.user_id), target, session);
      } else { stored = await storedIn(db, user, target, session); spec = stored.value.spec; }
      const resolution = await resolve(user, spec, { db, session });
      if (resolution.manifest.world_id !== target || stored?.row.state === 'INVALIDADO') {
        if (stored && stored.row.state !== 'INVALIDADO') {
          await auth.requireAccess(user, spec.context, 'read', anchor(spec.context, user), { db, session, write: true });
          await repository.writeWorld(db, stored.row, { user_id: Number(user.user_id), world_id: target, context: spec.context, state: 'INVALIDADO' }, stored.value, session);
        }
        return { invalidated: true };
      }
      if (resolution.manifest.status === 'infeasible') throw new ApiError(422, 'La tarea requiere capacidades o recursos que todavía no están disponibles. Elige una alternativa autorizada.');
      const fingerprint = hash({ action, world_id: target, input });
      if (stored?.value.last_command?.key === input.command_key) {
        if (stored.value.last_command.fingerprint !== fingerprint) throw new ApiError(409, 'Ese comando ya se usó para otro cambio.');
        return { ...present(stored, resolution), idempotent_replay: true };
      }
      if ((stored?.row.revision || 0) !== input.revision) throw new ApiError(409, 'El entorno cambió en otra vista. Conserva tu borrador y recupéralo.');
      if (action === 'recover' && input.intention !== 'request_tool' && input.intention !== 'open_context') throw new ApiError(400, 'Recupera el entorno mediante una acción intencional.');
      await auth.requireAccess(user, spec.context, 'read', anchor(spec.context, user), { db, session, write: true });
      const state = nextState(stored?.row.state || 'AUSENTE', action);
      const savedState = input.state === undefined ? stored?.value.saved_state || {} : validateWorldState(input.state);
      if (savedState.selection?.id && ['project', 'asset'].includes(savedState.selection.kind)) await auth.requireAccess(user, spec.context, 'read', { kind: savedState.selection.kind, id: savedState.selection.id }, { db, session });
      const value = { spec, manifest: resolution.manifest, saved_state: savedState, last_command: { key: input.command_key, fingerprint } };
      const updated = await repository.writeWorld(db, stored?.row, { user_id: Number(user.user_id), world_id: target, context: spec.context, state }, value, session);
      await require('./platformAudit.service').appendPlatformAudit(infra(), db, session, { organizationId: resolution.manifest.context.organization_id ?? (spec.context.kind === 'organization' ? Number(spec.context.id) : null), userId: user.user_id }, 'dorsey.world.' + action, 'dorsey_world', target, { state, revision: updated.row.revision, manifest_hash: resolution.manifest.integrity, parameters: 'omitted' });
      return present(updated, resolution);
    });
    if (result.invalidated) throw new ApiError(409, 'La composición cambió. Vuelve a resolver el entorno con permisos vigentes.');
    return result;
  }
  async function project(user, id) {
    const access = await auth.requireAccess(user, { kind: 'project', id: String(id) }, 'read', { kind: 'project', id: String(id) });
    const row = access.resource.record;
    return { data: { analysis_run_id: row.analysis_run_id, project_name: row.project_name || row.name || 'Proyecto', status: row.status, organization_id: row.organization_id ?? null, metadata: row.metadata || {}, created_at: row.created_at, updated_at: row.updated_at, dorsey_revision: row.dorsey_content_revision || 0 }, context: access.context,
      permissions: { read: true, update: (await auth.evaluate(user, { kind: access.context.kind, id: access.context.id }, 'update', { kind: 'project', id: String(id) })).allowed }, canonical_resource: true };
  }
  async function updateProject(user, id, input) {
    object(input, ['revision', 'name']);
    if (!revision(input.revision) || typeof input.name !== 'string' || !input.name.trim() || input.name.length > 200) throw new ApiError(400, 'Indica nombre y revisión del proyecto.');
    return infra().withMongoTransaction(async (db, session) => {
      const context = { kind: 'project', id: String(id) }, resource = { kind: 'project', id: String(id) };
      const access = await auth.requireAccess(user, context, 'update', resource, { db, session, write: true });
      const current = access.resource.record;
      if ((current.dorsey_content_revision || 0) !== input.revision) throw new ApiError(409, 'El proyecto cambió; consulta la versión actual antes de editar.');
      const filter = { analysis_run_id: Number(id), ...(input.revision ? { dorsey_content_revision: input.revision } : { $or: [{ dorsey_content_revision: 0 }, { dorsey_content_revision: { $exists: false } }] }) };
      const changed = await db.collection('analysis_runs').updateOne(filter, { $set: { project_name: input.name.trim(), updated_at: new Date(now()), dorsey_content_revision: input.revision + 1 } }, { session });
      if (changed.matchedCount !== 1) throw new ApiError(409, 'El proyecto cambió durante la edición.');
      await require('./platformAudit.service').appendPlatformAudit(infra(), db, session, { organizationId: current.organization_id, userId: user.user_id }, 'dorsey.project.renamed', 'analysis_runs', id, { revision: input.revision + 1 });
      return { data: { analysis_run_id: Number(id), project_name: input.name.trim(), dorsey_revision: input.revision + 1 }, canonical_resource: true };
    });
  }
  return { resolve, prepare, publicCatalog, getPreferences, savePreferences, getWorld, activate: (user, input) => mutate(user, null, 'activate', input), suspend: (user, id, input) => mutate(user, id, 'suspend', input), recover: (user, id, input) => mutate(user, id, 'recover', input), save: (user, id, input) => mutate(user, id, 'save', input), project, updateProject, authorization: auth };
}
module.exports = { createDorseyWorldService, DEFAULT_BUDGETS, LIMITS };
