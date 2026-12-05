export const VERSION = '0.4.0-next.m2';
export const THREE_VERSION = '0.187.0';
export const DEFAULT_HUB_URL = 'https://muse-teamwork-v2-hub.muse-teamwork-v2.workers.dev';
export const DEFAULT_OFFICE_API = 'https://muse-next-core.musenext-spike-7k3q.workers.dev/public/office';
export const POLL_PUBLIC_MS = 30_000;
export const POLL_BOSS_MS = 30_000;
export const OFFICE_CACHE_TTL_MS = 20_000;
export const OFFICE_TIMEOUT_MS = 10_000;
export const DEMO_ROTATE_MS = 5500;
export const STALE_THRESHOLD_SEC = 180;
export const OFFLINE_THRESHOLD_SEC = 300;

export const COLUMNS = ['open', 'doing', 'review_blocked', 'done'];
export const COLUMN_LABELS = { open: 'Mở', doing: 'Đang làm', review_blocked: 'Chờ QA / Duyệt', done: 'Hoàn tất' };

// 8 canonical NEXT agent states (shared by D1 / D2 / D3 per D3_VAN_PHONG_3D_DESIGN.md §3)
export const AGENT_STATES = [
  'working', 'reviewing', 'queued', 'idle',
  'waiting_operator', 'blocked', 'quota_locked', 'offline',
];
export const STATE_LABELS = {
  working: 'Đang làm',
  reviewing: 'Đang QA',
  queued: 'Chờ việc',
  idle: 'Rảnh (nghỉ)',
  waiting_operator: 'Chờ anh duyệt',
  blocked: 'Đang kẹt',
  quota_locked: 'Hết hạn mức',
  offline: 'Ngoại tuyến',
};
export const STATE_COLORS = {
  working: '#10b981',
  reviewing: '#06b6d4',
  queued: '#3b82f6',
  idle: '#a3e635',
  waiting_operator: '#f59e0b',
  blocked: '#f43f5e',
  quota_locked: '#a855f7',
  offline: '#64748b',
};
export const STATE_TO_BUCKET = {
  working: 'working',
  reviewing: 'working',
  queued: 'working',
  idle: 'lounge',
  waiting_operator: 'waiting',
  blocked: 'error',
  quota_locked: 'waiting',
  offline: 'lounge',
};

export const BUCKET_LABELS = { working: 'Đang làm', waiting: 'Chờ duyệt', error: 'Cảnh báo', lounge: 'Nghỉ / Tắt' };
export const BUCKET_COLORS = { working: '#10b981', waiting: '#f59e0b', error: '#f43f5e', lounge: '#94a3b8' };

// 9 architectural office zones (D3 §4)
export const ZONE_ORDER = ['coord', 'desks', 'qa', 'eng', 'remote', 'server', 'notice', 'sofa', 'coffee'];
export const ZONE_LABELS = {
  coord: 'Bàn điều phối',
  desks: 'Dãy bàn làm việc',
  qa: 'Phòng kiểm tra QA',
  eng: 'Phòng kỹ sư',
  remote: 'Bàn làm từ xa',
  server: 'Phòng máy',
  notice: 'Bảng thông báo cửa',
  sofa: 'Khu sofa nghỉ ngơi',
  coffee: 'Quầy pha cà phê',
};

const a = (agent_id,name,role,roleCode,zone,slug,color,initial,hairStyle,outfit,hair,skin,shirt,pants,extra = {}) => ({
 agent_id,id: agent_id,name,role,roleCode,zone,slug,
 modelPath: extra.isDevice ? null : `assets/models/chars/${slug}.glb`,
 avatarPath: `assets/avatars/${agent_id}.webp`,
 color,initial,hairStyle,outfit,hair,skin,shirt,pants,...extra,
});
export const NEXT_ROSTER = [
 a('Bep','Chị Bẹp','Điều phối','coord','coord','bep','#e07ca4','Bẹ','bun','cardigan','#3d2a22','#f8dfd0','#f5f0ea','#d1a0b6',{ eyewear: 'round',bottom: 'skirt',gender: 'F',v2Id: 'muse-main' }),
 a('U','Ú','Maker · Dev','maker','desks','u','#4c7690','Ú','long','jacket','#48525e','#f8dfd0','#22262c','#27313d',{ bottom: 'skirt',gender: 'F',v2Id: 'muse-1' }),
 a('Vit','Vịt Búp','Maker · Watcher','maker','desks','vit','#c99c62','V','ponytail','tank','#715949','#f5d6c2','#3d3530','#d8c7ab',{ bottom: 'skirt',gender: 'F',v2Id: 'muse-2' }),
 a('Bup','Búp','Maker · UI/3D','maker','desks','bup','#f09aa4','Bú','bob','cami','#3f302b','#f8dfd0','#f8f9fb','#e8d4d2',{ bottom: 'skirt',gender: 'F',v2Id: 'muse-3' }),
 a('Lumi','Lumi','Maker · Research','maker','desks','lumi','#94a3b8','L','hood','hoodie','#40444c','#f8dfd0','#c4c9d2','#343842',{ eyewear: 'round',earwear: 'earbuds',bottom: 'skirt',gender: 'F',v2Id: 'muse-5' }),
 a('Aria','Aria','Maker · Build','maker','desks','aria','#64748b','A','side-pony','blazer','#202228','#f8dfd0','#e6e8ed','#24262e',{ eyewear: 'round',earwear: 'earrings',bottom: 'skirt',gender: 'F',v2Id: 'muse-6' }),
 a('QA','QA','QA Độc lập','qa','qa','qa','#d4a04a','QA','wavy','vneck','#7d5636','#f8dfd0','#211e24','#201d22',{ eyewear: 'round',earwear: 'earrings',bottom: 'skirt',gender: 'F',v2Id: 'muse-4' }),
 a('AntiHome','Anti Home','Kỹ sư hệ thống','eng','eng','antihome','#9f7aea','AH','long','top','#b599e6','#f8dfd0','#232034','#27233d',{ eyewear: 'round',bottom: 'skirt',gender: 'F' }),
 a('AntiWork','Anti Work','Kỹ sư từ xa','remote','remote','antiwork','#60a5fa','AW','hanfu-bob','hanfu','#2c2a2e','#f8dfd0','#e6f3fb','#add6ef',{ earwear: 'earrings',bottom: 'dress',gender: 'F' }),
 a('Mate20X','Mate 20X','Thiết bị 24/7','watchdog','server','mate20x','#14b8a6','M2','device','phone','#0f172a','#0f172a','#14b8a6','#1e293b',{ isDevice: true }),
];
export const MUSE_ROSTER = NEXT_ROSTER;
export const ROSTER_BY_ID = Object.fromEntries(NEXT_ROSTER.map((x) => [x.agent_id, x]));
export const V2_ID_MAP = Object.fromEntries(NEXT_ROSTER.filter((x) => x.v2Id).map((x) => [x.v2Id, x.agent_id]));
