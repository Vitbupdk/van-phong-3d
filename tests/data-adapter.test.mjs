import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isBoardStale, buildBoardScriptUrl, buildOfficeUrl, sanitizeOfficePayload,
  fetchOfficePublic, createOfficeClient, formatOfficeError,
  createDemoOfficeSnapshot, DEMO_SCENARIO_COUNT, normalizeBoardData, createPoller,
} from '../src/data-adapter.js';
import {
  DEFAULT_HUB_URL, DEFAULT_OFFICE_API, NEXT_ROSTER, AGENT_STATES, ZONE_ORDER,
  POLL_PUBLIC_MS, OFFICE_CACHE_TTL_MS, STALE_THRESHOLD_SEC, OFFLINE_THRESHOLD_SEC,
} from '../src/constants.js';

const NOW = 1_800_000_000;

test('constants match the 10-agent NEXT / 8-state / 9-zone contract', () => {
  assert.equal(POLL_PUBLIC_MS, 30_000);
  assert.equal(STALE_THRESHOLD_SEC, 180);
  assert.equal(OFFLINE_THRESHOLD_SEC, 300);
  assert.equal(NEXT_ROSTER.length, 10);
  assert.deepEqual(
    NEXT_ROSTER.map((a) => a.agent_id),
    ['Bep', 'U', 'Vit', 'Bup', 'Lumi', 'Aria', 'QA', 'AntiHome', 'AntiWork', 'Mate20X'],
  );
  assert.equal(new Set(NEXT_ROSTER.map((a) => a.color)).size, 10, 'distinct colors');
  assert.equal(AGENT_STATES.length, 8);
  assert.equal(ZONE_ORDER.length, 9);
  for (const a of NEXT_ROSTER) {
    assert.ok(a.name && a.role && a.slug, a.agent_id);
    if (a.isDevice) assert.equal(a.modelPath, null, a.agent_id);
    else { assert.ok(a.modelPath.endsWith('.glb'), a.agent_id); assert.equal(a.gender, 'F', a.agent_id); }
    assert.equal(a.avatarPath, `assets/avatars/${a.agent_id}.webp`);
  }
  assert.equal(NEXT_ROSTER.filter((a) => !a.isDevice).length, 9, '9 female human characters');
  assert.equal(NEXT_ROSTER.find((a) => a.agent_id === 'Mate20X').isDevice, true, 'Mate20X is a device icon, not human');
  assert.equal(NEXT_ROSTER.find((a) => a.agent_id === 'QA').zone, 'qa');
  assert.equal(NEXT_ROSTER.find((a) => a.agent_id === 'Bep').zone, 'coord');
  assert.equal(NEXT_ROSTER.find((a) => a.agent_id === 'Mate20X').zone, 'server');
});

test('isBoardStale handles NEXT at (ms) and legacy generated_at (s)', () => {
  assert.equal(isBoardStale(null, NOW), false);
  assert.equal(isBoardStale({ stale: true, at: NOW * 1000 }, NOW), true);
  assert.equal(isBoardStale({ at: (NOW - 180) * 1000 }, NOW), false);
  assert.equal(isBoardStale({ at: (NOW - 181) * 1000 }, NOW), true);
  assert.equal(isBoardStale({ generated_at: NOW - 60 }, NOW), false);
});

test('buildBoardScriptUrl encodes parameters safely', () => {
  assert.equal(
    buildBoardScriptUrl(undefined, 'a b&c', 42),
    `${DEFAULT_HUB_URL}/api/v2/board-public.js?k=a%20b%26c&b=42`,
  );
  assert.equal(buildBoardScriptUrl('https://hub.example/', 'k1', 7), 'https://hub.example/api/v2/board-public.js?k=k1&b=7');
});

