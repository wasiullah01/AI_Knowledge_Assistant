import { readdir, readFile } from 'node:fs/promises';
import { Client } from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL must be configured before running migrations');
}

const client = new Client({ connectionString });

try {
  await client.connect();
  const migrationsDirectory = new URL('../database/migrations/', import.meta.url);
  const migrations = (await readdir(migrationsDirectory))
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort();

  for (const migrationFile of migrations) {
    const migration = await readFile(
      new URL(migrationFile, migrationsDirectory),
      'utf8',
    );
    await client.query(migration);
    console.log(`Applied ${migrationFile}`);
  }
} finally {
  await client.end();
}
