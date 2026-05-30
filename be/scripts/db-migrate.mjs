/**
 * Áp dụng be/db/schema.sql + các file be/db/migrations/*.sql (theo tên sắp xếp).
 * Chuỗi kết nối: LOG_CURL_DATABASE_URL hoặc mặc định DB project localhost.
 */
import 'dotenv/config';
import { readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbRoot = join(__dirname, '..', 'db');

const url =
  process.env.LOG_CURL_DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/crawler_thread_4_html_cursor';

async function runSql(client, label, sql) {
  const trimmed = sql.trim();
  if (!trimmed) return;
  await client.query(trimmed);
  console.log('OK:', label);
}

async function main() {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 8000 });
  await client.connect();
  try {
    const schema = readFileSync(join(dbRoot, 'schema.sql'), 'utf8');
    await runSql(client, 'schema.sql', schema);

    let extra = [];
    try {
      extra = readdirSync(join(dbRoot, 'migrations'))
        .filter((f) => /^\d+_.*\.sql$/i.test(f))
        .sort();
    } catch {
      /* no migrations dir */
    }
    for (const f of extra) {
      const sql = readFileSync(join(dbRoot, 'migrations', f), 'utf8');
      await runSql(client, `migrations/${f}`, sql);
    }

    console.log('db:migrate hoàn tất.');
    process.exit(0);
  } catch (e) {
    console.error('db:migrate FAIL:', e.message);
    process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
}

main();
