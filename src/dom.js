// Tiny DOM builder — always uses textContent / setAttribute (never innerHTML) for board data.
// Compat polyfills for Android 10 system Chrome 83 (missing roundRect <99 & replaceChildren <86).
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
    const a = Math.min(Array.isArray(r) ? r[0] : r, w * 0.5, h * 0.5);
    this.moveTo(x + a, y); this.arcTo(x + w, y, x + w, y + h, a); this.arcTo(x + w, y + h, x, y + h, a);
    this.arcTo(x, y + h, x, y, a); this.arcTo(x, y, x + w, y, a); this.closePath(); return this;
  };
}
if (typeof Element !== 'undefined' && !Element.prototype.replaceChildren) {
  Element.prototype.replaceChildren = function (...nodes) {
    while (this.firstChild) this.removeChild(this.firstChild);
    this.append(...nodes);
  };
}
if (typeof globalThis.FinalizationRegistry === 'undefined') {
  globalThis.FinalizationRegistry = class { register() {} unregister() {} };
}
if (typeof globalThis.WeakRef === 'undefined') {
  globalThis.WeakRef = class { constructor(v) { this._v = v; } deref() { return this._v; } };
}
if (typeof Object.hasOwn !== 'function') {
  Object.hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
}
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'hidden') el.hidden = true;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

const TG_RE = /^https:\/\/t\.me\/c\/\d+\/\d+$/;
export const tgLink = (url, label = 'Mở thẻ TG') =>
  url && TG_RE.test(url) ? h('a', { class: 'vp3d-tg', href: url, target: '_blank', rel: 'noopener noreferrer' }, label) : null;
