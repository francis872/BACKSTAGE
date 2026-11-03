const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
process.env.JWT_SECRET = 'isolated-core-continuity-test-key'; process.env.BCRYPT_ROUNDS = '4';
const { fixture } = require('./helpers/soiMongoMemoryFixture');
const { createMongoIdentityService } = require('../services/mongoIdentity.service');
const { createIdentityMfaService } = require('../services/identityMfa.service');
const { createHebraCipher } = require('../services/hebraCipher.service');
const { verifyToken } = require('../auth');
function setup() {
  const f = fixture(), db = { collection(name) { const collection = f.options.database.collection(name); return { ...collection, deleteOne: async (filter, options) => ({ deletedCount: await collection.findOneAndDelete(filter, options) ? 1 : 0 }) }; } };
  const infra = { getMongoDatabase: async () => db, withMongoTransaction: work => f.options.transaction((_database, session) => work(db, session)), nextId: f.options.nextId, cleanDocument: row => row };
  return { f, infra, identity: createMongoIdentityService(infra), db };
}
const credentials = { name: 'Isolated administrator', email: 'continuity-owner@example.invalid', password: 'Isolated-test-password-123', organization_name: 'Isolated continuity organization' };
const memberInput = { name: 'Isolated member', email: 'continuity-member@example.invalid', password: 'Isolated-member-password-123', role: 'viewer' };
const context = token => { const p = verifyToken(token); return { user_id: p.sub, session_id: p.jti, session_version: p.sv, organization_id: p.organization_id }; };

test('removing the last membership preserves personal login and permits a consented new invitation without organizational access', async () => {
  const { identity, infra } = setup(), owner = await identity.register(credentials);
  const member = await identity.createUser(memberInput, owner.user.organization_id, owner.user.user_id);
  const former = await identity.login({ email: memberInput.email, password: memberInput.password });
  await identity.deleteUser(member.user_id, owner.user.organization_id, owner.user.user_id);
  const restarted = createMongoIdentityService(infra);
  const personal = await restarted.login({ email: memberInput.email, password: memberInput.password });
  assert.equal(personal.user.user_id, member.user_id); assert.equal(personal.user.organization_id, null); assert.equal(personal.user.role, null);
  assert.deepEqual(personal.user.memberships, []);
  assert.equal((await restarted.me(member.user_id, former.user.organization_id)).organization_id, null);
  assert.deepEqual((await restarted.permissions(member.user_id, null)).organization_permissions, []);
  await assert.rejects(restarted.switchOrganization(member.user_id, owner.user.organization_id), { statusCode: 403 });
  const invited = await identity.createInvitation({ email: member.email, role: 'analyst' }, owner.user.organization_id, owner.user.user_id);
  const accepted = await restarted.acceptInvitation({ token: invited.token }, member.user_id, context(personal.token));
  assert.equal(accepted.user.organization_id, owner.user.organization_id); assert.equal(accepted.user.role, 'analyst');
  assert.equal((await createMongoIdentityService(infra).me(member.user_id, owner.user.organization_id)).memberships.length, 1);
});

test('personal profile remains editable without a workspace, supports partial input and never assigns technical privileges', async () => {
  const { identity } = setup(), owner = await identity.register(credentials), member = await identity.createUser(memberInput, owner.user.organization_id, owner.user.user_id);
  await identity.deleteUser(member.user_id, owner.user.organization_id, owner.user.user_id);
  const personal = await identity.login({ email: memberInput.email, password: memberInput.password });
  const changed = await identity.updateOwnProfile(member.user_id, null, { phone: '+57 000' }, context(personal.token));
  assert.equal(changed.phone, '+57 000'); assert.equal(changed.name, member.name); assert.equal(changed.organization_id, null);
  await assert.rejects(identity.updateOwnProfile(member.user_id, null, { technical_permissions: ['platform.diagnostics.read'] }, context(personal.token)), { statusCode: 400 });
  await assert.rejects(identity.updateUser(member.user_id, { technical_permissions: ['platform.diagnostics.read'] }, owner.user.organization_id, owner.user.user_id), { statusCode: 400 });
  assert.deepEqual((await identity.permissions(member.user_id, null)).technical_permissions, []);
});

