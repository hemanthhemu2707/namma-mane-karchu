const { query } = require('../server/dist/config/db');

async function migrate() {
  console.log('Creating expance.tbl_whatsapp_session table if not exists...');
  
  await query(`
    CREATE TABLE IF NOT EXISTS expance.tbl_whatsapp_session (
      session_id SERIAL PRIMARY KEY,
      fam_id INT UNIQUE,
      creds JSONB,
      keys JSONB,
      is_connected BOOLEAN DEFAULT false,
      phone_number VARCHAR(30),
      user_name VARCHAR(100),
      group_jid VARCHAR(100),
      group_name VARCHAR(150),
      auto_send_daily BOOLEAN DEFAULT true,
      auto_send_instant BOOLEAN DEFAULT true,
      send_target VARCHAR(20) DEFAULT 'BOTH',
      last_daily_date VARCHAR(20),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  console.log('✓ expance.tbl_whatsapp_session table created / verified.');

  const res = await query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_schema = 'expance' AND table_name = 'tbl_whatsapp_session'
  `);
  console.log('Columns in tbl_whatsapp_session:', res.rows.map(r => `${r.column_name} (${r.data_type})`));
  process.exit(0);
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
