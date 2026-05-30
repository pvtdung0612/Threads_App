import type { Request as PlaywrightRequest } from 'playwright';
import { getLogCurlPool, insertCurlLog } from '../../repositories/logCurlPool.js';
import { shQ } from './shellQuote.js';

const MAX_DATA_RAW = 14_000;
const MAX_CURL_TOTAL = 48_000;

function threadsRelatedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h.includes('threads.net') ||
    h.includes('threads.com') ||
    h.includes('instagram.com') ||
    h.includes('cdninstagram.com') ||
    h.includes('facebook.com') ||
    h.includes('fbcdn.net')
  );
}

export function shouldLogThreadsOutboundRequest(request: PlaywrightRequest): boolean {
  let host = '';
  let pathname = '';
  try {
    const u = new URL(request.url());
    host = u.hostname;
    pathname = u.pathname;
  } catch {
    return false;
  }
  if (!threadsRelatedHost(host)) return false;

  const rt = request.resourceType();
  if (rt === 'fetch' || rt === 'xhr') return true;
  if (rt === 'document' && (host.includes('threads.net') || host.includes('threads.com'))) return true;
  if (rt === 'websocket') return false;
  if (rt === 'image' || rt === 'font' || rt === 'media') return false;
  if (rt === 'stylesheet' || rt === 'script') {
    return pathname.includes('graphql') || pathname.includes('/api/');
  }
  return false;
}

export function playwrightRequestToCurl(request: PlaywrightRequest): string {
  const method = (request.method() || 'GET').toUpperCase();
  const url = request.url();

  const parts = ['curl'];
  if (method !== 'GET' && method !== 'HEAD') parts.push('-X', method);
  parts.push(shQ(url));

  const headers = request.headers() || {};
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase();
    if (lower === 'cookie' || lower === 'authorization') continue;
    if (lower === 'content-length') continue;
    parts.push('-H', shQ(`${name}: ${value}`));
  }

  const rawBody = request.postData();
  if (rawBody && method !== 'GET' && method !== 'HEAD') {
    const body =
      rawBody.length > MAX_DATA_RAW
        ? `${rawBody.slice(0, MAX_DATA_RAW)}\n/* …truncated ${rawBody.length - MAX_DATA_RAW} bytes … */`
        : rawBody;
    parts.push('--data-raw', shQ(body));
  }

  let curl = parts.join(' ');
  if (curl.length > MAX_CURL_TOTAL) {
    curl = `${curl.slice(0, MAX_CURL_TOTAL)}\n/* …curl truncated … */`;
  }
  return curl;
}

function shortApiPath(url: string, max = 180): string {
  try {
    const u = new URL(url);
    const tail = u.pathname + u.search;
    return tail.length > max ? `${tail.slice(0, max)}…` : tail;
  } catch {
    return url.slice(0, max);
  }
}

export function logThreadsOutboundRequest(
  request: PlaywrightRequest,
  triggerLabel: string | null
): boolean {
  if (!getLogCurlPool()) return false;
  if (!shouldLogThreadsOutboundRequest(request)) return false;

  const curl = playwrightRequestToCurl(request);
  const method = (request.method() || 'GET').toUpperCase();
  const apiPath = `Outbound→Threads ${method} ${shortApiPath(request.url())}`;

  void insertCurlLog({
    apiPath,
    curlFromFe: triggerLabel,
    curlOutbound: curl,
    responsePayload: { outbound: true, resourceType: request.resourceType() },
    durationMs: 0
  }).catch((err: Error) => console.error('[threads_outbound_log]', err.message));
  return true;
}
