import test from 'node:test';
import assert from 'node:assert/strict';
import {requestTransport} from '../src/lib/requestTransport.mjs';
test('transport distinguishes lost mutation responses, timeouts, cancellation and a protected deployment HTML response',async()=>{
 await assert.rejects(requestTransport('/api/analysis/projects',{method:'POST'},async()=>{throw TypeError('Failed to fetch');}),e=>e.code==='API_NETWORK'&&e.outcomeUnknown);
 await assert.rejects(requestTransport('/api/assets',{},async()=>new Response('<html>Sign in</html>',{headers:{'Content-Type':'text/html'}})),e=>e.code==='API_UNEXPECTED_RESPONSE');
 const c=new AbortController();c.abort();await assert.rejects(requestTransport('/api/assets',{signal:c.signal},async(_url,{signal})=>{throw signal.reason;}),e=>e.name==='AbortError');
 await assert.rejects(requestTransport('https://foreign.invalid/api/assets',{},async()=>assert.fail('Must not fetch')),e=>e.code==='API_CONFIGURATION');
 const r=await requestTransport('/api/assets',{},async()=>Response.json({error:'La conexión segura con Atlas se está preparando.',code:'ATLAS_NETWORK_UNAVAILABLE'},{status:503,headers:{'Retry-After':'5'}}));assert.equal(r.status,503);assert.equal((await r.json()).code,'ATLAS_NETWORK_UNAVAILABLE');
});
