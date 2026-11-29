const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  console.log('Connecting to database...');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS expance.tbl_push_subscriptions (
      sub_id SERIAL PRIMARY KEY,
      us_id INTEGER NOT NULL REFERENCES expance.tbluser(us_id) ON DELETE CASCADE,
      fam_id INTEGER NOT NULL REFERENCES expance.tblfamily(fam_id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('Table expance.tbl_push_subscriptions created / ensured successfully.');

  const res = await pool.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_schema = 'expance' AND table_name = 'tbl_push_subscriptions';
  `);
  console.log('Columns in expance.tbl_push_subscriptions:', res.rows.map(r => r.column_name).join(', '));

  await pool.end();
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
