const { createAtlasRateLimiter } = require('./atlasRateLimiter');

// This is an independent security budget, not a second Identity store. Reuse
// the existing HMAC subject, HTTP headers and fail-closed middleware contract.
async function consumePostgresBucket(database, key, windowMs) {
  if (typeof key !== 'string' || !/^auth-rate:[a-z_-]{1,40}:[a-f0-9]{64}$/.test(key) ||
      !Number.isSafeInteger(windowMs) || windowMs < 1000 || windowMs > 2147483647) throw new Error('Invalid rate limit configuration');
  const sql = `
    WITH expired AS (
      SELECT bucket_key FROM backstage_pg18.auth_rate_limits
      WHERE reset_at <= statement_timestamp() AND bucket_key <> $1
      ORDER BY reset_at LIMIT 200 FOR UPDATE SKIP LOCKED
    ), pruned AS (
      DELETE FROM backstage_pg18.auth_rate_limits AS target
      USING expired WHERE target.bucket_key = expired.bucket_key RETURNING target.bucket_key
    )
    INSERT INTO backstage_pg18.auth_rate_limits (bucket_key, count, reset_at)
    VALUES ($1, 1, statement_timestamp() + $2::bigint * interval '1 millisecond')
    ON CONFLICT (bucket_key) DO UPDATE SET
      count = CASE WHEN auth_rate_limits.reset_at > statement_timestamp()
        THEN LEAST(auth_rate_limits.count + 1::bigint, 2147483647)::integer ELSE 1 END,
      reset_at = CASE WHEN auth_rate_limits.reset_at > statement_timestamp()
        THEN auth_rate_limits.reset_at ELSE statement_timestamp() + $2::bigint * interval '1 millisecond' END
    RETURNING count, reset_at`;
  let result;
  for (let attempt = 0; ; attempt++) {
    try { result = await database.query(sql, [key, windowMs]); break; }
    catch (error) {
      // These states prove the entire implicit statement transaction aborted.
      // Never retry a timeout, transport failure or ambiguous commit outcome.
      if (!['40001', '40P01'].includes(error.sqlState || error.code) || attempt >= 2) throw error;
    }
  }
  const bucket = result.rows[0];
  if (!Number.isSafeInteger(bucket?.count) || bucket.count < 1) throw new Error('Invalid rate limit response');
  const reset = new Date(bucket.reset_at);
  if (!Number.isFinite(reset.getTime())) throw new Error('Invalid rate limit response');
  return { count: bucket.count, reset_at: reset };
}

function createPostgresRateLimiter(options = {}) {
  if (!Number.isSafeInteger(options.max) || options.max < 1 || options.max >= 2147483647 ||
      !Number.isSafeInteger(options.windowMs) || options.windowMs < 1000 || options.windowMs > 2147483647) throw new Error('Invalid rate limit configuration');
  return createAtlasRateLimiter({
    ...options,
    getDatabase: options.getDatabase || (() => require('../infrastructure/postgres18').getPostgres18()),
    consume: options.consume || consumePostgresBucket
  });
}

module.exports = { createPostgresRateLimiter, consumePostgresBucket };
