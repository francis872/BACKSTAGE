const { object } = require('../utils/inputValidation');
const { technicalPermissions } = require('./authorizationPolicy');
function presentIdentity(user, { includeTechnical = false } = {}) {
  const grants = includeTechnical ? technicalPermissions(user) : [];
  return { user_id: user.user_id, email: user.email, name: user.name, mfa_enabled: user.mfa?.enabled === true,
    email_verified: Boolean(user.email_verified_at), ...(user.profile?.phone != null ? { phone: user.profile.phone } : {}),
    ...(grants.length ? { technical_permissions: grants } : {}), created_at: user.created_at, updated_at: user.updated_at };
}
const PERSONAL_CONTEXT = Object.freeze({ organization_id: null, organization_name: null, organization_slug: null, role: null });
function input(value, allowed) { object(value, allowed); return value; }
module.exports = { presentIdentity, PERSONAL_CONTEXT, input };
