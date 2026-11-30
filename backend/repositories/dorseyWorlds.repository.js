const ApiError = require('../utils/ApiError');
const { createHebraCipher } = require('../services/hebraCipher.service');
const WORLDS = 'dorsey_worlds', PREFERENCES = 'dorsey_preferences';
const RETENTION_MS = 30 * 86400000;
const worldBinding = row => ({ scope: 'backstage-dorsey-world', user_id: row.user_id, world_id: row.world_id, context: row.context, revision: row.revision, state: row.state, expires_at: row.expires_at.toISOString() });
const preferenceBinding = row => ({ scope: 'backstage-dorsey-preferences', user_id: row.user_id, revision: row.revision });
function createDorseyWorldsRepository({ env = process.env, now = Date.now } = {}) {
  const cipher = createHebraCipher(env);
  async function readPreferences(db, userId, session) {
    const row = await db.collection(PREFERENCES).findOne({ user_id: userId }, { session });
    return row ? { row, value: cipher.open(row.envelope, row.commitment, preferenceBinding(row)) } : null;
  }
  async function savePreferences(db, userId, expectedRevision, value, session) {
    const row = { user_id: userId, revision: expectedRevision + 1, updated_at: new Date(now()) };
    Object.assign(row, cipher.seal(value, preferenceBinding(row)));
    const collection = db.collection(PREFERENCES);
    if (expectedRevision === 0) {
      if (await collection.findOne({ user_id: userId }, { session })) throw new ApiError(409, 'Tus preferencias cambiaron en otra vista. Recupéralas antes de guardar.');
      try { await collection.insertOne(row, { session }); } catch (error) { if (error.code === 11000) throw new ApiError(409, 'Tus preferencias cambiaron en otra vista.'); throw error; }
    } else {
      const changed = await collection.updateOne({ user_id: userId, revision: expectedRevision }, { $set: row }, { session });
      if (changed.matchedCount !== 1) throw new ApiError(409, 'Tus preferencias cambiaron en otra vista. Recupéralas antes de guardar.');
    }
    return { revision: row.revision, ...value };
  }
  async function readWorld(db, userId, worldId, session) {
    const row = await db.collection(WORLDS).findOne({ user_id: userId, world_id: worldId, expires_at: { $gt: new Date(now()) } }, { session });
    return row ? { row, value: cipher.open(row.envelope, row.commitment, worldBinding(row)) } : null;
  }
  async function writeWorld(db, previous, data, value, session) {
    const collection = db.collection(WORLDS);
    // Mongo's TTL cleanup is asynchronous. A freshly authorized activation may
    // replace its own logically expired UI state before the physical sweep.
    const expired = previous ? null : await collection.findOne({ user_id: data.user_id, world_id: data.world_id, expires_at: { $lte: new Date(now()) } }, { session });
    const expected = previous || expired;
    const row = { ...data, revision: (expected?.revision || 0) + 1, updated_at: new Date(now()), expires_at: new Date(now() + RETENTION_MS) };
    Object.assign(row, cipher.seal(value, worldBinding(row)));
    if (!expected) {
      try { await collection.insertOne(row, { session }); } catch (error) { if (error.code === 11000) throw new ApiError(409, 'El entorno se abrió en otra vista. Recupéralo antes de continuar.'); throw error; }
    } else {
      const result = await collection.updateOne({ user_id: row.user_id, world_id: row.world_id, revision: expected.revision, ...(expired ? { expires_at: { $lte: new Date(now()) } } : {}) }, { $set: row }, { session });
      if (result.matchedCount !== 1) throw new ApiError(409, 'El entorno cambió en otra vista. Conserva tu borrador y vuelve a consultarlo.');
    }
    return { row, value };
  }
  return { readPreferences, savePreferences, readWorld, writeWorld };
}
module.exports = { WORLDS, PREFERENCES, RETENTION_MS, createDorseyWorldsRepository };
