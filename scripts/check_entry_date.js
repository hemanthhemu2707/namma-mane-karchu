const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgres://postgres:vPjNMgHFd1ndeoZxStpDmedV4IvNG4g160FN7YPYPcoWvxFie0CUnoOfERX0KDVA@5.231.2.131:10241/postgres'
});

async function run() {
  const def = await pool.query(`
    SELECT column_name, column_default 
    FROM information_schema.columns 
    WHERE table_schema = 'expance' AND table_name = 'tblexpencemaster' AND column_name IN ('e_date', 'e_entry_date', 'expense_id')
  `);
  console.log('Defaults:', def.rows);

  const sample = await pool.query(`
    SELECT expense_id, e_date, e_entry_date, exp_name 
    FROM expance.tblexpencemaster 
    ORDER BY expense_id DESC LIMIT 5
  `);
  console.log('Sample rows:', sample.rows);
  await pool.end();
}
run();
