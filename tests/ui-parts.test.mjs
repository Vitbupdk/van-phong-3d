import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderDrawer, renderStale } from '../src/ui-parts.js';
import { renderFallbackView } from '../src/fallback-view.js';
import { createDemoOfficeSnapshot, normalizeBoardData } from '../src/data-adapter.js';
import { createDashboardController, filterDashboardTasks, sortDashboardTasks } from '../src/dashboard.js';

function withFakeDom(fn) {
  const prevDoc = globalThis.document;
  const prevNode = globalThis.Node;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.attrs = {};
      this.listeners = {};
      this.children = [];
      this.hidden = false;
      this.className = '';
    }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener(ev, fn) { this.listeners[ev] = fn; }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
  }
  globalThis.Node = FakeNode;
  globalThis.document = { createElement: (tag) => new FakeNode(tag) };
  try {
    return fn(() => new FakeNode('aside'));
  } finally {
    globalThis.document = prevDoc;
    globalThis.Node = prevNode;
  }
}

const sampleAgent = {
  agent_id: 'Bep',
  name: 'Chị Bẹp',
  role: 'Điều phối',
  state: 'working',
  statusBucket: 'working',
  vm_state: 'working',
  displayZone: 'coord',
  active_task_id: 'T-12',
  step: 'plan',
  quota: 'ok',
  quotaReset: null,
  lastSeenAgeSec: 12,
  verified_state: 'claimed',
};

test('renderDrawer omits null children in public mode (no trailing "null" text)', () => {
  withFakeDom((makeEl) => {
    const el = makeEl();
    renderDrawer(el, sampleAgent, { mode: 'public' });
    assert.equal(el.hidden, false);
    assert.equal(el.children.length, 3);
    for (const child of el.children) {
      assert.ok(child instanceof globalThis.Node, `expected Node, got ${String(child)}`);
      assert.notEqual(String(child), 'null');
    }
  });
});

test('renderDrawer omits null link in boss mode when tgUrl is absent', () => {
  withFakeDom((makeEl) => {
    const el = makeEl();
    renderDrawer(el, sampleAgent, { mode: 'boss' });
    assert.equal(el.children.length, 3);
    assert.ok(el.children.every((c) => c instanceof globalThis.Node));
  });
});

test('renderDrawer includes Telegram link in boss mode when tgUrl is valid', () => {
  withFakeDom((makeEl) => {
    const el = makeEl();
    renderDrawer(el, { ...sampleAgent, tgUrl: 'https://t.me/c/5785760813/345' }, { mode: 'boss' });
    assert.equal(el.children.length, 4);
    const link = el.children[3];
    assert.equal(link.tagName, 'a');
    assert.equal(link.attrs.href, 'https://t.me/c/5785760813/345');
  });
});

test('renderDrawer adds focus button when onFocus callback is supplied', () => {
  withFakeDom((makeEl) => {
    const el = makeEl();
    renderDrawer(el, sampleAgent, { mode: 'public', onFocus: () => {} });
    assert.equal(el.children.length, 4);
    assert.equal(el.children[3].tagName, 'button');
  });
});

test('renderDrawer hides and clears element when agent is null', () => {
  withFakeDom((makeEl) => {
    const el = makeEl();
    el.children = ['stale'];
    renderDrawer(el, null);
    assert.equal(el.hidden, true);
    assert.deepEqual(el.children, []);
  });
});

test('styles.css uses full-height flex layout for Space S8 and PWA', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  assert.match(css, /\.vp3d-space\{[^}]*display:flex;flex-direction:column[^}]*min-height:100dvh/);
  assert.match(css, /\.vp3d-space \.vp3d-viewport\{[^}]*flex:1 1 auto;height:auto/);
});

function flattenText(node) {
  if (node == null || node === false) return '';
  if (typeof node !== 'object') return String(node);
  return (node.textContent || '') + (node.children || []).map(flattenText).join('');
}

test('renderStale displays disconnected banner when offline and hides when healthy', () => {
  const cls = new Set();
  const el = { hidden: true, textContent: '', classList: { toggle: (k, v) => (v ? cls.add(k) : cls.delete(k)) } };
  renderStale(el, { stale: false, disconnected: false });
  assert.equal(el.hidden, true);
  renderStale(el, { stale: true, disconnected: true, error: 'Mất kết nối mạng', generated_at: 1000, dataAgeSec: 45 });
  assert.equal(el.hidden, false);
  assert.equal(cls.has('is-offline'), true);
  assert.match(el.textContent, /Mất kết nối/);
  assert.match(el.textContent, /trạng thái cũ/);
});

