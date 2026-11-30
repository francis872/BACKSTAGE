import { canonicalDorsey, dorseyScope, DorseyContextError } from './dorseyScope.mjs';
import { verifyDorseyManifest } from './dorseyRegistry.mjs';

export class DorseyRequestError extends Error {
  constructor(message, { status = 0, code = 'DORSEY_REQUEST_FAILED' } = {}) { super(message); this.name = 'DorseyRequestError'; this.status = status; this.code = code; this.recoverable = !status || status >= 500 || [408, 409, 429].includes(status); }
}
const id = value => { if (typeof value !== 'string' || !/^dorsey_[a-f0-9]{64}$/.test(value)) throw new DorseyRequestError('Referencia de entorno no válida.', { code: 'DORSEY_WORLD_INVALID' }); return value; };
const commandKey = () => globalThis.crypto?.randomUUID?.() || 'navigation_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 16);
export function createDorseyClient({ request, userId, onInvalidate = () => {}, scope = dorseyScope, cryptoImpl = globalThis.crypto } = {}) {
  if (typeof request !== 'function' || !/^[1-9][0-9]*$/.test(String(userId))) throw new TypeError('Dorsey necesita el transporte y la identidad nativos.');
  let context = null, disposed = false, ownedSnapshot = null, resolutionGeneration = 0, resolutionController;
  const pending = new Set(), queues = new Map();
  const alive = () => { if (disposed) throw new DorseyContextError(); };
  function setContext(value) {
    alive();
    const next = { kind: value.kind, id: String(value.id) };
    if (canonicalDorsey(next) !== canonicalDorsey(context)) { scope.enter({ userId, context: next }); context = next; ownedSnapshot = scope.capture(); }
  }
  function invalidate(reason) { scope.invalidate(reason); onInvalidate({ reason, context }); }
  async function call(path, { method = 'GET', body, signal, invalidateConflict = false } = {}) {
    alive();
    if (!/^\/dorsey\/(?:contexts|catalog|preferences|resolve|availability|prepare|activate|geography\/(?:capabilities|geocode|autocomplete)|worlds\/dorsey_[a-f0-9]{64}(?:\/state|\/suspend|\/recover)?|projects\/[1-9][0-9]*(?:\/grants)?|measure)$/.test(path)) throw new DorseyRequestError('Operación de contexto no registrada.', { code: 'DORSEY_ENDPOINT_INVALID' });
    const snapshot = scope.capture(), controller = new AbortController(), detach = scope.attach(controller);
    pending.add(controller);
    const cancel = () => controller.abort(); signal?.addEventListener('abort', cancel, { once: true }); if (signal?.aborted) controller.abort();
    try {
      const response = await request(path, { method, signal: controller.signal, credentials: 'same-origin', ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
      scope.assertCurrent(snapshot); alive();
      let data;
      try { data = await response.json(); } catch { throw new DorseyRequestError('La respuesta del servicio no se pudo leer. Vuelve a consultar.', { status: response.status, code: 'DORSEY_RESPONSE_INVALID' }); }
      scope.assertCurrent(snapshot); alive();
      if (!response.ok) {
        const error = new DorseyRequestError(typeof data?.error === 'string' ? data.error : 'No pudimos completar la operación. Conserva tu borrador y vuelve a intentar.', { status: response.status, code: data?.code || 'DORSEY_REQUEST_FAILED' });
        if ([401, 403, 410].includes(response.status) || invalidateConflict && [404, 409].includes(response.status)) invalidate(error.code);
        throw error;
      }
      if (!data || typeof data !== 'object' || JSON.stringify(data).length > 1000000) throw new DorseyRequestError('La respuesta del entorno no es válida.', { code: 'DORSEY_RESPONSE_INVALID' });
      return data;
    } catch (error) {
      if (!scope.isCurrent(snapshot) && !disposed && !(error instanceof DorseyRequestError)) throw new DorseyContextError();
      throw error;
    } finally { detach(); pending.delete(controller); signal?.removeEventListener('abort', cancel); }
  }
  async function accept(result, { signal } = {}) {
    const snapshot = scope.capture();
    try {
      await verifyDorseyManifest(result.manifest, cryptoImpl);
      scope.assertCurrent(snapshot); alive(); if (signal?.aborted) throw new DOMException('La consulta fue cancelada.', 'AbortError');
      if (String(result.manifest.identity?.user_id) !== String(userId) || typeof result.scope_key !== 'string' || !/^[a-f0-9]{64}$/.test(result.scope_key)) throw new DorseyRequestError('El entorno no corresponde a esta identidad.', { code: 'DORSEY_IDENTITY_MISMATCH' });
      const selected = result.manifest.context;
      if (context && (selected.kind !== context.kind || selected.id !== context.id)) throw new DorseyRequestError('El entorno no corresponde al contexto solicitado.', { code: 'DORSEY_CONTEXT_MISMATCH' });
      context = { ...selected };
      scope.enter({ userId, context, scopeKey: result.scope_key, versions: result.manifest.versions, parameters: result.spec, resource: result.manifest.components.flatMap(item => item.resource_refs) });
      ownedSnapshot = scope.capture();
      return result;
    } catch (error) { if (scope.isCurrent(snapshot) && ['DORSEY_MANIFEST_INVALID', 'DORSEY_IDENTITY_MISMATCH', 'DORSEY_CONTEXT_MISMATCH'].includes(error.code)) invalidate(error.code); throw error; }
  }
  const result = async (path, options = {}) => accept(await call(path, options), options);
  async function resolveLatest(path, spec, options) {
    if (spec.context) setContext(spec.context);
    const generation = ++resolutionGeneration;
    resolutionController?.abort(); resolutionController = new AbortController();
    const signal = options.signal ? AbortSignal.any([options.signal, resolutionController.signal]) : resolutionController.signal;
    const value = await call(path, { ...options, method: 'POST', body: spec, signal });
    if (generation !== resolutionGeneration) throw new DorseyContextError();
    return accept(value, { signal });
  }
  const serialize = (world, work) => { const snapshot = scope.capture(), previous = queues.get(world) || Promise.resolve(); const operation = previous.catch(() => {}).then(() => { alive(); scope.assertCurrent(snapshot); return work(); }); queues.set(world, operation); operation.finally(() => { if (queues.get(world) === operation) queues.delete(world); }).catch(() => {}); return operation; };
  const mutation = (world, suffix, body, method = 'POST') => serialize(id(world), () => result('/dorsey/worlds/' + world + suffix, { method, body, invalidateConflict: suffix === '/recover' }));
  return {
    setContext,
    getContext: () => context && { ...context },
    resolve(spec, options = {}) { return resolveLatest('/dorsey/resolve', spec, options); },
    prepare(spec, options = {}) { return resolveLatest('/dorsey/prepare', spec, options); },
    activate(resolution, { intention, commandKey: key = commandKey(), revision = 0 } = {}) {
      if (!['open_context', 'open_project', 'open_property', 'request_tool'].includes(intention)) return Promise.reject(new DorseyRequestError('Abre el entorno mediante una acción intencional.', { code: 'DORSEY_INTENTION_REQUIRED' }));
      return serialize(id(resolution.manifest.world_id), () => result('/dorsey/activate', { method: 'POST', invalidateConflict: true, body: { spec: resolution.spec, world_id: resolution.manifest.world_id, revision, command_key: key, intention } }));
    },
    getWorld(world, options = {}) { return result('/dorsey/worlds/' + id(world), { ...options, invalidateConflict: true }); },
    save(world, input) { return mutation(world, '/state', input, 'PATCH'); },
    suspend(world, input) { return mutation(world, '/suspend', input); },
    recover(world, input) { return mutation(world, '/recover', input); },
    getPreferences(options) { return call('/dorsey/preferences', options); },
    savePreferences(input) { return call('/dorsey/preferences', { method: 'PUT', body: input }); },
    listContexts(options) { return call('/dorsey/contexts', options); },
    catalog(options) { return call('/dorsey/catalog', options); },
    project(projectId, options) { return call('/dorsey/projects/' + String(projectId), options); },
    updateProject(projectId, input) { return call('/dorsey/projects/' + String(projectId), { method: 'PATCH', body: input }); },
    measure(selectedContext, geometry) { return call('/dorsey/measure', { method: 'POST', body: { context: selectedContext, geometry } }); },
    publicGeography(selectedContext, operation, query = {}, options = {}) { if (!['capabilities', 'geocode', 'autocomplete'].includes(operation)) return Promise.reject(new DorseyRequestError('La operación de búsqueda no está registrada.', { code: 'DORSEY_ENDPOINT_INVALID' })); return call('/dorsey/geography/' + operation, { ...options, method: 'POST', body: { context: selectedContext, query } }); },
    dispose() { if (disposed) return; disposed = true; resolutionController?.abort(); for (const controller of pending) controller.abort(); pending.clear(); queues.clear(); if (ownedSnapshot && scope.isCurrent(ownedSnapshot)) scope.invalidate('disposed'); },
  };
}
