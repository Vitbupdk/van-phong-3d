// Classic (IIFE) entry for Muse Space S8 embed: window.MuseVP3D.mount(target, options).
// Read-only mode only — never writes state or renders Telegram deep-links.
import css from '../styles.css';
import { VERSION, DEFAULT_HUB_URL, POLL_PUBLIC_MS, DEMO_ROTATE_MS } from './constants.js';
import { loadBoardViaScript, createDemoOfficeSnapshot, DEMO_SCENARIO_COUNT, normalizeBoardData, createPoller } from './data-adapter.js';
import { createOfficeView } from './office-view.js';
import { renderStale, renderAndon, renderRoster, renderDrawer } from './ui-parts.js';
import { formatAge } from './perf-hud.js';
import { h } from './dom.js';

function injectStyles(doc) {
  if (doc.getElementById('vp3d-style')) return;
  const style = doc.createElement('style');
  style.id = 'vp3d-style';
  style.textContent = css;
  doc.head.appendChild(style);
}

export function mount(target, options = {}) {
  const doc = document;
  const root = typeof target === 'string' ? doc.querySelector(target) : target;
  if (!root) throw new Error('MuseVP3D: không tìm thấy container để mount');
  const { hubUrl = DEFAULT_HUB_URL, publicKey = '', title = 'Văn phòng 3D · NEXT', appUrl = 'https://van-phong-3d.pages.dev/' } = options;
  const demo = options.demo === true || !publicKey;
  injectStyles(doc);
  root.classList.add('vp3d', 'vp3d-space');

  const status = h('span', { class: 'vp3d-muted vp3d-status' }, 'Đang tải…');
  const refreshBtn = h('button', { type: 'button', class: 'vp3d-btn' }, 'Làm mới');
  const bar = h('header', { class: 'vp3d-topbar' },
    h('strong', { class: 'vp3d-brand' }, title),
    h('span', { class: `vp3d-pill is-${demo ? 'demo' : 'public'}` }, demo ? 'DEMO' : 'Public'),
    status,
    h('span', { class: 'vp3d-actions' }, refreshBtn,
      h('a', { class: 'vp3d-btn', href: appUrl, target: '_blank', rel: 'noopener' }, 'Mở PWA')));
  const stale = h('div', { class: 'vp3d-stale', role: 'alert', hidden: true });
  const andon = h('div', { class: 'vp3d-andon', hidden: true });
  const office = h('div', { class: 'vp3d-office' });
  const roster = h('nav', { class: 'vp3d-roster', 'aria-label': 'Đội 10 Agent NEXT' });
  const drawer = h('aside', { class: 'vp3d-drawer', hidden: true });
  root.replaceChildren(bar, stale, andon, office, roster, drawer);

  let raw = null;
  let data = null;
  let selectedId = null;
  let error = '';
  let step = 0;
  const view = createOfficeView({
    root: office, view: options.view || '3d', perf: options.perf === true,
    timeMode: options.timeMode || 'auto', camPreset: options.camPreset || 'wide',
    eventMode: options.eventMode || 'auto', onSelectAgent: (id) => select(id),
  });

  function render() {
    if (raw) data = normalizeBoardData(raw, { mode: 'public' });
    status.textContent = error || (data ? (demo ? data.scenarioLabel : `Cập nhật ${formatAge(data.dataAgeSec)} trước`) : 'Đang tải…');
    renderStale(stale, data);
    renderAndon(andon, data);
    view.setData(data, 'public');
    renderRoster(roster, data, { selectedId, onSelect: select });
    renderDrawer(drawer, selectedId && data?.agents.find((a) => a.agent_id === selectedId), { mode: 'public', onClose: () => select(null) });
  }
  function select(id) {
    selectedId = id || null;
    view.select(selectedId);
    render();
  }

  let first = true;
  async function load(force = false) {
    try {
      if (demo) {
        if (!first) step = (step + 1) % DEMO_SCENARIO_COUNT;
        first = false;
        raw = createDemoOfficeSnapshot(step);
      } else {
        raw = await loadBoardViaScript({ hubUrl, publicKey, bucket: force ? Date.now() : Math.floor(Date.now() / POLL_PUBLIC_MS) });
      }
      error = '';
    } catch (e) {
      error = `Lỗi tải dữ liệu: ${e.message || e}`;
    }
    render();
  }
  const poller = createPoller({ getIntervalMs: () => (demo ? DEMO_ROTATE_MS : POLL_PUBLIC_MS), onTick: () => load(false) });
  const onRefresh = () => load(true);
  refreshBtn.addEventListener('click', onRefresh);
  poller.start();

  return {
    refresh: onRefresh,
    setView: (v) => view.setView(v),
    togglePerf: (v) => view.togglePerf(v),
    getMetrics: () => view.getMetrics(),
    destroy() {
      poller.stop();
      refreshBtn.removeEventListener('click', onRefresh);
      view.destroy();
      root.replaceChildren();
      root.classList.remove('vp3d', 'vp3d-space');
    },
  };
}

const api = { mount, version: VERSION };
if (typeof window !== 'undefined') {
  window.MuseVP3D = api;
  const cfg = window.__VP3D_SPACE_CONFIG__;
  if (cfg && typeof cfg === 'object') {
    const go = () => { try { api.instance = mount(cfg.target || '#vp3d-space', cfg); } catch (e) { console.warn(e.message); } };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go, { once: true }) : go();
  }
}