test('createDemoOfficeSnapshot covers all 8 canonical states across scenarios & leaks no secrets', () => {
  assert.equal(DEMO_SCENARIO_COUNT, 8);
  const d0 = createDemoOfficeSnapshot(0, NOW);
  assert.equal(d0.agents.length, 10);
  assert.equal(d0.nodes.length, 2);
  const s0 = new Set(d0.agents.map((a) => a.state));
  for (const st of AGENT_STATES) assert.ok(s0.has(st), `scenario 0 includes state ${st}`);
  assert.doesNotMatch(JSON.stringify(d0), /pin|secret|token|password/i);
  for (let i = 0; i < DEMO_SCENARIO_COUNT; i++) {
    const di = createDemoOfficeSnapshot(i, NOW);
    assert.equal(di.agents.length, 10);
    assert.ok(di.scenarioLabel);
  }
});

test('normalizeBoardData maps NEXT /public/office payload accurately with NO Telegram URLs in public mode', () => {
  const raw = createDemoOfficeSnapshot(0, NOW);
  const n = normalizeBoardData(raw, { mode: 'public', nowSec: NOW });
  assert.equal(n.agents.length, 10);
  const by = Object.fromEntries(n.agents.map((a) => [a.agent_id, a]));
  assert.equal(by.Bep.state, 'working');
  assert.equal(by.QA.state, 'reviewing');
  assert.equal(by.Vit.state, 'queued');
  assert.equal(by.Lumi.state, 'idle');
  assert.ok(by.Lumi.displayZone === 'sofa' || by.Lumi.displayZone === 'coffee');
  assert.equal(by.Bup.state, 'waiting_operator');
  assert.equal(by.Aria.state, 'blocked');
  assert.equal(by.Mate20X.state, 'quota_locked');
  assert.equal(by.Mate20X.quotaReset, '01:30 VN');
  assert.equal(by.AntiWork.state, 'offline');
  assert.equal(n.waitingApproval.length, 1);
  assert.equal(n.alerts.length, 1);
  assert.doesNotMatch(JSON.stringify(n), /t\.me/);
});

test('normalizeBoardData forces offline when lastSeen exceeds 5 minutes (except quota_locked)', () => {
  const raw = {
    at: NOW * 1000,
    agents: [
      { id: 'U', state: 'working', lastSeen: (NOW - 350) * 1000 },
      { id: 'Mate20X', state: 'quota_locked', quotaReset: '02:00 VN', lastSeen: (NOW - 500) * 1000 },
    ],
    nodes: [{ id: 'pc', state: 'down', lastSeen: (NOW - 700) * 1000 }],
    alerts: [{ kind: 'node_down', target: 'pc', since: (NOW - 700) * 1000 }],
  };
  const n = normalizeBoardData(raw, { mode: 'public', nowSec: NOW });
  assert.equal(n.agents.find((a) => a.agent_id === 'U').state, 'offline');
  assert.equal(n.agents.find((a) => a.agent_id === 'Mate20X').state, 'quota_locked');
  assert.equal(n.nodes[0].state, 'down');
});

test('normalizeBoardData tolerates empty / stale payloads', () => {
  const n = normalizeBoardData(null, { nowSec: NOW });
  assert.equal(n.agents.length, 10);
  assert.ok(n.agents.every((a) => a.state === 'offline'));
  const s = normalizeBoardData({ at: (NOW - 400) * 1000, agents: [] }, { nowSec: NOW });
  assert.equal(s.stale, true);
  assert.equal(s.dataAgeSec, 400);
});

test('createPoller stops while hidden and resumes when visible', async () => {
  const listeners = {};
  const doc = { hidden: false, addEventListener: (e, f) => { listeners[e] = f; }, removeEventListener: (e) => { delete listeners[e]; } };
  let ticks = 0;
  const p = createPoller({ getIntervalMs: () => 20, onTick: () => { ticks += 1; }, doc });
  p.start();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(ticks, 1);
  assert.equal(p.hasTimer(), true);
  doc.hidden = true;
  listeners.visibilitychange();
  assert.equal(p.hasTimer(), false);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(ticks, 1, 'no ticks while hidden');
  doc.hidden = false;
  listeners.visibilitychange();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(ticks >= 2, 'resumes on visible');
  p.stop();
  assert.equal(p.hasTimer(), false);
  assert.equal(listeners.visibilitychange, undefined);
});

