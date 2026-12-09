import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { verifyProject, UI_BUDGET_BYTES, UI_GZIP_BUDGET_BYTES } from '../scripts/check-budget.mjs';
import { mergeBoxGeometries } from '../src/geometry-batch.js';
import { handleOfficeProxy, handleBoardPublicJs } from '../scripts/cf-pages-proxy.mjs';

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
  for (const f of ['dist/probe-3d-s8.bundle.js', 'dist/vp3d-space.bundle.js', 'dist/vp3d-s1.bundle.js']) {
    assert.ok(r.bundleSizes[f] > 1000, f);
    const code = readFileSync(join(root, f), 'utf8');
    assert.doesNotMatch(code, /^\s*(import|export)\s/m);
    if (f !== 'dist/probe-3d-s8.bundle.js') {
      assert.doesNotMatch(code, /workers\.dev/i, `${f} must not embed workers.dev`);
      assert.doesNotMatch(code, /<iframe|type=["']?module/i, `${f} must not embed iframe/module`);
    }
  }
  const s1Code = readFileSync(join(root, 'dist/vp3d-s1.bundle.js'), 'utf8');
  assert.match(s1Code, /MuseS1Dash/);
  const s8Code = readFileSync(join(root, 'dist/vp3d-space.bundle.js'), 'utf8');
  assert.match(s8Code, /MuseVP3D/);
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
  assert.match(swSrc, /startsWith\('\/api\/'\)/);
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

test('Pages Functions handlers proxy /api/office and /api/(v2/)?board-public.js safely without leaking secrets', async () => {
  const secretCore = 'https://core.example.workers.dev';
  const env = { NEXT_CORE_URL: secretCore, BOSS_PIN: '4242' };
  let lastCall = null;
  const fakeFetch = async (url, init) => {
    lastCall = { url, init };
    return new Response(JSON.stringify({
      version: 'next-1',
      at: 1_800_000_000_000,
      agents: [{ id: 'Bep', role: 'coord', state: 'working', taskRef: 'T-12', prompt: 'SECRET_PROMPT' }],
      nodes: [{ id: 'pc', label: 'PC nhà', state: 'ok', lastSeen: 1_800_000_000_000 }],
      tasks: [{ ref: 'T-12', kind: 'PM', stage: 'maker', pmStatus: 'in_progress', title: 'SECRET_TITLE' }],
      alerts: [],
    }), { status: 200, headers: { 'content-type': 'application/json', etag: '"e1"' } });
  };

  // 1. CORS preflight
  const pre = await handleOfficeProxy({ request: new Request('https://van-phong-3d.pages.dev/api/office', { method: 'OPTIONS' }), env, fetchImpl: fakeFetch });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), '*');

  // 2. /api/office?k=...
  const rOff = await handleOfficeProxy({ request: new Request('https://van-phong-3d.pages.dev/api/office?k=key-123'), env, fetchImpl: fakeFetch });
  assert.equal(rOff.status, 200);
  assert.equal(lastCall.url, `${secretCore}/public/office`);
  assert.equal(lastCall.init.headers['X-Office-Key'], 'key-123');
  assert.equal(rOff.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(rOff.headers.get('Cache-Control'), 'public, max-age=15');
  const offBody = await rOff.text();
  assert.doesNotMatch(offBody, /workers\.dev|SECRET_PROMPT|SECRET_TITLE|key-123|4242/);
  const offJson = JSON.parse(offBody);
  assert.equal(offJson.tasks[0].pmStatus, 'in_progress');

  // 3. Missing NEXT_CORE_URL -> 503
  const rMissing = await handleOfficeProxy({ request: new Request('https://van-phong-3d.pages.dev/api/office'), env: {}, fetchImpl: fakeFetch });
  assert.equal(rMissing.status, 503);

  // 4. /api/board-public.js with safe ?cb= and invalid ?cb=
  const rJs = await handleBoardPublicJs({ request: new Request('https://van-phong-3d.pages.dev/api/board-public.js?k=key-123&cb=MuseCb.onLoad'), env, fetchImpl: fakeFetch });
  assert.equal(rJs.status, 200);
  assert.match(rJs.headers.get('Content-Type') || '', /application\/javascript/);
  const jsBody = await rJs.text();
  assert.match(jsBody, /^window\.__MUSE_BOARD__=/);
  assert.match(jsBody, /window\.__MUSE_V2_BOARD__=window\.__MUSE_BOARD__/);
  assert.match(jsBody, /if\(typeof MuseCb\.onLoad==="function"\)MuseCb\.onLoad\(window\.__MUSE_BOARD__\);$/);
  assert.doesNotMatch(jsBody, /workers\.dev|SECRET_PROMPT|SECRET_TITLE|4242/);

  const rUnsafeCb = await handleBoardPublicJs({ request: new Request('https://van-phong-3d.pages.dev/api/v2/board-public.js?k=key-123&cb=alert(1)//'), env, fetchImpl: fakeFetch });
  assert.equal(rUnsafeCb.status, 200);
  const unsafeBody = await rUnsafeCb.text();
  assert.doesNotMatch(unsafeBody, /alert\(1\)/);

  // 5. Optional 4-digit PIN gate
  const rBadPin = await handleBoardPublicJs({ request: new Request('https://van-phong-3d.pages.dev/api/board-public.js?k=key-123&pin=9999'), env, fetchImpl: fakeFetch });
  assert.equal(rBadPin.status, 403);
  assert.doesNotMatch(await rBadPin.text(), /4242/);
  const rGoodPin = await handleBoardPublicJs({ request: new Request('https://van-phong-3d.pages.dev/api/board-public.js?k=key-123&pin=4242'), env, fetchImpl: fakeFetch });
  assert.equal(rGoodPin.status, 200);
  assert.equal(rGoodPin.headers.get('Cache-Control'), 'no-store');
});
