import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

const { Pool } = pg;

const globalForDb = globalThis as unknown as {
  pool: pg.Pool | undefined;
};

export const pool =
  globalForDb.pool ??
  new Pool({
    host: process.env.SQL_HOST || '127.0.0.1',
    port: Number(process.env.SQL_PORT) || 5432,
    user: process.env.SQL_USER || 'postgres',
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME || 'postgres',
    ssl: false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  });

if (process.env.NODE_ENV !== 'production') {
  globalForDb.pool = pool;
}

pool.on('error', (err) => {
  console.error('Unexpected idle database client error', err);
});

export const db = drizzle(pool, { schema });