test('buildOfficeUrl normalizes origin and rejects unsafe schemes', () => {
  assert.equal(DEFAULT_OFFICE_API, 'https://muse-next-core.musenext-spike-7k3q.workers.dev/public/office');
  assert.equal(buildOfficeUrl(''), DEFAULT_OFFICE_API);
  assert.equal(buildOfficeUrl('https://core.example/'), 'https://core.example/public/office');
  assert.equal(buildOfficeUrl('https://core.example/public/office'), 'https://core.example/public/office');
  assert.equal(buildOfficeUrl('https://van-phong-3d.pages.dev/api/office'), 'https://van-phong-3d.pages.dev/api/office');
  assert.equal(buildOfficeUrl('/api/office'), '/api/office');
  assert.equal(buildOfficeUrl('/public/office'), '/public/office');
  assert.throws(() => buildOfficeUrl('javascript:alert(1)'));
  assert.throws(() => buildOfficeUrl('file:///etc/passwd'));
});

test('sanitizeOfficePayload drops all task content, prompts, files, secrets & tgUrl', () => {
  const dirty = {
    version: 'next-1', at: NOW * 1000, secret: 'TOP_SECRET',
    agents: [
      { id: 'Bep', role: 'coord', state: 'working', taskRef: 'T-12', step: 'plan', prompt: 'DO NOT LEAK', lastSeen: NOW * 1000 },
      { id: 'U', role: 'maker', state: 'INVALID_STATE', taskRef: 'full sentence task body leak', lastSeen: NOW * 1000 },
    ],
    nodes: [{ id: 'pc', state: 'ok', lastSeen: NOW * 1000, ip: '10.0.0.1' }],
    tasks: [
      { ref: 'T-12', kind: 'EXT', stage: 'maker', owner: 'Bep', qa: 'QA', title: 'Secret task title', body: 'Secret body', content: 'Leak', files: ['a.js'], tgUrl: 'https://t.me/c/1/2', updatedAt: NOW * 1000 },
      { ref: 'not a valid ref with spaces', kind: 'RES', stage: 'qa' },
    ],
    alerts: [{ kind: 'qa_fail', target: 'QA', detail: 'stack trace leak', since: NOW * 1000 }],
  };
  const clean = sanitizeOfficePayload(dirty);
  const dump = JSON.stringify(clean);
  assert.doesNotMatch(dump, /TOP_SECRET|DO NOT LEAK|Secret task|Secret body|stack trace|10\.0\.0\.1|t\.me|a\.js/);
  assert.equal(clean.agents[0].taskRef, 'T-12');
  assert.equal(clean.agents[1].state, 'offline');
  assert.equal(clean.agents[1].taskRef, null);
  assert.equal(clean.tasks.length, 1);
  assert.deepEqual(Object.keys(clean.tasks[0]).sort(), ['kind', 'owner', 'qa', 'ref', 'stage', 'updatedAt']);
});

test('createDemoOfficeSnapshot matches GET /public/office canonical schema 1:1', () => {
  for (let i = 0; i < DEMO_SCENARIO_COUNT; i++) {
    const snap = createDemoOfficeSnapshot(i, NOW);
    assert.deepEqual(sanitizeOfficePayload(snap), snap, `scenario ${i} conforms strictly to schema`);
  }
});

test('fetchOfficePublic sends X-Office-Key header (or ?k=), omits credentials, supports 304 ETag', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    if (init.headers['If-None-Match'] === '"v1"') return { status: 304, ok: false, headers: new Map([['etag', '"v1"']]) };
    return {
      status: 200, ok: true, headers: new Map([['etag', '"v1"']]),
      json: async () => createDemoOfficeSnapshot(0, NOW),
    };
  };
  const r1 = await fetchOfficePublic('https://core.example', 'view-key-demo', { fetchImpl: fakeFetch });
  assert.equal(r1.status, 200);
  assert.equal(r1.etag, '"v1"');
  assert.equal(calls[0].url, 'https://core.example/public/office');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.credentials, 'omit');
  assert.equal(calls[0].init.referrerPolicy, 'no-referrer');
  assert.equal(calls[0].init.headers['X-Office-Key'], 'view-key-demo');
  assert.ok(!calls[0].url.includes('view-key-demo'), 'header mode never leaks key into URL');

  const r2 = await fetchOfficePublic('https://core.example', 'view-key-demo', { etag: '"v1"', fetchImpl: fakeFetch });
  assert.equal(r2.notModified, true);
  assert.equal(r2.status, 304);

  await fetchOfficePublic('https://core.example', 'k&1', { fetchImpl: fakeFetch, authMode: 'query' });
  assert.equal(calls[2].url, 'https://core.example/public/office?k=k%261');
});

