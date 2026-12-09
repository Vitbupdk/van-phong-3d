// NEXT GET /public/office client (read-only, OFFICE_VIEW_KEY, 15-30s cache, ETag/304, offline fallback) + demo.
import {
 DEFAULT_HUB_URL,DEFAULT_OFFICE_API,STALE_THRESHOLD_SEC,OFFLINE_THRESHOLD_SEC,
 OFFICE_CACHE_TTL_MS,OFFICE_TIMEOUT_MS,COLUMNS,NEXT_ROSTER,AGENT_STATES,STATE_TO_BUCKET,V2_ID_MAP,
} from './constants.js';
const { floor,max,min } = Math;
const S = (v) => new Set(v.split(' '));
const base = (u) => (u || DEFAULT_HUB_URL).replace(/\/$/,'');
const httpErr = (r) => Object.assign(new Error(`HTTP ${r.status}`),{ status: r.status });
export const nowSeconds = () => floor(Date.now() / 1000);
const VALID = new Set(AGENT_STATES);
const KINDS = S('EXT RES OPS SYS F PM PER AUT PRO'),STAGES = S('open plan maker qa approval done blocked');
const PM_ST = S('not_started in_progress blocked done');
const ROLES = S('coord maker qa eng remote watchdog'),QUOTAS = S('ok warn locked');
const ALERTS = S('node_down qa_fail blocked quota_locked stale deadline_soon deadline_overdue alert');
const REF_RE = /^[A-Za-z0-9_.:-]{1,24}$/;
const obj = (v) => (v && typeof v === 'object' ? v : null);
const arr = (v,n) => (Array.isArray(v) ? v.slice(0,n) : []);
const tok = (v,m = 24) => { const s = v == null ? '' : String(v).trim();return s && s.length <= m && !/[\r\n]/.test(s) ? s : null;};
const sref = (v) => { const s = tok(v);return s && REF_RE.test(s) ? s : null;};
const ms = (v) => { const n = Number(v);return Number.isFinite(n) && n > 0 ? floor(n) : 0;};
const pick = (set,v,fb,up) => { const s = String(v || '');const k = up ? s.toUpperCase() : s.toLowerCase();return set.has(k) ? k : fb;};
const secOf = (v) => (v ? floor(Number(v) / 1000) : null);
export const buildBoardScriptUrl = (hubUrl,k,b) =>
 `${base(hubUrl)}/api/v2/board-public.js?k=${encodeURIComponent(k || '')}&b=${encodeURIComponent(String(b))}`;
