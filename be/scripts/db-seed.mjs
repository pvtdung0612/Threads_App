/**
 * Chèn (hoặc làm mới) một bản ghi demo trong log_curl_api — xem be/db/seed.sql.
 */
import 'dotenv/config';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbRoot = join(__dirname, '..', 'db');

const url =
  process.env.LOG_CURL_DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/crawler_thread_4_html_cursor';

async function main() {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 8000 });
  await client.connect();
  try {
    const sql = readFileSync(join(dbRoot, 'seed.sql'), 'utf8').trim();
    if (!sql) throw new Error('seed.sql rỗng');
    await client.query(sql);
    console.log('db:seed hoàn tất (1 dòng __SEED_FAKE__).');
    process.exit(0);
  } catch (e) {
    console.error('db:seed FAIL:', e.message);
    console.error('Chạy trước: npm run db:migrate');
    process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
}

main();
