const { Pool } = require('pg');
require('dotenv').config({ path: 'F:/Personal/FamilyExpenseTracker/server/.env' });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function check() {
  const recentExpenses = await pool.query(`
    SELECT m.expense_id, m.e_price as amount, COALESCE(m.exp_name, m.e_desc, 'Household Expense') as description,
           m.e_date as date, u.us_name as payer_name, c.exp_name as category_name
    FROM expance.tblexpencemaster m
    LEFT JOIN expance.tbluser u ON m.e_us_id = u.us_id
    LEFT JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
    WHERE m.e_fam_id = 14 AND m.is_active = 1
    ORDER BY m.e_date DESC, m.expense_id DESC
    LIMIT 5
  `);
  console.log('Recent expenses:', recentExpenses.rows);

  await pool.end();
}
check().catch(console.error);
