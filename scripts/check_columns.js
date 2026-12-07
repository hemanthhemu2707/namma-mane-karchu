const { createPool } = require('./db_client');
const pool = createPool();

async function run() {
  const res = await pool.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_schema = 'expance' AND table_name = 'tblexpencemaster'
    ORDER BY ordinal_position
  `);
  console.log(res.rows);
  await pool.end();
}
run();
