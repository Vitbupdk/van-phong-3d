// M0b Hero Showcase — Blender 3.6 Cycles baked Day/Night lightmap (1 draw call!) + alive details
// + Mục 3b reserved office-life zone layout (giải trí, thể dục, ngủ trưa, pantry, ban công).
import * as THREE from 'three';
import { STATE_COLORS } from './constants.js';
import { mergeBoxGeometries } from './geometry-batch.js';

export const M0B_DESKS = {
  Bep: [-0.55,  1.45, 0.06],
  U:   [-0.35, -1.65, 0.0],
  Vit: [ 1.75, -1.65, 0.0],
  QA:  [ 3.85, -1.85, -1.35],
};

// Coordinates for Mục 3b interactive office-life events (sub-mm matched to bake_m0b_showcase.py!)
export const M0B_SPOTS = {
  chatA:     [-3.18, -1.92,  1.32],  // Vịt Búp đứng cạnh bình nước pantry quay sang phải
  chatB:     [-2.28, -1.86, -1.48],  // QA đứng đối diện tán dóc uống nước
  highfiveA: [-1.48, -0.14,  1.57],  // Ú bước ra lối đi đầy nắng, bàn tay phải chạm QA!
  highfiveB: [-0.86,  0.08, -1.57],  // QA bước ra đối diện đập tay trúng lòng bàn tay Ú!
  qafailQA:  [ 0.48, -2.18, -1.15],  // QA tới cạnh bàn Ú trao đổi khi QA FAIL
  qaPatrol:  [ 3.85, -1.95, -0.65],  // QA cầm kính lúp đứng kiểm tra trong phòng kính
};

export const M0B_HERO_IDS = ['Bep', 'U', 'Vit', 'QA'];

export const rot2 = (x, z, ry, lx, lz) => [
  x + lx * Math.cos(ry) + lz * Math.sin(ry),
  z - lx * Math.sin(ry) + lz * Math.cos(ry),
];

export function getVietnamRhythm(date = new Date()) {
  const h = (date.getUTCHours() + 7) % 24;
  if (h >= 8 && h < 9) return `${h}h VN · Họp đứng bảng trắng`;
  if (h >= 12 && h < 13) return `${h}h VN · Ăn trưa chung pantry`;
  if (h === 15) return `${h}h VN · Giải lao thể dục 1 phút`;
  if (h >= 22 || h < 6) return `${String(h).padStart(2, '0')}h VN · Ca đêm đèn dịu`;
  return `${String(h).padStart(2, '0')}h VN · Nhịp làm việc ban ngày`;
}

export function makeSoftDotTex(inner = 'rgba(255,255,255,0.9)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, inner); gr.addColorStop(0.55, inner.replace(/[\d.]+\)$/, '0.32)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeWindowSkyCanvas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 360;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const blds = [[14,205,46,155],[66,155,54,205],[126,182,42,178],[174,122,60,238],[240,164,48,196],[294,108,58,252],[358,150,48,210],[412,135,54,225],[472,175,38,185]];
  function draw(nightAmt, t) {
    const gr = g.createLinearGradient(0, 0, 0, 360);
    if (nightAmt > 0.5) {
      gr.addColorStop(0, '#0a102b'); gr.addColorStop(0.55, '#1d2759'); gr.addColorStop(1, '#4b285c');
    } else {
      gr.addColorStop(0, '#38bdf8'); gr.addColorStop(0.52, '#bae6fd'); gr.addColorStop(1, '#fef3c7');
    }
    g.fillStyle = gr; g.fillRect(0, 0, 512, 360);
    if (nightAmt > 0.5) {
      g.fillStyle = '#fef08a'; g.beginPath(); g.arc(385, 68, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0e1538'; g.beginPath(); g.arc(394, 62, 19, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 36; i++) {
        g.fillStyle = `rgba(255,255,255,${0.4 + 0.5 * Math.abs(Math.sin(t * 1.4 + i))})`;
        g.fillRect((i * 71) % 500, (i * 41) % 135, 2.2, 2.2);
      }
    } else {
      const sg = g.createRadialGradient(115, 76, 8, 115, 76, 98);
      sg.addColorStop(0, 'rgba(255,252,214,.98)'); sg.addColorStop(1, 'rgba(255,234,160,0)');
      g.fillStyle = sg; g.fillRect(10, 0, 220, 190);
      g.fillStyle = 'rgba(255,255,255,.88)';
      for (const [bx, cy, s] of [[80, 74, 24], [250, 56, 28], [405, 96, 21]]) {
        const cx = ((bx + t * 8) % 580) - 35;
        g.beginPath(); g.arc(cx, cy, s, 0, Math.PI * 2); g.arc(cx + s * 0.9, cy - 3, s * 0.82, 0, Math.PI * 2); g.arc(cx - s * 0.8, cy + 4, s * 0.7, 0, Math.PI * 2); g.fill();
      }
    }
    // Soft green park tree crowns below skyline
    blds.forEach(([x, y, w, h], bi) => {
      g.fillStyle = nightAmt > 0.5 ? (bi % 2 ? '#121a3d' : '#1b2652') : (bi % 2 ? '#8db4d8' : '#a3c6e4');
      g.fillRect(x, y, w, h);
      for (let r = 0; r < Math.floor((h - 18) / 16); r++) {
        for (let cl = 0; cl < Math.floor((w - 10) / 11); cl++) {
          if ((bi * 11 + r * 7 + cl * 5) % 4 === 0) continue;
          g.fillStyle = nightAmt > 0.5
            ? ((r + cl + bi) % 4 === 0 ? '#67e8f9' : (r + bi) % 5 === 0 ? '#f9a8d4' : '#fde047')
            : 'rgba(255,252,245,.58)';
          g.fillRect(x + 6 + cl * 11, y + 8 + r * 16, 6, 9);
        }
      }
    });
    g.fillStyle = nightAmt > 0.5 ? '#102926' : '#6fbf8a';
    for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(i * 48, 355, 28 + (i % 3) * 10, 0, Math.PI * 2); g.fill(); }
    tex.needsUpdate = true;
  }
  draw(0, 0);
  return { tex, draw };
}

