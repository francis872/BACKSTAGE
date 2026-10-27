const { spawn } = require('node:child_process');

function failure(code = 'VERCEL_SESSION_REQUEST_FAILED', status) {
  const error = new Error('La solicitud autenticada a Vercel no pudo verificarse.');
  error.code = code;
  if (status) error.status = status;
  return error;
}

// Keep provider credentials in the CLI session and request secrets on stdin.
// Neither raw provider responses nor stderr may be copied into error messages.
function createVercelApi({ cli, teamId, cwd, run = spawn }) {
  return async function api(endpoint, method = 'GET', body) {
    if (typeof cli !== 'string' || !cli || typeof teamId !== 'string' || !/^team_[a-zA-Z0-9]+$/.test(teamId)) throw failure('VERCEL_SESSION_CONFIGURATION_REQUIRED');
    if (typeof endpoint !== 'string' || !/^\/v\d+\//.test(endpoint) || !['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) throw failure('VERCEL_SESSION_REQUEST_INVALID');
    const url = new URL(endpoint, 'https://api.vercel.com');
    if (url.origin !== 'https://api.vercel.com' || url.hash || url.searchParams.getAll('teamId').some(id => id !== teamId)) throw failure('VERCEL_SESSION_REQUEST_INVALID');
    url.searchParams.set('teamId', teamId);
    const args = [cli, 'api', url.pathname + url.search, '--method', method, '--raw'];
    if (body !== undefined) args.push('--input', '-');
    return new Promise((resolve, reject) => {
      let child, stdout = '', bytes = 0, settled = false;
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        error ? reject(error) : resolve(value);
      };
      const timer = setTimeout(() => { child?.kill(); finish(failure('VERCEL_SESSION_TIMEOUT')); }, 60000);
      try {
        child = run(process.execPath, args, { cwd, shell: false, windowsHide: true, env: { ...process.env, VERCEL_TELEMETRY_DISABLED: '1', NO_COLOR: '1' } });
        child.stdout.on('data', chunk => {
          bytes += chunk.length;
          if (bytes > 8 * 1024 * 1024) { child.kill(); finish(failure('VERCEL_SESSION_RESPONSE_TOO_LARGE')); }
          else stdout += chunk;
        });
        child.stderr.resume();
        child.once('error', () => finish(failure()));
        child.stdin.on('error', () => finish(failure()));
        child.once('close', status => {
          let output;
          try { output = JSON.parse(stdout); } catch { return finish(failure()); }
          if (status !== 0 || output?.error) {
            const httpStatus = { forbidden: 403, unauthorized: 401, not_found: 404, conflict: 409, too_many_requests: 429 }[output?.error?.code];
            return finish(failure('VERCEL_SESSION_REQUEST_FAILED', httpStatus));
          }
          finish(null, output);
        });
        child.stdin.end(body === undefined ? undefined : JSON.stringify(body));
      } catch { child?.kill(); finish(failure()); }
    });
  };
}
module.exports = { createVercelApi };