test('createOfficeClient auto-switches demo<->live, caches 15-30s without storing key, falls back with disconnected flag on error', async () => {
  assert.ok(OFFICE_CACHE_TTL_MS >= 15_000 && OFFICE_CACHE_TTL_MS <= 30_000);
  const memStore = new Map();
  const storage = { getItem: (k) => memStore.get(k) ?? null, setItem: (k, v) => memStore.set(k, v), removeItem: (k) => memStore.delete(k) };
  let cfg = { apiUrl: '', viewKey: '', forceDemo: false };
  let clock = NOW * 1000;
  let netMode = 'ok';
  let fetches = 0;
  const fakeFetch = async (_u, init) => {
    fetches += 1;
    if (netMode === 'down') throw new TypeError('Failed to fetch');
    if (netMode === '503') return { status: 503, ok: false, headers: new Map() };
    if (netMode === '304' && init.headers['If-None-Match'] === '"e1"') return { status: 304, ok: false, headers: new Map([['etag', '"e1"']]) };
    return {
      status: 200, ok: true, headers: new Map([['etag', '"e1"']]),
      json: async () => ({
        version: 'next-1', at: clock,
        agents: [{ id: 'Bep', role: 'coord', state: 'working', taskRef: 'T-77', step: 'plan', lastSeen: clock, quota: 'ok' }],
        nodes: [{ id: 'pc', state: 'ok', lastSeen: clock }],
        tasks: [{ ref: 'T-77', kind: 'OPS', stage: 'maker', owner: 'Bep', qa: 'QA', title: 'LEAK_FORBIDDEN', updatedAt: clock }],
        alerts: [],
      }),
    };
  };

  const cClampLow = createOfficeClient({ getConfig: () => cfg, cacheTtlMs: 3_000 });
  const cClampHi = createOfficeClient({ getConfig: () => cfg, cacheTtlMs: 120_000 });
  assert.equal(cClampLow.getTtlMs(), 15_000);
  assert.equal(cClampHi.getTtlMs(), 30_000);

  const client = createOfficeClient({ getConfig: () => cfg, storage, cacheTtlMs: 20_000, fetchImpl: fakeFetch, now: () => clock });
  // 1. Missing URL/key -> demo
  assert.equal(client.getMode(), 'demo');
  const d = await client.load({ scenario: 0 });
  assert.equal(d.source, 'demo');
  assert.equal(fetches, 0);

  // 2. Supply URL + key -> live fetch, sanitizes payload, NEVER saves key in cache
  cfg = { apiUrl: 'https://core.example', viewKey: 'my-readonly-view-key', forceDemo: false };
  assert.equal(client.getMode(), 'public');
  const l1 = await client.load();
  assert.equal(l1.source, 'public');
  assert.equal(l1.fromCache, false);
  assert.equal(l1.disconnected, false);
  assert.equal(l1.raw.agents[0].taskRef, 'T-77');
  assert.equal(fetches, 1);
  const rawStored = memStore.get('vp3d.officeCache') || '';
  assert.ok(!rawStored.includes('my-readonly-view-key'), 'viewKey must never be persisted inside cache');
  assert.ok(!rawStored.includes('LEAK_FORBIDDEN'), 'task title must never be persisted inside cache');

  // 3. Within 20s TTL -> cache hit, zero extra fetches
  clock += 12_000;
  const l2 = await client.load();
  assert.equal(l2.fromCache, true);
  assert.equal(l2.disconnected, false);
  assert.equal(l2.cachedAgeSec, 12);
  assert.equal(fetches, 1);

  // 4. After 20s TTL with 304 Not Modified -> keeps snapshot fresh
  clock += 10_000;
  netMode = '304';
  const l3 = await client.load();
  assert.equal(l3.notModified, true);
  assert.equal(l3.status, 304);
  assert.equal(l3.disconnected, false);
  assert.equal(fetches, 2);

  // 5. Network failure after TTL -> keeps PREVIOUS live snapshot + disconnected=true
  clock += 25_000;
  netMode = 'down';
  const l4 = await client.load();
  assert.equal(l4.disconnected, true);
  assert.equal(l4.fromCache, true);
  assert.equal(l4.raw.agents[0].taskRef, 'T-77');
  assert.match(l4.error, /Mất kết nối/);
  assert.equal(fetches, 3);

  // 6. Fresh client cold-starts offline using persisted localStorage cache!
  const cold = createOfficeClient({ getConfig: () => cfg, storage, cacheTtlMs: 20_000, fetchImpl: fakeFetch, now: () => clock });
  const l5 = await cold.load();
  assert.equal(l5.disconnected, true);
  assert.equal(l5.fromCache, true);
  assert.equal(l5.raw.agents[0].taskRef, 'T-77');

  // 7. New endpoint offline with no cache -> raw null + disconnected=true (never leaks previous endpoint)
  cfg = { apiUrl: 'https://other.example', viewKey: 'my-readonly-view-key', forceDemo: false };
  netMode = '503';
  const l6 = await cold.load();
  assert.equal(l6.disconnected, true);
  assert.equal(l6.hasLiveData, false);
  assert.equal(l6.raw, null);
  assert.match(l6.error, /HTTP 503/);
  assert.match(formatOfficeError({ status: 401 }), /401/);
  assert.match(formatOfficeError({ name: 'AbortError' }), /thời gian chờ/);

  // 8. Clear URL/key -> auto switches back to demo
  cfg = { apiUrl: '', viewKey: '', forceDemo: false };
  assert.equal(cold.getMode(), 'demo');
  const back = await cold.load({ scenario: 2 });
  assert.equal(back.source, 'demo');
  assert.equal(back.disconnected, false);
});