test('D1-lite renderFallbackView (text) renders 10 agents, state filter, alerts, disconnected badge & no task prose', () => {
  withFakeDom((makeEl) => {
    const el = makeEl();
    const raw = createDemoOfficeSnapshot(0, 1_800_000_000);
    const data = normalizeBoardData(raw, { mode: 'public', nowSec: 1_800_000_000, isLive: true, disconnected: true, error: 'Mất kết nối mạng' });
    renderFallbackView(el, data, { variant: 'text', mode: 'public' });
    const txt = flattenText(el);
    assert.match(txt, /Mất kết nối/);
    assert.match(txt, /D1-lite \(10\/10\)/);
    assert.match(txt, /Chị Bẹp/);
    assert.match(txt, /Mate 20X/);
    assert.match(txt, /01:30 VN/);
    assert.match(txt, /Cảnh báo \(1\)/);
    assert.match(txt, /T-12/);

    // Filter to working only (3 working agents in scenario 0: Bep, U, AntiHome)
    renderFallbackView(el, data, { variant: 'text', mode: 'public', filterState: 'working' });
    const ftxt = flattenText(el);
    assert.match(ftxt, /D1-lite \(3\/10\)/);
    assert.match(ftxt, /Chị Bẹp/);
    assert.doesNotMatch(ftxt, /01:30 VN|Anti Work|Vịt Búp/);
  });
});

test('Cloudflare Pages config and standalone zero-Three.js lite.html are present and secret-free', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const headers = readFileSync(join(root, '_headers'), 'utf8');
  const redirects = readFileSync(join(root, '_redirects'), 'utf8');
  const wrangler = readFileSync(join(root, 'wrangler.toml'), 'utf8');
  const lite = readFileSync(join(root, 'lite.html'), 'utf8');
  assert.match(headers, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headers, /Referrer-Policy:\s*no-referrer/);
  assert.match(headers, /Content-Security-Policy:/);
  assert.match(redirects, /\/d1\s+\/lite\s+302/);
  assert.doesNotMatch(redirects, /^\/lite\s+\/lite\.html/m, 'avoid Cloudflare Pages pretty-URL 308 loop');
  assert.match(wrangler, /pages_build_output_dir\s*=\s*"\.pages-dist"/);
  assert.doesNotMatch(wrangler, /^\s*(account_id|secret|token|api_token)\s*=/im);
  assert.doesNotMatch(lite, /three\.module\.js|scene3d\.js|importmap/i, 'lite.html must not load Three.js');
});

test('filterDashboardTasks and createDashboardController support KPI, Kanban, Agents, Alerts and board wiring', () => {
  const raw = createDemoOfficeSnapshot(1, 1_800_000_000);
  const data = normalizeBoardData(raw, { mode: 'public', nowSec: 1_800_000_000, isLive: true });
  const extOnly = filterDashboardTasks(data.tasks, { kind: 'EXT', query: '' });
  assert.ok(extOnly.length > 0);
  assert.ok(extOnly.every((t) => t.kind === 'EXT'));
  const hit = filterDashboardTasks(data.tasks, { kind: 'ALL', query: 'Vit' });
  assert.ok(hit.some((t) => t.assignee === 'Vit'));

  withFakeDom((makeEl) => {
    const container = makeEl();
    let picked = null;
    const ctrl = createDashboardController({
      container,
      mode: 'modal',
      onSelectAgent: (id) => { picked = id; },
    });
    assert.equal(container.hidden, true);
    assert.equal(ctrl.isOpen(), false);
    ctrl.setData(data);
    ctrl.open('overview');
    assert.equal(container.hidden, false);
    assert.equal(ctrl.isOpen(), true);
    const overviewTxt = flattenText(container);
    assert.match(overviewTxt, /Dashboard Điều hành · NEXT/);
    assert.match(overviewTxt, /Chờ anh duyệt/);
    assert.match(overviewTxt, /Bảng việc \(Kanban\)/);
    assert.match(overviewTxt, /Chị Bẹp/);

    ctrl.setTab('alerts');
    const alertsTxt = flattenText(container);
    assert.match(alertsTxt, /Hạ tầng & Cổng kiểm tra/);
    assert.match(alertsTxt, /PC nhà/);
    assert.match(alertsTxt, /Mate 20X/);

    ctrl.setTab('agents');
    const agentBtns = [];
    const walk = (n) => {
      if (!n || typeof n !== 'object') return;
      if (n.tagName === 'button' && String(n.className || '').includes('vp3d-dash-acard')) agentBtns.push(n);
      for (const c of n.children || []) walk(c);
    };
    walk(container);
    assert.equal(agentBtns.length, 10);
    agentBtns[0].listeners.click();
    assert.equal(picked, 'Bep');
    assert.equal(ctrl.isOpen(), false);
  });

  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const officeSrc = readFileSync(join(root, 'src/office-m1.js'), 'utf8');
  const sceneSrc = readFileSync(join(root, 'src/scene3d.js'), 'utf8');
  assert.match(officeSrc, /boardId:\s*'whiteboard'/);
  assert.match(officeSrc, /boardId:\s*'noticeboard'/);
  assert.match(sceneSrc, /onOpenBoard\?\.\(hit\.boardId\)/);
});

