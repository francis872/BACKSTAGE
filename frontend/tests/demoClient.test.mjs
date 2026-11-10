import test from 'node:test';import assert from 'node:assert/strict';
import {createDemoClient,DEMO_SESSION_KEY} from '../src/lib/demoClient.mjs';
const token='d'.repeat(43),next='n'.repeat(43);
const storage=()=>{const values=new Map([['backstage_token','real-session-must-remain']]);return{values,getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};
test('demo transport never sends organization credentials, cookies or an arbitrary endpoint',async()=>{
 const store=storage();store.setItem(DEMO_SESSION_KEY,token);const requests=[];
 const client=createDemoClient({storage:store,transport:async(path,options)=>{requests.push({path,options});return new Response(JSON.stringify({revision:2,scenario:{properties:[]}}));}});
 await client.start();await client.mapRequest('/spatial/measure',{method:'POST',headers:{Authorization:'private',Cookie:'private','X-Organization-Id':'7'}});
 for(const {path,options}of requests){assert(path.startsWith('/api/demo/'));assert.equal(options.headers.get('authorization'),null);assert.equal(options.headers.get('x-organization-id'),null);assert.equal(options.headers.get('cookie'),null);assert.equal(options.credentials,'omit');assert.equal(options.headers.get('x-backstage-demo-session'),token);}
 assert.throws(()=>client.mapRequest('/users'),/organizacional/);assert.equal(store.getItem('backstage_token'),'real-session-must-remain');
});
test('concurrent scenario saves use successive revisions and reset only rotates the visitor capability',async()=>{
 const store=storage(),commands=[];let rev=0;
 const client=createDemoClient({storage:store,transport:async(path,options)=>{if(path.endsWith('/session'))return new Response(JSON.stringify({session_token:token,revision:0,scenario:{properties:[]}}));if(path.endsWith('/reset'))return new Response(JSON.stringify({session_token:next,revision:0,scenario:{properties:[]}}));const body=JSON.parse(options.body);commands.push(body);assert.equal(body.revision,rev++);return new Response(JSON.stringify({revision:rev,scenario:body.scenario}));}});
 await client.start();await Promise.all([client.save({properties:[]}),client.save({properties:[]})]);assert.deepEqual(commands.map(c=>c.revision),[0,1]);await client.reset();assert.equal(store.getItem(DEMO_SESSION_KEY),next);assert.equal(store.getItem('backstage_token'),'real-session-must-remain');
});
test('an expired visitor session restarts without modifying personal authentication',async()=>{
 const store=storage();store.setItem(DEMO_SESSION_KEY,token);let count=0;
 const client=createDemoClient({storage:store,transport:async()=>new Response(JSON.stringify(++count===1?{error:'expired'}:{session_token:next,scenario:{properties:[]},revision:0}),{status:count===1?401:200})});
 const session=await client.start();assert.equal(session.session_token,next);assert.equal(store.getItem('backstage_token'),'real-session-must-remain');assert.equal(count,2);
});
test('concurrent starts create one visitor session and send a valid empty JSON command',async()=>{
 let requests=0;const client=createDemoClient({storage:storage(),transport:async(_path,options)=>{requests++;assert.deepEqual(JSON.parse(options.body),{});await new Promise(resolve=>setTimeout(resolve,5));return new Response(JSON.stringify({session_token:token,revision:0,scenario:{properties:[]}}));}});
 const [a,b]=await Promise.all([client.start(),client.start()]);assert.equal(a.session_token,b.session_token);assert.equal(requests,1);
});
