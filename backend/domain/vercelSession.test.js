const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createVercelApi } = require('../../scripts/vercelSession');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backstage-cli-contract-'));
  const cli = path.join(dir, 'fixture.cjs');
  fs.writeFileSync(cli, `let input='';process.stdin.on('data',chunk=>input+=chunk);process.stdin.on('end',()=>{if(process.argv[3].includes('/failure')){console.error(input);console.log(JSON.stringify({error:{code:'forbidden',message:input}}));process.exitCode=1;}else if(process.argv[3].includes('/invalid')){console.log('not-json');}else console.log(JSON.stringify({args:process.argv.slice(2),input:input?JSON.parse(input):null}));});`);
  t.after(() => { fs.unlinkSync(cli); fs.rmdirSync(dir); });
  return createVercelApi({ cli, teamId: 'team_fixture', cwd: dir });
}

test('the authenticated CLI receives JSON secrets through stdin, without shell or secret arguments', async t => {
  const api = fixture(t), secret = require('node:crypto').randomBytes(24).toString('hex');
  const result = await api('/v10/projects/prj_fixture/env?upsert=true', 'POST', { value: secret, target: ['preview'] });
  assert.deepEqual(result.input, { value: secret, target: ['preview'] });
  assert(!result.args.some(arg => arg.includes(secret)));
  assert.deepEqual(result.args.slice(-2), ['--input', '-']);
  assert(result.args.includes('/v10/projects/prj_fixture/env?upsert=true&teamId=team_fixture'));
  const get = await api('/v9/projects/prj_fixture?teamId=team_fixture');
  assert.equal(get.input, null); assert(!get.args.includes('--input'));
});

test('provider errors and malformed output disclose no submitted value or raw provider message', async t => {
  const api = fixture(t), secret = require('node:crypto').randomBytes(24).toString('hex');
  await assert.rejects(api('/v1/failure', 'POST', { value: secret }), error => error.status === 403 && error.code === 'VERCEL_SESSION_REQUEST_FAILED' && !String(error).includes(secret));
  await assert.rejects(api('/v1/invalid'), error => error.code === 'VERCEL_SESSION_REQUEST_FAILED');
});

test('foreign endpoints, team overrides and missing CLI cannot issue provider requests', async () => {
  let spawned = 0;
  const run = () => { spawned++; throw new Error('must not run'); };
  const api = createVercelApi({ cli: 'fixture.cjs', teamId: 'team_fixture', run });
  for (const endpoint of ['https://evil.example.invalid/v1/project', '//evil.example.invalid/v1/project', '/v1/project?teamId=team_other', '/v1/project#fragment']) await assert.rejects(api(endpoint));
  await assert.rejects(createVercelApi({ teamId: 'team_fixture', run })('/v1/project'), error => error.code === 'VERCEL_SESSION_CONFIGURATION_REQUIRED');
  assert.equal(spawned, 0);
});
