const { query, pool } = require('../../dist/config/db');

async function main() {
  try {
    const res = await query(`
      SELECT tablename, indexname, indexdef 
      FROM pg_indexes 
      WHERE schemaname = 'expance'
      ORDER BY tablename, indexname;
    `);
    console.log(`Found ${res.rows.length} indexes in schema 'expance':`);
    res.rows.forEach(r => console.log(`- [${r.tablename}] ${r.indexname}: ${r.indexdef}`));
  } catch (err) {
    console.error('Error querying indexes:', err);
  } finally {
    await pool.end();
  }
}

main();