function drawScrollingScreen(g, ox, oy, accent, title, t) {
  g.save(); g.translate(ox, oy);
  g.fillStyle = '#0c1528'; g.fillRect(0, 0, 256, 144);
  g.fillStyle = '#172542'; g.fillRect(0, 0, 256, 22);
  g.fillStyle = accent; g.beginPath(); g.roundRect(8, 6, 34, 9, 4); g.fill();
  g.fillStyle = '#e2e8f0'; g.font = '700 11px ui-monospace,monospace'; g.fillText(title, 50, 14);
  const shift = Math.floor(t * 1.8) % 6;
  for (let i = 0; i < 6; i++) {
    const k = (i + shift) % 6;
    g.fillStyle = k % 3 === 0 ? accent : k % 2 ? '#e2e8f0' : '#64748b';
    const w = 48 + ((k * 43 + title.length * 13) % 104);
    g.fillRect(12, 32 + i * 16, w, 7);
  }
  if (Math.sin(t * 7) > 0) { g.fillStyle = '#38bdf8'; g.fillRect(12, 126, 7, 10); }
  g.fillStyle = '#172542'; g.fillRect(184, 30, 62, 102);
  for (let b = 0; b < 4; b++) {
    const bh = 22 + Math.round(28 * (0.5 + 0.5 * Math.sin(t * 1.5 + b * 1.4)));
    g.fillStyle = b === 2 ? accent : '#38bdf8';
    g.fillRect(191 + b * 13, 122 - bh, 8, bh);
  }
  g.restore();
}

