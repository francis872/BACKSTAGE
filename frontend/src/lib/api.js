import { clearSession, getSessionToken, getSessionUser } from './auth';
import { requestTransport, RequestError } from './requestTransport.mjs';

const API_BASE_URL = '/api';

export function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export async function apiRequest(path, options = {}) {
  const token = getSessionToken();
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
  const currentUser=getSessionUser();
  if(response.ok&&!publicAccess&&(getSessionToken()!==token||String(currentUser?.organization_id)!==String(sessionUser?.organization_id)||String(currentUser?.user_id)!==String(sessionUser?.user_id)))throw new RequestError('La sesión o la organización activa cambió durante la consulta. Recupera el resultado desde la organización en la que empezaste.', 'SESSION_CONTEXT_CHANGED');
  // Una respuesta tardía de la sesión anterior no debe cerrar un nuevo acceso.
  if (response.status === 401 && token && !publicAccess && getSessionToken() === token) {
    clearSession();
    window.dispatchEvent(new Event('backstage:session-expired'));
  }
  if (response.ok && !['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase()) && !target.includes('/auth/') && !/^\/api\/(official\/context|georepository\/inspect)(?:\?|$)/.test(target)) {
    window.dispatchEvent(new Event('backstage:data-changed'));
  }
  return response;
}

