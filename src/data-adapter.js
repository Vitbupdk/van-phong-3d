// Board data adapter — mirrors the muse-teamwork-v2 board-lite / board-public contract.
import { DEFAULT_HUB_URL, STALE_THRESHOLD_SEC, COLUMNS, MUSE_ROSTER } from './constants.js';

const base = (hubUrl) => (hubUrl || DEFAULT_HUB_URL).replace(/\/$/, '');
const httpError = (res) => Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
export const nowSeconds = () => Math.floor(Date.now() / 1000);

export function buildBoardScriptUrl(hubUrl, publicKey, bucket) {
  return `${base(hubUrl)}/api/v2/board-public.js?k=${encodeURIComponent(publicKey || '')}&b=${encodeURIComponent(String(bucket))}`;
}

export async function fetchBoardPublic(hubUrl, publicKey) {
  const res = await fetch(`${base(hubUrl)}/api/v2/board-public?k=${encodeURIComponent(publicKey || '')}`, { cache: 'no-store' });
  if (!res.ok) throw httpError(res);
  return res.json();
}

export async function fetchBoardLite(hubUrl, bossPin) {
  const headers = bossPin ? { 'X-Boss-Pin': bossPin } : {};
  const res = await fetch(`${base(hubUrl)}/api/v2/board-lite`, { headers, cache: 'no-store' });
  if (!res.ok) throw httpError(res);
  return res.json();
}

/** Classic <script> loader for /api/v2/board-public.js (sets window.__MUSE_V2_BOARD__). */
export function loadBoardViaScript({ hubUrl = DEFAULT_HUB_URL, publicKey = '', bucket = Date.now(), timeoutMs = 15_000 } = {}) {
  return new Promise((resolve, reject) => {
    const doc = globalThis.document;
    const win = globalThis.window || globalThis;
    if (!publicKey) return reject(new Error('Thiếu View Key cho board-public.js'));
    if (!doc || !doc.head) return reject(new Error('DOM document không khả dụng'));
    const take = () => { const p = win.__MUSE_V2_BOARD__; try { delete win.__MUSE_V2_BOARD__; } catch { win.__MUSE_V2_BOARD__ = undefined; } return p; };
    take();
    const script = doc.createElement('script');
    script.async = true;
    script.src = buildBoardScriptUrl(hubUrl, publicKey, bucket);
    let done = false;
    const finish = (err, data) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      err ? reject(err) : resolve(data);
    };
    const timer = setTimeout(() => finish(new Error('Quá thời gian tải board-public.js')), timeoutMs);
    script.onload = () => {
      const p = take();
      p && typeof p === 'object' ? finish(null, p) : finish(new Error('Không nhận được payload board (403/503 hoặc key sai)'));
    };
    script.onerror = () => finish(new Error('Lỗi tải board-public.js (403/503 hoặc mất mạng)'));
    doc.head.appendChild(script);
  });
}

export function isBoardStale(data, nowSec = nowSeconds()) {
  if (!data) return false;
  if (data.stale === true) return true;
  const g = Number(data.generated_at);
  return g > 0 ? nowSec - g > STALE_THRESHOLD_SEC : false;
}

