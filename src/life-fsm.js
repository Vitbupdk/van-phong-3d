// §3b Office-Life Autonomous Behavior FSM & collision-free aisle waypoint router (pure JS, unit-testable).
export const rot2 = (x, z, ry, lx, lz) => [
  x + lx * Math.cos(ry) + lz * Math.sin(ry),
  z - lx * Math.sin(ry) + lz * Math.cos(ry),
];

// Sub-mm matched to scripts/blender/bake_m1_office.py (12.4m x 8.8m slab)
export const M1_DESKS = {
  Bep:      [-1.65,  2.05,  0.10, -0.62],
  U:        [-1.95, -2.55,  0.00, -0.60],
  Vit:      [-0.05, -2.55,  0.00, -0.60],
  Bup:      [ 1.85, -2.55,  0.00, -0.60],
  Lumi:     [-1.45, -0.45,  0.00, -0.60],
  Aria:     [ 0.55, -0.45,  0.00, -0.60],
  QA:       [ 4.82, -2.72, -0.68, -0.60],
  AntiHome: [ 2.85, -0.25, -0.14, -0.62],
  AntiWork: [-4.90, -0.35,  0.18, -0.60],
  Mate20X:  [ 4.78,  0.38, -1.28, -0.58],
};

export const LIFE_SLOTS = {
  pantry_a:   { pos: [-5.16, -3.12,  1.38], action: 'chat',     sit: false, seatY: 0.44, sub: '☕ Tán dóc pantry' },
  pantry_b:   { pos: [-4.24, -3.10, -1.42], action: 'chat',     sit: false, seatY: 0.44, sub: '☕ Uống nước · nghỉ' },
  pingpong_a: { pos: [ 4.88,  1.92,  0.00], action: 'pingpong', sit: false, seatY: 0.44, sub: '🏓 Đánh bóng bàn' },
  pingpong_b: { pos: [ 4.88,  4.02,  Math.PI], action: 'pingpong', sit: false, seatY: 0.44, sub: '🏓 Đánh bóng bàn' },
  sofa_l:     { pos: [ 1.76,  2.54,  0.00], action: 'game',     sit: true,  seatY: 0.40, sub: '🎮 Chơi game · sofa' },
  sofa_r:     { pos: [ 2.64,  2.54,  0.00], action: 'game',     sit: true,  seatY: 0.40, sub: '♟ Đánh cờ · nghỉ' },
  yoga:       { pos: [-2.18,  3.64,  0.22], action: 'stretch',  sit: false, seatY: 0.44, sub: '🧘 Yoga · giãn cơ' },
  bike:       { pos: [-3.12,  3.48,  0.00], action: 'stretch',  sit: true,  seatY: 0.66, sub: '🚴 Đạp xe thể dục' },
  balcony:    { pos: [-5.05,  3.02, -0.95], action: 'balcony',  sit: false, seatY: 0.44, sub: '🌆 Ngắm ban công' },
  bookshelf:  { pos: [-3.12, -3.32,  Math.PI], action: 'read',  sit: false, seatY: 0.44, sub: '📚 Đọc sách kệ gỗ' },
  pet_cat:    { pos: [-4.30,  0.92, -1.55], action: 'chat',     sit: false, seatY: 0.44, sub: '🐱 Vuốt mèo Miu' },
};
export const IDLE_SLOT_KEYS = Object.keys(LIFE_SLOTS);

export const SPECIAL_SPOTS = {
  nap_bed:    { pos: [ 0.18,  3.64,  Math.PI * 0.5], action: 'nap', sit: true, seatY: 0.37, sub: '💤 Ngủ trưa hồi quota' },
  notice:     { pos: [ 1.68, -3.52,  0.00], action: 'waiting',   sit: false, seatY: 0.44, sub: '✋ Chờ anh duyệt' },
  qa_patrol:  { pos: [ 4.18, -2.42, -0.78], action: 'reviewing', sit: false, seatY: 0.44, sub: '🔍 Kiểm tra QA' },
  highfive_a: { pos: [-0.45,  0.66,  1.57], action: 'highfive',  sit: false, seatY: 0.44, sub: '★ Đập tay QA ĐẠT!' },
  highfive_b: { pos: [ 0.17,  0.88, -1.57], action: 'highfive',  sit: false, seatY: 0.44, sub: '★ T-12 QA ĐẠT!' },
  qafail_qa:  { pos: [-1.14, -3.08, -1.22], action: 'explain',   sit: false, seatY: 0.44, sub: '⚠ Trao đổi QA FAIL' },
};

