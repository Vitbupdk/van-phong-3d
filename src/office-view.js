// Viewport controller shared by PWA (app.js) and Space S8 embed (space-entry.js).
import { h } from './dom.js';
import { createOfficeScene, LIFE_EVENTS } from './scene3d.js';
import { createPerfHud } from './perf-hud.js';
import { renderFallbackView } from './fallback-view.js';

export const VIEWS = ['3d', '2d', 'text'];
const CAM_CYCLE = ['wide', 'close', 'life3b', 'pantry', 'highfive'];

export function createOfficeView({
  root, view = '3d', perf = false, timeMode = 'auto', camPreset = 'wide',
  eventMode = 'auto', manifest, onSelectAgent, onViewChange,
} = {}) {
  const stage = h('div', { class: 'vp3d-stage' });
  const btn = (label, title, fn) => h('button', { type: 'button', class: 'vp3d-ctl', title, 'aria-label': title, onclick: fn }, label);
  let camIdx = Math.max(0, CAM_CYCLE.indexOf(camPreset));
  let curTime = timeMode;
  let curEvent = eventMode;

  const timeBtn = btn('☼', 'Đổi sáng / tối (lightmap Cycles ngày ↔ đêm)', () => {
    const info = scene?.getTimeMode?.();
    curTime = info?.night ? 'day' : 'night';
    scene?.setTimeMode(curTime, false);
  });
  const camBtn = btn('⊞', 'Chuyển góc camera (Toàn cảnh / Cận Bẹp / Pantry / Đập tay)', () => {
    camIdx = (camIdx + 1) % CAM_CYCLE.length;
    scene?.setCameraPreset(CAM_CYCLE[camIdx]);
  });
  const zoomCtl = h('div', { class: 'vp3d-ctl-group' },
    timeBtn, camBtn,
    btn('+', 'Phóng to', () => scene?.zoomBy(1.28)),
    btn('−', 'Thu nhỏ', () => scene?.zoomBy(0.78)),
    btn('↺', 'Đặt lại góc toàn cảnh', () => { camIdx = 0; scene?.resetCamera(); }));
  const perfBtn = btn('FPS', 'Bật/tắt Perf HUD', () => togglePerf());

  // Mục 3b interactive office-life event bar (bottom-left over canvas)
  const shortEvt = { auto: '✨ Tự động', chat: '🏓 Giải trí 3b', highfive: '★ Đập tay QA', standup: '📋 Họp 8h', qafail: '⚠ QA FAIL' };
  const evtBtns = LIFE_EVENTS.map((ev) => h('button', {
    type: 'button',
    class: 'vp3d-evbtn',
    'data-ev': ev.id,
    'aria-pressed': String(ev.id === curEvent),
    title: ev.label,
    onclick: () => setEventMode(ev.id, false),
  }, shortEvt[ev.id] || ev.id));
  const evtBar = h('div', { class: 'vp3d-evbar', role: 'group', 'aria-label': 'Cảnh đời sống văn phòng' }, ...evtBtns);

  const viewport = h('div', { class: 'vp3d-viewport' }, stage, evtBar, h('div', { class: 'vp3d-controls' }, zoomCtl, perfBtn));
  root.append(viewport);
  const hud = createPerfHud(viewport, { initiallyVisible: perf });
  if (perf) perfBtn.setAttribute('aria-pressed', 'true');

  let scene = null;
  let current = VIEWS.includes(view) ? view : '3d';
  let reason = null;
  let data = null;
  let mode = 'public';
  let selectedId = null;
  const select = (id) => { selectedId = id; onSelectAgent?.(id); };

  function syncEvtBtns(ev) {
    curEvent = ev;
    for (const b of evtBtns) b.setAttribute('aria-pressed', String(b.dataset.ev === ev));
  }
  function setEventMode(ev, instant = false) {
    syncEvtBtns(ev);
    scene?.setEventMode(ev, instant);
  }

  function render() {
    viewport.dataset.view = current;
    if (current === '3d' && !reason) {
      if (!scene) {
        stage.replaceChildren();
        scene = createOfficeScene({
          container: stage, perfHud: hud, timeMode: curTime,
          camPreset: CAM_CYCLE[camIdx], eventMode: curEvent,
          onSelectAgent: select,
          onTimeChange: (_m, night) => { timeBtn.textContent = night ? '☾' : '☼'; viewport.dataset.theme = night ? 'night' : 'day'; },
          onEventChange: (ev) => syncEvtBtns(ev),
          onFallback: (r) => { reason = r; scene = null; setView('2d'); },
        });
        if (!scene) return;
        if (selectedId) scene.selectAgent(selectedId);
      }
      if (data) scene.setData(data);
    } else {
      scene?.destroy(); scene = null;
      renderFallbackView(stage, data, { variant: current === 'text' ? 'text' : '2d', mode, manifest, selectedId, onSelectAgent: select, reason });
      hud.update({ dataAgeSec: data?.dataAgeSec, drawCalls: 0, triangles: 0 });
    }
    zoomCtl.hidden = !scene;
    evtBar.hidden = !scene;
  }

  function setView(v) {
    current = VIEWS.includes(v) ? v : '2d';
    if (current === '3d' && reason) current = '2d';
    render(); onViewChange?.(current, reason);
  }
  function togglePerf(force) {
    hud.setVisible(force ?? !hud.isVisible());
    perfBtn.setAttribute('aria-pressed', String(hud.isVisible()));
  }

  render();
  return {
    setData(next, nextMode = 'public') { data = next; mode = nextMode; if (scene) { scene.setData(next); hud.update({ dataAgeSec: next?.dataAgeSec }); } else render(); },
    setView, getView: () => current, getFallbackReason: () => reason,
    setManifest(m) { manifest = m; if (!scene) render(); },
    select(id) { selectedId = id; scene ? scene.selectAgent(id) : render(); },
    focusAgent(id, instant) { scene?.focusAgent(id, instant); },
    setCameraPreset(name, instant) { scene?.setCameraPreset(name, instant); },
    setTimeMode(m, instant) { curTime = m; scene?.setTimeMode(m, instant); },
    setEventMode, togglePerf,
    getMetrics: () => scene?.getMetrics() || null,
    destroy() { scene?.destroy(); hud.destroy(); viewport.remove(); },
  };
}
