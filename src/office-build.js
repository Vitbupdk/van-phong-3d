// Vibrant 9-zone sunlit & starlit studio office — batched static architecture + Poly Haven CC0 PBR & GLBs.
import * as THREE from 'three';
import { ROSTER_BY_ID, STATE_COLORS } from './constants.js';
import { mergeBoxGeometries } from './geometry-batch.js';
import { formatAge } from './perf-hud.js';

export const DESKS = {
  Bep:      [-0.2,  1.2,  0.0],   // 1: Bàn điều phối trung tâm
  U:        [-2.05, -4.5, 0.0],   // 2: Dãy bàn làm việc (hàng sau — khít đẹp cho góc cận 3 nhân vật!)
  Vit:      [ 0.0,  -4.5, 0.0],
  Bup:      [ 2.05, -4.5, 0.0],
  Lumi:     [-1.4,  -1.9, 0.0],   // 2: Dãy bàn làm việc (hàng trước)
  Aria:     [ 1.35, -1.9, 0.0],
  QA:       [ 7.5,  -4.4, -0.2],  // 3: Phòng kiểm tra QA (vách kính)
  AntiHome: [-7.8,  -4.4,  0.2],  // 4: Phòng kỹ sư (3 màn hình)
  AntiWork: [ 7.6,   0.9, -0.26], // 5: Bàn làm từ xa + cửa sổ thành phố
  Mate20X:  [-7.8,   0.9,  0.22], // 6: Phòng máy (tủ server + giá sạc)
};

export const LOUNGE_SLOTS = [
  [ 0.12, 4.74,  0.08, 'sofa',  0.42],
  [ 0.88, 4.74, -0.04, 'sofa',  0.42],
  [ 1.62, 4.74, -0.14, 'sofa',  0.42],
  [ 3.5, 5.18, -1.25, 'sofa',  0.42],
  [ 6.3, 5.15,  0.42, 'stand', 0],
  [ 7.5, 5.42, -0.35, 'stand', 0],
  [ 8.6, 5.05, -0.80, 'stand', 0],
  [-1.9, 5.30,  0.70, 'stand', 0],
];

export const rot2 = (x, z, ry, lx, lz) => [
  x + lx * Math.cos(ry) + lz * Math.sin(ry),
  z - lx * Math.sin(ry) + lz * Math.cos(ry),
];

