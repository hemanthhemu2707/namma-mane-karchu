const fs = require('fs');
const path = require('path');
const { createClient } = require('./db_client');

async function initDb() {
  console.log('Connecting to PostgreSQL database...');
  const client = createClient();

  try {
    await client.connect();
    console.log('Connected successfully to PostgreSQL!');

    const schemaSqlPath = path.join(__dirname, '../db/schema_postgres.sql');
    const sql = fs.readFileSync(schemaSqlPath, 'utf8');

    console.log('Executing schema DDL...');
    await client.query(sql);
    console.log('Schema expance and all 17 tables initialized successfully!');

    // Verify created tables
    const res = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'expance'
      ORDER BY table_name;
    `);

    console.log('\nVerified tables in schema "expance":');
    res.rows.forEach(r => console.log(' - ' + r.table_name));

  } catch (err) {
    console.error('Error initializing database:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

initDb();
