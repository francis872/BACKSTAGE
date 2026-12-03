const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');

// Only encrypted anonymous demo scenarios live here. No identity, organization,
// caller-supplied relation name or Mongo operational document is addressed.
const MAX_ACTIVE_SESSIONS = 1000;
const TABLE = 'backstage_pg18.demo_sessions';
const RATE_TABLE = 'backstage_pg18.demo_rate_limits';
const unavailable = () => new ApiError(503, 'El almacenamiento seguro de la demostración no está disponible.');
const busy = () => new ApiError(429, 'La demostración está ocupada. Intenta más tarde.');
const keyValid = key => typeof key === 'string' && /^[a-f0-9]{64}$/.test(key);

function createPostgresDemoSessionsRepository({ infrastructure, env = process.env, now = Date.now } = {}) {
  if (env.BACKSTAGE_DEMO_STORE !== 'postgres') throw unavailable();
  const database = () => infrastructure || require('../infrastructure/postgres18').getPostgres18();
  const timestamp = () => new Date(now());
  async function guarded(work) {
    try { return await work(); }
    catch (error) {
      if (error instanceof ApiError && [400, 429, 503].includes(error.statusCode)) throw error;
      throw unavailable();
    }
  }
  function values(row) {
    if (!row || !keyValid(row._id) || row.kind !== 'scenario' || !Number.isSafeInteger(row.revision) || row.revision < 0 ||
        ![row.created_at, row.updated_at, row.expires_at].every(value => value instanceof Date && Number.isFinite(value.getTime())) ||
        !row.envelope || row.envelope.algorithm !== 'AES-256-GCM' || !keyValid(row.commitment)) throw unavailable();
    return [row._id, row.revision, row.created_at, row.updated_at, row.expires_at, JSON.stringify(row.envelope), row.commitment];
  }
  function decode(row) {
    return row && {
      _id: row.session_hash, kind: 'scenario', revision: row.revision,
      created_at: new Date(row.created_at), updated_at: new Date(row.updated_at), expires_at: new Date(row.expires_at),
      envelope: row.envelope, commitment: row.commitment
    };
  }
  const insertSQL = `INSERT INTO ${TABLE} (session_hash, revision, created_at, updated_at, expires_at, envelope, commitment)
    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`;
  async function read(key) {
    if (!keyValid(key)) return null;
    return guarded(async () => decode((await database().query(
      `SELECT session_hash, revision, created_at, updated_at, expires_at, envelope, commitment FROM ${TABLE}
       WHERE session_hash = $1 AND expires_at > $2`, [key, timestamp()]
    )).rows[0]) || null);
  }
  async function insert(row) {
    const parameters = values(row);
    return guarded(() => database().withTransaction(async tx => {
      // Serializes admission for this demo only, including across instances.
      await tx.query("SELECT pg_advisory_xact_lock(18180321, 1)");
      const time = timestamp();
      await tx.query(`DELETE FROM ${TABLE} WHERE session_hash IN
        (SELECT session_hash FROM ${TABLE} WHERE expires_at <= $1 ORDER BY expires_at LIMIT 1000)`, [time]);
      await tx.query(`DELETE FROM ${RATE_TABLE} WHERE rate_key IN
        (SELECT rate_key FROM ${RATE_TABLE} WHERE expires_at <= $1 ORDER BY expires_at LIMIT 1000)`, [time]);
      const result = await tx.query(`SELECT count(*)::integer AS count FROM ${TABLE} WHERE expires_at > $1`, [time]);
      if (result.rows[0].count >= MAX_ACTIVE_SESSIONS) throw busy();
      await tx.query(insertSQL, parameters);
    }));
  }
  async function update(key, revision, patch) {
    if (!keyValid(key) || !Number.isSafeInteger(revision) || revision < 0 || patch?.revision !== revision + 1 ||
        !(patch.updated_at instanceof Date) || !Number.isFinite(patch.updated_at.getTime()) ||
        !patch.envelope || patch.envelope.algorithm !== 'AES-256-GCM' || !keyValid(patch.commitment)) throw unavailable();
    return guarded(async () => (await database().query(
      `UPDATE ${TABLE} SET revision = $3, updated_at = $4, envelope = $5::jsonb, commitment = $6
       WHERE session_hash = $1 AND revision = $2 AND expires_at > $7 RETURNING session_hash`,
      [key, revision, patch.revision, patch.updated_at, JSON.stringify(patch.envelope), patch.commitment, timestamp()]
    )).rows.length === 1);
  }
  async function rotate(oldKey, newRow) {
    if (!keyValid(oldKey) || oldKey === newRow?._id) throw unavailable();
    const parameters = values(newRow);
    return guarded(() => database().withTransaction(async tx => {
      const current = await tx.query(`DELETE FROM ${TABLE} WHERE session_hash = $1 AND expires_at > $2 RETURNING session_hash`, [oldKey, timestamp()]);
      if (!current.rows.length) return false;
      // A failed insertion rolls back the deletion on this same connection.
      await tx.query(insertSQL, parameters);
      return true;
    }));
  }
  async function consume(scope, namespace, max, windowMs = 60000) {
    if (typeof scope !== 'string' || scope.length > 1024 || !/^[a-z][a-z0-9-]{0,30}$/.test(namespace) ||
        !Number.isSafeInteger(max) || max < 1 || max > 1000 || !Number.isSafeInteger(windowMs) || windowMs < 1000 || windowMs > 900000) throw unavailable();
    const slot = Math.floor(now() / windowMs), key = 'rate:' + namespace + ':' + slot + ':' + crypto.createHash('sha256').update(scope).digest('hex');
    return guarded(async () => {
      const result = await database().query(
        `INSERT INTO ${RATE_TABLE} (rate_key, count, expires_at) VALUES ($1, 1, $2)
         ON CONFLICT (rate_key) DO UPDATE SET count = LEAST(${RATE_TABLE}.count + 1, 1001)
         RETURNING count`, [key, new Date((slot + 1) * windowMs)]
      );
      const count = result.rows[0]?.count;
      if (!Number.isSafeInteger(count) || count > max) throw new ApiError(429, 'Has alcanzado el límite temporal de consultas de la demostración. Espera un momento.');
    });
  }
  return { mode: 'postgres', storage: 'postgresql18-expiring-encrypted', read, insert, update, rotate, consume };
}

module.exports = { createPostgresDemoSessionsRepository, MAX_ACTIVE_SESSIONS };
