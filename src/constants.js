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

const a = (agent_id, name, role, roleCode, zone, slug, color, initial, hairStyle, outfit, hair, skin, shirt, pants, extra = {}) => ({
  agent_id, id: agent_id, name, role, roleCode, zone, slug,
  modelPath: `assets/models/chars/${slug}.glb`,
  avatarPath: `assets/avatars/${agent_id}.webp`,
  color, initial, hairStyle, outfit, hair, skin, shirt, pants, ...extra,
});

export const NEXT_ROSTER = [
  a('Bep', 'Chị Bẹp', 'Điều phối', 'coord', 'coord', 'bep', '#f472b6', 'Bẹ', 'bun', 'cardigan', '#3f1f2b', '#f9dcc8', '#f472b6', '#4b3f72', { earwear: 'earrings', bottom: 'skirt', v2Id: 'muse-main' }),
  a('U', 'Ú', 'Maker · Dev', 'maker', 'desks', 'u', '#60a5fa', 'Ú', 'crop', 'hoodie', '#222028', '#f4cfb4', '#3b82f6', '#334155', { earwear: 'headphones', v2Id: 'muse-1' }),
  a('Vit', 'Vịt Búp', 'Maker · Watcher', 'maker', 'desks', 'vit', '#facc15', 'V', 'twin buns', 'polo', '#7a4924', '#fae0cb', '#facc15', '#1e3a8a', { v2Id: 'muse-2' }),
  a('Bup', 'Búp', 'Maker · UI/3D', 'maker', 'desks', 'bup', '#a78bfa', 'Bú', 'bob', 'striped tee', '#d6b66f', '#f8d8c2', '#a78bfa', '#3f3f46', { v2Id: 'muse-3' }),
  a('Lumi', 'Lumi', 'Maker · Research', 'maker', 'desks', 'lumi', '#34d399', 'L', 'ponytail', 'jacket', '#1e162c', '#fae0cc', '#10b981', '#374151', { v2Id: 'muse-5' }),
  a('Aria', 'Aria', 'Maker · Build', 'maker', 'desks', 'aria', '#fb923c', 'A', 'curls', 'tunic', '#182032', '#f2cbb0', '#fb923c', '#7c2d12', { eyewear: 'round', v2Id: 'muse-6' }),
  a('QA', 'QA', 'QA Độc lập', 'qa', 'qa', 'qa', '#22d3ee', 'QA', 'side-part', 'vest', '#161f36', '#f5d4bc', '#e0f2fe', '#0f766e', { eyewear: 'square', v2Id: 'muse-4' }),
  a('AntiHome', 'Anti Home', 'Kỹ sư hệ thống', 'eng', 'eng', 'antihome', '#818cf8', 'AH', 'side-part', 'jacket', '#ea7a47', '#f2d3be', '#4f46e5', '#1e293b', { earwear: 'headphones' }),
  a('AntiWork', 'Anti Work', 'Kỹ sư từ xa', 'remote', 'remote', 'antiwork', '#38bdf8', 'AW', 'crop', 'polo', '#2c3a52', '#f0cdb3', '#0ea5e9', '#1e293b', {}),
  a('Mate20X', 'Mate 20X', 'Người gác 24/7', 'watchdog', 'server', 'mate20x', '#2dd4bf', 'M2', 'bob', 'hoodie', '#2b5954', '#f8dcc8', '#14b8a6', '#1e293b', {}),
];

// Keep alias so legacy callers/imports stay clean during transition
export const MUSE_ROSTER = NEXT_ROSTER;
export const ROSTER_BY_ID = Object.fromEntries(NEXT_ROSTER.map((x) => [x.agent_id, x]));
export const V2_ID_MAP = Object.fromEntries(NEXT_ROSTER.filter((x) => x.v2Id).map((x) => [x.v2Id, x.agent_id]));
