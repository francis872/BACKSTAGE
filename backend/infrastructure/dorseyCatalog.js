// Server-owned registrations. These IDs map to existing BACKSTAGE components
// and services, never to executable text or caller-provided URLs.
const VERSION = 'dorsey-catalog-1';
const COMPONENTS = Object.freeze({
  account: { version: '1', page: 'profile', label: 'Cuenta', source: 'frontend/src/pages/Account.jsx' },
  feed: { version: '1', page: 'feed', label: 'Feed', source: 'frontend/src/pages/Feed.jsx' },
  explorer: { version: '1', page: 'territorial-explorer', label: 'Explorador Territorial', source: 'frontend/src/components/ExplorerWorkspace.jsx' },
  projects: { version: '1', page: 'portfolio-projects', label: 'Proyectos', source: 'frontend/src/pages/RetailZones.jsx' },
  assets: { version: '1', page: 'portfolio-assets', label: 'Activos', source: 'frontend/src/pages/AssetsWorkspace.jsx' },
  comparison: { version: '1', page: 'portfolio-comparator', label: 'Comparación', source: 'frontend/src/pages/AdvancedComparator.jsx' },
  organization: { version: '1', page: 'organization-settings', label: 'Organización', source: 'frontend/src/App.jsx' },
});
const service = (operations, input, output, sideEffects = operations.every(action=>action==='read')?'read-only':'explicit-command-only') => ({ version: '1', operations, input, output, sideEffects, effects: Object.fromEntries(operations.map(action=>[action,action==='read'?'read-only':action==='analyze'?'compute-on-explicit-command':'business-write-on-explicit-command'])) });
const SERVICES = Object.freeze({
  'identity.profile': service(['read', 'update'], 'identity-profile-1', 'identity-profile-1'),
  'feed.entries': service(['read', 'create', 'publish'], 'feed-1', 'feed-1'),
  'map.context': service(['read'], 'territorial-context-1', 'territorial-context-1'),
  'projects.records': service(['read', 'create', 'update'], 'analysis-run-1', 'analysis-run-1'),
  'assets.records': service(['read', 'create', 'update'], 'asset-1', 'asset-1'),
  'comparison.studies': service(['read', 'create', 'analyze'], 'territorial-study-1', 'territorial-study-1', 'compute-on-explicit-command'),
  'organization.members': service(['read', 'manage'], 'organization-1', 'membership-1'),
});
// Named DTO contracts bind a service registration to finite known schemas.
// They are registry identifiers, never caller-provided query text or URLs.
const CONTRACTS = Object.freeze(Object.fromEntries(Object.entries({
  'identity-profile-1':'backend/domain/identity.dto.js',
  'feed-1':'backend/services/collaboration.service.js',
  'territorial-context-1':'backend/services/territoryResolver.service.js',
  'analysis-run-1':'backend/services/analysis.service.js',
  'asset-1':'backend/services/assets.service.js',
  'territorial-study-1':'shared/territorialStudy.mjs',
  'organization-1':'backend/services/mongoIdentity.service.js',
  'membership-1':'backend/domain/identity.dto.js',
}).map(([id,validation_source])=>[id,Object.freeze({id,version:'1',format:'native-validated-json-dto-adapter',validation_source})])));
const RESOURCE_KEYS = Object.freeze(['self', 'feed', 'map', 'projects', 'assets', 'comparison', 'organization']);
const operation = (resourceKey, action, serviceId, label) => ({ resourceKey, action, serviceId, ...(label ? { label } : {}) });
function variant(id, component, resourceKey, serviceId, tasks, coverage, costs, optional = [], contexts = ['personal', 'project', 'organization']) {
  return { id, version: '1', implemented: true, availability: 'existing_component_and_service', purpose: COMPONENTS[component].label, tasks, contexts, component,
    services: [{ id: serviceId, version: '1' }], minimum: [operation(resourceKey, 'read', serviceId)], optional,
    compositionDepends: ['projects','assets','comparison'].includes(component)?['explorer.read']:[], runtimeDepends: ['projects','assets','comparison'].includes(component)?['explorer.read']:[], optionalDepends: [], incompatible: [], coverage, costs,
    preload: { allowed: true, kind: 'static', costs: { network_kb: Math.min(costs.network_kb, 40), memory_mb: 2, compute_ms: 1, visual: 0 } },
    persistence: { fields: ['filters', 'selection', 'map_camera', 'preferences'], drafts: 'local-until-explicit-save', invalidation: 'policy-or-context-version' },
    data: { required: false, onMissing: 'empty', onStale: 'show-date-and-limitations' } };
}
const CATALOG = Object.freeze({ version: VERSION, baseline: ['account.read'], variants: [
  variant('account.read', 'account', 'self', 'identity.profile', ['profile', 'professional-work'], { basic: 1, profile: 1 }, { network_kb: 40, memory_mb: 5, compute_ms: 4, visual: 2 }, [operation('self', 'update', 'identity.profile', 'Editar mi perfil')]),
  variant('feed.read', 'feed', 'feed', 'feed.entries', ['read-feed', 'find-professionals', 'offer-services', 'build-home'], { feed: 1 }, { network_kb: 120, memory_mb: 18, compute_ms: 12, visual: 4 }, [operation('feed', 'create', 'feed.entries', 'Crear publicación'), operation('feed', 'publish', 'feed.entries', 'Publicar')]),
  variant('explorer.read', 'explorer', 'map', 'map.context', ['explore', 'build-home', 'manage-assets'], { map: 1 }, { network_kb: 800, memory_mb: 100, compute_ms: 25, visual: 5 }),
  variant('projects.read', 'projects', 'projects', 'projects.records', ['manage-projects', 'build-home', 'professional-work'], { projects: 1 }, { network_kb: 100, memory_mb: 20, compute_ms: 10, visual: 4 }, [operation('projects', 'create', 'projects.records', 'Crear proyecto'), operation('projects', 'update', 'projects.records', 'Editar proyecto')], ['project', 'organization']),
  variant('assets.read', 'assets', 'assets', 'assets.records', ['manage-assets', 'manage-projects'], { assets: 1 }, { network_kb: 120, memory_mb: 22, compute_ms: 14, visual: 4 }, [operation('assets', 'create', 'assets.records', 'Registrar activo'), operation('assets', 'update', 'assets.records', 'Editar activo')], ['organization']),
  variant('comparison.read', 'comparison', 'comparison', 'comparison.studies', ['compare', 'manage-assets'], { comparison: 1 }, { network_kb: 200, memory_mb: 28, compute_ms: 30, visual: 5 }, [operation('comparison', 'create', 'comparison.studies', 'Guardar estudio'), operation('comparison', 'analyze', 'comparison.studies', 'Calcular comparación')], ['organization']),
  variant('organization.read', 'organization', 'organization', 'organization.members', ['manage-organization', 'manage-projects'], { organization: 1 }, { network_kb: 75, memory_mb: 16, compute_ms: 8, visual: 4 }, [operation('organization', 'manage', 'organization.members', 'Administrar organización')], ['organization']),
] });
const TASKS = Object.freeze({
  'read-feed': { id: 'read-feed', label: 'Leer y compartir', requirements: [{ key: 'feed', min: 1 }], entry: 'feed.read' },
  'find-professionals': { id: 'find-professionals', label: 'Buscar apoyo profesional', requirements: [{ key: 'feed', min: 1 }], entry: 'feed.read', limitations: ['El Feed permite explorar publicaciones autorizadas. No existe todavía un buscador de profesionales con credenciales verificadas ni contratación automática.'] },
  'offer-services': { id: 'offer-services', label: 'Ofrecer mis servicios', requirements: [{ key: 'profile', min: 1 }, { key: 'feed', min: 1 }], entry: 'feed.read', limitations: ['El perfil es una declaración. No acredita habilitación profesional ni crea encargos.'] },
  'professional-work': { id: 'professional-work', label: 'Trabajar en un encargo', requirements: [{ key: 'projects', min: 1 }], entry: 'projects.read' },
  'build-home': { id: 'build-home', label: 'Preparar un proyecto de vivienda', requirements: [{ key: 'map', min: 1 }, { key: 'projects', min: 1 }], entry: 'explorer.read', limitations: ['Abrir este entorno no crea proyectos ni solicita avalúos.'] },
  explore: { id: 'explore', label: 'Explorar el territorio', requirements: [{ key: 'map', min: 1 }], entry: 'explorer.read' },
  profile: { id: 'profile', label: 'Revisar mi cuenta', requirements: [{ key: 'profile', min: 1 }], entry: 'account.read' },
  'manage-projects': { id: 'manage-projects', label: 'Trabajar con proyectos', requirements: [{ key: 'projects', min: 1 }], entry: 'projects.read' },
  'manage-assets': { id: 'manage-assets', label: 'Gestionar activos', requirements: [{ key: 'assets', min: 1 }, { key: 'map', min: 1 }], entry: 'assets.read' },
  compare: { id: 'compare', label: 'Comparar ubicaciones', requirements: [{ key: 'comparison', min: 1 }], entry: 'comparison.read' },
  'manage-organization': { id: 'manage-organization', label: 'Gestionar mi organización', requirements: [{ key: 'organization', min: 1 }], entry: 'organization.read' },
});
const UNAVAILABLE = Object.freeze([
  { id: 'professional-verification', reason: 'No hay una fuente de credenciales profesionales configurada y verificada.' },
  { id: 'professional-appraisal', reason: 'DORSEY no emite avalúos profesionales ni acredita responsables.' },
  { id: 'automatic-hiring', reason: 'La contratación profesional no está implementada.' },
  { id: 'external-project-comparison', reason: 'El comparador organizacional no ofrece todavía un contrato de estudios limitado a un único proyecto externo.' },
]);
function getTask(id) { if(!Object.hasOwn(TASKS,id))return null;return structuredClone(TASKS[id]); }
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value))Object.freeze(value);if(value&&typeof value==='object')for(const child of Object.values(value))if(child&&typeof child==='object'&&!Object.isFrozen(child))freeze(child);return value;}
freeze(CATALOG);freeze(COMPONENTS);freeze(SERVICES);freeze(TASKS);freeze(UNAVAILABLE);
module.exports = { VERSION, CATALOG, COMPONENTS, SERVICES, CONTRACTS, RESOURCE_KEYS, TASKS, UNAVAILABLE, getTask };
