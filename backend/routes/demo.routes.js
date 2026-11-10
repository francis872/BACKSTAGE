const express = require('express');
const ApiError = require('../utils/ApiError');
const wrap = require('../utils/asyncHandler');
const { createDemoSessionService } = require('../services/demoSession.service');
const { measureGeometry } = require('../spatial/geometryTools');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

function object(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !fields.includes(key))) throw new ApiError(400, 'La solicitud contiene campos no admitidos en la demostración.');
  return value;
}
function createDemoRouter({ sessions, geodata, analysis, searchProvider, env = process.env, now = Date.now } = {}) {
  const router = express.Router();
  let sessionService = sessions, geoService = geodata, analysisService = analysis;
  let searchService = searchProvider;
  const session = () => sessionService ||= createDemoSessionService({ env, now });
  const geography = () => geoService ||= require('../services/demoGeodata.service').createDemoGeodataService();
  const calculator = () => analysisService ||= require('../services/demoAnalysis.service').createDemoAnalysisService({ geodata: geography(), now });
  const search = () => searchService ||= require('../services/demoSearch.service').createDemoSearchService({ geodata: geography(), env, now });
  const token = req => req.get('X-Backstage-Demo-Session');
  const gate = wrap(async (req, res, next) => {
    await session().read(token(req)); next();
  });
  router.use((req, res, next) => {
    // /demo is a SPA location; /api/demo is not an alternative identity API.
    if (req.method === 'GET' && req.path === '/') return next('router');
    res.set('Cache-Control', 'no-store'); res.vary('X-Backstage-Demo-Session');
    if (env.BACKSTAGE_DEMO_ENABLED !== 'true') return res.status(404).json({ error: 'La demostración no está habilitada.', code: 'DEMO_DISABLED' });
    // A demo capability never substitutes an account bearer or organization.
    if (req.get('Authorization') || req.get('X-Organization-Id') || ['session_token','token','organization_id','user_id'].some(key => Object.hasOwn(req.query, key))) return res.status(400).json({ error: 'Usa únicamente la sesión temporal de demostración.', code: 'DEMO_SCOPE_ONLY' });
    const origin = req.get('Origin');
    if (origin) {
      const configured = (env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map(value => value.trim()).filter(value => value && value !== '*');
      let same = false;
      try { const url = new URL(origin); same = ['http:', 'https:'].includes(url.protocol) && url.host === req.get('host'); } catch {}
      if (!same && !configured.includes(origin)) return res.status(403).json({ error: 'El origen de esta solicitud no está autorizado.', code: 'DEMO_ORIGIN_DENIED' });
    }
    if (!['GET','HEAD'].includes(req.method) && !req.is('application/json')) return res.status(415).json({ error: 'La demostración requiere solicitudes JSON.', code: 'DEMO_JSON_REQUIRED' });
    next();
  });
  router.use(express.json({ limit: '32kb' }));
  router.use((req, res, next) => {
    if (req.body && Buffer.byteLength(JSON.stringify(req.body)) > 32000) return res.status(413).json({ error: 'La solicitud excede el límite de la demostración.', code: 'DEMO_PAYLOAD_LIMIT' });
    next();
  });
  router.get('/catalog', wrap(async (req, res) => res.json(await geography().catalog())));
  router.post('/session', wrap(async (req, res) => { object(req.body, []); res.status(201).json(await session().create(req.ip || 'local')); }));
  router.get('/session', gate, wrap(async (req, res) => res.json(await session().read(token(req), { limited: false }))));
  router.get('/scenario', gate, wrap(async (req, res) => res.json(await session().read(token(req), { limited: false }))));
  router.put('/scenario', gate, wrap(async (req, res) => res.json(await session().save(token(req), req.body))));
  router.post('/reset', gate, wrap(async (req, res) => { object(req.body, []); res.json(await session().reset(token(req))); }));
  router.get('/layers/:id', gate, wrap(async (req, res) => {
    if (!/^[a-z0-9_-]{1,80}$/.test(req.params.id)) throw new ApiError(400, 'La capa solicitada no es válida.');
    object(req.query, ['bbox','limit']);
    const options = {};
    if (req.query.bbox !== undefined) { options.bbox = String(req.query.bbox).split(',').map(Number); if (options.bbox.length !== 4 || !options.bbox.every(Number.isFinite) || options.bbox[0] >= options.bbox[2] || options.bbox[1] >= options.bbox[3]) throw new ApiError(400, 'La extensión de consulta no es válida.'); }
    if (req.query.limit !== undefined) { options.limit = Number(req.query.limit); if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 500) throw new ApiError(400, 'La consulta admite entre 1 y 500 elementos.'); }
    res.json(await geography().layer(req.params.id, options));
  }));
  router.get('/search', gate, wrap(async (req, res) => {
    object(req.query, ['q']);
    if (typeof req.query.q !== 'string' || req.query.q.trim().length < 2 || req.query.q.length > 120) throw new ApiError(400, 'Escribe entre 2 y 120 caracteres para buscar.');
    await session().permit(token(req), 'search');
    res.json(await search().search({ q: req.query.q.trim() }));
  }));
  router.post('/context', gate, wrap(async (req, res) => {
    object(req.body, ['geometry','radius_m']); await session().permit(token(req), 'context');
    res.json(await geography().context(req.body));
  }));
  router.post('/analyze', gate, wrap(async (req, res) => {
    object(req.body, ['scenario']); await session().permit(token(req), 'analysis');
    res.json(await calculator().analyze(req.body.scenario));
  }));
  router.post('/measure', gate, wrap(async (req, res) => {
    object(req.body, ['geometry']); await session().permit(token(req), 'measure');
    const { coordinate, studyGeometry } = await import(pathToFileURL(path.resolve(__dirname, '../../shared/territorialStudy.mjs')).href);
    const raw = req.body.geometry; let geometry;
    try {
      if (raw?.type === 'LineString') {
        if (!Array.isArray(raw.coordinates) || raw.coordinates.length < 2 || raw.coordinates.length > 121) throw Error();
        geometry = { type: 'LineString', coordinates: raw.coordinates.map(coordinate) };
      } else geometry = studyGeometry(raw);
      res.json({ ...measureGeometry(geometry), source: { kind: 'DERIVADO', method: 'existing geometryTools spherical WGS84', limitations: ['Medición exploratoria; no reemplaza un levantamiento topográfico.'] } });
    } catch { throw new ApiError(400, 'La geometría de medición no es válida. Usa WGS84 y hasta 120 vértices.'); }
  }));
  router.use((req, res) => res.status(404).json({ error: 'Esta operación no está disponible en la demostración.', code: 'DEMO_OPERATION_NOT_FOUND' }));
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof ApiError && [400,401,403,404,409,410,413,415,422,429,503].includes(error.statusCode)) return res.status(error.statusCode).json({ error: error.message, code: 'DEMO_REQUEST_REJECTED' });
    if (error?.type === 'entity.too.large') return res.status(413).json({ error: 'La solicitud excede el límite de la demostración.', code: 'DEMO_PAYLOAD_LIMIT' });
    if (error instanceof SyntaxError && error.status === 400) return res.status(400).json({ error: 'El contenido JSON de la solicitud no es válido.', code: 'DEMO_INVALID_JSON' });
    res.status(503).json({ error: 'No pudimos completar la demostración. Intenta nuevamente.', code: 'DEMO_UNAVAILABLE' });
  });
  return router;
}
module.exports = { createDemoRouter };
