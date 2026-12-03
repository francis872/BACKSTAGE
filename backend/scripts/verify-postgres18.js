const { getPostgres18, closePostgres18 } = require('../infrastructure/postgres18');

async function main() {
  if (process.argv.slice(2).length) {
    console.error(JSON.stringify({ status: 'failed', code: 'POSTGRES_VERIFICATION_ARGUMENT_INVALID' }));
    process.exitCode = 1; return;
  }
  try {
    const result = await getPostgres18().verifySchema();
    console.log(JSON.stringify({ ...result, mode: 'read_only', scope: 'server_major_version_and_schema_contract', business_records_read: false, data_mutations: 0 }, null, 2));
  } catch (error) {
    const code = /^POSTGRES_[A-Z_]{1,60}$/.test(error?.code || '') ? error.code : 'POSTGRES_VERIFICATION_FAILED';
    console.error(JSON.stringify({ status: 'failed', mode: 'read_only', code, message: 'No se pudo verificar PostgreSQL 18 y su esquema autorizado.', data_mutations: 0 }));
    process.exitCode = 1;
  } finally {
    try { await closePostgres18(); } catch { process.exitCode = 1; }
  }
}

if (require.main === module) main();
module.exports = { main };
