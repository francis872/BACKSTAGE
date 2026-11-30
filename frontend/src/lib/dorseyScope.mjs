// Private response ownership, never an authorization decision or a stored token.
function plain(value) { return value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value)); }
export function canonicalDorsey(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalDorsey).join(',') + ']';
  if (plain(value) && !Object.keys(value).some(key => ['__proto__', 'constructor', 'prototype'].includes(key))) return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalDorsey(value[key])).join(',') + '}';
  throw new TypeError('El ámbito de trabajo requiere datos JSON válidos.');
}
export function dorseyCacheKey({ userId, context, resource = null, parameters = {}, versions = {}, scopeKey = null }) {
  if (!/^[1-9][0-9]*$/.test(String(userId)) || !plain(context) || !['personal', 'organization', 'project'].includes(context.kind) || !/^[1-9][0-9]*$/.test(String(context.id))) throw new TypeError('El contexto de trabajo no es válido.');
  return canonicalDorsey({ userId: String(userId), context: { kind: context.kind, id: String(context.id) }, resource, parameters, versions, scopeKey });
}
export class DorseyContextError extends Error {
  constructor() { super('El contexto de trabajo cambió durante la consulta. Vuelve a consultar desde el contexto actual.'); this.name = 'DorseyContextError'; this.code = 'DORSEY_CONTEXT_CHANGED'; }
}
export function createDorseyScope() {
  let epoch = 0, current = null;
  const controllers = new Set(), listeners = new Set();
  const change = (next, reason) => { current = next; epoch++; for (const controller of controllers) controller.abort(); controllers.clear(); for (const listener of listeners) listener({ epoch, reason, key: current }); return epoch; };
  return {
    enter(value) { const next = dorseyCacheKey(value); return next === current ? epoch : change(next, 'context_changed'); },
    invalidate(reason = 'authorization_changed') { return change(null, reason); },
    capture() { return { epoch, key: current }; },
    isCurrent(snapshot) { return snapshot?.epoch === epoch && snapshot?.key === current; },
    assertCurrent(snapshot) { if (snapshot?.epoch !== epoch || snapshot?.key !== current) throw new DorseyContextError(); },
    attach(controller) { controllers.add(controller); return () => controllers.delete(controller); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    get epoch() { return epoch; }, get key() { return current; },
  };
}
export const dorseyScope = createDorseyScope();
export const getDorseyEpoch = () => dorseyScope.epoch;
