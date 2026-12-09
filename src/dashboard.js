// NEXT Improved Operations Dashboard (D1/D2 unified on /public/office, zero innerHTML, works as modal or page).
import { h } from './dom.js';
import {
  AGENT_STATES, BUCKET_LABELS, COLUMNS, COLUMN_LABELS,
  STATE_COLORS, STATE_LABELS, ZONE_LABELS,
} from './constants.js';
import { portrait, statusDot } from './ui-parts.js';
import { formatAge } from './perf-hud.js';

export const DASH_TABS = ['overview', 'kanban', 'agents', 'alerts'];
const TAB_LABELS = {
  overview: 'Tổng quan',
  kanban: 'Bảng việc (Kanban)',
  agents: 'Đội 10 Agent',
  alerts: 'Cảnh báo & Node',
};
const KIND_FILTERS = ['ALL', 'EXT', 'RES', 'OPS', 'SYS', 'F', 'PM', 'PER', 'AUT', 'PRO'];
const ALBL = {
  node_down: 'Mất node',
  qa_fail: 'QA FAIL',
  blocked: 'Đang kẹt',
  quota_locked: 'Hết quota',
  stale: 'Hàng đợi cũ',
  deadline_soon: 'Sắp hạn',
  deadline_overdue: 'Quá hạn',
  alert: 'Cảnh báo',
};
const PM_LBL = { planned: 'Kế hoạch', active: 'Đang chạy', done: 'Xong', blocked: 'Kẹt' };
const STAGE_LABELS = {
  open: 'Mở',
  plan: 'Lập KH',
  maker: 'Đang làm',
  qa: 'Đang QA',
  approval: 'Chờ duyệt',
  blocked: 'Bị kẹt',
  done: 'Hoàn tất',
};

