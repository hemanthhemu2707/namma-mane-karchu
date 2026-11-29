const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config();

const SQL_DUMP_PATH = process.env.SQL_DUMP_PATH || './dump.sql';
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required.');
}

function extractStatements(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const statements = [];
  let current = '';
  let inString = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];

    if (char === "'") {
      if (inString && i + 1 < content.length && content[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      inString = !inString;
      current += char;
    } else if (char === '\n' && !inString) {
      const trimmed = current.trim();
      if (trimmed.startsWith('INSERT INTO') && trimmed.endsWith(')')) {
        statements.push(trimmed);
      }
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim().startsWith('INSERT INTO') && current.trim().endsWith(')')) {
    statements.push(current.trim());
  }
  return statements;
}

function cleanToken(token) {
  if (!token) return null;
  token = token.trim();
  if (token.toUpperCase() === 'NULL') return null;

  const castMatch = token.match(/CAST\(N?'([^']+)'\s+AS\s+DateTime\)/i);
  if (castMatch) {
    return castMatch[1];
  }

  if (token.startsWith("N'") && token.endsWith("'")) {
    return token.slice(2, -1).replace(/''/g, "'");
  }
  if (token.startsWith("'") && token.endsWith("'")) {
    return token.slice(1, -1).replace(/''/g, "'");
  }

  const num = Number(token);
  if (!isNaN(num) && token !== '') {
    return num;
  }

  return token;
}

function parseValues(valStr) {
  const tokens = [];
  let current = '';
  let inString = false;
  let inParens = 0;

  for (let i = 0; i < valStr.length; i++) {
    const char = valStr[i];

    if (char === "'" && (i === 0 || valStr[i - 1] !== '\\')) {
      if (inString && i + 1 < valStr.length && valStr[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      inString = !inString;
      current += char;
    } else if (char === '(' && !inString) {
      inParens++;
      current += char;
    } else if (char === ')' && !inString) {
      inParens--;
      current += char;
    } else if (char === ',' && !inString && inParens === 0) {
      tokens.push(cleanToken(current));
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim().length > 0) {
    tokens.push(cleanToken(current));
  }
  return tokens;
}

function parseDateSafe(val) {
  if (!val) return new Date();
  const d = new Date(val);
  return isNaN(d.getTime()) ? new Date() : d;
}

async function batchInsert(client, table, columns, rows, batchSize = 100) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const valueClauses = [];
    const flatParams = [];
    let pIdx = 1;

    for (const row of chunk) {
      const placeholders = [];
      for (const val of row) {
        placeholders.push(`$${pIdx++}`);
        flatParams.push(val);
      }
      valueClauses.push(`(${placeholders.join(', ')})`);
    }

    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${valueClauses.join(', ')} ON CONFLICT DO NOTHING;`;
    await client.query(sql, flatParams);
  }
}

async function migrate() {
  console.log('Connecting to target PostgreSQL (5.231.2.131:10241)...');
  const client = new Client({ connectionString, ssl: false });
  await client.connect();
  console.log('Connected to PostgreSQL successfully!');

  console.log('Extracting SQL statements from dump...');
  const statements = extractStatements(SQL_DUMP_PATH);

  const families = [];
  const users = [];
  const categories = [];
  const expenses = [];
  const expenseDetails = [];
  const otps = [];

  for (const stmt of statements) {
    const vIdx = stmt.indexOf('VALUES (');
    if (vIdx === -1) continue;
    const tablePart = stmt.substring(0, vIdx);
    const valPart = stmt.substring(vIdx + 8, stmt.lastIndexOf(')'));
    const vals = parseValues(valPart);

    if (tablePart.includes('[tblfamily]')) {
      families.push(vals);
    } else if (tablePart.includes('[tbluser]')) {
      users.push(vals);
    } else if (tablePart.includes('[tblexpencecategory]')) {
      categories.push(vals);
    } else if (tablePart.includes('[tblexpencemaster]')) {
      expenses.push(vals);
    } else if (tablePart.includes('[tblexpence_details]')) {
      expenseDetails.push(vals);
    } else if (tablePart.includes('[tbl_email_otp]')) {
      otps.push(vals);
    }
  }

  console.log(`Parsed records from dump:`);
  console.log(` - Families: ${families.length}`);
  console.log(` - Users: ${users.length}`);
  console.log(` - Categories: ${categories.length}`);
  console.log(` - Master Expenses: ${expenses.length}`);
  console.log(` - Expense Details: ${expenseDetails.length}`);
  console.log(` - Email OTPs: ${otps.length}`);

  try {
    await client.query('BEGIN');

    // Clean existing tables in schema expance
    console.log('Clearing old migration data...');
    await client.query('TRUNCATE expance.tbl_settlement_history, expance.tbl_home_documents, expance.tblexpence_details, expance.tblexpencemaster, expance.tbluser, expance.tblfamily, expance.tblexpencecategory CASCADE');

    // 1. Insert Families
    console.log('\nMigrating families...');
    const familyIds = new Set(families.map(f => Number(f[0])));
    if (!familyIds.has(25)) {
      console.log('Creating placeholder for missing referenced Family 25...');
      families.push([
        25,
        'Archived Household (Family 25)',
        'Migrated household record for users 60 & 61',
        new Date().toISOString(),
        'NA', 'NA', 'NA', 0, 'NA', 'NA', 'NA', 0, 0, 'REF25'
      ]);
    }

    const famRows = families.map(f => [
      Number(f[0]),
      f[1] || 'NA',
      f[2] || 'NA',
      parseDateSafe(f[3]),
      f[4] || 'NA',
      f[5] || 'NA',
      f[6] || 'NA',
      Number(f[7]) || 0,
      f[8] || 'NA',
      f[9] || 'NA',
      f[10] || 'NA',
      Number(f[11]) || 0,
      Number(f[12]) || 0,
      f[13] || `REF${f[0]}`
    ]);
    await batchInsert(client, 'expance.tblfamily', [
      'fam_id', 'fam_name', 'fam_description', 'fam_entry_date',
      'fam_home_name', 'fam_home_location', 'fam_home_photo',
      'fam_electric_bill_number', 'fam_location_map',
      'fam_home_owner_name', 'fam_home_owner_mobile',
      'fam_door_no', 'fam_floor_no', 'fam_ref_key'
    ], famRows);
    console.log(`✓ Inserted ${families.length} families.`);

    // 2. Insert Users
    console.log('\nMigrating users...');
    const userRows = users.map(u => [
      Number(u[0]),
      u[1] || 'User',
      u[2] || 'NA',
      u[3] || 'NA',
      u[4] || '',
      Number(u[5]) || 0,
      Number(u[6]) || 1,
      Number(u[7]) || null,
      Number(u[8]) || 1,
      u[9] || u[1]
    ]);
    await batchInsert(client, 'expance.tbluser', [
      'us_id', 'us_name', 'us_pswd', 'us_phone_number', 'us_email_add',
      'us_is_admin', 'us_approve_status', 'us_family_id', 'us_isactive', 'us_login_name'
    ], userRows);
    console.log(`✓ Inserted ${users.length} users.`);

    // 3. Insert Categories
    console.log('\nMigrating categories...');
    const catRows = categories.map(c => [
      Number(c[0]),
      c[1] || 'General',
      c[2] || ''
    ]);
    await batchInsert(client, 'expance.tblexpencecategory', [
      'exp_id', 'exp_name', 'exp_desc'
    ], catRows);
    console.log(`✓ Inserted ${categories.length} categories.`);

    // 4. Insert Master Expenses
    console.log('\nMigrating master expenses...');
    const expenseIdSet = new Set();
    let totalExpenseAmount = 0;
    const expRows = [];

    for (const e of expenses) {
      const expenseId = Number(e[0]);
      expenseIdSet.add(expenseId);
      const price = Number(e[2]);
      totalExpenseAmount += price;

      expRows.push([
        expenseId,
        parseDateSafe(e[1]),
        price,
        Number(e[3]),
        Number(e[4]),
        Number(e[5]),
        e[6] || 'Expense',
        e[7] || '',
        parseDateSafe(e[8]),
        Number(e[9]) || 1
      ]);
    }
    await batchInsert(client, 'expance.tblexpencemaster', [
      'expense_id', 'e_date', 'e_price', 'e_us_id', 'e_catergory_id',
      'e_fam_id', 'exp_name', 'e_desc', 'e_entry_date', 'is_active'
    ], expRows, 100);
    console.log(`✓ Inserted ${expenses.length} master expenses. Total: ₹${totalExpenseAmount.toFixed(2)}`);

    // 5. Insert Expense Split Details (filtering 51 orphan records)
    console.log('\nMigrating expense details (splits)...');
    let skippedOrphans = 0;
    const splitRows = [];

    for (const d of expenseDetails) {
      // In MSSQL: [expd_id], [expd_expe_id], [e_us_id], [expd_exp_price], [expd_fam_id], [expd_entry_date], [expd_to_user]
      const expdId = Number(d[0]);
      const parentExpenseId = Number(d[1]);
      const splitUserId = Number(d[2]);
      const splitPrice = Number(d[3]);
      const splitFamId = Number(d[4]);
      const splitDate = parseDateSafe(d[5]);
      const splitToUser = Number(d[6]);

      if (!expenseIdSet.has(parentExpenseId)) {
        skippedOrphans++;
        continue;
      }

      splitRows.push([
        expdId,
        parentExpenseId,
        splitUserId,
        splitPrice,
        splitFamId,
        splitDate,
        splitToUser
      ]);
    }

    await batchInsert(client, 'expance.tblexpence_details', [
      'expd_id', 'expd_expe_id', 'e_us_id', 'expd_exp_price', 'expd_fam_id', 'expd_entry_date', 'expd_to_user'
    ], splitRows, 150);

    console.log(`✓ Inserted ${splitRows.length} splits (Skipped ${skippedOrphans} orphan rows referencing deleted expenses).`);

    // 6. Reset Sequences
    console.log('\nResetting identity sequences...');
    await client.query(`
      SELECT setval(pg_get_serial_sequence('expance.tblfamily', 'fam_id'), COALESCE(MAX(fam_id), 1)) FROM expance.tblfamily;
      SELECT setval(pg_get_serial_sequence('expance.tbluser', 'us_id'), COALESCE(MAX(us_id), 1)) FROM expance.tbluser;
      SELECT setval(pg_get_serial_sequence('expance.tblexpencecategory', 'exp_id'), COALESCE(MAX(exp_id), 1)) FROM expance.tblexpencecategory;
      SELECT setval(pg_get_serial_sequence('expance.tblexpencemaster', 'expense_id'), COALESCE(MAX(expense_id), 1)) FROM expance.tblexpencemaster;
      SELECT setval(pg_get_serial_sequence('expance.tblexpence_details', 'expd_id'), COALESCE(MAX(expd_id), 1)) FROM expance.tblexpence_details;
    `);
    console.log('✓ Identity sequences reset successfully.');

    await client.query('COMMIT');
    console.log('\n🎉 ALL DATA MIGRATION COMMITTED SUCCESSFULLY!');

    // Verification queries
    console.log('\n--- TARGET POSTGRESQL VERIFICATION REPORT ---');
    const fCount = await client.query('SELECT COUNT(*) FROM expance.tblfamily');
    const uCount = await client.query('SELECT COUNT(*) FROM expance.tbluser');
    const cCount = await client.query('SELECT COUNT(*) FROM expance.tblexpencecategory');
    const eCount = await client.query('SELECT COUNT(*), SUM(e_price) as total FROM expance.tblexpencemaster');
    const dCount = await client.query('SELECT COUNT(*) FROM expance.tblexpence_details');

    console.log(`Families in DB: ${fCount.rows[0].count}`);
    console.log(`Users in DB: ${uCount.rows[0].count}`);
    console.log(`Categories in DB: ${cCount.rows[0].count}`);
    console.log(`Master Expenses in DB: ${eCount.rows[0].count}, Total Sum: ₹${Number(eCount.rows[0].total).toFixed(2)}`);
    console.log(`Expense Splits in DB: ${dCount.rows[0].count}`);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed, rolled back!', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

migrate();
