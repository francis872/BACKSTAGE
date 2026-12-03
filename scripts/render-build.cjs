const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');

// Build tooling must not inherit hosted database, mail or encryption secrets.
function buildEnvironment(source = process.env) {
  const allowed = new Set([
    'PATH', 'SystemRoot', 'COMSPEC', 'PATHEXT', 'TMP', 'TEMP', 'TMPDIR',
    'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'HOME', 'APPDATA', 'LOCALAPPDATA',
    'npm_config_cache', 'NPM_CONFIG_CACHE', 'CI',
  ].map(key => key.toLowerCase()));
  return {
    ...Object.fromEntries(Object.entries(source).filter(([key]) => allowed.has(key.toLowerCase()))),
    NODE_ENV: 'production',
    CI: 'true',
  };
}

function assertNoEnvironmentFiles(directory = root) {
  for (const folder of ['', 'backend', 'frontend']) {
    const location = path.join(directory, folder);
    for (const entry of fs.readdirSync(location, { withFileTypes: true })) {
      if (entry.isFile() && /^\.env(?:$|\.)/.test(entry.name)
        && !/\.(?:example|sample|template)$/.test(entry.name)) {
        throw new Error('Render build refuses bundled environment files. Configure credentials in the service secret store.');
      }
    }
  }
}

function build() {
  assertNoEnvironmentFiles();
  const env = buildEnvironment();
  const commands = [
    ['ci', '--prefix', 'backend', '--omit=dev', '--no-audit', '--no-fund'],
    ['ci', '--prefix', 'frontend', '--include=dev', '--no-audit', '--no-fund'],
    ['run', 'build', '--prefix', 'frontend'],
  ];
  for (const args of commands) {
    const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
      cwd: root, env, stdio: 'inherit', windowsHide: true,
      shell: process.platform === 'win32',
    });
    if (result.error || result.status !== 0) {
      throw new Error('Render build failed. Review the package/build diagnostics; no database initialization was attempted.');
    }
  }
  if (!fs.existsSync(path.join(root, 'frontend', 'dist', 'index.html'))) {
    throw new Error('The compiled BACKSTAGE frontend is missing.');
  }
}

if (require.main === module) {
  try { build(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { buildEnvironment, assertNoEnvironmentFiles, build };