test('sanitizeOfficePayload & normalizeBoardData support Wave 3 kinds, deadlineAt, pmStatus and deadline alerts', () => {
  const dlSoon = Date.now() + 3600_000;
  const clean = sanitizeOfficePayload({
    version: 'next-1',
    agents: [],
    tasks: [
      { ref: 'W3-PM1', kind: 'PM', stage: 'maker', owner: 'An', pmStatus: 'in_progress', deadlineAt: dlSoon, updatedAt: Date.now() },
      { ref: 'W3-PM2', kind: 'PM', stage: 'open', owner: 'Binh', pmStatus: 'not_started', updatedAt: Date.now() },
      { ref: 'W3-BAD', kind: 'PRO', stage: 'open', pmStatus: 'invalid_pm', updatedAt: Date.now() },
    ],
    alerts: [
      { kind: 'deadline_soon', target: 'An', taskRef: 'W3-PM1', ageSec: 30 },
      { kind: 'deadline_overdue', target: 'Binh', taskRef: 'W3-OD', ageSec: 90 },
    ],
  });
  assert.equal(clean.tasks[0].kind, 'PM');
  assert.equal(clean.tasks[0].pmStatus, 'in_progress');
  assert.equal(clean.tasks[0].deadlineAt, dlSoon);
  assert.equal(clean.tasks[1].pmStatus, 'not_started');
  assert.equal(clean.tasks[2].kind, 'PRO');
  assert.equal(clean.tasks[2].pmStatus, undefined);
  assert.deepEqual(clean.alerts.map((a) => a.kind), ['deadline_soon', 'deadline_overdue']);

  const norm = normalizeBoardData(clean);
  assert.equal(norm.tasks[0].pmStatus, 'in_progress');
  assert.equal(norm.tasks[0].deadlineAtSec, Math.floor(dlSoon / 1000));
  assert.equal(norm.tasks[1].pmStatus, 'not_started');
  assert.equal(norm.tasks[2].pmStatus, null);
  assert.equal(norm.tasks[2].deadlineAtSec, 0);
});
