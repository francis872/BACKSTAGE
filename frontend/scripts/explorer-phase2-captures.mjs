import fs from 'node:fs/promises';import assert from 'node:assert/strict';
export async function runExplorerPhase2Captures({call,evaluate,pause,origin,errors,user,fixture}){
 const directory=new URL('../../docs/explorer-phase2/2026-11-02/evidence/after/',import.meta.url);await fs.mkdir(directory,{recursive:true});const snapshots=[];
 const wait=async expression=>{for(let n=0;n<150;n++){if(await evaluate(expression))return;await pause(200);}throw Error('Visual state did not become available: '+expression);};
 const context={user_id:user.user_id,organization_id:user.organization_id,territory:fixture.place,mapContext:{center:fixture.place.coordinates,zoom:12},geo_repository_open:true};
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin===${JSON.stringify(origin)})localStorage.setItem(${JSON.stringify(`backstage_operational_context:${user.user_id}:${user.organization_id}`)},${JSON.stringify(JSON.stringify(context))});`});
 const capture=async(name,width,ratio,height=1000)=>{const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true,optimizeForSpeed:true}),bytes=Buffer.from(result.data,'base64');const pixels=bytes.readUInt32BE(16)*bytes.readUInt32BE(20);assert(bytes.length>Math.max(10000,pixels*.05),'Reject an empty screenshot');await fs.writeFile(new URL(name+'.png',directory),bytes);snapshots.push({file:name+'.png',css_width:width,css_height:height,device_pixel_ratio:ratio,bytes:bytes.length});console.log('Visual artifact: '+name);};
 for(const [width,height] of [[320,568],[390,700],[320,1000],[390,1000],[768,1000],[1440,1000],[1920,1000]]){
   await call('Page.navigate',{url:'about:blank'});
   const ratio=width===1920?.75:1;await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:ratio,mobile:width<768});
   await call('Page.navigate',{url:origin+'/dashboard'});await wait("document.querySelector('.explorer-map')?.dataset.mapReady==='true'&&document.querySelector('[data-panel-id=gio]')?.dataset.panelVisible==='true'");
   await wait("document.querySelector('[data-panel-id=gio]')?.innerText.includes('Fuentes guardadas')");await pause(400);
   assert(await evaluate("!!document.querySelector('.maplibregl-canvas').getContext('webgl2')"));assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
   assert(await evaluate("(()=>{const n=document.querySelector('.maplibregl-ctrl-attrib-button'),r=n?.getBoundingClientRect();return r&&r.width>=44&&r.height>=44&&n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));})()"),'Map source attribution must remain accessible beside the contextual panel');
   await capture('explorer-panel-'+width+(height===1000?'':'x'+height),width,ratio,height);
 }
 await evaluate("document.querySelector('[data-panel-id=gio] button[aria-label^=Minimizar]').click()");await wait("document.querySelector('[data-panel-id=gio]').hidden");await capture('explorer-map-recovered',1920,.75);
 assert.deepEqual(errors,[]);await fs.writeFile(new URL('explorer-phase2-visual.json',directory),JSON.stringify({checked_at:new Date().toISOString(),mode:'clean_page_per_viewport_real_WebGL_and_public_cartography_isolated_application_API',snapshots,runtime_errors:errors,application_context:'Declared Quibdo fixture; no Atlas records',wide_capture_note:'1920 CSS px rasterized at pixel ratio 0.75; other viewports use ratio 1',production_modified:false},null,2));
}
