import { clearSession, getSessionToken, getSessionUser } from './auth';
import { requestTransport, RequestError } from './requestTransport.mjs';
import { getDorseyEpoch } from './dorseyScope.mjs';

const API_BASE_URL = '/api';

export function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export async function apiRequest(path, options = {}) {
  const token = getSessionToken();
  const dorseyEpoch = getDorseyEpoch();
  const sessionUser = getSessionUser();
  const headers = new Headers(options.headers);
  const target = path.startsWith('/api/') ? path : apiUrl(path);
  const publicAccess = /^\/api\/auth\/(login|register|mfa\/verify-login)(?:\?|$)/.test(target);

  if (token && !publicAccess) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (sessionUser?.organization_id && !publicAccess) {
    headers.set('X-Organization-Id', String(sessionUser.organization_id));
  }

  const response = await requestTransport(target, { ...options, headers });
  const assertOwnership = () => {
    const currentUser = getSessionUser();
    if (!publicAccess && getDorseyEpoch() !== dorseyEpoch) throw new RequestError('El contexto de trabajo cambió durante la consulta. Vuelve a consultar desde el contexto actual.', 'DORSEY_CONTEXT_CHANGED');
    if (response.ok && !publicAccess && (getSessionToken() !== token || String(currentUser?.organization_id) !== String(sessionUser?.organization_id) || String(currentUser?.user_id) !== String(sessionUser?.user_id))) throw new RequestError('La sesión o la organización activa cambió durante la consulta. Recupera el resultado desde la organización en la que empezaste.', 'SESSION_CONTEXT_CHANGED');
  };
  assertOwnership();
  // Reading a streamed JSON body can finish after navigation even when the
  // headers arrived in the previous context. Existing pages keep Response's
  // public contract and receive data only while that response is still owned.
  if (!publicAccess) {
    const readJson = response.json.bind(response);
    response.json = async (...args) => { const data = await readJson(...args); assertOwnership(); return data; };
  }
  // Una respuesta tardía de la sesión anterior no debe cerrar un nuevo acceso.
  if (response.status === 401 && token && !publicAccess && getSessionToken() === token) {
    clearSession();
    window.dispatchEvent(new Event('backstage:session-expired'));
  }
  if (response.ok && !['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase()) && !target.includes('/auth/') && !/^\/api\/(dorsey\/(resolve|availability|prepare|geography\/(capabilities|geocode|autocomplete))|official\/context|georepository\/inspect)(?:\?|$)/.test(target)) {
    window.dispatchEvent(new Event('backstage:data-changed'));
  }
  return response;
}

