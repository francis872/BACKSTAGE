const test = require('node:test');
const assert = require('node:assert/strict');
test('[B02 focused/native HTTP/declared isolated Mongo] canonical professional case supports ten mandatory operations, native relogin and contextual rejection',async()=>{
  const f=await require('./helpers/dorseyBrowserFixture').createDorseyBrowserFixture();
  const result=await require('./helpers/dorseyB02Certification').verifyB02({infrastructure:f.infrastructure,env:process.env,owner:f.actor(f.accounts.owner),other:f.actor(f.accounts.professional),runId:'b02_isolated_'+Date.now()});
  assert.equal(result.status,'PASS');assert.equal(result.checks.length,10);assert.equal(result.Atlas_certified_by_helper_alone,false);
});
