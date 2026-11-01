export class RequestError extends Error {
  constructor(message, code, details = {}) { super(message); this.name = 'RequestError'; this.code = code; Object.assign(this, details); }
}

// Same-origin transport only. Keep caller cancellation distinct from connectivity failures.
export async function requestTransport(target, options = {}, fetchImpl = globalThis.fetch) {
  if (!/^\/api(?:\/|\?|$)/.test(target)) throw new RequestError('La dirección del servicio de BACKSTAGE no es válida.', 'API_CONFIGURATION');
  const { timeoutMs = 55000, ...request } = options;
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const mutation = !['GET', 'HEAD', 'OPTIONS'].includes((options.method || 'GET').toUpperCase());
  let response;
  try { response = await fetchImpl(target, { ...request, signal, redirect: 'error' }); }
  catch (error) {
    if (options.signal?.aborted) throw options.signal.reason || error;
    const expired = timeout.aborted;
    throw new RequestError(expired ? 'BACKSTAGE tardó demasiado en responder. Vuelve a consultar en un momento.' : 'No se pudo contactar con BACKSTAGE. Comprueba tu conexión y vuelve a intentarlo.',
      expired ? 'API_TIMEOUT' : 'API_NETWORK', { outcomeUnknown: mutation });
  }
  if (response.status !== 204 && request.method !== 'HEAD' && !/\bapplication\/(?:[a-z.+-]*\+)?json\b/i.test(response.headers.get('content-type') || '')) {
    throw new RequestError('El servicio devolvió una página en lugar de datos. Comprueba tu acceso al despliegue de BACKSTAGE y vuelve a abrir la plataforma.', 'API_UNEXPECTED_RESPONSE', { status: response.status, outcomeUnknown: mutation });
  }
  return response;
}
