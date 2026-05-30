/**
 * skill-db.md: kiểm tra Postgres localhost:5432 postgres/postgres;
 * tạo DB theo tên project nếu chưa có (log ghi vào DB đó, bảng log_curl_api — xem db/schema.sql).
 */
import 'dotenv/config';
import pg from 'pg';

const ADMIN_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres';
const PROJECT_DB = 'crawler_thread_4_html_cursor';

async function ensureDatabase(client, name) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) throw new Error(`Invalid database name: ${name}`);
  const r = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (r.rowCount === 0) {
    await client.query(`CREATE DATABASE ${name}`);
    console.log('Created database:', name);
  } else {
    console.log('Database exists:', name);
  }
}

async function main() {
  const client = new pg.Client({ connectionString: ADMIN_URL, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    const v = await client.query('SELECT version() AS v');
    console.log('Postgres OK:', v.rows[0].v.split(',')[0]);

    await ensureDatabase(client, PROJECT_DB);

    await client.end();

    const appClient = new pg.Client({
      connectionString: `postgresql://postgres:postgres@localhost:5432/${PROJECT_DB}`,
      connectionTimeoutMillis: 4000
    });
    await appClient.connect();
    console.log('Connect project DB OK:', PROJECT_DB);
    await appClient.end();

    process.exit(0);
  } catch (e) {
    console.error('FAIL:', e.message);
    console.error('Bật PostgreSQL hoặc chỉnh DATABASE_URL trong be/.env');
    try {
      await client.end();
    } catch {
      /* */
    }
    process.exit(1);
  }
}

main();