export function createDemoBoardSnapshot(nowSec = nowSeconds()) {
  const t = (id, title, status, assignee, msg) => ({
    id, title, status, assignee, repo: null,
    verified_state: status === 'qa_passed' || status === 'done' ? 'verified' : 'claimed',
    tg_msg_id: msg, updated_at: nowSec - 600,
  });
  const a = (agent_id, vm_state, active_task_id = null) => ({ agent_id, vm_state, active_task_id, last_poll_at: nowSec - 30 });
  return {
    version: 'demo',
    generated_at: nowSec - 42,
    stale: false,
    counts: { open: 2, claimed: 1, doing: 3, waiting_approval: 1, qa_passed: 1, done: 2 },
    columns: {
      open: [t('VP3D-003', 'Đợt 2: ảnh chân dung WebP cho 7 Muse', 'open', null, 901), t('CS-008', 'Soạn FAQ khách hàng tuần 49', 'open', null, 902)],
      doing: [
        t('VP3D-001', 'Đợt 1: văn phòng 3D + Space S8 embed', 'claimed', 'muse-main', 903),
        t('HUB-112', 'Tối ưu cron precompute board-lite', 'doing', 'muse-1', 904),
        t('HUB-110', 'QA độc lập cho HUB-109', 'doing', 'muse-4', 905),
        t('CS-007', 'Đồng bộ lịch hẹn khách VIP', 'doing', 'muse-6', 906),
      ],
      review_blocked: [
        t('VP3D-002', 'Duyệt bảng màu Office Mascot', 'waiting_approval', 'muse-3', 907),
        t('HUB-109', 'Kiểm thử watcher autowake v3', 'qa_passed', 'muse-1', 908),
      ],
      done: [t('VBK-030', 'Mục lục Vbook chương 12', 'done', 'muse-2', 909), t('HUB-108', 'Watcher dedup autowake', 'done', 'muse-5', 910)],
    },
    agents: [
      a('muse-main', 'online', 'VP3D-001'), a('muse-1', 'online', 'HUB-112'), a('muse-2', 'online'),
      a('muse-3', 'online', 'VP3D-002'), a('muse-4', 'online', 'HUB-110'), a('muse-5', 'parked'), a('muse-6', 'online', 'CS-007'),
    ],
    andon: [{ task_id: 'CS-007', kind: 'stuck_doing', fired_at: nowSec - 900, tg_msg_id: 906 }],
  };
}

const ONLINE = new Set(['online', 'working', 'busy', 'running']);
const ERROR = new Set(['error', 'crashed', 'failed', 'andon']);
const WAITING_STATUS = new Set(['waiting_approval', 'review', 'blocked', 'qa_passed']);
const digits = (v) => (v != null && /^\d+$/.test(String(v)) ? String(v) : '');

