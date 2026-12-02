// Adaptive quality: one-shot downgrade after evalWindowMs of *active* (visible) frames.
const nowMs = () => (globalThis.performance ? performance.now() : Date.now());

export function createAdaptiveQualityController({
  initialDpr = 1.5,
  lowDpr = 1.0,
  fpsThreshold = 28,
  evalWindowMs = 3000,
  maxFrameDeltaMs = 250,
  loadStartMs = nowMs(),
  onChange,
} = {}) {
  const s = { tier: 'high', dpr: initialDpr, shadowMapEnabled: true, evaluated: false };
  let firstFrameMs = null;
  let lastMs = null;
  let paused = false;
  let activeMs = 0;
  let frames = 0;
  let frameMs = 0;
  let fpsMin = null;
  let bucketMs = 0;
  let bucketFrames = 0;
  let fpsAvg = 0;

  function recordFrame(t = nowMs()) {
    if (paused) return;
    if (firstFrameMs === null) firstFrameMs = t;
    if (lastMs === null) { lastMs = t; return; }
    let d = t - lastMs;
    lastMs = t;
    if (!(d > 0)) return;
    d = Math.min(d, maxFrameDeltaMs); // clamp hitches / missed visibility events
    activeMs += d;
    frames += 1;
    frameMs = frameMs ? frameMs * 0.9 + d * 0.1 : d;
    bucketMs += d;
    bucketFrames += 1;
    if (bucketMs >= 1000) {
      const f = (bucketFrames * 1000) / bucketMs;
      fpsMin = fpsMin === null ? f : Math.min(fpsMin, f);
      bucketMs = 0;
      bucketFrames = 0;
    }
    fpsAvg = (frames * 1000) / activeMs;
    if (!s.evaluated && activeMs >= evalWindowMs) {
      s.evaluated = true;
      if (fpsAvg < fpsThreshold) {
        s.tier = 'low';
        s.dpr = lowDpr;
        s.shadowMapEnabled = false;
        onChange?.({ tier: s.tier, dpr: s.dpr, shadowMapEnabled: false, reason: 'fps-below-threshold', fpsAvg });
      }
    }
  }

  return {
    recordFrame,
    pause() { paused = true; lastMs = null; },
    resume(t = nowMs()) { paused = false; lastMs = t; },
    isPaused: () => paused,
    getMetrics: () => ({
      fpsAvg: Math.round(fpsAvg * 10) / 10,
      fpsMin: fpsMin === null ? Math.round(fpsAvg * 10) / 10 : Math.round(fpsMin * 10) / 10,
      frameMs: Math.round(frameMs * 10) / 10,
      tier: s.tier,
      dpr: s.dpr,
      shadowMapEnabled: s.shadowMapEnabled,
      loadToFirstFrameMs: firstFrameMs === null ? null : Math.max(0, Math.round(firstFrameMs - loadStartMs)),
      evaluated: s.evaluated,
      activeMs: Math.round(activeMs),
    }),
  };
}
