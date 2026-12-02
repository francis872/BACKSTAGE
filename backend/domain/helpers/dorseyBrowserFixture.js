// Test infrastructure only: the browser consumes the real application, routes,
// policy/composition engines and Hebra. Mongo is the declared isolated adapter.
const crypto = require('node:crypto');
function configureEnvironment() {
  if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV === 'production') throw Error('Dorsey browser fixtures are local tests only.');
  for (const key of ['MONGODB_URI', 'MONGODB_DB', 'MONGODB_SPATIAL_DB', 'MAPBOX_ACCESS_TOKEN', 'RESEND_API_KEY', 'AUTH_EMAIL_FROM', 'AUTH_PUBLIC_APP_URL', 'SOI_SCIENCE_RPC_URL', 'SOI_SCIENCE_RPC_SECRET', 'BACKSTAGE_ATLAS_NETWORK_CLIENT_ID', 'BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET']) process.env[key] = '';
  Object.assign(process.env, { NODE_ENV: 'test', BCRYPT_ROUNDS: '4', BACKSTAGE_RUNTIME_ENV: 'local', BACKSTAGE_ATLAS_NETWORK_MODE: 'direct', BACKSTAGE_DEMO_ENABLED: 'false', MAPBOX_GEOCODING_PERMANENT: 'false', JWT_SECRET: crypto.randomBytes(48).toString('base64url'), HEBRA_ACTIVE_KEY_ID: 'isolated_browser', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ isolated_browser: crypto.randomBytes(32).toString('base64') }), PROJ_NETWORK: 'OFF' });
}
async function createDorseyBrowserFixture() {
  configureEnvironment();
  const { fixture } = require('./soiMongoMemoryFixture'), f = fixture();
  const db = f.options.database;
  const infrastructure = { getMongoDatabase: async () => db, withMongoTransaction: work => f.options.transaction(work), nextId: f.options.nextId, cleanDocument: value => value && Object.fromEntries(Object.entries(value).filter(([key]) => key !== '_id')), closeMongoConnection: async () => {} };
  Object.assign(require('../../infrastructure/platformMongo'), infrastructure);
  const identityModule = require('../../services/mongoIdentity.service'), identity = identityModule.createMongoIdentityService(infrastructure);
  Object.assign(identityModule.service, identity);
  const suffix = crypto.randomBytes(6).toString('hex');
  const inputs = {
    owner: { name: 'Propietario de ensayo', email: 'dorsey-owner-' + suffix + '@example.invalid', password: crypto.randomBytes(24).toString('base64url'), organization_name: 'Organización de ensayo A' },
    professional: { name: 'Profesional de ensayo', email: 'dorsey-professional-' + suffix + '@example.invalid', password: crypto.randomBytes(24).toString('base64url'), organization_name: 'Organización de ensayo B' },
    person: { name: 'Persona de ensayo', email: 'dorsey-person-' + suffix + '@example.invalid', password: crypto.randomBytes(24).toString('base64url'), account_type: 'personal' },
  };
  const accounts = {};
  for (const [key, input] of Object.entries(inputs)) accounts[key] = await identity.register(input);
  const { verifyToken } = require('../../auth');
  const actor = session => { const value = verifyToken(session.token); return { user_id: value.sub, session_id: value.jti, session_version: value.sv, organization_id: value.organization_id }; };
  const projectId = await infrastructure.nextId('analysis_runs');
  await db.collection('analysis_runs').insertOne({ analysis_run_id: projectId, organization_id: accounts.owner.user.organization_id, requested_by_user_id: accounts.owner.user.user_id, project_name: 'Proyecto de ensayo Quibdó', status: 'pending', created_at: new Date(), metadata: { analysis_type: 'operational_project', synthetic_test_fixture: true, territory: { name: 'Quibdó, Chocó, Colombia — ubicación aportada de ensayo', coordinates: [-76.658, 5.694], source: 'APORTADO · fixture de aceptación', geometry: { type: 'Point', coordinates: [-76.658, 5.694] } } } });
  const { createDorseyAuthorizationService } = require('../../services/dorseyAuthorization.service'), authorization = createDorseyAuthorizationService({ infrastructure });
  const grant = await authorization.grant(actor(accounts.owner), { kind: 'project', id: String(projectId) }, String(projectId), { subject_user_id: accounts.professional.user.user_id, operations: ['read'] });
  // Project contexts are explicit even for the owner. This separate grant
  // permits the real browser form to exercise two native canonical updates;
  // the external professional's existing read-only grant remains unchanged.
  const ownerGrant = await authorization.grant(actor(accounts.owner), { kind: 'project', id: String(projectId) }, String(projectId), { subject_user_id: accounts.owner.user.user_id, operations: ['read', 'update'] });
  const invitation = await identity.createInvitation({ email: inputs.person.email, role: 'viewer' }, accounts.owner.user.organization_id, accounts.owner.user.user_id);
  const app = require('../../index');
  return { app, f, infrastructure, identity, inputs, accounts, actor, projectId, grant, ownerGrant, invitation, authorization, atlas: false, business_objects_are_synthetic_fixtures: true };
}
module.exports = { createDorseyBrowserFixture };