test('an identity with no memberships still requires MFA and can manage its own factor in personal context', async () => {
  const { identity, infra } = setup(), owner = await identity.register(credentials), member = await identity.createUser(memberInput, owner.user.organization_id, owner.user.user_id);
  const login = await identity.login({ email: memberInput.email, password: memberInput.password });
  const cipher = createHebraCipher({ HEBRA_ACTIVE_KEY_ID: 'isolated', HEBRA_ENCRYPTION_KEYS: JSON.stringify({ isolated: crypto.randomBytes(32).toString('base64') }) });
  const mfa = createIdentityMfaService({ infrastructure: infra, cipher, issueSession: identity.mfaSessionIn });
  const enrollment = await mfa.setup(context(login.token), { current_password: memberInput.password });
  const code = require('./totp').hotp(enrollment.secret, Math.floor(Date.now() / 30000));
  const enabled = await mfa.confirm(context(login.token), { code });
  const beforeRemoval = await identity.login({ email: memberInput.email, password: memberInput.password });
  await identity.deleteUser(member.user_id, owner.user.organization_id, owner.user.user_id);
  assert.equal((await mfa.status(context(enabled.token))).enabled,true,'own factor remains available with a native session carrying a former workspace');
  const lostWorkspace = await mfa.verifyLogin({challenge:beforeRemoval.challenge,code:enabled.recovery_codes[2]});
  assert.equal(lostWorkspace.user.organization_id,null,'a workspace revoked during the challenge cannot be restored by MFA');
  const challenge = await identity.login({ email: memberInput.email, password: memberInput.password });
  assert.equal(challenge.requires_mfa, true); assert.equal(challenge.token, undefined);
  const verified = await mfa.verifyLogin({ challenge: challenge.challenge, code: enabled.recovery_codes[0] });
  assert.equal(verified.user.organization_id, null); assert.equal(verified.user.mfa_enabled, true);
  assert.equal((await mfa.status(context(verified.token))).enabled, true);
  const disabled = await mfa.disable(context(verified.token), { current_password: memberInput.password, code: enabled.recovery_codes[1] });
  assert.equal(disabled.user.organization_id, null); assert.equal(disabled.enabled, false);
});

