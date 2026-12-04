import { h, tgLink } from './dom.js';
import { BUCKET_LABELS, ZONE_LABELS, STATE_LABELS, STATE_COLORS } from './constants.js';
import { resolveAvatarSrc } from './avatar-figure.js';
import { formatAge } from './perf-hud.js';

export const taskBadge = (vs) =>
  vs ? h('span', { class: `vp3d-badge ${vs === 'verified' ? 'is-verified' : 'is-claim'}` }, vs === 'verified' ? 'QA' : 'Đang chạy') : null;
export const statusDot = (bucket, state) =>
  h('span', {
    class: `vp3d-dot is-${bucket}`,
    style: state && STATE_COLORS[state] ? `background:${STATE_COLORS[state]}` : null,
    title: (state && STATE_LABELS[state]) || BUCKET_LABELS[bucket] || bucket,
    'aria-hidden': 'true',
  });
export const portrait = (agent, manifest, cls = 'vp3d-portrait') =>
  h('img', { class: cls, src: resolveAvatarSrc(agent.agent_id, manifest), alt: '', width: 40, height: 40, loading: 'lazy', decoding: 'async' });

export function renderStale(el, data) {
  const off = Boolean(data?.disconnected);
  el.hidden = !(off || data?.stale);
  el.classList?.toggle?.('is-offline', off);
  if (off) {
    const tail = data.generated_at > 0 ? `đang hiển thị trạng thái cũ (${formatAge(data.dataAgeSec)} trước).` : 'chưa có dữ liệu thật đã lưu.';
    el.textContent = `⚠ Mất kết nối${data.error ? ` (${data.error})` : ''} — ${tail}`;
  } else if (data?.stale) {
    el.textContent = `Dữ liệu đã cũ (${formatAge(data.dataAgeSec)}) — kiểm tra kết nối lõi NEXT.`;
  }
}

export function renderAndon(el, data) {
  const n = data?.andon?.length || 0;
  const w = data?.counts?.waitingApproval || 0;
  el.hidden = !data || n + w === 0;
  if (el.hidden) return el.replaceChildren();
  const boss = data.mode === 'boss';
  const head = h('strong', null, `Cần duyệt: ${w} · Cảnh báo: ${n}`);
  if (!boss) {
    const summary = [
      ...(data.alerts || []).slice(0, 3).map((x) => `${x.kind === 'node_down' ? 'Mất node' : x.kind === 'qa_fail' ? 'QA FAIL' : 'Kẹt'}: ${x.target}`),
      ...(data.waitingApproval || []).slice(0, 2).map((t) => `${t.id} chờ duyệt`),
    ].join(' · ');
    return el.replaceChildren(head, h('span', { class: 'vp3d-muted' }, summary ? ` — ${summary} (chỉ đọc · duyệt trên Telegram)` : ' — Chỉ đọc · duyệt trên Telegram.'));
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
  },
  portrait(a, manifest, 'vp3d-chip-img'),
  h('span', { class: 'vp3d-chip-text' },
    h('span', { class: 'vp3d-chip-name' }, a.name),
    h('span', { class: 'vp3d-chip-sub' }, STATE_LABELS[a.state] || a.state)),
  statusDot(a.statusBucket, a.state))));
}

export function renderDrawer(el, agent, { manifest, mode, onClose, onFocus } = {}) {
  el.hidden = !agent;
  if (!agent) return el.replaceChildren();
  const row = (k, ...v) => h('div', { class: 'vp3d-row' }, h('dt', null, k), h('dd', null, ...v));
  const stLabel = STATE_LABELS[agent.state] || BUCKET_LABELS[agent.statusBucket] || agent.vm_state;
  const link = mode === 'boss' ? tgLink(agent.tgUrl, 'Mở thẻ Telegram') : null;
  const focusBtn = onFocus ? h('button', { type: 'button', class: 'vp3d-btn is-primary', style: 'margin-top:8px', onclick: () => onFocus(agent.agent_id) }, 'Cận cảnh nhân vật') : null;
  el.replaceChildren(...[
    h('button', { type: 'button', class: 'vp3d-close', 'aria-label': 'Đóng', onclick: onClose }, '×'),
    h('div', { class: 'vp3d-drawer-head' },
      portrait(agent, manifest, 'vp3d-drawer-img'),
      h('div', null, h('h2', null, agent.name), h('p', { class: 'vp3d-muted' }, `${agent.role} · ${agent.agent_id}`))),
    h('dl', null,
      row('Trạng thái', statusDot(agent.statusBucket, agent.state), ` ${stLabel}`),
      row('Khu vực', ZONE_LABELS[agent.displayZone] || agent.displayZone),
      row('Mã việc', agent.active_task_id || '—', agent.step ? ` · ${agent.step}` : '', ' ', taskBadge(agent.verified_state)),
      agent.quotaReset ? row('Hạn mức', `Khóa · hồi ${agent.quotaReset}`) : row('Hạn mức', agent.quota === 'locked' ? 'Đang khóa' : 'Sẵn sàng'),
      agent.lastSeenAgeSec != null ? row('Thấy cuối', `${formatAge(agent.lastSeenAgeSec)} trước`) : null),
    focusBtn,
    link,
  ].filter(Boolean));
}