test('filterDashboardTasks and dashboard UI support Wave 3 kinds, PM status, and deadline badges', () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const sample = [
    { id: 'W3-F1', ref: 'W3-F1', kind: 'F', stage: 'maker', pmStatus: 'not_started', assignee: 'An', qaResult: 'pending', updatedAtSec: nowSec - 10 },
    { id: 'W3-PM1', ref: 'W3-PM1', kind: 'PM', stage: 'maker', pmStatus: 'in_progress', assignee: 'Binh', qaResult: 'pending', deadlineAtSec: nowSec + 3600, updatedAtSec: nowSec - 30 },
    { id: 'W3-AUT1', ref: 'W3-AUT1', kind: 'AUT', stage: 'open', assignee: 'Chi', qaResult: 'pending', deadlineAtSec: nowSec - 120, updatedAtSec: nowSec - 60 },
    { id: 'W3-QA1', ref: 'W3-QA1', kind: 'RES', stage: 'qa', assignee: 'Dung', qaFail: true, qaResult: 'fail', updatedAtSec: nowSec - 5 },
    { id: 'W3-S48', ref: 'W3-S48', kind: 'OPS', stage: 'maker', assignee: 'Em', deadlineAtSec: nowSec + 120_000, updatedAtSec: nowSec - 2 },
  ];
  assert.equal(filterDashboardTasks(sample, { kind: 'PM' }).length, 1);
  assert.equal(filterDashboardTasks(sample, { kind: 'F' }).length, 1);
  assert.equal(filterDashboardTasks(sample, { query: 'not_started' }).length, 1);
  assert.equal(filterDashboardTasks(sample, { kind: 'AUT' }).length, 1);

  const riskOnly = filterDashboardTasks(sample, { onlyRisk: true, nowSec });
  assert.deepEqual(riskOnly.map((t) => t.id), ['W3-PM1', 'W3-AUT1', 'W3-QA1', 'W3-S48']);

  const sorted = sortDashboardTasks(sample, nowSec);
  assert.deepEqual(sorted.map((t) => t.id), ['W3-AUT1', 'W3-PM1', 'W3-S48', 'W3-QA1', 'W3-F1']);

  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const dashSrc = readFileSync(join(root, 'src/dashboard.js'), 'utf8');
  assert.match(dashSrc, /deadline_overdue:\s*'Quá hạn'/);
  assert.match(dashSrc, /deadline_soon:\s*'Sắp hạn'/);
  assert.match(dashSrc, /🔴 Quá hạn/);
  assert.match(dashSrc, /🔥 <24h/);
  assert.match(dashSrc, /⏰ <48h/);
});

