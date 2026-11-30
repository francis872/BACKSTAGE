import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const docsRoot = path.resolve(fileURLToPath(new URL('../../docs/', import.meta.url)));
const inside = (root, candidate) => {
  const relative = path.relative(root, candidate);
  return relative === '' || relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
};

// One override for a validation run, with historical destinations preserved
// when it is unset. Paths remain within this checkout's documentation tree.
export function browserEvidenceUrl(relative, historicalURL) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative) || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(relative)) throw Error('UI evidence requires a relative file or directory.');
  const override = process.env.SOI_UI_EVIDENCE_DIR;
  if (!override && historicalURL) {
    const historical = new URL(historicalURL);
    if (historical.protocol !== 'file:' || !inside(docsRoot, path.resolve(fileURLToPath(historical)))) throw Error('Historical UI evidence must stay inside this repository docs directory.');
    return historical;
  }
  const base = override ? path.resolve(override) : path.join(docsRoot, 'evidence');
  const target = path.resolve(base, relative);
  if (!inside(docsRoot, base) || !inside(base, target)) throw Error('UI evidence override must stay inside this repository docs directory.');
  return pathToFileURL(target + (/[\\/]$/.test(relative) ? path.sep : ''));
}