export function makeContactShadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(15,23,42,0.72)'); gr.addColorStop(0.55, 'rgba(15,23,42,0.28)'); gr.addColorStop(1, 'rgba(15,23,42,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const tiled = (tl, p, rx, ry, srgb) => {
  const t = tl.load(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 2;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

function makeZoneSign(text, col) {
  const c = document.createElement('canvas'); c.width = 360; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(15,23,42,0.82)'; g.beginPath(); g.roundRect(6, 6, 348, 52, 18); g.fill();
  g.strokeStyle = col; g.lineWidth = 3; g.stroke();
  g.fillStyle = col; g.beginPath(); g.arc(32, 32, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f8fafc'; g.font = '700 22px system-ui,sans-serif'; g.textBaseline = 'middle';
  g.fillText(text, 50, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.36), m);
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, t, m };
}

function makeCitySky() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const blds = [[10,160,44,160],[58,118,48,202],[112,146,38,174],[156,84,56,236],[218,130,44,190],[268,70,54,250],[328,114,44,206],[378,96,54,224],[438,142,36,178],[478,124,34,196]];
  const draw = (night) => {
    const gr = g.createLinearGradient(0, 0, 0, 320);
    if (night) { gr.addColorStop(0, '#070b22'); gr.addColorStop(0.55, '#191f4d'); gr.addColorStop(1, '#4c1d59'); }
    else { gr.addColorStop(0, '#0284c7'); gr.addColorStop(0.5, '#7dd3fc'); gr.addColorStop(1, '#fde68a'); }
    g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
    if (night) {
      g.fillStyle = '#fef08a'; g.beginPath(); g.arc(418, 56, 19, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0c1236'; g.beginPath(); g.arc(426, 51, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (let i = 0; i < 40; i++) g.fillRect((i * 73) % 502, (i * 37) % 120, 2, 2);
    } else {
      const sg = g.createRadialGradient(410, 62, 8, 410, 62, 80);
      sg.addColorStop(0, 'rgba(255,252,220,.98)'); sg.addColorStop(1, 'rgba(255,236,160,0)');
      g.fillStyle = sg; g.fillRect(320, 0, 192, 150);
      g.fillStyle = 'rgba(255,255,255,.86)';
      for (const [cx, cy, s] of [[95, 62, 22], [235, 48, 26], [335, 86, 18]]) {
        g.beginPath(); g.arc(cx, cy, s, 0, Math.PI * 2); g.arc(cx + s * 0.9, cy - 3, s * 0.8, 0, Math.PI * 2); g.arc(cx - s * 0.8, cy + 4, s * 0.68, 0, Math.PI * 2); g.fill();
      }
    }
    blds.forEach(([x, y, w, h], bi) => {
      g.fillStyle = night ? (bi % 2 ? '#0e142f' : '#172047') : (bi % 2 ? '#4d7aa8' : '#6594c2');
      g.fillRect(x, y, w, h);
      for (let r = 0; r < Math.floor((h - 14) / 14); r++) {
        for (let cl = 0; cl < Math.floor((w - 10) / 10); cl++) {
          if ((bi * 13 + r * 7 + cl * 11) % 5 === 0) continue;
          g.fillStyle = night ? ((r + cl + bi) % 4 === 0 ? '#67e8f9' : (r + bi) % 5 === 0 ? '#f472b6' : '#fde047') : 'rgba(248,250,252,.65)';
          g.fillRect(x + 6 + cl * 10, y + 8 + r * 14, 5, 8);
        }
      }
    });
    tex.needsUpdate = true;
  };
  draw(false);
  return { tex, draw };
}

function makeArtTex(i) {
  const c = document.createElement('canvas'); c.width = 160; c.height = 210;
  const g = c.getContext('2d');
  if (i === 0) {
    const gr = g.createLinearGradient(0, 0, 160, 210);
    gr.addColorStop(0, '#fbbf24'); gr.addColorStop(0.5, '#f43f5e'); gr.addColorStop(1, '#6366f1');
    g.fillStyle = gr; g.fillRect(0, 0, 160, 210);
    g.fillStyle = '#fffbeb'; g.beginPath(); g.arc(80, 82, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1e1b4b'; g.beginPath(); g.moveTo(0, 155); g.quadraticCurveTo(80, 108, 160, 162); g.lineTo(160, 210); g.lineTo(0, 210); g.fill();
  } else if (i === 1) {
    g.fillStyle = '#d1fae5'; g.fillRect(0, 0, 160, 210);
    g.fillStyle = '#059669'; g.beginPath(); g.ellipse(80, 108, 44, 64, -0.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f59e0b'; g.beginPath(); g.arc(118, 52, 16, 0, Math.PI * 2); g.fill();
  } else {
    g.fillStyle = '#fce7f3'; g.fillRect(0, 0, 160, 210);
    g.fillStyle = '#ec4899'; g.beginPath(); g.arc(54, 78, 38, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0ea5e9'; g.beginPath(); g.arc(106, 126, 40, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#facc15'; g.fillRect(30, 162, 100, 14);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeScreenTex(accent, title) {
  const c = document.createElement('canvas'); c.width = 224; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0b1224'; g.fillRect(0, 0, 224, 128);
  g.fillStyle = '#1e293b'; g.fillRect(0, 0, 224, 20);
  g.fillStyle = accent; g.fillRect(8, 6, 30, 8);
  g.fillStyle = '#e2e8f0'; g.font = 'bold 10px ui-monospace,monospace'; g.fillText(title, 46, 14);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 3 === 0 ? accent : i % 2 ? '#cbd5e1' : '#64748b'; g.fillRect(10, 30 + i * 14, 54 + ((i * 41) % 92), 7); }
  for (let b = 0; b < 4; b++) { const bh = 18 + ((b * 17) % 48); g.fillStyle = b === 2 ? accent : '#38bdf8'; g.fillRect(168 + b * 11, 108 - bh, 7, bh); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildOfficeEnvironment(scene, gltfLoader, shadowTex) {
  const group = new THREE.Group();
  scene.add(group);
  const disp = [];
  const keep = (x) => (disp.push(x), x);
  const tl = new THREE.TextureLoader();

  // Batched static vertex-colored boxes -> ONE draw call for walls, slats, frames, rugs, legs, racks!
  const B = [];
  const sb = (x, y, z, w, h, d, color, ry = 0) => B.push({ x, y, z, w, h, d, color, ry });

  // Warm Poly Haven herringbone wood parquet floor
  const floorMap = keep(tiled(tl, './assets/textures/wood_albedo.webp', 8, 5.5, true));
  const floorRough = keep(tiled(tl, './assets/textures/wood_rough.webp', 8, 5.5, false));
  const oakMap = keep(tiled(tl, './assets/textures/oak_albedo.webp', 2, 1, true));
  const oakRough = keep(tiled(tl, './assets/textures/oak_rough.webp', 2, 1, false));

  const mFloor = keep(new THREE.MeshStandardMaterial({ map: floorMap, roughnessMap: floorRough, color: 0xe6be8a, roughness: 0.58, metalness: 0.02 }));
  const floorMesh = new THREE.Mesh(keep(new THREE.BoxGeometry(22.4, 0.22, 15.2)), mFloor);
  floorMesh.position.set(0, -0.11, 0); floorMesh.receiveShadow = true; group.add(floorMesh);
  sb(0, -0.34, 0, 22.9, 0.36, 15.7, '#261f1a'); // walnut plinth

  // Vibrant jewel-pastel designer zone rugs (pop in day, warm & cozy at night — never washed white!)
  const rug = (w, d, col, edge, x, z) => { sb(x, 0.006, z, w + 0.16, 0.012, d + 0.16, edge); sb(x, 0.009, z, w, 0.014, d, col); };
  rug(4.6, 3.2, '#f2b8cf', '#e17aa3', -0.2,  1.05); // 1: Coord blush rose
  rug(7.6, 5.8, '#b4cff0', '#7ca7de',  0.0, -3.40); // 2: Makers sky blue
  rug(4.8, 5.4, '#9be0e6', '#46b8c4',  7.6, -4.40); // 3: QA glass room aqua
  rug(5.0, 5.4, '#c0c2f2', '#818cf8', -7.8, -4.40); // 4: Engineer room indigo-mist
  rug(4.6, 3.7, '#a8d8f7', '#5aaee8',  7.6,  0.90); // 5: Remote azure
  rug(4.8, 4.0, '#aebdcb', '#64748b', -7.8,  0.90); // 6: Server slate
  rug(5.6, 3.3, '#f2d99b', '#d9a74a',  1.2,  5.00); // 8: Lounge warm honey
  rug(4.5, 3.3, '#a7e3c5', '#4bb886',  7.6,  5.00); // 9: Coffee bar sage

  // Warm architectural plaster walls (rich sand-cream, never sterile white!)
  const WH = 3.55;
  sb(0, WH / 2, -7.62, 22.6, WH, 0.26, '#d9cbb8');
  sb(-11.22, WH / 2, 0, 0.26, WH, 15.4, '#d1c2ad');
  sb(11.18, 0.34, 0.6, 0.24, 0.68, 5.8, '#d9cbb8'); // right parapet under AntiWork city window
  sb(0, 0.08, -7.47, 22.4, 0.16, 0.05, '#a87645');
  sb(-11.07, 0.08, 0, 0.05, 0.16, 15.2, '#a87645');
  for (const x of [-5.2, 5.15]) sb(x, WH - 0.12, -6.5, 0.18, 0.18, 2.2, '#9c6b3d'); // beams clear of center sign!
  // Acoustic warm oak wall slats
  for (let i = 0; i < 15; i++) sb(-4.6 + i * 0.19, 1.55, -7.45, 0.08, 2.8, 0.06, '#b8824c');
  for (let i = 0; i < 12; i++) sb(2.45 + i * 0.19, 1.55, -7.45, 0.08, 2.8, 0.06, '#b8824c');
  for (let i = 0; i < 10; i++) sb(-11.04, 1.45, -1.6 + i * 0.21, 0.06, 2.5, 0.08, '#b8824c');
  // Engineer room timber divider
  for (let i = 0; i < 9; i++) sb(-5.2, 0.78, -6.9 + i * 0.42, 0.08, 1.55, 0.08, '#a87645');
  sb(-5.2, 1.58, -5.2, 0.14, 0.08, 3.8, '#a87645');

  // Shared non-batched PBR materials
  const mDeskTop = keep(new THREE.MeshStandardMaterial({ map: oakMap, roughnessMap: oakRough, color: 0xedd0ab, roughness: 0.44 }));
  const mCoordTop = keep(new THREE.MeshStandardMaterial({ color: 0xfff5f8, roughness: 0.36 }));
  const mBrass = keep(new THREE.MeshStandardMaterial({ color: 0xe6b856, roughness: 0.28, metalness: 0.82 }));
  const mGlass = keep(new THREE.MeshStandardMaterial({ color: 0xbef2ff, roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.24, depthWrite: false }));
  const mFrost = keep(new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.45, transparent: true, opacity: 0.42, depthWrite: false }));
  const mBulb = keep(new THREE.MeshBasicMaterial({ color: 0xffe4a3, toneMapped: false }));
  const qaLedMat = keep(new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 1.6, toneMapped: false }));

  // Panoramic sunlit/starlit windows
  const city = makeCitySky(); keep(city.tex);
  const mSky = keep(new THREE.MeshBasicMaterial({ map: city.tex, toneMapped: false }));
  const addWin = (w, h, x, y, z, ry) => {
    const p = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), mSky);
    p.position.set(x, y, z); p.rotation.y = ry; group.add(p);
    const f = (lx, ly, fw, fh, fd) => { const [px, pz] = rot2(x, z, ry, lx, 0.03); sb(px, y + ly, pz, fw, fh, fd, '#1f2937', ry); };
    f(0, h / 2, w + 0.14, 0.09, 0.1); f(0, -h / 2, w + 0.14, 0.11, 0.14);
    f(-w / 2, 0, 0.09, h, 0.1); f(w / 2, 0, 0.09, h, 0.1); f(0, 0, 0.05, h, 0.08);
    if (w > 3.5) { f(-w / 4, 0, 0.05, h, 0.08); f(w / 4, 0, 0.05, h, 0.08); }
  };
  addWin(3.8, 2.05, -0.05, 1.94, -7.47, 0);
  addWin(2.8, 1.85, -8.1, 1.98, -7.47, 0);
  addWin(5.0, 2.35, 11.04, 1.86, 0.6, -Math.PI / 2); // AntiWork city panoramic window

  // Gallery wall art
  [-4.8, -3.5, 4.9].forEach((z, i) => {
    sb(-11.05, 2.05, z, 0.05, 1.04, 0.8, '#d4a64a');
    const at = keep(makeArtTex(i));
    const p = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.7, 0.92)), keep(new THREE.MeshStandardMaterial({ map: at, roughness: 0.5 })));
    p.position.set(-11.01, 2.05, z); p.rotation.y = Math.PI / 2; group.add(p);
  });

  // Glowing Studio Brand Sign on back wall (100% clear of beams!)
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 88;
  const bg = bc.getContext('2d');
  bg.fillStyle = '#0f172a'; bg.beginPath(); bg.roundRect(6, 6, 500, 76, 22); bg.fill();
  bg.strokeStyle = '#fbbf24'; bg.lineWidth = 4; bg.stroke();
  bg.fillStyle = '#fef3c7'; bg.font = '800 34px system-ui,sans-serif'; bg.textAlign = 'center'; bg.textBaseline = 'middle';
  bg.fillText('✦  MUSE NEXT · STUDIO 3D  ✦', 256, 45);
  const btex = keep(new THREE.CanvasTexture(bc)); btex.colorSpace = THREE.SRGBColorSpace;
  const brand = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.45, 0.6)), keep(new THREE.MeshBasicMaterial({ map: btex, toneMapped: false })));
  brand.position.set(-0.05, 3.22, -7.44); group.add(brand);

  // 9 floor zone badges
  for (const [txt, col, x, z] of [
    ['1 · Bàn điều phối', '#f472b6', -0.2, 2.46], ['2 · Dãy bàn làm việc', '#60a5fa', 0.0, -0.72],
    ['3 · Phòng QA (kính)', '#22d3ee', 7.6, -1.85], ['4 · Phòng kỹ sư', '#818cf8', -7.8, -1.85],
    ['5 · Làm từ xa', '#38bdf8', 7.6, 2.52], ['6 · Phòng máy', '#2dd4bf', -7.8, 2.72],
    ['7 · Bảng thông báo', '#f43f5e', -8.0, 6.72], ['8 · Khu sofa nghỉ', '#f59e0b', 1.2, 6.50],
    ['9 · Quầy cà phê', '#34d399', 7.6, 6.50],
  ]) {
    const s = makeZoneSign(txt, col); keep(s.t); keep(s.m); s.mesh.position.set(x, 0.024, z); group.add(s.mesh);
  }

  // Zone 3: Glass QA Room walls + frosted privacy band + green/red LED bar
  const addGlass = (w, h, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const p = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, 0.04)), mGlass); p.position.y = h / 2; g.add(p);
    const fr = new THREE.Mesh(keep(new THREE.BoxGeometry(w, 0.3, 0.045)), mFrost); fr.position.y = 1.02; g.add(fr);
    const led = new THREE.Mesh(keep(new THREE.BoxGeometry(w - 0.08, 0.06, 0.07)), qaLedMat); led.position.y = h + 0.05; g.add(led);
    group.add(g);
    const lb = (lx, ly, fw, fh, fd) => { const [px, pz] = rot2(x, z, ry, lx, 0); sb(px, ly, pz, fw, fh, fd, '#64748b', ry); };
    lb(0, 0.03, w + 0.06, 0.06, 0.08); lb(0, h, w + 0.06, 0.06, 0.08);
    lb(-w / 2, h / 2, 0.06, h, 0.08); lb(w / 2, h / 2, 0.06, h, 0.08);
  };
  addGlass(5.1, 2.35, 5.15, -4.85, Math.PI / 2);
  addGlass(3.2, 2.35, 9.1, -2.3, 0);
  const qaBeacon = new THREE.Mesh(keep(new THREE.SphereGeometry(0.16, 12, 10)), qaLedMat);
  qaBeacon.position.set(5.15, 2.62, -2.32); group.add(qaBeacon);

  // Build 10 sleek workstations (all metal frames/legs/chairs/keyboards merged into `B`!)
  const deskRefs = {};
  const addShadow = (x, z, sx, sz, op = 0.28) => {
    if (!shadowTex) return;
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(sx, sz)), keep(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: op, depthWrite: false })));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.017, z); group.add(m);
  };

  for (const [id, [x, z, ry]] of Object.entries(DESKS)) {
    const accent = ROSTER_BY_ID[id].color;
    const isC = id === 'Bep'; const isE = id === 'AntiHome'; const isQ = id === 'QA'; const isR = id === 'AntiWork';
    const w = isC ? 2.55 : isE ? 2.35 : isQ ? 1.98 : 1.56;
    const d = isC ? 0.92 : 0.78;
    const lb = (lx, ly, lz, bw, bh, bd, col, lry = 0) => { const [px, pz] = rot2(x, z, ry, lx, lz); sb(px, ly, pz, bw, bh, bd, col, ry + lry); };

    addShadow(x, z - 0.15, w + 0.7, d + 1.2, 0.26);
    const top = new THREE.Mesh(keep(new THREE.BoxGeometry(w, 0.055, d)), isC ? mCoordTop : mDeskTop);
    top.position.set(x, 0.73, z); top.rotation.y = ry; top.castShadow = top.receiveShadow = true; group.add(top);
    lb(0, 0.698, 0, w + 0.02, 0.018, d + 0.02, isC ? '#e6b856' : accent);
    if (isC) lb(0, 0.36, d / 2 - 0.04, w - 0.14, 0.62, 0.05, '#f472b6');
    for (const s of [-1, 1]) {
      for (const fz of [-d / 2 + 0.11, d / 2 - 0.11]) lb(s * (w / 2 - 0.12), 0.355, fz, 0.045, 0.71, 0.045, '#27303f');
      lb(s * (w / 2 - 0.12), 0.16, 0, 0.035, 0.035, d - 0.22, '#27303f');
    }
    // Keyboard, mouse, desk mat, mug (all in static batch!)
    lb(0, 0.76, -0.11, 0.62, 0.008, 0.26, '#334155');
    lb(-0.05, 0.77, -0.12, 0.34, 0.015, 0.11, '#f1f5f9');
    lb(0.21, 0.77, -0.12, 0.06, 0.018, 0.09, '#f1f5f9');
    lb(-w / 2 + 0.22, 0.80, -0.04, 0.075, 0.085, 0.075, accent);

    // Ergonomic chair in static batch!
    const cc = isC ? '#ec4899' : '#3b485e';
    lb(0, 0.44, -0.64, 0.48, 0.075, 0.46, cc);
    lb(0, 0.75, -0.87, 0.44, 0.46, 0.06, cc);
    lb(0, 0.23, -0.64, 0.055, 0.36, 0.055, '#94a3b8');
    lb(0, 0.045, -0.64, 0.48, 0.032, 0.05, '#1f2937');
    lb(0, 0.045, -0.64, 0.05, 0.032, 0.48, '#1f2937');

    // Monitors (shifted low/off-center so faces are 100% visible!)
    const dg = new THREE.Group(); dg.position.set(x, 0, z); dg.rotation.y = ry; group.add(dg);
    const scrTex = keep(makeScreenTex(accent, id));
    const scrMat = keep(new THREE.MeshStandardMaterial({ map: scrTex, emissiveMap: scrTex, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.2 }));
    const addMon = (mw, mh, lx, ly, lz, lry) => {
      lb(lx, ly, lz, mw, mh, 0.028, '#1e293b', lry);
      lb(lx, 0.75 + (ly - 0.75) / 2, lz, 0.036, ly - 0.75, 0.034, '#94a3b8', lry);
      lb(lx, 0.76, lz, 0.17, 0.012, 0.13, '#94a3b8', lry);
      const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(mw - 0.04, mh - 0.04)), scrMat);
      face.position.set(lx - Math.sin(lry) * 0.016, ly, lz - Math.cos(lry) * 0.016); face.rotation.y = lry + Math.PI; dg.add(face);
      const bar = new THREE.Mesh(keep(new THREE.PlaneGeometry(mw * 0.62, 0.025)), keep(new THREE.MeshBasicMaterial({ color: accent, toneMapped: false })));
      bar.position.set(lx + Math.sin(lry) * 0.016, ly, lz + Math.cos(lry) * 0.016); bar.rotation.y = lry; dg.add(bar);
    };
    if (isE) { addMon(0.58, 0.32, -0.7, 0.96, 0.16, -0.4); addMon(0.64, 0.32, 0, 0.92, 0.26, 0); addMon(0.58, 0.32, 0.7, 0.96, 0.16, 0.4); }
    else if (isQ) { addMon(0.55, 0.32, -0.44, 0.94, 0.21, -0.25); addMon(0.55, 0.32, 0.44, 0.94, 0.21, 0.25); }
    else if (isC) { addMon(0.52, 0.29, -0.66, 0.91, 0.21, -0.34); addMon(0.52, 0.29, 0.66, 0.91, 0.21, 0.34); }
    else if (isR) {
      lb(-0.05, 0.766, 0.04, 0.42, 0.016, 0.28, '#94a3b8');
      lb(-0.05, 0.87, 0.18, 0.42, 0.24, 0.014, '#64748b');
      const ls = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.38, 0.21)), scrMat);
      ls.position.set(-0.05, 0.87, 0.17); ls.rotation.y = Math.PI; dg.add(ls);
    } else {
      addMon(0.54, 0.30, 0.42, 0.91, 0.20, 0.34); // right corner low monitor keeps face wide open!
    }

    // Pulsing inbox tray (queued state)
    const inboxMat = keep(new THREE.MeshBasicMaterial({ color: 0x3b82f6, toneMapped: false }));
    const inbox = new THREE.Mesh(keep(new THREE.BoxGeometry(0.22, 0.065, 0.16)), inboxMat);
    inbox.position.set(-w / 2 + 0.28, 0.79, 0.16); inbox.visible = false; dg.add(inbox);

    // Desk lamp (stem & shade batched, glowing bulb dynamic!)
    lb(-w / 2 + 0.16, 0.89, 0.22, 0.02, 0.28, 0.02, '#d4a64a');
    lb(-w / 2 + 0.16, 1.05, 0.22, 0.14, 0.09, 0.14, accent);
    const lampMat = keep(new THREE.MeshBasicMaterial({ color: 0xffe4a3, toneMapped: false }));
    const bulb = new THREE.Mesh(keep(new THREE.SphereGeometry(0.036, 8, 6)), lampMat);
    bulb.position.set(-w / 2 + 0.16, 0.99, 0.22); dg.add(bulb);
    deskRefs[id] = { scrMat, inbox, inboxMat, lampMat, bulb };
  }

  // Zone 1: Live planning whiteboard
  const wbCan = document.createElement('canvas'); wbCan.width = 512; wbCan.height = 288;
  const wbCtx = wbCan.getContext('2d');
  const wbTex = keep(new THREE.CanvasTexture(wbCan)); wbTex.colorSpace = THREE.SRGBColorSpace;
  const wbRy = -0.48; const wbX = 2.45; const wbZ = 1.15;
  for (const lx of [-0.98, 0.98]) {
    const [px, pz] = rot2(wbX, wbZ, wbRy, lx, 0);
    sb(px, 0.96, pz, 0.045, 1.92, 0.045, '#1f2937', wbRy);
    sb(px, 0.02, pz, 0.06, 0.04, 0.46, '#1f2937', wbRy);
  }
  sb(wbX, 1.42, wbZ, 2.06, 1.18, 0.06, '#64748b', wbRy);
  const wbFace = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.96, 1.08)), keep(new THREE.MeshBasicMaterial({ map: wbTex, toneMapped: false })));
  const [wfx, wfz] = rot2(wbX, wbZ, wbRy, 0, 0.035);
  wbFace.position.set(wfx, 1.42, wfz); wbFace.rotation.y = wbRy; group.add(wbFace);

  // Zone 6: Server room (2 racks + Mate 20X charging stand + heartbeat bulbs)
  for (let ri = 0; ri < 2; ri++) {
    const rz = -0.35 + ri * 1.45;
    sb(-10.35, 1.125, rz, 0.88, 2.25, 1.04, '#1e293b');
    for (let u = 0; u < 6; u++) {
      sb(-9.93, 0.35 + u * 0.30, rz, 0.04, 0.13, 0.82, '#0f172a');
      sb(-9.90, 0.36 + u * 0.30, rz - 0.18, 0.02, 0.03, 0.28, ri === 0 ? '#38bdf8' : '#2dd4bf');
    }
  }
  sb(-9.25, 0.425, 2.25, 0.54, 0.85, 0.54, '#e2e8f0');
  sb(-9.25, 0.87, 2.25, 0.22, 0.04, 0.2, '#64748b');
  sb(-9.25, 1.02, 2.25, 0.14, 0.26, 0.024, '#0f172a', 0.35);
  sb(-9.24, 1.02, 2.265, 0.11, 0.21, 0.008, '#2dd4bf', 0.35);
  const pcMat = keep(new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false }));
  const m2Mat = keep(new THREE.MeshBasicMaterial({ color: 0x2dd4bf, toneMapped: false }));
  const bGeo = keep(new THREE.SphereGeometry(0.11, 10, 8));
  const pcB = new THREE.Mesh(bGeo, pcMat); pcB.position.set(-10.35, 2.38, -0.35);
  const m2B = new THREE.Mesh(bGeo, m2Mat); m2B.position.set(-10.35, 2.38, 1.1);
  group.add(pcB, m2B);

  // Zone 7: Entrance glass door + Live Noticeboard
  const door = new THREE.Mesh(keep(new THREE.BoxGeometry(0.12, 2.55, 1.9)), mGlass);
  door.position.set(-11.02, 1.275, 5.2); group.add(door);
  sb(-11.02, 1.31, 4.24, 0.12, 2.62, 0.09, '#d4a64a');
  sb(-11.02, 1.31, 6.16, 0.12, 2.62, 0.09, '#d4a64a');
  sb(-11.02, 2.6, 5.2, 0.12, 0.09, 2.02, '#d4a64a');
  const nbCan = document.createElement('canvas'); nbCan.width = 512; nbCan.height = 288;
  const nbCtx = nbCan.getContext('2d');
  const nbTex = keep(new THREE.CanvasTexture(nbCan)); nbTex.colorSpace = THREE.SRGBColorSpace;
  const nbRy = 0.42; const nbX = -8.1; const nbZ = 5.1;
  for (const lx of [-0.95, 0.95]) { const [px, pz] = rot2(nbX, nbZ, nbRy, lx, 0); sb(px, 0.95, pz, 0.05, 1.9, 0.05, '#a87645', nbRy); }
  sb(nbX, 1.48, nbZ, 2.1, 1.24, 0.08, '#9c6b3d', nbRy);
  const nbFace = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.96, 1.1)), keep(new THREE.MeshBasicMaterial({ map: nbTex, toneMapped: false })));
  const [nfx, nfz] = rot2(nbX, nbZ, nbRy, 0, 0.046);
  nbFace.position.set(nfx, 1.48, nfz); nbFace.rotation.y = nbRy; group.add(nbFace);
  const alertMat = keep(new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false }));
  const alertB = new THREE.Mesh(bGeo, alertMat); alertB.position.set(nbX, 2.24, nbZ); group.add(alertB);

  // Zone 8: Lounge floor lamp & sofa contact shadow
  addShadow(0.8, 4.55, 3.4, 1.4, 0.34);
  addShadow(3.6, 5.15, 1.4, 1.4, 0.30);
  sb(-1.35, 0.88, 4.45, 0.04, 1.75, 0.04, '#d4a64a');
  sb(-1.35, 0.02, 4.45, 0.42, 0.04, 0.42, '#1f2937');
  const flShade = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.18, 0.27, 0.34, 14, 1, true)), keep(new THREE.MeshStandardMaterial({ color: 0xffecc2, emissive: 0xffb347, emissiveIntensity: 0.7, side: THREE.DoubleSide })));
  flShade.position.set(-1.35, 1.82, 4.45); group.add(flShade);

  // Zone 9: Vibrant Espresso & Coffee Bar
  addShadow(7.65, 3.9, 3.3, 1.4, 0.3);
  sb(7.65, 0.48, 3.85, 2.8, 0.96, 0.82, '#b07b47');
  sb(7.65, 0.99, 3.85, 2.96, 0.07, 0.96, '#f8fafc');
  sb(6.95, 1.25, 3.85, 0.56, 0.44, 0.40, '#dc2626'); // glossy red espresso machine
  sb(6.95, 1.05, 4.02, 0.44, 0.05, 0.24, '#cbd5e1');
  sb(7.85, 1.07, 3.85, 0.18, 0.09, 0.18, '#d97706'); // pastry
  ['#f472b6', '#facc15', '#34d399', '#38bdf8'].forEach((c, i) => sb(8.22 + i * 0.14, 1.07, 3.82, 0.075, 0.085, 0.075, c));
  for (const sx of [7.1, 8.2]) { sb(sx, 0.66, 4.78, 0.36, 0.055, 0.36, '#d9a875'); sb(sx, 0.32, 4.78, 0.04, 0.64, 0.04, '#d4a64a'); sb(sx, 0.015, 4.78, 0.32, 0.03, 0.32, '#1f2937'); }

  // Warm floating brass pendant lamps (7 lights)
  const shadeGeo = keep(new THREE.ConeGeometry(0.26, 0.17, 14, 1, true));
  mBrass.side = THREE.DoubleSide;
  const bulbGeo = keep(new THREE.SphereGeometry(0.065, 10, 8));
  for (const [px, pz] of [[-0.2, 1.2], [0.0, -3.4], [7.5, -4.4], [-7.8, -4.4], [7.6, 0.9], [1.1, 4.8], [7.6, 3.9]]) {
    sb(px, 3.22, pz, 0.016, 0.7, 0.016, '#1f2937');
    const sh = new THREE.Mesh(shadeGeo, mBrass); sh.position.set(px, 2.86, pz); group.add(sh);
    const bl = new THREE.Mesh(bulbGeo, mBulb); bl.position.set(px, 2.80, pz); group.add(bl);
  }

  // Merge ALL static boxes into ONE single high-speed draw call!
  const staticMat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 }));
  const staticMesh = new THREE.Mesh(keep(mergeBoxGeometries(B, THREE)), staticMat);
  staticMesh.castShadow = staticMesh.receiveShadow = true;
  group.add(staticMesh);

  // Poly Haven CC0 glTF lounge furniture & lush indoor potted plants
  const placeGlb = (file, list) => {
    gltfLoader.load(`./assets/models/props/${file}.glb`, (gltf) => {
      const proto = gltf.scene; proto.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(proto);
      const sz = new THREE.Vector3(); const ct = new THREE.Vector3();
      bx.getSize(sz); bx.getCenter(ct);
      const md = Math.max(sz.x, sz.y, sz.z, 0.01);
      for (const [x, y, z, ry, ts] of list) {
        const inst = proto.clone(true); const sc = ts / md;
        inst.scale.setScalar(sc);
        inst.position.set(x - ct.x * sc, y - bx.min.y * sc, z - ct.z * sc);
        inst.rotation.y = ry;
        inst.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        group.add(inst);
      }
    }, undefined, () => {});
  };
  placeGlb('sofa_03', [[0.8, 0, 4.30, 0, 2.95]]); // shifted back so idle chars sit flush on leather cushion!
  placeGlb('modern_arm_chair_01', [[3.72, 0, 5.20, -1.25, 1.08]]);
  placeGlb('modern_coffee_table_01', [[0.9, 0, 5.95, 0, 1.45]]);
  placeGlb('potted_plant_01', [[-10.0, 0, -6.4, 0.4, 1.5], [10.1, 0, -6.4, -0.8, 1.5]]);
  placeGlb('potted_plant_02', [[-4.5, 0, -6.5, 0.2, 1.3], [4.1, 0, -6.5, -0.5, 1.3], [9.9, 0, 4.2, 1.1, 1.35]]);
  placeGlb('potted_plant_04', [[-3.8, 0, 5.8, 0.3, 1.05], [4.7, 0, 2.2, -0.6, 0.95], [-5.2, 0, 2.2, 0.8, 0.95]]);
  placeGlb('desk_lamp_arm_01', [[8.15, 0.76, 1.1, -2.4, 0.5]]);

  function updateBoards(data, night) {
    const c = data?.counts || {}; const st = c.states || {};
    // Whiteboard (Zone 1)
    wbCtx.fillStyle = night ? '#1e293b' : '#fffdf9'; wbCtx.fillRect(0, 0, 512, 288);
    wbCtx.fillStyle = '#ec4899'; wbCtx.fillRect(0, 0, 512, 46);
    wbCtx.fillStyle = '#fff'; wbCtx.font = 'bold 23px system-ui,sans-serif';
    wbCtx.fillText('KẾ HOẠCH ĐỘI NEXT · 10 AGENT', 18, 31);
    [['Làm việc', st.working, 'working'], ['Đang QA', st.reviewing, 'reviewing'], ['Chờ việc', st.queued, 'queued'], ['Rảnh', st.idle, 'idle'],
      ['Chờ duyệt', st.waiting_operator, 'waiting_operator'], ['Đang kẹt', st.blocked, 'blocked'], ['Hết quota', st.quota_locked, 'quota_locked'], ['Offline', st.offline, 'offline']]
      .forEach(([l, n, k], i) => {
        const px = 18 + (i % 4) * 121; const py = 64 + Math.floor(i / 4) * 66; const col = STATE_COLORS[k];
        wbCtx.fillStyle = night ? '#0f172a' : '#f8fafc'; wbCtx.strokeStyle = col; wbCtx.lineWidth = 3;
        wbCtx.beginPath(); wbCtx.roundRect(px, py, 111, 54, 10); wbCtx.fill(); wbCtx.stroke();
        wbCtx.fillStyle = col; wbCtx.font = '800 24px system-ui,sans-serif'; wbCtx.fillText(String(n || 0), px + 10, py + 28);
        wbCtx.fillStyle = night ? '#cbd5e1' : '#334155'; wbCtx.font = '600 13px system-ui,sans-serif'; wbCtx.fillText(l, px + 10, py + 45);
      });
    wbCtx.fillStyle = night ? '#f8fafc' : '#0f172a'; wbCtx.font = '600 16px system-ui,sans-serif';
    wbCtx.fillText(data?.scenarioLabel || `Cập nhật ${formatAge(data?.dataAgeSec)} trước`, 18, 224);
    wbCtx.fillStyle = night ? '#94a3b8' : '#475569'; wbCtx.font = '15px ui-monospace,monospace';
    wbCtx.fillText((data?.agents || []).filter((a) => a.taskRef).slice(0, 5).map((a) => `${a.taskRef}(${a.agent_id})`).join(' · ') || '—', 18, 258);
    wbTex.needsUpdate = true;

    // Noticeboard (Zone 7)
    nbCtx.fillStyle = '#0f172a'; nbCtx.fillRect(0, 0, 512, 288);
    nbCtx.fillStyle = '#1e293b'; nbCtx.fillRect(0, 0, 512, 46);
    nbCtx.fillStyle = '#fef3c7'; nbCtx.font = 'bold 22px system-ui,sans-serif';
    nbCtx.fillText('BẢNG THÔNG BÁO CỬA · CHỈ ĐỌC', 18, 30);
    const wn = c.waitingApproval || 0; const an = (data?.alerts || []).length;
    for (const [bx, bgc, num, t1, t2] of [
      [18, wn ? '#ef4444' : '#10b981', wn, 'CHỜ DUYỆT', 'Duyệt trên Telegram'],
      [264, an ? '#e11d48' : '#0284c7', an, 'CẢNH BÁO', data?.qaFail ? 'QA FAIL!' : 'Hệ thống ổn'],
    ]) {
      nbCtx.fillStyle = bgc; nbCtx.beginPath(); nbCtx.roundRect(bx, 66, 230, 92, 16); nbCtx.fill();
      nbCtx.fillStyle = '#fff'; nbCtx.font = '800 44px system-ui,sans-serif'; nbCtx.fillText(String(num), bx + 18, 118);
      nbCtx.font = 'bold 18px system-ui,sans-serif'; nbCtx.fillText(t1, bx + 84, 104);
      nbCtx.font = '14px system-ui,sans-serif'; nbCtx.fillText(t2, bx + 84, 128);
    }
    const pcOk = data?.nodes?.find((n) => n.id === 'pc')?.state !== 'down';
    const m2Ok = data?.nodes?.find((n) => n.id === 'mate20x')?.state !== 'down';
    nbCtx.font = 'bold 19px system-ui,sans-serif';
    nbCtx.fillStyle = pcOk ? '#34d399' : '#fb7185'; nbCtx.fillText(`● PC nhà: ${pcOk ? 'OK' : 'MẤT TÍN HIỆU'}`, 20, 206);
    nbCtx.fillStyle = m2Ok ? '#34d399' : '#fb7185'; nbCtx.fillText(`● Mate 20X: ${m2Ok ? 'OK' : 'MẤT TÍN HIỆU'}`, 266, 206);
    nbCtx.fillStyle = '#cbd5e1'; nbCtx.font = '15px system-ui,sans-serif';
    nbCtx.fillText((data?.alerts || []).slice(0, 2).map((x) => `${x.kind}: ${x.target}`).join(' | ') || 'Không có cảnh báo khẩn', 20, 250);
    nbTex.needsUpdate = true;
  }

  function updateVisualState(data, time, night, amp) {
    // Rich moody night wall/rug dimming so warm amber lamps shine dramatically!
    staticMat.color.set(night ? 0x6f738a : 0xffffff);
    mFloor.color.set(night ? 0x9c7b58 : 0xe6be8a);
    flShade.material.emissiveIntensity = night ? 2.1 : 0.65;
    mBulb.color.set(night ? 0xffcf6e : 0xfff3cc);

    for (const a of data?.agents || []) {
      const dr = deskRefs[a.agent_id]; if (!dr) continue;
      const off = a.state === 'offline';
      dr.scrMat.emissiveIntensity = off ? 0.02 : (night ? 1.55 : 0.92);
      dr.bulb.visible = !off;
      dr.lampMat.color.set(night ? 0xffc85c : 0xffe9b5);
      dr.inbox.visible = a.state === 'queued';
      if (dr.inbox.visible) dr.inbox.position.y = 0.79 + 0.025 * Math.abs(Math.sin(time * 4.5)) * amp;
    }
    const fail = Boolean(data?.qaFail);
    qaLedMat.color.set(fail ? 0xf43f5e : 0x34d399);
    qaLedMat.emissive.set(fail ? 0xf43f5e : 0x10b981);
    qaLedMat.emissiveIntensity = fail ? 1.9 + Math.sin(time * 7) * amp : (night ? 1.7 : 1.0);
    const pcOk = data?.nodes?.find((n) => n.id === 'pc')?.state !== 'down';
    const m2Ok = data?.nodes?.find((n) => n.id === 'mate20x')?.state !== 'down';
    pcMat.color.set(pcOk ? 0x34d399 : (Math.sin(time * 8) > 0 ? 0xf43f5e : 0x881337));
    m2Mat.color.set(m2Ok ? 0x2dd4bf : (Math.sin(time * 8) > 0 ? 0xf43f5e : 0x881337));
    const hasAl = (data?.alerts?.length || 0) > 0 || (data?.counts?.waitingApproval || 0) > 0;
    alertMat.color.set(hasAl ? (Math.sin(time * 5) > -0.2 ? 0xf43f5e : 0xbe123c) : 0x334155);
  }

  return { group, setSkyMode: (n) => city.draw(n), updateBoards, updateVisualState, dispose: () => { for (const d of disp) d?.dispose?.(); group.clear(); } };
}