test('D2 filterDashboardTasks pmStatus, Kanban PM 4-status chips toggle, and Backlog/Health pill', () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const sample = [
    { id: 'W3-F1', ref: 'W3-F1', kind: 'F', stage: 'maker', column: 'doing', pmStatus: 'not_started', assignee: 'U', qaResult: 'pending', updatedAtSec: nowSec - 10 },
    { id: 'W3-PM1', ref: 'W3-PM1', kind: 'PM', stage: 'maker', column: 'doing', pmStatus: 'in_progress', assignee: 'Bup', qaResult: 'pending', updatedAtSec: nowSec - 20 },
    { id: 'W3-PM2', ref: 'W3-PM2', kind: 'PM', stage: 'blocked', column: 'review_blocked', pmStatus: 'blocked', assignee: 'Aria', qaResult: 'pending', updatedAtSec: nowSec - 30 },
    { id: 'W3-PM3', ref: 'W3-PM3', kind: 'PM', stage: 'done', column: 'done', pmStatus: 'done', assignee: 'Lumi', qaResult: 'ok', updatedAtSec: nowSec - 40 },
    { id: 'W3-AUT1', ref: 'W3-AUT1', kind: 'AUT', stage: 'open', column: 'open', assignee: 'Vit', qaResult: 'pending', updatedAtSec: nowSec - 50 },
  ];
  assert.equal(filterDashboardTasks(sample, { pmStatus: 'not_started' }).length, 1);
  assert.equal(filterDashboardTasks(sample, { pmStatus: 'in_progress' }).map((t) => t.id).join(','), 'W3-PM1');
  assert.equal(filterDashboardTasks(sample, { pmStatus: 'blocked' }).map((t) => t.id).join(','), 'W3-PM2');
  assert.equal(filterDashboardTasks(sample, { pmStatus: 'done' }).map((t) => t.id).join(','), 'W3-PM3');
  assert.equal(filterDashboardTasks(sample, { pmStatus: 'ALL' }).length, 5);
  assert.equal(filterDashboardTasks(sample, { pmStatus: 'unknown' }).length, 5);

  withFakeDom((makeEl) => {
    const container = makeEl();
    const ctrl = createDashboardController({ container, mode: 'page' });
    ctrl.setData({
      version: 'next-1',
      isLive: true,
      disconnected: false,
      stale: false,
      qaFail: false,
      counts: { open: 1, doing: 2, review_blocked: 1, done: 1, waitingApproval: 0, states: { working: 2, reviewing: 0, queued: 1 } },
      agents: [],
      nodes: [{ id: 'pc', label: 'PC nhà', state: 'ok', lastSeenAgeSec: 5 }, { id: 'mate20x', label: 'Mate 20X', state: 'ok', lastSeenAgeSec: 5 }],
      tasks: sample,
      alerts: [],
      waitingApproval: [],
    });
    ctrl.open('overview');
    const txt = flattenText(container);
    // Backlog counts active non-done tasks (F:1, PM:2, AUT:1) + live health readiness
    assert.match(txt, /Backlog 4 \(F:1 · PM:2 · AUT:1\) · Health: Sẵn sàng \(2\/2\)/);
    assert.match(txt, /📋 PM \(4\):/);

    const findBtns = (pred) => {
      const out = [];
      const walk = (n) => {
        if (!n || typeof n !== 'object') return;
        if (n.tagName === 'button' && pred(n)) out.push(n);
        for (const c of n.children || []) walk(c);
      };
      walk(container);
      return out;
    };
    const pmBtn = (k) => findBtns((b) => b.attrs['data-pm'] === k)[0];
    assert.equal(pmBtn('ALL').attrs['aria-pressed'], 'true');
    assert.equal(pmBtn('in_progress').attrs['aria-pressed'], 'false');

    // Click in_progress chip -> filters cards to only #W3-PM1
    pmBtn('in_progress').listeners.click();
    assert.equal(pmBtn('in_progress').attrs['aria-pressed'], 'true');
    assert.equal(pmBtn('ALL').attrs['aria-pressed'], 'false');
    const filteredTxt = flattenText(container);
    assert.match(filteredTxt, /#W3-PM1/);
    assert.doesNotMatch(filteredTxt, /#W3-F1|#W3-PM2|#W3-PM3|#W3-AUT1/);

    // Click active chip again -> resets to ALL
    pmBtn('in_progress').listeners.click();
    assert.equal(pmBtn('ALL').attrs['aria-pressed'], 'true');
    const resetTxt = flattenText(container);
    assert.match(resetTxt, /#W3-F1/);
    assert.match(resetTxt, /#W3-PM2/);
    assert.match(resetTxt, /#W3-AUT1/);

    // When no PM tasks exist, PM bar is omitted
    ctrl.setData({
      version: 'next-1', isLive: false, disconnected: true, stale: true, qaFail: false,
      counts: { open: 1, doing: 0, review_blocked: 0, done: 0, waitingApproval: 0, states: {} },
      agents: [], nodes: [{ id: 'pc', label: 'PC nhà', state: 'down', lastSeenAgeSec: null }],
      tasks: [{ id: 'X-1', ref: 'X-1', kind: 'EXT', stage: 'open', column: 'open' }], alerts: [], waitingApproval: [],
    });
    assert.equal(pmBtn('ALL'), undefined);
    assert.match(flattenText(container), /Backlog 1 \(EXT:1\) · Health: Mất kết nối \(0\/1\)/);
  });
});
