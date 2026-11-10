const ApiError = require('../utils/ApiError');
const { createTerritoryResolver } = require('./territoryResolver.service');
const { CITY_BOUNDS } = require('../domain/demoGeodata.contract');

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
// The production fetch function owns one resolver/cache per mode. Test doubles
// use a distinct function object and never poison a real provider cache.
const sharedResolvers = new WeakMap();
const local = env => env.BACKSTAGE_DEMO_STORE === 'memory';
const inside = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) && point[0] >= CITY_BOUNDS[0] && point[0] <= CITY_BOUNDS[2] && point[1] >= CITY_BOUNDS[1] && point[1] <= CITY_BOUNDS[3];
function createDemoSearchService({ geodata, env = process.env, fetchImpl = globalThis.fetch, mongoInfrastructure, now = Date.now } = {}) {
  let geography = geodata;
  const catalog = () => geography ||= require('./demoGeodata.service').createDemoGeodataService();
  function resolver() {
    const isLocal = local(env);
    if (isLocal && (env.BACKSTAGE_DEMO_ENABLED !== 'true' || [env, process.env].some(value => value.VERCEL || value.VERCEL_ENV || value.NODE_ENV === 'production' || value.BACKSTAGE_RUNTIME_ENV === 'production'))) throw new ApiError(503, 'El buscador de una sola instancia solo está disponible en la demostración local.');
    let modes = sharedResolvers.get(fetchImpl);
    if (!modes) { modes = new Map(); sharedResolvers.set(fetchImpl, modes); }
    const mode = isLocal ? 'single-local-process' : 'shared-mongo-admission';
    // Injected Mongo adapters are isolated test/runtime dependencies; avoid
    // sharing their resolver with another adapter using the same fetch object.
    const key = mongoInfrastructure || mode;
    if (!modes.has(key)) modes.set(key, { pending: new Map(), resolver: createTerritoryResolver({ fetchImpl, baseUrl: NOMINATIM, userAgent: 'BACKSTAGE-Demo/1.0 explicit visitor searches (https://github.com/francis872/BACKSTAGE)', countryCodes: 'co', minIntervalMs: 1000, cacheMaxEntries: 200, mongoInfrastructure, localDemoSingleProcess: isLocal, runtimeEnvironment: env, fixedSearchScope: { countryCode: 'co', bbox: CITY_BOUNDS }, now }) });
    return modes.get(key);
  }
  async function search({ q } = {}) {
    if (typeof q !== 'string' || q.trim().length < 2 || q.length > 120) throw new ApiError(400, 'Escribe entre 2 y 120 caracteres para buscar.');
    const query = q.trim().replace(/\s+/g, ' ');
    const official = await catalog().search({ q: query, limit: 8 });
    if (official.results?.length) return official;
    const coordinates = query.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordinates) {
      const point = [Number(coordinates[1]), Number(coordinates[2])];
      if (!inside(point)) throw new ApiError(400, 'Usa longitud y latitud WGS84 dentro de la cobertura de Medellín.');
      return { results: [{ id: 'provided-coordinate:' + point.join(','), name: 'Coordenadas aportadas', displayName: 'Coordenadas aportadas en Medellín', coordinates: point, source: { provider: 'Visitante', classification: 'APORTADO', method: 'coordenadas escritas en orden longitud, latitud WGS84', fetched_at: new Date(now()).toISOString() }, classification: 'APORTADO' }], limitations: ['Esta coordenada fue aportada por el visitante; no verifica un inmueble ni una dirección.'] };
    }
    if (env.BACKSTAGE_DEMO_ADDRESS_PROVIDER === 'disabled') return { results: [], limitations: ['La búsqueda de direcciones está deshabilitada. Puedes buscar nombres del catálogo oficial o seleccionar una ubicación en el mapa.'] };
    if (env.BACKSTAGE_DEMO_ADDRESS_PROVIDER && env.BACKSTAGE_DEMO_ADDRESS_PROVIDER !== 'nominatim') throw new ApiError(503, 'El proveedor de direcciones de la demostración no está configurado.');
    const resource = resolver(), key = query.toLocaleLowerCase();
    if (!resource.pending.has(key)) {
      const request = resource.resolver.geocode(query, { countryBias: 'co', regionBias: 'Medellín, Antioquia', viewboxBias: CITY_BOUNDS, bounded: true, limit: 5 }).finally(() => resource.pending.delete(key));
      resource.pending.set(key, request);
    }
    const rows = (await resource.pending.get(key)).filter(row => inside(row.coordinates) && (!row.countryCode || row.countryCode.toLowerCase() === 'co'));
    const results = rows.map(row => ({ ...row, classification: 'DERIVADO', source: { provider: 'OpenStreetMap Nominatim', name: 'OpenStreetMap Nominatim', url: NOMINATIM, license: 'ODbL-1.0', attribution: '© OpenStreetMap contributors', classification: 'DERIVADO', fetched_at: row.provenance.fetchedAt, reference_period: null, coordinate_method: 'coincidencia del índice público de geocodificación, sin verificación catastral' }, validation: { address: 'provider_match_unverified', cadastral_plot: 'not_verified' } }));
    const numbered = /\d[^\n]*(?:#|-)\s*\d/.test(query);
    const requires = !results.length || results.length > 1 || numbered;
    const message = !results.length ? 'No se encontró una coincidencia suficiente. Añade barrio o intersección, o selecciona la ubicación en el mapa.' : numbered ? 'La coincidencia no verifica el número del predio. Confirma el punto en el mapa antes de analizar.' : 'Hay varias coincidencias. Elige y confirma la ubicación que buscabas.';
    return { results, ...(requires ? { clarification: { required: true, message, reason: !results.length ? 'no_match' : numbered ? 'address_number_unverified' : 'ambiguous_matches' } } : {}), limitations: ['Búsqueda explícita; no se envían consultas al escribir ni se ofrece autocompletado público.', 'OpenStreetMap puede carecer de direcciones o números. Un resultado no identifica ni certifica un predio.', ...(local(env) ? ['Coordinación y caché globales de una sola instancia local; no es una configuración para varios servidores.'] : ['La coordinación pública entre instancias depende del lease Mongo existente; si no está disponible, la consulta falla de forma cerrada.'])] };
  }
  return { search };
}
module.exports = { createDemoSearchService };
