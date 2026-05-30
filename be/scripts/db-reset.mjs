/**
 * Tạo lại DB project: ngắt session cũ → DROP → CREATE → migrate → seed.
 * Dùng DATABASE_URL (kết nối admin, thường …/postgres) hoặc mặc định postgres/postgres@localhost:5432/postgres.
 */
import 'dotenv/config';
import { execSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const beRoot = join(__dirname, '..');

const ADMIN_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres';
const PROJECT_DB = 'threads_app';

if (!/^[a-zA-Z0-9_]+$/.test(PROJECT_DB)) {
  throw new Error(`Invalid database name: ${PROJECT_DB}`);
}

async function main() {
  const client = new pg.Client({ connectionString: ADMIN_URL, connectionTimeoutMillis: 8000 });
  await client.connect();
  try {
    const r = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [PROJECT_DB]);
    if (r.rowCount > 0) {
      await client.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
        [PROJECT_DB]
      );
      await client.query(`DROP DATABASE ${PROJECT_DB}`);
      console.log('Dropped database:', PROJECT_DB);
    } else {
      console.log('Database did not exist:', PROJECT_DB);
    }

    await client.query(`CREATE DATABASE ${PROJECT_DB}`);
    console.log('Created database:', PROJECT_DB);
    await client.end();
  } catch (e) {
    console.error('db:reset FAIL:', e.message);
    await client.end().catch(() => {});
    process.exit(1);
  }

  execSync('npm run db:migrate', { cwd: beRoot, stdio: 'inherit', shell: true, env: process.env });
  execSync('npm run db:seed', { cwd: beRoot, stdio: 'inherit', shell: true, env: process.env });
  console.log('db:reset hoàn tất (migrate + seed).');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
