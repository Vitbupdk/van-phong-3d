// PWA controller for index.html (ES modules + importmap → ./vendor/three/three.module.js).
import { DEFAULT_HUB_URL, POLL_PUBLIC_MS, POLL_BOSS_MS, ROSTER_BY_ID } from './constants.js';
import { fetchBoardPublic, fetchBoardLite, createDemoBoardSnapshot, normalizeBoardData, createPoller } from './data-adapter.js';
import { createOfficeView, VIEWS } from './office-view.js';
import { renderStale, renderAndon, renderRoster, renderDrawer } from './ui-parts.js';
import { formatAge } from './perf-hud.js';

const LS = { key: 'vp3d.publicKey', pin: 'vp3d.bossPin', view: 'vp3d.view' };
const store = {
  get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } },
};
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const demo = params.get('demo') === '1';
if (params.has('k')) {
  store.set(LS.key, (params.get('k') || '').trim());
  params.delete('k'); // keep the View Key out of the address bar / screenshots
  const qs = params.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
}
const hubUrl = DEFAULT_HUB_URL;
const qsView = params.get('mode');
const startView = VIEWS.includes(qsView) ? qsView : VIEWS.includes(store.get(LS.view)) ? store.get(LS.view) : '3d';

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
  manifest,
  onSelectAgent: (id) => select(id),
  onViewChange: (v, reason) => {
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
    if (reason) $('status').textContent = `3D không khả dụng (${reason}) — đã chuyển sang 2D.`;
  },
});

function sourceMode() {
  if (demo) return 'demo';
  if (store.get(LS.pin)) return 'boss';
  return store.get(LS.key) ? 'public' : 'demo';
}

async function load() {
  const want = sourceMode();
  try {
    if (want === 'boss') raw = await fetchBoardLite(hubUrl, store.get(LS.pin));
    else if (want === 'public') raw = await fetchBoardPublic(hubUrl, store.get(LS.key));
    else raw = createDemoBoardSnapshot();
    source = want;
    error = '';
  } catch (e) {
    if (want === 'boss' && (e.status === 401 || e.status === 403)) {
      store.set(LS.pin, '');
      error = 'Boss PIN không hợp lệ — đã xoá PIN đã lưu.';
      return load();
    }
    error = `Lỗi tải board: ${e.message || e}`;
  }
  render();
}

function render() {
  if (raw) data = normalizeBoardData(raw, { mode: source === 'boss' ? 'boss' : 'public' });
  const label = { demo: 'DEMO', public: 'Public', boss: 'Boss' }[source];
  $('modeBadge').textContent = label;
  $('modeBadge').className = `vp3d-pill is-${source}`;
  $('lockBtn').textContent = source === 'boss' ? '🔓 Boss' : '🔒 Mở khoá';
  $('status').textContent = error || (data ? `Cập nhật ${formatAge(data.dataAgeSec)} trước · ${data.version}` : 'Đang tải…');
  renderStale($('stale'), data);
  renderAndon($('andon'), data);
  view.setData(data, data?.mode);
  renderRoster($('roster'), data, { manifest, selectedId, onSelect: select });
  renderDrawer($('drawer'), selectedId && data?.agents.find((a) => a.agent_id === selectedId), {
    manifest, mode: data?.mode, onClose: () => select(null),
  });
}

function select(id) {
  selectedId = id && ROSTER_BY_ID[id] ? id : null;
  view.select(selectedId);
  render();
}

const poller = createPoller({ getIntervalMs: () => (source === 'boss' ? POLL_BOSS_MS : POLL_PUBLIC_MS), onTick: load });

// UI wiring
for (const b of document.querySelectorAll('[data-view]')) {
  b.setAttribute('aria-pressed', String(b.dataset.view === view.getView()));
  b.addEventListener('click', () => { store.set(LS.view, b.dataset.view); view.setView(b.dataset.view); });
}
$('refreshBtn').addEventListener('click', () => poller.refresh());
const dlg = $('authDialog');
$('lockBtn').addEventListener('click', () => {
  $('keyInput').value = store.get(LS.key);
  $('pinInput').value = '';
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
});
$('authForm').addEventListener('submit', (e) => {
  e.preventDefault();
  store.set(LS.key, $('keyInput').value.trim());
  const pin = $('pinInput').value.trim();
  if (pin) store.set(LS.pin, pin);
  dlg.close();
  poller.refresh();
});
$('authCancel').addEventListener('click', () => dlg.close());
$('authForget').addEventListener('click', () => { store.set(LS.pin, ''); store.set(LS.key, ''); dlg.close(); poller.refresh(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && selectedId) select(null); });
setInterval(() => { if (!document.hidden && raw) render(); }, 60_000); // refresh age / stale banner

fetch('./assets/avatars/manifest.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : null))
  .then((m) => { if (m && typeof m.avatars === 'object') { manifest = m; view.setManifest(m); render(); } })
  .catch(() => {});

poller.start();
