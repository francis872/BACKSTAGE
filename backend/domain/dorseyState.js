const ApiError = require('../utils/ApiError');

/** @typedef {'AUSENTE'|'PREPARADO'|'ACTIVO'|'SUSPENDIDO'|'RECUPERADO'|'INVALIDADO'} WorldStatus */
const VERSION = 'dorsey-state-1';
const COMPONENTS = ['account', 'feed', 'explorer', 'projects', 'assets', 'comparison', 'organization'];
const STATES = Object.freeze(['AUSENTE', 'PREPARADO', 'ACTIVO', 'SUSPENDIDO', 'RECUPERADO', 'INVALIDADO']);
const reject = message => { throw new ApiError(400, message || 'El estado de trabajo no es válido.'); };
function object(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !allowed.includes(key))) reject();
  return value;
}
function text(value, max = 120) { if (typeof value !== 'string' || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) reject(); return value; }
function strings(value, max, pattern) {
  if (!Array.isArray(value) || value.length > max || value.some(item => typeof item !== 'string' || !pattern.test(item)) || new Set(value).size !== value.length) reject();
  return [...value].sort();
}
function boundedJson(value, depth = 0) {
  if (depth > 5) reject();
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') { if (!Number.isFinite(value)) reject(); return value; }
  if (typeof value === 'string') return text(value, 4096);
  if (Array.isArray(value)) { if (value.length > 30) reject(); return value.map(item => boundedJson(item, depth + 1)); }
  if (!value || typeof value !== 'object' || Object.keys(value).length > 30) reject();
  const result = {};
  for (const key of Object.keys(value).sort()) {
    if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,59}$/.test(key) || ['__proto__', 'prototype', 'constructor'].includes(key)) reject();
    result[key] = boundedJson(value[key], depth + 1);
  }
  return result;
}
function validateWorldState(input = {}) {
  object(input, ['filters', 'selection', 'map_camera', 'drafts', 'active_component']);
  if (Buffer.byteLength(JSON.stringify(input)) > 24000) reject('El borrador es demasiado grande; conserva una copia antes de cambiar de vista.');
  const result = {};
  if (input.filters !== undefined) result.filters = boundedJson(object(input.filters, Object.keys(input.filters || {})));
  if (input.selection !== undefined) {
    if (input.selection === null) result.selection = null;
    else {
      object(input.selection, ['kind', 'id', 'coordinates', 'name', 'geometry']);
      if (!['project', 'asset', 'territory'].includes(input.selection.kind)) reject();
      const selected = { kind: input.selection.kind };
      if (input.selection.id !== undefined) selected.id = text(input.selection.id, 100);
      if (input.selection.name !== undefined) selected.name = text(input.selection.name, 200);
      if (input.selection.geometry !== undefined) {
        const geometry = require('./geometry').geometry(input.selection.geometry);
        if (Buffer.byteLength(JSON.stringify(geometry)) > 12000) reject();
        selected.geometry = geometry;
      }
      if (input.selection.coordinates !== undefined) {
        const c = input.selection.coordinates;
        if (!Array.isArray(c) || c.length !== 2 || !c.every(Number.isFinite) || Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) reject();
        selected.coordinates = [...c];
      }
      result.selection = selected;
    }
  }
  if (input.map_camera !== undefined) {
    const c = object(input.map_camera, ['center', 'zoom', 'pitch', 'bearing']);
    if (!Array.isArray(c.center) || c.center.length !== 2 || !c.center.every(Number.isFinite) || Math.abs(c.center[0]) > 180 || Math.abs(c.center[1]) > 90) reject();
    for (const [key, min, max] of [['zoom', 0, 24], ['pitch', 0, 85], ['bearing', -360, 360]]) if (c[key] !== undefined && (!Number.isFinite(c[key]) || c[key] < min || c[key] > max)) reject();
    result.map_camera = { ...c, center: [...c.center] };
  }
  if (input.drafts !== undefined) {
    object(input.drafts, COMPONENTS);
    result.drafts = boundedJson(input.drafts);
  }
  if (input.active_component !== undefined) {
    if (!COMPONENTS.includes(input.active_component)) reject();
    result.active_component = input.active_component;
  }
  return result;
}
function validateSettings(input = {}) {
  object(input, ['profiles', 'active_profile', 'preferences']);
  const profiles = input.profiles || [];
  if (!Array.isArray(profiles) || profiles.length > 8) reject();
  const seen = new Set();
  const normalized = profiles.map(profile => {
    object(profile, ['id', 'profession', 'interests', 'needs']);
    if (typeof profile.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(profile.id) || seen.has(profile.id)) reject();
    seen.add(profile.id);
    return { id: profile.id, profession: text(profile.profession || '', 100).trim(), interests: strings(profile.interests || [], 12, /^[a-z][a-z0-9-]{0,59}$/), needs: strings(profile.needs || [], 12, /^[a-z][a-z0-9-]{0,59}$/) };
  }).sort((a, b) => a.id.localeCompare(b.id));
  const active = input.active_profile ?? null;
  if (active !== null && !seen.has(active)) reject('Elige uno de tus perfiles declarados.');
  const preferences = object(input.preferences || {}, ['pinned', 'hidden', 'boosted', 'entry', 'saveData']);
  const variantIds = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;
  const pref = { pinned: strings(preferences.pinned || [], 20, variantIds), hidden: strings(preferences.hidden || [], 20, variantIds), boosted: strings(preferences.boosted || [], 20, variantIds), entry: preferences.entry ?? null, saveData: preferences.saveData ?? false };
  if (typeof pref.saveData !== 'boolean' || pref.entry !== null && (typeof pref.entry !== 'string' || !variantIds.test(pref.entry))) reject();
  if (pref.pinned.some(value => pref.hidden.includes(value))) reject('Una herramienta no puede estar fijada y oculta a la vez.');
  return { profiles: normalized, active_profile: active, preferences: pref };
}
function nextState(previous, command) {
  if (!STATES.includes(previous)) reject();
  if (command === 'invalidate') return 'INVALIDADO';
  const transitions = {
    prepare: { AUSENTE: 'PREPARADO', PREPARADO: 'PREPARADO' },
    activate: { AUSENTE: 'ACTIVO', PREPARADO: 'ACTIVO', ACTIVO: 'ACTIVO', SUSPENDIDO: 'RECUPERADO', RECUPERADO: 'RECUPERADO' },
    recover: { SUSPENDIDO: 'RECUPERADO' },
    suspend: { ACTIVO: 'SUSPENDIDO', RECUPERADO: 'SUSPENDIDO' },
    save: { ACTIVO: 'ACTIVO', RECUPERADO: 'RECUPERADO' },
  };
  const result = transitions[command]?.[previous];
  if (!result) throw new ApiError(409, previous === 'INVALIDADO' ? 'El acceso o la composición cambió. Vuelve a resolver este entorno.' : 'El entorno cambió de estado. Recupéralo antes de continuar.');
  return result;
}
module.exports = { VERSION, STATES, COMPONENTS, object, boundedJson, validateWorldState, validateSettings, nextState };
