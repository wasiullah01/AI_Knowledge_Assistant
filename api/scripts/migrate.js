import { readFile } from 'node:fs/promises';
import { Client } from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL must be configured before running migrations');
}

const client = new Client({ connectionString });

try {
  await client.connect();
  const migration = await readFile(
    new URL('../database/migrations/001_create_users.sql', import.meta.url),
    'utf8',
  );
  await client.query(migration);
  console.log('Applied 001_create_users.sql');
} finally {
  await client.end();
}
