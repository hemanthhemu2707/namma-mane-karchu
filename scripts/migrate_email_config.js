const { Pool } = require('pg');
require('dotenv').config({ path: 'F:/Personal/FamilyExpenseTracker/server/.env' });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  await pool.query(`
    ALTER TABLE expance.tbl_admin_email_config
    ADD COLUMN IF NOT EXISTS daily_digest_enabled BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS instant_expense_email_enabled BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS morning_digest_time VARCHAR(10) DEFAULT '08:00',
    ADD COLUMN IF NOT EXISTS evening_digest_time VARCHAR(10) DEFAULT '20:00',
    ADD COLUMN IF NOT EXISTS last_morning_digest_date VARCHAR(20),
    ADD COLUMN IF NOT EXISTS last_evening_digest_date VARCHAR(20)
  `);
  console.log('✓ Successfully ensured daily digest columns in tbl_admin_email_config');
  const cols = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_schema = 'expance' AND table_name = 'tbl_admin_email_config'`);
  console.log('Columns now:', cols.rows.map(r => r.column_name));
  await pool.end();
}
migrate().catch(err => {
  console.error(err);
  process.exit(1);
});
