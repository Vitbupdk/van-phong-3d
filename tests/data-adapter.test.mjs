import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isBoardStale, buildBoardScriptUrl, createDemoOfficeSnapshot, DEMO_SCENARIO_COUNT,
  normalizeBoardData, createPoller,
} from '../src/data-adapter.js';
import {
  DEFAULT_HUB_URL, NEXT_ROSTER, AGENT_STATES, ZONE_ORDER,
  POLL_PUBLIC_MS, STALE_THRESHOLD_SEC, OFFLINE_THRESHOLD_SEC,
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
    assert.ok(a.name && a.role && a.slug && a.modelPath.endsWith('.glb'), a.agent_id);
    assert.equal(a.avatarPath, `assets/avatars/${a.agent_id}.webp`);
  }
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
