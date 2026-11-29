const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgres://postgres:vPjNMgHFd1ndeoZxStpDmedV4IvNG4g160FN7YPYPcoWvxFie0CUnoOfERX0KDVA@5.231.2.131:10241/postgres'
});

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
