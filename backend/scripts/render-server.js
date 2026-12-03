const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

function createRenderListener({ getApp = () => require('../index'), apiHandler = require('../api'), env = process.env,
  verifyDemoPostgres = () => require('../infrastructure/postgres18').getPostgres18().verify({ requireSchema: true }) } = {}) {
  let app;
  return (req, res) => {
    // Keep the established API prefix adapter and its runtime/authentication gates.
    // All other paths retain the app's existing static, SPA and JSON-404 behavior.
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === '/api/health' && env.BACKSTAGE_DEMO_ENABLED === 'true' && env.BACKSTAGE_DEMO_STORE === 'postgres') {
      return Promise.resolve().then(verifyDemoPostgres).then(() => apiHandler(req, res)).catch(() => {
        if (res.headersSent) return res.end();
        res.statusCode = 503;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify({ status: 'unavailable', code: 'DEMO_POSTGRES_UNAVAILABLE' }));
      });
    }
    if (/^\/api(?:\/|$)/.test(pathname)) return apiHandler(req, res);
    app ||= getApp();
    return app(req, res);
  };
}

function start() {
  if (process.env.NODE_ENV !== 'production') {
    throw new Error('The hosted Render entry point requires NODE_ENV=production.');
  }
  if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.BACKSTAGE_ATLAS_NETWORK_MODE === 'dynamic-ip') {
    throw new Error('Use a native Render environment with an authorized direct Atlas network connection.');
  }
  require('../infrastructure/runtimeConfiguration').assertRuntimeConfiguration();
  if (!require('../services/hebraCipher.service').createHebraCipher().configured()) {
    throw new Error('The hosted Hebra encryption key ring is not configured.');
  }
  if (process.env.BACKSTAGE_DEMO_ENABLED === 'true' && process.env.BACKSTAGE_DEMO_STORE === 'postgres') {
    require('../infrastructure/postgres18').getPostgres18().configuration();
  }
  if (!fs.existsSync(path.resolve(__dirname, '../../frontend/dist/index.html'))) {
    throw new Error('Build the existing BACKSTAGE frontend before starting the hosted service.');
  }
  const port = Number(process.env.PORT || 10000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid service port.');

  const app = require('../index');
  const server = http.createServer(createRenderListener({ getApp: () => app }));
  const websocket = require('../realtime/wsServer').attachSecurityWebSocketServer(server);
  const supervisor = require('../services/operationalSupervisor.service');
  server.listen(port, '0.0.0.0', () => {
    console.log(JSON.stringify({ event: 'render.service.listening', port }));
    supervisor.startOperationalSupervisor();
  });

  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    supervisor.stopOperationalSupervisor();
    websocket.close();
    const force = setTimeout(() => process.exit(1), 25000);
    force.unref();
    server.close(() => {
      Promise.all([
        require('../infrastructure/platformMongo').closeMongoConnection(),
        require('../infrastructure/postgres18').closePostgres18()
      ])
        .then(() => { clearTimeout(force); process.exit(0); })
        .catch(() => process.exit(1));
    });
    server.closeIdleConnections?.();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  return server;
}

if (require.main === module) {
  try { start(); } catch {
    // Never serialize configuration errors, credentials or environment values.
    console.error(JSON.stringify({ event: 'render.service.start.failed', code: 'RENDER_START_CONFIGURATION_INVALID' }));
    process.exitCode = 1;
  }
}

module.exports = { createRenderListener, start };
