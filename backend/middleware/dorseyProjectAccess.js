const wrap = require('../utils/asyncHandler');
const { createDorseyAuthorizationService } = require('../services/dorseyAuthorization.service');
function createProjectGuard(authorization = createDorseyAuthorizationService()) {
  return wrap(async (req, res, next) => {
    const context = { kind: 'organization', id: String(req.organization.organization_id) };
    const resource = { kind: 'project', id: String(req.params.id) };
    await authorization.requireAccess(req.user, context, 'read', resource);
    if (!['GET','HEAD'].includes(req.method)) {
      await authorization.requireAccess(req.user, context, 'update', resource);
      if (/\/(?:probability|commands|report\/generate)(?:\/|$)/.test(req.path)) await authorization.requireAccess(req.user, context, 'analyze', resource);
    }
    next();
  });
}
async function filterProjectRows(user, organizationId, rows, authorization = createDorseyAuthorizationService()) {
  if (!Array.isArray(rows) || !rows.length) return rows;
  const result = [];
  // The existing endpoints cap pages at 100. Chunking avoids making a larger
  // internal page an authorization bypass or an oversized decision request.
  for (let offset = 0; offset < rows.length; offset += 100) {
    const batch = rows.slice(offset, offset + 100);
    const decisions = await authorization.evaluateMany(user, { kind: 'organization', id: String(organizationId) }, batch.map(row => ({ action: 'read', resource: { kind: 'project', id: String(row.analysis_run_id) } })));
    batch.forEach((row, index) => { if (decisions[index].allowed) result.push(row); });
  }
  return result;
}
module.exports = { createProjectGuard, filterProjectRows };
