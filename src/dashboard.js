// NEXT Operations Dashboard (D1/D2 on /public/office, zero innerHTML, modal or page).
import { h } from './dom.js';
import { AGENT_STATES,COLUMNS,COLUMN_LABELS,STATE_COLORS,STATE_LABELS,ZONE_LABELS } from './constants.js';
import { portrait,statusDot } from './ui-parts.js';
import { formatAge } from './perf-hud.js';
export const DASH_TABS = ['overview','kanban','agents','alerts'];
const TAB_LABELS = { overview:'Tổng quan',kanban:'Bảng việc (Kanban)',agents:'Đội 10 Agent',alerts:'Cảnh báo & Node' };
const KIND_FILTERS = ['ALL','EXT','RES','OPS','SYS','F','PM','PER','AUT','PRO'];
const ALBL = { node_down:'Mất node',qa_fail:'QA FAIL',blocked:'Đang kẹt',quota_locked:'Hết quota',stale:'Hàng đợi cũ',deadline_soon:'Sắp hạn',deadline_overdue:'Quá hạn',alert:'Cảnh báo' };
const PM_LBL = { not_started:'Chưa làm',in_progress:'Đang chạy',blocked:'Kẹt',done:'Xong' };
const PM_KEYS = ['not_started','in_progress','blocked','done'];
const PM_CLR = { not_started:'#64748b',in_progress:'#0284c7',blocked:'#dc2626',done:'#16a34a' };
const STG = { open:'Mở',plan:'Lập KH',maker:'Đang làm',qa:'Đang QA',approval:'Chờ duyệt',blocked:'Bị kẹt',done:'Hoàn tất' };
const D = 'vp3d-dash-';
const nowS = () => Math.floor(Date.now() / 1000);
const el = (t,c,...ch) => h(t,c ? { class:c } : null,...ch);
const del = (c,...ch) => el('div',D + c,...ch);
const btn = (c,t,oc,ex) => h('button',{ type:'button',class:c,onclick:oc,...ex },t);
const chip = (on,t,oc,ex) => btn('vp3d-fchip',t,oc,{ 'aria-pressed':String(on),...ex });
const bdg = (c,t) => el('span',`vp3d-badge is-${c}`,t);
const mut = (t,g = 'span',c = 'vp3d-muted') => el(g,c,t);
const sc = (c,...ch) => el('section',c,...ch);
const rk = (t,n) => {
 if (!t) return 4;
 const d = Number(t.deadlineAtSec || 0);
 if (d > 0 && t.stage !== 'done') { const r = d - n;if (r <= 0) return 0;if (r <= 86400) return 1;if (r <= 172800) return 2;}
 return (t.qaFail || t.andon) ? 3 : 4;
};
export function sortDashboardTasks(tasks,nowSec = nowS()) {
 return [...(Array.isArray(tasks) ? tasks.filter(Boolean) : [])].sort((a,b) => {
  const ra = rk(a,nowSec),rb = rk(b,nowSec);
  return ra !== rb ? ra - rb : ra < 3 ? (a.deadlineAtSec || 0) - (b.deadlineAtSec || 0) : (b.updatedAtSec || 0) - (a.updatedAtSec || 0);
 });
}
export function filterDashboardTasks(tasks,{ kind = 'ALL',query = '',onlyRisk = false,pmStatus = 'ALL',nowSec = nowS() } = {}) {
 const k = KIND_FILTERS.includes(kind) ? kind : 'ALL',q = String(query || '').trim().toLowerCase();
 const pmRaw = String(pmStatus || '').trim().toLowerCase(),p = PM_LBL[pmRaw] ? pmRaw : 'ALL';
 return (Array.isArray(tasks) ? tasks : []).filter((t) => {
  if (!t || (k !== 'ALL' && String(t.kind || '').toUpperCase() !== k) || (p !== 'ALL' && String(t.pmStatus || '').toLowerCase() !== p) || (onlyRisk && rk(t,nowSec) > 3)) return false;
  return !q || `${t.ref || t.id || ''} ${t.kind || ''} ${t.stage || ''} ${t.pmStatus || ''} ${t.assignee || ''} ${t.qa || ''} ${t.qaResult || ''}`.toLowerCase().includes(q);
 });
}
function deadlinePill(t) {
 if (!t.deadlineAtSec || t.stage === 'done') return null;
 const r = t.deadlineAtSec - nowS();
 return r <= 0 ? bdg('fail','🔴 Quá hạn') : r <= 86400 ? bdg('fail','🔥 <24h') : r <= 172800 ? bdg('pending','⏰ <48h') : null;
}
const qaPill = (t) => (t.qaResult === 'fail' || t.qaFail) ? bdg('fail','QA FAIL ⚠') : (t.qaResult === 'ok' || t.verified_state === 'verified') ? bdg('verified','QA ĐẠT ✓') : t.stage === 'qa' ? bdg('claim','Đang QA') : bdg('pending','Chờ QA');
const kpi = (l,v,s,tn = '') => del(`kpi${tn ? ` is-${tn}` : ''}`,el('span',`${D}kpi-lbl`,l),el('strong',`${D}kpi-val`,String(v)),mut(s,'small'));
export function createDashboardController({ container,mode = 'modal',standaloneUrl = './dashboard',back3dUrl = './index.html?view=3d',onSelectAgent,onRefresh,onClose } = {}) {
 let data = null,mf = { avatars:{} },tab = 'overview',kf = 'ALL',pmf = 'ALL',asf = 'all',sq = '',ro = false,os = mode === 'page';
 const mb = el('span','vp3d-pill','…'),hp = el('span',`vp3d-pill ${D}health`,'…'),ml = mut('Đang chờ dữ liệu…','span',`vp3d-muted ${D}meta`);
 const nav = h('a',{ class:'vp3d-btn',href:mode === 'modal' ? standaloneUrl : back3dUrl,title:mode === 'modal' ? 'Mở Dashboard toàn trang (không 3D)' : 'Quay lại Văn phòng 3D' },mode === 'modal' ? '↗ Toàn trang' : '← Văn phòng 3D');
 const xBtn = mode === 'modal' ? btn(`${D}x`,'×',() => close(),{ 'aria-label':'Đóng Dashboard' }) : null;
 const head = h('header',{ class:`${D}head` },del('title',h('strong',null,'📊 Dashboard Điều hành · NEXT'),mb,hp,ml),el('div','vp3d-actions',...[btn('vp3d-btn','↻ Làm mới',() => onRefresh?.()),nav,xBtn].filter(Boolean)));
 const tBtns = Object.fromEntries(DASH_TABS.map((id) => [id,btn(`${D}tab`,TAB_LABELS[id],() => setTab(id),{ 'data-tab':id,'aria-pressed':String(id === tab) })]));
 const tBar = h('nav',{ class:`${D}tabs`,role:'tablist','aria-label':'Mục Dashboard' },...DASH_TABS.map((id) => tBtns[id]));
 const kp = h('section',{ class:`${D}kpis`,'aria-label':'Chỉ số vận hành' });
 const sIn = h('input',{ type:'search',class:`${D}search`,placeholder:'Tìm mã việc (T-12), agent, QA…','aria-label':'Tìm kiếm trên Dashboard',autocomplete:'off',spellcheck:'false',oninput:(e) => { sq = String(e.target?.value || '');rDyn();} });
 const kBox = h('div',{ class:`${D}kinds`,role:'group','aria-label':'Lọc loại việc' });
 const tb = del('toolbar',kBox,sIn),bd = del('body');
 const pn = h('section',{ class:`${D}panel${mode === 'page' ? ' is-page' : ''}`,onclick:(e) => e.stopPropagation?.() },head,tBar,kp,tb,bd);
 if (container) {
  if (mode === 'modal') { container.hidden = true;container.onclick = (e) => { if (e.target === container) close();};}
  else container.hidden = false;
  container.replaceChildren(pn);
 }
 function syncTabs() {
  for (const id of DASH_TABS) {
   const b = tBtns[id],n = id === 'alerts' && data ? (data.alerts?.length || 0) + (data.waitingApproval?.length || 0) : 0;
   b.setAttribute('aria-pressed',String(id === tab));
   b.textContent = n > 0 ? `${TAB_LABELS[id]} (${n})` : TAB_LABELS[id];
  }
  tb.hidden = tab === 'alerts';kBox.hidden = tab === 'agents';
 }
 function rHead() {
  if (!data) { mb.textContent = '…';mb.className = 'vp3d-pill';hp.textContent = 'Backlog — · Health: …';hp.className = `vp3d-pill ${D}health`;ml.textContent = 'Đang tải dữ liệu…';return;}
  const dm = !data.isLive,ts = data.tasks || [],nd = data.nodes || [],ok = nd.filter((n) => n.state === 'ok').length,tot = nd.length || 2,nw = nowS(),ac = data.alerts?.length || 0;
  let act = 0,od = 0;const kc = {};
  for (const k of KIND_FILTERS) if (k !== 'ALL') kc[k] = 0;
  for (const t of ts) if (t && t.stage !== 'done') { act += 1;const k = String(t.kind || 'OPS').toUpperCase();if (kc[k] !== undefined) kc[k] += 1;if (t.deadlineAtSec > 0 && t.deadlineAtSec <= nw) od += 1;}
  const bk = KIND_FILTERS.slice(1).filter((k) => kc[k] > 0).map((k) => `${k}:${kc[k]}`).join(' · ') || '0';
  const hCls = data.disconnected || ok < tot || data.qaFail || od > 0 ? 'offline' : (ac > 0 || data.stale ? 'warn' : 'boss');
  const hSt = data.disconnected ? 'Mất kết nối' : (ok < tot || data.qaFail || od > 0) ? 'Cảnh báo' : (ac > 0 || data.stale) ? 'Chú ý' : (data.isLive ? 'Sẵn sàng' : 'Demo OK');
  hp.className = `vp3d-pill ${D}health is-${hCls}`;
  hp.textContent = `Backlog ${act} (${bk}) · Health: ${hSt} (${ok}/${tot})`;
  mb.textContent = data.disconnected ? 'MẤT KẾT NỐI' : dm ? 'DEMO 8 TT' : 'TRỰC TIẾP';
  mb.className = `vp3d-pill is-${data.disconnected ? 'offline' : dm ? 'demo' : 'public'}`;
  ml.textContent = data.disconnected
   ? `Mất kết nối${data.error ? ` (${data.error})` : ''} · cũ ${data.dataAgeSec != null ? formatAge(data.dataAgeSec) : '—'}`
   : dm ? `${data.scenarioLabel || 'DEMO'} · Chỉ đọc` : `Cập nhật ${data.dataAgeSec != null ? `${formatAge(data.dataAgeSec)} trước` : 'mới'}${data.fromCache ? ' · đệm 20s' : ''} · Chỉ đọc`;
 }
 function rKpis() {
  if (!data) return kp.replaceChildren();
  const s = data.counts?.states || {},ag = (s.working || 0) + (s.reviewing || 0),w = data.counts?.waitingApproval || 0,ac = data.alerts?.length || 0;
  const ts = data.tasks || [],nd = data.nodes || [],ok = nd.filter((n) => n.state === 'ok').length,nw = nowS();
  let od = 0,sn = 0;
  for (const t of ts) if (t && t.deadlineAtSec && t.stage !== 'done') { const r = t.deadlineAtSec - nw;if (r <= 0) od += 1;else if (r <= 172800) sn += 1;}
  kp.replaceChildren(
   kpi('Đang chạy',`${ag}/${data.agents?.length || 10}`,`Làm ${s.working || 0} · QA ${s.reviewing || 0} · Chờ ${s.queued || 0}`,ag > 0 ? 'ok' : ''),
   kpi('Chờ anh duyệt',w,w > 0 ? 'Duyệt trên Telegram' : 'Không có thẻ chờ',w > 0 ? 'warn' : ''),
   kpi('Cảnh báo / Kẹt',ac,data.qaFail ? 'Có QA FAIL cần xử lý' : ac > 0 ? 'Kiểm tra tab Cảnh báo' : 'Hệ thống ổn định',ac > 0 || data.qaFail ? 'err' : 'ok'),
   kpi('Hạn chót',od + sn,od || sn ? `Quá hạn ${od} · ≤48h ${sn}` : 'Không có việc gấp',od > 0 ? 'err' : sn > 0 ? 'warn' : 'ok'),
   kpi('Việc đang theo dõi',ts.length,`Mở ${data.counts?.open || 0} · Làm ${data.counts?.doing || 0} · QA/Duyệt ${data.counts?.review_blocked || 0}`),
   kpi('Hạ tầng 24/7',`${ok}/${nd.length || 2}`,nd.map((n) => `${n.label}: ${n.state === 'ok' ? 'OK' : 'Mất'}`).join(' · ') || '—',ok === nd.length ? 'ok' : 'err'));
 }
 function rKinds() {
  const ts = data?.tasks || [],c = { ALL:ts.length },nw = nowS();
  let rc = 0;
  for (const k of KIND_FILTERS) if (k !== 'ALL') c[k] = 0;
  for (const t of ts) { const k = String(t.kind || 'OPS').toUpperCase();if (c[k] !== undefined) c[k] += 1;if (rk(t,nw) <= 3) rc += 1;}
  const vis = KIND_FILTERS.filter((k) => k === 'ALL' || k === 'EXT' || k === 'RES' || k === 'OPS' || k === 'SYS' || c[k] > 0 || kf === k);
  kBox.replaceChildren(...vis.map((k) => chip(kf === k,`${k === 'ALL' ? 'Tất cả' : k} (${c[k] ?? 0})`,() => { kf = k;rDyn();})),chip(ro,`⚠ Rủi ro/Hạn (${rc})`,() => { ro = !ro;rDyn();}));
 }
 const pick = (id) => { if (!id) return;if (mode === 'modal') close();onSelectAgent?.(id);};
 function rKanban() {
  const all = data?.tasks || [],pc = { not_started:0,in_progress:0,blocked:0,done:0 };
  let pAny = false;
  for (const t of all) if (t?.pmStatus && pc[t.pmStatus] !== undefined) { pc[t.pmStatus] += 1;pAny = true;}
  if (!pAny && pmf !== 'ALL') pmf = 'ALL';
  const fl = filterDashboardTasks(all,{ kind:kf,query:sq,onlyRisk:ro,pmStatus:pmf }),by = { open:[],doing:[],review_blocked:[],done:[] };
  for (const t of fl) (by[t.column] || by.doing).push(t);
  const pTot = pc.not_started + pc.in_progress + pc.blocked + pc.done;
  const pb = pAny ? h('div',{ class:`${D}transfer ${D}pm`,role:'group','aria-label':'Lọc trạng thái PM' },
   h('strong',null,`📋 PM (${pTot}):`),
   chip(pmf === 'ALL',`Tất cả (${pTot})`,() => { pmf = 'ALL';rDyn();},{ 'data-pm':'ALL' }),
   ...PM_KEYS.map((s) => chip(pmf === s,`${PM_LBL[s]} (${pc[s]})`,() => { pmf = pmf === s ? 'ALL' : s;rDyn();},{ 'data-pm':s,style:`--st:${PM_CLR[s]}` }))) : null;
  const tb2 = data?.transfer ? del('transfer',h('strong',null,`✈ Hồ sơ đang chuyển: #${data.transfer.ref}`),` · ${data.transfer.from} → ${data.transfer.to}`) : null;
  const cols = COLUMNS.map((ck) => {
   const ls = sortDashboardTasks(by[ck] || []);
   const cards = ls.length ? ls.map((t) => h('article',{ class:`${D}tcard${t.andon ? ' is-andon' : ''}${t.qaFail ? ' is-fail' : ''}` },
    del('tcard-top',el('span',`${D}code`,`#${t.ref || t.id}`),el('span',`${D}kind is-${String(t.kind || 'OPS').toLowerCase()}`,t.kind || 'OPS'),qaPill(t)),
    del('tcard-mid',el('span',`${D}stage`,STG[t.stage] || t.stage || ck),deadlinePill(t),t.pmStatus ? bdg('claim',`PM:${PM_LBL[t.pmStatus] || t.pmStatus}`) : null,t.updatedAtSec ? mut(`${formatAge(Math.max(0,nowS() - t.updatedAtSec))} trước`,'small') : null),
    del('tcard-foot',t.assignee ? btn('vp3d-link',t.assignee,() => pick(t.assignee)) : mut('—'),t.qa ? mut(` → ${t.qa}`) : null,data?.transfer?.ref === t.ref ? bdg('claim','Đang chuyển') : null)))
    : [mut('Không có việc khớp bộ lọc','p',`vp3d-muted ${D}empty`)];
   return sc(`${D}kcol is-${ck}`,h('header',{ class:`${D}kcol-head` },h('strong',null,COLUMN_LABELS[ck] || ck),el('span',`${D}cnt`,String(ls.length))),del('kcol-list',...cards));
  });
  return del('sec',...[pb,tb2,del('kanban',...cols)].filter(Boolean));
 }
 function rAgents(cp = false) {
  const all = data?.agents || [],s = data?.counts?.states || {},q = sq.trim().toLowerCase();
  const ls = all.filter((a) => (asf === 'all' || a.state === asf) && (!q || `${a.name} ${a.agent_id} ${a.role} ${a.taskRef || ''} ${a.step || ''}`.toLowerCase().includes(q)));
  const fb = cp ? null : h('div',{ class:'vp3d-fbar',role:'group','aria-label':'Lọc trạng thái Agent' },
   chip(asf === 'all',`Tất cả (${all.length})`,() => { asf = 'all';rDyn();}),
   ...AGENT_STATES.filter((x) => (s[x] || 0) > 0).map((x) => chip(asf === x,`${STATE_LABELS[x]} (${s[x]})`,() => { asf = asf === x ? 'all' : x;rDyn();},{ style:`--st:${STATE_COLORS[x]}` })));
  const gd = del(`agrid${cp ? ' is-compact' : ''}`,...(ls.length ? ls.map((a) => btn(`${D}acard is-${a.statusBucket}`,[
   portrait(a,mf,40),
   del('amain',del('atop',h('strong',null,a.name),statusDot(a.statusBucket,a.state)),
    mut(cp ? (STATE_LABELS[a.state] || a.state) : `${a.role} · ${ZONE_LABELS[a.displayZone] || a.displayZone}`,'span',`vp3d-muted ${D}arole`),
    del('abottom',h('span',{ class:'vp3d-st',style:`--st:${STATE_COLORS[a.state] || '#94a3b8'}` },a.state === 'quota_locked' && a.quotaReset ? `${STATE_LABELS[a.state]} (${a.quotaReset})` : (STATE_LABELS[a.state] || a.state)),
     mut(a.taskRef ? `#${a.taskRef}${a.step ? ` · ${a.step}` : ''}` : (a.lastSeenAgeSec != null ? `${formatAge(a.lastSeenAgeSec)} trước` : '—'))))
  ],() => pick(a.agent_id))) : [mut('Không có Agent khớp bộ lọc','p')]));
  return sc(`${D}sec`,el('h3',`${D}h3`,`Đội 10 Agent (${ls.length}/${all.length})`),fb,gd);
 }
 function rAlerts(cp = false) {
  const nd = data?.nodes || [],al = data?.alerts || [],wt = data?.waitingApproval || [];
  if (cp) {
   if (!al.length && !wt.length && nd.every((n) => n.state === 'ok')) return null;
   return del('banner',h('strong',null,`Chú ý (${wt.length} chờ duyệt · ${al.length} cảnh báo)`),' · ',
    ...wt.slice(0,3).map((w) => bdg('pending',`#${w.id} (${w.assignee})`)),
    ...al.slice(0,3).map((a) => bdg('fail',`${ALBL[a.kind] || a.kind}: ${a.target}`)),
    btn('vp3d-link','Xem chi tiết →',() => setTab('alerts')));
  }
  const ng = del('nodes',
   ...nd.map((n) => del(`ncard is-${n.state}`,h('strong',null,`● ${n.label}`),h('span',null,n.state === 'ok' ? 'Trực tuyến (OK)' : 'Mất kết nối (DOWN)'),mut(n.lastSeenAgeSec != null ? `Heartbeat ${formatAge(n.lastSeenAgeSec)} trước` : 'Chưa có heartbeat','small'))),
   del(`ncard is-${data?.qaFail ? 'down' : 'ok'}`,h('strong',null,'● Cổng QA'),h('span',null,data?.qaFail ? 'Đang có QA FAIL' : 'Ổn định'),mut(data?.transfer ? `Đang chuyển #${data.transfer.ref}` : 'Không có hồ sơ chờ chuyển','small')));
  const wb = sc('vp3d-col',h('h3',null,`Chờ anh duyệt (${wt.length})`),wt.length ? h('ul',null,wt.map((w) => h('li',null,h('b',null,`#${w.id}`),` · ${w.title} (duyệt trên Telegram)`))) : mut('Không có việc chờ Operator duyệt.','p'));
  const ab = sc(`vp3d-col${al.length ? ' is-alert' : ''}`,h('h3',null,`Cảnh báo / ANDON (${al.length})`),al.length ? h('ul',null,al.map((a) => h('li',{ class:'is-andon' },h('b',null,ALBL[a.kind] || a.kind),` · ${a.target}`,a.taskRef ? ` · #${a.taskRef}` : '',a.ageSec != null ? ` · ${formatAge(a.ageSec)} trước` : ''))) : mut('Không có cảnh báo đang mở.','p'));
  return sc(`${D}sec`,el('h3',`${D}h3`,'Hạ tầng & Cổng kiểm tra'),ng,del('split',wb,ab));
 }
 function rDyn() {
  rHead();syncTabs();rKpis();rKinds();
  if (!data) return bd.replaceChildren(mut('Đang tải trạng thái đội NEXT…','p'));
  if (tab === 'overview') bd.replaceChildren(...[rAlerts(true),rKanban(),rAgents(true)].filter(Boolean));
  else if (tab === 'kanban') bd.replaceChildren(rKanban());
  else if (tab === 'agents') bd.replaceChildren(rAgents(false));
  else bd.replaceChildren(rAlerts(false));
 }
 function setTab(t = 'overview') { tab = DASH_TABS.includes(t) ? t : 'overview';rDyn();}
 function open(t = 'overview') { if (DASH_TABS.includes(t)) tab = t;os = true;if (container) container.hidden = false;rDyn();}
 function close() { if (mode !== 'modal') return;os = false;if (container) container.hidden = true;onClose?.();}
 rDyn();
 return { open,close,setTab,isOpen:() => os,getTab:() => tab,setData(d,m) { data = d || null;if (m) mf = m;rDyn();},destroy() { container?.replaceChildren?.();} };
}
