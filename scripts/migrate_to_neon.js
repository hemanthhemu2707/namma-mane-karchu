const fs = require('fs');
const path = require('path');
const { createClient } = require('./db_client');

const TABLES_IN_ORDER = [
  { name: 'tblfamily', pk: 'fam_id' },
  { name: 'tbluser', pk: 'us_id' },
  { name: 'tblexpencecategory', pk: 'exp_id' },
  { name: 'tbl_trips_events', pk: 'id' },
  { name: 'tblexpencemaster', pk: 'expense_id' },
  { name: 'tblexpence_details', pk: 'expd_id' },
  { name: 'tbl_email_otp', pk: 'otp_id' },
  { name: 'tbl_settlement_history', pk: 'settle_id' },
  { name: 'tbl_home_documents', pk: 'doc_id' },
  { name: 'tbl_admin_email_config', pk: 'config_id' },
  { name: 'tbl_grocery_list', pk: 'item_id' },
  { name: 'tbl_household_info_items', pk: 'item_id' },
  { name: 'tbl_push_subscriptions', pk: 'sub_id' },
  { name: 'tbl_recurring_bills', pk: 'id' },
  { name: 'tbl_savings_pots', pk: 'id' },
  { name: 'tbl_savings_contributions', pk: 'id' },
  { name: 'tbl_whatsapp_session', pk: 'session_id' }
];

async function migrate() {
  const sourceUrl = process.env.SOURCE_DATABASE_URL || process.env.OLD_DATABASE_URL;
  const targetUrl = process.env.TARGET_DATABASE_URL || process.env.DATABASE_URL;

  if (!sourceUrl || !targetUrl) {
    throw new Error('Both SOURCE_DATABASE_URL and TARGET_DATABASE_URL (or DATABASE_URL) are required.');
  }
  if (sourceUrl === targetUrl) {
    throw new Error('SOURCE_DATABASE_URL and TARGET_DATABASE_URL cannot be identical.');
  }

  const source = createClient(sourceUrl);
  const target = createClient(targetUrl);

  try {
    console.log('Connecting to source PostgreSQL...');
    await source.connect();
    console.log('Connecting to target Neon PostgreSQL...');
    await target.connect();

    // 1. Initialize schema on target
    const schemaPath = path.join(__dirname, '../db/schema_postgres.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    console.log('Applying full schema DDL to target Neon DB...');
    await target.query(schemaSql);
    console.log('Schema initialized.');

    // 2. Copy data table by table inside a single target transaction
    await target.query('BEGIN');

    for (const table of TABLES_IN_ORDER) {
      const colInfo = await target.query(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'expance' AND table_name = $1
         ORDER BY ordinal_position`,
        [table.name]
      );

      const columns = colInfo.rows.map(r => r.column_name);
      const jsonbCols = new Set(
        colInfo.rows.filter(r => r.data_type === 'jsonb').map(r => r.column_name)
      );

      const selectCols = columns.map(c => `"${c}"`).join(', ');
      const sourceRes = await source.query(
        `SELECT ${selectCols} FROM expance."${table.name}" ORDER BY "${table.pk}" ASC`
      );
      const rows = sourceRes.rows;

      if (rows.length > 0) {
        const batchSize = 150;
        for (let i = 0; i < rows.length; i += batchSize) {
          const batch = rows.slice(i, i + batchSize);
          const values = [];
          const placeholders = [];
          let paramIdx = 1;

          for (const row of batch) {
            const rowPlaceholders = [];
            for (const col of columns) {
              let val = row[col];
              if (jsonbCols.has(col) && val !== null && val !== undefined) {
                val = JSON.stringify(val);
              }
              values.push(val);
              rowPlaceholders.push(`$${paramIdx++}`);
            }
            placeholders.push(`(${rowPlaceholders.join(', ')})`);
          }

          await target.query(
            `INSERT INTO expance."${table.name}" (${selectCols})
             VALUES ${placeholders.join(', ')}
             ON CONFLICT ("${table.pk}") DO NOTHING`,
            values
          );
        }
      }

      // Sync identity/serial sequence
      await target.query(
        `SELECT setval(
           pg_get_serial_sequence('expance.${table.name}', '${table.pk}'),
           COALESCE((SELECT MAX("${table.pk}") FROM expance."${table.name}"), 1),
           (SELECT COUNT(*) > 0 FROM expance."${table.name}")
         )`
      );

      console.log(`Migrated ${table.name}: ${rows.length} rows`);
    }

    await target.query('COMMIT');
    console.log('\nTransaction committed! Verifying row counts...');

    // 3. Verify row counts side-by-side
    let mismatch = false;
    for (const table of TABLES_IN_ORDER) {
      const sCount = await source.query(`SELECT COUNT(*)::int AS c FROM expance."${table.name}"`);
      const tCount = await target.query(`SELECT COUNT(*)::int AS c FROM expance."${table.name}"`);
      const sc = sCount.rows[0].c;
      const tc = tCount.rows[0].c;
      const status = sc === tc ? 'OK' : 'MISMATCH';
      if (sc !== tc) mismatch = true;
      console.log(`  ${table.name.padEnd(28)} source=${String(sc).padStart(5)} | neon=${String(tc).padStart(5)} [${status}]`);
    }

    if (mismatch) {
      throw new Error('Row count mismatch detected between source and Neon target!');
    }
    console.log('\nAll 17 tables migrated and verified cleanly on Neon DB!');
  } catch (err) {
    try {
      await target.query('ROLLBACK');
    } catch (_) {}
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await source.end();
    await target.end();
  }
}

migrate();