function drawBlueprintPlaque(g, ox, oy, title, sub, accent) {
  g.save(); g.translate(ox, oy);
  g.fillStyle = 'rgba(255,253,249,0.82)';
  g.beginPath(); g.roundRect(6, 6, 372, 100, 22); g.fill();
  g.setLineDash([10, 6]); g.strokeStyle = accent; g.lineWidth = 4; g.stroke();
  g.setLineDash([]);
  g.fillStyle = accent; g.beginPath(); g.arc(36, 42, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1e293b'; g.font = '800 24px system-ui,sans-serif'; g.textBaseline = 'middle';
  g.fillText(title, 58, 42);
  g.fillStyle = '#475569'; g.font = '600 18px system-ui,sans-serif';
  g.fillText(sub, 26, 78);
  g.restore();
}

function mergeAtlasQuads(items, cols, rows) {
  const pos = []; const uv = []; const idx = [];
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion();
  const e = new THREE.Euler(); const p = new THREE.Vector3(); const v = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1); const pad = 0.008;
  items.forEach(({ w, h, x, y, z, rx = 0, ry = 0, col, row }, qi) => {
    e.set(rx, ry, 0, 'XYZ'); q.setFromEuler(e); p.set(x, y, z); m.compose(p, q, s);
    const hw = w * 0.5; const hh = h * 0.5;
    const u0 = (col + pad) / cols; const u1 = (col + 1 - pad) / cols;
    const v0 = (rows - 1 - row + pad) / rows; const v1 = (rows - row - pad) / rows;
    const corners = [[-hw, hh, u0, v1], [hw, hh, u1, v1], [-hw, -hh, u0, v0], [hw, -hh, u1, v0]];
    for (const [cx, cy, cu, cv] of corners) {
      v.set(cx, cy, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(cu, cv);
    }
    const b = qi * 4; idx.push(b, b + 2, b + 1, b + 2, b + 3, b + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Cute stylized ginger-cream office cat ("Miu") sitting on sunlit cushion (1 draw call via mergeBoxGeometries + animated head/tail). */
function createOfficeCat(keep) {
  const cat = new THREE.Group();
  cat.position.set(-3.55, 0.08, 1.45);
  cat.rotation.y = 0.72;
  const body = new THREE.Mesh(keep(mergeBoxGeometries([
    { x: 0, y: 0.11, z: 0, w: 0.24, h: 0.19, d: 0.34, color: '#efb172' },
    { x: 0, y: 0.08, z: 0.12, w: 0.16, h: 0.12, d: 0.12, color: '#fff4e6' },
    { x: -0.07, y: 0.04, z: 0.19, w: 0.06, h: 0.06, d: 0.09, color: '#fff4e6' },
    { x:  0.07, y: 0.04, z: 0.19, w: 0.06, h: 0.06, d: 0.09, color: '#fff4e6' },
    { x:  0,    y: 0.12, z: -0.22, w: 0.045, h: 0.045, d: 0.24, color: '#e29852' },
  ], THREE)), keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
  const head = new THREE.Mesh(keep(mergeBoxGeometries([
    { x: 0, y: 0, z: 0, w: 0.21, h: 0.17, d: 0.19, color: '#f4bc80' },
    { x: 0, y: -0.03, z: 0.085, w: 0.11, h: 0.06, d: 0.04, color: '#fff4e6' },
    { x: -0.07, y: 0.105, z: -0.01, w: 0.055, h: 0.07, d: 0.045, color: '#e29852', ry: 0.15 },
    { x:  0.07, y: 0.105, z: -0.01, w: 0.055, h: 0.07, d: 0.045, color: '#e29852', ry: -0.15 },
    { x: -0.048, y: 0.015, z: 0.096, w: 0.025, h: 0.025, d: 0.01, color: '#1e293b' },
    { x:  0.048, y: 0.015, z: 0.096, w: 0.025, h: 0.025, d: 0.01, color: '#1e293b' },
    { x: 0, y: -0.015, z: 0.102, w: 0.024, h: 0.018, d: 0.01, color: '#f472b6' },
  ], THREE)), body.material);
  head.position.set(0, 0.24, 0.14);
  cat.add(body, head);
  return { cat, body, head };
}

export function buildM0bShowcase(scene, gltfLoader, { isMobile = false } = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const disp = [];
  const keep = (x) => (disp.push(x), x);
  const tl = new THREE.TextureLoader();

  // ==================== 1. CYCLES BAKED ROOM (1 SINGLE DRAW CALL!) ====================
  const tDay = keep(tl.load('./assets/models/m0b/bake_day.webp'));
  const tNight = keep(tl.load('./assets/models/m0b/bake_night.webp'));
  for (const t of [tDay, tNight]) {
    t.flipY = false; // glTF UV convention!
    t.colorSpace = THREE.NoColorSpace; // decode sRGB explicitly inside shader for clean linear crossfade!
    t.anisotropy = isMobile ? 2 : 4;
  }
  const bakedUniforms = {
    tDay: { value: tDay },
    tNight: { value: tNight },
    uNight: { value: 0.0 },
  };
  // Custom smooth Bruno-Simon crossfade ShaderMaterial (zero runtime lights / shadow-map cost!)
  const bakedMat = keep(new THREE.ShaderMaterial({
    uniforms: bakedUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform sampler2D tDay;
      uniform sampler2D tNight;
      uniform float uNight;
      varying vec2 vUv;
      void main() {
        vec3 d = texture2D(tDay, vUv).rgb;
        vec3 n = texture2D(tNight, vUv).rgb;
        // Blend in approximate perceptual space (textures already Filmic tone-mapped by Blender Cycles!)
        vec3 col = mix(d, n, uNight);
        // Subtle warm vibrancy lift so wood & pastel rugs feel rich without blowing highlights
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(luma), col, 1.08);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false,
  }));
  // Decode sRGB inside shader before colorspace_fragment encodes back to sRGB (keeps exact Blender Filmic colors!)
  bakedMat.fragmentShader = bakedMat.fragmentShader.replace(
    'vec3 col = mix(d, n, uNight);',
    'vec3 dl = pow(max(d, vec3(0.0)), vec3(2.2)); vec3 nl = pow(max(n, vec3(0.0)), vec3(2.2)); vec3 col = mix(dl, nl, uNight);',
  );

  let roomLoaded = false;
  gltfLoader.load('./assets/models/m0b/room_baked.glb', (gltf) => {
    const r = gltf.scene;
    r.traverse((o) => {
      if (o.isMesh) {
        o.material = bakedMat;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    group.add(r);
    roomLoaded = true;
  }, undefined, (e) => console.warn('room_baked load err:', e?.message || e));

  // ==================== 2. OUTDOOR WINDOW SKYBOX + VOLUMETRIC GOLDEN SUNBEAMS ====================
  const sky = makeWindowSkyCanvas(); keep(sky.tex);
  const skyPlane = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.85, 2.65)), keep(new THREE.MeshBasicMaterial({ map: sky.tex, toneMapped: false })));
  skyPlane.position.set(-4.92, 1.78, 0.40);
  skyPlane.rotation.y = Math.PI * 0.5;
  group.add(skyPlane);

  // Merged 4x2 golden floor sunbeam projection + diagonal window shaft curtain (1 single additive draw call!)
  const sunCan = document.createElement('canvas'); sunCan.width = 256; sunCan.height = 512;
  const sg = sunCan.getContext('2d');
  sg.save(); sg.filter = 'blur(4px)';
  const sfgr = sg.createLinearGradient(0, 0, 256, 0);
  sfgr.addColorStop(0, 'rgba(255,232,162,0.52)'); sfgr.addColorStop(0.68, 'rgba(255,226,148,0.28)'); sfgr.addColorStop(1, 'rgba(255,226,148,0)');
  sg.fillStyle = sfgr;
  for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) sg.fillRect(10 + col * 118, 12 + row * 60, 102, 46);
  sg.restore();
  const bgr = sg.createLinearGradient(0, 256, 0, 512);
  bgr.addColorStop(0, 'rgba(255,236,178,0.22)'); bgr.addColorStop(0.55, 'rgba(255,230,165,0.07)'); bgr.addColorStop(1, 'rgba(255,230,165,0)');
  sg.fillStyle = bgr;
  for (const [bx, bw] of [[8, 52], [72, 54], [138, 52], [202, 46]]) sg.fillRect(bx, 256, bw, 256);
  const sunTex = keep(new THREE.CanvasTexture(sunCan));
  const sunMat = keep(new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const sunGeo = keep((() => {
    const g1 = new THREE.PlaneGeometry(5.1, 3.45);
    const m1 = new THREE.Matrix4().compose(new THREE.Vector3(-2.05, 0.019, 0.62), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI * 0.5, 0, -0.14, 'XYZ')), new THREE.Vector3(1, 1, 1));
    g1.applyMatrix4(m1);
    const uv1 = g1.attributes.uv; for (let i = 0; i < uv1.count; i++) uv1.setY(i, 0.504 + uv1.getY(i) * 0.492);
    const g2 = new THREE.PlaneGeometry(3.45, 4.95);
    const m2 = new THREE.Matrix4().compose(new THREE.Vector3(-2.45, 1.32, 0.45), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.02, Math.PI * 0.5, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
    g2.applyMatrix4(m2);
    const uv2 = g2.attributes.uv; for (let i = 0; i < uv2.count; i++) uv2.setY(i, 0.004 + uv2.getY(i) * 0.492);
    const out = new THREE.BufferGeometry();
    const p = new Float32Array(24); p.set(g1.attributes.position.array, 0); p.set(g2.attributes.position.array, 12);
    const u = new Float32Array(16); u.set(uv1.array, 0); u.set(uv2.array, 8);
    out.setAttribute('position', new THREE.BufferAttribute(p, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    out.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
    g1.dispose(); g2.dispose();
    return out;
  })());
  const sunAll = new THREE.Mesh(sunGeo, sunMat);
  group.add(sunAll);

  // ==================== 3. PARTIAL GLASS QA ROOM (HDRI sheen + Green/Red LED!) ====================
  const qaGlassMat = keep(new THREE.MeshStandardMaterial({
    color: 0xdff8ff, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide,
  }));
  const qaFrostMat = keep(new THREE.MeshBasicMaterial({ color: 0xe6f8fc, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }));
  const qaLedMat = keep(new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false }));
  const qaGlassGeo = keep(mergeBoxGeometries([
    { x: 3.12, y: 1.22, z: -2.51, w: 0.018, h: 2.34, d: 2.26, color: '#ffffff' },
    { x: 3.90, y: 1.22, z: -0.15, w: 1.50, h: 2.34, d: 0.018, color: '#ffffff' },
  ], THREE));
  group.add(new THREE.Mesh(qaGlassGeo, qaGlassMat));
  const qaFrostGeo = keep(mergeBoxGeometries([
    { x: 3.12, y: 1.04, z: -2.51, w: 0.022, h: 0.30, d: 2.26, color: '#ffffff' },
    { x: 3.90, y: 1.04, z: -0.15, w: 1.50, h: 0.30, d: 0.022, color: '#ffffff' },
  ], THREE));
  group.add(new THREE.Mesh(qaFrostGeo, qaFrostMat));
  // Merged QA glass LED strip + frosted band for minimal draw calls!
  const qaLedMesh = new THREE.Mesh(keep(mergeBoxGeometries([
    { x: 3.12, y: 2.49, z: -1.92, w: 0.065, h: 0.055, d: 3.5, color: '#ffffff' },
    { x: 3.90, y: 2.49, z: -0.15, w: 1.54, h: 0.055, d: 0.065, color: '#ffffff' },
    { x: 3.12, y: 2.64, z: -0.15, w: 0.20, h: 0.20, d: 0.20, color: '#ffffff' },
  ], THREE)), qaLedMat);
  group.add(qaLedMesh);

  // ==================== 4. LIVE ANIMATED MONITOR SCREENS (4 screens -> 1 atlas draw call!) ====================
  const scrSpecs = [
    [-0.35, -1.65, 0.0,  0.40, 0.94, 0.19,  0.34, 0.53, 0.28, '#60a5fa', 'U · build'],
    [ 1.75, -1.65, 0.0,  0.40, 0.94, 0.19,  0.34, 0.53, 0.28, '#facc15', 'Vit · res'],
    [-0.55,  1.45, 0.06, -0.66, 0.93, 0.18, -0.38, 0.49, 0.25, '#f472b6', 'Bep · plan'],
    [-0.55,  1.45, 0.06,  0.66, 0.93, 0.18,  0.38, 0.49, 0.25, '#38bdf8', 'NEXT · live'],
  ];
  const scrCan = document.createElement('canvas'); scrCan.width = 512; scrCan.height = 288;
  const scrCtx = scrCan.getContext('2d');
  const scrTex = keep(new THREE.CanvasTexture(scrCan)); scrTex.colorSpace = THREE.SRGBColorSpace;
  const scrGeo = keep(mergeAtlasQuads(scrSpecs.map(([dx, dz, dry, lx, ly, lz, lry, mw, mh], i) => {
    const [wx, wz] = rot2(dx, dz, dry, lx, lz); const ry = dry + lry;
    return { w: mw, h: mh, x: wx - Math.sin(ry) * 0.017, y: ly, z: wz - Math.cos(ry) * 0.017, ry: ry + Math.PI, col: i % 2, row: i >> 1 };
  }), 2, 2));
  group.add(new THREE.Mesh(scrGeo, keep(new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false }))));
  const drawScreens = (t) => {
    scrSpecs.forEach((s, i) => drawScrollingScreen(scrCtx, (i % 2) * 256, (i >> 1) * 144, s[9], s[10], t));
    scrTex.needsUpdate = true;
  };
  drawScreens(0);

  // ==================== 5. HAND-DRAWN LIVE PLANNING WHITEBOARD (Bẹp) ====================
  const wbCan = document.createElement('canvas'); wbCan.width = 512; wbCan.height = 304;
  const wbCtx = wbCan.getContext('2d');
  const wbTex = keep(new THREE.CanvasTexture(wbCan)); wbTex.colorSpace = THREE.SRGBColorSpace;
  const wbx = 1.78; const wbz = 1.42; const wbry = -0.44;
  const [wfx, wfz] = rot2(wbx, wbz, wbry, 0, 0.036);
  const wbFace = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.76, 1.00)), keep(new THREE.MeshBasicMaterial({ map: wbTex, toneMapped: false })));
  wbFace.position.set(wfx, 1.44, wfz); wbFace.rotation.y = wbry; group.add(wbFace);

  function updateWhiteboard(data, eventLabel, night) {
    const g = wbCtx;
    g.fillStyle = night ? '#fdf6ea' : '#fffefb'; g.fillRect(0, 0, 512, 304);
    // Soft grid dots
    g.fillStyle = '#e2e8f0';
    for (let x = 24; x < 496; x += 28) for (let y = 58; y < 290; y += 28) g.fillRect(x, y, 2, 2);
    // Pastel coral header bar
    g.fillStyle = '#f472b6'; g.fillRect(0, 0, 512, 46);
    g.fillStyle = '#fff'; g.font = '800 22px system-ui,sans-serif';
    g.fillText('KẾ HOẠCH CHỊ BẸP · KHU MẪU M0b', 18, 30);
    // Tilted colorful sticky notes!
    const notes = [
      ['T-12', 'Làm UI', '#fef08a', -0.04, 24, 68],
      ['T-15', 'Nghiên cứu', '#bfdbfe', 0.03, 146, 66],
      ['T-10', 'QA ĐẠT ✓', '#bbf7d0', -0.02, 268, 68],
      ['T-11', 'Chờ duyệt', '#fbcfe8', 0.04, 388, 66],
    ];
    for (const [ref, txt, col, rot, nx, ny] of notes) {
      g.save(); g.translate(nx + 48, ny + 40); g.rotate(rot);
      g.fillStyle = 'rgba(15,23,42,0.12)'; g.fillRect(-44, -34, 96, 80);
      g.fillStyle = col; g.fillRect(-48, -38, 96, 80);
      g.fillStyle = '#1e293b'; g.font = '800 20px system-ui,sans-serif'; g.fillText(ref, -36, -8);
      g.font = '600 14px system-ui,sans-serif'; g.fillText(txt, -36, 18);
      g.restore();
    }
    // Hand-drawn curved workflow arrows
    g.strokeStyle = '#64748b'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(122, 108); g.quadraticCurveTo(135, 96, 145, 108); g.stroke();
    g.beginPath(); g.moveTo(244, 108); g.quadraticCurveTo(256, 96, 268, 108); g.stroke();
    // Current live event & Vietnam rhythm footer
    g.fillStyle = '#f1f5f9'; g.beginPath(); g.roundRect(20, 174, 472, 54, 12); g.fill();
    g.fillStyle = '#0f172a'; g.font = '700 19px system-ui,sans-serif';
    g.fillText(`▶ ${eventLabel}`, 34, 206);
    g.fillStyle = '#475569'; g.font = '600 16px system-ui,sans-serif';
    g.fillText(`⏰ ${getVietnamRhythm()} · 10 Agent NEXT`, 24, 264);
    const st = data?.counts?.states || {};
    g.fillStyle = STATE_COLORS.working; g.font = '800 16px system-ui,sans-serif';
    g.fillText(`● Làm: ${st.working || 0}  QA: ${st.reviewing || 0}  Rảnh: ${st.idle || 0}`, 24, 288);
    wbTex.needsUpdate = true;
  }

  // ==================== 6. FLOATING STUDIO BRAND PLAQUE (above back wall shelf) ====================
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 84;
  const bct = bc.getContext('2d');
  bct.fillStyle = '#3c3128'; bct.beginPath(); bct.roundRect(6, 6, 500, 72, 20); bct.fill();
  bct.strokeStyle = '#e8c46a'; bct.lineWidth = 4; bct.stroke();
  bct.fillStyle = '#fff5dc'; bct.font = '800 32px system-ui,sans-serif'; bct.textAlign = 'center'; bct.textBaseline = 'middle';
  bct.fillText('✦  MUSE NEXT · STUDIO 3D  ✦', 256, 43);
  const btex = keep(new THREE.CanvasTexture(bc)); btex.colorSpace = THREE.SRGBColorSpace;
  const brand = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.02, 0.31)), keep(new THREE.MeshBasicMaterial({ map: btex, toneMapped: false })));
  brand.position.set(1.06, 2.91, -3.62); group.add(brand);

  // 2 lush instanced Poly Haven CC0 plant draw calls across all 5 Cycles-baked pots!
  const swayingPlants = [];
  const loadInstancedPlant = (file, slots) => {
    gltfLoader.load(`./assets/models/props/${file}.glb`, (gltf) => {
      const rootObj = gltf.scene; rootObj.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(rootObj);
      const sz = new THREE.Vector3(); const ct = new THREE.Vector3();
      bx.getSize(sz); bx.getCenter(ct);
      const md = Math.max(sz.x, sz.y, sz.z, 0.01);
      const meshes = [];
      rootObj.traverse((o) => { if (o.isMesh) meshes.push(o); });
      const dummy = new THREE.Object3D();
      const offsetM = new THREE.Matrix4().makeTranslation(-ct.x, -bx.min.y, -ct.z);
      const parts = meshes.map((src) => {
        const mat = src.material.clone();
        mat.envMapIntensity = 0.6;
        const im = new THREE.InstancedMesh(src.geometry, keep(mat), slots.length);
        im.frustumCulled = false;
        const localM = offsetM.clone().multiply(src.matrixWorld);
        group.add(im);
        return { im, localM };
      });
      const tmp = new THREE.Matrix4();
      const apply = (t, amp) => {
        slots.forEach(([x, y, z, ry, ts, ph], i) => {
          const sc = ts / md;
          dummy.position.set(x, y, z);
          dummy.rotation.set(Math.cos(t * 0.95 + ph) * 0.016 * amp, ry, Math.sin(t * 1.25 + ph) * 0.024 * amp);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          for (const { im, localM } of parts) {
            tmp.copy(dummy.matrix).multiply(localM);
            im.setMatrixAt(i, tmp);
          }
        });
        for (const { im } of parts) im.instanceMatrix.needsUpdate = true;
      };
      apply(0, 0);
      swayingPlants.push({ apply });
    }, undefined, () => {});
  };
  // Skip pot base (y=0.05) since potted_plant_02 brings lush curved leaves spilling right out of our baked ceramic pots!
  loadInstancedPlant('potted_plant_02', [
    [-4.02, 0.04, 2.95, 0.4, 1.38, 0.0],
    [ 3.95, 0.04, 2.55, -0.7, 1.30, 2.1],
    [ 2.74, 0.04, -3.26, -0.5, 1.12, 3.2],
    [-1.02, 0.04, -3.28, 0.2, 0.98, 1.1],
    [ 4.18, 0.04, -0.78, 0.9, 0.92, 4.4],
  ]);

  // ==================== 8. PARTICLES: SUNBEAM DUST + COFFEE STEAM + QA CONFETTI (3 draw calls total!) ====================
  const dotTex = keep(makeSoftDotTex('rgba(255,248,220,0.95)', 'rgba(255,248,220,0)'));

  // 8a. Golden floating dust motes inside the diagonal sunlight
  const dustN = isMobile ? 16 : 30;
  const dustPos = new Float32Array(dustN * 3);
  const dustSeed = [];
  for (let i = 0; i < dustN; i++) {
    const sx = -4.1 + Math.random() * 4.2;
    const sy = 0.35 + Math.random() * 2.2;
    const sz = -1.2 + Math.random() * 3.3;
    dustPos[i * 3] = sx; dustPos[i * 3 + 1] = sy; dustPos[i * 3 + 2] = sz;
    dustSeed.push([sx, sy, sz, Math.random() * 6.28, 0.35 + Math.random() * 0.45]);
  }
  const dustGeo = keep(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = keep(new THREE.PointsMaterial({ map: dotTex, color: 0xffe9a6, size: 0.095, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const dustPts = new THREE.Points(dustGeo, dustMat);
  group.add(dustPts);

  // 8b. Warm coffee mug steam puffs (Bẹp, Ú, Vịt Búp + espresso machine)
  const mugRoots = [
    [-1.03, 0.84, 1.42], [-0.81, 0.84, -1.73], [1.29, 0.84, -1.73], [-3.72, 1.06, -3.14],
  ];
  const stPer = 4;
  const steamPos = new Float32Array(mugRoots.length * stPer * 3);
  const steamGeo = keep(new THREE.BufferGeometry());
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamMat = keep(new THREE.PointsMaterial({ map: dotTex, color: 0xffffff, size: 0.13, transparent: true, opacity: 0.34, depthWrite: false }));
  const steamPts = new THREE.Points(steamGeo, steamMat);
  group.add(steamPts);

  // 8c. High-five QA PASS celebration confetti burst!
  const confN = 28;
  const confPos = new Float32Array(confN * 3);
  const confCol = new Float32Array(confN * 3);
  const confVel = [];
  const palette = [0xf472b6, 0xfacc15, 0x34d399, 0x38bdf8, 0xc084fc];
  const tc = new THREE.Color();
  for (let i = 0; i < confN; i++) {
    tc.set(palette[i % palette.length]);
    confCol[i * 3] = tc.r; confCol[i * 3 + 1] = tc.g; confCol[i * 3 + 2] = tc.b;
    const a = (i / confN) * Math.PI * 2;
    confVel.push([Math.cos(a) * (0.45 + (i % 4) * 0.22), 1.1 + (i % 5) * 0.28, Math.sin(a) * (0.45 + (i % 3) * 0.25), (i * 0.11) % 1]);
  }
  const confGeo = keep(new THREE.BufferGeometry());
  confGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3));
  confGeo.setAttribute('color', new THREE.BufferAttribute(confCol, 3));
  const confMat = keep(new THREE.PointsMaterial({ size: 0.105, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
  const confPts = new THREE.Points(confGeo, confMat);
  confPts.visible = false;
  group.add(confPts);

  // ==================== 9. CHAT BUBBLE SPRITE (Pantry tán dóc uống nước!) ====================
  const chatCan = document.createElement('canvas'); chatCan.width = 256; chatCan.height = 96;
  const cg = chatCan.getContext('2d');
  cg.fillStyle = 'rgba(255,255,255,0.95)'; cg.beginPath(); cg.roundRect(10, 8, 236, 66, 24); cg.fill();
  cg.strokeStyle = '#34d399'; cg.lineWidth = 4; cg.stroke();
  cg.beginPath(); cg.moveTo(114, 74); cg.lineTo(128, 90); cg.lineTo(142, 74); cg.fill();
  cg.fillStyle = '#0f172a'; cg.font = '800 24px system-ui,sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle';
  cg.fillText('☕ Tán dóc · •••', 128, 42);
  const chatTex = keep(new THREE.CanvasTexture(chatCan)); chatTex.colorSpace = THREE.SRGBColorSpace;
  const chatBubble = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: chatTex, transparent: true, depthTest: false, toneMapped: false })));
  chatBubble.scale.set(1.18, 0.44, 1);
  chatBubble.position.set(-2.72, 2.04, -1.90);
  chatBubble.renderOrder = 14;
  group.add(chatBubble);

  // High-five celebratory banner sprite ("QA ĐẠT! 🙌")
  const hfCan = document.createElement('canvas'); hfCan.width = 280; hfCan.height = 88;
  const hg = hfCan.getContext('2d');
  hg.fillStyle = 'rgba(6,95,70,0.95)'; hg.beginPath(); hg.roundRect(8, 8, 264, 72, 24); hg.fill();
  hg.strokeStyle = '#34d399'; hg.lineWidth = 4; hg.stroke();
  hg.fillStyle = '#ecfdf5'; hg.font = '800 28px system-ui,sans-serif'; hg.textAlign = 'center'; hg.textBaseline = 'middle';
  hg.fillText('★ QA ĐẠT · Đập tay!', 140, 44);
  const hfTex = keep(new THREE.CanvasTexture(hfCan)); hfTex.colorSpace = THREE.SRGBColorSpace;
  const hfBadge = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: hfTex, transparent: true, depthTest: false, toneMapped: false })));
  hfBadge.scale.set(1.16, 0.36, 1);
  hfBadge.position.set(-1.17, 2.22, -0.03);
  hfBadge.visible = false;
  hfBadge.renderOrder = 15;
  group.add(hfBadge);

  // ==================== 10. RESERVED MỤC 3b OFFICE-LIFE EXPANSION ZONE PLAQUES ====================
  // Low subtle architectural reservation pads around cutaway perimeter (M1-M3 roadmap slots!)
  const reservedSpecs = [
    ['Góc giải trí (3b)', 'Bóng bàn · Game · Sofa · Cờ', '#f59e0b', 6.45, 1.95, 2.75, 0.80],
    ['Góc thể dục (3b)', 'Thảm yoga · Xe đạp · Tạ nhẹ', '#10b981', -2.65, 4.78, 2.75, 0.80],
    ['Giường ngủ trưa (3b)', 'Nghỉ hồi hạn mức (quota)', '#a855f7', 1.10, 4.78, 2.75, 0.80],
    ['Làm từ xa · Ban công', 'Anti Work · Ngắm thành phố', '#38bdf8', 6.45, -1.65, 2.75, 0.80],
  ];
  const padBoxes = reservedSpecs.map(([, , , x, z, w, d]) => ({ x, y: -0.22, z, w: w + 0.16, h: 0.08, d: d + 0.16, color: '#e6dfd3' }));
  const padsMesh = new THREE.Mesh(keep(mergeBoxGeometries(padBoxes, THREE)), keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.65 })));
  group.add(padsMesh);
  const plCan = document.createElement('canvas'); plCan.width = 768; plCan.height = 224;
  const plCtx = plCan.getContext('2d');
  reservedSpecs.forEach(([t1, t2, col], i) => drawBlueprintPlaque(plCtx, (i % 2) * 384, (i >> 1) * 112, t1, t2, col));
  const plTex = keep(new THREE.CanvasTexture(plCan)); plTex.colorSpace = THREE.SRGBColorSpace;
  const plGeo = keep(mergeAtlasQuads(reservedSpecs.map(([, , , x, z, w, d], i) => ({
    w, h: d, x, y: -0.17, z, rx: -Math.PI * 0.5, col: i % 2, row: i >> 1,
  })), 2, 2));
  group.add(new THREE.Mesh(plGeo, keep(new THREE.MeshBasicMaterial({ map: plTex, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false }))));

  // ==================== 11. OFFICE CAT "MIU" IN THE SUNBEAM ====================
  const miu = createOfficeCat(keep);
  group.add(miu.cat);

  let lastScrDraw = -1;
  let lastSkyDraw = -1;
  let lastSkyNight = -1;

  function update(t, nightBlend, eventMode, amp) {
    bakedUniforms.uNight.value = nightBlend;
    // Window sunbeams & dust visible in daytime, gently fade out at night!
    const dayVis = Math.max(0, 1 - nightBlend * 1.35);
    sunAll.visible = dayVis > 0.02;
    sunMat.opacity = 0.72 * dayVis;
    dustPts.visible = dayVis > 0.05;
    dustMat.opacity = 0.72 * dayVis;
    if (dustPts.visible && amp > 0) {
      const a = dustGeo.attributes.position.array;
      for (let i = 0; i < dustN; i++) {
        const [sx, sy, sz, ph, sp] = dustSeed[i];
        a[i * 3] = sx + Math.sin(t * sp + ph) * 0.18;
        a[i * 3 + 1] = sy + Math.cos(t * sp * 0.8 + ph) * 0.12;
        a[i * 3 + 2] = sz + Math.sin(t * sp * 0.6 + ph * 1.7) * 0.14;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }

    // Rising coffee cup steam wisps
    const sa = steamGeo.attributes.position.array;
    let si = 0;
    for (const [mx, my, mz] of mugRoots) {
      for (let k = 0; k < stPer; k++) {
        const u = ((t * 0.36 + k / stPer + si * 0.07) % 1);
        sa[si * 3] = mx + Math.sin(u * 5 + t + k) * 0.032 * amp;
        sa[si * 3 + 1] = my + u * 0.28;
        sa[si * 3 + 2] = mz + Math.cos(u * 4 + k) * 0.022 * amp;
        si++;
      }
    }
    steamGeo.attributes.position.needsUpdate = true;

    // Gentle instanced plant breeze sway (all 5 potted plants = 3 draw calls total!)
    if (amp > 0) for (const p of swayingPlants) p.apply(t, amp);

    // Office cat breathing + gentle head peek (2 draw calls total!)
    miu.body.scale.y = 1 + Math.sin(t * 2.4) * 0.04 * amp;
    miu.head.rotation.y = Math.sin(t * 0.8) * 0.24 * amp;
    miu.head.rotation.z = Math.sin(t * 1.3) * 0.07 * amp;

    // QA room glass LED strip (green for QA PASS / normal, pulsing crimson for QA FAIL!)
    const isFail = eventMode === 'qafail';
    const isPass = eventMode === 'highfive';
    qaLedMat.color.set(isFail ? (Math.sin(t * 7) > -0.1 ? 0xf43f5e : 0x9f1239) : isPass ? 0x10f2a0 : 0x34d399);

    // Event sprites & high-five celebration confetti!
    chatBubble.visible = eventMode === 'chat';
    if (chatBubble.visible) chatBubble.position.y = 2.02 + Math.sin(t * 2.5) * 0.045 * amp;
    hfBadge.visible = isPass;
    confPts.visible = isPass;
    if (isPass) {
      hfBadge.position.y = 2.20 + Math.sin(t * 4.5) * 0.035 * amp;
      const ca = confGeo.attributes.position.array;
      for (let i = 0; i < confN; i++) {
        const [vx, vy, vz, off] = confVel[i];
        const u = (t * 0.72 + off) % 1;
        ca[i * 3] = -1.17 + vx * u;
        ca[i * 3 + 1] = 1.48 + vy * u - 1.55 * u * u;
        ca[i * 3 + 2] = -0.05 + vz * u;
      }
      confGeo.attributes.position.needsUpdate = true;
    }

    // Refresh scrolling code screens (~4 Hz — 1 single atlas upload!)
    if (t - lastScrDraw > 0.28) {
      lastScrDraw = t;
      drawScreens(t);
    }
    // Refresh window sky (~2 Hz or on day/night flip)
    const sn = nightBlend > 0.5 ? 1 : 0;
    if (sn !== lastSkyNight || t - lastSkyDraw > 0.6) {
      lastSkyNight = sn; lastSkyDraw = t; sky.draw(nightBlend, t);
    }
  }

  return {
    group,
    isLoaded: () => roomLoaded,
    updateWhiteboard,
    update,
    dispose() { for (const d of disp) d?.dispose?.(); group.clear(); },
  };
}
