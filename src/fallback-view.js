// 2D zone board + compact text board, sharing the normalized board data with the 3D scene.
import { h, tgLink } from './dom.js';
import { ZONE_LABELS, COLUMNS, COLUMN_LABELS, BUCKET_LABELS } from './constants.js';
import { taskBadge, statusDot, portrait } from './ui-parts.js';

const ZONES = ['lobby', 'desks', 'qa', 'lounge'];

function agentCard(a, { manifest, selectedId, onSelectAgent }) {
  return h('button', {
    type: 'button',
    class: `vp3d-card is-${a.statusBucket}${a.agent_id === selectedId ? ' is-selected' : ''}`,
    onclick: () => onSelectAgent?.(a.agent_id),
  },
  portrait(a, manifest),
  h('span', { class: 'vp3d-card-body' },
    h('span', { class: 'vp3d-card-name' }, statusDot(a.statusBucket), ` ${a.name}`),
    h('span', { class: 'vp3d-muted' }, a.role),
    h('span', { class: 'vp3d-card-task' }, a.active_task_id ? `#${a.active_task_id} ` : BUCKET_LABELS[a.statusBucket], taskBadge(a.verified_state))));
}

function taskItem(t, mode) {
  return h('li', { class: t.andon ? 'is-andon' : null },
    h('b', null, `#${t.id}`), ` ${t.title} `, taskBadge(t.verified_state),
    t.assignee ? h('span', { class: 'vp3d-muted' }, ` · ${t.assignee}`) : null,
    mode === 'boss' ? tgLink(t.tgUrl) : null);
}

export function renderFallbackView(container, data, { variant = '2d', mode = 'public', manifest, selectedId, onSelectAgent, reason } = {}) {
  const note = reason ? h('p', { class: 'vp3d-note' }, `Chế độ 2D (3D không khả dụng: ${reason}).`) : null;
  if (!data) return container.replaceChildren(h('div', { class: 'vp3d-fallback' }, note, h('p', { class: 'vp3d-muted' }, 'Đang tải dữ liệu…')));
  const cols = COLUMNS.map((c) => {
    const list = data.tasksByColumn[c] || [];
    return h('section', { class: 'vp3d-col' }, h('h3', null, `${COLUMN_LABELS[c]} (${data.counts[c] ?? list.length})`),
      list.length ? h('ul', null, list.slice(0, 8).map((t) => taskItem(t, mode))) : h('p', { class: 'vp3d-muted' }, 'Trống'));
  });

  if (variant === 'text') {
    return container.replaceChildren(h('div', { class: 'vp3d-fallback vp3d-text' }, note,
      h('h3', null, 'Đội 7 Muse'),
      h('ul', null, data.agents.map((a) => h('li', null,
        h('button', { type: 'button', class: 'vp3d-link', onclick: () => onSelectAgent?.(a.agent_id) }, a.name),
        ` — ${BUCKET_LABELS[a.statusBucket]} · ${ZONE_LABELS[a.displayZone]}`,
        a.active_task_id ? ` · #${a.active_task_id} ` : ' ', taskBadge(a.verified_state)))),
      cols));
  }

  const zones = ZONES.map((z) => {
    const agents = data.agents.filter((a) => a.displayZone === z);
    return h('section', { class: `vp3d-zone is-${z}` }, h('h3', null, `${ZONE_LABELS[z]} (${agents.length})`),
      h('div', { class: 'vp3d-cards' }, agents.length ? agents.map((a) => agentCard(a, { manifest, selectedId, onSelectAgent })) : h('p', { class: 'vp3d-muted' }, 'Trống')));
  });
  container.replaceChildren(h('div', { class: 'vp3d-fallback vp3d-2d' }, note, h('div', { class: 'vp3d-zones' }, zones), h('div', { class: 'vp3d-cols' }, cols)));
}
