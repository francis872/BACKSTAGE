import { canonicalDorsey } from './dorseyScope.mjs';

// Code locations are compiled registrations. A manifest cannot supply a URL,
// import path, query, function or a replacement implementation.
export const DORSEY_COMPONENTS = Object.freeze({
  account: Object.freeze({ id: 'account', version: '1', page: 'profile', label: 'Cuenta', load: () => import('../pages/Account.jsx') }),
  feed: Object.freeze({ id: 'feed', version: '1', page: 'feed', label: 'Feed', load: () => import('../pages/Feed.jsx') }),
  explorer: Object.freeze({ id: 'explorer', version: '1', page: 'territorial-explorer', label: 'Explorador Territorial', load: () => import('../components/ExplorerWorkspace.jsx') }),
  projects: Object.freeze({ id: 'projects', version: '1', page: 'portfolio-projects', label: 'Proyectos', load: () => import('../pages/RetailZones.jsx') }),
  assets: Object.freeze({ id: 'assets', version: '1', page: 'portfolio-assets', label: 'Activos', load: () => import('../pages/AssetsWorkspace.jsx') }),
  comparison: Object.freeze({ id: 'comparison', version: '1', page: 'portfolio-comparator', label: 'Comparación', load: () => import('../pages/AdvancedComparator.jsx') }),
  organization: Object.freeze({ id: 'organization', version: '1', page: 'organization-settings', label: 'Organización', load: () => import('../App.jsx') }),
});
const serviceFor = Object.freeze({ account: 'identity.profile', feed: 'feed.entries', explorer: 'map.context', projects: 'projects.records', assets: 'assets.records', comparison: 'comparison.studies', organization: 'organization.members' });
const resourceFor = Object.freeze({ account: 'self', feed: 'feed', explorer: 'map', projects: 'projects', assets: 'assets', comparison: 'comparison', organization: 'organization' });
const actionsFor = Object.freeze({ account: ['read', 'update'], feed: ['read', 'create', 'publish'], explorer: ['read'], projects: ['read', 'create', 'update'], assets: ['read', 'create', 'update'], comparison: ['read', 'create', 'analyze'], organization: ['read', 'manage'] });
const dimensions = ['network_kb', 'memory_mb', 'compute_ms', 'visual'];
const id = value => typeof value === 'string' && /^[a-z][a-z0-9.-]{0,79}$/.test(value);
const plain = value => value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const ids = value => Array.isArray(value) && value.length <= 128 && value.every(id) && new Set(value).size === value.length;
const numbers = value => plain(value) && Object.keys(value).length === 4 && dimensions.every(key => Number.isFinite(value[key]) && value[key] >= 0);
const fail = () => { const error = new Error('La composición recibida no corresponde a componentes registrados. Vuelve a consultar el entorno.'); error.code = 'DORSEY_MANIFEST_INVALID'; throw error; };
export function componentRegistration(value) { if (!Object.hasOwn(DORSEY_COMPONENTS, value)) fail(); return DORSEY_COMPONENTS[value]; }
export function loadDorseyComponent(value) { return componentRegistration(value).load(); }
export function validateDorseyManifest(manifest) {
  try {
    if (!plain(manifest) || manifest.schema_version !== 'dorsey-world-1' || !/^dorsey_[a-f0-9]{64}$/.test(manifest.world_id || '') || manifest.id !== manifest.world_id || !['ready', 'staged', 'infeasible'].includes(manifest.status)) fail();
    if (Object.keys(manifest).some(key => !['id', 'world_id', 'schema_version', 'identity', 'context', 'task', 'versions', 'status', 'navigation', 'components', 'selected', 'layout', 'load_plan', 'selection', 'fallback', 'recoverable', 'explanations', 'integrity'].includes(key))) fail();
    canonicalDorsey(manifest);
    const { context, navigation, load_plan: load, components, selection } = manifest;
    if (!plain(context) || !['personal', 'organization', 'project'].includes(context.kind) || !/^[1-9][0-9]*$/.test(String(context.id)) || !ids(manifest.selected) || !Array.isArray(components) || components.length > 128 || !plain(navigation) || !Array.isArray(navigation.items) || !plain(load)) fail();
    if (!ids(load.materialized) || !ids(load.visible) || !ids(load.deferred) || !Array.isArray(load.preload) || load.preload.length > 128 || !numbers(load.budgets) || !Number.isInteger(load.preload_concurrency) || load.preload_concurrency < 0 || load.preload_concurrency > 4 || load.preload_can_activate !== false || load.activation !== 'explicit_navigation_only') fail();
    const chosen = new Set(manifest.selected), materialized = new Set(load.materialized), visible = new Set(load.visible), entries = new Map();
    if ([...materialized].some(value => !chosen.has(value)) || [...visible].some(value => !materialized.has(value)) || load.deferred.some(value => !chosen.has(value) || materialized.has(value))) fail();
    for (const component of components) {
      if (!plain(component) || Object.keys(component).some(key => !['id', 'component', 'componentId', 'version', 'slot', 'service_refs', 'resource_refs', 'actions', 'dependencies', 'materialized', 'visible', 'persistence', 'data'].includes(key))) fail();
      const registration = componentRegistration(component.component);
      if (!id(component.id) || component.componentId !== component.component || component.version !== registration.version || !chosen.has(component.id) || entries.has(component.id) || component.materialized !== materialized.has(component.id) || component.visible !== visible.has(component.id) || !['primary', 'contextual'].includes(component.slot)) fail();
      if (!Array.isArray(component.service_refs) || component.service_refs.length !== 1 || component.service_refs.some(ref => !plain(ref) || ref.id !== serviceFor[component.component] || ref.version !== '1' || Object.keys(ref).some(key => !['id', 'version'].includes(key)))) fail();
      if (!Array.isArray(component.actions) || !component.actions.some(action => action.action === 'read') || new Set(component.actions.map(action => action.id)).size !== component.actions.length || component.actions.some(action => !plain(action) || Object.keys(action).some(key => !['id', 'resourceKey', 'action', 'service', 'allowed', 'label'].includes(key)) || action.allowed !== true || !actionsFor[component.component].includes(action.action) || action.service !== serviceFor[component.component] || action.resourceKey !== resourceFor[component.component] || action.id !== action.resourceKey + ':' + action.action || typeof action.label !== 'string' || action.label.length > 200)) fail();
      if (!plain(component.dependencies) || ['runtime', 'composition', 'optional'].some(key => !ids(component.dependencies[key])) || component.dependencies.runtime.some(dependency => !chosen.has(dependency) || materialized.has(component.id) && !materialized.has(dependency)) || component.dependencies.composition.some(dependency => !chosen.has(dependency))) fail();
      if (!Array.isArray(component.resource_refs) || component.resource_refs.length !== 1 || component.resource_refs.some(ref => !plain(ref) || Object.keys(ref).some(key => !['key', 'kind', 'id'].includes(key)) || ref.key !== resourceFor[component.component] || !['identity', 'feed', 'map', 'project', 'asset', 'comparison', 'organization', 'document'].includes(ref.kind) || typeof ref.id !== 'string' || !ref.id || ref.id.length > 100)) fail();
      entries.set(component.id, component);
    }
    if (navigation.entry !== null && (!entries.has(navigation.entry) || !materialized.has(navigation.entry))) fail();
    if (navigation.items.length !== entries.size || new Set(navigation.items.map(item => item.id)).size !== navigation.items.length) fail();
    for (const item of navigation.items) if (!entries.has(item.id) || item.variant !== item.id || item.component !== entries.get(item.id).component || item.page !== componentRegistration(item.component).page || typeof item.label !== 'string' || item.label.length > 200) fail();
    if (!plain(selection?.variables) || !plain(selection.eligibility)) fail();
    for (const [variant, bits] of Object.entries(selection.variables)) if (!id(variant) || !plain(bits) || ![bits.e, bits.x, bits.z].every(value => value === 0 || value === 1) || bits.z > bits.x || bits.x > bits.e || bits.x !== Number(chosen.has(variant)) || bits.z !== Number(materialized.has(variant)) || bits.e !== selection.eligibility[variant]) fail();
    for (const variant of chosen) if (selection.variables[variant]?.e !== 1) fail();
    const speculative = new Set();
    for (const item of load.preload) if (!plain(item) || !entries.has(item.id) || item.component !== entries.get(item.id).component || materialized.has(item.id) || speculative.has(item.id) || item.kind !== 'static' || !numbers(item.costs) || !Number.isFinite(item.priority) || item.priority_unit !== 'deterministic_score_not_probability' || !Array.isArray(item.business_operations) || item.business_operations.length) fail(); else speculative.add(item.id);
    if (!plain(load.usage) || ['materialized', 'preload', 'total'].some(key => !numbers(load.usage[key]))) fail();
    for (const key of dimensions) if (Math.abs(load.usage.total[key] - load.usage.materialized[key] - load.usage.preload[key]) > 1e-8 || load.usage.total[key] > load.budgets[key] + 1e-8) fail();
    if (manifest.status === 'infeasible' && manifest.fallback?.task_completed !== false) fail();
    if (manifest.integrity?.algorithm !== 'SHA-256' || manifest.integrity.sha256 !== manifest.world_id.slice(7)) fail();
    return manifest;
  } catch (error) { if (error?.code === 'DORSEY_MANIFEST_INVALID') throw error; fail(); }
}
export async function verifyDorseyManifest(manifest, cryptoImpl = globalThis.crypto) {
  validateDorseyManifest(manifest);
  if (!cryptoImpl?.subtle) fail();
  const { id: ignoredId, world_id: ignoredWorldId, integrity, ...body } = manifest;
  const bytes = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(canonicalDorsey(body)));
  const digest = [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('');
  if (digest !== integrity.sha256) fail();
  return manifest;
}
