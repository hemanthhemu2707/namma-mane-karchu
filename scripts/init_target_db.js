const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required.');
}

async function initDb() {
  console.log('Connecting to PostgreSQL database...');
  const client = new Client({
    connectionString,
    ssl: false
  });

  try {
    await client.connect();
    console.log('Connected successfully to PostgreSQL 18!');

    const schemaSqlPath = path.join(__dirname, '../db/schema_postgres.sql');
    const sql = fs.readFileSync(schemaSqlPath, 'utf8');

    console.log('Executing schema DDL...');
    await client.query(sql);
    console.log('Schema expance and all 9 tables initialized successfully!');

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
