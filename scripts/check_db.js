const { createPool } = require('./db_client');

async function checkDb() {
  const pool = createPool();
  try {
    const info = await pool.query(`
      SELECT current_database() AS db,
             current_user AS usr,
             version() AS pg_version
    `);
    console.log('Connected DB:', info.rows[0].db, '| User:', info.rows[0].usr);
    console.log('Version:', info.rows[0].pg_version);

    const tablesRes = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'expance'
      ORDER BY table_name
    `);

    console.log(`\nSchema "expance" tables (${tablesRes.rows.length}):`);
    for (const row of tablesRes.rows) {
      const cnt = await pool.query(`SELECT COUNT(*)::int AS c FROM expance."${row.table_name}"`);
      console.log(` - ${row.table_name.padEnd(28)} ${cnt.rows[0].c} rows`);
    }
  } finally {
    await pool.end();
  }
}

checkDb().catch((err) => {
  console.error('Database check failed:', err.message);
  process.exit(1);
});
