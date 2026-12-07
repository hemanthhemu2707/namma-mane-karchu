const path = require('path');
const { Client, Pool } = require('pg');
const dotenv = require('dotenv');

// Load root .env first, then server/.env as fallback
dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../server/.env') });

function getPgConfig(overrideUrl) {
  const connectionString = (overrideUrl || process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL (or POSTGRES_URL) environment variable is required.');
  }

  const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  const needsSsl =
    !isLocal &&
    (connectionString.includes('sslmode=require') ||
      connectionString.includes('neon.tech') ||
      connectionString.includes('supabase'));

  return {
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : false
  };
}

function createClient(overrideUrl) {
  return new Client(getPgConfig(overrideUrl));
}

function createPool(overrideUrl) {
  return new Pool(getPgConfig(overrideUrl));
}

module.exports = {
  getPgConfig,
  createClient,
  createPool
};
