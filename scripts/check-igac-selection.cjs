// Opt-in public-source check. No accounts, database connection or credentials are used.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { service } = require('../backend/services/officialLayers.service');

async function main() {
  assert(process.argv.includes('--live'), 'Use --live to authorize requests to the public IGAC service');
  const selection = { type: 'Point', coordinates: [-76.661, 5.694] };
  const checkedAt = new Date().toISOString();
  const directory = path.resolve(__dirname, '..', '.vercel', 'official-source-check', checkedAt.replace(/[:.]/g, '-'));
  fs.mkdirSync(directory, { recursive: true });
  const layers = [];
  for (const layerId of ['igac-municipalities', 'igac-roads', 'igac-hydrography']) {
    try {
      const result = await service.query(layerId, { geometry: selection });
      const bytes = Buffer.from(result.originalText, 'utf8');
      const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
      assert.equal(sha256, result.response_sha256, 'Downloaded original must match its reported hash');
      fs.writeFileSync(path.join(directory, layerId + '.geojson'), bytes);
      layers.push({ id: layerId, status: 'downloaded_and_validated', bytes: bytes.length, sha256,
        features: result.geojson.features.length, attributes: result.geojson.features.slice(0, 3).map(f => f.properties),
        source: result.source, coverage: result.coverage, query_url: result.query_url,
        truncated: result.truncated, fetched_at: result.fetched_at });
    } catch (error) {
      layers.push({ id: layerId, status: 'unavailable', code: error.statusCode || 'PUBLIC_SOURCE_UNVERIFIED' });
    }
  }
  const quibdo = layers.find(layer => layer.id === 'igac-municipalities');
  const verified = quibdo?.attributes?.some(row => String(row.MpCodigo) === '27001');
  const report = { checked_at: checkedAt, mode: 'actual_public_IGAC_HTTP', selection,
    status: verified ? 'verified' : 'unverified', layers, database_used: false, production_modified: false };
  fs.writeFileSync(path.join(directory, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!verified) process.exitCode = 1;
}
main().catch(error => { console.error(JSON.stringify({ status: 'unverified', code: error.code || 'SOURCE_CHECK_FAILED' })); process.exitCode = 1; });
