const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./helpers/soiMongoMemoryFixture');
const repository=require('../repositories/analysis.repository');
test('project, event and audit commit together; a lost response replays without duplicates and changed input conflicts',async()=>{
 const f=fixture(),input={organizationId:7,requestedByUserId:1,projectName:'Pepito',objective:'Prueba aislada',metadata:{territory:{name:'Quibdó'}},idempotencyKey:'owned-project-command-123'};
 const create=value=>f.options.transaction((database,session)=>repository.createOperationalProject(value,{database,session,nextId:f.options.nextId}));
 const first=await create(input),again=await create(input);assert.equal(first.analysis_run_id,again.analysis_run_id);assert.equal(f.data().analysis_runs.length,1);assert.equal(f.data().operational_events.length,1);assert.equal(f.data().soi_audit_events.length,1);
 await assert.rejects(create({...input,projectName:'Changed'}),{statusCode:409});
 const other=await create({...input,organizationId:8});assert.notEqual(other.analysis_run_id,first.analysis_run_id);
 const before=structuredClone(f.data());await assert.rejects(f.options.transaction((db,session)=>repository.createOperationalProject({...input,idempotencyKey:'owned-failure-command-123'},{database:{collection(name){const c=db.collection(name);if(name==='operational_events')c.insertOne=async()=>{throw Error('isolated event failure');};return c;}},session,nextId:f.options.nextId})),/isolated event failure/);assert.deepEqual(f.data(),before);
});