export function filterDashboardTasks(tasks, { kind = 'ALL', query = '' } = {}) {
  const list = Array.isArray(tasks) ? tasks : [];
  const k = KIND_FILTERS.includes(kind) ? kind : 'ALL';
  const q = String(query || '').trim().toLowerCase();
  return list.filter((t) => {
    if (!t) return false;
    if (k !== 'ALL' && String(t.kind || '').toUpperCase() !== k) return false;
    if (!q) return true;
    const hay = `${t.ref || t.id || ''} ${t.kind || ''} ${t.stage || ''} ${t.pmStatus || ''} ${t.assignee || ''} ${t.qa || ''} ${t.qaResult || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

function deadlinePill(t) {
  if (!t.deadlineAtSec || t.stage === 'done') return null;
  const rem = t.deadlineAtSec - Math.floor(Date.now() / 1000);
  if (rem <= 0) return h('span', { class: 'vp3d-badge is-fail' }, '🔴 Quá hạn');
  if (rem <= 86400) return h('span', { class: 'vp3d-badge is-fail' }, '🔥 <24h');
  if (rem <= 172800) return h('span', { class: 'vp3d-badge is-pending' }, '⏰ <48h');
  return null;
}

function qaPill(t) {
  if (t.qaResult === 'fail' || t.qaFail) return h('span', { class: 'vp3d-badge is-fail' }, 'QA FAIL ⚠');
  if (t.qaResult === 'ok' || t.verified_state === 'verified') return h('span', { class: 'vp3d-badge is-verified' }, 'QA ĐẠT ✓');
  if (t.stage === 'qa') return h('span', { class: 'vp3d-badge is-claim' }, 'Đang QA');
  return h('span', { class: 'vp3d-badge is-pending' }, 'Chờ QA');
}

function kpiCard(label, val, sub, tone = '') {
  return h('div', { class: `vp3d-dash-kpi${tone ? ` is-${tone}` : ''}` },
    h('span', { class: 'vp3d-dash-kpi-lbl' }, label),
    h('strong', { class: 'vp3d-dash-kpi-val' }, String(val)),
    h('small', { class: 'vp3d-muted' }, sub));
}

export function createDashboardController({
  container,
  mode = 'modal',
  standaloneUrl = './dashboard',
  back3dUrl = './index.html?view=3d',
  onSelectAgent,
  onRefresh,
  onClose,
} = {}) {
  let data = null;
  let manifest = { avatars: {} };
  let tab = 'overview';
  let kindFilter = 'ALL';
  let agentStateFilter = 'all';
  let searchQuery = '';
  let openState = mode === 'page';

  const modeBadge = h('span', { class: 'vp3d-pill' }, '…');
  const metaLine = h('span', { class: 'vp3d-muted vp3d-dash-meta' }, 'Đang chờ dữ liệu…');
  const refreshBtn = h('button', { type: 'button', class: 'vp3d-btn', onclick: () => onRefresh?.() }, '↻ Làm mới');
  const navEl = mode === 'modal'
    ? h('a', { class: 'vp3d-btn', href: standaloneUrl, title: 'Mở Dashboard toàn trang (không 3D)' }, '↗ Toàn trang')
    : h('a', { class: 'vp3d-btn', href: back3dUrl, title: 'Quay lại Văn phòng 3D' }, '← Văn phòng 3D');
  const closeBtn = mode === 'modal'
    ? h('button', { type: 'button', class: 'vp3d-dash-x', 'aria-label': 'Đóng Dashboard', onclick: () => close() }, '×')
    : null;

  const head = h('header', { class: 'vp3d-dash-head' },
    h('div', { class: 'vp3d-dash-title' },
      h('strong', null, '📊 Dashboard Điều hành · NEXT'),
      modeBadge,
      metaLine),
    h('div', { class: 'vp3d-actions' }, ...[refreshBtn, navEl, closeBtn].filter(Boolean)));

  const tabBtns = Object.fromEntries(DASH_TABS.map((id) => [
    id,
    h('button', {
      type: 'button',
      class: 'vp3d-dash-tab',
      'data-tab': id,
      'aria-pressed': String(id === tab),
      onclick: () => setTab(id),
    }, TAB_LABELS[id]),
  ]));
  const tabBar = h('nav', { class: 'vp3d-dash-tabs', role: 'tablist', 'aria-label': 'Mục Dashboard' },
    ...DASH_TABS.map((id) => tabBtns[id]));

  const kpiStrip = h('section', { class: 'vp3d-dash-kpis', 'aria-label': 'Chỉ số vận hành' });
  const searchInput = h('input', {
    type: 'search',
    class: 'vp3d-dash-search',
    placeholder: 'Tìm mã việc (T-12), agent, QA…',
    'aria-label': 'Tìm kiếm trên Dashboard',
    autocomplete: 'off',
    spellcheck: 'false',
    oninput: (e) => {
      searchQuery = String(e.target?.value || '');
      renderDynamic();
    },
  });
  const kindBox = h('div', { class: 'vp3d-dash-kinds', role: 'group', 'aria-label': 'Lọc loại việc' });
  const toolbar = h('div', { class: 'vp3d-dash-toolbar' }, kindBox, searchInput);
  const body = h('div', { class: 'vp3d-dash-body' });

  const panel = h('section', {
    class: `vp3d-dash-panel${mode === 'page' ? ' is-page' : ''}`,
    onclick: (e) => e.stopPropagation?.(),
  }, head, tabBar, kpiStrip, toolbar, body);

  if (container) {
    if (mode === 'modal') {
      container.hidden = true;
      container.onclick = (e) => { if (e.target === container) close(); };
    } else {
      container.hidden = false;
    }
    container.replaceChildren(panel);
  }

  function syncTabs() {
    for (const id of DASH_TABS) {
      const b = tabBtns[id];
      b.setAttribute('aria-pressed', String(id === tab));
      if (id === 'alerts' && data) {
        const n = (data.alerts?.length || 0) + (data.waitingApproval?.length || 0);
        b.textContent = n > 0 ? `${TAB_LABELS[id]} (${n})` : TAB_LABELS[id];
      } else {
        b.textContent = TAB_LABELS[id];
      }
    }
    toolbar.hidden = tab === 'alerts';
    kindBox.hidden = tab === 'agents';
  }

  function renderHeadMeta() {
    if (!data) {
      modeBadge.textContent = '…';
      modeBadge.className = 'vp3d-pill';
      metaLine.textContent = 'Đang tải dữ liệu…';
      return;
    }
    const isDemo = !data.isLive;
    modeBadge.textContent = data.disconnected ? 'MẤT KẾT NỐI' : isDemo ? 'DEMO 8 TT' : 'TRỰC TIẾP';
    modeBadge.className = `vp3d-pill is-${data.disconnected ? 'offline' : isDemo ? 'demo' : 'public'}`;
    metaLine.textContent = data.disconnected
      ? `Mất kết nối${data.error ? ` (${data.error})` : ''} · cũ ${data.dataAgeSec != null ? formatAge(data.dataAgeSec) : '—'}`
      : isDemo
        ? `${data.scenarioLabel || 'DEMO'} · Chỉ đọc`
        : `Cập nhật ${data.dataAgeSec != null ? `${formatAge(data.dataAgeSec)} trước` : 'mới'}${data.fromCache ? ' · đệm 20s' : ''} · Chỉ đọc`;
  }

  function renderKpis() {
    if (!data) return kpiStrip.replaceChildren();
    const sc = data.counts?.states || {};
    const activeAg = (sc.working || 0) + (sc.reviewing || 0);
    const waitOp = data.counts?.waitingApproval || 0;
    const alCount = data.alerts?.length || 0;
    const tasks = data.tasks || [];
    const nodes = data.nodes || [];
    const nodesOk = nodes.filter((n) => n.state === 'ok').length;
    const nodesText = nodes.map((n) => `${n.label}: ${n.state === 'ok' ? 'OK' : 'Mất'}`).join(' · ') || '—';

    kpiStrip.replaceChildren(
      kpiCard('Đang chạy', `${activeAg}/${data.agents?.length || 10}`,
        `Làm ${sc.working || 0} · QA ${sc.reviewing || 0} · Chờ ${sc.queued || 0}`, activeAg > 0 ? 'ok' : ''),
      kpiCard('Chờ anh duyệt', waitOp,
        waitOp > 0 ? 'Duyệt trên Telegram' : 'Không có thẻ chờ', waitOp > 0 ? 'warn' : ''),
      kpiCard('Cảnh báo / Kẹt', alCount,
        data.qaFail ? 'Có QA FAIL cần xử lý' : alCount > 0 ? 'Kiểm tra tab Cảnh báo' : 'Hệ thống ổn định',
        alCount > 0 || data.qaFail ? 'err' : 'ok'),
      kpiCard('Việc đang theo dõi', tasks.length,
        `Mở ${data.counts?.open || 0} · Làm ${data.counts?.doing || 0} · QA/Duyệt ${data.counts?.review_blocked || 0}`),
      kpiCard('Hạ tầng 24/7', `${nodesOk}/${nodes.length || 2}`, nodesText,
        nodesOk === nodes.length ? 'ok' : 'err'));
  }

  function renderKindButtons() {
    const tasks = data?.tasks || [];
    const counts = { ALL: tasks.length };
    for (const k of KIND_FILTERS) if (k !== 'ALL') counts[k] = 0;
    for (const t of tasks) {
      const k = String(t.kind || 'OPS').toUpperCase();
      if (counts[k] !== undefined) counts[k] += 1;
    }
    const vis = KIND_FILTERS.filter((k) => k === 'ALL' || k === 'EXT' || k === 'RES' || k === 'OPS' || k === 'SYS' || counts[k] > 0 || kindFilter === k);
    kindBox.replaceChildren(...vis.map((k) => h('button', {
      type: 'button',
      class: 'vp3d-fchip',
      'aria-pressed': String(kindFilter === k),
      onclick: () => { kindFilter = k; renderDynamic(); },
    }, `${k === 'ALL' ? 'Tất cả' : k} (${counts[k] ?? 0})`)));
  }

  function pickAgent(id) {
    if (!id) return;
    if (mode === 'modal') close();
    onSelectAgent?.(id);
  }

  function renderKanbanSection() {
    const filtered = filterDashboardTasks(data?.tasks || [], { kind: kindFilter, query: searchQuery });
    const byCol = { open: [], doing: [], review_blocked: [], done: [] };
    for (const t of filtered) (byCol[t.column] || byCol.doing).push(t);

    const transferBanner = data?.transfer
      ? h('div', { class: 'vp3d-dash-transfer' },
        h('strong', null, `✈ Hồ sơ đang chuyển: #${data.transfer.ref}`),
        ` · ${data.transfer.from} → ${data.transfer.to}`)
      : null;

    const cols = COLUMNS.map((colKey) => {
      const list = byCol[colKey] || [];
      const cards = list.length
        ? list.map((t) => h('article', {
          class: `vp3d-dash-tcard${t.andon ? ' is-andon' : ''}${t.qaFail ? ' is-fail' : ''}`,
        },
        h('div', { class: 'vp3d-dash-tcard-top' },
          h('span', { class: 'vp3d-dash-code' }, `#${t.ref || t.id}`),
          h('span', { class: `vp3d-dash-kind is-${String(t.kind || 'OPS').toLowerCase()}` }, t.kind || 'OPS'),
          qaPill(t)),
        h('div', { class: 'vp3d-dash-tcard-mid' },
          h('span', { class: 'vp3d-dash-stage' }, STAGE_LABELS[t.stage] || t.stage || colKey),
          deadlinePill(t),
          t.pmStatus ? h('span', { class: 'vp3d-badge is-claim' }, `PM:${PM_LBL[t.pmStatus] || t.pmStatus}`) : null,
          t.updatedAtSec ? h('small', { class: 'vp3d-muted' }, `${formatAge(Math.max(0, Math.floor(Date.now() / 1000) - t.updatedAtSec))} trước`) : null),
        h('div', { class: 'vp3d-dash-tcard-foot' },
          t.assignee ? h('button', {
            type: 'button',
            class: 'vp3d-link',
            onclick: () => pickAgent(t.assignee),
          }, t.assignee) : h('span', { class: 'vp3d-muted' }, '—'),
          t.qa ? h('span', { class: 'vp3d-muted' }, ` → ${t.qa}`) : null,
          data?.transfer?.ref === t.ref ? h('span', { class: 'vp3d-badge is-claim' }, 'Đang chuyển') : null)))
        : [h('p', { class: 'vp3d-muted vp3d-dash-empty' }, 'Không có việc khớp bộ lọc')];

      return h('section', { class: `vp3d-dash-kcol is-${colKey}` },
        h('header', { class: 'vp3d-dash-kcol-head' },
          h('strong', null, COLUMN_LABELS[colKey] || colKey),
          h('span', { class: 'vp3d-dash-cnt' }, String(list.length))),
        h('div', { class: 'vp3d-dash-kcol-list' }, ...cards));
    });

    return h('div', { class: 'vp3d-dash-sec' },
      transferBanner,
      h('div', { class: 'vp3d-dash-kanban' }, ...cols));
  }

  function renderAgentsSection(compact = false) {
    const allAgents = data?.agents || [];
    const sc = data?.counts?.states || {};
    const q = searchQuery.trim().toLowerCase();
    const list = allAgents.filter((a) => {
      if (agentStateFilter !== 'all' && a.state !== agentStateFilter) return false;
      if (!q) return true;
      return `${a.name} ${a.agent_id} ${a.role} ${a.taskRef || ''} ${a.step || ''}`.toLowerCase().includes(q);
    });

    const fBar = compact ? null : h('div', { class: 'vp3d-fbar', role: 'group', 'aria-label': 'Lọc trạng thái Agent' },
      h('button', {
        type: 'button',
        class: 'vp3d-fchip',
        'aria-pressed': String(agentStateFilter === 'all'),
        onclick: () => { agentStateFilter = 'all'; renderDynamic(); },
      }, `Tất cả (${allAgents.length})`),
      ...AGENT_STATES.filter((s) => (sc[s] || 0) > 0).map((s) => h('button', {
        type: 'button',
        class: 'vp3d-fchip',
        style: `--st:${STATE_COLORS[s]}`,
        'aria-pressed': String(agentStateFilter === s),
        onclick: () => { agentStateFilter = agentStateFilter === s ? 'all' : s; renderDynamic(); },
      }, `${STATE_LABELS[s]} (${sc[s]})`)));

    const grid = h('div', { class: `vp3d-dash-agrid${compact ? ' is-compact' : ''}` },
      ...(list.length ? list.map((a) => h('button', {
        type: 'button',
        class: `vp3d-dash-acard is-${a.statusBucket}`,
        style: `border-left-color:${STATE_COLORS[a.state] || '#94a3b8'}`,
        onclick: () => pickAgent(a.agent_id),
      },
      portrait(a, manifest, 'vp3d-dash-aimg'),
      h('div', { class: 'vp3d-dash-ainfo' },
        h('div', { class: 'vp3d-dash-atop' },
          h('strong', null, a.name),
          statusDot(a.statusBucket, a.state)),
        h('span', { class: 'vp3d-muted vp3d-dash-arole' },
          compact ? (STATE_LABELS[a.state] || a.state) : `${a.role} · ${ZONE_LABELS[a.displayZone] || a.displayZone}`),
        h('div', { class: 'vp3d-dash-abottom' },
          h('span', { class: 'vp3d-st', style: `--st:${STATE_COLORS[a.state] || '#94a3b8'}` },
            a.state === 'quota_locked' && a.quotaReset ? `${STATE_LABELS[a.state]} (${a.quotaReset})` : (STATE_LABELS[a.state] || a.state)),
          h('span', { class: 'vp3d-muted' },
            a.taskRef ? `#${a.taskRef}${a.step ? ` · ${a.step}` : ''}` : (a.lastSeenAgeSec != null ? `${formatAge(a.lastSeenAgeSec)} trước` : '—'))))))
        : [h('p', { class: 'vp3d-muted' }, 'Không có Agent khớp bộ lọc')]));

    return h('section', { class: 'vp3d-dash-sec' },
      h('h3', { class: 'vp3d-dash-h3' }, `Đội 10 Agent (${list.length}/${allAgents.length})`),
      fBar,
      grid);
  }

  function renderAlertsSection(compact = false) {
    const nodes = data?.nodes || [];
    const alerts = data?.alerts || [];
    const waiting = data?.waitingApproval || [];

    if (compact) {
      if (!alerts.length && !waiting.length && nodes.every((n) => n.state === 'ok')) return null;
      return h('div', { class: 'vp3d-dash-banner' },
        h('strong', null, `Chú ý (${waiting.length} chờ duyệt · ${alerts.length} cảnh báo)`),
        ' · ',
        ...waiting.slice(0, 3).map((w) => h('span', { class: 'vp3d-badge is-pending' }, `#${w.id} (${w.assignee})`)),
        ...alerts.slice(0, 3).map((a) => h('span', { class: 'vp3d-badge is-fail' }, `${ALBL[a.kind] || a.kind}: ${a.target}`)),
        h('button', { type: 'button', class: 'vp3d-link', onclick: () => setTab('alerts') }, 'Xem chi tiết →'));
    }

    const nodeGrid = h('div', { class: 'vp3d-dash-nodes' },
      ...nodes.map((n) => h('div', { class: `vp3d-dash-ncard is-${n.state}` },
        h('strong', null, `● ${n.label}`),
        h('span', null, n.state === 'ok' ? 'Trực tuyến (OK)' : 'Mất kết nối (DOWN)'),
        h('small', { class: 'vp3d-muted' }, n.lastSeenAgeSec != null ? `Heartbeat ${formatAge(n.lastSeenAgeSec)} trước` : 'Chưa có heartbeat'))),
      h('div', { class: `vp3d-dash-ncard is-${data?.qaFail ? 'down' : 'ok'}` },
        h('strong', null, `● Cổng QA`),
        h('span', null, data?.qaFail ? 'Đang có QA FAIL' : 'Ổn định'),
        h('small', { class: 'vp3d-muted' }, data?.transfer ? `Đang chuyển #${data.transfer.ref}` : 'Không có hồ sơ chờ chuyển')));

    const waitBox = h('section', { class: 'vp3d-col' },
      h('h3', null, `Chờ anh duyệt (${waiting.length})`),
      waiting.length
        ? h('ul', null, waiting.map((w) => h('li', null,
          h('b', null, `#${w.id}`), ` · ${w.title} (duyệt trên Telegram)`)))
        : h('p', { class: 'vp3d-muted' }, 'Không có việc chờ Operator duyệt.'));

    const alertBox = h('section', { class: `vp3d-col${alerts.length ? ' is-alert' : ''}` },
      h('h3', null, `Cảnh báo / ANDON (${alerts.length})`),
      alerts.length
        ? h('ul', null, alerts.map((a) => h('li', { class: 'is-andon' },
          h('b', null, ALBL[a.kind] || a.kind),
          ` · ${a.target}`,
          a.taskRef ? ` · #${a.taskRef}` : '',
          a.ageSec != null ? ` · ${formatAge(a.ageSec)} trước` : '')))
        : h('p', { class: 'vp3d-muted' }, 'Không có cảnh báo đang mở.'));

    return h('div', { class: 'vp3d-dash-sec' },
      h('h3', { class: 'vp3d-dash-h3' }, 'Hạ tầng & Cổng kiểm tra'),
      nodeGrid,
      h('div', { class: 'vp3d-dash-split' }, waitBox, alertBox));
  }

  function renderDynamic() {
    renderHeadMeta();
    syncTabs();
    renderKpis();
    renderKindButtons();
    if (!data) {
      return body.replaceChildren(h('p', { class: 'vp3d-muted' }, 'Đang tải trạng thái đội NEXT…'));
    }
    if (tab === 'overview') {
      body.replaceChildren(...[renderAlertsSection(true), renderKanbanSection(), renderAgentsSection(true)].filter(Boolean));
    } else if (tab === 'kanban') {
      body.replaceChildren(renderKanbanSection());
    } else if (tab === 'agents') {
      body.replaceChildren(renderAgentsSection(false));
    } else {
      body.replaceChildren(renderAlertsSection(false));
    }
  }

  function setTab(nextTab = 'overview') {
    tab = DASH_TABS.includes(nextTab) ? nextTab : 'overview';
    renderDynamic();
  }

  function open(nextTab = 'overview') {
    if (DASH_TABS.includes(nextTab)) tab = nextTab;
    openState = true;
    if (container) container.hidden = false;
    renderDynamic();
  }

  function close() {
    if (mode !== 'modal') return;
    openState = false;
    if (container) container.hidden = true;
    onClose?.();
  }

  renderDynamic();

  return {
    open,
    close,
    setTab,
    isOpen: () => openState,
    getTab: () => tab,
    setData(nextData, nextManifest) {
      data = nextData || null;
      if (nextManifest) manifest = nextManifest;
      renderDynamic();
    },
    destroy() {
      container?.replaceChildren?.();
    },
  };
}