export function buildOfficeUrl(apiUrl = DEFAULT_OFFICE_API) {
 const s = String(apiUrl || '').trim().replace(/\/+$/,'');
 if (!s) return DEFAULT_OFFICE_API;
 if (!/^(\/|https?:\/\/)/i.test(s)) throw new Error('URL API không hợp lệ');
 return /\/(?:public|api)\/office(\?|$)/i.test(s) || s.includes('?') ? s : `${s}/public/office`;
}
export function sanitizeOfficePayload(raw) {
 const d = obj(raw) || {};
 const agents = arr(d.agents,32).filter(obj).map((r) => {
  const state = pick(VALID,r.state,'offline');
  return {
   id: tok(r.id ?? r.agent_id) || '',role: pick(ROLES,r.role,'maker'),state,
   taskRef: sref(r.taskRef),step: tok(r.step),since: ms(r.since) || null,lastSeen: ms(r.lastSeen) || null,
   quota: pick(QUOTAS,r.quota || (state === 'quota_locked' ? 'locked' : 'ok'),'ok'),quotaReset: tok(r.quotaReset),
  };
 }).filter((a) => a.id);
 const nodes = arr(d.nodes,16).filter(obj).map((n) => {
  const label = tok(n.label);
  return { id: tok(n.id) || '',...(label ? { label } : {}),state: n.state === 'ok' ? 'ok' : 'down',lastSeen: ms(n.lastSeen) };
 }).filter((n) => n.id);
 const tasks = arr(d.tasks,64).filter(obj).map((t) => {
  const ref = sref(t.ref ?? t.id);if (!ref) return null;
  const st = String(t.state || '').toLowerCase();
  const dl = ms(t.deadlineAt);
  const pm = typeof t.pmStatus === 'string' && PM_ST.has(t.pmStatus.trim().toLowerCase()) ? t.pmStatus.trim().toLowerCase() : '';
  return {
   ref,kind: pick(KINDS,t.kind,'OPS',1),stage: pick(STAGES,t.stage,'maker'),
   ...(VALID.has(st) ? { state: st } : {}),owner: tok(t.owner),qa: tok(t.qa),
   ...(/^(ok|fail|pending)$/.test(t.qaResult) ? { qaResult: t.qaResult } : {}),
   ...(dl > 0 ? { deadlineAt: dl } : {}),
   ...(pm ? { pmStatus: pm } : {}),
   updatedAt: ms(t.updatedAt),
  };
 }).filter(Boolean);
 const alerts = arr(d.alerts,32).filter(obj).map((a) => {
  const taskRef = sref(a.taskRef);
  return { kind: pick(ALERTS,a.kind,'alert'),target: tok(a.target) || '',...(taskRef ? { taskRef } : {}),since: ms(a.since) };
 });
 const t0 = obj(d.transfer);
 const transfer = t0 && tok(t0.from) && sref(t0.ref) ? { from: tok(t0.from),to: tok(t0.to) || 'QA',ref: sref(t0.ref) } : null;
 const sl = tok(d.scenarioLabel,64);
 return {
  version: tok(d.version) || 'next-1',at: ms(d.at),agents,nodes,tasks,alerts,
  ...(d.qaFail ? { qaFail: true } : {}),...(transfer ? { transfer } : {}),
  ...(Number.isInteger(d.scenarioIndex) ? { scenarioIndex: d.scenarioIndex } : {}),...(sl ? { scenarioLabel: sl } : {}),
 };
}
export async function fetchOfficePublic(apiUrl = DEFAULT_OFFICE_API,viewKey = '',{
 etag = null,timeoutMs = OFFICE_TIMEOUT_MS,fetchImpl = globalThis.fetch,authMode = 'header',
} = {}) {
 if (typeof fetchImpl !== 'function') throw new Error('Thiếu fetch');
 let url = buildOfficeUrl(apiUrl);
 const key = String(viewKey || '').trim();
 const headers = { Accept: 'application/json' };
 if (key) {
  if (authMode === 'query') url += `${url.includes('?') ? '&' : '?'}k=${encodeURIComponent(key)}`;
  else headers['X-Office-Key'] = key;
 }
 if (etag) headers['If-None-Match'] = etag;
 const ac = typeof AbortController === 'function' ? new AbortController() : null;
 const tm = ac ? setTimeout(() => ac.abort(),timeoutMs) : null;
 try {
  const res = await fetchImpl(url,{
   method: 'GET',headers,cache: 'no-store',credentials: 'omit',referrerPolicy: 'no-referrer',
   ...(ac ? { signal: ac.signal } : {}),
  });
  const nextTag = res.headers?.get?.('etag') || null;
  if (res.status === 304) return { notModified: true,status: 304,etag: nextTag || etag,data: null };
  if (!res.ok) throw httpErr(res);
  const json = await res.json();
  if (!obj(json) || !Array.isArray(json.agents)) throw new Error('Sai schema /public/office');
  return { notModified: false,status: res.status,etag: nextTag,data: sanitizeOfficePayload(json) };
 } finally { if (tm) clearTimeout(tm);}
}
export function formatOfficeError(e) {
 const s = e?.status;
 if (s === 401 || s === 403) return `Khóa xem không hợp lệ (HTTP ${s})`;
 if (s === 429) return 'Quá giới hạn truy vấn (HTTP 429)';
 if (s >= 500) return `Lõi NEXT tạm lỗi (HTTP ${s})`;
 if (s) return `Lỗi máy chủ (HTTP ${s})`;
 return e?.name === 'AbortError' ? 'Hết thời gian chờ kết nối' : 'Mất kết nối mạng';
}
export function createOfficeClient({
 getConfig,storage = null,cacheKey = 'vp3d.officeCache',
 cacheTtlMs = OFFICE_CACHE_TTL_MS,fetchImpl = globalThis.fetch,now = () => Date.now(),
} = {}) {
 const ttl = max(15_000,min(30_000,Number(cacheTtlMs) || OFFICE_CACHE_TTL_MS));
 let mem = null;
 const out = (raw,source,ex = {}) => ({ raw,source,fromCache: false,notModified: false,disconnected: false,hasLiveData: source === 'public' && Boolean(raw),error: '',status: 200,...ex });
 const readC = (apiUrl) => {
  if (mem?.apiUrl === apiUrl) return mem;
  try {
   const p = JSON.parse(storage?.getItem?.(cacheKey) || 'null');
   if (p?.apiUrl === apiUrl && p.raw && typeof p.fetchedAt === 'number') {
    return (mem = { apiUrl,raw: sanitizeOfficePayload(p.raw),etag: tok(p.etag,128),fetchedAt: p.fetchedAt });
   }
  } catch {}
  return null;
 };
 const writeC = (e) => {
  mem = e;
  try { storage?.setItem?.(cacheKey,JSON.stringify({ apiUrl: e.apiUrl,raw: e.raw,etag: e.etag,fetchedAt: e.fetchedAt }));} catch {}
 };
 const cfg = () => {
  const c = getConfig?.() || {};
  return { apiUrl: String(c.apiUrl || '').trim(),viewKey: String(c.viewKey || '').trim(),forceDemo: Boolean(c.forceDemo),authMode: c.authMode === 'query' ? 'query' : 'header' };
 };
 const getMode = () => { const c = cfg();return !c.forceDemo && c.apiUrl && c.viewKey ? 'public' : 'demo';};
 async function load({ force = false,scenario = 0 } = {}) {
  const c = cfg();const t = now();
  if (c.forceDemo || !c.apiUrl || !c.viewKey) return out(createDemoOfficeSnapshot(scenario,floor(t / 1000)),'demo');
  let url;
  try { url = buildOfficeUrl(c.apiUrl);} catch (e) { return out(mem?.raw || null,'public',{ fromCache: Boolean(mem?.raw),disconnected: true,error: e.message,status: 0 });}
  const cached = readC(url);
  const age = cached ? max(0,floor((t - cached.fetchedAt) / 1000)) : null;
  if (!force && cached && t - cached.fetchedAt < ttl) return out(cached.raw,'public',{ fromCache: true,cachedAgeSec: age });
  try {
   const r = await fetchOfficePublic(url,c.viewKey,{ etag: cached?.etag || null,fetchImpl,authMode: c.authMode });
   if (r.notModified && cached) { writeC({ ...cached,etag: r.etag || cached.etag,fetchedAt: t });return out(cached.raw,'public',{ fromCache: true,notModified: true,status: 304,cachedAgeSec: 0 });}
   writeC({ apiUrl: url,raw: r.data,etag: r.etag,fetchedAt: t });
   return out(r.data,'public',{ status: r.status,cachedAgeSec: 0 });
  } catch (err) {
   const error = formatOfficeError(err);const status = err?.status || 0;
   return cached ? out(cached.raw,'public',{ fromCache: true,disconnected: true,error,status,cachedAgeSec: age })
    : out(null,'public',{ disconnected: true,error,status });
  }
 }
 return { getMode,getTtlMs: () => ttl,load,clearCache() { mem = null;try { storage?.removeItem?.(cacheKey);} catch {} } };
}
export function loadBoardViaScript({ hubUrl = DEFAULT_HUB_URL,publicKey = '',bucket = Date.now(),timeoutMs = 15_000 } = {}) {
 return new Promise((res,rej) => {
  const doc = globalThis.document;const win = globalThis.window || globalThis;
  if (!publicKey) return rej(new Error('Thiếu View Key'));
  if (!doc?.head) return rej(new Error('DOM không khả dụng'));
  const take = () => { const p = win.__MUSE_V2_BOARD__;try { delete win.__MUSE_V2_BOARD__;} catch { win.__MUSE_V2_BOARD__ = undefined;} return p;};
  take();
  const s = doc.createElement('script');s.async = true;s.src = buildBoardScriptUrl(hubUrl,publicKey,bucket);
  let done = false;
  const end = (e,d) => { if (done) return;done = true;clearTimeout(tm);s.onload = s.onerror = null;s.remove();e ? rej(e) : res(d);};
  const tm = setTimeout(() => end(new Error('Quá thời gian tải')),timeoutMs);
  s.onload = () => { const p = take();obj(p) ? end(null,p) : end(new Error('Payload rỗng'));};
  s.onerror = () => end(new Error('Lỗi tải dữ liệu'));
  doc.head.appendChild(s);
 });
}
export function isBoardStale(data,nowSec = nowSeconds()) {
 if (!data) return false;
 if (data.stale === true) return true;
 const g = data.at ? floor(Number(data.at) / 1000) : Number(data.generated_at);
 return g > 0 ? nowSec - g > STALE_THRESHOLD_SEC : false;
}
const [W,R,Q,I,A,B,K,O] = AGENT_STATES;
const SC = [
 ['Vòng 1/8 · Đủ 8 trạng thái',0,0,['U','T-12'],[[W,'T-12','plan'],[W,'T-12','build'],[Q,'T-15','queue'],[A,'T-11','duyệt'],[I],[B,'T-09','fix'],[R,'T-10','qa'],[W,'T-14','ops'],[O],[K,0,0,'01:30 VN']]],
 ['Vòng 2/8 · Anti Work trực tuyến + QA FAIL',1,0,['Vit','T-15'],[[W,'T-16','phân việc'],[I],[W,'T-15','res'],[W,'T-11','polish'],[Q,'T-17','queue'],[R,'T-09','retest'],[R,'T-12','qa'],[A,'T-14','R4'],[W,'T-18','sync'],[W,'HB-01','watch']]],
 ['Vòng 3/8 · Giờ cà phê & hồi hạn mức',0,0,['Bup','T-11'],[[A,'T-16','duyệt'],[K,0,0,'02:15 VN'],[I],[I],[W,'T-17','build'],[W,'T-09','build'],[Q,'T-11','queue'],[I],[W,'T-18','doc'],[W,'HB-02','watch']]],
 ['Vòng 4/8 · Cảnh báo mất heartbeat PC',1,'pc',['Lumi','T-17'],[[W,'T-19','plan'],[W,'T-19','fix'],[B,'T-15','kẹt'],[R,'T-11','check'],[A,'T-17','duyệt'],[K,0,0,'03:00 VN'],[R,'T-17','qa'],[W,'OPS-2','R4'],[O],[B,'HB-03','alert']]],
 ['Vòng 5/8 · Tăng tốc sản xuất',0,0,['Aria','T-09'],[[W,'T-20','coord'],[W,'T-20','ext'],[W,'T-21','res'],[W,'T-22','ui'],[W,'T-23','res'],[Q,'T-24','queue'],[R,'T-19','qa'],[W,'OPS-3','infra'],[I],[I]]],
 ['Vòng 6/8 · Chờ anh duyệt',0,0,['U','T-20'],[[Q,'T-25','queue'],[A,'T-20','duyệt'],[A,'T-21','duyệt'],[K,0,0,'04:00 VN'],[I],[W,'T-24','ext'],[I],[R,'T-22','audit'],[W,'T-26','note'],[W,'HB-04','ok']]],
 ['Vòng 7/8 · Ca đêm nhẹ nhàng',0,0,['Bup','T-22'],[[I],[I],[K,0,0,'06:00 VN'],[W,'T-22','render'],[B,'T-23','retry'],[I],[R,'T-24','qa'],[K,0,0,'05:30 VN'],[O],[W,'HB-05','gác đêm']]],
 ['Vòng 8/8 · Chốt đợt & nghỉ ngơi',0,0,['Lumi','T-23'],[[W,'T-27','tổng kết'],[Q,'T-28','queue'],[W,'T-27','qa-prep'],[I],[W,'T-23','done'],[A,'T-24','duyệt'],[R,'T-22','qa'],[W,'OPS-4','backup'],[O],[I]]],
];
export const DEMO_SCENARIO_COUNT = SC.length;
export function createDemoOfficeSnapshot(step = 0,nowSec = nowSeconds()) {
 const idx = ((step % SC.length) + SC.length) % SC.length;
 const [scenarioLabel,qaFail,nodeDown,tr,rows] = SC[idx];
 const at = nowSec * 1000;
 const agents = NEXT_ROSTER.map((m,i) => {
  const [state = I,ref,stp,qr] = rows[i] || [];
  return {
   id: m.agent_id,role: m.roleCode,state,taskRef: ref || null,step: stp || null,
   since: at - (120 + i * 45) * 1000,lastSeen: state === O ? at - 600_000 : at - (8 + i * 3) * 1000,
   quota: state === K ? 'locked' : 'ok',quotaReset: qr || null,
  };
 });
 const nodes = [
  { id: 'pc',label: 'PC nhà',state: nodeDown === 'pc' ? 'down' : 'ok',lastSeen: at - (nodeDown === 'pc' ? 720_000 : 12_000) },
  { id: 'mate20x',label: 'Mate 20X',state: nodeDown === 'mate20x' ? 'down' : 'ok',lastSeen: at - 9_000 },
 ];
 const kinds = ['EXT','RES','OPS'];
 const tasks = agents.filter((a) => a.taskRef).map((a,i) => ({
  ref: a.taskRef,kind: kinds[i % 3],state: a.state,owner: a.id,qa: 'QA',
  stage: a.state === R ? 'qa' : a.state === A ? 'approval' : a.state === Q ? 'open' : 'maker',
  qaResult: qaFail && a.state === R ? 'fail' : 'ok',updatedAt: at - i * 40_000,
 }));
 const alerts = [
  ...(nodeDown ? [{ kind: 'node_down',target: nodeDown,since: at - 720_000 }] : []),
  ...(qaFail ? [{ kind: 'qa_fail',target: 'QA',since: at - 90_000 }] : []),
  ...agents.filter((a) => a.state === B).map((a) => ({ kind: 'blocked',target: a.id,taskRef: a.taskRef,since: a.since })),
 ];
 return {
  version: 'next-1',scenarioIndex: idx,scenarioLabel,at,agents,nodes,tasks,alerts,
  ...(qaFail ? { qaFail: true } : {}),...(tr ? { transfer: { from: tr[0],to: 'QA',ref: tr[1] } } : {}),
 };
}
const digits = (v) => (v != null && /^\d+$/.test(String(v)) ? String(v) : '');
export function normalizeBoardData(raw,{ mode = 'public',nowSec = nowSeconds(),isLive = false,disconnected = false,fromCache = false,error = '' } = {}) {
 const src = obj(raw) || {};
 const isNext = src.at != null || Array.isArray(src.nodes) || (Array.isArray(src.agents) && src.agents.some((x) => x && ('state' in x || 'id' in x)));
 const d = isNext ? sanitizeOfficePayload(src) : src;
 const boss = mode === 'boss';
 const grp = boss ? digits(String(d.tg_group_c_id ?? '').replace(/^-(100)?/,'')) : '';
 const tgUrl = (id) => (grp && digits(id) ? `https://t.me/c/${grp}/${digits(id)}` : null);
 const generated_at = d.at ? secOf(d.at) : (Number(d.generated_at) || 0);
 const rawAgents = Array.isArray(d.agents) ? d.agents : [];
 const rawNodes = Array.isArray(d.nodes) && d.nodes.length ? d.nodes : [
  { id: 'pc',label: 'PC nhà',state: 'ok',lastSeen: generated_at * 1000 },
  { id: 'mate20x',label: 'Mate 20X',state: 'ok',lastSeen: generated_at * 1000 },
 ];
 const tasksByColumn = { open: [],doing: [],review_blocked: [],done: [] };
 const tasks = [];
 if (isNext) {
  for (const t of d.tasks) {
   const col = t.stage === 'open' ? 'open' : t.stage === 'done' ? 'done' : /qa|approval|blocked/.test(t.stage) || t.state === B ? 'review_blocked' : 'doing';
   const it = { id: t.ref,ref: t.ref,kind: t.kind,stage: t.stage,title: `${t.kind} · ${t.stage}`,status: t.state || t.stage,assignee: t.owner || null,qa: t.qa || null,qaResult: t.qaResult || 'pending',verified_state: col === 'done' ? 'verified' : 'claimed',column: col,qaFail: t.qaResult === 'fail',andon: t.state === B || t.qaResult === 'fail',deadlineAtSec: t.deadlineAt ? secOf(t.deadlineAt) : 0,pmStatus: t.pmStatus || null,updatedAtSec: secOf(t.updatedAt) };
   tasksByColumn[col].push(it);tasks.push(it);
  }
 } else {
  for (const col of COLUMNS) for (const x of arr(d.columns?.[col],64).filter(obj)) {
   const u = boss ? tgUrl(x.tg_msg_id) : null;
   const it = { id: String(x.id ?? ''),ref: String(x.id ?? ''),kind: 'V2',stage: col,title: boss ? String(x.title ?? '') : `V2 · ${col}`,status: String(x.status ?? col),assignee: x.assignee ? (V2_ID_MAP[x.assignee] || String(x.assignee)) : null,verified_state: x.verified_state === 'verified' ? 'verified' : 'claimed',column: col,andon: false,...(u ? { tgUrl: u } : {}) };
   tasksByColumn[col].push(it);tasks.push(it);
  }
 }
 let idleI = 0;
 const agents = NEXT_ROSTER.map((meta) => {
  const r = rawAgents.find((x) => x && (x.id === meta.agent_id || x.agent_id === meta.agent_id || (meta.v2Id && x.agent_id === meta.v2Id))) || {};
  let state = O;
  if (isNext) {
   state = pick(VALID,r.state,O);
   const ls = Number(r.lastSeen) || 0;
   if (ls > 0 && nowSec - floor(ls / 1000) > OFFLINE_THRESHOLD_SEC && state !== K) state = O;
  } else if (r.vm_state) {
   const vm = String(r.vm_state).toLowerCase();
   state = vm === 'online' ? (r.active_task_id ? W : I) : vm === 'parked' ? I : O;
  }
  const taskRef = isNext ? (r.taskRef || null) : (r.active_task_id ? String(r.active_task_id) : null);
  const step = r.step ? String(r.step) : null;
  const ls = r.lastSeen ? secOf(r.lastSeen) : (Number(r.last_poll_at) || null);
  return {
   ...meta,state,vm_state: state,statusBucket: STATE_TO_BUCKET[state] || 'lounge',
   displayZone: state === I ? (idleI++ % 3 === 2 ? 'coffee' : 'sofa') : meta.zone,
   taskRef,active_task_id: taskRef,step,active_task_title: taskRef ? `${taskRef}${step ? ` · ${step}` : ''}` : null,
   active_task_status: state,verified_state: state === R ? 'verified' : taskRef ? 'claimed' : null,
   quota: String(r.quota || (state === K ? 'locked' : 'ok')),quotaReset: r.quotaReset ? String(r.quotaReset) : null,
   lastSeenSec: ls,last_poll_at: ls,lastSeenAgeSec: ls ? max(0,nowSec - ls) : null,
  };
 });
 const nodes = rawNodes.map((n) => { const ls = secOf(n.lastSeen);return { id: String(n.id || ''),label: String(n.label || (n.id === 'pc' ? 'PC nhà' : n.id === 'mate20x' ? 'Mate 20X' : n.id)),state: n.state === 'ok' ? 'ok' : 'down',lastSeenSec: ls,lastSeenAgeSec: ls ? max(0,nowSec - ls) : null };});
 const alerts = (Array.isArray(d.alerts) ? d.alerts : []).map((a) => { const ss = secOf(a.since);return { kind: String(a.kind || 'alert'),target: String(a.target || ''),taskRef: a.taskRef ? String(a.taskRef) : null,sinceSec: ss,ageSec: ss ? max(0,nowSec - ss) : null };});
 const andon = alerts.map((a) => ({ task_id: a.taskRef || a.target || a.kind,kind: a.kind,title: `${a.kind} (${a.target})`,assignee: a.target,fired_at: a.sinceSec }));
 const waitingApproval = agents.filter((a) => a.state === A).map((a) => ({ id: a.taskRef || a.agent_id,title: `${a.name} chờ duyệt`,assignee: a.agent_id }));
 const states = Object.fromEntries(AGENT_STATES.map((s) => [s,0]));
 const counts = { open: tasksByColumn.open.length,doing: tasksByColumn.doing.length,review_blocked: tasksByColumn.review_blocked.length,done: tasksByColumn.done.length,andon: alerts.length,waitingApproval: waitingApproval.length,working: 0,waiting: 0,error: 0,lounge: 0,states };
 for (const a of agents) { counts[a.statusBucket] += 1;states[a.state] += 1;}
 return {
  version: String(d.version || 'next-1'),isLive: Boolean(isLive),disconnected: Boolean(disconnected),fromCache: Boolean(fromCache),error: String(error || ''),
  scenarioIndex: Number.isInteger(d.scenarioIndex) ? d.scenarioIndex : null,scenarioLabel: d.scenarioLabel ? String(d.scenarioLabel) : null,
  mode,generated_at,stale: Boolean(disconnected) || isBoardStale(src,nowSec),
  dataAgeSec: generated_at > 0 ? max(0,nowSec - generated_at) : null,
  counts,agents,nodes,tasks,alerts,qaFail: Boolean(d.qaFail || alerts.some((x) => x.kind === 'qa_fail')),
  transfer: d.transfer || null,tasksByColumn,andon,waitingApproval,
 };
}
export function createPoller({ getIntervalMs,onTick,doc = globalThis.document }) {
 let tm = null,run = false,busy = false,last = 0;
 const hid = () => Boolean(doc?.hidden === true);
 const clr = () => { if (tm) { clearTimeout(tm);tm = null;} };
 const arm = () => { clr();if (run && !hid()) tm = setTimeout(tick,max(10,Number(getIntervalMs()) || 30_000));};
 async function tick() { clr();if (!run || hid() || busy) return;busy = true;last = Date.now();try { await onTick();} finally { busy = false;arm();} }
 const onVis = () => { if (hid()) clr();else if (run) (Date.now() - last >= (Number(getIntervalMs()) || 30_000) ? tick() : arm());};
 return {
  start() { if (!run) { run = true;doc?.addEventListener?.('visibilitychange',onVis);if (!hid()) tick();} },
  stop() { run = false;clr();doc?.removeEventListener?.('visibilitychange',onVis);},
  refresh: () => tick(),hasTimer: () => Boolean(tm),
 };
}
