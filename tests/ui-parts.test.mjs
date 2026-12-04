import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderDrawer } from '../src/ui-parts.js';

function withFakeDom(fn) {
  const prevDoc = globalThis.document;
  const prevNode = globalThis.Node;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.attrs = {};
      this.children = [];
      this.hidden = false;
      this.className = '';
    }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener() {}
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
