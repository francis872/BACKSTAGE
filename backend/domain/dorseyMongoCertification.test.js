const test = require('node:test'), assert = require('node:assert/strict');
const { runDorseyMongoConcurrency, certificationPlan } = require('./helpers/dorseyMongoCertification');

test('[Dorsey certification contract] plan is offline and does not claim Atlas acceptance', () => {
  const plan = certificationPlan();
  assert.equal(plan.automatic_connection, false); assert.equal(plan.automatic_indexes, false);
  assert.equal(plan.Atlas_certified_by_helper_alone, false); assert.equal(plan.checks.length, 8);
});

test('[Dorsey certification contract] missing ownership inputs are rejected before any database access', async () => {
  let calls = 0;
  const infrastructure = { getMongoDatabase: async () => { calls++; }, withMongoTransaction() {}, nextId() {}, cleanDocument() {} };
  await assert.rejects(runDorseyMongoConcurrency({ infrastructure }), /Explicit test-environment encryption/);
  await assert.rejects(runDorseyMongoConcurrency({ infrastructure, env: { HEBRA_ACTIVE_KEY_ID: 'fixture', HEBRA_ENCRYPTION_KEYS: '{}' }, actors: { owner: { user_id: 1, organization_id: 10 }, other: { user_id: 1, organization_id: 20 } }, organizationId: 10, projectId: 100 }), /Two distinct synthetic/);
  assert.equal(calls, 0);
});

test('[Dorsey certification contract] an isolated memory adapter cannot certify transaction behavior', async () => {
  let writes = 0;
  const infrastructure = { getMongoDatabase: async () => ({ collection() { writes++; } }), withMongoTransaction() {}, nextId() {}, cleanDocument() {} };
  await assert.rejects(runDorseyMongoConcurrency({ infrastructure, env: { HEBRA_ACTIVE_KEY_ID: 'fixture', HEBRA_ENCRYPTION_KEYS: '{}' }, actors: { owner: { user_id: 1, organization_id: 10 }, other: { user_id: 2, organization_id: 20 } }, organizationId: 10, projectId: 100 }), /Real MongoDB topology evidence/);
  assert.equal(writes, 0);
});
