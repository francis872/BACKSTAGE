// Offline and read-only: never accepts --apply or invokes a deployment helper.
const fs = require('node:fs'), path = require('node:path');
const { validateDorseyPreviewPlan } = require('./dorseyPreviewContract');
function main(args = process.argv.slice(2)) {
  if (args.some(value => value.startsWith('--')) || args.length > 1) throw Error('Only a local plan JSON path is accepted.');
  const root = path.resolve(__dirname, '..'), file = path.resolve(root, args[0] || 'docs/dorsey/2026-12-02-certification/PREVIEW_PLAN.json');
  const relative = path.relative(path.join(root, 'docs'), file);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative) || path.extname(file) !== '.json') throw Error('The plan must be a JSON file inside repository docs.');
  return validateDorseyPreviewPlan(JSON.parse(fs.readFileSync(file, 'utf8')), { root });
}
if (require.main === module) { try { console.log(JSON.stringify(main(), null, 2)); } catch (error) { console.error(JSON.stringify({ contract_status: 'FAIL', candidate_for_preview: false, code: error.code || 'DORSEY_PREVIEW_PLAN_INVALID', no_network_or_external_state_access: true })); process.exitCode = 1; } }
module.exports = { main };
