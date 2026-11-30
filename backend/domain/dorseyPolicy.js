const crypto = require('node:crypto');
const { MATRIX } = require('./authorizationPolicy');
const VERSION = 'dorsey-policy-1';
const OPERATIONS = Object.freeze(['read', 'create', 'update', 'publish', 'sign', 'manage', 'analyze']);
const KINDS = Object.freeze(['identity', 'feed', 'project', 'asset', 'organization', 'document', 'map', 'comparison']);
const canonicalOperation = value => value === 'edit' ? 'update' : value;
const digest = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
function authorize({ session, context, grant, conditions, deny }) {
  const checks = { S: session === true, C: context === true, G: grant === true, Q: conditions === true, D: deny === true };
  return { allowed: checks.S && checks.C && checks.G && checks.Q && !checks.D, checks };
}
const A = input => authorize(input).allowed;
function organizationAllows(role, kind, operation) {
  if (!Object.hasOwn(MATRIX, role)) return false;
  const permissions = MATRIX[role] || [];
  if (operation === 'sign') return false;
  if (kind === 'organization') return operation === 'read' || operation === 'manage' && role === 'admin';
  if (kind === 'identity') return false;
  if (kind === 'map') return operation === 'read' || operation === 'analyze' && permissions.includes('analysis.execute');
  if (kind === 'comparison') return operation === 'read' || ['create', 'update', 'analyze'].includes(operation) && permissions.includes('analysis.execute');
  const prefix = { project: 'projects', asset: 'assets', document: 'projects', feed: 'feed' }[kind];
  if (!prefix) return false;
  if (operation === 'read') return permissions.includes(prefix + '.read');
  if (['create', 'update'].includes(operation)) return permissions.includes(prefix + '.write');
  if (operation === 'analyze') return kind === 'project' && permissions.includes('analysis.execute');
  if (operation === 'publish') return kind === 'feed' ? permissions.includes('feed.write') : role === 'admin';
  return operation === 'manage' && role === 'admin';
}
module.exports = { VERSION, OPERATIONS, KINDS, canonicalOperation, digest, authorize, A, organizationAllows };
