// D1-lite & 2D board
import { h,tgLink } from './dom.js';
import { AGENT_STATES,ZONE_LABELS,COLUMNS,COLUMN_LABELS,STATE_LABELS,STATE_COLORS } from './constants.js';
import { taskBadge,portrait } from './ui-parts.js';
import { formatAge } from './perf-hud.js';
const ZONES = ['coord','desks','qa','eng','remote','server','sofa','coffee'];
const ALBL = { node_down:'Mất node',qa_fail:'QA FAIL',blocked:'Bị kẹt',quota_locked:'Hết quota',stale:'Cũ' };
const filt = new WeakMap(),V = 'vp3d-',elc = (t,c,...k) => h(t,{ class:`${V}${c}` },...k),mut = (t) => elc('span','muted',t),emp = (t = 'Trống') => elc('p','muted',t);
const pill = (st,qr) => h('span',{ class:`${V}st`,style:`--st:${STATE_COLORS[st] || '#94a3b8'}` },st === 'quota_locked' && qr ? `${STATE_LABELS[st]} (${qr})` : (STATE_LABELS[st] || st));
export function renderFallbackView(el,data,opts = {}) {
 const { variant = '2d',mode = 'public',manifest,selectedId,onSelectAgent,reason,filterState } = opts;
 const note = reason ? elc('p','note',`Chế độ nhẹ (${reason}).`) : null;
 if (!data) return el.replaceChildren(elc('div','fallback',note,emp('Đang tải…')));
 const nodesBar = elc('div','nodes',
  data.disconnected ? elc('span','node is-down','⚠ Mất kết nối') : null,
  ...(data.nodes || []).map((n) => elc('span',`node is-${n.state}`,`● ${n.label}: ${n.state === 'ok' ? 'OK' : 'Mất'}${n.lastSeenAgeSec != null ? ` (${formatAge(n.lastSeenAgeSec)})` : ''}`)),
  elc('span',`node is-${data.qaFail ? 'down' : 'ok'}`,`● QA: ${data.qaFail ? 'FAIL' : 'Ổn'}`),
  data.fromCache && !data.disconnected ? elc('span','node is-cache','⏱ Đệm') : null);
 if (variant === 'text') {
  const act = filterState !== undefined ? filterState : (filt.get(el) || 'all');
  const setF = (s) => { filt.set(el,s);renderFallbackView(el,data,{ ...opts,filterState:s });};
  const sc = data.counts?.states || {};
  const fBar = h('div',{ class:`${V}fbar`,role:'group','aria-label':'Lọc' },
   h('button',{ type:'button',class:`${V}fchip`,'aria-pressed':String(act === 'all'),onclick:() => setF('all') },`Tất cả (${data.agents.length})`),
   ...AGENT_STATES.filter((s) => sc[s] > 0).map((s) => h('button',{
    type:'button',class:`${V}fchip`,style:`--st:${STATE_COLORS[s]}`,'aria-pressed':String(act === s),onclick:() => setF(act === s ? 'all' : s),
   },`${STATE_LABELS[s]} (${sc[s]})`)));
  const list = act === 'all' ? data.agents : data.agents.filter((a) => a.state === act);
  const rows = list.map((a) => h('button',{
   type:'button',class:`${V}lrow${a.agent_id === selectedId ? ' is-selected' : ''}`,
   style:`border-left-color:${STATE_COLORS[a.state] || '#94a3b8'}`,onclick:() => onSelectAgent?.(a.agent_id),
  },portrait(a,manifest,`${V}limg`),
  elc('span','lname',h('b',null,a.name),h('small',{ class:`${V}muted` },a.role)),
  pill(a.state,a.quotaReset),
  elc('span','lmeta',a.taskRef ? `${a.taskRef}${a.step ? ` · ${a.step}` : ''}` : '—',
   h('small',{ class:`${V}muted` },`${a.lastSeenAgeSec != null ? formatAge(a.lastSeenAgeSec) : '—'} · ${a.quota === 'locked' ? (a.quotaReset || 'khóa') : 'OK'}`))));
  const alBox = data.alerts?.length ? elc('section','col is-alert',
   h('h3',null,`Cảnh báo (${data.alerts.length})`),
   h('ul',null,data.alerts.map((x) => h('li',{ class:'is-andon' },h('b',null,ALBL[x.kind] || x.kind),` · ${x.target}`,x.taskRef ? ` (${x.taskRef})` : '',x.ageSec != null ? ` · ${formatAge(x.ageSec)}` : '')))) : null;
  const tasks = data.tasks || COLUMNS.flatMap((c) => data.tasksByColumn?.[c] || []);
  const tBox = elc('section','col',h('h3',null,`Việc (${tasks.length}) · chỉ mã`),
   tasks.length ? h('ul',null,tasks.slice(0,16).map((t) => h('li',{ class:t.andon ? 'is-andon' : null },
    h('b',null,t.ref || t.id),` [${t.kind || 'OPS'}] ${t.stage || ''}`,
    t.assignee ? mut(` · ${t.assignee}${t.qa ? `→${t.qa}` : ''}`) : null,
    t.qaFail ? elc('span','badge is-fail','FAIL') : null))) : emp());
  return el.replaceChildren(elc('div','fallback vp3d-lite',note,nodesBar,fBar,
   elc('section','lsec',h('h3',null,`D1-lite (${list.length}/${data.agents.length})`),elc('div','llist',...rows)),alBox,tBox));
 }
 const cols = COLUMNS.map((c) => {
  const ls = data.tasksByColumn[c] || [];
  return elc('section','col',h('h3',null,`${COLUMN_LABELS[c]} (${data.counts[c] ?? ls.length})`),
   ls.length ? h('ul',null,ls.slice(0,8).map((t) => h('li',{ class:t.andon ? 'is-andon' : null },
    h('b',null,t.id),` ${t.title} `,taskBadge(t.verified_state),
    t.assignee ? mut(` · ${t.assignee}`) : null,mode === 'boss' ? tgLink(t.tgUrl) : null))) : emp());
 });
 const zones = ZONES.map((z) => {
  const ag = data.agents.filter((a) => a.displayZone === z);
  return elc('section',`zone is-${z}`,h('h3',null,`${ZONE_LABELS[z]} (${ag.length})`),
   elc('div','cards',ag.length ? ag.map((a) => h('button',{
    type:'button',class:`${V}card is-${a.statusBucket}${a.agent_id === selectedId ? ' is-selected' : ''}`,
    style:`border-left-color:${STATE_COLORS[a.state] || '#94a3b8'}`,onclick:() => onSelectAgent?.(a.agent_id),
   },portrait(a,manifest),elc('span','card-body',
    elc('span','card-name',a.name),mut(a.role),
    elc('span','card-task',pill(a.state,a.quotaReset),a.taskRef ? ` · ${a.taskRef}` : '')))) : emp()));
 });
 el.replaceChildren(elc('div','fallback vp3d-2d',note,nodesBar,elc('div','zones',zones),elc('div','cols',cols)));
}