test('technical diagnostics authorization reads current native grants, independently of organization roles or forged JWT fields', async t => {
  const { identity, infra, db } = setup(), owner = await identity.register(credentials);
  const express = require('express'), { authenticate, createToken } = require('../auth'), { requireTechnicalPermission } = require('../middleware/technicalPermission');
  const app = express(); app.get('/technical', authenticate, requireTechnicalPermission(undefined, infra), (_req, res) => res.json({ authorized: true })); app.use(require('../middleware/errorHandler'));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve)); t.after(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}/technical`, request = token => fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  assert.equal((await request()).status, 401); assert.equal((await request(owner.token)).status, 403);
  const forged = createToken({ ...owner.user, technical_permissions: ['platform.diagnostics.read'] }); assert.equal((await request(forged)).status, 403);
  await db.collection('identity_users').updateOne({ user_id: owner.user.user_id }, { $set: { technical_permissions: ['platform.diagnostics.read'] } });
  assert.equal((await request(owner.token)).status, 200);
  await db.collection('identity_users').updateOne({ user_id: owner.user.user_id }, { $set: { technical_permissions: [] } }); assert.equal((await request(owner.token)).status, 403);
  await db.collection('identity_users').updateOne({ user_id: owner.user.user_id }, { $set: { technical_permissions: ['platform.diagnostics.read'] }, $inc: { session_version: 1 } }); assert.equal((await request(owner.token)).status, 401);
});

test('an invitation can be inspected only by its recipient and rejected without granting a membership', async () => {
  const { identity, db }=setup(),owner=await identity.register(credentials);
  const recipient=await identity.register({...credentials,email:'recipient@example.invalid',organization_name:'Recipient workspace'});
  const invitation=await identity.createInvitation({email:recipient.user.email,role:'viewer'},owner.user.organization_id,owner.user.user_id);
  assert.deepEqual(invitation.invitation.delivery,{method:'manual_link',state:'ready_to_share'});
  const persisted=await db.collection('identity_invitations').findOne({invitation_id:invitation.invitation.invitation_id});
  assert.equal(persisted.token,undefined);assert.notEqual(persisted.token_hash,invitation.token);
  await assert.rejects(identity.inspectInvitation({token:invitation.token},owner.user.user_id,context(owner.token)),{statusCode:403});
  const details=await identity.inspectInvitation({token:invitation.token},recipient.user.user_id,context(recipient.token));
  assert.equal(details.organization_name,credentials.organization_name);assert.equal(details.role,'viewer');assert.equal(details.token_hash,undefined);
  const result=await identity.rejectInvitation({token:invitation.token},recipient.user.user_id,context(recipient.token));
  assert.equal(result.status,'declined');
  await assert.rejects(identity.acceptInvitation({token:invitation.token},recipient.user.user_id,context(recipient.token)),{statusCode:410});
  assert.equal((await identity.me(recipient.user.user_id,recipient.user.organization_id)).memberships.length,1);
  await assert.rejects(identity.switchOrganization(recipient.user.user_id,owner.user.organization_id),{statusCode:403});
});

test('invited registration persists the global identity and existing workspace atomically, without another organization',async()=>{
  const{identity,db,infra}=setup(),owner=await identity.register(credentials);
  const invitation=await identity.createInvitation({email:'new-recipient@example.invalid',role:'analyst'},owner.user.organization_id,owner.user.user_id);
  const input={name:'New recipient',email:'new-recipient@example.invalid',password:'New-recipient-password-123',invitation_token:invitation.token};
  await assert.rejects(identity.register({...input,email:'wrong-recipient@example.invalid'}),{statusCode:403});
  const registered=await identity.register(input);assert.equal(registered.invitation_accepted,true);
  assert.equal(registered.user.organization_id,owner.user.organization_id);assert.equal(registered.user.role,'analyst');
  assert.equal(await db.collection('identity_organizations').countDocuments({}),1);
  const restarted=createMongoIdentityService(infra),logged=await restarted.login({email:input.email,password:input.password});
  assert.equal(logged.user.user_id,registered.user.user_id);assert.equal(logged.user.memberships.length,1);
  const replay=await restarted.acceptInvitation({token:invitation.token},registered.user.user_id,context(logged.token));
  assert.equal(replay.invitation_replayed,true);assert.equal(await db.collection('identity_memberships').countDocuments({user_id:registered.user.user_id}),1);
  await identity.deleteUser(registered.user.user_id,owner.user.organization_id,owner.user.user_id);
  await assert.rejects(restarted.acceptInvitation({token:invitation.token},registered.user.user_id,context(logged.token)),{statusCode:410});
});

test('expired and revoked invitations fail closed for registration and acceptance',async()=>{
  const{identity,db}=setup(),owner=await identity.register(credentials);
  for(const state of ['expired','revoked']){
    const email=`${state}@example.invalid`,invitation=await identity.createInvitation({email,role:'viewer'},owner.user.organization_id,owner.user.user_id);
    if(state==='expired')await db.collection('identity_invitations').updateOne({invitation_id:invitation.invitation.invitation_id},{$set:{expires_at:new Date(0)}});
    else await identity.revokeInvitation(invitation.invitation.invitation_id,owner.user.organization_id,owner.user.user_id);
    await assert.rejects(identity.register({name:'Expired recipient',email,password:'Expired-test-password-123',invitation_token:invitation.token}),{statusCode:410});
  }
  assert.equal(await db.collection('identity_users').countDocuments({}),1);
  assert.equal(await db.collection('identity_organizations').countDocuments({}),1);
});

test('HTTP invitation inspection, rejection and own permission contracts require the current native session',async t=>{
  const {identity,infra}=setup(),runtime=require('../services/mongoIdentity.service').service,previous={...runtime};Object.assign(runtime,identity);t.after(()=>Object.assign(runtime,previous));
  const security=require('../services/accountSecurity.service'),priorSecurity={...security.service};Object.assign(security.service,security.createAccountSecurityService(infra));t.after(()=>Object.assign(security.service,priorSecurity));
  const owner=await identity.register(credentials),recipient=await identity.register({...credentials,email:'http-recipient@example.invalid',organization_name:'HTTP recipient'});
  const invitation=await identity.createInvitation({email:recipient.user.email,role:'viewer'},owner.user.organization_id,owner.user.user_id);
  const express=require('express'),app=express();app.use(express.json());app.use('/auth',require('../routes/auth.routes'));app.use(require('../middleware/errorHandler'));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));t.after(()=>{server.closeAllConnections();server.close();});
  const request=(route,session,body)=>fetch(`http://127.0.0.1:${server.address().port}/auth`+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(session?{Authorization:`Bearer ${session}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
  assert.equal((await request('/invitations/inspect',null,{token:invitation.token})).status,401);
  assert.equal((await request('/invitations/inspect',owner.token,{token:invitation.token})).status,403);
  const inspect=await request('/invitations/inspect',recipient.token,{token:invitation.token});assert.equal(inspect.status,200);assert.equal(inspect.headers.get('cache-control'),'no-store');assert.equal((await inspect.json()).organization_name,credentials.organization_name);
  const permissions=await request('/permissions',recipient.token);assert.equal(permissions.status,200);assert.deepEqual((await permissions.json()).technical_permissions,[]);
  assert.equal((await request('/invitations/reject',recipient.token,{token:invitation.token,role:'admin'})).status,400);
  const rejected=await request('/invitations/reject',recipient.token,{token:invitation.token});assert.equal(rejected.status,200);assert.equal((await rejected.json()).status,'declined');
  assert.equal((await request('/invitations/accept',recipient.token,{token:invitation.token})).status,410);
  assert.equal((await request('/logout',recipient.token,{})).status,200);
  assert.equal((await request('/permissions',recipient.token)).status,401);
});
