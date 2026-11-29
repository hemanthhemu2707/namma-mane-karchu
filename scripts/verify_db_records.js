const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgres://postgres:vPjNMgHFd1ndeoZxStpDmedV4IvNG4g160FN7YPYPcoWvxFie0CUnoOfERX0KDVA@5.231.2.131:10241/postgres'
});

async function run() {
  try {
    const fam = await pool.query(
      `SELECT fam_id, fam_name, fam_ref_key, bill_cycle_start_day, monthly_budget 
       FROM expance.tblfamily 
       WHERE fam_name LIKE 'Theta Test Home%' 
       ORDER BY fam_id DESC LIMIT 1`
    );
    console.log('=== 1. Family Household Record ===');
    console.log(fam.rows);

    if (fam.rows[0]) {
      const famId = fam.rows[0].fam_id;

      const users = await pool.query(
        `SELECT us_id, us_name, us_email_add, us_phone_number, us_upi_id, us_is_admin, us_approve_status, us_isactive 
         FROM expance.tbluser 
         WHERE us_family_id = $1 
         ORDER BY us_id ASC`,
        [famId]
      );
      console.log('\n=== 2. User Accounts (Admin & Approved Roommate) ===');
      console.log(users.rows);

      const expenses = await pool.query(
        `SELECT e.expense_id, e.exp_name, e.e_price, e.e_date, u.us_name as paid_by 
         FROM expance.tblexpencemaster e
         LEFT JOIN expance.tbluser u ON e.e_us_id = u.us_id
         WHERE e.e_fam_id = $1
         ORDER BY e.expense_id ASC`,
        [famId]
      );
      console.log('\n=== 3. Expenses in Master Table ===');
      console.log(expenses.rows);

      const splits = await pool.query(
        `SELECT d.expd_id, d.expd_expe_id, u.us_name as roommate, d.expd_exp_price 
         FROM expance.tblexpence_details d
         JOIN expance.tbluser u ON d.expd_to_user = u.us_id
         WHERE d.expd_fam_id = $1
         ORDER BY d.expd_id ASC`,
        [famId]
      );
      console.log('\n=== 4. Expense Splits in Details Table ===');
      console.log(splits.rows);

      const categories = await pool.query(
        `SELECT exp_id as id, exp_name as name, exp_desc as description 
         FROM expance.tblexpencecategory 
         WHERE exp_name = 'Gym & Fitness'
         ORDER BY exp_id DESC LIMIT 1`
      );
      console.log('\n=== 5. Custom Category Added ===');
      console.log(categories.rows);

      const docs = await pool.query(
        `SELECT doc_id, category, title, account_or_identifier, description 
         FROM expance.tbl_home_documents 
         WHERE fam_id = $1`,
        [famId]
      );
      console.log('\n=== 6. Vault Documents ===');
      console.log(docs.rows);

      const groceries = await pool.query(
        `SELECT item_id, item_name, quantity, estimated_cost, is_purchased 
         FROM expance.tbl_grocery_list 
         WHERE fam_id = $1`,
        [famId]
      );
      console.log('\n=== 7. Pantry / Grocery Items ===');
      console.log(groceries.rows);
    }
  } catch (err) {
    console.error('Database Verification Error:', err.message);
  } finally {
    await pool.end();
  }
}

run();
