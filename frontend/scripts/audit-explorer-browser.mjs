// Audit only: real compiled React + MapLibre + public map tiles. All application
// APIs and coarse DEM samples are declared isolated fixtures, never Atlas data.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import http from 'node:http';import assert from 'node:assert/strict';import{spawn}from'node:child_process';import{createRequire}from'node:module';import{fileURLToPath}from'node:url';
const require=createRequire(import.meta.url),root=fileURLToPath(new URL('../../',import.meta.url)),dist=path.join(root,'frontend/dist'),out=path.join(root,'docs/audits/2026-10-27/evidence');fs.mkdirSync(out,{recursive:true});
const profile={user_id:901,organization_id:902,role:'admin',name:'Isolated browser audit',email:'audit@example.invalid',organization_name:'Synthetic audit organization',memberships:[{organization_id:902,role:'admin'}]};
const surfaceRequests=[],errors=[],resources=[];let upstreamCalls=0,mutationAttempts=0;
const {createGeographyService}=require('../../backend/services/geography.service');
const geo=createGeographyService({fetchImpl:async target=>{upstreamCalls++;const u=new URL(target);return{ok:true,json:async()=>({elevation:u.searchParams.get('latitude').split(',').map(()=>0)})};}});
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://local');if(u.pathname.startsWith('/api/')){
  res.setHeader('Content-Type','application/json');let body;const endpoint=u.pathname.slice(4);
  if(!['GET','HEAD'].includes(req.method)){mutationAttempts++;res.statusCode=405;body={error:'No writes permitted in this audit fixture'};}
  else if(endpoint==='/auth/me')body=profile;
  else if(endpoint==='/geography/surface'){
   const query=Object.fromEntries(u.searchParams);try{body=await geo.surface(902,query);surfaceRequests.push({bbox:body.bbox,status:200,fixture:true});}catch(e){res.statusCode=e.statusCode||500;surfaceRequests.push({query_bbox:query.bbox,status:res.statusCode,fixture:true});body={error:e.message};}
  }else if(endpoint==='/assets')body={data:[]};else if(endpoint==='/analysis'||endpoint==='/layers')body=[];
  else if(endpoint==='/recommendation/example')body={message:'Declared isolated audit fixture'};
  else if(endpoint==='/soi/geo/capabilities'||endpoint==='/geography/capabilities')body={autocomplete:false,profiles:[],elevation:false,surface:true};
  else if(endpoint==='/spatial/status')body={provider:'isolated-fixture',persistent:false,atlasConfigured:false};
  else{res.statusCode=503;body={error:'Not provided by the isolated audit fixture'};}
  res.end(JSON.stringify(body));return;
 }
 let file=path.resolve(dist,'.'+u.pathname);if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())file=path.join(dist,'index.html');
 res.setHeader('Content-Type',({'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
}catch{res.statusCode=500;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browserProfile=fs.mkdtempSync(path.join(os.tmpdir(),'backstage-explorer-audit-')),browser=spawn(process.env.SOI_TEST_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${browserProfile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
const pause=ms=>new Promise(r=>setTimeout(r,ms));let socket;let sequence=0;const pending=new Map();
try{
 let port;for(let i=0;i<100;i++){try{port=fs.readFileSync(path.join(browserProfile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await pause(100);}}assert(port,'Headless browser start');
 const tabs=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>socket.addEventListener('open',r,{once:true}));
 socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p?.reject(Error(m.error.message)):p?.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);else if(m.method==='Network.responseReceived'){const r=m.params.response,u=new URL(r.url);if(['tiles.openfreemap.org','s3.amazonaws.com'].includes(u.hostname))resources.push({host:u.hostname,status:r.status});}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>reject(Error('CDP '+method+' timed out')),30000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});socket.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 const until=async(expression,seconds=40)=>{for(let i=0;i<seconds*5;i++){if(await evaluate(expression))return;await pause(200);}throw Error('Audit browser condition timeout: '+expression);};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('backstage_token','isolated-fixture-not-a-real-session');localStorage.setItem('backstage_user',${JSON.stringify(JSON.stringify(profile))});`});
 await call('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/dashboard`});await until("!!document.querySelector('.maplibregl-canvas')");
 const checks=[];for(const label of ['2D','3D','Globo']){
  await evaluate(`(()=>{const b=[...document.querySelectorAll('.explorer-map button')].find(e=>e.textContent===${JSON.stringify(label)});if(!b)throw Error('Missing view button');b.click();})()`);
  await until(`!![...document.querySelectorAll('.explorer-map button')].find(e=>e.textContent===${JSON.stringify(label)}&&e.getAttribute('aria-pressed')==='true')`);
  await pause(2500);assert(await evaluate("!!document.querySelector('.maplibregl-canvas').getContext('webgl2')"));checks.push({view:label,canvas_webgl2:true,button_selected:true,surface_requests_so_far:surfaceRequests.length});
 }
 await until("!document.body.innerText.includes('Cargando terreno para esta vista')",20);
 assert(surfaceRequests.length>0,'Real explorer must call its DEM API');assert(surfaceRequests.every(r=>r.status===200),'No camera bbox rejected');assert(surfaceRequests.every(r=>r.bbox[1]>=-85&&r.bbox[3]<=85));assert(surfaceRequests.some(r=>r.bbox[3]===85||r.bbox[1]===-85),'Actual global view exercises the polar clamp');
 assert(!await evaluate("document.body.innerText.includes('bbox debe ser')"));assert.deepEqual(errors,[]);assert.equal(mutationAttempts,0);
 await evaluate("(()=>{const b=document.createElement('div');b.textContent='AUDITORÍA AISLADA — API y muestras DEM sintéticas; cartografía pública real';b.style='position:fixed;top:0;left:0;z-index:100000;background:#fff;color:#000;padding:8px';document.body.append(b);})()");
 const report={checked_at:new Date().toISOString(),mode:'real_built_React_and_MapLibre_WebGL_public_cartography_isolated_application_API_and_synthetic_DEM',checks,surface_requests:surfaceRequests,synthetic_dem_upstream_calls:upstreamCalls,real_runtime_exceptions:errors,public_cartography_responses:resources.reduce((a,r)=>{const key=r.host+':'+r.status;a[key]=(a[key]||0)+1;return a;},{}),atlas_writes:0,mutation_attempts:mutationAttempts,live_application_dem_certified:false,production_or_preview_modified:false,screenshot_status:'pending'};
 fs.writeFileSync(path.join(out,'explorer-real-webgl.json'),JSON.stringify(report,null,2));
 try{const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:false});fs.writeFileSync(path.join(out,'explorer-real-webgl-fixture-api.png'),Buffer.from(shot.data,'base64'));report.screenshot_status='captured';}
 catch{report.screenshot_status='unavailable';report.screenshot_failure='Software WebGL compositor capture timed out; not counted as visual acceptance';}
 fs.writeFileSync(path.join(out,'explorer-real-webgl.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await call('Browser.close').catch(()=>{});
}finally{socket?.close();browser.kill();server.close();}
