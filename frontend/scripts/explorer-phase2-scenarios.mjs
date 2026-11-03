import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

export async function runExplorerPhase2Scenarios({call,evaluate,until,pause,origin,errors,fixture,projects}){
  const checks=[],viewports=[],directory=new URL('../../docs/explorer-phase2/2026-11-02/evidence/after/',import.meta.url);
  await fs.mkdir(directory,{recursive:true});
  const pass=name=>{checks.push(name);console.log('Explorer Phase2: '+name);};
  const wait=async(expression,seconds=30)=>{for(let n=0;n<seconds*5;n++){if(await evaluate(`document.body&&(${expression})`))return;await pause(200);}throw Error('Phase2 timeout: '+expression+'\n'+await evaluate('document.body?.innerText.slice(0,3000)'));};
  const click=async(selector)=>{if(selector.includes('Restaurar '))await evaluate("(()=>{const button=document.querySelector('[aria-controls=explorer-minimized-tools]');if(button?.getAttribute('aria-expanded')!=='true')button?.click();})()");assert(await evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(selector)});if(!node||node.disabled||!node.getClientRects().length||node.closest('[hidden],[inert]'))return false;node.click();return true;})()`),'Missing enabled control '+selector);await pause(100);};
  const fill=async(selector,value)=>evaluate(`(()=>{const input=document.querySelector(${JSON.stringify(selector)});if(!input)throw Error('Missing input '+${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(input.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const panel=id=>`[data-panel-id="${id}"]`;
  const visible=async id=>wait(`document.querySelector(${JSON.stringify(panel(id))})?.dataset.panelVisible==='true'`);
  const active=async()=>evaluate("[...document.querySelectorAll('.explorer-context-panel')].filter(node=>!node.hidden).map(node=>node.dataset.panelId)");
  const open=async(label,id)=>{
    if(!await evaluate("document.querySelector('[aria-controls=explorer-tool-menu]')?.getAttribute('aria-expanded')==='true'"))await click('[aria-controls=explorer-tool-menu]');
    assert(await evaluate(`(()=>{const button=[...document.querySelectorAll('#explorer-tool-menu button')].find(node=>node.textContent.trim()===${JSON.stringify(label)});if(!button)throw Error('Tool missing: '+${JSON.stringify(label)});button.click();return true;})()`));
    await visible(id);assert.deepEqual(await active(),[id],'Only one contextual tool may occupy the map');
  };
  const header=async(id,verb)=>click(`${panel(id)} > header button[aria-label^="${verb} "]`);
  const mapRect=async()=>evaluate("(()=>{const c=document.querySelector('.maplibregl-canvas'),r=c?.getBoundingClientRect();return r?{left:r.left,top:r.top,width:r.width,height:r.height,bufferWidth:c.width,bufferHeight:c.height}:null;})()");
  const mapClick=async(dx,dy)=>{const r=await mapRect();assert(r&&r.width>100);const x=r.left+r.width*dx,y=r.top+r.height*dy;assert(await evaluate(`document.elementFromPoint(${x},${y})?.classList.contains('maplibregl-canvas')`),'Map click must reach the real canvas');await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await pause(100);};
  const named=async(id,label)=>{assert(await evaluate(`(()=>{const button=[...document.querySelectorAll(${JSON.stringify(panel(id)+' button')})].find(node=>node.textContent.trim()===${JSON.stringify(label)});if(!button||button.disabled)return false;button.click();return true;})()`),'Missing panel action '+label);await pause(100);};

  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:origin+'/dashboard'});
  await wait("document.querySelector('.explorer-map')?.dataset.mapReady==='true'");
  assert(await evaluate("!!document.querySelector('.maplibregl-canvas').getContext('webgl2')"));
  await evaluate("window.__phase2OriginalCanvas=document.querySelector('.maplibregl-canvas');true");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.side-menu button')].map(node=>node.textContent.trim())"),['Explorador Territorial','Feed','Cuenta','Organización']);
  assert(!await evaluate("document.querySelector('.origin-topbar').innerText.includes('Actividad')"));
  pass('real_MapLibre_WebGL_and_exact_four_primary_destinations');
  await wait("Math.abs(document.querySelector('.maplibregl-canvas').getBoundingClientRect().width-document.querySelector('.explorer-workspace-frame').getBoundingClientRect().width)<2");
  const expanded=await mapRect();await click('button[aria-label="Plegar navegación"]');await pause(350);const compact=await mapRect();
  assert(compact.width>expanded.width+50,'Collapsing navigation must recover map space');
  assert(Math.abs(compact.bufferWidth-compact.width)<4,'MapLibre canvas must resize its drawing buffer');
  await click('button[aria-label="Expandir navegación"]');await wait(`Math.abs(document.querySelector('.maplibregl-canvas').getBoundingClientRect().width-${expanded.width})<4`);const restored=await mapRect();assert(Math.abs(restored.width-expanded.width)<4,JSON.stringify({expanded,compact,restored}));pass('sidebar_collapse_and_restore_resize_actual_map_canvas');

  await open('Buscar lugar','search');
  const address='Calle 46A #60-38, Bello, Antioquia, Colombia';await fill('#live-place-query',address);
  await wait("document.querySelector('[role=listbox]')?.innerText.includes('fixture aislado')");
  assert.equal(await evaluate('window.__phase2DeviceRequests'),0);
  await evaluate("document.querySelector('[role=listbox] button').click()");
  assert.equal(await evaluate("document.querySelector('#live-place-query').value"),address);pass('autocomplete_selection_keeps_typed_address_and_never_requests_device_location');
  await header('search','Minimizar');
  assert(await evaluate("document.querySelector('[data-panel-id=search]').hidden&&document.querySelector('[data-panel-id=search]').inert"));
  await click('button[aria-label="Mi ubicación"]');await pause(150);assert.equal(await evaluate('window.__phase2DeviceRequests'),1);
  assert(!await evaluate("document.querySelector('[data-panel-id=search]')?.dataset.panelVisible==='true'"));
  await click('button[aria-label^="Restaurar Buscar"]');await visible('search');assert.equal(await evaluate("document.querySelector('#live-place-query').value"),address);
  pass('geolocation_is_independent_and_minimized_search_has_no_invisible_overlay');
  await header('search','Minimizar');

  await open('Proyectos','portfolio-projects');await wait("!!document.querySelector('[data-panel-id=portfolio-projects] .entity-form textarea')");
  const projectInput='[data-panel-id=portfolio-projects] .entity-form input';await fill(projectInput,'Unsaved phase2 fixture project');await fill('[data-panel-id=portfolio-projects] .entity-form textarea','Declared isolated draft');
  await header('portfolio-projects','Minimizar');await open('Activos','portfolio-assets');
  await click('button[aria-label="Restaurar Proyectos"]');await visible('portfolio-projects');assert.equal(await evaluate(`document.querySelector(${JSON.stringify(projectInput)}).value`),'Unsaved phase2 fixture project');
  await evaluate("window.__phase2Confirmations=0;window.confirm=()=>{window.__phase2Confirmations++;return false;};true");await header('portfolio-projects','Cerrar');assert.deepEqual(await active(),['portfolio-projects']);assert.equal(await evaluate('window.__phase2Confirmations'),1);
  await evaluate('window.confirm=()=>true;true');await header('portfolio-projects','Cerrar');assert(!await evaluate("document.querySelector('[data-panel-id=portfolio-projects]')?.dataset.panelVisible==='true'"));
  pass('project_draft_survives_minimize_and_switch_and_close_requires_unsaved_confirmation');
  await open('Proyectos','portfolio-projects');await fill(projectInput,'Saved phase2 fixture project');await fill('[data-panel-id=portfolio-projects] .entity-form textarea','Declared isolated saved project');
  await evaluate("document.querySelector('[data-panel-id=portfolio-projects] .entity-form').requestSubmit()");await wait("document.body.innerText.includes('Saved phase2 fixture project')");assert.equal(projects.length,1);pass('project_creation_and_assets_entry_preserve_existing_API_contract');

  await open('Comparar','portfolio-comparator');await named('portfolio-comparator','Criterios configurables');
  await wait("!!document.querySelector('[data-panel-id=portfolio-comparator] input[id$=\"-definition\"]')");
  await fill('[data-panel-id=portfolio-comparator] input[id$="-definition"]','Retained phase2 criterion');
  await header('portfolio-comparator','Minimizar');await open('Planificar rutas','soi-routes');await wait("!!document.querySelector('[data-panel-id=soi-routes] .soi-route')");
  await click('button[aria-label="Restaurar Comparar"]');await visible('portfolio-comparator');
  assert.equal(await evaluate("document.querySelector('[data-panel-id=portfolio-comparator] input[id$=\"-definition\"]').value"),'Retained phase2 criterion');pass('comparator_criterion_and_route_tool_survive_switching_without_remount_loss');

  await open('Terreno y vistas','terrain');
  for(const view of ['2D','3D','Globo']){
    assert(await evaluate(`(()=>{const button=[...document.querySelectorAll('[aria-label="Vista del mapa"] button')].find(node=>node.textContent===${JSON.stringify(view)});button?.click();return !!button;})()`));await wait(`document.querySelector('.explorer-map')?.dataset.mapView===${JSON.stringify(view==='Globo'?'globe':view.toLowerCase())}`);await pause(400);
    assert(await evaluate('window.__phase2OriginalCanvas===document.querySelector(".maplibregl-canvas")'));
  }
  await evaluate("[...document.querySelectorAll('[aria-label=\"Vista del mapa\"] button')].find(b=>b.textContent==='2D').click()");await wait("!document.querySelector('[data-panel-id=terrain] button[aria-pressed=true]')||document.querySelector('.explorer-map').dataset.mapView==='2d'");
  await wait("!![...document.querySelectorAll('[data-panel-id=terrain] button')].find(b=>b.textContent==='Relieve'&&!b.disabled)");
  for(const mode of ['Relieve','Pendiente','Curvas de nivel']){await named('terrain',mode);assert(await evaluate(`!![...document.querySelectorAll('[data-panel-id=terrain] button')].find(button=>button.textContent===${JSON.stringify(mode)}&&button.getAttribute('aria-pressed')==='true')`));}
  pass('2D_3D_globe_and_existing_relief_slope_contours_keep_the_same_map');
  await open('Capas del mapa','layers');await wait("[...document.querySelectorAll('[data-panel-id=layers] label')].some(label=>label.textContent.includes('Municipios'))");
  await evaluate("[...document.querySelectorAll('[data-panel-id=layers] label')].find(label=>label.textContent.includes('Municipios')).querySelector('input').click()");
  await wait("Number(document.querySelector('.explorer-map').dataset.officialFeatureCount)>0");pass('layer_catalog_and_official_fixture_features_remain_operational');

  await open('Seleccionar geometría','selection');await wait("!!document.querySelector('.map-drawing-tools')");
  for(const [label,points]of [['Punto',[[.2,.48]]],['Línea',[[.2,.48],[.28,.52]]],['Polígono',[[.2,.48],[.28,.48],[.24,.56]]],['Círculo',[[.24,.50],[.28,.50]]]]){
    await named('selection',label);for(const point of points)await mapClick(...point);
    if(label==='Línea')await named('selection','Terminar línea');if(label==='Polígono')await named('selection','Cerrar polígono');
    await wait("document.querySelector('.map-drawing-tools')?.dataset.drawingComplete==='true'");await named('selection','Medir');
    await wait('document.querySelector(".map-drawing-tools")?.innerText.includes("'+(label==='Punto'?'Coordenada':label==='Línea'?'Distancia':'Área')+'")');
  }
  assert(fixture.measurements.some(g=>g.type==='Point'));assert(fixture.measurements.some(g=>g.type==='LineString'));assert(fixture.measurements.filter(g=>g.type==='Polygon').every(g=>JSON.stringify(g.coordinates[0][0])===JSON.stringify(g.coordinates[0].at(-1))));
  pass('actual_map_clicks_create_measure_and_close_points_lines_polygons_and_circles');
  const circleBefore=structuredClone(fixture.measurements.at(-1));await named('selection','Editar vértices');
  await mapClick(.22,.52);
  await named('selection','Terminar edición');
  const measureButton=await evaluate("(()=>{const button=[...document.querySelectorAll('[data-panel-id=selection] button')].find(b=>b.textContent==='Medir');button.scrollIntoView({block:'center'});const r=button.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,disabled:button.disabled};})()");
  assert(!measureButton.disabled);await call('Input.dispatchMouseEvent',{type:'mousePressed',x:measureButton.x,y:measureButton.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:measureButton.x,y:measureButton.y,button:'left',clickCount:1});
  await wait('document.querySelector(".map-drawing-tools")?.innerText.includes("Área")');assert.notDeepEqual(fixture.measurements.at(-1),circleBefore,'Repositioning the selected vertex must change the measured geometry');pass('vertex_repositioning_updates_a_valid_geometry_without_replacing_the_map');
  await header('selection','Minimizar');
  const countBefore=await evaluate("document.querySelector('.map-drawing-tools')?.dataset.drawingVertexCount");await mapClick(.20,.42);assert.equal(await evaluate("document.querySelector('.map-drawing-tools')?.dataset.drawingVertexCount"),countBefore);pass('hidden_geometry_tool_does_not_capture_map_clicks');

  await open('Airheart · meteorología','weather');await wait("document.querySelector('[data-panel-id=weather]')?.innerText.includes('27.25')");
  assert(await evaluate("document.querySelector('[data-panel-id=weather]').innerText.includes('fuente')||document.querySelector('[data-panel-id=weather]').innerText.includes('Fuente')"));
  fixture.weatherUnavailable=true;await named('weather','Actualizar meteorología');await wait("document.querySelector('[data-panel-id=weather]')?.innerText.includes('no disponible')");assert(await evaluate("document.querySelector('.explorer-map').dataset.mapReady==='true'"));pass('weather_is_contextual_with_source_dates_and_non_blocking_provider_failure');
  await open('GIO · fuentes geográficas','gio');await wait("document.querySelector('[data-panel-id=gio]')?.innerText.includes('Fuentes guardadas')");assert(fixture.requests.some(row=>row.endpoint==='/georepository/snapshots'));pass('GIO_entry_reuses_existing_scoped_repository_without_a_new_pipeline');

  for(const width of [320,390,768,1440,1920]){
    const deviceScaleFactor=width===1920?.75:1;
    await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor,mobile:width<768});await wait("(()=>{const t=document.querySelector('.explorer-toolbar'),s=document.querySelector('.unified-explorer');return Math.abs(parseFloat(getComputedStyle(s).getPropertyValue('--explorer-tools-bottom'))-(t.offsetTop+t.offsetHeight))<1;})()");assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'No horizontal overflow '+width);
    viewports.push({css_width:width,css_height:1000,device_pixel_ratio:deviceScaleFactor});
    const geometry=await evaluate("(()=>{const p=document.querySelector('.explorer-context-panel:not([hidden])'),r=p?.getBoundingClientRect();return r?{left:r.left,right:r.right,top:r.top,bottom:r.bottom}:null;})()");
    assert(geometry&&geometry.left>=-1&&geometry.right<=width+1&&geometry.top>=0&&geometry.bottom<=1001,'Panel fits viewport '+width);
    const controls=await evaluate("(()=>{const selectors=['.explorer-toolbar','[aria-label=\"Vista del mapa\"]','.maplibregl-ctrl-group'];const rectangles=selectors.map(s=>{const r=document.querySelector(s)?.getBoundingClientRect();return r?{selector:s,left:r.left,right:r.right,top:r.top,bottom:r.bottom}:null;}).filter(Boolean);const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;return{rectangles,clear:rectangles.every((a,i)=>rectangles.slice(i+1).every(b=>!overlap(a,b)))};})()");
    assert(controls.clear,'Essential map controls must not overlap '+width+' '+JSON.stringify(controls.rectangles));

  }
  pass('context_panels_fit_mobile_tablet_laptop_and_wide_desktop_without_horizontal_scroll');
  await header('gio','Minimizar');assert.equal((await active()).length,0);
  const free=await mapRect();assert(free.width>300&&free.height>300);pass('minimized_panels_restore_map_space_and_compact_tray_can_reopen_tools');
  const beforePan=await evaluate("document.querySelector('.explorer-map').dataset.mapCenter");await evaluate("document.querySelector('.maplibregl-canvas').focus();true");
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await wait(`document.querySelector('.explorer-map').dataset.mapCenter!==${JSON.stringify(beforePan)}`);
  const beforeZoom=Number(await evaluate("document.querySelector('.explorer-map').dataset.mapZoom"));await click('.maplibregl-ctrl-zoom-in');await wait(`Number(document.querySelector('.explorer-map').dataset.mapZoom)>${beforeZoom+.5}`);pass('keyboard_pan_and_zoom_remain_available_after_minimizing_tools');
  assert.equal(errors.length,0,'No uncaught runtime exceptions');
  await fs.writeFile(new URL('explorer-phase2-browser.json',directory),JSON.stringify({checked_at:new Date().toISOString(),mode:'real_MapLibre_WebGL_public_cartography_with_declared_isolated_application_API_and_DEM_fixtures',checks,visual_evidence:'explorer-phase2-visual.json',viewports,api_requests:fixture.requests,measurements:fixture.measurements.map(g=>({type:g.type,vertices:g.type==='Point'?1:g.type==='LineString'?g.coordinates.length:g.coordinates[0].length})),runtime_errors:errors,public_cartography_responses:fixture.publicResponses||[],real_provider_acceptance_certified:false,atlas_persistence_certified:false,production_modified:false},null,2));
}