// Connected collision-free aisle graph around desks & QA glass doorway (x=3.36, z=-2.1)
const WAYS = [
  [-3.45, -1.65], // 0 pantry/west junction
  [-0.95, -1.65], // 1 north aisle left
  [ 1.75, -1.65], // 2 north aisle right
  [ 3.05, -2.05], // 3 outside QA glass doorway
  [ 4.05, -2.05], // 4 inside QA glass doorway
  [-3.45,  0.72], // 5 mid-west sunlit promenade
  [-0.55,  0.72], // 6 central promenade
  [ 1.85,  0.98], // 7 mid-east promenade
  [ 3.72,  0.98], // 8 server / pingpong gateway
  [-3.55,  2.85], // 9 balcony / fitness entrance
  [ 0.45,  2.65], // 10 nap / sofa junction
  [ 3.75,  2.75], // 11 lounge / pingpong aisle
];
const EDGES = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[2,7],[5,9],[6,10],[7,10],[8,11],[10,11],[9,10],[1,6],
];
const ADJ = WAYS.map(() => []);
for (const [a, b] of EDGES) { ADJ[a].push(b); ADJ[b].push(a); }

const nearestWay = (x, z) => {
  let bi = 0; let bd = 1e9;
  for (let i = 0; i < WAYS.length; i++) {
    const d = (WAYS[i][0] - x) ** 2 + (WAYS[i][1] - z) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
};

/** Returns a short collision-free list of [x, z] waypoints from (sx, sz) to (gx, gz). */
export function buildWalkPath(sx, sz, gx, gz) {
  if (Math.hypot(gx - sx, gz - sz) < 1.55) return [[gx, gz]];
  const start = nearestWay(sx, sz);
  const end = nearestWay(gx, gz);
  const prev = new Int8Array(WAYS.length).fill(-1);
  const q = [start]; prev[start] = start;
  while (q.length) {
    const u = q.shift();
    if (u === end) break;
    for (const v of ADJ[u]) if (prev[v] === -1) { prev[v] = u; q.push(v); }
  }
  const chain = [];
  if (prev[end] !== -1) {
    let cur = end;
    while (cur !== start) { chain.push(WAYS[cur]); cur = prev[cur]; }
    chain.push(WAYS[start]);
    chain.reverse();
  }
  const out = chain.filter(([wx, wz]) => Math.hypot(wx - sx, wz - sz) > 0.45 && Math.hypot(wx - gx, wz - gz) > 0.45);
  out.push([gx, gz]);
  return out;
}

export function deskHome(id) {
  const [dx, dz, dry, cd] = M1_DESKS[id] || [0, 0, 0, -0.6];
  const [sx, sz] = rot2(dx, dz, dry, 0, cd);
  return [sx, sz, dry];
}

export const LIFE_EVENTS = [
  { id: 'auto',     label: '✨ Đời sống 3b (Tự động)' },
  { id: 'chat',     label: '🏓 Giải trí & Pantry (§3b)' },
  { id: 'highfive', label: '★ QA ĐẠT · Đập tay!' },
  { id: 'standup',  label: '📋 Họp đứng 8h bảng trắng' },
  { id: 'qafail',   label: '⚠ QA FAIL · Trao đổi' },
];

/** Autonomous §3b idle activity FSM: never overlaps slots, never repeats immediately. */
export function createLifeFsm(agentIds, { minHoldSec = 14, maxHoldSec = 26, rng = Math.random } = {}) {
  const curSlot = new Map();
  const lastSlot = new Map();
  const holdLeft = new Map();

  function release(id) {
    const s = curSlot.get(id);
    if (s) { lastSlot.set(id, s); curSlot.delete(id); }
    holdLeft.delete(id);
  }

  function assignIdle(id, preferred = null) {
    const taken = new Set(curSlot.values());
    const prev = lastSlot.get(id);
    let pick = preferred && LIFE_SLOTS[preferred] && !taken.has(preferred) ? preferred : null;
    if (!pick) {
      let pool = IDLE_SLOT_KEYS.filter((k) => !taken.has(k) && k !== prev);
      if (!pool.length) pool = IDLE_SLOT_KEYS.filter((k) => !taken.has(k));
      if (!pool.length) return null;
      pick = pool[Math.floor(rng() * pool.length)];
    }
    if (curSlot.has(id)) lastSlot.set(id, curSlot.get(id));
    curSlot.set(id, pick);
    holdLeft.set(id, minHoldSec + rng() * (maxHoldSec - minHoldSec));
    return pick;
  }

  function step(dt, idleIds) {
    const idleSet = new Set(idleIds);
    const changed = [];
    for (const id of [...curSlot.keys()]) if (!idleSet.has(id)) release(id);
    for (const id of idleIds) {
      const rem = (holdLeft.get(id) ?? 0) - dt;
      if (!curSlot.has(id) || rem <= 0) {
        const prev = curSlot.get(id);
        curSlot.delete(id);
        if (prev) lastSlot.set(id, prev);
        const nxt = assignIdle(id);
        if (nxt) changed.push([id, nxt]);
      } else {
        holdLeft.set(id, rem);
      }
    }
    return changed;
  }

  const getSlot = (id) => { const k = curSlot.get(id); return k ? { key: k, ...LIFE_SLOTS[k] } : null; };
  const reset = () => { curSlot.clear(); lastSlot.clear(); holdLeft.clear(); };
  void agentIds;
  return { assignIdle, release, step, getSlot, reset };
}
