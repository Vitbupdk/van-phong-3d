// Classic (IIFE) entry for Space S8 embed & legacy browsers lacking importmap (e.g. Chrome 83 on Mate 20X).
import css from '../styles.css';
import { VERSION,DEFAULT_HUB_URL,DEFAULT_OFFICE_API,POLL_PUBLIC_MS,OFFICE_CACHE_TTL_MS,DEMO_ROTATE_MS } from './constants.js';
import { createOfficeClient,loadBoardViaScript,createDemoOfficeSnapshot,DEMO_SCENARIO_COUNT,normalizeBoardData,createPoller } from './data-adapter.js';
import { createOfficeView } from './office-view.js';
import { renderStale,renderAndon,renderRoster,renderDrawer } from './ui-parts.js';
import { createDashboardController } from './dashboard.js';
import { formatAge } from './perf-hud.js';
import { h } from './dom.js';
function injectStyles(doc) {
if (doc.getElementById('vp3d-style')) return;
const s = doc.createElement('style');s.id = 'vp3d-style';s.textContent = css;doc.head.appendChild(s);
}
export function mount(target,options = {}) {
const doc = document;
const root = typeof target === 'string' ? doc.querySelector(target) : target;
if (!root) throw new Error('MuseVP3D: thiếu container');
const { hubUrl = DEFAULT_HUB_URL,publicKey = '',officeApi = '',viewKey = '',title = 'Văn phòng 3D · NEXT',appUrl = 'https://van-phong-3d.pages.dev/' } = options;
const useNext = Boolean(viewKey) || Boolean(officeApi);
const demo = options.demo === true || (!viewKey && !publicKey);
injectStyles(doc);
root.classList.add('vp3d','vp3d-space');
const status = h('span',{ class:'vp3d-muted vp3d-status' },'Đang tải…');
const badge = h('span',{ class:`vp3d-pill is-${demo?'demo':'public'}` },demo?'DEMO':'TRỰC TIẾP');
const refreshBtn = h('button',{ type:'button',class:'vp3d-btn' },'↻');
const lightBtn = h('button',{ type:'button',class:'vp3d-btn is-light-on',title:'Bật/tắt đèn văn phòng 3D' },'💡 Đèn: Sáng');
const dashBtn = h('button',{ type:'button',class:'vp3d-btn',title:'Mở Dashboard' },'📊');
const liteLink = h('a',{ class:'vp3d-btn',href:options.liteUrl || appUrl,target:options.liteUrl?null:'_blank',rel:options.liteUrl?null:'noopener' },options.liteUrl?'Danh sách':'Mở PWA');
const bar = h('header',{ class:'vp3d-topbar' },h('strong',{ class:'vp3d-brand' },title),badge,status,h('span',{ class:'vp3d-actions' },lightBtn,dashBtn,refreshBtn,liteLink));
const stale = h('div',{ class:'vp3d-stale',role:'alert',hidden:true });
const andon = h('div',{ class:'vp3d-andon',hidden:true });
const office = h('div',{ class:'vp3d-office' });
const roster = h('nav',{ class:'vp3d-roster','aria-label':'Đội 10 Agent NEXT' });
const drawer = h('aside',{ class:'vp3d-drawer',hidden:true });
const dashModal = h('div',{ class:'vp3d-dash-overlay',role:'dialog','aria-modal':'true','aria-label':'Dashboard điều hành NEXT',hidden:true });
root.replaceChildren(bar,stale,andon,office,roster,drawer,dashModal);
let ls = null;try { ls = localStorage;} catch {}
const client = useNext ? createOfficeClient({
 getConfig: () => ({ apiUrl: officeApi || DEFAULT_OFFICE_API,viewKey,forceDemo: demo }),
 storage: ls,cacheTtlMs: OFFICE_CACHE_TTL_MS,
}) : null;
let raw = null,data = null,selectedId = null,error = '',disconnected = false,fromCache = false,step = 0,manifest = { avatars:{} };
const dash = createDashboardController({
 container: dashModal,mode:'modal',standaloneUrl:'./dashboard',
 onSelectAgent: (id) => { dash.close();select(id);view.focusAgent(id,false);},
 onRefresh: () => load(true),
});
const view = createOfficeView({
 root: office,view: options.view || '3d',perf: options.perf === true,
 timeMode: options.timeMode || 'day',camPreset: options.camPreset || 'wide',
 eventMode: options.eventMode || 'auto',manifest,onSelectAgent: (id) => select(id),
 onOpenBoard: (boardId) => dash.open(boardId === 'noticeboard' ? 'alerts' : 'overview'),
 onTimeChange: (_m,night) => { lightBtn.textContent = night ? '💡 Bật đèn' : '💡 Đèn: Sáng';lightBtn.classList.toggle('is-light-cta',night);lightBtn.classList.toggle('is-light-on',!night);},
});
function render() {
 if (raw) data = normalizeBoardData(raw,{ mode:'public',isLive:!demo,disconnected,fromCache,error });
 badge.textContent = disconnected ? 'MẤT KẾT NỐI' : demo ? 'DEMO' : 'TRỰC TIẾP';
 badge.className = `vp3d-pill is-${disconnected?'offline':demo?'demo':'public'}`;
 status.textContent = disconnected ? `Mất kết nối · cũ ${data?.dataAgeSec!=null?formatAge(data.dataAgeSec):'trống'}` : (data ? (demo ? data.scenarioLabel : `Cập nhật ${formatAge(data.dataAgeSec)} trước${fromCache?' · đệm 20s':''}`) : 'Đang tải…');
 renderStale(stale,data);renderAndon(andon,data);view.setData(data,'public');dash.setData(data,manifest);
 renderRoster(roster,data,{ manifest,selectedId,onSelect: select });
 renderDrawer(drawer,selectedId && data?.agents.find((a) => a.agent_id === selectedId),{ manifest,mode:'public',onClose: () => select(null) });
}
function select(id) { selectedId = id || null;view.select(selectedId);render();}
let first = true;
async function load(force = false) {
 if (client) {
  if (demo && !first) step = (step + 1) % DEMO_SCENARIO_COUNT;
  first = false;
  const r = await client.load({ force,scenario: step });
  disconnected = r.disconnected;fromCache = r.fromCache;error = r.error || '';
  if (r.raw) raw = r.raw;else if (!raw) raw = { version:'next-1',at:0,agents:[],nodes:[],tasks:[],alerts:[] };
  return render();
 }
 try {
  if (demo) { if (!first) step = (step + 1) % DEMO_SCENARIO_COUNT;first = false;raw = createDemoOfficeSnapshot(step);}
  else raw = await loadBoardViaScript({ hubUrl,publicKey,bucket: force ? Date.now() : Math.floor(Date.now() / POLL_PUBLIC_MS) });
  error = '';disconnected = false;
 } catch (e) { error = `Lỗi tải: ${e.message || e}`;disconnected = true;}
 render();
}
const poller = createPoller({ getIntervalMs: () => (demo ? DEMO_ROTATE_MS : POLL_PUBLIC_MS),onTick: () => load(false) });
const onRefresh = () => load(true);
const onOff = () => { if (!demo) { disconnected = true;error = 'Mất kết nối mạng';render();} };
const onOn = () => { if (!demo) load(true);};
const onOpenDash = () => dash.open('overview');
const onLight = () => { const next = view.getTimeMode().night ? 'day' : 'night';view.setTimeMode(next,false);};
lightBtn.addEventListener('click',onLight);
dashBtn.addEventListener('click',onOpenDash);
refreshBtn.addEventListener('click',onRefresh);
addEventListener('offline',onOff);addEventListener('online',onOn);
fetch('./assets/avatars/manifest.json',{ cache:'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((m) => { if (m?.avatars) { manifest = m;view.setManifest(m);render();} }).catch(() => {});
poller.start();
return {
 refresh: onRefresh,setView: (v) => view.setView(v),togglePerf: (v) => view.togglePerf(v),
 openDashboard: (t = 'overview') => dash.open(t),
 getMetrics: () => view.getMetrics(),getState: () => ({ demo,disconnected,fromCache,error,dataAgeSec: data?.dataAgeSec ?? null }),
 destroy() { poller.stop();lightBtn.removeEventListener('click',onLight);dashBtn.removeEventListener('click',onOpenDash);refreshBtn.removeEventListener('click',onRefresh);removeEventListener('offline',onOff);removeEventListener('online',onOn);dash.destroy();view.destroy();root.replaceChildren();root.classList.remove('vp3d','vp3d-space');},
};
}
const api = { mount,version: VERSION };
if (typeof window !== 'undefined') {
window.MuseVP3D = api;
const cfg = window.__VP3D_SPACE_CONFIG__;
if (cfg && typeof cfg === 'object') {
 const go = () => { try { api.instance = mount(cfg.target || '#vp3d-space',cfg);} catch (e) { console.warn(e.message);} };
 document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded',go,{ once:true }) : go();
}
}
