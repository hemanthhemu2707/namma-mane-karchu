require('dotenv').config();
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function optimizeDb() {
  console.log('Adding performance indexes to PostgreSQL...');
  
  await pool.query(`
    -- Compound index for fast metrics & ledger pagination
    CREATE INDEX IF NOT EXISTS idx_exp_master_perf 
      ON expance.tblexpencemaster (e_fam_id, e_date DESC, expense_id DESC);

    -- Compound index for active expense filtering
    CREATE INDEX IF NOT EXISTS idx_exp_master_active 
      ON expance.tblexpencemaster (e_fam_id, is_active, e_date DESC);

    -- Category lookups
    CREATE INDEX IF NOT EXISTS idx_exp_master_cat 
      ON expance.tblexpencemaster (e_fam_id, e_catergory_id);

    -- Fast split calculations & user balance joins
    CREATE INDEX IF NOT EXISTS idx_exp_details_perf 
      ON expance.tblexpence_details (expd_fam_id, e_us_id, expd_expe_id);

    -- Settlement history lookups
    CREATE INDEX IF NOT EXISTS idx_settlements_perf 
      ON expance.tbl_settlement_history (fam_id, status, settled_at DESC);

    -- Vault document filtering by category
    CREATE INDEX IF NOT EXISTS idx_documents_perf 
      ON expance.tbl_home_documents (fam_id, category);

    -- Fast family member resolution
    CREATE INDEX IF NOT EXISTS idx_user_roster 
      ON expance.tbluser (us_family_id, us_isactive, us_approve_status);
  `);

  console.log('Running VACUUM ANALYZE...');
  await pool.query('VACUUM ANALYZE expance.tblfamily;');
  await pool.query('VACUUM ANALYZE expance.tbluser;');
  await pool.query('VACUUM ANALYZE expance.tblexpencemaster;');
  await pool.query('VACUUM ANALYZE expance.tblexpence_details;');
  await pool.query('VACUUM ANALYZE expance.tbl_settlement_history;');
  await pool.query('VACUUM ANALYZE expance.tbl_home_documents;');

  console.log('All indexes created and query planner statistics updated successfully!');
  await pool.end();
}

optimizeDb().catch(err => {
  console.error('Error optimizing DB:', err);
  process.exit(1);
});
