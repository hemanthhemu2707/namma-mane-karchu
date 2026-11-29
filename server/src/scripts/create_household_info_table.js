const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS expance.tbl_household_info_items (
      item_id SERIAL PRIMARY KEY,
      fam_id INTEGER NOT NULL REFERENCES expance.tblfamily(fam_id) ON DELETE CASCADE,
      title VARCHAR(150) NOT NULL,
      item_value TEXT NOT NULL,
      tag VARCHAR(50) DEFAULT 'GENERAL',
      icon_type VARCHAR(50) DEFAULT 'zap',
      has_copy_button BOOLEAN DEFAULT TRUE,
      action_type VARCHAR(30) DEFAULT 'NONE',
      action_value TEXT,
      is_active INTEGER DEFAULT 1,
      display_order INTEGER DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('Table expance.tbl_household_info_items ensured.');

  const countRes = await pool.query('SELECT COUNT(*) FROM expance.tbl_household_info_items WHERE fam_id = 14');
  if (parseInt(countRes.rows[0].count, 10) === 0) {
    await pool.query(`
      INSERT INTO expance.tbl_household_info_items (fam_id, title, item_value, tag, icon_type, has_copy_button, action_type, action_value, is_active, display_order)
      VALUES 
        (14, 'Electric RR Meter', '#696897', 'ELECTRICITY', 'zap', true, 'NONE', null, 1, 1),
        (14, 'Landlord (Jayalaxmi)', '9876543210', 'CONTACT', 'phone', true, 'CALL', '9876543210', 1, 2),
        (14, 'Referral Key', 'CV0GE', 'GENERAL', 'key', true, 'NONE', null, 1, 3),
        (14, 'Door & Floor', 'Door #402 · Floor #4', 'GENERAL', 'home', false, 'NONE', null, 1, 4)
    `);
    console.log('Seeded initial custom info items for family 14.');
  }

  const all = await pool.query('SELECT * FROM expance.tbl_household_info_items WHERE fam_id = 14 ORDER BY display_order ASC');
  console.log('Current items count:', all.rows.length);
  await pool.end();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
