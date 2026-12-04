// NEXT /public/office adapter + 8-state rotating mock demo (+ legacy V2 compatibility).
import {
  DEFAULT_HUB_URL, DEFAULT_OFFICE_API, STALE_THRESHOLD_SEC, OFFLINE_THRESHOLD_SEC,
  COLUMNS, NEXT_ROSTER, AGENT_STATES, STATE_TO_BUCKET, V2_ID_MAP,
} from './constants.js';

const base = (u) => (u || DEFAULT_HUB_URL).replace(/\/$/, '');
const httpErr = (r) => Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
export const nowSeconds = () => Math.floor(Date.now() / 1000);

export const buildBoardScriptUrl = (hubUrl, k, b) =>
  `${base(hubUrl)}/api/v2/board-public.js?k=${encodeURIComponent(k || '')}&b=${encodeURIComponent(String(b))}`;

export async function fetchOfficePublic(apiUrl = DEFAULT_OFFICE_API, viewKey = '') {
  const url = viewKey ? `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}k=${encodeURIComponent(viewKey)}` : apiUrl;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw httpErr(res);
  return res.json();
}
export async function fetchBoardPublic(hubUrl, k) {
  const res = await fetch(`${base(hubUrl)}/api/v2/board-public?k=${encodeURIComponent(k || '')}`, { cache: 'no-store' });
  if (!res.ok) throw httpErr(res);
  return res.json();
}
export async function fetchBoardLite(hubUrl, pin) {
  const res = await fetch(`${base(hubUrl)}/api/v2/board-lite`, { headers: pin ? { 'X-Boss-Pin': pin } : {}, cache: 'no-store' });
  if (!res.ok) throw httpErr(res);
  return res.json();
}

export function loadBoardViaScript({ hubUrl = DEFAULT_HUB_URL, publicKey = '', bucket = Date.now(), timeoutMs = 15_000 } = {}) {
  return new Promise((resolve, reject) => {
    const doc = globalThis.document;
    const win = globalThis.window || globalThis;
    if (!publicKey) return reject(new Error('Thiếu View Key'));
    if (!doc?.head) return reject(new Error('DOM không khả dụng'));
    const take = () => { const p = win.__MUSE_V2_BOARD__; try { delete win.__MUSE_V2_BOARD__; } catch { win.__MUSE_V2_BOARD__ = undefined; } return p; };
    take();
    const s = doc.createElement('script');
    s.async = true;
    s.src = buildBoardScriptUrl(hubUrl, publicKey, bucket);
    let done = false;
    const end = (e, d) => { if (done) return; done = true; clearTimeout(tm); s.onload = s.onerror = null; s.remove(); e ? reject(e) : resolve(d); };
    const tm = setTimeout(() => end(new Error('Quá thời gian tải')), timeoutMs);
    s.onload = () => { const p = take(); p && typeof p === 'object' ? end(null, p) : end(new Error('Payload rỗng')); };
    s.onerror = () => end(new Error('Lỗi tải dữ liệu'));
    doc.head.appendChild(s);
  });
}

export function isBoardStale(data, nowSec = nowSeconds()) {
  if (!data) return false;
  if (data.stale === true) return true;
  const g = data.at ? Math.floor(Number(data.at) / 1000) : Number(data.generated_at);
  return g > 0 ? nowSec - g > STALE_THRESHOLD_SEC : false;
}

