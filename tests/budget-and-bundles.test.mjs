import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { verifyProject, UI_BUDGET_BYTES, UI_GZIP_BUDGET_BYTES } from '../scripts/check-budget.mjs';
import { mergeBoxGeometries } from '../src/geometry-batch.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const r = verifyProject(root);

test('verifier passes overall', () => {
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
});

test('UI source stays under NEXT budget (192 KB raw / 72 KB gzip)', () => {
  assert.equal(UI_BUDGET_BYTES, 196_608);
  assert.equal(UI_GZIP_BUDGET_BYTES, 73_728);
  assert.ok(r.uiBytes > 0 && r.uiBytes < UI_BUDGET_BYTES, `${r.uiBytes} B`);
  assert.ok(r.uiGzipBytes > 0 && r.uiGzipBytes < UI_GZIP_BUDGET_BYTES, `${r.uiGzipBytes} B gzip`);
});

test('classic bundles exist, are IIFE, non-empty', () => {
  for (const f of ['dist/probe-3d-s8.bundle.js', 'dist/vp3d-space.bundle.js']) {
    assert.ok(r.bundleSizes[f] > 1000, f);
    assert.doesNotMatch(readFileSync(join(root, f), 'utf8'), /^\s*(import|export)\s/m);
  }
});

test('probe-3d-s8.html is a single classic script page', () => {
  const html = readFileSync(join(root, 'probe-3d-s8.html'), 'utf8');
  assert.match(html, /<script src="\.\/dist\/probe-3d-s8\.bundle\.js"><\/script>/);
  assert.equal((html.match(/<script/g) || []).length, 1);
  assert.doesNotMatch(html, /type\s*=\s*["']?module|importmap|https?:\/\//i);
});

test('index.html uses the vendored three importmap + module app', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /<script type="importmap">\{"imports":\{"three":"\.\/vendor\/three\/three\.module\.js"\}\}<\/script>/);
  assert.match(html, /<script type="module" src="\.\/src\/app\.js(?:\?v=[\w.-]+)?"><\/script>/);
});

test('mergeBoxGeometries produces one indexed geometry with position/normal/color', () => {
  const g = mergeBoxGeometries([
    { x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, color: '#ff0000' },
    { x: 2, y: 0.5, z: 0, w: 2, h: 1, d: 0.5, color: '#00ff00', ry: Math.PI / 2 },
  ], THREE);
  assert.equal(g.attributes.position.count, 48);
  assert.equal(g.attributes.normal.count, 48);
  assert.equal(g.attributes.color.count, 48);
  assert.equal(g.index.count, 72);
  g.computeBoundingBox();
  // rotated box (w=2 along x → along z after 90°)
  assert.ok(Math.abs(g.boundingBox.max.z - 1) < 1e-6);
  assert.ok(Math.abs(g.boundingBox.max.x - 2.25) < 1e-6);
});

test('M4 whiteboard uses real tasks/nodes without || 1 fallback and M5 sw.js bypasses API & ?k=', () => {
  const officeSrc = readFileSync(join(root, 'src/office-m1.js'), 'utf8');
  assert.doesNotMatch(officeSrc, /waiting_operator\s*\|\|\s*1/);
  assert.match(officeSrc, /data\?\.nodes/);
  assert.match(officeSrc, /data\?\.tasks\?\.length/);
  const swSrc = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.match(swSrc, /\/public\/office/);
  assert.match(swSrc, /searchParams\.has\('k'\)/);
  assert.match(swSrc, /dashboard\.html/);
  assert.match(swSrc, /vp3d-next-m6-v4/);
  assert.match(swSrc, /isShellDoc/);
  assert.match(swSrc, /cache:\s*'no-cache'/);
  const headersSrc = readFileSync(join(root, '_headers'), 'utf8');
  assert.doesNotMatch(headersSrc, /\/src\/\*[\s\S]{0,80}max-age=3600/);
  const appSrc = readFileSync(join(root, 'src/app.js'), 'utf8');
  assert.match(appSrc, /setEventMode\('auto',\s*false\)/);
  const idxHtml = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(idxHtml, /id="lightBtn"/);
  const rigSrc = readFileSync(join(root, 'src/avatar-rig.js'), 'utf8');
  assert.doesNotMatch(rigSrc, /0\.46\s*:\s*b\.op/);
  const stagedSw = readFileSync(join(root, '.pages-dist/sw.js'), 'utf8');
  assert.equal(stagedSw, swSrc);
  const dashHtml = readFileSync(join(root, '.pages-dist/dashboard.html'), 'utf8');
  assert.doesNotMatch(dashHtml, /three\.module|GLTFLoader|DRACOLoader/);
  assert.match(dashHtml, /createDashboardController/);
});
