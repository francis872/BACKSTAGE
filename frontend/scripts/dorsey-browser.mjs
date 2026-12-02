/** Real Express/React/Dorsey integration. Only Mongo storage is a declared test
 * adapter. No API interception or precomputed manifests; never Atlas/prod. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { auditDorseyAccessibility } from './dorsey-accessibility.mjs';
const require = createRequire(import.meta.url), root = fileURLToPath(new URL('../../', import.meta.url));
// New certifications must not replace the historical 15 November evidence.
// DORSEY_UI_EVIDENCE_DIR selects the exact output directory; the shared SOI
// override, when used, receives a dedicated dorsey-browser subdirectory.
const docsRoot = path.join(root, 'docs');
const directory = path.resolve(process.env.DORSEY_UI_EVIDENCE_DIR || (process.env.SOI_UI_EVIDENCE_DIR ? path.join(process.env.SOI_UI_EVIDENCE_DIR, 'dorsey-browser') : path.join(docsRoot, 'dorsey/2026-12-02-certification/evidence/browser')));
const relativeDirectory = path.relative(docsRoot, directory);
if (!relativeDirectory || relativeDirectory === '..' || relativeDirectory.startsWith('..' + path.sep) || path.isAbsolute(relativeDirectory)) throw Error('Dorsey browser evidence must stay inside this repository docs directory.');
const historicalDirectory = path.join(docsRoot, 'dorsey/2026-11-15');
const relativeHistorical = path.relative(historicalDirectory, directory);
if (!relativeHistorical || relativeHistorical !== '..' && !relativeHistorical.startsWith('..' + path.sep) && !path.isAbsolute(relativeHistorical)) throw Error('Dorsey browser certification cannot overwrite historical 15 November evidence.');
const fixture = await require('../../backend/domain/helpers/dorseyBrowserFixture').createDorseyBrowserFixture();
const requests = [], checks = [], errors = [], external = [], screenshots = [], resolutions = [];
const report = { started_at: new Date().toISOString(), status: 'running', mode: 'real_Express_React_Dorsey_policy_composition_and_Hebra_with_declared_isolated_Mongo_adapter', API_interception: false, controlled_loopback_fault_injection: [], precalculated_manifests: false, Atlas_certified: false, human_acceptance: false, physical_mobile_or_GPS_certified: false, synthetic_business_records_only: true, checks, requests, runtime_errors: errors, public_cartography: external, screenshots, accessibility_reviews: [], production_modified: false, deployed: false };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const save = async () => { await fs.mkdir(directory, { recursive: true }); await fs.writeFile(path.join(directory, 'dorsey-browser.json'), JSON.stringify(report, null, 2) + '\n'); };
const pass = async name => { checks.push(name); await save(); console.log('Dorsey E2E: ' + name); };
let faultOnStateSave = false;
let faultOnSessionsRead = false, faultOnMfaStatusRead = false;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://local'), began = performance.now();
  if (url.pathname.startsWith('/api/')) {
    res.once('finish', () => requests.push({ method: req.method, path: url.pathname, status: res.statusCode, duration_ms: Math.round(performance.now() - began) }));
    const securityReadFault = req.method === 'GET' && (faultOnSessionsRead && url.pathname === '/api/auth/sessions' || faultOnMfaStatusRead && url.pathname === '/api/auth/mfa/status');
    if (securityReadFault) {
      report.controlled_loopback_fault_injection.push({ method: req.method, path: url.pathname, status: 503 });
      req.resume(); res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: url.pathname.endsWith('/sessions') ? 'Sesiones no disponibles durante el ensayo controlado.' : 'Protección no disponible durante el ensayo controlado.', code: 'CONTROLLED_TEST_OUTAGE' }));
    }
    if (faultOnStateSave && req.method === 'PATCH' && /^\/api\/dorsey\/worlds\/[^/]+\/state$/.test(url.pathname)) { req.resume(); res.writeHead(503, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Interrupción controlada de ensayo; conserva tu borrador.', code: 'CONTROLLED_TEST_OUTAGE' })); }
    req.backstageApiRequest = true; req.url = req.url.slice(4);
    const json = res.json;
    res.json = function(value) {
      if (/^\/api\/dorsey\/(?:resolve|prepare|activate|worlds\/)/.test(url.pathname) && res.statusCode === 200 && value?.manifest) resolutions.push(value);
      return (json || Object.getPrototypeOf(this).json).call(this, value);
    };
  }
  fixture.app(req, res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'backstage-dorsey-e2e-'));
let child, socket, call, closing = false;
try {
  await fs.access(path.join(root, 'frontend/dist/index.html'));
  child = spawn(process.env.SOI_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let port, startupError = false; child.once('error', () => { startupError = true; });
  for (let n = 0; n < 120; n++) { if (startupError) throw Error('Configured Chrome could not start'); try { port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; } catch { await pause(100); } }
  assert(port, 'Chrome did not expose its local test debugger');
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(targets.find(item => item.type === 'page').webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  const pending = new Map(), cartographicRequests = new Map(); let counter = 0;
  call = (method, params = {}) => new Promise((resolve, reject) => {
    if (closing) return resolve({}); const id = ++counter;
    const timer = setTimeout(() => { pending.delete(id); reject(Error('Debugger timeout: ' + method)); }, method === 'Page.captureScreenshot' ? 60000 : 30000); timer.unref();
    pending.set(id, { resolve: result => { clearTimeout(timer); resolve(result); }, reject: error => { clearTimeout(timer); reject(error); } }); socket.send(JSON.stringify({ id, method, params }));
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) { const entry = pending.get(message.id); pending.delete(message.id); message.error ? entry?.reject(Error(message.error.message)) : entry?.resolve(message.result); return; }
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      const diagnostic = { kind: details.exception?.className || 'JavaScriptError', text: details.text, completed_checks: checks.length, frames: (details.stackTrace?.callFrames || []).slice(0, 6).map(frame => ({ function: frame.functionName, file: frame.url ? new URL(frame.url).pathname : '', line: frame.lineNumber, column: frame.columnNumber })) };
      errors.push(diagnostic);
      if (details.exception?.objectId) call('Runtime.getProperties', { objectId: details.exception.objectId, ownProperties: true }).then(result => { const code = result.result?.find(property => property.name === 'code')?.value?.value; if (typeof code === 'string' && /^[A-Z_]{3,80}$/.test(code)) diagnostic.code = code; }).catch(() => {});
    }
    if (message.method === 'Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    if (message.method === 'Network.requestWillBeSent') { const url = new URL(message.params.request.url); if (['tiles.openfreemap.org', 's3.amazonaws.com'].includes(url.hostname)) cartographicRequests.set(message.params.requestId, url.hostname); }
    if (message.method === 'Network.loadingFailed' && cartographicRequests.has(message.params.requestId)) external.push({ host: cartographicRequests.get(message.params.requestId), status: 'network_failed', code: /^net::ERR_[A-Z_]+$/.test(message.params.errorText) ? message.params.errorText : 'transport_error', cancelled: message.params.canceled === true });
    if (message.method === 'Network.responseReceived') { const value = message.params.response, url = new URL(value.url); if (url.origin !== origin && ['tiles.openfreemap.org', 's3.amazonaws.com'].includes(url.hostname)) external.push({ host: url.hostname, status: value.status }); }
  });
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
  const evaluate = async expression => { const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw Error('Browser expression failed: ' + result.exceptionDetails.text); return result.result?.value; };
  const wait = async (expression, seconds = 30) => { for (let n = 0; n < seconds * 5; n++) { try { if (await evaluate('Boolean(' + expression + ')')) return; } catch (error) { if (!/navigated|context was destroyed|Cannot find context/.test(error.message)) throw error; } await pause(200); } throw Error('Expected UI state not reached: ' + expression); };
  const click = async selector => { assert(await evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});if(!n||n.disabled||!n.getClientRects().length||n.closest('[hidden],[inert]'))return false;n.click();return true;})()`), 'Missing enabled visible control: ' + selector); await pause(100); };
  const clickText = async text => { assert(await evaluate(`(()=>{const n=[...document.querySelectorAll('button')].find(n=>n.textContent.trim()===${JSON.stringify(text)}&&!n.disabled&&n.getClientRects().length&&!n.closest('[hidden],[inert]'));if(!n)return false;n.click();return true;})()`), 'Missing visible action: ' + text); await pause(100); };
  const fill = async (selector, value) => evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});if(!n)throw Error('Missing test field');const p=n.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:n.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(n,${JSON.stringify(value)});n.dispatchEvent(new Event(n.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);
  const audit = async label => {
    const result = await evaluate(`(${auditDorseyAccessibility.toString()})(document)`);
    report.accessibility_reviews.push({ checkpoint: label, ...result }); await save();
    assert.equal(result.status, 'PASS', 'Bounded live DOM accessibility: ' + label + ' ' + JSON.stringify(result.findings));
    assert(result.checks > 0, 'Live accessibility audit must inspect visible controls');
  };
  const focusContent = async () => wait("document.activeElement===document.querySelector('.dorsey-materialized')", 5);
  const focusRecover = async () => wait("document.activeElement?.matches('[data-dorsey-action=recover]')", 5);
  const session = async key => {
    await call('Page.navigate', { url: origin + '/login' }); await wait('document.readyState===\'complete\'');
    // Only freshly generated isolated fixture credentials enter this browser.
    await evaluate(`localStorage.clear();sessionStorage.clear();localStorage.setItem('backstage_token',${JSON.stringify(fixture.accounts[key].token)});localStorage.setItem('backstage_user',${JSON.stringify(JSON.stringify(fixture.accounts[key].user))});true`);
    await call('Page.navigate', { url: origin + '/dashboard?page=feed' }); await wait("document.querySelector('[data-dorsey-state]')?.dataset.dorseyState==='PREPARADO'&&[...document.querySelectorAll('button')].some(n=>n.textContent.trim()==='Abrir entorno'&&!n.disabled)");
  };
  const active = () => "['ACTIVO','RECUPERADO'].includes(document.querySelector('[data-dorsey-state]')?.dataset.dorseyState)";
  const choose = async (label, value) => { const selected = await evaluate(`(()=>{const n=[...document.querySelectorAll('select')].find(n=>n.getAttribute('aria-label')===${JSON.stringify(label)}||n.labels?.[0]?.textContent.includes(${JSON.stringify(label)}));if(!n||n.disabled)return false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(n,${JSON.stringify(value)});n.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`); assert(selected, 'Missing enabled selector: ' + label); await pause(100); };
  const capture = async (name, width, height, map = false) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 }); await pause(400);
    if (map) await wait("document.querySelector('.explorer-map')?.dataset.mapRendered==='true'", 60);
    await audit(name);
    assert(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'), 'Horizontal overflow: ' + name);
    if (map) {
      const layout = await evaluate(`(()=>{const rect=s=>{const n=document.querySelector(s);if(!n||!n.getClientRects().length)return null;const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};const overlaps=(a,b)=>a&&b&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;const card=rect('.dorsey-project-card'),views=rect('[aria-label="Vista del mapa"]'),toolbar=rect('.explorer-toolbar'),note=rect('.dorsey-map-note'),attribution=rect('.maplibregl-ctrl-attrib-button'),navigation=rect('.maplibregl-ctrl-top-right .maplibregl-ctrl-group');return {map:rect('.explorer-map'),views,card,navigation,project_overlaps_views:Boolean(overlaps(card,views)),project_overlaps_toolbar:Boolean(overlaps(card,toolbar)),project_overlaps_navigation:Boolean(overlaps(card,navigation)),views_overlap_toolbar:Boolean(overlaps(views,toolbar)),views_overlap_navigation:Boolean(overlaps(views,navigation)),note_overlaps_attribution:Boolean(overlaps(note,attribution)),controls_outside_viewport:[views,navigation,note,attribution].some(r=>r&&(r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1))};})()`);
      assert(!layout.project_overlaps_views && !layout.project_overlaps_toolbar && !layout.project_overlaps_navigation && !layout.views_overlap_toolbar && !layout.views_overlap_navigation && !layout.note_overlaps_attribution && !layout.controls_outside_viewport, 'Map controls overlap or leave viewport: ' + name);
      assert(layout.map.width > width * .6 && layout.map.height >= 250, 'Map lost its principal available space: ' + name);
      if (layout.card) assert(await evaluate("(()=>{const card=document.querySelector('.dorsey-project-card').getBoundingClientRect(),header=document.querySelector('.dorsey-project-card>header').getBoundingClientRect();return header.bottom<=card.bottom+1;})()"), 'Project heading clipped vertically: ' + name);
      report.map_layout_checks ||= []; report.map_layout_checks.push({ file: name, ...layout });
    }
    const result = await call('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false, optimizeForSpeed: true });
    const bytes = Buffer.from(result.data, 'base64'); assert(bytes.length > 10000, 'Empty screenshot refused');
    await fs.writeFile(path.join(directory, name + '.png'), bytes); screenshots.push({ file: name + '.png', width, height, bytes: bytes.length, actual_map_rendered: map }); await save();
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const began = performance.now(); await session('person');
  assert.equal(fixture.f.data().dorsey_worlds?.length || 0, 0);
  assert(!requests.some(row => /^\/api\/(analysis|assets|official|georepository)(?:\/|$)/.test(row.path)));
  await pass('01_person_without_organization_prepares_real_manifest_without_business_writes_or_private_lists');
  await clickText('Abrir entorno'); await wait(active()); await wait("document.querySelector('#feed-content')");
  await focusContent(); await audit('intentional_feed_open');
  report.first_active_feed_ms = Math.round(performance.now() - began);
  assert.equal(await evaluate("Boolean(document.querySelector('.maplibregl-canvas'))"), false);
  await evaluate("document.querySelector('#feed-content').focus();true");
  await fill('#feed-content', 'Borrador de ensayo conservado por DORSEY');
  assert.equal(await evaluate("document.activeElement===document.querySelector('#feed-content')"), true, 'Typing must retain focus');
  await clickText('Suspender entorno'); await wait("document.querySelector('[data-dorsey-state]')?.dataset.dorseyState==='SUSPENDIDO'");
  await focusRecover(); await audit('intentional_feed_suspend');
  assert.equal(await evaluate("Boolean(document.querySelector('#feed-content'))"), false);
  await clickText('Recuperar entorno'); await wait(active()); await wait("document.querySelector('#feed-content')?.value==='Borrador de ensayo conservado por DORSEY'");
  await focusContent(); await audit('intentional_feed_recover');
  await pass('02_intentional_activation_suspends_and_recovers_encrypted_feed_draft_without_mounting_map');
  await pass('02a_open_suspend_recover_have_explicit_focus_targets_and_typing_keeps_focus');
  const worlds = fixture.f.data().dorsey_worlds;
  assert(worlds.every(row => row.envelope.algorithm === 'AES-256-GCM')); assert(!JSON.stringify(worlds).includes('Borrador de ensayo conservado por DORSEY'));
  await pass('03_world_state_is_Hebra_encrypted_and_business_objects_remain_canonical');
  // A failed persistence call must leave the user's controlled input mounted.
  faultOnStateSave = true;
  await fill('#feed-content', 'Borrador de ensayo durante un fallo controlado');
  await clickText('Guardar entorno');
  await wait("document.querySelector('[role=alert]')");
  assert.equal(await evaluate("document.querySelector('#feed-content')?.value"), 'Borrador de ensayo durante un fallo controlado');
  faultOnStateSave = false;
  await clickText('Volver a intentar');
  await wait("!document.querySelector('[role=alert]')");
  await call('Page.reload'); await wait(active());
  await wait("document.querySelector('#feed-content')?.value==='Borrador de ensayo durante un fallo controlado'");
  await pass('04_network_failure_preserves_draft_retry_and_reload_restore_saved_state');
  await click('.dorsey-preferences summary');
  await fill('#dorsey-profession', 'Restaurador de ecosistemas');
  await clickText('Guardar preferencias');
  await wait("document.querySelector('[data-dorsey-state]')?.dataset.dorseyState==='PREPARADO'");
  await clickText('Abrir entorno'); await wait(active());
  assert.equal(fixture.f.data().identity_memberships.length, 2);
  assert(!requests.some(row => row.path === '/api/demo/analyze' || row.path === '/api/demo/scenarios'));
  await pass('05_new_declared_profession_recomposes_registered_capabilities_without_granting_membership');
  await click('.dorsey-preferences summary');
  await capture('dorsey-person-desktop', 1440, 1000);
  await capture('dorsey-person-mobile-390', 390, 700);
  await capture('dorsey-person-mobile-320', 320, 568);
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  assert(await evaluate("document.activeElement!==document.body")); await pass('06_keyboard_and_three_responsive_viewports_remain_operable');
  // Deliberate faults exist only in this loopback server. Successful retries
  // are handled by the real identity routes and isolated storage adapter.
  faultOnSessionsRead = true; faultOnMfaStatusRead = true;
  await choose('Qué necesitas hacer', 'profile'); await wait("document.querySelector('#account-name')");
  await click('.native-identity-mfa>summary');
  assert(await evaluate("(()=>{const s=[...document.querySelectorAll('.account-security summary')].find(n=>n.textContent.trim()==='Mis sesiones abiertas');if(!s)return false;s.click();return true;})()"));
  await wait("[...document.querySelectorAll('.account-security [role=alert]')].some(n=>n.textContent.includes('Sesiones no disponibles'))&&[...document.querySelectorAll('.native-identity-mfa [role=alert]')].some(n=>n.textContent.includes('Protección no disponible'))");
  assert.equal(await evaluate("Boolean(document.querySelector('.session-entry'))||document.querySelector('.account-security')?.textContent.includes('No hay sesiones registradas en esta consulta.')"), false, 'Unavailable sessions must not appear as an empty successful list');
  assert.equal(await evaluate("document.querySelector('.native-identity-mfa')?.textContent.includes('Puedes añadir códigos de una aplicación autenticadora.')"), false, 'Unavailable MFA must not appear as confirmed disabled');
  assert.equal(await evaluate("Boolean(document.querySelector('.native-identity-mfa [aria-busy=true]'))"), false, 'A failed status query must finish loading');
  faultOnSessionsRead = false;
  await clickText('Volver a consultar sesiones');
  await wait("document.querySelectorAll('.session-entry').length>0&&![...document.querySelectorAll('.account-security [role=alert]')].some(n=>n.textContent.includes('Sesiones no disponibles'))");
  const knownSessionCount = await evaluate("document.querySelectorAll('.session-entry').length");
  assert(await evaluate("Boolean(document.querySelector('.native-identity-mfa [role=alert]'))"), 'Sessions retry must not hide the independent MFA error');
  faultOnMfaStatusRead = false;
  await clickText('Volver a consultar protección');
  await wait("!document.querySelector('.native-identity-mfa [role=alert]')&&document.querySelector('.native-identity-mfa')?.textContent.includes('Puedes añadir códigos de una aplicación autenticadora.')");
  faultOnSessionsRead = true;
  await clickText('Actualizar sesiones');
  await wait("[...document.querySelectorAll('.account-security [role=alert]')].some(n=>n.textContent.includes('Conservamos la última lista consultada.'))");
  assert.equal(await evaluate("document.querySelectorAll('.session-entry').length"), knownSessionCount, 'Failure must retain the last valid sessions list');
  faultOnMfaStatusRead = true;
  await clickText('Actualizar protección');
  await wait("document.querySelector('.native-identity-mfa [role=alert]')?.textContent.includes('Conservamos el último estado consultado.')");
  assert(await evaluate("document.querySelector('.native-identity-mfa')?.textContent.includes('Puedes añadir códigos de una aplicación autenticadora.')"), 'MFA failure must retain the last confirmed status');
  await audit('security_read_failures_keep_last_valid_results');
  faultOnSessionsRead = false; faultOnMfaStatusRead = false;
  await clickText('Volver a consultar sesiones'); await clickText('Volver a consultar protección');
  await wait("!document.querySelector('.account-security [role=alert]')&&![...document.querySelectorAll('.account-security button')].some(n=>n.disabled&&n.textContent.startsWith('Consultando'))");
  assert(requests.some(row=>row.path==='/api/auth/sessions'&&row.status===200)&&requests.some(row=>row.path==='/api/auth/mfa/status'&&row.status===200));
  await pass('06a_sessions_and_MFA_real_route_retries_are_independent_honest_and_keep_last_valid_results_on_controlled_503');
  await fill('#account-name', 'Perfil de ensayo con cambios pendientes');
  await clickText('Suspender entorno'); await wait("document.querySelector('.dorsey-alert')");
  assert.equal(await evaluate("document.querySelector('#account-name')?.value"), 'Perfil de ensayo con cambios pendientes');
  assert(await evaluate(active()));
  assert(!JSON.stringify(fixture.f.data().dorsey_worlds).includes('Perfil de ensayo con cambios pendientes'));
  await clickText('Cancelar cambios');
  await pass('07_sensitive_forms_block_abandonment_without_persisting_their_values');
  // Additional flows below are exercised against the same real server. The
  // browser renderer and its registered controls must expose these tasks.
  await choose('Qué necesitas hacer', 'explore'); await wait(active()); await wait("document.querySelector('.maplibregl-canvas')", 60);
  assert.equal(fixture.f.data().analysis_runs.length, 1); assert.equal(fixture.f.data().identity_memberships.length, 2);
  await clickText('Buscar lugar'); await wait("document.querySelector('#live-place-query')");
  // Deterministic integration input, explicitly supplied coordinates. This is
  // not presented as independent provider verification of Quibdo's address.
  await fill('#live-place-query', '-76.658, 5.694');
  await click('.territory-live-controls form button');
  await wait("document.querySelector('.live-place-results button')");
  await click('.live-place-results button');
  await click('[aria-label="Cerrar Buscar lugar"]');
  await wait("document.querySelector('.dorsey-map-note')?.textContent.includes('Selección guardada')");
  await clickText('Guardar entorno');
  await wait("!document.querySelector('.dorsey-status')");
  assert(requests.some(row => row.path === '/api/dorsey/geography/geocode' && row.status === 200));
  assert(!requests.some(row => row.path.startsWith('/api/geography/') || row.path.startsWith('/api/demo/')));
  await capture('dorsey-map-desktop', 1440, 1000, true);
  await call('Page.reload'); await wait(active());
  await wait("document.querySelector('.dorsey-map-note')?.textContent.includes('Selección guardada')");
  await pass('08_personal_map_reuses_real_Explorer_without_organization_or_demo_APIs');
  await session('owner'); await clickText('Abrir entorno'); await wait(active());
  await choose('Qué necesitas hacer', 'manage-projects');
  await wait("document.querySelector('input[placeholder=\"Nombre del proyecto\"]')");
  await wait("document.body.innerText.includes('Proyecto de ensayo Quibdó')");
  await fill('input[placeholder="Nombre del proyecto"]', 'Borrador de proyecto de ensayo');
  await clickText('Suspender entorno'); await wait("document.querySelector('[data-dorsey-state]')?.dataset.dorseyState==='SUSPENDIDO'");
  await clickText('Recuperar entorno'); await wait("document.querySelector('input[placeholder=\"Nombre del proyecto\"]')?.value==='Borrador de proyecto de ensayo'");
  await choose('Qué necesitas hacer', 'manage-assets');
  await wait("document.querySelector('section[aria-label=\"Activos de BACKSTAGE\"]')");
  await clickText('Registrar activo general'); await fill('#general-asset-name', 'Borrador de activo de ensayo');
  await clickText('Suspender entorno'); await wait("document.querySelector('[data-dorsey-state]')?.dataset.dorseyState==='SUSPENDIDO'");
  await clickText('Recuperar entorno'); await wait("document.querySelector('#general-asset-name')?.value==='Borrador de activo de ensayo'");
  assert.equal(fixture.f.data().analysis_runs.length, 1);
  assert.equal((fixture.f.data().locations || []).length, 0);
  await pass('09_organization_project_and_asset_drafts_suspend_and_recover_without_creating_business_records');
  await choose('Contexto activo', 'project:' + fixture.projectId); await wait(active());
  await wait("document.querySelector('#dorsey-project-name')&&!document.querySelector('#dorsey-project-name').disabled");
  const originalProject = structuredClone(fixture.f.data().analysis_runs[0]);
  const originalName = originalProject.project_name;
  for (const name of ['Proyecto renombrado de ensayo', originalName]) {
    await fill('#dorsey-project-name', name); await clickText('Guardar nombre');
    await wait(`document.querySelector('.dorsey-project-card h3')?.textContent===${JSON.stringify(name)}&&document.querySelector('.dorsey-project-card [role=status]')?.textContent.includes('quedó guardado')`);
    assert(await evaluate("Boolean(document.querySelector('#dorsey-project-name'))&&!document.querySelector('#dorsey-project-name').disabled&&document.querySelector('.dorsey-project-card')?.textContent.includes('Estado: Pendiente')"), 'Partial PATCH response must retain the editable form, permissions and status');
    assert.equal(fixture.f.data().analysis_runs[0].project_name, name, 'The native canonical record must confirm each rename');
  }
  assert.deepEqual(fixture.f.data().analysis_runs[0].metadata, originalProject.metadata);
  assert.equal(fixture.f.data().analysis_runs.length, 1);
  await audit('canonical_project_after_two_renames');
  await pass('09a_owner_explicit_update_grant_saves_same_canonical_project_twice_without_losing_form_status_or_metadata');
  await session('professional'); await choose('Contexto activo', 'project:' + fixture.projectId); await wait(active());
  await wait(`document.body.innerText.includes('Proyecto de ensayo Quibdó')`);
  assert.equal(await evaluate("Boolean(document.querySelector('#dorsey-project-name'))"), false, 'Professional read-only grant must not acquire owner update controls');
  await wait("(()=>{const pair=document.querySelector('.explorer-map')?.dataset.mapCenter?.split(',').map(Number);return pair&&Math.abs(pair[0]+76.658)<.03&&Math.abs(pair[1]-5.694)<.03;})()", 30);
  assert.equal(fixture.f.data().analysis_runs.length, 1);
  assert(!fixture.f.data().identity_memberships.some(row => row.user_id === fixture.accounts.professional.user.user_id && row.organization_id === fixture.accounts.owner.user.organization_id));
  await capture('dorsey-project-desktop', 1440, 1000, true);
  await capture('dorsey-project-tablet-768', 768, 960, true);
  await capture('dorsey-project-mobile-390', 390, 700, true);
  await capture('dorsey-project-mobile-320', 320, 568, true);
  await pass('10_external_professional_sees_only_same_canonical_project_through_explicit_read_grant');
  await fixture.authorization.revokeGrant(fixture.actor(fixture.accounts.owner), { kind: 'project', id: String(fixture.projectId) }, fixture.grant.data.grant_id, fixture.grant.data.revision);
  await evaluate("window.dispatchEvent(new Event('focus'));true");
  await wait("!document.body.innerText.includes('Proyecto de ensayo Quibdó')", 30);
  await pass('11_grant_revocation_rejects_recovery_and_removes_project_data_on_revalidation');
  await session('person');
  await call('Page.navigate', { url: origin + '/dashboard?page=organization-settings#invitation=' + fixture.invitation.token });
  await wait("document.querySelector('[data-dorsey-state]')?.dataset.dorseyState==='PREPARADO'");
  assert.equal(fixture.f.data().identity_memberships.length, 2);
  await clickText('Abrir entorno');
  await wait("document.querySelector('form[aria-label=\"Aceptar invitación\"]')&&[...document.querySelectorAll('button')].some(n=>n.textContent.trim()==='Aceptar invitación'&&!n.disabled)");
  assert.equal(await evaluate('location.hash'), '');
  assert.equal(await evaluate(`JSON.stringify(localStorage).includes(${JSON.stringify(fixture.invitation.token)})||JSON.stringify(sessionStorage).includes(${JSON.stringify(fixture.invitation.token)})`), false);
  await clickText('Aceptar invitación');
  await wait("document.querySelector('[data-dorsey-context]')?.dataset.dorseyContext==='organization'");
  const accepted = fixture.f.data().identity_memberships.find(row => row.user_id === fixture.accounts.person.user.user_id && row.organization_id === fixture.accounts.owner.user.organization_id);
  assert.equal(accepted?.role, 'viewer');
  assert.equal(fixture.f.data().identity_users.length, 3);
  assert.equal(fixture.f.data().identity_memberships.length, 3);
  await pass('12_personal_identity_accepts_native_invitation_without_duplicate_account_or_organization_admin_rights');
  assert.deepEqual(errors, []);
  report.status = 'passed'; report.manifests_composed_by_real_server = resolutions.length;
  report.component_decisions = resolutions.map(value => ({ context: value.manifest.context.kind, status: value.manifest.status, selected: value.manifest.selected, materialized: value.manifest.load_plan.materialized }));
  const latencies = requests.map(row => row.duration_ms).sort((a, b) => a - b); report.local_API_timing = { requests: latencies.length, p50_ms: latencies[Math.floor(latencies.length * .5)], p95_ms: latencies[Math.floor(latencies.length * .95)], production_load_test: false };
  report.final_business_records = { canonical_projects: fixture.f.data().analysis_runs.length, memberships: fixture.f.data().identity_memberships.length };
  report.completed_at = new Date().toISOString(); await save();
} catch (error) {
  report.status = 'failed'; report.failure = { name: error.name, message: String(error.message).slice(0, 800) }; report.completed_at = new Date().toISOString(); await save();
  if (call && !closing) try { const capture = await call('Page.captureScreenshot', { format: 'png', fromSurface: true }); if (capture.data) await fs.writeFile(path.join(directory, 'dorsey-failure.png'), Buffer.from(capture.data, 'base64')); } catch {}
  console.error(JSON.stringify({ status: 'failed', completed_checks: checks.length, failure: report.failure })); process.exitCode = 1;
} finally {
  if (call && !closing) try { await call('Browser.close'); } catch {}
  closing = true; socket?.close(); if (child?.exitCode === null) child.kill();
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  const resolved = path.resolve(profile); if (path.dirname(resolved) === path.resolve(os.tmpdir()) && path.basename(resolved).startsWith('backstage-dorsey-e2e-')) await fs.rm(resolved, { recursive: true, force: true }).catch(() => {});
}
