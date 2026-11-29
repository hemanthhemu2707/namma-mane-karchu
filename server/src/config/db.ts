import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

// Ensure TLS self-signed / cloud intermediate certificates don't throw "unable to verify the first certificate"
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const rawConnectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!rawConnectionString?.trim()) {
  throw new Error('DATABASE_URL (or POSTGRES_URL) must be configured before starting the API.');
}

const connectionString = rawConnectionString.trim();

export const pool = new Pool({
  connectionString,
  ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
    ? false
    : { rejectUnauthorized: false },
  max: 8,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

export const query = async <T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> => {
  const start = Date.now();
  try {
    const res = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV === 'development') {
      console.log('Executed query', { text: text.substring(0, 100), duration, rows: res.rowCount });
    }
    return res;
  } catch (error) {
    console.error('Database query error:', { text, error });
    throw error;
  }
};

export const getClient = async (): Promise<PoolClient> => {
  const client = await pool.connect();
  return client;
};

export default {
  pool,
  query,
  getClient
};
