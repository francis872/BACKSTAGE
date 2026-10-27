const { createHash } = require('node:crypto');
const EVENTS = new Set(['api.request.failed','api.configuration.rejected','audit.persistence.failed','auth.session.rejected','supervisor.cycle.failed']);
const TYPES = new Set(['Error','ApiError','TypeError','RangeError','SyntaxError','AbortError','TimeoutError','MongoServerError','MongoNetworkError','MongoServerSelectionError','JsonWebTokenError','TokenExpiredError']);
const CODES = new Set(['ECONNREFUSED','ENOTFOUND','ETIMEDOUT','EAI_AGAIN','ECONNRESET','RUNTIME_CONFIGURATION_INVALID']);
function failureRecord(event, error, { requestId } = {}) {
  const record = { event: EVENTS.has(event) ? event : 'api.request.failed',
    error_type: TYPES.has(error?.name) ? error.name : 'Error',
    code: CODES.has(error?.code) ? error.code : [20,11000,112,251].includes(error?.code) ? String(error.code) : 'UNEXPECTED_ERROR' };
  if (Number.isInteger(error?.statusCode) && error.statusCode >= 400 && error.statusCode <= 599) record.status = error.statusCode;
  // Request IDs can be supplied by clients. Correlate without copying their text.
  if (typeof requestId === 'string' && requestId.length <= 200) record.request_ref = createHash('sha256').update(requestId).digest('hex').slice(0,32);
  return record;
}
function logFailure(event, error, context, write = line => console.error(line)) { write(JSON.stringify(failureRecord(event,error,context))); }
module.exports = { failureRecord, logFailure };
