const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');
const { createDemoSessionsRepository } = require('../repositories/demoSessions.repository');
const { createHebraCipher } = require('./hebraCipher.service');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const invalid = () => new ApiError(401, 'La sesión de demostración terminó. Inicia un nuevo escenario.');
const LIFETIME_MS = 30 * 60 * 1000;
function createDemoSessionService({ repository, env = process.env, now = Date.now, normalizeScenario } = {}) {
  const store = repository || createDemoSessionsRepository({ env, now });
  let cipher = createHebraCipher(env);
  if (store.mode === 'memory' && !cipher.configured()) {
    // Only the explicitly selected local RAM store uses an ephemeral process
    // key. No environment value or production credential is generated/changed.
    cipher = createHebraCipher({ HEBRA_ACTIVE_KEY_ID: 'demo_local_ephemeral', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ demo_local_ephemeral: crypto.randomBytes(32).toString('base64') }) });
  }
  const normalize = normalizeScenario || (input => require('./demoAnalysis.service').normalizeDemoScenario(input));
  const binding = row => ({ scope: 'backstage-demo', session_hash: row._id, revision: row.revision, expires_at: row.expires_at.toISOString() });
  function tokenKey(token) { if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw invalid(); return digest(token); }
  function present(row) {
    return { scenario: cipher.open(row.envelope, row.commitment, binding(row)), revision: row.revision, expires_at: row.expires_at.toISOString(), storage: store.storage, scope: 'demo-only', persistent_across_restart: ['mongodb', 'postgres'].includes(store.mode) };
  }
  function newRow() {
    if (!cipher.configured()) throw new ApiError(503, 'La protección cifrada de la demostración no está configurada.');
    const token = crypto.randomBytes(32).toString('base64url'), timestamp = now();
    const row = { _id: digest(token), kind: 'scenario', revision: 0, created_at: new Date(timestamp), updated_at: new Date(timestamp), expires_at: new Date(timestamp + LIFETIME_MS) };
    Object.assign(row, cipher.seal({ selection: null, properties: [] }, binding(row)));
    return { token, row };
  }
  async function create(ip = 'local') {
    await store.consume(ip, 'create', 12, 15 * 60 * 1000);
    const { token, row } = newRow(); await store.insert(row);
    return { session_token: token, ...present(row) };
  }
  async function read(token, { limited = true } = {}) {
    const key = tokenKey(token), row = await store.read(key);
    if (!row) throw invalid();
    if (limited) await store.consume(key, 'request', 120);
    return present(row);
  }
  async function save(token, input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['scenario', 'revision'].includes(key)) || !Number.isSafeInteger(input.revision) || input.revision < 0) throw new ApiError(400, 'El escenario requiere su revisión vigente.');
    const key = tokenKey(token), row = await store.read(key); if (!row) throw invalid();
    await store.consume(key, 'write', 30);
    const scenario = await normalize(input.scenario);
    if (Buffer.byteLength(JSON.stringify(scenario)) > 24000) throw new ApiError(413, 'El escenario excede el límite de la demostración.');
    if (input.revision !== row.revision) throw new ApiError(409, 'El escenario cambió en otra solicitud. Recupéralo antes de guardar.');
    const patch = { revision: row.revision + 1, updated_at: new Date(now()) };
    Object.assign(patch, cipher.seal(scenario, binding({ ...row, ...patch })));
    if (!await store.update(key, row.revision, patch)) throw new ApiError(409, 'El escenario cambió o expiró. Recupéralo antes de guardar.');
    return present({ ...row, ...patch });
  }
  async function reset(token) {
    const key = tokenKey(token); if (!await store.read(key)) throw invalid();
    await store.consume(key, 'reset', 6);
    const { token: nextToken, row } = newRow();
    if (!await store.rotate(key, row)) throw invalid();
    return { session_token: nextToken, ...present(row) };
  }
  async function permit(token, namespace = 'analysis') {
    const key = tokenKey(token); if (!await store.read(key)) throw invalid();
    await store.consume(key, namespace, 30); return key;
  }
  return { create, read, save, reset, permit, storage: store.storage };
}
module.exports = { createDemoSessionService, LIFETIME_MS };
