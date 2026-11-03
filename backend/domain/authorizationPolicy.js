const ORGANIZATION_ROLES = Object.freeze({ ADMIN: 'admin', ANALYST: 'analyst', VIEWER: 'viewer' });
const POLICY_VERSION = 'backstage-authorization-1';
const TECHNICAL_DIAGNOSTICS = 'platform.diagnostics.read';
const READ = ['projects.read', 'assets.read', 'geospatial.read', 'feed.read', 'business_rules.read'];
const ANALYZE = [...READ, 'projects.write', 'assets.write', 'geospatial.write', 'feed.write', 'analysis.execute'];
const MATRIX = Object.freeze({
  admin: Object.freeze([...ANALYZE, 'members.manage', 'organization.configure', 'organization.audit.read', 'business_rules.write']),
  analyst: Object.freeze(ANALYZE),
  viewer: Object.freeze(READ),
});
function technicalPermissions(user) {
  return Array.isArray(user?.technical_permissions) && user.technical_permissions.includes(TECHNICAL_DIAGNOSTICS) ? [TECHNICAL_DIAGNOSTICS] : [];
}
function permissionSnapshot(profile) {
  return { policy_version: POLICY_VERSION, organization_id: profile.organization_id ?? null, role: profile.role ?? null,
    organization_permissions: [...(MATRIX[profile.role] || [])], technical_permissions: technicalPermissions(profile),
    organization_roles: Object.entries(MATRIX).map(([role, permissions]) => ({ role, label: {admin:'Administrador',analyst:'Analista',viewer:'Consultor (solo lectura)'}[role], permissions: [...permissions] })) };
}
module.exports = { ORGANIZATION_ROLES, POLICY_VERSION, TECHNICAL_DIAGNOSTICS, MATRIX, technicalPermissions, permissionSnapshot };
