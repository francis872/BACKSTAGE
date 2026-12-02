import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../package.json', import.meta.url));
const { build } = require('esbuild'), React = require('react'), { renderToString } = require('react-dom/server'), Module = require('node:module');
const filename = fileURLToPath(new URL('../dorsey-accessibility-render-check.cjs', import.meta.url));
const built = await build({ entryPoints: [fileURLToPath(new URL('../src/pages/RetailZones.jsx', import.meta.url))], bundle: true, platform: 'node', format: 'cjs', write: false, jsx: 'automatic', external: ['react', 'react-dom'], logLevel: 'silent' });
const compiled = new Module(filename); compiled.filename = filename; compiled.paths = require.resolve.paths('react'); compiled._compile(built.outputFiles[0].text, filename);
const render = (Component, props) => renderToString(React.createElement(Component, props));
async function componentModule(relative, outputName) {
  const output = fileURLToPath(new URL('../' + outputName + '.cjs', import.meta.url));
  const bundle = await build({ entryPoints: [fileURLToPath(new URL(relative, import.meta.url))], bundle: true, platform: 'node', format: 'cjs', write: false, jsx: 'automatic', external: ['react', 'react-dom'], logLevel: 'silent' });
  const module = new Module(output); module.filename = output; module.paths = require.resolve.paths('react'); module._compile(bundle.outputFiles[0].text, output);
  return module.exports;
}
const security = await componentModule('../src/components/AccountSecurityPanel.jsx', 'dorsey-security-render-check');
const mfa = await componentModule('../src/components/IdentityMfaPanel.jsx', 'dorsey-mfa-render-check');
const text = value => value.replace(/<[^>]*>/g, '').trim();
const attribute = (tag, name) => new RegExp('\\b' + name + '="([^"]*)"').exec(tag)?.[1] || '';

test('the project and retail-zone forms expose persistent associated names for every field in their real rendered markup', () => {
  const html = render(compiled.exports.default, { canManageProjects: true, canDeleteZones: true });
  const labels = [...html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/g)].filter(match => text(match[2])).map(match => attribute(match[1], 'for'));
  const controls = [...html.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)].map(match => match[0]);
  assert(controls.length >= 12, 'Both native forms must actually be rendered');
  const ids = controls.map(tag => attribute(tag, 'id')).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, 'Field identifiers must be unique');
  for (const tag of controls) assert(attribute(tag, 'aria-label') || labels.includes(attribute(tag, 'id')) && attribute(tag, 'id'), 'A real project/zone field lacks an associated label: ' + tag.match(/^<\w+/)[0]);
});

test('the native zone view is read-only without editing authority and does not offer a creation form', () => {
  const html = render(compiled.exports.default, { canManageProjects: false, canDeleteZones: false });
  assert(html.includes('Tu acceso a las zonas es de consulta.'));
  assert(!html.includes('name="population_density"'));
  assert(!html.includes('Crear nueva zona retail'));
});

test('real zone action components distinguish viewer, analyst and admin instead of offering rejected actions', () => {
  const Action = compiled.exports.RetailZoneActions, zone = { retail_zone_id: 5 };
  assert.equal(render(Action, { zone }), '');
  const analyst = render(Action, { zone, canEdit: true, canDelete: false });
  assert(analyst.includes('Editar')); assert(!analyst.includes('Eliminar'));
  const admin = render(Action, { zone, canEdit: true, canDelete: true });
  assert(admin.includes('Editar')); assert(admin.includes('Eliminar'));
});

test('the actual sessions reader rejects failed or incomplete responses instead of presenting an empty successful result', async () => {
  const controller = new AbortController(), calls = [];
  const reply = { data: [], legacy_sessions_may_exist: true };
  assert.deepEqual(await security.readAccountSessions(async (path, options) => { calls.push({ path, signal: options.signal }); return Response.json(reply); }, controller.signal), reply);
  assert.deepEqual(calls, [{ path: '/auth/sessions', signal: controller.signal }]);
  await assert.rejects(security.readAccountSessions(async () => Response.json({ error: 'Controlled sessions outage' }, { status: 503 })), { message: 'Controlled sessions outage' });
  await assert.rejects(security.readAccountSessions(async () => Response.json({})), /no pudo confirmar la lista/);
});

test('the actual MFA reader preserves false and unavailable states and rejects an unknown or failed protection result', async () => {
  const controller = new AbortController(), calls = [], reply = { enabled: false, available: false, recovery_codes_remaining: 0 };
  assert.deepEqual(await mfa.readMfaStatus(async (path, options) => { calls.push({ path, signal: options.signal }); return Response.json(reply); }, controller.signal), reply);
  assert.deepEqual(calls, [{ path: '/auth/mfa/status', signal: controller.signal }]);
  await assert.rejects(mfa.readMfaStatus(async () => Response.json({ error: 'Controlled MFA outage' }, { status: 503 })), { message: 'Controlled MFA outage' });
  await assert.rejects(mfa.readMfaStatus(async () => Response.json({ enabled: false })), /no pudo confirmar la protección/);
});

test('account readers propagate cancellation to the owner rather than rewriting it as successful data', async () => {
  for (const reader of [security.readAccountSessions, mfa.readMfaStatus]) for (const reason of [new DOMException('Controlled cancellation', 'AbortError'), Object.assign(new Error('Controlled old context'), { code: 'DORSEY_CONTEXT_CHANGED' }), Object.assign(new Error('Controlled old session'), { code: 'SESSION_CONTEXT_CHANGED' })]) {
    await assert.rejects(reader(async () => { throw reason; }), error => error === reason);
  }
});
