const num = (v, d = 1) => (Number.isFinite(v) ? Number(v).toFixed(d) : '–');

export function formatAge(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '–';
  if (sec < 60) return `${Math.round(sec)}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ${String(Math.round(sec % 60)).padStart(2, '0')}s`;
  return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m`;
}

export function formatPerfHudLines(s = {}) {
  const tri = Number(s.triangles);
  return [
    `FPS avg/min: ${num(s.fpsAvg)} / ${num(s.fpsMin)}`,
    `frame ms: ${num(s.frameMs)}`,
    `draw calls: ${Number.isFinite(s.drawCalls) ? s.drawCalls : '–'}`,
    `triangles: ${Number.isFinite(tri) ? (tri >= 1000 ? `${(tri / 1000).toFixed(1)}k` : tri) : '–'}`,
    `DPR (tier): ${num(s.dpr, 2)} (${s.tier || '–'})`,
    `loadToFirstFrame ms: ${Number.isFinite(s.loadToFirstFrameMs) ? Math.round(s.loadToFirstFrameMs) : '–'}`,
    `dataAge: ${formatAge(s.dataAgeSec)}`,
  ];
}

export function createPerfHud(container, { initiallyVisible = false } = {}) {
  const el = document.createElement('pre');
  el.className = 'vp3d-perf';
  el.setAttribute('aria-live', 'off');
  el.hidden = !initiallyVisible;
  container.appendChild(el);
  let last = {};
  return {
    setVisible(v) { el.hidden = !v; if (v) el.textContent = formatPerfHudLines(last).join('\n'); },
    isVisible: () => !el.hidden,
    update(snapshot) {
      last = { ...last, ...snapshot };
      if (!el.hidden) el.textContent = formatPerfHudLines(last).join('\n');
    },
    destroy() { el.remove(); },
  };
}
