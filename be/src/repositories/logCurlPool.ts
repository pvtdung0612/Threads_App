import pg from 'pg';

let pool: pg.Pool | null = null;

const DEFAULT_LOCAL_LOG_DB =
  'postgresql://postgres:postgres@localhost:5432/crawler_thread_4_html_cursor';

export function getLogCurlPool(): pg.Pool | null {
  if (pool !== null) return pool;
  if (String(process.env.DISABLE_LOG_CURL || '').trim() === '1') return null;
  const url =
    process.env.LOG_CURL_DATABASE_URL ||
    process.env.LOG_CURL_DB_URL ||
    DEFAULT_LOCAL_LOG_DB;
  pool = new pg.Pool({
    connectionString: url,
    max: 8,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 4000
  });
  return pool;
}

const MAX_RESPONSE_JSON_BYTES = 280_000;

function shrinkPayloadForLog(payload: unknown): unknown {
  if (payload === undefined || payload === null) return null;
  const str = JSON.stringify(payload);
  if (str.length <= MAX_RESPONSE_JSON_BYTES) return payload;
  if (typeof payload === 'object' && !Array.isArray(payload) && payload !== null) {
    const o = payload as Record<string, unknown>;
    return {
      _log_truncated: true,
      _approx_json_bytes: str.length,
      ok: o.ok,
      error: o.error,
      query: o.query,
      username: o.username,
      count: o.count,
      warnings: o.warnings
    };
  }
  return { _log_truncated: true, _approx_json_bytes: str.length };
}

export interface CurlLogInsertRow {
  apiPath: string;
  curlFromFe: string | null;
  curlOutbound: string | null;
  responsePayload: unknown;
  durationMs: number;
}

export async function insertCurlLog(row: CurlLogInsertRow): Promise<void> {
  const p = getLogCurlPool();
  if (!p) return;
  const payload = shrinkPayloadForLog(row.responsePayload ?? null);
  try {
    await p.query(
      `INSERT INTO log_curl_api (api_path, curl_from_fe, curl_outbound, response_payload, duration_ms)
       VALUES ($1, $2, $3, $4::jsonb, $5)`,
      [
        row.apiPath,
        row.curlFromFe,
        row.curlOutbound,
        JSON.stringify(payload),
        row.durationMs
      ]
    );
  } catch (e: unknown) {
    const err = e as { code?: string; message?: string };
    console.error('[log_curl_api] INSERT failed:', err.code || '', err.message);
    throw e;
  }
}
