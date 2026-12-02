import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { browserEvidenceUrl } from './browser-evidence.mjs';
export async function runOriginScenarios({call,evaluate,until,pause,origin,errors,user,setGeocodeUnavailable}) {
  const checks=[],screenshots=[],readiness=[];
  const directory=fileURLToPath(browserEvidenceUrl('origin-ui/'));await fs.mkdir(directory,{recursive:true});
  const pass=name=>{checks.push(name);console.log('Origin UI: '+name);};
  const capture=async name=>{const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await fs.writeFile(directory+name+'.png',Buffer.from(shot.data,'base64'));screenshots.push(name+'.png');};
  const tool=async label=>{
    // Restored map buttons can mount before the lazy toolbar after reload.
    // Use the existing bounded UI wait for this control, not a fixed delay or
    // a different success condition; preserve diagnostics when it was absent.
    const inspect="(()=>{const menu=document.querySelector('[aria-controls=explorer-tool-menu]');return{menu_present:Boolean(menu),menu_visible:Boolean(menu?.getClientRects().length),toolbar_count:document.querySelectorAll('.explorer-toolbar').length,map_views_present:Boolean(document.querySelector('[aria-label=\"Vista del mapa\"]')),document_ready:document.readyState};})()";
    const before=await evaluate(inspect);
    if(!before.menu_visible){
      const started=Date.now();
      await until("Boolean(document.querySelector('[aria-controls=explorer-tool-menu]')?.getClientRects().length)");
      readiness.push({action:label,before,after:await evaluate(inspect),wait_ms:Date.now()-started});
      await fs.writeFile(directory+'tool-readiness.json',JSON.stringify({checked_at:new Date().toISOString(),readiness},null,2));
    }
    assert(await evaluate(`(()=>{const menu=document.querySelector('[aria-controls=explorer-tool-menu]');if(menu?.getAttribute('aria-expanded')!=='true')menu?.click();return !!menu;})()`));await pause(100);assert(await evaluate(`(()=>{const b=[...document.querySelectorAll('#explorer-tool-menu button')].find(b=>b.textContent===${JSON.stringify(label)});b?.click();return !!b;})()`));await pause(200);
  };
  const primary=async label=>{assert(await evaluate(`(()=>{const b=[...document.querySelectorAll('.side-menu button')].find(b=>b.textContent===${JSON.stringify(label)});b?.click();return !!b;})()`));await pause(200);};
  const fill=async(selector,value)=>evaluate(`(()=>{const input=document.querySelector(${JSON.stringify(selector)});if(!input)throw Error('Missing form field');Object.getOwnPropertyDescriptor(input.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:origin+'/dashboard'});await until("!!document.querySelector('.explorer-toolbar')");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.side-menu button')].map(b=>b.textContent)"),['Explorador Territorial','Feed','Cuenta','Organización']);pass('four_primary_destinations');
  await until("document.body.innerText.includes('aceleración gráfica')");assert(!await evaluate("document.body.innerText.includes('No pudimos abrir esta herramienta')"));pass('webgl_disabled_failure_is_local_and_navigation_survives');
  await evaluate("window.originMapHost=document.querySelector('.explorer-canvas');true");
  await tool('Buscar lugar');await fill('#live-place-query','Geographic fixture');await evaluate("document.querySelector('.universal-search form').requestSubmit()");
  await until("document.querySelector('.live-place-results')?.innerText.includes('Geographic fixture')");
  await evaluate("document.querySelector('.live-place-results button').click()");await until("document.querySelector('.universal-search')?.innerText.includes('Geographic fixture')");pass('geographic_selection_preserves_structured_source_without_crash');
  await tool('Proyectos');await until("!!document.querySelector('.explorer-capability-panel:not([hidden]) textarea')");
  assert(!await evaluate("[...document.querySelectorAll('.explorer-capability-panel:not([hidden]) details')].some(d=>d.open&&d.querySelector('summary')?.textContent==='Cambiar lugar')"));
  await fill('.explorer-capability-panel:not([hidden]) .entity-form input','Origin fixture project');await fill('.explorer-capability-panel:not([hidden]) .entity-form textarea','Declared fixture project, not a real parcel');
  await evaluate("document.querySelector('.explorer-capability-panel:not([hidden]) .entity-form').requestSubmit()");
  await until("document.querySelector('.explorer-project-context')?.innerText.includes('Origin fixture project')");pass('project_creation_reuses_selected_territory');
  await tool('Activos');await until("document.querySelector('.explorer-capability-panel:not([hidden])')?.innerText.includes('Inventario')");
  assert(await evaluate("window.originMapHost===document.querySelector('.explorer-canvas')"));pass('capability_switch_retains_map_host_and_project');
  await tool('Comparar');await until("document.querySelector('.explorer-capability-panel:not([hidden])')?.innerText.includes('Criterios configurables')");
  await evaluate("[...document.querySelectorAll('.explorer-capability-panel:not([hidden]) button')].find(b=>b.textContent==='Criterios configurables').click()");
  await until("document.querySelector('.explorer-capability-panel:not([hidden])')?.innerText.includes('Criterios y evidencia')");pass('both_comparison_initializations_survive_provider_metadata');
  await tool('Planificar rutas');await until("!!document.querySelector('.soi-route')");
  assert(await evaluate("[...document.querySelectorAll('.soi-waypoint label')].filter(l=>l.textContent==='Longitud').every(l=>l.closest('details')&&!l.closest('details').open)"));pass('route_stops_are_visual_with_coordinates_progressively_disclosed');
  await tool('SOI');await until("!!document.querySelector('.soi-workspace')");pass('sanitary_capability_remains_available');
  await primary('Cuenta');await until("!!document.querySelector('#account-name')");
  assert(!await evaluate("document.querySelector('.origin-account-content').innerText.includes('Territorio activo')"));
  await fill('#account-name','Renamed fixture');await evaluate("document.querySelector('.account-workspace form').requestSubmit()");await until("document.body.innerText.includes('Tu perfil quedó guardado')");pass('account_profile_persists_without_operational_controls');
  await evaluate("document.querySelector('.account-workspace input[type=checkbox]').click()");assert(await evaluate("document.documentElement.dataset.reading==='comfortable'"));
  await call('Page.reload',{ignoreCache:true});await until("document.documentElement.dataset.reading==='comfortable'&&document.querySelector('.account-workspace input[type=checkbox]')?.checked");assert(await evaluate("document.documentElement.dataset.reading==='comfortable'&&document.querySelector('.account-workspace input[type=checkbox]').checked"));pass('account_readability_preference_survives_reload');
  await primary('Organización');await until("document.body.innerText.includes('Configuración de organización')");assert(!await evaluate("document.querySelector('.origin-account-content').innerText.includes('Territorio activo')"));pass('organization_is_distinct_from_territory_and_account');
  assert(!await evaluate("[...document.querySelectorAll('[role=tab]')].some(e=>['Diagnóstico interno','Permisos'].includes(e.textContent))"));
  assert(!await evaluate("document.querySelector('.origin-topbar').innerText.includes('Actividad') || document.querySelector('.origin-topbar').innerText.includes('Cuenta')"));pass('organization_admin_has_no_technical_tab_or_duplicate_navigation');
  await primary('Feed');await until("!!document.querySelector('#feed-content')");
  await fill('#feed-content','Declared fixture collaboration');await evaluate("document.querySelector('.feed-workspace form').requestSubmit()");await until("document.querySelector('.feed-post')?.innerText.includes('Declared fixture collaboration')");pass('feed_post_and_refresh_use_api_contract');
  await primary('Explorador Territorial');await until("!!document.querySelector('.explorer-toolbar')");
  assert(await evaluate("document.querySelector('.explorer-project-context')?.innerText.includes('Origin fixture project')"));pass('project_survives_account_organization_and_feed');
  await tool('Buscar lugar');setGeocodeUnavailable(true);await fill('#live-place-query','Unavailable geographic provider');await evaluate("document.querySelector('.universal-search form').requestSubmit()");await until("document.querySelector('.universal-search')?.innerText.includes('Vuelve a pulsar Buscar lugar')");assert(await evaluate("document.querySelector('.explorer-project-context')?.innerText.includes('Origin fixture project')"));assert(!await evaluate("!!document.querySelector('.live-place-results button')"));setGeocodeUnavailable(false);pass('provider_unavailable_explains_retry_without_replacing_territory_or_project');
  await evaluate("[...document.querySelectorAll('.explorer-map button')].find(b=>b.textContent==='Globo').click()");await until("[...document.querySelectorAll('.explorer-map button')].some(b=>b.textContent==='Globo'&&b.getAttribute('aria-pressed')==='true')");
  await tool('Capas del mapa');await evaluate("document.querySelector('.map-layer-control input').click()");
  await call('Page.reload',{ignoreCache:true});await until("[...document.querySelectorAll('.explorer-map button')].some(b=>b.textContent==='Globo'&&b.getAttribute('aria-pressed')==='true')");
  await tool('Capas del mapa');assert(await evaluate("[...document.querySelectorAll('.explorer-map button')].some(b=>b.textContent==='Globo'&&b.getAttribute('aria-pressed')==='true')"));assert(await evaluate("!document.querySelector('.map-layer-control input').checked"));assert(await evaluate("document.querySelector('.explorer-project-context')?.innerText.includes('Origin fixture project')"));pass('reload_restores_project_view_and_layer_preferences');
  await capture('explorer-desktop');
  for(const width of [320,390,768,1440,1920]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<768});await pause(250);assert(!await evaluate("document.documentElement.scrollWidth>innerWidth+1"));await capture('explorer-'+width);pass('responsive_no_horizontal_overflow_'+width);}
  assert.equal(errors.length,0,'Unexpected runtime exceptions');
  const report={checked_at:new Date().toISOString(),mode:'isolated_browser_api_fixtures_webgl_explicitly_disabled',checks,screenshots,runtime_errors:errors,geographic_coordinates:'synthetic [0,0], not Quibdó acceptance',live_provider_or_cartographic_rendering_certified:false};
  await fs.writeFile(fileURLToPath(browserEvidenceUrl('origin-browser.json')),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
}