export function normalizeBoardData(raw, { mode = 'public', nowSec = nowSeconds() } = {}) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const boss = mode === 'boss';
  const group = boss ? digits(String(data.tg_group_c_id ?? '').replace(/^-(100)?/, '')) : '';
  const tgUrl = (msgId) => (group && digits(msgId) ? `https://t.me/c/${group}/${digits(msgId)}` : null);
  const andonIds = new Set((Array.isArray(data.andon) ? data.andon : []).map((x) => String(x?.task_id ?? '')));

  const tasksByColumn = {};
  const taskIndex = new Map();
  for (const col of COLUMNS) {
    const list = Array.isArray(data.columns?.[col]) ? data.columns[col] : [];
    tasksByColumn[col] = list.filter((x) => x && typeof x === 'object').map((x) => {
      const task = {
        id: String(x.id ?? ''),
        title: String(x.title ?? ''),
        status: String(x.status ?? col),
        assignee: x.assignee ? String(x.assignee) : null,
        verified_state: x.verified_state === 'verified' ? 'verified' : 'claimed',
        column: col,
        andon: andonIds.has(String(x.id ?? '')),
      };
      const url = boss ? tgUrl(x.tg_msg_id) : null;
      if (url) task.tgUrl = url;
      taskIndex.set(task.id, task);
      return task;
    });
  }

  const andon = (Array.isArray(data.andon) ? data.andon : []).map((x) => {
    const task = taskIndex.get(String(x?.task_id ?? ''));
    const item = { task_id: String(x?.task_id ?? ''), kind: String(x?.kind ?? ''), fired_at: Number(x?.fired_at) || null, title: task?.title || '', assignee: task?.assignee || null };
    const url = boss ? tgUrl(x?.tg_msg_id) || task?.tgUrl : null;
    if (url) item.tgUrl = url;
    return item;
  });
  const waitingApproval = [...taskIndex.values()].filter((x) => x.status === 'waiting_approval');

  const rawAgents = Array.isArray(data.agents) ? data.agents : [];
  const agents = MUSE_ROSTER.map((meta) => {
    const r = rawAgents.find((x) => x && x.agent_id === meta.agent_id) || {};
    const vm_state = String(r.vm_state ?? 'offline');
    let taskId = r.active_task_id ? String(r.active_task_id) : null;
    if (!taskId) taskId = tasksByColumn.doing.find((x) => x.assignee === meta.agent_id)?.id || null;
    const task = taskId ? taskIndex.get(taskId) : null;
    const st = vm_state.toLowerCase();
    let statusBucket = 'lounge';
    if (ERROR.has(st) || (taskId && andonIds.has(taskId))) statusBucket = 'error';
    else if (task && (task.column === 'review_blocked' || WAITING_STATUS.has(task.status))) statusBucket = 'waiting';
    else if (taskId && ONLINE.has(st)) statusBucket = 'working';
    const agent = {
      ...meta,
      vm_state,
      active_task_id: taskId,
      active_task_title: task?.title || null,
      active_task_status: task?.status || null,
      verified_state: task ? task.verified_state : null,
      statusBucket,
      displayZone: statusBucket === 'lounge' ? 'lounge' : meta.zone,
      last_poll_at: Number(r.last_poll_at) || null,
    };
    if (task?.tgUrl) agent.tgUrl = task.tgUrl;
    return agent;
  });

  const generated_at = Number(data.generated_at) || 0;
  const rc = data.counts && typeof data.counts === 'object' ? data.counts : {};
  const n = (k) => Number(rc[k]) || 0;
  const counts = {
    open: n('open') || tasksByColumn.open.length,
    doing: n('claimed') + n('doing') || tasksByColumn.doing.length,
    review_blocked: n('review') + n('qa_passed') + n('waiting_approval') + n('blocked') || tasksByColumn.review_blocked.length,
    done: n('done') || tasksByColumn.done.length,
    andon: andon.length,
    waitingApproval: Math.max(waitingApproval.length, n('waiting_approval')),
    working: 0, waiting: 0, error: 0, lounge: 0,
  };
  for (const a of agents) counts[a.statusBucket] += 1;

  return {
    version: String(data.version || 'unknown'),
    mode,
    generated_at,
    stale: isBoardStale(data, nowSec),
    dataAgeSec: generated_at > 0 ? Math.max(0, nowSec - generated_at) : null,
    counts,
    agents,
    tasksByColumn,
    andon,
    waitingApproval,
  };
}

/** Visibility-aware poller: no timers run while document.hidden === true. */
export function createPoller({ getIntervalMs, onTick, doc = globalThis.document }) {
  let timer = null;
  let running = false;
  let busy = false;
  let lastTick = 0;
  const hidden = () => Boolean(doc && doc.hidden === true);
  const clear = () => { clearTimeout(timer); timer = null; };
  const schedule = (ms) => {
    clear();
    if (running && !hidden()) timer = setTimeout(tick, Math.max(0, ms));
  };
  async function tick() {
    clear();
    if (!running || hidden() || busy) return;
    busy = true;
    lastTick = Date.now();
    try { await onTick(); } catch { /* surfaced by onTick */ } finally { busy = false; }
    schedule(getIntervalMs());
  }
  const onVis = () => (hidden() ? clear() : schedule(lastTick + getIntervalMs() - Date.now()));
  return {
    start() {
      if (running) return;
      running = true;
      doc?.addEventListener?.('visibilitychange', onVis);
      tick();
    },
    stop() {
      running = false;
      clear();
      doc?.removeEventListener?.('visibilitychange', onVis);
    },
    refresh: () => tick(),
    isRunning: () => running,
    hasTimer: () => timer !== null,
  };
}