// Compact tuple scenarios: [label, qaFail, nodeDown, [from,ref], states in NEXT_ROSTER order]
// Order: Bep, U, Vit, Bup, Lumi, Aria, QA, AntiHome, AntiWork, Mate20X
const SC = [
  ['Vòng 1/8 · Đủ 8 trạng thái', 0, null, ['U', 'T-12'], [
    ['working', 'T-12', 'plan'], ['working', 'T-12', 'build'], ['queued', 'T-15', 'queue'],
    ['waiting_operator', 'T-11', 'duyệt'], ['idle'], ['blocked', 'T-09', 'fix'],
    ['reviewing', 'T-10', 'qa'], ['working', 'T-14', 'ops'], ['offline'], ['quota_locked', null, null, '01:30 VN'],
  ]],
  ['Vòng 2/8 · Anti Work trực tuyến + QA FAIL', 1, null, ['Vit', 'T-15'], [
    ['working', 'T-16', 'phân việc'], ['idle'], ['working', 'T-15', 'res'],
    ['working', 'T-11', 'polish'], ['queued', 'T-17', 'queue'], ['reviewing', 'T-09', 'retest'],
    ['reviewing', 'T-12', 'qa'], ['waiting_operator', 'T-14', 'R4'], ['working', 'T-18', 'sync'], ['working', 'HB-01', 'watch'],
  ]],
  ['Vòng 3/8 · Giờ cà phê & hồi hạn mức', 0, null, ['Bup', 'T-11'], [
    ['waiting_operator', 'T-16', 'duyệt'], ['quota_locked', null, null, '02:15 VN'], ['idle'],
    ['idle'], ['working', 'T-17', 'build'], ['working', 'T-09', 'build'],
    ['queued', 'T-11', 'queue'], ['idle'], ['working', 'T-18', 'doc'], ['working', 'HB-02', 'watch'],
  ]],
  ['Vòng 4/8 · Cảnh báo mất heartbeat PC', 1, 'pc', ['Lumi', 'T-17'], [
    ['working', 'T-19', 'plan'], ['working', 'T-19', 'fix'], ['blocked', 'T-15', 'kẹt'],
    ['reviewing', 'T-11', 'check'], ['waiting_operator', 'T-17', 'duyệt'], ['quota_locked', null, null, '03:00 VN'],
    ['reviewing', 'T-17', 'qa'], ['working', 'OPS-2', 'R4'], ['offline'], ['blocked', 'HB-03', 'alert'],
  ]],
  ['Vòng 5/8 · Tăng tốc sản xuất', 0, null, ['Aria', 'T-09'], [
    ['working', 'T-20', 'coord'], ['working', 'T-20', 'ext'], ['working', 'T-21', 'res'],
    ['working', 'T-22', 'ui'], ['working', 'T-23', 'res'], ['queued', 'T-24', 'queue'],
    ['reviewing', 'T-19', 'qa'], ['working', 'OPS-3', 'infra'], ['idle'], ['idle'],
  ]],
  ['Vòng 6/8 · Chờ anh duyệt', 0, null, ['U', 'T-20'], [
    ['queued', 'T-25', 'queue'], ['waiting_operator', 'T-20', 'duyệt'], ['waiting_operator', 'T-21', 'duyệt'],
    ['quota_locked', null, null, '04:00 VN'], ['idle'], ['working', 'T-24', 'ext'],
    ['idle'], ['reviewing', 'T-22', 'audit'], ['working', 'T-26', 'note'], ['working', 'HB-04', 'ok'],
  ]],
  ['Vòng 7/8 · Ca đêm nhẹ nhàng', 0, null, ['Bup', 'T-22'], [
    ['idle'], ['idle'], ['quota_locked', null, null, '06:00 VN'],
    ['working', 'T-22', 'render'], ['blocked', 'T-23', 'retry'], ['idle'],
    ['reviewing', 'T-24', 'qa'], ['quota_locked', null, null, '05:30 VN'], ['offline'], ['working', 'HB-05', 'gác đêm'],
  ]],
  ['Vòng 8/8 · Chốt đợt & nghỉ ngơi', 0, null, ['Lumi', 'T-23'], [
    ['working', 'T-27', 'tổng kết'], ['queued', 'T-28', 'queue'], ['working', 'T-27', 'qa-prep'],
    ['idle'], ['working', 'T-23', 'done'], ['waiting_operator', 'T-24', 'duyệt'],
    ['reviewing', 'T-22', 'qa'], ['working', 'OPS-4', 'backup'], ['offline'], ['idle'],
  ]],
];

export const DEMO_SCENARIO_COUNT = SC.length;

export function createDemoOfficeSnapshot(step = 0, nowSec = nowSeconds()) {
  const idx = ((step % SC.length) + SC.length) % SC.length;
  const [label, qaFail, nodeDown, tr, rows] = SC[idx];
  const at = nowSec * 1000;
  const agents = NEXT_ROSTER.map((m, i) => {
    const [state = 'idle', taskRef = null, stepName = null, quotaReset = null] = rows[i] || [];
    return {
      id: m.agent_id, role: m.roleCode, state, taskRef, step: stepName,
      since: at - (120 + i * 45) * 1000,
      lastSeen: state === 'offline' ? at - 600_000 : at - (8 + i * 3) * 1000,
      quota: state === 'quota_locked' ? 'locked' : 'ok', quotaReset,
    };
  });
  const nodes = [
    { id: 'pc', label: 'PC nhà', state: nodeDown === 'pc' ? 'down' : 'ok', lastSeen: at - (nodeDown === 'pc' ? 720_000 : 12_000) },
    { id: 'mate20x', label: 'Mate 20X', state: nodeDown === 'mate20x' ? 'down' : 'ok', lastSeen: at - 9_000 },
  ];
  const kinds = ['EXT', 'RES', 'OPS'];
  const tasks = agents.filter((a) => a.taskRef).map((a, i) => ({
    ref: a.taskRef, kind: kinds[i % 3], state: a.state, owner: a.id, qa: 'QA',
    stage: a.state === 'reviewing' ? 'qa' : a.state === 'waiting_operator' ? 'approval' : a.state === 'queued' ? 'open' : 'maker',
    qaResult: qaFail && a.state === 'reviewing' ? 'fail' : 'ok', updatedAt: at - i * 40_000,
  }));
  const alerts = [];
  if (nodeDown) alerts.push({ kind: 'node_down', target: nodeDown, since: at - 720_000 });
  if (qaFail) alerts.push({ kind: 'qa_fail', target: 'QA', since: at - 90_000 });
  for (const a of agents) if (a.state === 'blocked') alerts.push({ kind: 'blocked', target: a.id, taskRef: a.taskRef, since: a.since });
  return {
    version: 'demo-next', scenarioIndex: idx, scenarioLabel: label, at, agents, nodes, tasks, alerts,
    qaFail: Boolean(qaFail), transfer: tr ? { from: tr[0], to: 'QA', ref: tr[1] } : null,
  };
}
export const createDemoBoardSnapshot = (nowSec = nowSeconds(), step = 0) => createDemoOfficeSnapshot(step, nowSec);

