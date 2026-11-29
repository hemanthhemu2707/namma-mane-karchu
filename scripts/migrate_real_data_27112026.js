const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config({ path: 'server/.env' });

const SQL_DUMP_PATH = 'C:/Users/hemantha.g/.gemini/antigravity/brain/a31d41f1-959e-42be-9582-c9580a5191ca/.user_uploaded/media_1795760950479_d9f353c7.sql';
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('DATABASE_URL is not set in server/.env');
  process.exit(1);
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

async function runMigration() {
  console.log('=== STARTING REAL DATA MIGRATION FROM expance_27112026.sql ===');
  console.log('Connecting to PostgreSQL database...');
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();
  console.log('Connected to PostgreSQL successfully.');

  // 1. Capture existing custom profile enhancements before truncate
  console.log('Backing up custom profile attributes (UPI, WhatsApp, Photos, Cycle)...');
  const existingUsersRes = await client.query('SELECT us_id, us_upi_id, us_whatsapp_no, us_photo FROM expance.tbluser');
  const userCustomMap = new Map();
  for (const u of existingUsersRes.rows) {
    userCustomMap.set(u.us_id, {
      upiId: u.us_upi_id && u.us_upi_id !== 'NA' ? u.us_upi_id : null,
      whatsappNo: u.us_whatsapp_no && u.us_whatsapp_no !== 'NA' ? u.us_whatsapp_no : null,
      photo: u.us_photo || null
    });
  }

  const existingFamRes = await client.query('SELECT fam_id, bill_cycle_start_day, monthly_budget, fam_door_no, fam_floor_no FROM expance.tblfamily WHERE fam_id = 14');
  const fam14Config = existingFamRes.rows[0] || {
    bill_cycle_start_day: 10,
    monthly_budget: 20000.00,
    fam_door_no: 206,
    fam_floor_no: 2
  };

  // 2. Extract statements from dump
  console.log(`Extracting records from ${SQL_DUMP_PATH}...`);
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

  console.log(`Parsed dump stats:`);
  console.log(` - Families: ${families.length}`);
  console.log(` - Users: ${users.length}`);
  console.log(` - Categories: ${categories.length}`);
  console.log(` - Master Expenses: ${expenses.length}`);
  console.log(` - Split Details: ${expenseDetails.length}`);
  console.log(` - OTPs: ${otps.length}`);

  try {
    await client.query('BEGIN');

    // 3. Truncate existing transactional data and core entities
    console.log('\nTruncating existing data tables in PostgreSQL...');
    await client.query(`
      TRUNCATE
        expance.tbl_settlement_history,
        expance.tblexpence_details,
        expance.tblexpencemaster,
        expance.tbluser,
        expance.tblfamily,
        expance.tblexpencecategory,
        expance.tbl_email_otp
      CASCADE;
    `);
    console.log('✓ Old data cleared.');

    // 4. Insert Families
    console.log('\nInserting families...');
    const familyIds = new Set(families.map(f => Number(f[0])));
    if (!familyIds.has(25)) {
      console.log('Adding placeholder for referenced Family 25...');
      families.push([
        25,
        'Archived Household (Family 25)',
        'Migrated household record for users 60 & 61',
        new Date().toISOString(),
        'NA', 'NA', 'NA', 0, 'NA', 'NA', 'NA', 0, 0, 'REF25'
      ]);
    }

    const famRows = families.map(f => {
      const famId = Number(f[0]);
      const cycleStartDay = (famId === 14) ? (fam14Config.bill_cycle_start_day || 10) : 1;
      const budget = (famId === 14) ? (fam14Config.monthly_budget || 20000.00) : 20000.00;
      const doorNo = (famId === 14 && fam14Config.fam_door_no) ? fam14Config.fam_door_no : (Number(f[11]) || 0);
      const floorNo = (famId === 14 && fam14Config.fam_floor_no) ? fam14Config.fam_floor_no : (Number(f[12]) || 0);

      return [
        famId,
        (f[1] || 'NA').trim(),
        f[2] || 'NA',
        parseDateSafe(f[3]),
        f[4] || 'NA',
        f[5] || 'NA',
        f[6] || 'NA',
        Number(f[7]) || 0,
        f[8] || 'NA',
        f[9] || 'NA',
        f[10] || 'NA',
        doorNo,
        floorNo,
        f[13] || `REF${famId}`,
        cycleStartDay,
        budget
      ];
    });

    await batchInsert(client, 'expance.tblfamily', [
      'fam_id', 'fam_name', 'fam_description', 'fam_entry_date',
      'fam_home_name', 'fam_home_location', 'fam_home_photo',
      'fam_electric_bill_number', 'fam_location_map',
      'fam_home_owner_name', 'fam_home_owner_mobile',
      'fam_door_no', 'fam_floor_no', 'fam_ref_key',
      'bill_cycle_start_day', 'monthly_budget'
    ], famRows);
    console.log(`✓ Inserted ${famRows.length} families.`);

    // 5. Insert Users
    console.log('\nInserting users with preserved UPI and profile photos...');
    const userRows = users.map(u => {
      const usId = Number(u[0]);
      const custom = userCustomMap.get(usId) || {};
      const isAdmin = (usId === 40) ? 1 : (Number(u[5]) || 0);
      const approveStatus = (usId === 40) ? 1 : (Number(u[6]) || 1); // Ensure admin user 40 is approved
      const upiId = custom.upiId || (usId === 40 ? '7618725751@ybl' : 'NA');
      const whatsapp = custom.whatsappNo || (usId === 40 ? '7618725751' : 'NA');
      const photo = custom.photo || null;

      return [
        usId,
        u[1] || 'User',
        u[2] || 'NA',
        u[3] || 'NA',
        u[4] || '',
        isAdmin,
        approveStatus,
        Number(u[7]) || null,
        Number(u[8]) || 1,
        u[9] || u[1],
        upiId,
        whatsapp,
        photo
      ];
    });

    await batchInsert(client, 'expance.tbluser', [
      'us_id', 'us_name', 'us_pswd', 'us_phone_number', 'us_email_add',
      'us_is_admin', 'us_approve_status', 'us_family_id', 'us_isactive', 'us_login_name',
      'us_upi_id', 'us_whatsapp_no', 'us_photo'
    ], userRows);
    console.log(`✓ Inserted ${userRows.length} users.`);

    // 6. Insert Categories
    console.log('\nInserting categories...');
    const catRows = categories.map(c => [
      Number(c[0]),
      c[1] || 'General',
      c[2] || ''
    ]);
    await batchInsert(client, 'expance.tblexpencecategory', [
      'exp_id', 'exp_name', 'exp_desc'
    ], catRows);
    console.log(`✓ Inserted ${catRows.length} categories.`);

    // 7. Insert Master Expenses
    console.log('\nInserting master expenses...');
    const expenseIdSet = new Set();
    let totalExpenseAmount = 0;
    const expRows = [];

    for (const e of expenses) {
      const expenseId = Number(e[0]);
      expenseIdSet.add(expenseId);
      const price = Number(e[2]);
      totalExpenseAmount += price;
      const payerId = Number(e[3]);

      expRows.push([
        expenseId,
        parseDateSafe(e[1]),
        price,
        payerId,
        Number(e[4]),
        Number(e[5]),
        e[6] || 'Expense',
        e[7] || '',
        parseDateSafe(e[8]),
        Number(e[9]) || 1,
        payerId // created_by_user_id defaults to payer
      ]);
    }

    await batchInsert(client, 'expance.tblexpencemaster', [
      'expense_id', 'e_date', 'e_price', 'e_us_id', 'e_catergory_id',
      'e_fam_id', 'exp_name', 'e_desc', 'e_entry_date', 'is_active', 'created_by_user_id'
    ], expRows, 100);
    console.log(`✓ Inserted ${expRows.length} master expenses. Total spend: ₹${totalExpenseAmount.toFixed(2)}`);

    // 8. Insert Expense Split Details
    console.log('\nInserting expense splits...');
    let skippedOrphans = 0;
    const splitRows = [];

    for (const d of expenseDetails) {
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

    // 9. Reset PostgreSQL serial sequences
    console.log('\nResetting serial sequences to match max IDs...');
    await client.query(`
      SELECT setval(pg_get_serial_sequence('expance.tblfamily', 'fam_id'), COALESCE(MAX(fam_id), 1)) FROM expance.tblfamily;
      SELECT setval(pg_get_serial_sequence('expance.tbluser', 'us_id'), COALESCE(MAX(us_id), 1)) FROM expance.tbluser;
      SELECT setval(pg_get_serial_sequence('expance.tblexpencecategory', 'exp_id'), COALESCE(MAX(exp_id), 1)) FROM expance.tblexpencecategory;
      SELECT setval(pg_get_serial_sequence('expance.tblexpencemaster', 'expense_id'), COALESCE(MAX(expense_id), 1)) FROM expance.tblexpencemaster;
      SELECT setval(pg_get_serial_sequence('expance.tblexpence_details', 'expd_id'), COALESCE(MAX(expd_id), 1)) FROM expance.tblexpence_details;
    `);
    console.log('✓ Serial sequences reset.');

    await client.query('COMMIT');
    console.log('\n=============================================');
    console.log('🎉 DATA MIGRATION COMMITTED SUCCESSFULLY!');
    console.log('=============================================');

    // 10. Verification report
    const fCount = await client.query('SELECT COUNT(*) FROM expance.tblfamily');
    const uCount = await client.query('SELECT COUNT(*) FROM expance.tbluser');
    const cCount = await client.query('SELECT COUNT(*) FROM expance.tblexpencecategory');
    const eCount = await client.query('SELECT COUNT(*), SUM(e_price) as total FROM expance.tblexpencemaster WHERE is_active = 1');
    const dCount = await client.query('SELECT COUNT(*) FROM expance.tblexpence_details');
    const f14Expenses = await client.query('SELECT COUNT(*), SUM(e_price) as total FROM expance.tblexpencemaster WHERE e_fam_id = 14 AND is_active = 1');

    console.log('\n--- VERIFICATION REPORT ---');
    console.log(`Total Families: ${fCount.rows[0].count}`);
    console.log(`Total Users: ${uCount.rows[0].count}`);
    console.log(`Total Categories: ${cCount.rows[0].count}`);
    console.log(`Total Master Expenses: ${eCount.rows[0].count} (Sum: ₹${Number(eCount.rows[0].total).toFixed(2)})`);
    console.log(`Total Splits: ${dCount.rows[0].count}`);
    console.log(`Family 14 (Sri Raam Nilaya) Expenses: ${f14Expenses.rows[0].count} (Sum: ₹${Number(f14Expenses.rows[0].total).toFixed(2)})`);

    const latestF14 = await client.query('SELECT expense_id, exp_name, e_price, e_date, e_us_id FROM expance.tblexpencemaster WHERE e_fam_id = 14 ORDER BY e_date DESC, expense_id DESC LIMIT 5');
    console.log('\nLatest 5 Expenses for Family 14:');
    console.table(latestF14.rows);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed, rolled back completely!', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigration().catch(console.error);
