// Cloudflare Pages Functions proxy helpers for /api/office and /api/(v2/)?board-public.js.
import { sanitizeOfficePayload } from '../src/data-adapter.js';

const WORKERS_RE = /https?:\/\/[A-Za-z0-9.-]*workers\.dev[^\s"'`]*/gi;
const CB_RE = /^[A-Za-z0-9_.$]{1,64}$/;
const PIN_RE = /^\d{4}$/;

const stripWorkers = (s) => String(s || '').replace(WORKERS_RE, '');

const cors = (extra = {}) => ({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'X-Office-Key, If-None-Match, Accept',
  'Access-Control-Max-Age': '86400',
  'X-Content-Type-Options': 'nosniff',
  ...extra,
});

function safeEq(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (!sa || sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i += 1) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

function coreOfficeTarget(env) {
  const base = String(env?.NEXT_CORE_URL || '').trim().replace(/\/+$/, '');
  if (!base || !/^https?:\/\//i.test(base)) return '';
  return /\/public\/office$/i.test(base) ? base : `${base}/public/office`;
}

function readKey(request, url) {
  return String(url.searchParams.get('k') || request.headers.get('X-Office-Key') || '').trim();
}

export async function handleOfficeProxy({ request, env, fetchImpl = globalThis.fetch }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: cors({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }),
    });
  }
  const target = coreOfficeTarget(env);
  if (!target) {
    return new Response(JSON.stringify({ error: 'NEXT_CORE_URL not configured' }), {
      status: 503,
      headers: cors({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }),
    });
  }
  const u = new URL(request.url);
  const key = readKey(request, u);
  const upHeaders = { Accept: 'application/json' };
  if (key) upHeaders['X-Office-Key'] = key;
  const inm = request.headers.get('If-None-Match');
  if (inm) upHeaders['If-None-Match'] = inm;

  let res;
  try {
    res = await fetchImpl(target, { method: 'GET', headers: upHeaders });
  } catch {
    return new Response(JSON.stringify({ error: 'Upstream unavailable' }), {
      status: 502,
      headers: cors({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }),
    });
  }
  const etag = res.headers?.get?.('etag');
  if (res.status === 304) {
    return new Response(null, {
      status: 304,
      headers: cors({ 'Cache-Control': 'public, max-age=15', ...(etag ? { ETag: etag } : {}) }),
    });
  }
  if (!res.ok) {
    return new Response(JSON.stringify({ error: `Upstream HTTP ${res.status}` }), {
      status: res.status,
      headers: cors({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }),
    });
  }
  let raw;
  try {
    raw = await res.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid upstream JSON' }), {
      status: 502,
      headers: cors({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }),
    });
  }
  const body = stripWorkers(JSON.stringify(sanitizeOfficePayload(raw)));
  return new Response(body, {
    status: 200,
    headers: cors({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=15',
      ...(etag ? { ETag: etag } : {}),
    }),
  });
}

export async function handleBoardPublicJs({ request, env, fetchImpl = globalThis.fetch }) {
  const jsHdr = (extra = {}) => cors({
    'Content-Type': 'application/javascript; charset=utf-8',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    ...extra,
  });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: jsHdr() });
  if (request.method !== 'GET') return new Response('/* Method not allowed */', { status: 405, headers: jsHdr({ 'Cache-Control': 'no-store' }) });

  const u = new URL(request.url);
  const pin = String(u.searchParams.get('pin') || '').trim();
  if (pin) {
    const expected = String(env?.BOSS_PIN || '').trim();
    if (!PIN_RE.test(pin) || !expected || !safeEq(pin, expected)) {
      return new Response('/* invalid pin */', { status: 403, headers: jsHdr({ 'Cache-Control': 'no-store' }) });
    }
  }
  const target = coreOfficeTarget(env);
  if (!target) return new Response('/* core not configured */', { status: 503, headers: jsHdr({ 'Cache-Control': 'no-store' }) });

  const key = readKey(request, u);
  const upHeaders = { Accept: 'application/json' };
  if (key) upHeaders['X-Office-Key'] = key;

  let res;
  try {
    res = await fetchImpl(target, { method: 'GET', headers: upHeaders });
  } catch {
    return new Response('/* upstream unavailable */', { status: 502, headers: jsHdr({ 'Cache-Control': 'no-store' }) });
  }
  if (!res.ok) {
    return new Response(`/* upstream HTTP ${res.status} */`, { status: res.status, headers: jsHdr({ 'Cache-Control': 'no-store' }) });
  }
  let raw;
  try {
    raw = await res.json();
  } catch {
    return new Response('/* invalid upstream JSON */', { status: 502, headers: jsHdr({ 'Cache-Control': 'no-store' }) });
  }

  const safeJson = stripWorkers(JSON.stringify(sanitizeOfficePayload(raw)))
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const cbRaw = String(u.searchParams.get('cb') || '').trim();
  const cb = CB_RE.test(cbRaw) ? cbRaw : '';
  const body = `window.__MUSE_BOARD__=${safeJson};window.__MUSE_V2_BOARD__=window.__MUSE_BOARD__;${cb ? `if(typeof ${cb}==="function")${cb}(window.__MUSE_BOARD__);` : ''}`;
  return new Response(body, {
    status: 200,
    headers: jsHdr({ 'Cache-Control': pin ? 'no-store' : 'public, max-age=15' }),
  });
}
