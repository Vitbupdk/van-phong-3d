// Tiny DOM builder — always uses textContent / setAttribute (never innerHTML) for board data.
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
