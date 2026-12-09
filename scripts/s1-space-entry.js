// Classic (IIFE) entry for Space S1 (dashboard-muse-teamwork) on HuggingFace Spaces.
import css from '../styles.css';
import { VERSION, POLL_PUBLIC_MS, OFFICE_CACHE_TTL_MS, DEMO_ROTATE_MS, ROSTER_BY_ID } from '../src/constants.js';
import { createOfficeClient, loadBoardViaScript, createDemoOfficeSnapshot, DEMO_SCENARIO_COUNT, normalizeBoardData, createPoller } from '../src/data-adapter.js';
import { createDashboardController } from '../src/dashboard.js';
import { renderStale, renderDrawer } from '../src/ui-parts.js';
import { formatAge } from '../src/perf-hud.js';
import { h } from '../src/dom.js';

const PAGES_BASE = 'https://van-phong-3d.pages.dev';
const LS_KEY = 'vp3d.s1.key';
const PIN_RE = /^\d{4}$/;

function injectStyles(doc) {
  if (doc.getElementById('vp3d-style')) return;
  const s = doc.createElement('style');
  s.id = 'vp3d-style';
  s.textContent = css;
  doc.head.appendChild(s);
}

export function mount(target, options = {}) {
  const doc = document;
  const root = typeof target === 'string' ? doc.querySelector(target) : target;
  if (!root) throw new Error('MuseS1Dash: thiếu container');

  const officeApi = options.officeApi || `${PAGES_BASE}/api/office`;
  const hubUrl = options.hubUrl || PAGES_BASE;
  const useJsonp = options.jsonp === true || options.transport === 'script';
  const title = options.title || '✦ Dashboard · NEXT';
  const office3dUrl = options.office3dUrl || `${PAGES_BASE}/?view=3d`;
  const liteUrl = options.liteUrl || `${PAGES_BASE}/lite`;

  const store = {
    get: () => { try { return localStorage.getItem(LS_KEY) || ''; } catch { return ''; } },
    set: (v) => { try { v ? localStorage.setItem(LS_KEY, v) : localStorage.removeItem(LS_KEY); } catch {} },
    raw: () => { try { return localStorage; } catch { return null; } },
  };

  let forceDemo = options.demo === true;
  let inlineKey = String(options.viewKey || options.publicKey || '').trim();
  let pin = PIN_RE.test(String(options.pin || '').trim()) ? String(options.pin).trim() : '';

  try {
    const params = new URLSearchParams(location.search);
    if (params.has('demo')) forceDemo = params.get('demo') === '1';
    if (params.has('k')) {
      const k = String(params.get('k') || '').trim();
      if (k) { store.set(k); inlineKey = k; forceDemo = false; }
      params.delete('k');
      const qs = params.toString();
      history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
    }
  } catch {}

  const activeKey = () => inlineKey || store.get();
  const isDemo = () => forceDemo || !activeKey();

  injectStyles(doc);
  root.classList.add('vp3d', 'vp3d-app', 'vp3d-dash-page');

  const modeBadge = h('span', { class: 'vp3d-pill' }, '…');
  const statusEl = h('span', { class: 'vp3d-muted vp3d-status', 'aria-live': 'polite' }, 'Đang tải…');
  const refreshBtn = h('button', { type: 'button', class: 'vp3d-btn', 'aria-label': 'Làm mới' }, '↻');
  const lockBtn = h('button', { type: 'button', class: 'vp3d-btn' }, '🔑 Kết nối');
  const topbar = h(
    'header',
    { class: 'vp3d-topbar' },
    h('strong', { class: 'vp3d-brand' }, title),
    modeBadge,
    statusEl,
    h(
      'span',
      { class: 'vp3d-actions' },
      h('a', { class: 'vp3d-btn', href: office3dUrl, target: '_blank', rel: 'noopener' }, 'Văn phòng 3D'),
      h('a', { class: 'vp3d-btn', href: liteUrl, target: '_blank', rel: 'noopener' }, 'D1-lite'),
      refreshBtn,
      lockBtn,
    ),
  );
  const staleEl = h('div', { class: 'vp3d-stale', role: 'alert', hidden: true });
  const mainEl = h('main', { class: 'vp3d-dash-page-main', 'aria-live': 'polite' });
  const drawerEl = h('aside', { class: 'vp3d-drawer', hidden: true });

  const keyInput = h('input', { type: 'password', placeholder: '12 ký tự (OFFICE_VIEW_KEY)', autocomplete: 'off', spellcheck: 'false' });
  const pinInput = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', placeholder: '4 chữ số (tùy chọn)', autocomplete: 'off', spellcheck: 'false' });
  const formErr = h('p', { class: 'vp3d-muted', style: 'color:#be123c;margin:0 0 8px', hidden: true });
  const forgetBtn = h('button', { type: 'button', class: 'vp3d-btn' }, 'Dùng DEMO');
  const cancelBtn = h('button', { type: 'button', class: 'vp3d-btn' }, 'Huỷ');
  const saveBtn = h('button', { type: 'submit', class: 'vp3d-btn is-primary' }, 'Lưu');
  const form = h(
    'form',
    { method: 'dialog' },
    h('h2', null, 'Kết nối Dashboard NEXT'),
    h('label', null, 'Khóa xem chỉ-đọc (12B key)', keyInput),
    h('label', null, 'PIN duyệt nhanh (4 số, tùy chọn)', pinInput),
    formErr,
    h('p', { class: 'vp3d-muted' }, 'Bỏ trống để chạy DEMO 8 trạng thái. Chỉ lưu khóa xem trong trình duyệt này.'),
    h('div', { class: 'vp3d-actions' }, forgetBtn, cancelBtn, saveBtn),
  );
  const dlg = h('dialog', { class: 'vp3d-dialog' }, form);

  root.replaceChildren(topbar, staleEl, mainEl, drawerEl, dlg);

  let raw = null;
  let data = null;
  let selectedId = null;
  let disconnected = false;
  let fromCache = false;
  let error = '';
  let step = 0;
  let first = true;
  const manifest = { avatars: {} };

  const client = createOfficeClient({
    getConfig: () => ({
      apiUrl: officeApi,
      viewKey: activeKey(),
      forceDemo: isDemo(),
      authMode: options.authMode === 'query' ? 'query' : 'header',
    }),
    storage: store.raw(),
    cacheTtlMs: OFFICE_CACHE_TTL_MS,
  });

  const dash = createDashboardController({
    container: mainEl,
    mode: 'page',
    back3dUrl: office3dUrl,
    onSelectAgent: (id) => select(id),
    onRefresh: () => load(true),
  });
  if (options.tab) dash.setTab(options.tab);

  function render() {
    const demo = isDemo();
    if (raw) data = normalizeBoardData(raw, { mode: 'public', isLive: !demo, disconnected, fromCache, error });
    modeBadge.textContent = disconnected ? 'MẤT KẾT NỐI' : demo ? 'DEMO 8 TT' : 'TRỰC TIẾP';
    modeBadge.className = `vp3d-pill is-${disconnected ? 'offline' : demo ? 'demo' : 'public'}`;
    statusEl.textContent = disconnected
      ? `Mất kết nối · dữ liệu cũ ${data?.dataAgeSec != null ? `${formatAge(data.dataAgeSec)} trước` : 'trống'}`
      : (data ? (demo ? `${data.scenarioLabel} · Chỉ đọc` : `Cập nhật ${formatAge(data.dataAgeSec)} trước${fromCache ? ' · đệm 20s' : ''}`) : 'Đang tải…');
    renderStale(staleEl, data);
    dash.setData(data, manifest);
    renderDrawer(drawerEl, selectedId && data?.agents.find((a) => a.agent_id === selectedId), {
      manifest,
      mode: 'public',
      onClose: () => select(null),
    });
  }

  function select(id) {
    selectedId = id && ROSTER_BY_ID[id] ? id : null;
    render();
  }

  async function load(force = false) {
    const demo = isDemo();
    if (demo && !first) step = (step + 1) % DEMO_SCENARIO_COUNT;
    first = false;

    if (useJsonp && !demo) {
      try {
        const b = `${force ? Date.now() : Math.floor(Date.now() / POLL_PUBLIC_MS)}${pin ? `&pin=${encodeURIComponent(pin)}` : ''}`;
        raw = await loadBoardViaScript({ hubUrl, publicKey: activeKey(), bucket: b });
        disconnected = false;
        fromCache = false;
        error = '';
      } catch (e) {
        disconnected = true;
        error = e?.message || 'Lỗi tải dữ liệu';
        if (!raw) raw = { version: 'next-1', at: 0, agents: [], nodes: [], tasks: [], alerts: [] };
      }
      return render();
    }

    const r = await client.load({ force, scenario: step });
    disconnected = r.disconnected;
    fromCache = r.fromCache;
    error = r.error || '';
    if (r.raw) raw = r.raw;
    else if (!raw) raw = { version: 'next-1', at: 0, agents: [], nodes: [], tasks: [], alerts: [] };
    render();
  }

  const closeDlg = () => { dlg.close ? dlg.close() : dlg.removeAttribute('open'); };
  const openDlg = () => {
    keyInput.value = activeKey();
    pinInput.value = pin;
    formErr.hidden = true;
    dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
  };

  const onFormSubmit = (e) => {
    e.preventDefault();
    const nextPin = pinInput.value.trim();
    if (nextPin && !PIN_RE.test(nextPin)) {
      formErr.textContent = 'PIN phải đúng 4 chữ số.';
      formErr.hidden = false;
      return;
    }
    const nextKey = keyInput.value.trim();
    inlineKey = nextKey;
    store.set(nextKey);
    pin = nextPin;
    forceDemo = !nextKey;
    client.clearCache();
    closeDlg();
    load(true);
  };

  const onForget = () => {
    inlineKey = '';
    pin = '';
    store.set('');
    forceDemo = true;
    client.clearCache();
    closeDlg();
    load(true);
  };

  const poller = createPoller({
    getIntervalMs: () => (isDemo() ? DEMO_ROTATE_MS : POLL_PUBLIC_MS),
    onTick: () => load(false),
  });

  const onRefresh = () => load(true);
  const onOff = () => { if (!isDemo()) { disconnected = true; error = 'Mất kết nối mạng'; render(); } };
  const onOn = () => { if (!isDemo()) load(true); };

  lockBtn.addEventListener('click', openDlg);
  cancelBtn.addEventListener('click', closeDlg);
  forgetBtn.addEventListener('click', onForget);
  form.addEventListener('submit', onFormSubmit);
  refreshBtn.addEventListener('click', onRefresh);
  addEventListener('offline', onOff);
  addEventListener('online', onOn);
  poller.start();

  return {
    refresh: onRefresh,
    setTab: (t) => dash.setTab(t),
    getState: () => ({ demo: isDemo(), disconnected, fromCache, error, hasPin: Boolean(pin), dataAgeSec: data?.dataAgeSec ?? null }),
    destroy() {
      poller.stop();
      lockBtn.removeEventListener('click', openDlg);
      cancelBtn.removeEventListener('click', closeDlg);
      forgetBtn.removeEventListener('click', onForget);
      form.removeEventListener('submit', onFormSubmit);
      refreshBtn.removeEventListener('click', onRefresh);
      removeEventListener('offline', onOff);
      removeEventListener('online', onOn);
      dash.destroy();
      root.replaceChildren();
      root.classList.remove('vp3d', 'vp3d-app', 'vp3d-dash-page');
    },
  };
}

const api = { mount, version: VERSION };
if (typeof window !== 'undefined') {
  window.MuseS1Dash = api;
  const cfg = window.__VP3D_S1_CONFIG__;
  if (cfg && typeof cfg === 'object') {
    const go = () => { try { api.instance = mount(cfg.target || '#vp3d-s1', cfg); } catch (e) { console.warn(e.message); } };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go, { once: true }) : go();
  }
}
