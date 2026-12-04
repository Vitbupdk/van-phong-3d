// M1 Full Vibrant Office — Cycles baked Day/Night (1 DC) + 9 zones (§4) + §3b props.
import * as THREE from 'three';
import { mergeBoxGeometries } from './geometry-batch.js';
import { M1_DESKS, rot2 } from './life-fsm.js';

const mkCan = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const mkTex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const mkBoxes = (rows) => mergeBoxGeometries(rows.map(([x, y, z, w, h, d, color = '#ffffff', ry = 0]) => ({ x, y, z, w, h, d, color, ry })), THREE);
const FONT = 'system-ui,sans-serif';

export function getVietnamRhythm(d = new Date()) {
  const h = (d.getUTCHours() + 7) % 24;
  if (h >= 8 && h < 9) return `${h}h VN · Họp đứng bảng trắng`;
  if (h >= 12 && h < 13) return `${h}h VN · Ăn trưa chung pantry`;
  if (h === 15) return `${h}h VN · Giải lao thể dục 1p`;
  if (h >= 22 || h < 6) return `${String(h).padStart(2, '0')}h VN · Ca đêm đèn ấm`;
  return `${String(h).padStart(2, '0')}h VN · Giờ làm việc ban ngày`;
}

export function makeSoftDotTex(inner = 'rgba(255,255,255,0.92)', outer = 'rgba(255,255,255,0)') {
  const [c, g] = mkCan(64, 64);
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, inner); gr.addColorStop(0.55, inner.replace(/[\d.]+\)$/, '0.32)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function mergeAtlasQuads(items, cols, rows, pad = 0.008) {
  const pos = []; const uv = []; const idx = [];
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion();
  const e = new THREE.Euler(); const p = new THREE.Vector3(); const v = new THREE.Vector3(); const s = new THREE.Vector3(1, 1, 1);
  items.forEach(({ w, h, x, y, z, rx = 0, ry = 0, rz = 0, col, row }, qi) => {
    e.set(rx, ry, rz, 'YXZ'); q.setFromEuler(e); p.set(x, y, z); m.compose(p, q, s);
    const hw = w * 0.5; const hh = h * 0.5;
    const u0 = (col + pad) / cols; const u1 = (col + 1 - pad) / cols;
    const v0 = (rows - 1 - row + pad) / rows; const v1 = (rows - row - pad) / rows;
    for (const [cx, cy, cu, cv] of [[-hw, hh, u0, v1], [hw, hh, u1, v1], [-hw, -hh, u0, v0], [hw, -hh, u1, v0]]) {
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

function makeWindowSky() {
  const [c, g] = mkCan(512, 320); const tex = mkTex(c);
  const blds = [[8,180,44,140],[56,134,52,186],[114,162,40,158],[160,104,58,216],[224,142,46,178],[276,94,58,226],[340,132,48,188],[394,116,54,204],[454,154,50,166]];
  const draw = (nb, t) => {
    const gr = g.createLinearGradient(0, 0, 0, 320);
    const stops = nb > 0.5 ? ['#0a1030', '#1e2964', '#5a2d6e'] : ['#0ea5e9', '#7dd3fc', '#fde68a'];
    gr.addColorStop(0, stops[0]); gr.addColorStop(0.52, stops[1]); gr.addColorStop(1, stops[2]);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
    if (nb > 0.5) {
      g.fillStyle = '#fef08a'; g.beginPath(); g.arc(388, 58, 20, 0, 6.29); g.fill();
      g.fillStyle = '#0e163d'; g.beginPath(); g.arc(396, 52, 17, 0, 6.29); g.fill();
      for (let i = 0; i < 36; i++) { g.fillStyle = `rgba(255,255,255,${0.45 + 0.5 * Math.abs(Math.sin(t * 1.4 + i))})`; g.fillRect((i * 71) % 504, (i * 37) % 120, 2.3, 2.3); }
    } else {
      const sg = g.createRadialGradient(118, 68, 8, 118, 68, 96);
      sg.addColorStop(0, 'rgba(255,248,196,.98)'); sg.addColorStop(1, 'rgba(255,224,130,0)');
      g.fillStyle = sg; g.fillRect(10, 0, 220, 170);
      g.fillStyle = 'rgba(255,255,255,.92)';
      for (const [bx, cy, s] of [[80, 62, 22], [250, 48, 26], [405, 84, 19]]) {
        const cx = ((bx + t * 8) % 580) - 35;
        g.beginPath(); g.arc(cx, cy, s, 0, 6.29); g.arc(cx + s * 0.9, cy - 3, s * 0.8, 0, 6.29); g.arc(cx - s * 0.8, cy + 4, s * 0.68, 0, 6.29); g.fill();
      }
    }
    blds.forEach(([x, y, w, h], bi) => {
      g.fillStyle = nb > 0.5 ? (bi % 2 ? '#121b42' : '#1d295c') : (bi % 3 === 0 ? '#7ab2de' : bi % 2 ? '#95c5e8' : '#b7d4ee');
      g.fillRect(x, y, w, h);
      for (let r = 0; r < ((h - 14) / 14) | 0; r++) for (let cl = 0; cl < ((w - 10) / 11) | 0; cl++) {
        if ((bi * 11 + r * 7 + cl * 5) % 4 === 0) continue;
        g.fillStyle = nb > 0.5 ? ((r + cl + bi) % 4 === 0 ? '#67e8f9' : (r + bi) % 5 === 0 ? '#f472b6' : '#fde047') : 'rgba(255,252,240,.65)';
        g.fillRect(x + 6 + cl * 11, y + 7 + r * 14, 6, 8);
      }
    });
    g.fillStyle = nb > 0.5 ? '#0f2e28' : '#43aa72';
    for (let i = 0; i < 13; i++) { g.beginPath(); g.arc(i * 44, 316, 26 + (i % 3) * 9, 0, 6.29); g.fill(); }
    tex.needsUpdate = true;
  };
  draw(0, 0);
  return { tex, draw };
}

function makePill(w, h, bg, border, fg, text, px = 24, tail = false) {
  const [c, g] = mkCan(w, h); const bh = tail ? h - 22 : h - 14;
  g.fillStyle = bg; g.beginPath(); g.roundRect(8, 7, w - 16, bh, 22); g.fill();
  g.strokeStyle = border; g.lineWidth = 4; g.stroke();
  if (tail) { g.beginPath(); g.moveTo(w * 0.5 - 12, bh + 7); g.lineTo(w * 0.5, h - 2); g.lineTo(w * 0.5 + 12, bh + 7); g.fill(); }
  g.fillStyle = fg; g.font = `800 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w * 0.5, 7 + bh * 0.5);
  return mkTex(c);
}

export function buildM1Office(scene, gltfLoader, { isMobile = false } = {}) {
  const group = new THREE.Group(); scene.add(group);
  const disp = []; const keep = (x) => (disp.push(x), x);
  const tl = new THREE.TextureLoader();

  // 1. Cycles baked full office (1 DC) + warm vibrant daylight lift
  const tDay = keep(tl.load('./assets/models/m1/bake_day.webp'));
  const tNight = keep(tl.load('./assets/models/m1/bake_night.webp'));
  for (const t of [tDay, tNight]) { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = isMobile ? 2 : 4; }
  const uNight = { value: 0 };
  const bakedMat = keep(new THREE.ShaderMaterial({
    uniforms: { tDay: { value: tDay }, tNight: { value: tNight }, uNight },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDay,tNight;uniform float uNight;varying vec2 vUv;void main(){
      vec3 d=pow(max(texture2D(tDay,vUv).rgb,vec3(0.)),vec3(2.2))*vec3(1.06,1.015,0.94);
      vec3 n=pow(max(texture2D(tNight,vUv).rgb,vec3(0.)),vec3(2.2));
      vec3 c=mix(d,n,uNight);float l=dot(c,vec3(.299,.587,.114));
      gl_FragColor=vec4(max(mix(vec3(l),c,mix(1.26,1.18,uNight)),vec3(0.)),1.);
      #include <colorspace_fragment>
    }`,
    toneMapped: false,
  }));
  let roomLoaded = false;
  gltfLoader.load('./assets/models/m1/room_baked.glb', (gltf) => {
    gltf.scene.traverse((o) => { if (o.isMesh) { o.material = bakedMat; o.castShadow = o.receiveShadow = false; } });
    group.add(gltf.scene); roomLoaded = true;
  }, undefined, (e) => console.warn('m1 load:', e?.message || e));

  // 2. Skybox + merged 6x2 golden sunbeams (2 DC)
  const sky = makeWindowSky(); keep(sky.tex);
  const skyM = new THREE.Mesh(keep(new THREE.PlaneGeometry(4.45, 2.65)), keep(new THREE.MeshBasicMaterial({ map: sky.tex, toneMapped: false })));
  skyM.position.set(-6.44, 1.66, -0.40); skyM.rotation.y = Math.PI * 0.5; group.add(skyM);

  const [sunC, sg] = mkCan(256, 512);
  sg.save(); sg.filter = 'blur(4px)';
  const sfg = sg.createLinearGradient(0, 0, 256, 0);
  sfg.addColorStop(0, 'rgba(255,228,142,.56)'); sfg.addColorStop(0.68, 'rgba(255,218,128,.26)'); sfg.addColorStop(1, 'rgba(255,218,128,0)');
  sg.fillStyle = sfg;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) sg.fillRect(10 + c * 118, 8 + r * 41, 102, 31);
  sg.restore();
  const bgr = sg.createLinearGradient(0, 256, 0, 512);
  bgr.addColorStop(0, 'rgba(255,232,158,.24)'); bgr.addColorStop(0.55, 'rgba(255,222,140,.08)'); bgr.addColorStop(1, 'rgba(255,222,140,0)');
  sg.fillStyle = bgr; for (let i = 0; i < 6; i++) sg.fillRect(6 + i * 42, 256, 33, 256);
  const sunMat = keep(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(sunC)), transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const sunAll = new THREE.Mesh(keep(mergeAtlasQuads([
    { w: 6.4, h: 4.1, x: -2.95, y: 0.021, z: -0.05, rx: -Math.PI * 0.5, rz: -0.14, col: 0, row: 0 },
    { w: 4.1, h: 5.5, x: -3.55, y: 1.32, z: -0.25, rx: 1.02, ry: Math.PI * 0.5, col: 0, row: 1 },
  ], 1, 2, 0.004)), sunMat);
  group.add(sunAll);

  // 3. Clean QA & balcony glass + sleek compact corner status beacon (no thick green bar!) + server LEDs
  group.add(new THREE.Mesh(keep(mkBoxes([
    [3.36, 1.18, -3.55, 0.016, 2.28, 1.54], [4.72, 1.18, -1.48, 2.68, 2.28, 0.016],
    [-5.00, 0.45, 4.18, 2.08, 0.78, 0.016], [-6.06, 0.45, 3.05, 0.016, 0.78, 2.22],
  ])), keep(new THREE.MeshPhongMaterial({ color: 0xdff8ff, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.19, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))));
  group.add(new THREE.Mesh(keep(mkBoxes([
    [3.36, 1.04, -3.55, 0.02, 0.24, 1.54], [4.72, 1.04, -1.48, 2.68, 0.24, 0.02],
  ])), keep(new THREE.MeshBasicMaterial({ color: 0xe6f8fc, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }))));
  const qaBeaconMat = keep(new THREE.MeshBasicMaterial({ color: 0x10b981, toneMapped: false }));
  const qaBeacon = new THREE.Mesh(keep(new THREE.SphereGeometry(0.088, 12, 10)), qaBeaconMat);
  qaBeacon.position.set(3.36, 2.47, -1.48); group.add(qaBeacon);

  const leds = [];
  for (const sz of [-0.55, 0.35]) for (let u = 0; u < 5; u++) {
    leds.push([5.38, 0.4 + u * 0.28, sz - 0.16, 0.018, 0.032, 0.08, u % 3 === 0 ? '#34d399' : u % 2 ? '#38bdf8' : '#facc15']);
    leds.push([5.38, 0.4 + u * 0.28, sz + 0.10, 0.018, 0.024, 0.16, '#2dd4bf']);
  }
  group.add(new THREE.Mesh(keep(mkBoxes(leds)), keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))));

  // 4. All 14 animated monitor screens in 1 4x4 atlas (1 DC)
  const scrList = [
    ['U', 0.39, 0.94, 0.17, 0.34, 0.50, 0.26, '#3b82f6', 'U · dev'],
    ['Vit', 0.39, 0.94, 0.17, 0.34, 0.50, 0.26, '#f59e0b', 'Vit · eye'],
    ['Bup', 0.39, 0.94, 0.17, 0.34, 0.50, 0.26, '#8b5cf6', 'Bup · 3D'],
    ['Lumi', 0.39, 0.94, 0.17, 0.34, 0.50, 0.26, '#10b981', 'Lumi · doc'],
    ['Aria', 0.39, 0.94, 0.17, 0.34, 0.50, 0.26, '#f97316', 'Aria · bld'],
    ['QA', 0.39, 0.94, 0.17, 0.34, 0.50, 0.26, '#06b6d4', 'QA · test'],
    ['Bep', -0.64, 0.93, 0.16, -0.36, 0.46, 0.23, '#ec4899', 'Bep · plan'],
    ['Bep', 0.64, 0.93, 0.16, 0.36, 0.46, 0.23, '#38bdf8', 'NEXT · hub'],
    ['AntiHome', -0.54, 0.94, 0.17, -0.34, 0.43, 0.24, '#6366f1', 'R4 · logs'],
    ['AntiHome', 0.00, 0.89, 0.24, 0.00, 0.42, 0.18, '#34d399', 'R4 · core'],
    ['AntiHome', 0.54, 0.94, 0.17, 0.34, 0.43, 0.24, '#f472b6', 'R4 · api'],
    ['Mate20X', 0.28, 0.93, 0.14, 0.24, 0.42, 0.22, '#14b8a6', 'M20X · 24h'],
    ['AntiWork', 0.02, 0.89, 0.10, 0.00, 0.35, 0.21, '#0ea5e9', 'AW · vpn'],
  ];
  const [scrC, scrG] = mkCan(512, 512); const scrTex = keep(mkTex(scrC));
  const scrQ = scrList.map(([id, lx, ly, lz, lry, mw, mh], i) => {
    const [dx, dz, dry] = M1_DESKS[id]; const [wx, wz] = rot2(dx, dz, dry, lx, lz); const ry = dry + lry;
    return { w: mw, h: mh, x: wx - Math.sin(ry) * 0.016, y: ly, z: wz - Math.cos(ry) * 0.016, ry: ry + Math.PI, col: i % 4, row: i >> 2 };
  });
  scrQ.push({ w: 0.76, h: 0.32, x: 2.20, y: 0.46, z: 4.02, ry: Math.PI, col: 1, row: 3 });
  group.add(new THREE.Mesh(keep(mergeAtlasQuads(scrQ, 4, 4, 0.015)), keep(new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false }))));
  let remoteOff = false;
  const drawScreens = (t) => {
    scrList.forEach(([id, , , , , , , ac, tt], i) => {
      const ox = (i % 4) * 128; const oy = (i >> 2) * 128;
      const off = id === 'AntiWork' && remoteOff;
      scrG.fillStyle = off ? '#090d16' : '#0f1b33'; scrG.fillRect(ox, oy, 128, 128);
      if (off) { scrG.fillStyle = '#475569'; scrG.font = '700 11px monospace'; scrG.fillText('OFFLINE', ox + 36, oy + 68); return; }
      scrG.fillStyle = ac; scrG.fillRect(ox, oy, 128, 18);
      scrG.fillStyle = '#0f172a'; scrG.font = '800 10px monospace'; scrG.fillText(tt, ox + 6, oy + 12);
      const sh = Math.floor(t * 1.9 + i) % 5;
      for (let r = 0; r < 5; r++) {
        scrG.fillStyle = (r + sh) % 3 === 0 ? ac : r % 2 ? '#e2e8f0' : '#64748b';
        scrG.fillRect(ox + 8, oy + 28 + r * 18, 28 + (((r + sh) * 29 + i * 17) % 68), 8);
      }
      scrG.fillStyle = '#38bdf8'; scrG.fillRect(ox + 102, oy + 44, 16, 20 + Math.round(36 * (0.5 + 0.5 * Math.sin(t * 2 + i))));
    });
    scrG.fillStyle = '#1b1145'; scrG.fillRect(128, 384, 128, 128);
    scrG.fillStyle = '#f472b6'; scrG.fillRect(140, 432 + Math.sin(t * 4) * 22, 10, 32);
    scrG.fillStyle = '#34d399'; scrG.fillRect(234, 432 - Math.sin(t * 4) * 22, 10, 32);
    scrG.fillStyle = '#fde047'; scrG.beginPath(); scrG.arc(192 + Math.cos(t * 4) * 34, 448 + Math.sin(t * 6) * 26, 7, 0, 6.29); scrG.fill();
    scrTex.needsUpdate = true;
  };
  drawScreens(0);

  // 5. Flush wall-mounted Planning Whiteboard + Notice Board + Brand Sign (zero center obstruction!)
  const [wallC, wg] = mkCan(1024, 512); const wallTex = keep(mkTex(wallC));
  group.add(new THREE.Mesh(keep(mergeAtlasQuads([
    { w: 2.02, h: 1.02, x: -0.95, y: 1.66, z: -4.308, col: 0, row: 0 },
    { w: 1.16, h: 0.88, x: 1.68, y: 1.64, z: -4.305, col: 1, row: 0 },
  ], 2, 1, 0.006)), keep(new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false }))));
  const brand = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.14, 0.31)), keep(new THREE.MeshBasicMaterial({ map: keep(makePill(560, 86, '#36271d', '#f4c44e', '#fff6dc', '✦  MUSE NEXT · STUDIO 3D  ✦', 32)), toneMapped: false })));
  brand.position.set(0.38, 2.48, -4.31); group.add(brand);

  function updateWhiteboard(data, evLabel, night) {
    wg.fillStyle = night ? '#fdf5e6' : '#fffdf8'; wg.fillRect(0, 0, 512, 512);
    wg.fillStyle = '#f06595'; wg.fillRect(0, 0, 512, 74);
    wg.fillStyle = '#fff'; wg.font = `800 26px ${FONT}`; wg.textAlign = 'left'; wg.textBaseline = 'middle';
    wg.fillText('KẾ HOẠCH CHỊ BẸP · 10 AGENT', 20, 38);
    for (const [ref, txt, col, rot, nx, ny] of [
      ['T-12', 'UI 3D', '#fef08a', -0.04, 24, 108], ['T-15', 'Nghiên cứu', '#bfdbfe', 0.03, 146, 106],
      ['T-10', 'QA ĐẠT ✓', '#bbf7d0', -0.02, 268, 108], ['T-11', 'Chờ duyệt', '#fbcfe8', 0.04, 388, 106],
    ]) {
      wg.save(); wg.translate(nx + 48, ny + 58); wg.rotate(rot);
      wg.fillStyle = 'rgba(15,23,42,.12)'; wg.fillRect(-44, -46, 96, 108);
      wg.fillStyle = col; wg.fillRect(-48, -50, 96, 108);
      wg.fillStyle = '#1e293b'; wg.font = `800 24px ${FONT}`; wg.fillText(ref, -36, -12);
      wg.font = `700 15px ${FONT}`; wg.fillText(txt, -36, 26); wg.restore();
    }
    wg.fillStyle = '#e0f2fe'; wg.beginPath(); wg.roundRect(22, 266, 468, 76, 16); wg.fill();
    wg.fillStyle = '#0f172a'; wg.font = `800 22px ${FONT}`; wg.fillText(`▶ ${evLabel}`, 38, 305);
    wg.fillStyle = '#475569'; wg.font = `700 20px ${FONT}`; wg.fillText(`⏰ ${getVietnamRhythm()}`, 26, 392);
    const st = data?.counts?.states || {};
    wg.fillStyle = '#059669'; wg.font = `800 21px ${FONT}`;
    wg.fillText(`● Làm: ${st.working || 0}   ● QA: ${st.reviewing || 0}   ● Rảnh: ${st.idle || 0}`, 26, 452);

    wg.fillStyle = '#e2b07e'; wg.fillRect(512, 0, 512, 512);
    wg.fillStyle = '#1e293b'; wg.fillRect(528, 18, 480, 70);
    wg.fillStyle = '#fef3c7'; wg.font = `800 28px ${FONT}`; wg.fillText('📌 BẢNG THÔNG BÁO', 554, 54);
    const wn = st.waiting_operator || 1; const bn = st.blocked || 1;
    wg.fillStyle = '#fffbeb'; wg.beginPath(); wg.roundRect(540, 114, 456, 154, 16); wg.fill();
    wg.fillStyle = '#ef4444'; wg.beginPath(); wg.arc(602, 190, 38, 0, 6.29); wg.fill();
    wg.fillStyle = '#fff'; wg.font = `900 38px ${FONT}`; wg.textAlign = 'center'; wg.fillText(String(wn + bn), 602, 192);
    wg.textAlign = 'left'; wg.fillStyle = '#991b1b'; wg.font = `800 24px ${FONT}`; wg.fillText(`Chờ duyệt: ${wn}`, 660, 168);
    wg.fillStyle = '#b45309'; wg.fillText(`Cảnh báo kẹt: ${bn}`, 660, 212);
    wg.fillStyle = '#ecfdf5'; wg.beginPath(); wg.roundRect(540, 294, 456, 186, 16); wg.fill();
    wg.fillStyle = '#065f46'; wg.font = `800 23px ${FONT}`;
    wg.fillText('● PC Nhà: ONLINE', 568, 352); wg.fillText('● Mate 20X: 24/7 OK', 568, 404);
    wg.fillStyle = '#475569'; wg.font = `700 18px ${FONT}`; wg.fillText('Chỉ đọc · Duyệt trên Telegram', 568, 450);
    wallTex.needsUpdate = true;
  }

  // 6. In-room flush floor zone badges (100% strictly inside 12.4x8.8m slab, 1 DC!)
  const zones = [
    ['PANTRY · CÀ PHÊ', '#e76f51', -4.68, -2.08], ['DÃY BÀN MAKER', '#0d9488', -0.45, -3.50],
    ['PHÒNG QA', '#0891b2', 4.68, -1.72], ['KỸ SƯ R4', '#4f46e5', 2.85, 0.44],
    ['PHÒNG MÁY 24/7', '#0f766e', 4.98, 0.94], ['ĐIỀU PHỐI · BẸP', '#db2777', -1.65, 2.76],
    ['LÀM TỪ XA', '#0284c7', -4.90, 0.34], ['BAN CÔNG (§3b)', '#d97706', -4.98, 2.08],
    ['THỂ DỤC (§3b)', '#e11d48', -2.42, 4.18], ['NGỦ TRƯA (§3b)', '#7c3aed', -0.05, 4.18],
    ['SOFA · GAME', '#c2410c', 2.20, 2.04], ['BÓNG BÀN (§3b)', '#1d4ed8', 4.88, 4.18],
  ];
  const [zC, zg] = mkCan(1024, 192);
  zones.forEach(([txt, col], i) => {
    const ox = (i % 4) * 256; const oy = (i >> 2) * 64;
    zg.fillStyle = 'rgba(255,252,245,.92)'; zg.beginPath(); zg.roundRect(ox + 8, oy + 8, 240, 48, 22); zg.fill();
    zg.strokeStyle = col; zg.lineWidth = 4; zg.stroke();
    zg.fillStyle = col; zg.beginPath(); zg.arc(ox + 32, oy + 32, 9, 0, 6.29); zg.fill();
    zg.fillStyle = '#0f172a'; zg.font = `800 20px ${FONT}`; zg.textAlign = 'left'; zg.textBaseline = 'middle';
    zg.fillText(txt, ox + 49, oy + 33);
  });
  group.add(new THREE.Mesh(keep(mergeAtlasQuads(zones.map(([, , x, z], i) => ({
    w: 1.20, h: 0.29, x, y: 0.024, z, rx: -Math.PI * 0.5, col: i % 4, row: i >> 2,
  })), 4, 3, 0.012)), keep(new THREE.MeshBasicMaterial({ map: keep(mkTex(zC)), transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false }))));

  // 7. 7 instanced swaying Poly Haven CC0 plants (3 DC total!)
  const swaying = [];
  gltfLoader.load('./assets/models/props/potted_plant_02.glb', (gltf) => {
    const ro = gltf.scene; ro.updateMatrixWorld(true);
    const bx = new THREE.Box3().setFromObject(ro); const sz = new THREE.Vector3(); const ct = new THREE.Vector3();
    bx.getSize(sz); bx.getCenter(ct); const md = Math.max(sz.x, sz.y, sz.z, 0.01);
    const slots = [
      [-5.58, 0.04, 1.25, 0.4, 1.32, 0], [-3.78, 0.04, -3.55, 1.2, 0.96, 1.1], [3.00, 0.04, -3.72, -0.5, 1.05, 2.2],
      [5.65, 0.04, -1.92, 0.8, 1.04, 3], [3.68, 0.04, 1.52, -0.9, 1.12, 3.8], [0.82, 0.04, 3.75, 0.2, 1.06, 4.7], [-4.22, 0.04, 3.62, -0.3, 1.28, 5.4],
    ];
    const ms = []; ro.traverse((o) => { if (o.isMesh) ms.push(o); });
    const dmy = new THREE.Object3D(); const offM = new THREE.Matrix4().makeTranslation(-ct.x, -bx.min.y, -ct.z);
    const parts = ms.map((s) => {
      const m = new THREE.MeshLambertMaterial({ map: s.material.map, color: s.material.color, alphaTest: s.material.alphaTest || (s.material.transparent ? 0.45 : 0), side: s.material.side, toneMapped: false });
      const im = new THREE.InstancedMesh(s.geometry, keep(m), slots.length); im.frustumCulled = false; group.add(im);
      return { im, lm: offM.clone().multiply(s.matrixWorld) };
    });
    const tmp = new THREE.Matrix4();
    const apply = (t, amp) => {
      slots.forEach(([x, y, z, ry, ts, ph], i) => {
        dmy.position.set(x, y, z); dmy.rotation.set(Math.cos(t * 0.95 + ph) * 0.016 * amp, ry, Math.sin(t * 1.25 + ph) * 0.024 * amp);
        dmy.scale.setScalar(ts / md); dmy.updateMatrix();
        for (const { im, lm } of parts) { tmp.copy(dmy.matrix).multiply(lm); im.setMatrixAt(i, tmp); }
      });
      for (const { im } of parts) im.instanceMatrix.needsUpdate = true;
    };
    apply(0, 0); swaying.push(apply);
  }, undefined, () => {});

  // 8. Particles: dust, fairy halos, coffee steam, confetti
  const dot = keep(makeSoftDotTex('rgba(255,244,205,.95)', 'rgba(255,244,205,0)'));
  const dustN = isMobile ? 16 : 30; const dPos = new Float32Array(dustN * 3); const dSeed = [];
  for (let i = 0; i < dustN; i++) { const s = [-5.6 + Math.random() * 5.2, 0.4 + Math.random() * 2.2, -2 + Math.random() * 3.6, Math.random() * 6.28, 0.32 + Math.random() * 0.4]; dPos.set(s.slice(0, 3), i * 3); dSeed.push(s); }
  const dGeo = keep(new THREE.BufferGeometry()); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dMat = keep(new THREE.PointsMaterial({ map: dot, color: 0xffe494, size: 0.11, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const dustPts = new THREE.Points(dGeo, dMat); group.add(dustPts);

  const fa = [];
  for (let i = 0; i < 17; i++) { const u = i / 16; fa.push(-5.6 + u * 11.2, 3.04 - Math.abs(Math.sin(u * Math.PI * 4)) * 0.22, -3.74); }
  for (let i = 0; i < 9; i++) { const u = i / 8; fa.push(-5.54, 3.04 - Math.abs(Math.sin(u * Math.PI * 2)) * 0.18, -3.8 + u * 5.2); }
  const fGeo = keep(new THREE.BufferGeometry()); fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fa, 3));
  const fMat = keep(new THREE.PointsMaterial({ map: dot, color: 0xffd166, size: 0.28, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  group.add(new THREE.Points(fGeo, fMat));

  const mugs = [[-2.07, 0.86, 1.98], [-2.40, 0.85, -2.61], [-0.50, 0.85, -2.61], [-1.90, 0.85, -0.51], [-5.05, 1.18, -3.92]];
  const stPos = new Float32Array(mugs.length * 9); const stGeo = keep(new THREE.BufferGeometry());
  stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
  group.add(new THREE.Points(stGeo, keep(new THREE.PointsMaterial({ map: dot, color: 0xffffff, size: 0.13, transparent: true, opacity: 0.34, depthWrite: false }))));

  const confN = 28; const cPos = new Float32Array(confN * 3); const cCol = new Float32Array(confN * 3); const cVel = [];
  const pal = [0xec4899, 0xfacc15, 0x10b981, 0x38bdf8, 0xa855f7, 0xf97316]; const tc = new THREE.Color();
  for (let i = 0; i < confN; i++) {
    tc.set(pal[i % pal.length]); cCol.set([tc.r, tc.g, tc.b], i * 3);
    const a = (i / confN) * 6.283; cVel.push([Math.cos(a) * (0.45 + (i % 4) * 0.22), 1.15 + (i % 5) * 0.28, Math.sin(a) * (0.45 + (i % 3) * 0.25), (i * 0.11) % 1]);
  }
  const cGeo = keep(new THREE.BufferGeometry());
  cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3)); cGeo.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
  const confPts = new THREE.Points(cGeo, keep(new THREE.PointsMaterial({ size: 0.115, vertexColors: true, transparent: true, opacity: 0.96, depthWrite: false, toneMapped: false })));
  confPts.visible = false; group.add(confPts);

  // 9. Alive props: ping-pong ball, flying dossier (maker->QA), roaming cat Miu, event sprites
  const ppBall = new THREE.Mesh(keep(new THREE.SphereGeometry(0.036, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: 0xff9f1c, toneMapped: false })));
  group.add(ppBall);
  const dossier = new THREE.Mesh(keep(new THREE.BoxGeometry(0.24, 0.032, 0.18)), keep(new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false })));
  group.add(dossier);

  const cat = new THREE.Group(); cat.position.set(-4.88, 0.085, 0.92);
  const catMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, toneMapped: false }));
  const catBody = new THREE.Mesh(keep(mkBoxes([[0,0.11,0,0.25,0.19,0.34,'#f4a259'],[0,0.08,0.12,0.16,0.12,0.12,'#fff5e8'],[-0.07,0.04,0.19,0.06,0.06,0.09,'#fff5e8'],[0.07,0.04,0.19,0.06,0.06,0.09,'#fff5e8'],[0,0.15,-0.22,0.046,0.046,0.24,'#e07a38']])), catMat);
  const catHead = new THREE.Mesh(keep(mkBoxes([[0,0,0,0.22,0.17,0.19,'#f7b267'],[0,-0.03,0.085,0.11,0.06,0.04,'#fff5e8'],[-0.07,0.105,-0.01,0.055,0.075,0.045,'#e07a38',0.15],[0.07,0.105,-0.01,0.055,0.075,0.045,'#e07a38',-0.15],[-0.048,0.015,0.096,0.026,0.026,0.01,'#1e293b'],[0.048,0.015,0.096,0.026,0.026,0.01,'#1e293b'],[0,-0.015,0.102,0.026,0.018,0.01,'#ff5c8a']])), catMat);
  catHead.position.set(0, 0.24, 0.14); cat.add(catBody, catHead); group.add(cat);

  const mkSp = (tex, sx, sy, x, y, z, ro = 14) => {
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(tex), transparent: true, depthTest: false, toneMapped: false })));
    sp.scale.set(sx, sy, 1); sp.position.set(x, y, z); sp.renderOrder = ro; group.add(sp); return sp;
  };
  const chatSp = mkSp(makePill(256, 92, 'rgba(255,255,255,.95)', '#10b981', '#0f172a', '☕ Tán dóc · •••', 24, true), 1.12, 0.40, -4.70, 2.02, -3.10);
  const hfSp = mkSp(makePill(336, 88, 'rgba(6,95,70,.96)', '#34d399', '#ecfdf5', '★ QA ĐẠT · Đập tay!', 26), 1.38, 0.36, -0.14, 2.22, 0.76, 15);
  const zzzSp = mkSp(makePill(208, 72, 'rgba(91,33,182,.92)', '#c084fc', '#faf5ff', '💤 Zzz · quota', 21), 0.88, 0.30, -0.35, 1.18, 3.64);
  hfSp.visible = zzzSp.visible = false;

  let lastScr = -1; let lastSky = -1; let lastSkyN = -1;
  function update(t, nb, evMode, amp, fl = {}) {
    uNight.value = nb; remoteOff = Boolean(fl.remoteOffline);
    const dv = Math.max(0, 1 - nb * 1.35);
    sunAll.visible = dv > 0.02; sunMat.opacity = 0.74 * dv;
    dustPts.visible = dv > 0.05; dMat.opacity = 0.72 * dv;
    fMat.opacity = 0.24 + nb * (0.64 + 0.14 * Math.sin(t * 3.1) * amp); fMat.size = 0.20 + nb * 0.18;
    if (dustPts.visible && amp > 0) {
      for (let i = 0; i < dustN; i++) {
        const [sx, sy, sz, ph, sp] = dSeed[i];
        dPos[i * 3] = sx + Math.sin(t * sp + ph) * 0.18; dPos[i * 3 + 1] = sy + Math.cos(t * sp * 0.8 + ph) * 0.12; dPos[i * 3 + 2] = sz + Math.sin(t * sp * 0.6 + ph * 1.7) * 0.14;
      }
      dGeo.attributes.position.needsUpdate = true;
    }
    let si = 0;
    for (const [mx, my, mz] of mugs) for (let k = 0; k < 3; k++) {
      const u = (t * 0.36 + k / 3 + si * 0.07) % 1;
      stPos[si * 3] = mx + Math.sin(u * 5 + t + k) * 0.03 * amp; stPos[si * 3 + 1] = my + u * 0.27; stPos[si * 3 + 2] = mz + Math.cos(u * 4 + k) * 0.02 * amp; si++;
    }
    stGeo.attributes.position.needsUpdate = true;
    if (amp > 0) for (const fn of swaying) fn(t, amp);

    const cc = (t * 0.055) % 1;
    if (cc < 0.65 || amp === 0) { cat.position.set(-4.88, 0.085, 0.92); cat.rotation.y = 0.72; }
    else { const p = (cc - 0.65) / 0.35; const w = Math.sin(p * Math.PI); cat.position.set(-4.88 + w * 1.35, 0.02 + Math.abs(Math.sin(t * 7)) * 0.02, 0.92 - w * 0.28); cat.rotation.y = p < 0.5 ? 1.38 : -1.76; }
    catBody.scale.y = 1 + Math.sin(t * 2.5) * 0.04 * amp; catHead.rotation.y = Math.sin(t * 0.9) * 0.24 * amp;

    ppBall.visible = Boolean(fl.pingPongActive);
    if (ppBall.visible) {
      const ph = (t * 2.1) % 2; const dir = ph < 1 ? ph : 2 - ph;
      ppBall.position.set(4.88 + Math.sin(t * 4.2) * 0.16, 0.79 + Math.abs(Math.sin(dir * Math.PI * 2)) * 0.26, 2.30 + dir * 1.36);
    }
    const df = (t * 0.24) % 1;
    dossier.visible = evMode !== 'qafail' && evMode !== 'standup' && evMode !== 'trio' && df < 0.55;
    if (dossier.visible) { const u = df / 0.55; dossier.position.set(0.55 + 3.65 * u, 1.05 + Math.sin(u * Math.PI) * 1.15, -0.55 - 1.9 * u); dossier.rotation.set(0.2 * Math.sin(u * 8), u * 6.283, 0.15); }

    const isFail = evMode === 'qafail'; const isPass = evMode === 'highfive';
    qaBeaconMat.color.set(isFail ? (Math.sin(t * 7) > -0.1 ? 0xf43f5e : 0x881337) : isPass ? 0x34d399 : 0x10b981);
    qaBeacon.scale.setScalar(isFail ? 1 + 0.18 * Math.abs(Math.sin(t * 7)) : isPass ? 1.18 : 1);

    chatSp.visible = Boolean(fl.pantryChatActive); if (chatSp.visible) chatSp.position.y = 2.02 + Math.sin(t * 2.4) * 0.04 * amp;
    zzzSp.visible = Boolean(fl.napActive); if (zzzSp.visible) zzzSp.position.y = 1.16 + Math.sin(t * 1.7) * 0.04 * amp;
    hfSp.visible = confPts.visible = isPass;
    if (isPass) {
      hfSp.position.y = 2.22 + Math.sin(t * 4.2) * 0.035 * amp;
      for (let i = 0; i < confN; i++) {
        const [vx, vy, vz, off] = cVel[i]; const u = (t * 0.72 + off) % 1;
        cPos[i * 3] = -0.14 + vx * u; cPos[i * 3 + 1] = 1.50 + vy * u - 1.55 * u * u; cPos[i * 3 + 2] = 0.76 + vz * u;
      }
      cGeo.attributes.position.needsUpdate = true;
    }
    if (t - lastScr > 0.3) { lastScr = t; drawScreens(t); }
    const sn = nb > 0.5 ? 1 : 0;
    if (sn !== lastSkyN || t - lastSky > 0.65) { lastSkyN = sn; lastSky = t; sky.draw(nb, t); }
  }
  return { group, isLoaded: () => roomLoaded, updateWhiteboard, update, dispose() { for (const d of disp) d?.dispose?.(); group.clear(); } };
}
