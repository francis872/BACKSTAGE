const wrap = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { validateSessionIn } = require('../services/accountSecurity.service');
const { technicalPermissions, TECHNICAL_DIAGNOSTICS } = require('../domain/authorizationPolicy');

// Technical grants belong to the global identity, never to an organization role or JWT claim.
function requireTechnicalPermission(permission = TECHNICAL_DIAGNOSTICS, infrastructure) {
  if (permission !== TECHNICAL_DIAGNOSTICS) throw new Error('Permiso técnico desconocido.');
  return wrap(async (req, res, next) => {
    if (!req.user) throw new ApiError(401, 'Inicia sesión para continuar.');
    const db = await (infrastructure || require('../infrastructure/platformMongo')).getMongoDatabase();
    const current = await validateSessionIn(db, req.user);
    if (!technicalPermissions(current).includes(permission)) throw new ApiError(403, 'Se requiere autorización técnica de BACKSTAGE.');
    next();
  });
}
module.exports = { requireTechnicalPermission };
