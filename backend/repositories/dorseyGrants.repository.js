const COLLECTION = 'dorsey_grants';
const ApiError = require('../utils/ApiError');
const INDEXES = Object.freeze([
  [{ grant_id: 1 }, { unique: true, name: 'dorsey_grant_id_v1' }],
  [{ resource_kind: 1, resource_id: 1, subject_user_id: 1, status: 1 }, { name: 'dorsey_grant_scope_v1' }],
]);
function createDorseyGrantsRepository({ now = Date.now } = {}) {
  async function bounded(cursor) {
    const rows = await cursor.limit(201).toArray();
    if (rows.length > 200) throw new ApiError(503, 'Las concesiones requieren revisión administrativa antes de continuar.');
    return rows;
  }
  return {
    // Historical grants stay available to the audit trail; they do not consume
    // the bounded current-authority query or prevent replacing expired access.
    list: (db, resourceId, subjectId, session) => bounded(db.collection(COLLECTION).find({ resource_kind: 'project', resource_id: String(resourceId), status: 'active', $or: [{ expires_at: { $gt: new Date(now()) } }, { expires_at: null }], ...(subjectId == null ? {} : { subject_user_id: Number(subjectId) }) }, { session }).sort({ grant_id: 1 })),
    subjects: (db, subjectId, session) => bounded(db.collection(COLLECTION).find({ resource_kind: 'project', subject_user_id: Number(subjectId), status: 'active', $or: [{ expires_at: { $gt: new Date(now()) } }, { expires_at: null }] }, { session })),
    get: (db, grantId, session) => db.collection(COLLECTION).findOne({ grant_id: grantId }, { session }),
    insert: (db, row, session) => db.collection(COLLECTION).insertOne(row, { session }),
    update: (db, grantId, revision, patch, session) => db.collection(COLLECTION).updateOne({ grant_id: grantId, revision }, { $set: patch }, { session }),
  };
}
module.exports = { COLLECTION, INDEXES, createDorseyGrantsRepository };
