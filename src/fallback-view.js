// D1-lite 2D zone board + compact table view for 10 NEXT agents, nodes, tasks & alerts.
import { h, tgLink } from './dom.js';
import { ZONE_LABELS, COLUMNS, COLUMN_LABELS, STATE_LABELS, STATE_COLORS } from './constants.js';
import { taskBadge, portrait } from './ui-parts.js';
import { formatAge } from './perf-hud.js';

const ZONES = ['coord', 'desks', 'qa', 'eng', 'remote', 'server', 'sofa', 'coffee'];

function statePill(state, quotaReset) {
  const col = STATE_COLORS[state] || '#94a3b8';
  const lbl = state === 'quota_locked' && quotaReset ? `${STATE_LABELS[state]} (${quotaReset})` : (STATE_LABELS[state] || state);
  return h('span', { class: 'vp3d-st', style: `--st:${col}` }, lbl);
}

function agentCard(a, { manifest, selectedId, onSelectAgent }) {
  return h('button', {
    type: 'button',
    class: `vp3d-card is-${a.statusBucket}${a.agent_id === selectedId ? ' is-selected' : ''}`,
    style: `border-left-color:${STATE_COLORS[a.state] || '#94a3b8'}`,
    onclick: () => onSelectAgent?.(a.agent_id),
  },
  portrait(a, manifest),
  h('span', { class: 'vp3d-card-body' },
    h('span', { class: 'vp3d-card-name' }, a.name),
    h('span', { class: 'vp3d-muted' }, a.role),
    h('span', { class: 'vp3d-card-task' }, statePill(a.state, a.quotaReset), a.taskRef ? ` · ${a.taskRef}` : '')));
}

function taskItem(t, mode) {
  return h('li', { class: t.andon ? 'is-andon' : null },
    h('b', null, t.id), ` ${t.title} `, taskBadge(t.verified_state),
    t.assignee ? h('span', { class: 'vp3d-muted' }, ` · ${t.assignee}`) : null,
    mode === 'boss' ? tgLink(t.tgUrl) : null);
}

export function renderFallbackView(container, data, { variant = '2d', mode = 'public', manifest, selectedId, onSelectAgent, reason } = {}) {
  const note = reason ? h('p', { class: 'vp3d-note' }, `Chế độ 2D (3D không khả dụng: ${reason}).`) : null;
  if (!data) return container.replaceChildren(h('div', { class: 'vp3d-fallback' }, note, h('p', { class: 'vp3d-muted' }, 'Đang tải dữ liệu…')));

  const nodesBar = h('div', { class: 'vp3d-nodes' },
    (data.nodes || []).map((n) => h('span', { class: `vp3d-node is-${n.state}` }, `● ${n.label}: ${n.state === 'ok' ? 'OK' : 'Mất tín hiệu'}`)),
    data.qaFail ? h('span', { class: 'vp3d-node is-down' }, '● QA: FAIL') : h('span', { class: 'vp3d-node is-ok' }, '● QA: Ổn'));

  const cols = COLUMNS.map((c) => {
    const list = data.tasksByColumn[c] || [];
    return h('section', { class: 'vp3d-col' }, h('h3', null, `${COLUMN_LABELS[c]} (${data.counts[c] ?? list.length})`),
      list.length ? h('ul', null, list.slice(0, 8).map((t) => taskItem(t, mode))) : h('p', { class: 'vp3d-muted' }, 'Trống'));
  });

  if (variant === 'text') {
    return container.replaceChildren(h('div', { class: 'vp3d-fallback vp3d-text' }, note, nodesBar,
      h('h3', null, `Đội NEXT (${data.agents.length} Agent)`),
      h('ul', null, data.agents.map((a) => h('li', null,
        h('button', { type: 'button', class: 'vp3d-link', onclick: () => onSelectAgent?.(a.agent_id) }, a.name),
        ' · ', statePill(a.state, a.quotaReset),
        ` · ${ZONE_LABELS[a.displayZone] || a.displayZone}`,
        a.taskRef ? ` · ${a.taskRef}${a.step ? `/${a.step}` : ''}` : '',
        a.lastSeenAgeSec != null ? ` · thấy ${formatAge(a.lastSeenAgeSec)} trước` : ''))),
      cols));
  }

  const zones = ZONES.map((z) => {
    const agents = data.agents.filter((a) => a.displayZone === z);
    return h('section', { class: `vp3d-zone is-${z}` }, h('h3', null, `${ZONE_LABELS[z]} (${agents.length})`),
      h('div', { class: 'vp3d-cards' }, agents.length ? agents.map((a) => agentCard(a, { manifest, selectedId, onSelectAgent })) : h('p', { class: 'vp3d-muted' }, 'Trống')));
  });
  container.replaceChildren(h('div', { class: 'vp3d-fallback vp3d-2d' }, note, nodesBar, h('div', { class: 'vp3d-zones' }, zones), h('div', { class: 'vp3d-cols' }, cols)));
}
