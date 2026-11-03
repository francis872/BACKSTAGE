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

  const codes={400:'INVALID_REQUEST',401:'UNAUTHENTICATED',403:'FORBIDDEN',404:'NOT_FOUND',409:'CONFLICT',410:'GONE',413:'PAYLOAD_TOO_LARGE',422:'UNPROCESSABLE_INPUT',429:'RATE_LIMITED',500:'INTERNAL_ERROR',502:'UPSTREAM_ERROR',503:'SERVICE_UNAVAILABLE',504:'UPSTREAM_TIMEOUT'};
  res.status(status).json({ error: message, code: codes[status] || 'REQUEST_FAILED', request_id: req.requestId || null });
};
