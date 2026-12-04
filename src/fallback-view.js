// D1-lite compact mobile list ('text') + 2D zone board ('2d') for 10 NEXT agents.
import { h,tgLink } from './dom.js';
import { AGENT_STATES,ZONE_LABELS,COLUMNS,COLUMN_LABELS,STATE_LABELS,STATE_COLORS } from './constants.js';
import { taskBadge,portrait } from './ui-parts.js';
import { formatAge } from './perf-hud.js';
const ZONES = ['coord','desks','qa','eng','remote','server','sofa','coffee'];
const ALBL = { node_down:'Mất node',qa_fail:'QA FAIL',blocked:'Bị kẹt',quota_locked:'Hết quota',stale:'Cũ' };
const filt = new WeakMap();
const pill = (st,qr) => h('span',{ class:'vp3d-st',style:`--st:${STATE_COLORS[st]||'#94a3b8'}` },st === 'quota_locked' && qr ? `${STATE_LABELS[st]} (${qr})` : (STATE_LABELS[st] || st));
export function renderFallbackView(el,data,opts = {}) {
 const { variant = '2d',mode = 'public',manifest,selectedId,onSelectAgent,reason,filterState } = opts;
 const note = reason ? h('p',{ class:'vp3d-note' },`Chế độ nhẹ (${reason}).`) : null;
 if (!data) return el.replaceChildren(h('div',{ class:'vp3d-fallback' },note,h('p',{ class:'vp3d-muted' },'Đang tải…')));
 const nodesBar = h('div',{ class:'vp3d-nodes' },
  data.disconnected ? h('span',{ class:'vp3d-node is-down' },'⚠ Mất kết nối') : null,
  ...(data.nodes || []).map((n) => h('span',{ class:`vp3d-node is-${n.state}` },`● ${n.label}: ${n.state==='ok'?'OK':'Mất'}${n.lastSeenAgeSec!=null?` (${formatAge(n.lastSeenAgeSec)})`:''}`)),
  h('span',{ class:`vp3d-node is-${data.qaFail?'down':'ok'}` },`● QA: ${data.qaFail?'FAIL':'Ổn'}`),
  data.fromCache && !data.disconnected ? h('span',{ class:'vp3d-node is-cache' },'⏱ Đệm') : null);
 if (variant === 'text') {
  const act = filterState !== undefined ? filterState : (filt.get(el) || 'all');
  const setF = (s) => { filt.set(el,s);renderFallbackView(el,data,{ ...opts,filterState: s });};
  const sc = data.counts?.states || {};
  const fBar = h('div',{ class:'vp3d-fbar',role:'group','aria-label':'Lọc' },
   h('button',{ type:'button',class:'vp3d-fchip','aria-pressed':String(act==='all'),onclick:()=>setF('all') },`Tất cả (${data.agents.length})`),
   ...AGENT_STATES.filter((s) => sc[s] > 0).map((s) => h('button',{
    type:'button',class:'vp3d-fchip',style:`--st:${STATE_COLORS[s]}`,'aria-pressed':String(act===s),onclick:()=>setF(act===s?'all':s),
   },`${STATE_LABELS[s]} (${sc[s]})`)));
  const list = act === 'all' ? data.agents : data.agents.filter((a) => a.state === act);
  const rows = list.map((a) => h('button',{
   type:'button',class:`vp3d-lrow${a.agent_id===selectedId?' is-selected':''}`,
   style:`border-left-color:${STATE_COLORS[a.state]||'#94a3b8'}`,onclick:()=>onSelectAgent?.(a.agent_id),
  },portrait(a,manifest,'vp3d-limg'),
  h('span',{ class:'vp3d-lname' },h('b',null,a.name),h('small',{ class:'vp3d-muted' },a.role)),
  pill(a.state,a.quotaReset),
  h('span',{ class:'vp3d-lmeta' },a.taskRef ? `${a.taskRef}${a.step?` · ${a.step}`:''}` : '—',
   h('small',{ class:'vp3d-muted' },`${a.lastSeenAgeSec!=null?formatAge(a.lastSeenAgeSec):'—'} · ${a.quota==='locked'?(a.quotaReset||'khóa'):'OK'}`))));
  const alBox = data.alerts?.length ? h('section',{ class:'vp3d-col is-alert' },
   h('h3',null,`Cảnh báo (${data.alerts.length})`),
   h('ul',null,data.alerts.map((x) => h('li',{ class:'is-andon' },h('b',null,ALBL[x.kind]||x.kind),` · ${x.target}`,x.taskRef?` (${x.taskRef})`:'',x.ageSec!=null?` · ${formatAge(x.ageSec)}`:'')))) : null;
  const tasks = data.tasks || COLUMNS.flatMap((c) => data.tasksByColumn?.[c] || []);
  const tBox = h('section',{ class:'vp3d-col' },h('h3',null,`Việc (${tasks.length}) · chỉ mã`),
   tasks.length ? h('ul',null,tasks.slice(0,16).map((t) => h('li',{ class:t.andon?'is-andon':null },
    h('b',null,t.ref||t.id),` [${t.kind||'OPS'}] ${t.stage||''}`,
    t.assignee ? h('span',{ class:'vp3d-muted' },` · ${t.assignee}${t.qa?`→${t.qa}`:''}`) : null,
    t.qaFail ? h('span',{ class:'vp3d-badge is-fail' },'FAIL') : null)))
    : h('p',{ class:'vp3d-muted' },'Trống'));
  return el.replaceChildren(h('div',{ class:'vp3d-fallback vp3d-lite' },note,nodesBar,fBar,
   h('section',{ class:'vp3d-lsec' },h('h3',null,`D1-lite (${list.length}/${data.agents.length})`),h('div',{ class:'vp3d-llist' },...rows)),alBox,tBox));
 }
 const cols = COLUMNS.map((c) => {
  const ls = data.tasksByColumn[c] || [];
  return h('section',{ class:'vp3d-col' },h('h3',null,`${COLUMN_LABELS[c]} (${data.counts[c]??ls.length})`),
   ls.length ? h('ul',null,ls.slice(0,8).map((t) => h('li',{ class:t.andon?'is-andon':null },
    h('b',null,t.id),` ${t.title} `,taskBadge(t.verified_state),
    t.assignee ? h('span',{ class:'vp3d-muted' },` · ${t.assignee}`) : null,mode==='boss' ? tgLink(t.tgUrl) : null)))
    : h('p',{ class:'vp3d-muted' },'Trống'));
 });
 const zones = ZONES.map((z) => {
  const ag = data.agents.filter((a) => a.displayZone === z);
  return h('section',{ class:`vp3d-zone is-${z}` },h('h3',null,`${ZONE_LABELS[z]} (${ag.length})`),
   h('div',{ class:'vp3d-cards' },ag.length ? ag.map((a) => h('button',{
    type:'button',class:`vp3d-card is-${a.statusBucket}${a.agent_id===selectedId?' is-selected':''}`,
    style:`border-left-color:${STATE_COLORS[a.state]||'#94a3b8'}`,onclick:()=>onSelectAgent?.(a.agent_id),
   },portrait(a,manifest),h('span',{ class:'vp3d-card-body' },
    h('span',{ class:'vp3d-card-name' },a.name),h('span',{ class:'vp3d-muted' },a.role),
    h('span',{ class:'vp3d-card-task' },pill(a.state,a.quotaReset),a.taskRef?` · ${a.taskRef}`:'')))) : h('p',{ class:'vp3d-muted' },'Trống')));
 });
 el.replaceChildren(h('div',{ class:'vp3d-fallback vp3d-2d' },note,nodesBar,h('div',{ class:'vp3d-zones' },zones),h('div',{ class:'vp3d-cols' },cols)));
}
