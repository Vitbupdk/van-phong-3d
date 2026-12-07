// PWA controller — NEXT 3D Office + D1-lite (read-only) with M2 client.
import { DEMO_ROTATE_MS,POLL_PUBLIC_MS,OFFICE_CACHE_TTL_MS,DEFAULT_OFFICE_API,ROSTER_BY_ID } from './constants.js';
import { createOfficeClient,createDemoOfficeSnapshot,DEMO_SCENARIO_COUNT,normalizeBoardData,createPoller } from './data-adapter.js';
import { createOfficeView,VIEWS } from './office-view.js';
import { renderStale,renderAndon,renderRoster,renderDrawer } from './ui-parts.js';
import { createDashboardController } from './dashboard.js';
import { formatAge } from './perf-hud.js';
const LS = { key:'vp3d.officeKey',api:'vp3d.officeApi',view:'vp3d.view',auth:'vp3d.authMode',time:'vp3d.timeMode' };
const st = {
 g: (k) => { try { return localStorage.getItem(k) || '';} catch { return '';} },
 s: (k,v) => { try { v ? localStorage.setItem(k,v) : localStorage.removeItem(k);} catch {} },
 r: () => { try { return localStorage;} catch { return null;} },
};
const $ = (id) => document.getElementById(id);
const p = new URLSearchParams(location.search);
let forceDemo = p.get('demo') === '1';
if (p.has('api') || p.has('k')) {
 if (p.has('api')) st.s(LS.api,(p.get('api') || '').trim());
 if (p.has('k')) { st.s(LS.key,(p.get('k') || '').trim());p.delete('k');if (st.g(LS.key)) { forceDemo = false;p.delete('demo');} }
 const q = p.toString();
 history.replaceState(null,'',`${location.pathname}${q ? `?${q}` : ''}${location.hash}`);
}
const rv = p.get('mode') || p.get('view');
const qv = rv === 'lite' ? 'text' : rv;
const startView = VIEWS.includes(qv) ? qv : VIEWS.includes(st.g(LS.view)) ? st.g(LS.view) : '3d';
let scenario = Math.max(0,Math.min(DEMO_SCENARIO_COUNT - 1,Number(p.get('step')) || 0));
let cycling = p.get('cycle') !== '0';
let raw = null,source = 'demo',prevSource = 'demo',data = null,selectedId = null,disconnected = false,fromCache = false,error = '';
let manifest = { avatars: {} };
const client = createOfficeClient({
 getConfig: () => ({ apiUrl: st.g(LS.api) || DEFAULT_OFFICE_API,viewKey: st.g(LS.key),forceDemo,authMode: st.g(LS.auth) || 'header' }),
 storage: st.r(),cacheTtlMs: OFFICE_CACHE_TTL_MS,
});
const dash = createDashboardController({
 container: $('dashModal'),
 mode: 'modal',
 standaloneUrl: './dashboard',
 onSelectAgent: (id) => { dash.close();select(id);view.focusAgent(id,false);},
 onRefresh: () => load(false,true),
});
const initTime = p.get('time') || st.g(LS.time) || 'day';
const lightBtn = $('lightBtn');
const syncLightBtn = (night) => {
 if (!lightBtn) return;
 lightBtn.textContent = night ? '💡 Bật đèn' : '💡 Đèn: Sáng';
 lightBtn.setAttribute('aria-pressed',String(!night));
 lightBtn.classList.toggle('is-light-cta',night);
 lightBtn.classList.toggle('is-light-on',!night);
};
const view = createOfficeView({
 root: $('office'),view: startView,perf: p.get('perf') === '1',
 timeMode: initTime,camPreset: p.get('cam') || 'wide',eventMode: p.get('event') || 'auto',manifest,
 onSelectAgent: (id) => select(id),
 onOpenBoard: (boardId) => dash.open(boardId === 'noticeboard' ? 'alerts' : 'overview'),
 onTimeChange: (m,night) => { if (m === 'day' || m === 'night') st.s(LS.time,m);syncLightBtn(night);},
 onViewChange: (v,r) => {
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed',String(b.dataset.view === v));
  if (r) $('status').textContent = `3D không khả dụng (${r}) — đã chuyển sang 2D.`;
 },
});
const EVT = ['auto','chat','highfive','standup','qafail'];
let evi = Math.max(0,EVT.indexOf(p.get('event') || 'auto'));
const advDemo = () => { scenario = (scenario + 1) % DEMO_SCENARIO_COUNT;evi = (evi + 1) % EVT.length;view.setEventMode(EVT[evi],false);};
async function load(adv = false,force = false) {
 if (client.getMode() === 'demo' && adv && cycling) advDemo();
 const r = await client.load({ force,scenario });
 prevSource = source;
 source = r.source;disconnected = r.disconnected;fromCache = r.fromCache;error = r.error || '';
 if (r.raw) raw = r.raw;
 else if (!raw) raw = { version: 'next-1',at: 0,agents: [],nodes: [],tasks: [],alerts: [] };
 if (source === 'public' && prevSource !== 'public') view.setEventMode('auto',false);
 render();
}
function render() {
 const isDemo = source === 'demo';
 if (raw) data = normalizeBoardData(raw,{ mode: 'public',isLive: !isDemo,disconnected,fromCache,error });
 const bg = $('modeBadge');
 bg.textContent = disconnected ? 'MẤT KẾT NỐI' : isDemo ? 'DEMO 8 TT' : 'TRỰC TIẾP';
 bg.className = `vp3d-pill is-${disconnected ? 'offline' : source}`;
 $('cycleBtn').hidden = $('nextBtn').hidden = !isDemo;
 $('cycleBtn').textContent = cycling ? '⏸' : '▶';
 $('status').textContent = disconnected
  ? `Mất kết nối · dữ liệu cũ ${data?.dataAgeSec != null ? `${formatAge(data.dataAgeSec)} trước` : 'trống'}`
  : (data ? (isDemo ? `${data.scenarioLabel} · Chỉ đọc` : `Cập nhật ${formatAge(data.dataAgeSec)} trước${fromCache ? ' · đệm 20s' : ''} · Chỉ đọc`) : 'Đang tải…');
 renderStale($('stale'),data);renderAndon($('andon'),data);
 view.setData(data,'public');
 dash.setData(data,manifest);
 renderRoster($('roster'),data,{ manifest,selectedId,onSelect: select });
 renderDrawer($('drawer'),selectedId && data?.agents.find((a) => a.agent_id === selectedId),{ manifest,mode: 'public',onClose: () => select(null),onFocus: (id) => view.focusAgent(id) });
}
function select(id) { selectedId = id && ROSTER_BY_ID[id] ? id : null;view.select(selectedId);render();}
let first = true;
const poller = createPoller({
 getIntervalMs: () => (client.getMode() === 'demo' ? DEMO_ROTATE_MS : POLL_PUBLIC_MS),
 onTick: () => { const a = !first;first = false;return load(a,false);},
});
for (const b of document.querySelectorAll('[data-view]')) {
 b.setAttribute('aria-pressed',String(b.dataset.view === view.getView()));
 b.addEventListener('click',() => { st.s(LS.view,b.dataset.view);view.setView(b.dataset.view);});
}
$('cycleBtn').addEventListener('click',() => { cycling = !cycling;render();});
$('nextBtn').addEventListener('click',() => { advDemo();raw = createDemoOfficeSnapshot(scenario);render();});
$('refreshBtn').addEventListener('click',() => load(false,true));
$('dashBtn')?.addEventListener('click',() => dash.open('overview'));
lightBtn?.addEventListener('click',() => {
 const next = view.getTimeMode().night ? 'day' : 'night';
 st.s(LS.time,next);
 view.setTimeMode(next,false);
 syncLightBtn(next === 'night');
});
const dlg = $('authDialog');
const stripDemoParam = () => {
 const u = new URLSearchParams(location.search);
 if (u.has('demo')) { u.delete('demo');const q = u.toString();history.replaceState(null,'',`${location.pathname}${q ? `?${q}` : ''}${location.hash}`);}
};
const resetConn = (api,key) => { forceDemo = false;st.s(LS.api,api);st.s(LS.key,key);if (key) stripDemoParam();view.setEventMode('auto',false);client.clearCache();raw = null;disconnected = false;error = '';dlg.close();first = true;load(false,true);};
$('lockBtn').addEventListener('click',() => { $('apiInput').value = st.g(LS.api) || DEFAULT_OFFICE_API;$('keyInput').value = st.g(LS.key);dlg.showModal ? dlg.showModal() : dlg.setAttribute('open','');});
$('authForm').addEventListener('submit',(e) => { e.preventDefault();resetConn($('apiInput').value.trim(),$('keyInput').value.trim());});
$('authCancel').addEventListener('click',() => dlg.close());
$('authForget').addEventListener('click',() => resetConn('',''));
document.addEventListener('keydown',(e) => {
 if (e.key !== 'Escape') return;
 if (dash.isOpen()) dash.close();
 else if (selectedId) select(null);
});
addEventListener('offline',() => { if (client.getMode() === 'public') { disconnected = true;error = 'Mất kết nối mạng';render();} });
addEventListener('online',() => { if (client.getMode() === 'public') load(false,true);});
fetch('./assets/avatars/manifest.json',{ cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((m) => { if (m?.avatars) { manifest = m;view.setManifest(m);render();} }).catch(() => {});
window.__VP3D_APP__ = {
 getMetrics: () => view.getMetrics(),
 getState: () => ({ source,mode: client.getMode(),disconnected,fromCache,error,dataAgeSec: data?.dataAgeSec ?? null,ttlMs: client.getTtlMs() }),
 setTimeMode: (m,i = true) => view.setTimeMode(m,i),
 setEventMode: (e,i = true) => view.setEventMode(e,i),
 setCameraPreset: (c,i = true) => view.setCameraPreset(c,i),
 focusAgent: (id,i = true) => view.focusAgent(id,i),
 setScenario: (i) => { scenario = ((Number(i) || 0) % DEMO_SCENARIO_COUNT + DEMO_SCENARIO_COUNT) % DEMO_SCENARIO_COUNT;raw = createDemoOfficeSnapshot(scenario);render();},
 setCycling: (on) => { cycling = Boolean(on);render();},
 setView: (v) => view.setView(v === 'lite' ? 'text' : v),
 togglePerf: (v) => view.togglePerf(v),
 refresh: (f = true) => load(false,f),
 select,
 openDashboard: (t = 'overview') => dash.open(t),
 closeDashboard: () => dash.close(),
 isDashboardOpen: () => dash.isOpen(),
 getDashboardTab: () => dash.getTab(),
 projectWorldPoint: (x,y,z) => view.projectWorldPoint(x,y,z),
};
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('./sw.js').catch(() => {});
poller.start();
