// PWA controller for index.html — NEXT 10-agent 3D Office (read-only) + rotating 8-state demo.
import { DEMO_ROTATE_MS, POLL_PUBLIC_MS, ROSTER_BY_ID } from './constants.js';
import {
  fetchOfficePublic, createDemoOfficeSnapshot, DEMO_SCENARIO_COUNT,
  normalizeBoardData, createPoller,
} from './data-adapter.js';
import { createOfficeView, VIEWS } from './office-view.js';
import { renderStale, renderAndon, renderRoster, renderDrawer } from './ui-parts.js';
import { formatAge } from './perf-hud.js';

const LS = { key: 'vp3d.officeKey', api: 'vp3d.officeApi', view: 'vp3d.view' };
const store = {
  get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } },
};
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const forceDemo = params.get('demo') === '1';
if (params.has('k')) {
  store.set(LS.key, (params.get('k') || '').trim());
  params.delete('k'); // strip read-only key from address bar & screenshots
  const qs = params.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
}
const qsView = params.get('mode') || params.get('view');
const startView = VIEWS.includes(qsView) ? qsView : VIEWS.includes(store.get(LS.view)) ? store.get(LS.view) : '3d';
const initTime = params.get('time') || 'auto';
const initCam = params.get('cam') || 'wide';
const initEvent = params.get('event') || 'auto';
let scenario = Math.max(0, Math.min(DEMO_SCENARIO_COUNT - 1, Number(params.get('step')) || 0));
let cycling = params.get('cycle') !== '0';

let raw = null;
let source = 'demo';
let data = null;
let error = '';
let selectedId = null;
let manifest = { avatars: {} };

const view = createOfficeView({
  root: $('office'),
  view: startView,
  perf: params.get('perf') === '1',
  timeMode: initTime,
  camPreset: initCam,
  eventMode: initEvent,
  manifest,
  onSelectAgent: (id) => select(id),
  onViewChange: (v, reason) => {
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
    if (reason) $('status').textContent = `3D không khả dụng (${reason}) — đã chuyển sang 2D.`;
  },
});

const sourceMode = () => (!forceDemo && store.get(LS.key) && store.get(LS.api) ? 'public' : 'demo');

const EVT_CYCLE = ['auto', 'chat', 'highfive', 'standup', 'qafail'];
let evTick = Math.max(0, EVT_CYCLE.indexOf(initEvent));
function advanceDemo() {
  scenario = (scenario + 1) % DEMO_SCENARIO_COUNT;
  evTick = (evTick + 1) % EVT_CYCLE.length;
  view.setEventMode(EVT_CYCLE[evTick], false);
}
async function load(advance = false) {
  const want = sourceMode();
  try {
    if (want === 'public') {
      raw = await fetchOfficePublic(store.get(LS.api), store.get(LS.key));
    } else {
      if (advance && cycling) advanceDemo();
      raw = createDemoOfficeSnapshot(scenario);
    }
    source = want;
    error = '';
  } catch (e) {
    error = `Lỗi tải dữ liệu: ${e.message || e}`;
    if (!raw) raw = createDemoOfficeSnapshot(scenario);
  }
  render();
}

function render() {
  if (raw) data = normalizeBoardData(raw, { mode: 'public' });
  const isDemo = source === 'demo';
  $('modeBadge').textContent = isDemo ? 'DEMO 8 TT' : 'TRỰC TIẾP';
  $('modeBadge').className = `vp3d-pill is-${source}`;
  $('cycleBtn').hidden = !isDemo;
  $('nextBtn').hidden = !isDemo;
  $('cycleBtn').textContent = cycling ? '⏸' : '▶';
  $('cycleBtn').title = cycling ? 'Tạm dừng xoay 8 trạng thái' : 'Tiếp tục xoay 8 trạng thái';
  $('status').textContent = error || (data
    ? (isDemo ? `${data.scenarioLabel} · Chỉ đọc` : `Cập nhật ${formatAge(data.dataAgeSec)} trước · Chỉ đọc`)
    : 'Đang tải…');
  renderStale($('stale'), data);
  renderAndon($('andon'), data);
  view.setData(data, 'public');
  renderRoster($('roster'), data, { manifest, selectedId, onSelect: select });
  renderDrawer($('drawer'), selectedId && data?.agents.find((a) => a.agent_id === selectedId), {
    manifest,
    mode: 'public',
    onClose: () => select(null),
    onFocus: (id) => view.focusAgent(id),
  });
}

function select(id) {
  selectedId = id && ROSTER_BY_ID[id] ? id : null;
  view.select(selectedId);
  render();
}

let firstTick = true;
const poller = createPoller({
  getIntervalMs: () => (sourceMode() === 'demo' ? DEMO_ROTATE_MS : POLL_PUBLIC_MS),
  onTick: () => { const adv = !firstTick; firstTick = false; return load(adv); },
});

for (const b of document.querySelectorAll('[data-view]')) {
  b.setAttribute('aria-pressed', String(b.dataset.view === view.getView()));
  b.addEventListener('click', () => { store.set(LS.view, b.dataset.view); view.setView(b.dataset.view); });
}
$('cycleBtn').addEventListener('click', () => { cycling = !cycling; render(); });
$('nextBtn').addEventListener('click', () => { advanceDemo(); raw = createDemoOfficeSnapshot(scenario); render(); });
$('refreshBtn').addEventListener('click', () => load(false));

const dlg = $('authDialog');
$('lockBtn').addEventListener('click', () => {
  $('apiInput').value = store.get(LS.api);
  $('keyInput').value = store.get(LS.key);
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
});
$('authForm').addEventListener('submit', (e) => {
  e.preventDefault();
  store.set(LS.api, $('apiInput').value.trim());
  store.set(LS.key, $('keyInput').value.trim());
  dlg.close();
  firstTick = true;
  poller.refresh();
});
$('authCancel').addEventListener('click', () => dlg.close());
$('authForget').addEventListener('click', () => {
  store.set(LS.api, '');
  store.set(LS.key, '');
  dlg.close();
  firstTick = true;
  poller.refresh();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && selectedId) select(null); });

fetch('./assets/avatars/manifest.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : null))
  .then((m) => { if (m && typeof m.avatars === 'object') { manifest = m; view.setManifest(m); render(); } })
  .catch(() => {});

window.__VP3D_APP__ = {
  getMetrics: () => view.getMetrics(),
  setTimeMode: (m, instant = true) => view.setTimeMode(m, instant),
  setEventMode: (ev, instant = true) => view.setEventMode(ev, instant),
  setCameraPreset: (p, instant = true) => view.setCameraPreset(p, instant),
  focusAgent: (id, instant = true) => view.focusAgent(id, instant),
  setScenario: (i) => { scenario = ((Number(i) || 0) % DEMO_SCENARIO_COUNT + DEMO_SCENARIO_COUNT) % DEMO_SCENARIO_COUNT; raw = createDemoOfficeSnapshot(scenario); render(); },
  setCycling: (on) => { cycling = Boolean(on); render(); },
  setView: (v) => view.setView(v),
  togglePerf: (v) => view.togglePerf(v),
  select,
};

poller.start();
