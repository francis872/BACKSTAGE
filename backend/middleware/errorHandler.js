const ApiError = require('../utils/ApiError');
const { logFailure } = require('../infrastructure/safeLogger');

// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  const proposed=err?.statusCode;
  const status=Number.isInteger(proposed)&&proposed>=400&&proposed<=599?proposed:500;
  const message=status>=500?'Error interno del servidor.':err instanceof ApiError?err.message:status===413?'La solicitud supera el tamaño permitido.':'No pudimos leer la solicitud. Revisa los datos enviados.';

  if (status >= 500) {
    logFailure('api.request.failed',err,{requestId:req.requestId});
  }

  res.status(status).json({ error: message, request_id: req.requestId || null });
};
