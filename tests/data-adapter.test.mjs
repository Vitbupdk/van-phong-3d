import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isBoardStale, buildBoardScriptUrl, createDemoBoardSnapshot, normalizeBoardData, createPoller,
} from '../src/data-adapter.js';
import { DEFAULT_HUB_URL, MUSE_ROSTER, POLL_PUBLIC_MS, POLL_BOSS_MS, STALE_THRESHOLD_SEC } from '../src/constants.js';

const NOW = 1_800_000_000;

test('constants match the board contract', () => {
  assert.equal(DEFAULT_HUB_URL, 'https://muse-teamwork-v2-hub.muse-teamwork-v2.workers.dev');
  assert.equal(POLL_PUBLIC_MS, 300_000);
  assert.equal(POLL_BOSS_MS, 60_000);
  assert.equal(STALE_THRESHOLD_SEC, 1800);
  assert.equal(MUSE_ROSTER.length, 7);
  assert.equal(new Set(MUSE_ROSTER.map((a) => a.color)).size, 7, 'distinct colors');
  for (const a of MUSE_ROSTER) {
    for (const k of ['hairStyle', 'outfit', 'hair', 'skin', 'shirt', 'pants', 'initial']) assert.ok(a[k], `${a.agent_id}.${k}`);
    assert.equal(a.avatarPath, `assets/avatars/${a.agent_id}.webp`);
  }
  assert.equal(MUSE_ROSTER.find((a) => a.agent_id === 'muse-4').zone, 'qa');
  assert.equal(MUSE_ROSTER.find((a) => a.agent_id === 'muse-main').zone, 'lobby');
});

test('isBoardStale', () => {
  assert.equal(isBoardStale(null, NOW), false);
  assert.equal(isBoardStale({ stale: true, generated_at: NOW }, NOW), true);
  assert.equal(isBoardStale({ generated_at: NOW - 1800 }, NOW), false);
  assert.equal(isBoardStale({ generated_at: NOW - 1801 }, NOW), true);
  assert.equal(isBoardStale({ generated_at: NOW - 60 }, NOW), false);
});

test('buildBoardScriptUrl', () => {
  assert.equal(
    buildBoardScriptUrl(undefined, 'a b&c', 42),
    `${DEFAULT_HUB_URL}/api/v2/board-public.js?k=a%20b%26c&b=42`,
  );
  assert.equal(buildBoardScriptUrl('https://hub.example/', 'k1', 7), 'https://hub.example/api/v2/board-public.js?k=k1&b=7');
});

test('createDemoBoardSnapshot is realistic and secret-free', () => {
  const d = createDemoBoardSnapshot(NOW);
  assert.equal(d.generated_at, NOW - 42);
  assert.equal(d.agents.length, 7);
  assert.ok(d.columns.open.length && d.columns.doing.length && d.columns.review_blocked.length && d.columns.done.length);
  assert.ok(d.andon.length >= 1);
  assert.ok(d.agents.some((a) => a.vm_state === 'parked'));
  const all = Object.values(d.columns).flat();
  assert.ok(all.some((t) => t.verified_state === 'verified'));
  assert.ok(all.some((t) => t.verified_state === 'claimed'));
  assert.equal(d.tg_group_c_id, undefined);
  assert.doesNotMatch(JSON.stringify(d), /pin|secret|token|password/i);
});

test('normalizeBoardData (public) maps all 7 Muse, buckets, Claim vs Verified, and NO tgUrl', () => {
  const raw = { ...createDemoBoardSnapshot(NOW), tg_group_c_id: '1234567890' };
  const n = normalizeBoardData(raw, { mode: 'public', nowSec: NOW });
  assert.equal(n.agents.length, 7);
  assert.deepEqual(n.agents.map((a) => a.agent_id), MUSE_ROSTER.map((a) => a.agent_id));
  for (const a of n.agents) {
    for (const k of ['agent_id', 'name', 'role', 'zone', 'vm_state', 'active_task_id', 'active_task_title', 'verified_state', 'statusBucket']) assert.ok(k in a, k);
    assert.ok(['working', 'waiting', 'error', 'lounge'].includes(a.statusBucket));
  }
  const by = Object.fromEntries(n.agents.map((a) => [a.agent_id, a]));
  assert.equal(by['muse-main'].statusBucket, 'working');
  assert.equal(by['muse-main'].verified_state, 'claimed');
  assert.equal(by['muse-3'].statusBucket, 'waiting');
  assert.equal(by['muse-6'].statusBucket, 'error');
  assert.equal(by['muse-5'].statusBucket, 'lounge');
  assert.equal(by['muse-5'].displayZone, 'lounge');
  assert.equal(by['muse-2'].statusBucket, 'lounge');
  const done = n.tasksByColumn.done[0];
  assert.equal(done.verified_state, 'verified');
  assert.equal(n.tasksByColumn.doing[0].verified_state, 'claimed');
  assert.equal(n.andon.length, 1);
  assert.equal(n.waitingApproval.length, 1);
  assert.equal(n.stale, false);
  assert.equal(n.dataAgeSec, 42);
  const json = JSON.stringify(n);
  assert.doesNotMatch(json, /t\.me/);
  assert.doesNotMatch(json, /tgUrl|tg_msg_id/);
});

test('normalizeBoardData (boss) builds t.me/c deep-links only when group + msg ids exist', () => {
  const raw = { ...createDemoBoardSnapshot(NOW), tg_group_c_id: '1234567890' };
  const n = normalizeBoardData(raw, { mode: 'boss', nowSec: NOW });
  assert.equal(n.andon[0].tgUrl, 'https://t.me/c/1234567890/906');
  assert.equal(n.waitingApproval[0].tgUrl, 'https://t.me/c/1234567890/907');
  assert.equal(n.agents.find((a) => a.agent_id === 'muse-6').tgUrl, 'https://t.me/c/1234567890/906');

  const noGroup = normalizeBoardData(createDemoBoardSnapshot(NOW), { mode: 'boss', nowSec: NOW });
  assert.doesNotMatch(JSON.stringify(noGroup), /t\.me/);

  const noMsg = structuredClone(raw);
  delete noMsg.andon[0].tg_msg_id;
  noMsg.columns.doing.forEach((t) => delete t.tg_msg_id);
  assert.equal(normalizeBoardData(noMsg, { mode: 'boss', nowSec: NOW }).andon[0].tgUrl, undefined);

  const prefixed = normalizeBoardData({ ...raw, tg_group_c_id: '-1001234567890' }, { mode: 'boss', nowSec: NOW });
  assert.equal(prefixed.andon[0].tgUrl, 'https://t.me/c/1234567890/906');
});

test('normalizeBoardData tolerates empty / stale payloads', () => {
  const n = normalizeBoardData(null, { nowSec: NOW });
  assert.equal(n.agents.length, 7);
  assert.ok(n.agents.every((a) => a.statusBucket === 'lounge'));
  const s = normalizeBoardData({ generated_at: NOW - 4000, agents: [], columns: {} }, { nowSec: NOW });
  assert.equal(s.stale, true);
  assert.equal(s.dataAgeSec, 4000);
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
