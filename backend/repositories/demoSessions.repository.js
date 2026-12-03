const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');

// Anonymous scenarios have no organization or identity record. The repository
// can address only this collection, never a caller-supplied collection or ID.
const COLLECTION = 'backstage_demo_sessions';
const MAX_ACTIVE_SESSIONS = 1000;
function createDemoSessionsRepository({ infrastructure, env = process.env, now = Date.now } = {}) {
  const mode = env.BACKSTAGE_DEMO_STORE || 'mongodb';
  if (mode === 'postgres') return require('./postgresDemoSessions.repository').createPostgresDemoSessionsRepository({ infrastructure, env, now });
  if (!['mongodb', 'memory'].includes(mode)) throw new ApiError(503, 'El almacenamiento de la demostración no está configurado.');
  if (mode === 'memory' && (env.VERCEL || env.NODE_ENV === 'production' || env.BACKSTAGE_RUNTIME_ENV === 'production')) throw new ApiError(503, 'El almacenamiento temporal local solo se permite en un equipo de desarrollo.');
  const local = new Map();
  let indexedDb, initialization;
  const unavailable = () => new ApiError(503, 'El almacenamiento seguro de la demostración no está disponible.');
  async function collection() {
    try {
      const db = await (infrastructure || require('../infrastructure/platformMongo')).getMongoDatabase();
      if (indexedDb !== db) {
        indexedDb = db;
        initialization = db.collection(COLLECTION).createIndex({ expires_at: 1 }, { name: 'demo_expiry_v1', expireAfterSeconds: 0 });
      }
      await initialization;
      return db.collection(COLLECTION);
    } catch { throw unavailable(); }
  }
  function prune() { for (const [key, row] of local) if (row.expires_at.getTime() <= now()) local.delete(key); }
  const active = row => row && row.kind === 'scenario' && row.expires_at.getTime() > now();
  async function read(key) {
    if (mode === 'memory') { prune(); const row = local.get(key); return active(row) ? structuredClone(row) : null; }
    return (await collection()).findOne({ _id: key, kind: 'scenario', expires_at: { $gt: new Date(now()) } });
  }
  async function insert(row) {
    if (mode === 'memory') {
      prune();
      if ([...local.values()].filter(value => value.kind === 'scenario').length >= 100) throw new ApiError(429, 'La demostración está ocupada. Intenta más tarde.');
      if (local.has(row._id)) throw unavailable();
      local.set(row._id, structuredClone(row)); return;
    }
    const target = await collection();
    if (await target.countDocuments({ kind: 'scenario', expires_at: { $gt: new Date(now()) } }, { limit: MAX_ACTIVE_SESSIONS }) >= MAX_ACTIVE_SESSIONS) throw new ApiError(429, 'La demostración está ocupada. Intenta más tarde.');
    await target.insertOne(row);
  }
  async function update(key, revision, patch) {
    if (mode === 'memory') {
      prune(); const row = local.get(key);
      if (!active(row) || row.revision !== revision) return false;
      Object.assign(row, structuredClone(patch)); return true;
    }
    const result = await (await collection()).updateOne({ _id: key, kind: 'scenario', revision, expires_at: { $gt: new Date(now()) } }, { $set: patch });
    return result.matchedCount === 1;
  }
  async function rotate(oldKey, newRow) {
    if (mode === 'memory') { prune(); if (!active(local.get(oldKey))) return false; local.set(newRow._id, structuredClone(newRow)); local.delete(oldKey); return true; }
    // Rotation is atomic. It never opens or deletes another collection.
    const infra = infrastructure || require('../infrastructure/platformMongo');
    await collection();
    return infra.withMongoTransaction(async (db, session) => {
      const target = db.collection(COLLECTION);
      const current = await target.findOne({ _id: oldKey, kind: 'scenario', expires_at: { $gt: new Date(now()) } }, { session });
      if (!current) return false;
      await target.insertOne(newRow, { session });
      await target.deleteOne({ _id: oldKey, kind: 'scenario' }, { session });
      return true;
    });
  }
  async function consume(scope, namespace, max, windowMs = 60000) {
    const slot = Math.floor(now() / windowMs), key = 'rate:' + namespace + ':' + slot + ':' + crypto.createHash('sha256').update(scope).digest('hex');
    const expires = new Date((slot + 1) * windowMs);
    let count;
    if (mode === 'memory') {
      prune(); const row = local.get(key) || { kind: 'rate', count: 0, expires_at: expires };
      if (!local.has(key) && local.size >= 2000) throw new ApiError(429, 'La demostración está ocupada. Intenta más tarde.');
      row.count++; local.set(key, row); count = row.count;
    } else {
      const target = await collection();
      let row;
      try { row = await target.findOneAndUpdate({ _id: key }, { $setOnInsert: { kind: 'rate', expires_at: expires }, $inc: { count: 1 } }, { upsert: true, returnDocument: 'after', includeResultMetadata: false }); }
      catch (error) { if (error.code !== 11000) throw error; row = await target.findOneAndUpdate({ _id: key }, { $inc: { count: 1 } }, { returnDocument: 'after', includeResultMetadata: false }); }
      count = row?.count;
    }
    if (!Number.isSafeInteger(count) || count > max) throw new ApiError(429, 'Has alcanzado el límite temporal de consultas de la demostración. Espera un momento.');
  }
  return { mode, storage: mode === 'memory' ? 'memory-local-ephemeral' : 'mongodb-ttl-encrypted', read, insert, update, rotate, consume };
}
module.exports = { createDemoSessionsRepository, COLLECTION };
