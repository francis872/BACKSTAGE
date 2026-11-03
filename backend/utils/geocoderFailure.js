const ApiError = require('./ApiError');

// This catalog is the only source of public diagnostic text. Never copy a
// provider body, URL, token, response header or transport message to the client.
const MESSAGES = Object.freeze({
  GEOCODER_TOKEN_REJECTED: 'El proveedor de búsqueda rechazó la credencial configurada. Pide al administrador que la revise.',
  GEOCODER_ACCESS_DENIED: 'El proveedor de búsqueda no autoriza esta consulta. El administrador debe revisar la cuenta y sus restricciones de acceso.',
  GEOCODER_RATE_LIMITED: 'El proveedor de búsqueda está limitando las consultas. Espera un momento y vuelve a intentarlo.',
  GEOCODER_TIMEOUT: 'El proveedor de búsqueda tardó demasiado en responder. Puedes volver a intentarlo; el mapa sigue disponible.',
  GEOCODER_UNAVAILABLE: 'No pudimos conectar con el proveedor de búsqueda. Puedes volver a intentarlo; el mapa sigue disponible.',
});

function geocoderFailure(code) {
  const accepted = Object.hasOwn(MESSAGES, code) ? code : 'GEOCODER_UNAVAILABLE';
  return Object.assign(new ApiError(503, MESSAGES[accepted]), { code: accepted });
}

function publicGeocoderFailure(error) {
  if (!(error instanceof ApiError) || error.statusCode !== 503 || !Object.hasOwn(MESSAGES, error.code)) return null;
  return { error: MESSAGES[error.code], code: error.code };
}

module.exports = { geocoderFailure, publicGeocoderFailure };
