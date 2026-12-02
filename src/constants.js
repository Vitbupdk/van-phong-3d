export const VERSION = '0.1.0';
export const THREE_VERSION = '0.187.0';
export const DEFAULT_HUB_URL = 'https://muse-teamwork-v2-hub.muse-teamwork-v2.workers.dev';
export const POLL_PUBLIC_MS = 300_000;
export const POLL_BOSS_MS = 60_000;
export const STALE_THRESHOLD_SEC = 1800;
export const COLUMNS = ['open', 'doing', 'review_blocked', 'done'];
export const COLUMN_LABELS = { open: 'Mở', doing: 'Đang làm', review_blocked: 'Chờ QA / Duyệt', done: 'Hoàn tất' };
export const BUCKET_LABELS = { working: 'Đang làm', waiting: 'Chờ duyệt', error: 'ANDON', lounge: 'Nghỉ' };
export const BUCKET_COLORS = { working: '#34d399', waiting: '#fbbf24', error: '#f43f5e', lounge: '#94a3b8' };
export const ZONE_LABELS = { lobby: 'Đại sảnh', desks: 'Khu làm việc', qa: 'Góc QA', lounge: 'Khu nghỉ' };

const m = (agent_id, name, role, zone, color, initial, hairStyle, outfit, hair, skin, shirt, pants, extra = {}) => ({
  agent_id, name, role, zone, color, initial, hairStyle, outfit, hair, skin, shirt, pants,
  avatarPath: `assets/avatars/${agent_id}.webp`, ...extra,
});

export const MUSE_ROSTER = [
  m('muse-main', 'Chị Bẹp', 'Điều phối', 'lobby', '#f472b6', 'Bẹ', 'bun', 'cardigan', '#3b2418', '#f3c9a8', '#f9a8d4', '#4b3f72', { earwear: 'earrings', bottom: 'skirt' }),
  m('muse-1', 'Ú', 'Dev', 'desks', '#60a5fa', 'Ú', 'crop', 'hoodie', '#1f1b16', '#e9b98f', '#3b82f6', '#334155', { earwear: 'headphones' }),
  m('muse-2', 'Vịt Búp', 'Board Watcher', 'desks', '#facc15', 'V', 'twin buns', 'polo', '#6b3e1f', '#f6d3b3', '#fde047', '#1e3a8a'),
  m('muse-3', 'Búp', 'UI/3D', 'desks', '#a78bfa', 'Bú', 'bob', 'striped tee', '#2a1d3a', '#f1c7a1', '#c4b5fd', '#3f3f46'),
  m('muse-4', 'QA', 'QA Độc lập', 'qa', '#22d3ee', 'QA', 'side-part', 'vest', '#111827', '#d9a47c', '#e0f2fe', '#0f766e', { eyewear: 'square' }),
  m('muse-5', 'Lumi', 'Research/Build', 'desks', '#34d399', 'L', 'ponytail', 'jacket', '#b45309', '#f5d0b5', '#10b981', '#374151'),
  m('muse-6', 'Aria', 'Research/Build', 'desks', '#fb923c', 'A', 'curls', 'tunic', '#4a2c2a', '#c68e6a', '#fdba74', '#7c2d12', { eyewear: 'round' }),
];

export const ROSTER_BY_ID = Object.fromEntries(MUSE_ROSTER.map((a) => [a.agent_id, a]));
