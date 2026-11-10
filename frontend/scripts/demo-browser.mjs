/** Real local Express application + shared React/MapLibre, no API fixtures.
 * Guest scenarios use explicitly selected encrypted process RAM; not Atlas.
 * Public cartography and the downloaded official datasets remain real.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../../', import.meta.url));
const evidence = path.join(root, 'docs/demo-1.0/2026-11-09/evidence/browser');
const started = new Date().toISOString(), checks = [], requests = [], violations = [], errors = [], external = [], screenshots = [];
const report = { started_at: started, status: 'running', mode: 'real_local_Express_React_MapLibre_official_local_datasets_explicit_encrypted_RAM_guest_store', API_mocks: false, Atlas_certified: false, process_restart_persistence_certified: false, controlled_inputs: 'Visitor-entered test amounts; not real offers or market prices.', checks, requests, violations, runtime_errors: errors, public_cartography: external, screenshots, production_modified: false, deployed: false };
const deadline = Date.now() + 12 * 60 * 1000;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const save = async () => { await fs.mkdir(evidence, { recursive: true }); await fs.writeFile(path.join(evidence, 'demo-browser.json'), JSON.stringify(report, null, 2)); };
const pass = async name => { checks.push(name); await save(); console.log('Demo E2E: ' + name); };

// Prevent .env loading from selecting an operator's database, account or keys.
for (const key of ['MONGODB_URI', 'MONGODB_DB', 'MONGODB_SPATIAL_DB', 'MAPBOX_ACCESS_TOKEN', 'RESEND_API_KEY', 'AUTH_EMAIL_FROM', 'AUTH_PUBLIC_APP_URL', 'VERCEL', 'VERCEL_ENV', 'SOI_SCIENCE_RPC_URL', 'SOI_SCIENCE_RPC_SECRET', 'HEBRA_ENCRYPTION_KEYS', 'HEBRA_ACTIVE_KEY_ID', 'BACKSTAGE_ATLAS_NETWORK_CLIENT_ID', 'BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET']) process.env[key] = '';
Object.assign(process.env, { NODE_ENV: 'test', BACKSTAGE_RUNTIME_ENV: 'local', BACKSTAGE_DEMO_ENABLED: 'true', BACKSTAGE_DEMO_STORE: 'memory', JWT_SECRET: crypto.randomBytes(48).toString('base64url'), MAPBOX_GEOCODING_PERMANENT: 'false', BACKSTAGE_ATLAS_NETWORK_MODE: 'direct', PROJ_NETWORK: 'OFF' });
const app = require('../../backend/index'); // require.main differs: no supervisor/listener.
let firstToken, lastScenario, lastContext, lastAnalysis, scenarioReads = 0;const consultedLayers=new Map();
const server = http.createServer((req, res) => {
  const original = new URL(req.url, 'http://local'), route = original.pathname, begin = performance.now();
  if (req.headers.authorization || req.headers['x-organization-id']) violations.push({ code: 'ACCOUNT_OR_ORGANIZATION_HEADER', method: req.method, path: route });
  if (/^\/(?:auth|users|organizations|analysis|comparisons|feed|geography|official|georepository|operations|spatial|soi|audit-logs)(?:\/|$)/.test(route)) violations.push({ code: 'DIRECT_PRIVATE_API_REQUEST', method: req.method, path: route });
  if (route.startsWith('/api/')) {
    if (!route.startsWith('/api/demo/')) violations.push({ code: 'PRIVATE_API_REQUEST', method: req.method, path: route });
    if (['token','session_token','organization_id','user_id'].some(key => original.searchParams.has(key))) violations.push({ code: 'PRIVATE_SCOPE_IN_QUERY', method: req.method, path: route });
    req.backstageApiRequest = true; req.url = req.url.slice(4);
    res.once('finish', () => requests.push({ method: req.method, path: route, status: res.statusCode, duration_ms: Math.round(performance.now() - begin) }));
    res.json = function(value) {
      if (route === '/api/demo/session' && req.method === 'POST' && !firstToken && res.statusCode === 201) firstToken = value.session_token;
      if (route === '/api/demo/scenario' && res.statusCode === 200) lastScenario = value;
      if (['/api/demo/scenario', '/api/demo/session'].includes(route) && req.method === 'GET' && res.statusCode === 200) { lastScenario = value; scenarioReads++; }
      if (route === '/api/demo/reset' && res.statusCode === 200) lastScenario = value;
      if (route === '/api/demo/context' && res.statusCode === 200) lastContext = value;
      if (route === '/api/demo/analyze' && res.statusCode === 200) lastAnalysis = value;
      if(route.startsWith('/api/demo/layers/')&&res.statusCode===200)consultedLayers.set(route.split('/').at(-1),{features:value.geojson.features.length,license:value.source.license,fetched_at:value.source.fetched_at});
      return Object.getPrototypeOf(this).json.call(this, value);
    };
  }
  app(req, res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = process.env.SOI_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'backstage-demo-e2e-'));
let browserProcess, socket, closing = false, call, cancelPending = () => {};
try {
  await fs.access(path.join(root, 'frontend/dist/index.html'));
  browserProcess = spawn(browser, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let port, startupFailed = false; browserProcess.once('error', () => { startupFailed = true; });
  for (let i = 0; i < 100; i++) { if (startupFailed) throw Error('Chrome is not available at the configured local path'); try { port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; } catch { await pause(100); } }
  assert(port, 'Chrome did not start');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let id = 0; const pending = new Map();
  cancelPending = () => { closing = true; for (const item of pending.values()) item.resolve({ cancelled: true }); pending.clear(); };
  socket.addEventListener('close', cancelPending);
  call = (method, params = {}) => new Promise((resolve, reject) => {
    if (Date.now() > deadline && method !== 'Browser.close') return reject(Error('Demo E2E overall time budget exceeded'));
    const key = ++id, timer = setTimeout(() => { pending.delete(key); closing ? resolve({ cancelled: true }) : reject(Error('CDP timeout: ' + method)); }, method === 'Page.captureScreenshot' ? 120000 : 45000);
    timer.unref(); pending.set(key, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id: key, method, params }));
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) { const item = pending.get(message.id); pending.delete(message.id); if (message.error) item?.reject(Error(message.error.message)); else item?.resolve(message.result); return; }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || ''));
    if (message.method === 'Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    if (message.method === 'Network.responseReceived') { const response = message.params.response, url = new URL(response.url); if (url.origin !== origin && ['tiles.openfreemap.org', 's3.amazonaws.com'].includes(url.hostname)) external.push({ host: url.hostname, status: response.status }); }
  });
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin===${JSON.stringify(origin)}){localStorage.setItem('backstage_token','unrelated-test-account');localStorage.setItem('backstage_user',JSON.stringify({user_id:9991,organization_id:9992,role:'admin',name:'Unrelated account fixture'}));}`});
  const evaluate = async expression => { const value = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (value.exceptionDetails) throw Error((value.exceptionDetails.exception?.description||value.exceptionDetails.text)+'; expression: '+expression.slice(0,240)); return value.result?.value; };
  const wait = async (expression, seconds = 60) => {
    for (let i = 0; i < seconds * 5; i++) {try{if (await evaluate(`Boolean(${expression})`)) return;}catch(error){if(!/^(Inspected target navigated or closed|Execution context was destroyed|Cannot find context)/.test(error.message))throw error;}await pause(200); }
    throw Error('Demo state timeout: ' + expression + '\n' + await evaluate('document.body.innerText.slice(0,2500)'));
  };
  const waitServer = async predicate => { for (let i = 0; i < 200; i++) { if (predicate()) return; await pause(100); } throw Error('Real demo API did not provide the expected result'); };
  const click = async selector => {
    assert(await evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});if(!n||n.disabled||n.closest('[hidden],[inert]')||!n.getClientRects().length)return false;n.click();return true;})()`), 'Missing visible enabled control: ' + selector); await pause(100);
  };
  const clickText = async (label, scope = 'body') => {
    assert(await evaluate(`(()=>{const root=document.querySelector(${JSON.stringify(scope)});const n=[...(root?.querySelectorAll('button')||[])].find(n=>n.textContent.trim()===${JSON.stringify(label)}&&!n.disabled&&!n.closest('[hidden],[inert]')&&n.getClientRects().length);if(!n)return false;n.click();return true;})()`), 'Missing enabled action: ' + label); await pause(100);
  };
  const fill = async (name, value, panel = 'demo-property') => evaluate(`(()=>{const n=document.querySelector('[data-panel-id="${panel}"] [name="${name}"]');if(!n)throw Error('Missing field ${name}');const p=n.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(n,${JSON.stringify(value)});n.dispatchEvent(new Event(n.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);
  const panelVisible = id => `document.querySelector('[data-panel-id="${id}"]')?.dataset.panelVisible==='true'`;
  const open = async (id, labels) => {
    if (await evaluate(panelVisible(id))) return;
    const clicked = await evaluate(`(()=>{const n=document.querySelector('[data-demo-open="${id}"]');if(n&&!n.closest('[hidden],[inert]')&&n.getClientRects().length){n.click();return true;}return false;})()`);
    if (!clicked) {
      const direct = await evaluate(`(()=>{const labels=${JSON.stringify(labels)};const n=[...document.querySelectorAll('button')].find(n=>labels.includes(n.textContent.trim())&&!n.disabled&&!n.closest('[hidden],[inert]')&&n.getClientRects().length);if(n){n.click();return true;}return false;})()`);
      if (!direct) { await clickText('Herramientas'); const found = await evaluate(`(()=>{const labels=${JSON.stringify(labels)};const n=[...document.querySelectorAll('button')].find(n=>labels.includes(n.textContent.trim())&&!n.disabled&&!n.closest('[hidden],[inert]')&&n.getClientRects().length);if(n){n.click();return true;}return false;})()`); assert(found, 'Missing tool: ' + id); }
    }
    await wait(panelVisible(id));
  };
  const mapPoint = async (preferred = [.44, .48]) => evaluate(`(()=>{const c=document.querySelector('.maplibregl-canvas'),r=c.getBoundingClientRect();for(const [x,y]of ${JSON.stringify([preferred, [.36,.5], [.48,.4], [.26,.55]])}){const p={x:r.left+r.width*x,y:r.top+r.height*y};if(document.elementFromPoint(p.x,p.y)===c)return p;}throw Error('No unobstructed map point');})()`);
  const mouse = async point => { await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y }); await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 }); await pause(100); };
  const capture = async (name, width, height) => {
    const began = performance.now();
    const ratio = 1; await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: ratio, mobile: width < 768 }); await pause(350);
    await wait("document.querySelector('.explorer-map')?.dataset.mapRendered==='true'");await pause(250);
    assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'), 'Horizontal overflow: ' + name);
    assert(await evaluate("(()=>{const p=document.querySelector('.explorer-context-panel:not([hidden])'),r=p?.getBoundingClientRect();return !r||(r.left>=-1&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1);})()"), 'Context panel outside viewport: ' + name);
    assert(await evaluate("(()=>{const nodes=[...document.querySelectorAll('.explorer-toolbar button,.maplibregl-ctrl-group button,.maplibregl-ctrl-attrib-button,[aria-label=\"Vista del mapa\"] button')].filter(n=>!n.closest('[hidden],[inert]')&&n.getClientRects().length);return nodes.every(n=>{const r=n.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.left>=-1&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&n.contains(hit);});})()"), 'An essential map control is obscured: ' + name);
    assert(await evaluate("!!document.querySelector('.maplibregl-canvas')?.getContext('webgl2')"), 'Real WebGL unavailable');
    const result = await call('Page.captureScreenshot', { format: 'png', fromSurface: true, optimizeForSpeed: true, captureBeyondViewport: false });
    const bytes = Buffer.from(result.data, 'base64'); assert(bytes.length > Math.max(10000, width * height * .05), 'Empty screenshot rejected');
    await fs.writeFile(path.join(evidence, name + '.png'), bytes); screenshots.push({ file: name + '.png', width, height, pixel_ratio: ratio, bytes: bytes.length, capture_duration_ms: Math.round(performance.now() - began) }); await save();
  };

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const navigationBegan = performance.now(); await call('Page.navigate', { url: origin + '/demo' });
  await wait("document.querySelector('[data-demo-ready=" + '"true"' + "]')");
  await waitServer(() => firstToken && requests.some(row => row.path === '/api/demo/session' && row.status === 201));
  assert(await evaluate("!document.querySelector('input[type=password]')&&localStorage.getItem('backstage_token')==='unrelated-test-account'"));
  await pass('01_enter_demo_without_registration_or_organization');
  await wait("document.querySelector('.explorer-map')?.dataset.mapReady==='true'");
  assert(await evaluate("!!document.querySelector('.maplibregl-canvas').getContext('webgl2')"));
  await waitServer(() => external.some(row => row.host === 'tiles.openfreemap.org' && row.status === 200));
  report.first_real_map_ready_ms = Math.round(performance.now() - navigationBegan);
  await pass('02_explore_Medellin_with_real_MapLibre_and_public_cartography');
  await open('demo-layers',['Capas oficiales']);
  await evaluate("document.querySelectorAll('[data-panel-id=demo-layers] input[type=checkbox]').forEach(n=>{if(!n.checked)n.click();});true");
  await waitServer(()=>consultedLayers.size===6&&[...consultedLayers.values()].every(row=>row.features>0&&row.license&&row.fetched_at));
  await wait("Number(document.querySelector('.explorer-map')?.dataset.officialFeatureCount)>300");
  report.official_layers=Object.fromEntries(consultedLayers);
  await pass('02b_all_six_official_layers_are_queried_and_consumed_by_the_shared_Explorer');
  await evaluate("[...document.querySelectorAll('[data-panel-id=demo-layers] input[type=checkbox]')].forEach((n,i)=>{if(i>0&&n.checked)n.click();});true");

  await open('search', ['Buscar lugar']);
  await fill('query', 'El Poblado', 'search'); await clickText('Buscar', '[data-panel-id="search"]');
  await wait("document.querySelector('[data-demo-result]')");
  await click('[data-demo-result]');
  await pass('03_search_and_choose_a_result_from_real_official_local_data');
  await mouse(await mapPoint()); await wait(panelVisible('demo-property'));
  await pass('04_select_an_arbitrary_point_by_clicking_the_real_map');
  await waitServer(() => lastContext?.administrative?.length > 0);
  await open('demo-context', ['Datos del lugar', 'Contexto territorial', 'Contexto del lugar', 'Datos oficiales']);
  await wait("document.querySelector('[data-panel-id=demo-context]')?.innerText.includes('OFICIAL')");
  assert(lastContext.sources?.length > 0);
  report.context_evidence = { administrative_count: lastContext.administrative.length, source_count: lastContext.sources.length, coverage: lastContext.coverage, source_names: lastContext.sources.map(row => row.name || row.provider || row.dataset_id).filter(Boolean), aggregate_demographics_only: true };
  await pass('05_read_real_territorial_context_with_source_and_coverage');

  await open('demo-property', ['Mi propiedad', 'Datos de la propiedad', 'Propiedad seleccionada', 'Propiedad']);
  await evaluate("(()=>{const n=document.querySelector('.demo-rental-inputs');if(n&&!n.open)n.querySelector('summary').click();})()");
  for (const [name, value] of Object.entries({ area_m2: '60', price_cop: '300000000', monthly_rent_cop: '2000000', monthly_costs_cop: '200000', vacancy_pct: '5' })) await fill(name, value);
  await pass('06_enter_compact_property_parameters_for_the_selected_location');
  await clickText('Analizar');
  await waitServer(() => lastAnalysis?.properties?.[0]?.indicators?.net_yield_pct?.value === '6.8');
  assert.equal(lastAnalysis.properties[0].indicators.asking_price_per_m2.value, '5000000');
  assert.equal(lastAnalysis.properties[0].indicators.net_yield_pct.source.kind, 'DERIVADO');
  await wait(panelVisible('demo-analysis'));
  await pass('07_analyze_actual_inputs_with_the_shared_exact_financial_engine');

  await open('demo-property', ['Mi propiedad', 'Datos de la propiedad', 'Propiedad seleccionada', 'Propiedad']);
  await fill('monthly_rent_cop', '2500000'); await clickText('Analizar');
  await waitServer(() => lastAnalysis?.properties?.[0]?.indicators?.net_yield_pct?.value === '8.7');
  await pass('08_parameter_edits_recalculate_the_result_without_market_imputation');

  await open('demo-property', ['Mi propiedad']); await clickText('Añadir otra ubicación'); await mouse(await mapPoint([.34, .61])); await wait(panelVisible('demo-property'));
  await evaluate("(()=>{const n=document.querySelector('.demo-rental-inputs');if(n&&!n.open)n.querySelector('summary').click();})()");
  for (const [name, value] of Object.entries({ area_m2: '80', price_cop: '320000000', monthly_rent_cop: '2000000', monthly_costs_cop: '100000', vacancy_pct: '5' })) await fill(name, value);
  await clickText('Analizar');
  await waitServer(() => lastAnalysis?.properties?.length === 2);
  assert.notDeepEqual(lastAnalysis.scenario.properties[0].coordinates, lastAnalysis.scenario.properties[1].coordinates);
  await pass('09_select_and_describe_a_second_non_preloaded_property');
  await open('demo-comparison', ['Comparar ubicaciones', 'Comparar propiedades', 'Comparar']);
  assert.equal(lastAnalysis.comparison.status, 'descriptive_comparison'); assert(lastAnalysis.comparison.metrics.length > 0); assert.equal(lastAnalysis.comparison.ranking, null);
  await wait("document.querySelector('[data-panel-id=demo-comparison]')?.innerText.includes('COP')");
  await pass('10_compare_two_locations_using_real_computed_indicators_without_an_invented_ranking');
  await open('demo-analysis', ['Resultados', 'Análisis', 'Analizar']);
  assert(lastAnalysis.properties.every(property => property.indicators.annual_collected_rent.status === 'available' && property.indicators.annual_expenses.status === 'available'));
  await wait("/vacancia|Flujo anual|Gastos anuales/i.test(document.querySelector('[data-panel-id=demo-analysis]')?.innerText||'')");
  await pass('11_inspect_rental_income_expenses_vacancy_and_yield_scenarios');

  await open('selection', ['Seleccionar geometría', 'Dibujar un área', 'Dibujar y medir']);
  await clickText('Polígono', '[data-panel-id="selection"]');
  const center = await mapPoint([.38, .46]);
  for (const point of [{ x: center.x - 45, y: center.y - 40 }, { x: center.x + 45, y: center.y - 40 }, { x: center.x, y: center.y + 45 }]) await mouse(point);
  await clickText('Cerrar polígono', '[data-panel-id="selection"]'); await clickText('Usar esta selección', '[data-panel-id="selection"]');
  await waitServer(() => lastContext?.selection?.geometry?.type === 'Polygon');
  await pass('12_draw_close_and_use_a_free_area_with_existing_geometry_tools');
  await open('demo-context', ['Datos del lugar', 'Contexto territorial', 'Contexto del lugar', 'Datos oficiales']);
  await clickText('Evaluar área');
  await waitServer(() => lastAnalysis?.scenario?.selection?.geometry?.type === 'Polygon');
  assert.equal(lastAnalysis.regulatory_assessment.status, 'requires_review'); assert.equal(lastAnalysis.regulatory_assessment.viability, null);
  assert(lastAnalysis.territorial_contexts.some(row => row.measurement.areaM2 > 0));
  await pass('13_evaluate_territorial_context_without_certifying_development_viability');

  await open('demo-context', ['Datos del lugar', 'Contexto territorial', 'Contexto del lugar', 'Datos oficiales']);
  await click('[data-panel-id="demo-context"] > header button[aria-label^="Minimizar"]');
  assert(await evaluate("!document.querySelector('.explorer-context-panel:not([hidden])')"));
  const minimized = await evaluate("(()=>{const n=document.querySelector('[aria-controls=explorer-minimized-tools]');if(n){n.click();return true;}return false;})()");
  if (minimized) await click('button[aria-label^="Restaurar Datos del lugar"]'); else await open('demo-context', ['Datos del lugar', 'Contexto territorial', 'Contexto del lugar', 'Datos oficiales']);
  await wait(panelVisible('demo-context'));
  await pass('14_minimize_and_restore_shared_context_panels_without_discarding_the_scenario');
  const beforeReload = lastScenario?.revision, readsBeforeReload = scenarioReads;
  await call('Page.reload'); await wait("document.querySelector('[data-demo-ready=" + '"true"' + "]')"); await waitServer(() => scenarioReads > readsBeforeReload && lastScenario?.scenario?.properties?.length === 2 && lastScenario.revision >= beforeReload);
  report.reload_persistence = { same_server_process: true, restored_properties: 2, encrypted_RAM_only: true, Atlas_or_restart_proof: false };
  await open('demo-context', ['Datos del lugar', 'Contexto territorial', 'Contexto del lugar', 'Datos oficiales']);
  await capture('demo-desktop-1440', 1440, 1000); await capture('demo-mobile-390', 390, 700); await capture('demo-mobile-320', 320, 568);
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await clickText('Reiniciar escenario');
  await waitServer(() => lastScenario?.scenario?.properties?.length === 0);
  const previous = await fetch(origin + '/api/demo/scenario', { headers: { 'X-Backstage-Demo-Session': firstToken } });
  assert.equal(previous.status, 401); firstToken = undefined;
  await pass('15_reset_scenario_rotates_the_guest_capability_and_revokes_the_old_one');

  assert.deepEqual(violations, []); assert.deepEqual(errors, []);
  assert(await evaluate("localStorage.getItem('backstage_token')==='unrelated-test-account'"));report.preexisting_account_fixture_untouched=true;
  const failures = requests.filter(row => row.status >= 400 && !(row.path === '/api/demo/scenario' && row.status === 401));
  assert.deepEqual(failures, [], 'Unexpected real application API failure');
  const timings = requests.map(row => row.duration_ms).sort((a,b) => a-b);
  report.local_API_timing = { count: timings.length, p50_ms: timings[Math.min(timings.length-1,Math.floor(timings.length*.5))], p95_ms: timings[Math.min(timings.length-1,Math.floor(timings.length*.95))], maximum_ms: timings.at(-1), production_load_test: false, renderer: 'headless_software_WebGL' };
  report.status = 'passed'; report.completed_at = new Date().toISOString(); await save();
} catch (error) {
  if(socket?.readyState===WebSocket.OPEN){try{const r=await call('Runtime.evaluate',{expression:"(()=>{const c=document.querySelector('.maplibregl-canvas'),r=c?.getBoundingClientRect();return{canvas:r?{left:r.left,top:r.top,width:r.width,height:r.height}:null,hits:[.26,.36,.44,.48].map(x=>{const px=r.left+r.width*x,py=r.top+r.height*.5;return{point:[px,py],nodes:document.elementsFromPoint(px,py).slice(0,6).map(n=>({tag:n.tagName,class:String(n.className),position:getComputedStyle(n).position,z:getComputedStyle(n).zIndex,pointer:getComputedStyle(n).pointerEvents}))};})};})()",returnByValue:true});report.hit_diagnostic=r.result?.value;const shot=await call('Page.captureScreenshot',{format:'png',fromSurface:true,optimizeForSpeed:true,captureBeyondViewport:false});await fs.writeFile(path.join(evidence,'demo-failure.png'),Buffer.from(shot.data,'base64'));}catch{}}
  report.status = 'failed'; report.failure = { name: error.name, message: String(error.message).replace(/(?:mongodb(?:\+srv)?:\/\/|[?&]access_token=)[^\s]+/g, '[redacted]') }; report.completed_at = new Date().toISOString(); await save(); console.error(report.failure.message); process.exitCode = 1;
} finally {
  if (call && socket?.readyState === WebSocket.OPEN) { cancelPending(); await call('Browser.close').catch(() => {}); }
  socket?.close();
  if (browserProcess?.pid && browserProcess.exitCode === null) { const stopped = new Promise(resolve => browserProcess.once('exit', resolve)); await Promise.race([stopped, pause(1500)]); if (browserProcess.exitCode === null) { if(process.platform==='win32'){const kill=spawn('taskkill',['/PID',String(browserProcess.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});await Promise.race([new Promise(resolve=>{kill.once('exit',resolve);kill.once('error',resolve);}),pause(3000)]);}else browserProcess.kill(); } }
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  // Only our own headless child and explicit local server are closed. The
  // temporary profile is preserved for diagnosis; no recursive filesystem delete.
}
