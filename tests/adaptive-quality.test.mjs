import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAdaptiveQualityController } from '../src/adaptive-quality.js';
import { formatPerfHudLines } from '../src/perf-hud.js';

function run(ctrl, fromMs, toMs, fps) {
  const step = 1000 / fps;
  let t = fromMs;
  for (; t <= toMs; t += step) ctrl.recordFrame(t);
  return t;
}

test('FPS < 28 for 3s downgrades to low tier (dpr 1, no shadows)', () => {
  const changes = [];
  const c = createAdaptiveQualityController({ loadStartMs: 0, onChange: (e) => changes.push(e) });
  run(c, 100, 3200, 20);
  const m = c.getMetrics();
  assert.equal(m.evaluated, true);
  assert.equal(m.tier, 'low');
  assert.equal(m.dpr, 1);
  assert.equal(m.shadowMapEnabled, false);
  assert.equal(m.loadToFirstFrameMs, 100);
  assert.ok(m.fpsAvg < 28 && m.fpsAvg > 18);
  assert.equal(changes.length, 1);
  assert.deepEqual(
    { tier: changes[0].tier, dpr: changes[0].dpr, shadowMapEnabled: changes[0].shadowMapEnabled, reason: changes[0].reason },
    { tier: 'low', dpr: 1, shadowMapEnabled: false, reason: 'fps-below-threshold' },
  );
});

test('no evaluation before 3s of active frames', () => {
  const c = createAdaptiveQualityController({ loadStartMs: 0 });
  run(c, 0, 2500, 10);
  assert.equal(c.getMetrics().evaluated, false);
  assert.equal(c.getMetrics().tier, 'high');
});

test('FPS >= 28 keeps high tier', () => {
  let called = false;
  const c = createAdaptiveQualityController({ loadStartMs: 0, onChange: () => { called = true; } });
  run(c, 0, 4000, 60);
  const m = c.getMetrics();
  assert.equal(m.evaluated, true);
  assert.equal(m.tier, 'high');
  assert.equal(m.dpr, 1.5);
  assert.equal(m.shadowMapEnabled, true);
  assert.equal(called, false);
  assert.ok(m.fpsAvg >= 58);
  assert.ok(m.frameMs > 15 && m.frameMs < 18);
});

test('pause()/resume() ignores hidden-tab gaps', () => {
  let called = false;
  const c = createAdaptiveQualityController({ loadStartMs: 0, onChange: () => { called = true; } });
  let t = run(c, 0, 1500, 60);
  c.pause(t);
  c.recordFrame(t + 10_000); // ignored while paused
  t += 60_000;
  c.resume(t);
  assert.ok(c.getMetrics().activeMs < 1600);
  assert.equal(c.getMetrics().evaluated, false);
  run(c, t + 1000 / 60, t + 2000, 60);
  const m = c.getMetrics();
  assert.equal(m.evaluated, true);
  assert.equal(m.tier, 'high');
  assert.ok(m.fpsAvg >= 58, `fpsAvg ${m.fpsAvg}`);
  assert.equal(called, false);
});

test('single-frame outliers are clamped', () => {
  const c = createAdaptiveQualityController({ loadStartMs: 0 });
  let t = run(c, 0, 1000, 60);
  c.recordFrame(t + 5000); // hitch without a visibility event
  const m = c.getMetrics();
  assert.ok(m.activeMs <= 1000 + 250 + 20, `activeMs ${m.activeMs}`);
});

test('formatPerfHudLines includes all 7 metrics', () => {
  const lines = formatPerfHudLines({
    fpsAvg: 57.3, fpsMin: 41, frameMs: 17.4, drawCalls: 21, triangles: 48210,
    dpr: 1.5, tier: 'high', loadToFirstFrameMs: 812.4, dataAgeSec: 125,
  });
  const text = lines.join('\n');
  assert.equal(lines.length, 7);
  for (const k of ['FPS avg/min', 'frame ms', 'draw calls', 'triangles', 'DPR (tier)', 'loadToFirstFrame ms', 'dataAge']) assert.match(text, new RegExp(k.replace(/[()]/g, '\\$&')));
  assert.match(text, /57\.3 \/ 41\.0/);
  assert.match(text, /draw calls: 21/);
  assert.match(text, /48\.2k/);
  assert.match(text, /1\.50 \(high\)/);
  assert.match(text, /812/);
  assert.match(text, /2m 05s/);
  assert.equal(formatPerfHudLines({}).length, 7);
});
