const { createAtlasRateLimiter } = require('./atlasRateLimiter');
const { createRateLimiter } = require('./platformSecurity');
const { createPostgresRateLimiter } = require('./postgresRateLimiter');

function selectRateLimiter({ env = process.env } = {}) {
  const mode = env.BACKSTAGE_RATE_LIMIT_STORE;
  if (mode === 'postgres') return createPostgresRateLimiter;
  if (mode === 'mongodb') return createAtlasRateLimiter;
  if (mode === 'memory') {
    if (env.VERCEL || env.VERCEL_ENV || env.NODE_ENV === 'production' || env.BACKSTAGE_RUNTIME_ENV === 'production') throw new Error('Hosted access limits require persistent storage.');
    return createRateLimiter;
  }
  if (mode !== undefined && mode !== '') throw new Error('Invalid rate limit storage.');
  // Preserve existing deployments unless the new provider is explicitly chosen.
  return env.VERCEL ? createAtlasRateLimiter : createRateLimiter;
}

module.exports = { selectRateLimiter };
