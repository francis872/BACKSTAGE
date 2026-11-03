const test=require('node:test'),assert=require('node:assert/strict');
const identity=require('../infrastructure/identityOpenApi'),spec=require('../infrastructure/coreOpenApi');
test('Core identity contract composes without losing prior engines and exposes personal and technical authorization explicitly',()=>{
  assert.equal(spec.openapi,'3.1.1');assert.equal(spec.info.version,'1.1.0');
  for(const [path,definition]of Object.entries(identity.paths)){
    assert.deepEqual(spec.paths[path],definition);
    for(const [method,operation]of Object.entries(definition))if(method!=='parameters'){
      assert(operation.responses[401]);assert(operation.responses[403]);assert(operation.responses[503]);
      if(operation.requestBody)assert.equal(operation.requestBody.content['application/json'].schema.additionalProperties ?? false,false);
    }
  }
  for(const key of ['computational/openapi','unifiedOperationsOpenApi','propertySpatialOpenApi','economicOpenApi','normativeOpenApi','communityOpenApi']){
    const engine=require(key.startsWith('computational')?'../'+key:'../infrastructure/'+key);
    for(const path of Object.keys(engine.paths))assert(spec.paths[key.startsWith('computational')?'/computational'+path:path]);
  }
  assert.match(spec.paths['/operations/health'].get.description,/independiente|administrador de organización no concede/);
  assert(spec.components.schemas.IdentityProfile.properties.organization_id.type.includes('null'));
  assert(spec.components.schemas.Error.properties.code);assert(spec.components.schemas.Error.properties.request_id.type.includes('null'));
});
