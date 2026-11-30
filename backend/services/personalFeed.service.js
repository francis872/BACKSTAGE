const ApiError = require('../utils/ApiError');
const { validateSessionIn } = require('./accountSecurity.service');
const { createHebraCipher } = require('./hebraCipher.service');
const { appendPlatformAudit } = require('./platformAudit.service');
const KIND = 'dorsey.personal_feed';
const positive = value => typeof value !== 'boolean' && /^[1-9][0-9]*$/.test(String(value)) && Number.isSafeInteger(Number(value));
const id = value => { if (!positive(value)) throw new ApiError(400, 'Referencia de publicación inválida.'); return Number(value); };
function fields(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !allowed.includes(key))) throw new ApiError(400, 'La publicación contiene campos no admitidos.');
}
function text(value, maximum) {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) throw new ApiError(400, `Escribe entre 1 y ${maximum} caracteres.`);
  return value.trim();
}
// Native identity, transaction, event collection, Hebra and audit chain. Personal
// posts never address an organizational Feed audience or carry project data.
function createPersonalFeedService({ infrastructure, env = process.env, now = Date.now } = {}) {
  const infra = () => infrastructure || require('../infrastructure/platformMongo');
  const cipher = createHebraCipher(env);
  const binding = row => ({ scope: KIND, event_id: row.operational_event_id, owner_user_id: row.owner_user_id, visibility: row.visibility, revision: row.revision, parent_event_id: row.parent_event_id || null });
  async function actor(db, user, session, write = false) {
    const current = await validateSessionIn(db, user, session, now());
    if (write) await db.collection('identity_users').updateOne({ user_id: current.user_id }, { $inc: { dorsey_access_revision: 1 } }, { session });
    return current;
  }
  const audience = userId => ({ $or: [{ owner_user_id: userId }, { visibility: 'public' }] });
  function present(row) {
    const payload = cipher.open(row.envelope, row.commitment, binding(row));
    return { operational_event_id: row.operational_event_id, author_name: payload.author_name, content: payload.content, created_at: row.created_at, visibility: row.visibility, shared: row.visibility === 'public', project_reference: null };
  }
  async function validateSession(user) { return actor(await infra().getMongoDatabase(), user); }
  async function capabilities(user) {
    await validateSession(user);
    return { scope: 'personal', can_read: cipher.configured(), can_publish: cipher.configured(), can_comment: cipher.configured(), default_visibility: 'private', professional_credentials_verified: false };
  }
  async function list(user, query = {}) {
    fields(query, ['context','limit','before']);
    if (query.context != null && query.context !== 'personal') throw new ApiError(400, 'Contexto de Feed inválido.');
    const limit = query.limit == null ? 40 : id(query.limit); if (limit > 100) throw new ApiError(400, 'Máximo 100 publicaciones por consulta.');
    const db = await infra().getMongoDatabase(), current = await actor(db, user);
    const filter = { kind: KIND, entry_type: 'post', deleted: false, ...audience(current.user_id) };
    if (query.before != null) filter.operational_event_id = { $lt: id(query.before) };
    const rows = await db.collection('operational_events').find(filter).sort({ operational_event_id: -1 }).limit(limit + 1).toArray();
    const page = rows.slice(0, limit), parentIds = page.map(row => row.operational_event_id);
    const comments = parentIds.length ? await db.collection('operational_events').find({ kind: KIND, entry_type: 'comment', parent_event_id: { $in: parentIds }, deleted: false, ...audience(current.user_id) }).sort({ operational_event_id: -1 }).limit(200).toArray() : [];
    return { data: page.map(row => ({ ...present(row), comments: comments.filter(comment => comment.parent_event_id === row.operational_event_id).slice(0, 10).reverse().map(present), comments_limited: (row.comment_revision || 0) > comments.filter(comment => comment.parent_event_id === row.operational_event_id).slice(0, 10).length })), next_before: rows.length > limit ? page.at(-1).operational_event_id : null,
      scope: 'personal', permissions: { can_publish: cipher.configured(), can_comment: cipher.configured() } };
  }
  async function publish(user, input = {}) {
    fields(input, ['content','visibility']); const content = text(input.content, 4000), visibility = input.visibility || 'private';
    if (!['private','public'].includes(visibility)) throw new ApiError(400, 'Elige visibilidad privada o pública explícita.');
    return infra().withMongoTransaction(async (db, session) => {
      const current = await actor(db, user, session, true), eventId = await infra().nextId('operational_events', session);
      const row = { operational_event_id: eventId, kind: KIND, entry_type: 'post', organization_id: null, owner_user_id: current.user_id, actor_user_id: current.user_id, visibility, revision: 1, deleted: false, created_at: new Date(now()) };
      Object.assign(row, cipher.seal({ content, author_name: current.name || 'Persona usuaria' }, binding(row)));
      await db.collection('operational_events').insertOne(row, { session });
      await appendPlatformAudit(infra(), db, session, { organizationId: null, userId: current.user_id }, 'dorsey.personal_feed.published', 'operational_events', eventId, { visibility, content: 'omitted_for_privacy' });
      return { operational_event_id: eventId, created_at: row.created_at, visibility };
    });
  }
  async function comment(user, parentId, input = {}) {
    fields(input, ['content']); const content = text(input.content, 2000); parentId = id(parentId);
    return infra().withMongoTransaction(async (db, session) => {
      const current = await actor(db, user, session, true);
      const parent = await db.collection('operational_events').findOne({ kind: KIND, entry_type: 'post', operational_event_id: parentId, deleted: false, ...audience(current.user_id) }, { session });
      if (!parent) throw new ApiError(404, 'Publicación no disponible.');
      present(parent);
      await db.collection('operational_events').updateOne({ operational_event_id: parentId, kind: KIND }, { $inc: { comment_revision: 1 } }, { session });
      const eventId = await infra().nextId('operational_events', session);
      const row = { operational_event_id: eventId, kind: KIND, entry_type: 'comment', organization_id: null, owner_user_id: current.user_id, actor_user_id: current.user_id, parent_event_id: parentId, visibility: parent.visibility, revision: 1, deleted: false, created_at: new Date(now()) };
      Object.assign(row, cipher.seal({ content, author_name: current.name || 'Persona usuaria' }, binding(row)));
      await db.collection('operational_events').insertOne(row, { session });
      await appendPlatformAudit(infra(), db, session, { organizationId: null, userId: current.user_id }, 'dorsey.personal_feed.commented', 'operational_events', eventId, { parent_event_id: parentId, content: 'omitted_for_privacy' });
      return { operational_event_id: eventId, created_at: row.created_at };
    });
  }
  return { validateSession, capabilities, list, publish, comment };
}
module.exports = { createPersonalFeedService, KIND };
