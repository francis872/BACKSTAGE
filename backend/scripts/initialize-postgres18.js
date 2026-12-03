const { initializePostgres18, closePostgres18 } = require('../infrastructure/postgres18');

async function main() {
  const args = process.argv.slice(2);
  if (args.some(argument => argument !== '--apply') || args.length > 1) {
    console.error(JSON.stringify({ status: 'failed', code: 'POSTGRES_INITIALIZATION_ARGUMENT_INVALID', message: 'Usa sin argumentos para revisar el plan o --apply para inicializar el namespace PostgreSQL autorizado.' }));
    process.exitCode = 1; return;
  }
  try { console.log(JSON.stringify(await initializePostgres18({ apply: args.includes('--apply') }), null, 2)); }
  catch (error) {
    const code = /^POSTGRES_[A-Z_]{1,60}$/.test(error?.code || '') ? error.code : 'POSTGRES_INITIALIZATION_FAILED';
    console.error(JSON.stringify({ status: 'failed', code, message: 'No se completó la inicialización PostgreSQL. No se migraron ni eliminaron datos de MongoDB.' }));
    process.exitCode = 1;
  } finally { try { await closePostgres18(); } catch { process.exitCode = 1; } }
}
if (require.main === module) main();
module.exports = { main };