const VALID = new Set(AGENT_STATES);
const digits = (v) => (v != null && /^\d+$/.test(String(v)) ? String(v) : '');

export function normalizeBoardData(raw, { mode = 'public', nowSec = nowSeconds() } = {}) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const isNext = d.at != null || Array.isArray(d.nodes) || (Array.isArray(d.agents) && d.agents.some((x) => x && ('state' in x || 'id' in x)));
  const boss = mode === 'boss';
  const grp = boss ? digits(String(d.tg_group_c_id ?? '').replace(/^-(100)?/, '')) : '';
  const tgUrl = (id) => (grp && digits(id) ? `https://t.me/c/${grp}/${digits(id)}` : null);
  const generated_at = d.at ? Math.floor(Number(d.at) / 1000) : (Number(d.generated_at) || 0);
  const rawAgents = Array.isArray(d.agents) ? d.agents : [];
  const rawAlerts = Array.isArray(d.alerts) ? d.alerts : [];
  const rawNodes = Array.isArray(d.nodes) ? d.nodes : [
    { id: 'pc', label: 'PC nhà', state: 'ok', lastSeen: generated_at * 1000 },
    { id: 'mate20x', label: 'Mate 20X', state: 'ok', lastSeen: generated_at * 1000 },
  ];

  const tasksByColumn = { open: [], doing: [], review_blocked: [], done: [] };
  if (isNext) {
    for (const t of Array.isArray(d.tasks) ? d.tasks : []) {
      if (!t || typeof t !== 'object') continue;
      const ref = String(t.ref || t.id || '');
      const stage = String(t.stage || 'maker');
      const col = stage === 'open' ? 'open' : stage === 'done' ? 'done' : (stage === 'qa' || stage === 'approval' || t.state === 'blocked') ? 'review_blocked' : 'doing';
      tasksByColumn[col].push({
        id: ref, ref, kind: String(t.kind || 'OPS'), stage, title: `${t.kind || 'OPS'} · ${stage}`,
        status: t.state || stage, assignee: t.owner ? String(t.owner) : null,
        verified_state: col === 'done' ? 'verified' : 'claimed', column: col,
        andon: t.state === 'blocked' || t.qaResult === 'fail',
      });
    }
  } else {
    for (const col of COLUMNS) {
      for (const x of Array.isArray(d.columns?.[col]) ? d.columns[col] : []) {
        if (!x || typeof x !== 'object') continue;
        const u = boss ? tgUrl(x.tg_msg_id) : null;
        tasksByColumn[col].push({
          id: String(x.id ?? ''), ref: String(x.id ?? ''), kind: 'V2', stage: col,
          title: String(x.title ?? ''), status: String(x.status ?? col),
          assignee: x.assignee ? (V2_ID_MAP[x.assignee] || String(x.assignee)) : null,
          verified_state: x.verified_state === 'verified' ? 'verified' : 'claimed', column: col, andon: false,
          ...(u ? { tgUrl: u } : {}),
        });
      }
    }
  }

  let idleI = 0;
  const agents = NEXT_ROSTER.map((meta) => {
    const r = rawAgents.find((x) => x && (x.id === meta.agent_id || x.agent_id === meta.agent_id || (meta.v2Id && x.agent_id === meta.v2Id))) || {};
    let state = 'offline';
    if (isNext) {
      const s = String(r.state || '').toLowerCase();
      state = VALID.has(s) ? s : 'offline';
      const ls = Number(r.lastSeen) || 0;
      if (ls > 0 && nowSec - Math.floor(ls / 1000) > OFFLINE_THRESHOLD_SEC && state !== 'quota_locked') state = 'offline';
    } else if (r.vm_state) {
      const vm = String(r.vm_state).toLowerCase();
      state = vm === 'online' ? (r.active_task_id ? 'working' : 'idle') : vm === 'parked' ? 'idle' : 'offline';
    }
    const statusBucket = STATE_TO_BUCKET[state] || 'lounge';
    const taskRef = r.taskRef || r.active_task_id ? String(r.taskRef || r.active_task_id) : null;
    const step = r.step ? String(r.step) : null;
    const lastSeenSec = r.lastSeen ? Math.floor(Number(r.lastSeen) / 1000) : (Number(r.last_poll_at) || null);
    return {
      ...meta, state, vm_state: state, statusBucket,
      displayZone: state === 'idle' ? (idleI++ % 3 === 2 ? 'coffee' : 'sofa') : meta.zone,
      taskRef, active_task_id: taskRef, step,
      active_task_title: taskRef ? `${taskRef}${step ? ` · ${step}` : ''}` : null,
      active_task_status: state,
      verified_state: state === 'reviewing' ? 'verified' : taskRef ? 'claimed' : null,
      quota: String(r.quota || (state === 'quota_locked' ? 'locked' : 'ok')),
      quotaReset: r.quotaReset ? String(r.quotaReset) : null,
      lastSeenSec, last_poll_at: lastSeenSec,
      lastSeenAgeSec: lastSeenSec ? Math.max(0, nowSec - lastSeenSec) : null,
    };
  });

  const nodes = rawNodes.map((n) => ({
    id: String(n.id || ''), label: String(n.label || (n.id === 'pc' ? 'PC nhà' : n.id === 'mate20x' ? 'Mate 20X' : n.id)),
    state: n.state === 'ok' ? 'ok' : 'down', lastSeenSec: n.lastSeen ? Math.floor(Number(n.lastSeen) / 1000) : null,
  }));
  const alerts = rawAlerts.map((a) => ({
    kind: String(a.kind || 'alert'), target: String(a.target || ''),
    taskRef: a.taskRef ? String(a.taskRef) : null, sinceSec: a.since ? Math.floor(Number(a.since) / 1000) : null,
  }));
  const andon = alerts.map((a) => ({ task_id: a.taskRef || a.target || a.kind, kind: a.kind, title: `${a.kind} (${a.target})`, assignee: a.target, fired_at: a.sinceSec }));
  const waitingApproval = agents.filter((a) => a.state === 'waiting_operator').map((a) => ({ id: a.taskRef || a.agent_id, title: `${a.name} chờ duyệt`, assignee: a.agent_id }));
  const states = Object.fromEntries(AGENT_STATES.map((s) => [s, 0]));
  const counts = {
    open: tasksByColumn.open.length, doing: tasksByColumn.doing.length,
    review_blocked: tasksByColumn.review_blocked.length, done: tasksByColumn.done.length,
    andon: alerts.length, waitingApproval: waitingApproval.length, working: 0, waiting: 0, error: 0, lounge: 0, states,
  };
  for (const a of agents) { counts[a.statusBucket] += 1; states[a.state] += 1; }
  return {
    version: String(d.version || 'next-1'),
    scenarioIndex: Number.isInteger(d.scenarioIndex) ? d.scenarioIndex : null,
    scenarioLabel: d.scenarioLabel ? String(d.scenarioLabel) : null,
    mode, generated_at, stale: isBoardStale(d, nowSec),
    dataAgeSec: generated_at > 0 ? Math.max(0, nowSec - generated_at) : null,
    counts, agents, nodes, alerts,
    qaFail: Boolean(d.qaFail || alerts.some((x) => x.kind === 'qa_fail')),
    transfer: d.transfer || null, tasksByColumn, andon, waitingApproval,
  };
}

export function createPoller({ getIntervalMs, onTick, doc = globalThis.document }) {
  let tm = null; let run = false; let busy = false; let last = 0;
  const hid = () => Boolean(doc?.hidden === true);
  const clr = () => { if (tm) { clearTimeout(tm); tm = null; } };
  const arm = () => { clr(); if (run && !hid()) tm = setTimeout(tick, Math.max(10, Number(getIntervalMs()) || 30_000)); };
  async function tick() { clr(); if (!run || hid() || busy) return; busy = true; last = Date.now(); try { await onTick(); } finally { busy = false; arm(); } }
  const onVis = () => { if (hid()) clr(); else if (run) (Date.now() - last >= (Number(getIntervalMs()) || 30_000) ? tick() : arm()); };
  return {
    start() { if (!run) { run = true; doc?.addEventListener?.('visibilitychange', onVis); if (!hid()) tick(); } },
    stop() { run = false; clr(); doc?.removeEventListener?.('visibilitychange', onVis); },
    refresh: () => tick(), hasTimer: () => Boolean(tm),
  };
}
