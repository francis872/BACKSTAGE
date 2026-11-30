const express = require('express');
const { authenticate } = require('../auth');
const wrap = require('../utils/asyncHandler');
const { createDorseyWorldService } = require('../services/dorseyWorld.service');
const { object } = require('../domain/dorseyState');
const ApiError = require('../utils/ApiError');
const { geocoderFailure, publicGeocoderFailure } = require('../utils/geocoderFailure');
function createDorseyRouter({ service, geographyService } = {}) {
  const router = express.Router();
  const worlds = service || createDorseyWorldService();
  router.use(authenticate, (req, res, next) => { res.set('Cache-Control', 'no-store'); res.vary('Authorization'); next(); });
  const answer = fn => wrap(async (req, res) => res.json(await fn(req)));
  router.get('/catalog', answer(req => worlds.publicCatalog(req.user)));
  router.get('/contexts', answer(req => worlds.authorization.listContexts(req.user)));
  router.get('/preferences', answer(req => worlds.getPreferences(req.user)));
  router.put('/preferences', answer(req => worlds.savePreferences(req.user, req.body)));
  router.post('/resolve', answer(req => worlds.resolve(req.user, req.body)));
  router.post('/availability', answer(req => worlds.resolve(req.user, req.body)));
  router.post('/prepare', answer(req => worlds.prepare(req.user, req.body)));
  for (const operation of ['capabilities', 'geocode', 'autocomplete']) router.post('/geography/' + operation, answer(async req => {
    object(req.body, ['context', 'query']);
    const query = req.body.query === undefined ? {} : req.body.query;
    object(query, operation === 'capabilities' ? [] : ['q', 'limit', 'countryBias', 'regionBias', 'viewbox', 'bounded']);
    const access = await worlds.authorization.requireAccess(req.user, req.body.context, 'read', { kind: 'map', id: 'base' });
    const key = 'user:' + access.actor.user_id + ':' + access.context.kind + ':' + access.context.id;
    try { return await (geographyService || require('../services/geography.service')).publicSearch(key, operation, query); }
    catch (error) {
      const diagnostic = publicGeocoderFailure(error);
      if (diagnostic) throw geocoderFailure(diagnostic.code);
      if (error instanceof ApiError && [400, 413, 429].includes(error.statusCode)) throw error;
      throw geocoderFailure('GEOCODER_UNAVAILABLE');
    }
  }));
  router.post('/activate', answer(req => worlds.activate(req.user, req.body)));
  router.get('/worlds/:id', answer(req => worlds.getWorld(req.user, req.params.id)));
  router.patch('/worlds/:id/state', answer(req => worlds.save(req.user, req.params.id, req.body)));
  router.post('/worlds/:id/suspend', answer(req => worlds.suspend(req.user, req.params.id, req.body)));
  router.post('/worlds/:id/recover', answer(req => worlds.recover(req.user, req.params.id, req.body)));
  router.get('/projects/:id', answer(req => worlds.project(req.user, req.params.id)));
  router.patch('/projects/:id', answer(req => worlds.updateProject(req.user, req.params.id, req.body)));
  router.get('/projects/:id/grants', answer(req => worlds.authorization.listGrants(req.user, { kind: 'project', id: req.params.id }, req.params.id)));
  router.post('/projects/:id/grants', answer(req => worlds.authorization.grant(req.user, { kind: 'project', id: req.params.id }, req.params.id, req.body)));
  router.delete('/grants/:id', answer(req => { object(req.body, ['context', 'revision']); return worlds.authorization.revokeGrant(req.user, req.body.context, req.params.id, req.body.revision); }));
  router.post('/measure', answer(async req => {
    object(req.body, ['context', 'geometry']);
    await worlds.authorization.requireAccess(req.user, req.body.context, 'read', { kind: 'map', id: 'base' });
    const { geometry } = require('../domain/geometry');
    const validated = geometry(req.body.geometry);
    if (Buffer.byteLength(JSON.stringify(validated)) > 16000) throw new (require('../utils/ApiError'))(413, 'La selección es demasiado grande.');
    return { ...require('../spatial/geometryTools').measureGeometry(validated), source: { kind: 'DERIVADO', method: 'existing geometryTools WGS84', limitation: 'Medición exploratoria, sin acreditación topográfica.' } };
  }));
  return router;
}
module.exports = { createDorseyRouter };
