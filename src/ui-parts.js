import { h, tgLink } from './dom.js';
import { BUCKET_LABELS, ZONE_LABELS, COLUMN_LABELS } from './constants.js';
import { resolveAvatarSrc } from './avatar-figure.js';
import { formatAge } from './perf-hud.js';

export const taskBadge = (vs) =>
  vs ? h('span', { class: `vp3d-badge ${vs === 'verified' ? 'is-verified' : 'is-claim'}` }, vs === 'verified' ? 'Verified' : 'Claim') : null;
export const statusDot = (bucket) =>
  h('span', { class: `vp3d-dot is-${bucket}`, title: BUCKET_LABELS[bucket] || bucket, 'aria-hidden': 'true' });
export const portrait = (agent, manifest, cls = 'vp3d-portrait') =>
  h('img', { class: cls, src: resolveAvatarSrc(agent.agent_id, manifest), alt: '', width: 40, height: 40, loading: 'lazy', decoding: 'async' });

export function renderStale(el, data) {
  el.hidden = !data?.stale;
  if (data?.stale) el.textContent = `Dữ liệu đã cũ (${formatAge(data.dataAgeSec)}) — kiểm tra Cron Tổng đài.`;
}

export function renderAndon(el, data) {
  const n = data?.andon?.length || 0;
  const w = data?.counts?.waitingApproval || 0;
  el.hidden = !data || n + w === 0;
  if (el.hidden) return el.replaceChildren();
  const boss = data.mode === 'boss';
  const head = h('strong', null, `Cần Anh quyết · ANDON ${n} · Chờ duyệt ${w}`);
  if (!boss) {
    return el.replaceChildren(head, h('span', { class: 'vp3d-muted' }, ' — Mở khoá Boss PIN hoặc mở nhóm Telegram để xem chi tiết.'));
  }
  const items = [
    ...data.andon.map((a) => h('li', null, h('b', null, `#${a.task_id}`), ` ${a.kind}${a.title ? ` · ${a.title}` : ''} `, tgLink(a.tgUrl))),
    ...data.waitingApproval.map((t) => h('li', null, h('b', null, `#${t.id}`), ` chờ duyệt · ${t.title} `, tgLink(t.tgUrl))),
  ];
  el.replaceChildren(head, h('ul', null, items));
}

export function renderRoster(el, data, { manifest, selectedId, onSelect } = {}) {
  el.replaceChildren(...(data?.agents || []).map((a) => h('button', {
    type: 'button',
    class: `vp3d-chip${a.agent_id === selectedId ? ' is-selected' : ''}`,
    'aria-pressed': String(a.agent_id === selectedId),
    onclick: () => onSelect?.(a.agent_id),
  }, portrait(a, manifest, 'vp3d-chip-img'), h('span', { class: 'vp3d-chip-name' }, a.name), statusDot(a.statusBucket))));
}

export function renderDrawer(el, agent, { manifest, mode, onClose } = {}) {
  el.hidden = !agent;
  if (!agent) return el.replaceChildren();
  const row = (k, ...v) => h('div', { class: 'vp3d-row' }, h('dt', null, k), h('dd', null, ...v));
  const link = mode === 'boss' ? tgLink(agent.tgUrl, 'Mở thẻ Telegram') : null;
  el.replaceChildren(...[
    h('button', { type: 'button', class: 'vp3d-close', 'aria-label': 'Đóng', onclick: onClose }, '×'),
    h('div', { class: 'vp3d-drawer-head' },
      portrait(agent, manifest, 'vp3d-drawer-img'),
      h('div', null, h('h2', null, agent.name), h('p', { class: 'vp3d-muted' }, `${agent.role} · ${agent.agent_id}`))),
    h('dl', null,
      row('Trạng thái', statusDot(agent.statusBucket), ` ${BUCKET_LABELS[agent.statusBucket]} (${agent.vm_state})`),
      row('Khu vực', ZONE_LABELS[agent.displayZone] || agent.displayZone),
      row('Task', agent.active_task_id ? `#${agent.active_task_id}` : '—', ' ', taskBadge(agent.verified_state)),
      agent.active_task_title ? row('Tiêu đề', agent.active_task_title) : null,
      agent.active_task_status ? row('Cột', COLUMN_LABELS[agent.active_task_status] || agent.active_task_status) : null),
    link,
  ].filter(Boolean));
}
