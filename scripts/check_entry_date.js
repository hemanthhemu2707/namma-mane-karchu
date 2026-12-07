const { createPool } = require('./db_client');
const pool = createPool();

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
