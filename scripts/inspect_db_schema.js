require('dotenv').config({ path: 'server/.env' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const res = await pool.query(`
    SELECT table_name, column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'expance'
    ORDER BY table_name, ordinal_position
  `);

  const tables = {};
  for (const r of res.rows) {
    if (!tables[r.table_name]) tables[r.table_name] = [];
    tables[r.table_name].push(r.column_name);
  }

  console.log('Tables and columns in expance schema:');
  console.log(JSON.stringify(tables, null, 2));

  // Also check existing user passwords or custom values for Sri Raam Nilaya (Family 14)
  const users = await pool.query('SELECT us_id, us_name, us_email_add, us_upi_id, us_whatsapp_no, us_photo IS NOT NULL as has_photo FROM expance.tbluser WHERE us_family_id = 14');
  console.log('\nCurrent Family 14 users:', users.rows);

  const fam = await pool.query('SELECT * FROM expance.tblfamily WHERE fam_id = 14');
  console.log('\nCurrent Family 14 config:', fam.rows[0]);

  await pool.end();
}

run().catch(console.error);
