// Rigged VRM/GLB loader + bind-pose-agnostic quaternion skeletal animator (8 NEXT states).
import * as THREE from 'three';
import { STATE_COLORS, STATE_LABELS } from './constants.js';
import { createPlaceholderFigure } from './avatar-figure.js';

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _box = new THREE.Box3();
const H_MAP = { Bep: 1.66, U: 1.62, Vit: 1.60, Bup: 1.66, Lumi: 1.64, Aria: 1.63, QA: 1.64, AntiHome: 1.72, AntiWork: 1.74, Mate20X: 1.60 };

function createLabelSprite() {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 84;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.96, 0.25, 1);
  sp.renderOrder = 12;
  let last = '';
  function update(meta, ag, night) {
    const st = ag?.state || 'idle';
    const sub = st === 'waiting_operator' ? 'Chờ anh duyệt!'
      : st === 'quota_locked' ? `Hồi ${ag?.quotaReset || 'VN'}`
      : st === 'blocked' ? `Kẹt · ${ag?.taskRef || '!'}`
      : st === 'reviewing' ? `QA · ${ag?.taskRef || ''}`
      : st === 'queued' ? `Chờ · ${ag?.taskRef || ''}`
      : st === 'working' ? `${ag?.taskRef || 'Làm'}${ag?.step ? ` · ${ag.step}` : ''}`
      : STATE_LABELS[st] || st;
    const key = `${meta.name}|${st}|${sub}|${night ? 1 : 0}`;
    if (key === last) return;
    last = key;
    const col = STATE_COLORS[st] || '#94a3b8';
    const alert = st === 'waiting_operator' || st === 'blocked';
    g.clearRect(0, 0, 320, 84);
    g.beginPath(); g.roundRect(8, 8, 304, 68, 22);
    g.fillStyle = st === 'waiting_operator' ? 'rgba(146,64,14,.92)' : st === 'blocked' ? 'rgba(159,18,57,.92)' : night ? 'rgba(15,23,42,.86)' : 'rgba(255,255,255,.90)';
    g.fill();
    g.lineWidth = alert ? 4 : 2.5; g.strokeStyle = col; g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(34, 33, 9, 0, Math.PI * 2); g.fill();
    const dark = night || alert;
    g.fillStyle = dark ? '#f8fafc' : '#0f172a';
    g.font = '700 23px system-ui,sans-serif'; g.textBaseline = 'middle';
    g.fillText(meta.name, 52, 33);
    g.fillStyle = dark ? '#e2e8f0' : '#334155';
    g.font = '600 18px system-ui,sans-serif';
    g.fillText(sub.slice(0, 22), 30, 58);
    tex.needsUpdate = true;
  }
  return { sprite: sp, update, dispose: () => { tex.dispose(); mat.dispose(); } };
}

function createStateProps(accent) {
  const g = new THREE.Group();
  // Magnifying glass (uses crisp transparent glass — NO transmission pass so zero extra scene pass!)
  const mag = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 8, 20), new THREE.MeshStandardMaterial({ color: 0xf5c451, metalness: 0.78, roughness: 0.25 }));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.092, 16), new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.5, roughness: 0.08, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
  const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.15, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 }));
  hdl.position.y = -0.17;
  mag.add(rim, lens, hdl); mag.visible = false; g.add(mag);
  // Orbiting QA sheets
  const papers = new THREE.Group();
  const pGeo = new THREE.BoxGeometry(0.15, 0.2, 0.008);
  const pMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.35, roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const sh = new THREE.Mesh(pGeo, pMat);
    const a = (i / 3) * Math.PI * 2;
    sh.position.set(Math.cos(a) * 0.48, 1.32 + (i % 2) * 0.12, Math.sin(a) * 0.48);
    sh.rotation.set(0.16, -a, 0.1);
    papers.add(sh);
  }
  papers.visible = false; g.add(papers);
  // Blocked ! icon
  const excl = new THREE.Group();
  const eMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false });
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.13, 4, 8), eMat); bar.position.y = 0.11;
  excl.add(bar, new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), eMat));
  excl.position.set(0.30, 1.56, 0.1); excl.visible = false; g.add(excl);
  // Sleeping Zzz orbs
  const zzz = new THREE.Group();
  const zMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.9, toneMapped: false });
  const zOrbs = [0.04, 0.056, 0.072].map((r, i) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), zMat); s.userData.i = i; zzz.add(s); return s; });
  zzz.visible = false; g.add(zzz);
  // Coffee mug
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.09, 10), new THREE.MeshStandardMaterial({ color: accent || '#fff7ed', roughness: 0.32 }));
  cup.visible = false; g.add(cup);
  return { group: g, mag, papers, excl, zzz, zOrbs, cup };
}

function enhanceMaterial(mat) {
  const k = mat.userData?.matKind || '';
  const map = mat.map || null;
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 2; }
  const isEye = k === 'eye';
  const isSkin = k === 'skin' || k === 'faceDetail';
  const isHair = k === 'hair';
  const m = new THREE.MeshStandardMaterial({
    name: mat.name, map, color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
    transparent: mat.transparent,
    alphaTest: mat.alphaTest || (mat.transparent && (isHair || k === 'cloth') ? 0.42 : 0),
    side: isHair || k === 'cloth' ? THREE.DoubleSide : mat.side,
    roughness: isEye ? 0.1 : isSkin ? 0.62 : isHair ? 0.36 : 0.78,
    metalness: isHair ? 0.06 : 0.01,
    envMapIntensity: isEye ? 1.15 : isHair ? 0.72 : 0.48,
  });
  // Balanced warm glow so skin, cheeks & hair retain crisp 3D depth & vibrant color (never washed out!)
  if (map) {
    m.emissive.set(isSkin ? 0xffe8d6 : 0xffffff);
    m.emissiveMap = map;
    m.emissiveIntensity = isEye ? 0.24 : isSkin ? 0.07 : isHair ? 0.04 : 0.03;
  }
  m.userData.base = { em: m.emissiveIntensity, col: m.color.clone(), tr: m.transparent, op: m.opacity };
  return m;
}

export function createAvatarActor(meta, loader, { onLoaded, shadowTex } = {}) {
  const root = new THREE.Group();
  root.userData.agentId = meta.agent_id;
  const ph = createPlaceholderFigure(meta);
  root.add(ph);

  if (shadowTex) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.36, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.014; root.add(sh);
  }
  const ringMat = new THREE.MeshBasicMaterial({ color: meta.color, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.39, 24), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.018;
  root.add(ring);

  const label = createLabelSprite();
  label.sprite.position.set(0, 1.98, 0);
  root.add(label.sprite);

  const props = createStateProps(meta.color);
  root.add(props.group);

  let rig = null; let lastOff = false; let dead = false;
  const sm = {};

  loader.load(`./${meta.modelPath}`, (gltf) => {
    if (dead) return;
    const model = gltf.scene;
    const info = model.userData?.vp3d || {};
    const inner = new THREE.Group();
    if (info.facingZ === -1) inner.rotation.y = Math.PI;
    inner.add(model);
    inner.updateMatrixWorld(true);
    _box.setFromObject(inner);
    const th = H_MAP[meta.agent_id] || 1.64;
    const sc = th / Math.max(0.5, _box.max.y - _box.min.y);
    inner.scale.setScalar(sc);
    inner.position.y = -_box.min.y * sc;
    inner.updateMatrixWorld(true);

    const bones = {}; const mats = []; const byIdx = new Map();
    inner.traverse((o) => {
      if (o.userData?.hb && !bones[o.userData.hb]) {
        const pq = new THREE.Quaternion();
        o.parent?.getWorldQuaternion(pq);
        bones[o.userData.hb] = { n: o, rq: o.quaternion.clone(), pq, pqi: pq.clone().invert() };
      }
      if (o.isMesh) {
        o.userData.agentId = meta.agent_id;
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        o.material = Array.isArray(o.material)
          ? o.material.map((x) => { const em = enhanceMaterial(x); mats.push(em); return em; })
          : (() => { const em = enhanceMaterial(o.material); mats.push(em); return em; })();
        const mi = o.userData?.vp3dMeshIdx;
        if (mi != null) byIdx.set(mi, o);
        else if (o.morphTargetInfluences?.length) byIdx.set(0, o);
      }
    });
    let hy = th * 0.52;
    if (bones.hips) { bones.hips.n.getWorldPosition(_v); hy = _v.y; }
    ph.userData.dispose?.(); root.remove(ph); root.add(inner);
    rig = { inner, bones, mats, byIdx, expr: info.expr || {}, hy, by: inner.position.y, th };
    onLoaded?.(meta.agent_id);
  }, undefined, (e) => console.warn(`GLB load (${meta.agent_id}):`, e?.message || e));

  const sb = (name, rx, ry, rz, k) => {
    const b = rig?.bones?.[name]; if (!b) return;
    let s = sm[name];
    if (!s) s = sm[name] = [rx, ry, rz];
    else { s[0] += (rx - s[0]) * k; s[1] += (ry - s[1]) * k; s[2] += (rz - s[2]) * k; }
    _e.set(s[0], s[1], s[2], 'XYZ'); _q.setFromEuler(_e);
    _q1.copy(b.pqi).multiply(_q).multiply(b.pq).multiply(b.rq);
    b.n.quaternion.copy(_q1);
  };
  const expr = (name, val) => {
    for (const { mi, ti, w } of rig?.expr?.[name] || []) {
      const m = rig.byIdx.get(mi);
      if (m?.morphTargetInfluences && ti < m.morphTargetInfluences.length) m.morphTargetInfluences[ti] = Math.max(0, Math.min(1, val * w));
    }
  };
  const setOff = (off) => {
    if (!rig || off === lastOff) return;
    lastOff = off;
    for (const m of rig.mats) {
      const b = m.userData.base;
      m.color.copy(off ? _v.set(0.35, 0.42, 0.52) && new THREE.Color(0x64748b) : b.col);
      m.emissiveIntensity = off ? 0.01 : b.em;
      m.transparent = off ? true : b.tr;
      m.opacity = off ? 0.36 : b.op;
      m.depthWrite = !off;
      m.needsUpdate = true;
    }
  };

  function updatePose(state, poseMode, moving, t, dt, amp, seatY = 0.45, camDist = 18) {
    ringMat.color.set(STATE_COLORS[state] || meta.color);
    ringMat.opacity = state === 'offline' ? 0.1 : (state === 'waiting_operator' || state === 'blocked' ? 0.55 + 0.25 * Math.sin(t * 5) * amp : 0.3);
    // Keep floating pill readable from far away without overshadowing faces in close-up shots!
    const ls = Math.max(0.58, Math.min(1.28, camDist * 0.068));
    label.sprite.scale.set(0.96 * ls, 0.25 * ls, 1);

    props.mag.visible = props.papers.visible = state === 'reviewing' && !moving;
    props.excl.visible = state === 'blocked' && !moving;
    props.zzz.visible = state === 'quota_locked' && !moving;
    props.cup.visible = state === 'idle' && !moving;

    if (!rig) { ph.position.y = Math.sin(t * 3) * 0.02 * amp; return; }
    setOff(state === 'offline');
    const k = Math.min(1, 1 - Math.exp(-dt * 9));
    const sit = !moving && (poseMode === 'desk' || poseMode === 'sofa') && state !== 'waiting_operator';
    // Sit tall & graceful so shoulders, outfits & typing arms show clearly above desk surface
    const drop = poseMode === 'sofa' ? Math.max(0.24, rig.hy - (seatY + 0.14)) : Math.max(0.20, rig.hy - (seatY + 0.18));
    const ty = sit ? rig.by - drop : rig.by;
    rig.inner.position.y += (ty + (moving ? Math.abs(Math.sin(t * 8.5)) * 0.04 * amp : 0) - rig.inner.position.y) * k;
    label.sprite.position.y = (sit ? rig.th - drop : rig.th) + 0.24 + 0.025 * Math.sin(t * 2.2) * amp;

    for (const m of rig.byIdx.values()) if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0);
    const bc = (t * 0.31 + meta.agent_id.charCodeAt(0) * 0.37) % 1;
    expr('blink', state === 'quota_locked' ? 1 : state === 'offline' ? 0.85 : bc > 0.96 ? Math.sin(((bc - 0.96) / 0.04) * Math.PI) : 0);
    if (state === 'waiting_operator') expr('happy', 0.85);
    else if (state === 'idle') expr('relaxed', 0.65);
    else if (state === 'working') expr('relaxed', 0.3);
    else if (state === 'blocked') expr('sad', 0.8);

    const br = Math.sin(t * 2.1) * 0.022 * amp;
    if (moving) {
      const sw = Math.sin(t * 8.5) * 0.55 * amp;
      sb('hips', 0.05, Math.sin(t * 8.5) * 0.08 * amp, 0, k); sb('spine', 0.06, -sw * 0.1, 0, k); sb('chest', br, 0, 0, k);
      sb('neck', -0.04, 0, 0, k); sb('head', -0.02, 0.04 * Math.sin(t * 2) * amp, 0, k);
      sb('leftUpperLeg', -sw, 0, -0.03, k); sb('leftLowerLeg', Math.max(0, -Math.cos(t * 8.5)) * 0.6 * amp, 0, 0, k);
      sb('rightUpperLeg', sw, 0, 0.03, k); sb('rightLowerLeg', Math.max(0, Math.cos(t * 8.5)) * 0.6 * amp, 0, 0, k);
      sb('leftUpperArm', sw * 0.6, 0, -1.24, k); sb('leftLowerArm', 0, -0.25, 0, k);
      sb('rightUpperArm', -sw * 0.6, 0, 1.24, k); sb('rightLowerArm', 0, 0.25, 0, k);
      return;
    }
    if (state === 'waiting_operator') {
      const wv = Math.sin(t * 7.2) * 0.32 * amp;
      sb('hips', 0, Math.sin(t * 1.8) * 0.05 * amp, 0, k); sb('spine', -0.03, 0, -0.04, k); sb('chest', br, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', -0.04, 0.12 * Math.sin(t * 1.7) * amp, 0.08 * Math.sin(t * 2.4) * amp, k);
      sb('leftUpperLeg', 0, 0, -0.04, k); sb('leftLowerLeg', 0.02, 0, 0, k);
      sb('rightUpperLeg', 0, 0, 0.04, k); sb('rightLowerLeg', 0.02, 0, 0, k);
      sb('leftUpperArm', 0.04, -0.1, -1.2, k); sb('leftLowerArm', 0, -0.35, 0, k);
      sb('rightUpperArm', -0.2, 0.18, -1.06 + wv * 0.28, k); sb('rightLowerArm', 0, 0.2, -0.32 + wv, k);
      return;
    }
    if (sit) {
      const lp = poseMode === 'sofa' ? -1.32 : -1.48; const kp = poseMode === 'sofa' ? 1.2 : 1.44;
      sb('leftUpperLeg', lp, -0.04, -0.05, k); sb('leftLowerLeg', kp, 0, 0, k);
      sb('rightUpperLeg', lp, 0.04, 0.05, k); sb('rightLowerLeg', kp, 0, 0, k);
    } else {
      sb('leftUpperLeg', 0, -0.03, -0.04, k); sb('leftLowerLeg', 0.02, 0, 0, k);
      sb('rightUpperLeg', 0, 0.03, 0.04, k); sb('rightLowerLeg', 0.02, 0, 0, k);
    }
    if (state === 'working') {
      const tl = Math.sin(t * 14) * 0.08 * amp; const tr = Math.sin(t * 14 + 2.2) * 0.08 * amp;
      sb('hips', 0.03, 0, 0, k); sb('spine', 0.08 + br, 0, 0, k); sb('chest', 0.04, 0.04 * Math.sin(t) * amp, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', 0.03 + 0.025 * Math.sin(t * 2.8) * amp, 0.14 * Math.sin(t * 0.9) * amp, 0.03 * Math.sin(t * 1.6) * amp, k);
      sb('leftUpperArm', -0.64 + tl * 0.2, -0.34, -1.16, k); sb('leftLowerArm', -0.28 + tl, -1.32, 0.25, k);
      sb('rightUpperArm', -0.64 + tr * 0.2, 0.34, 1.16, k); sb('rightLowerArm', -0.28 + tr, 1.32, -0.25, k);
    } else if (state === 'reviewing') {
      const sc = Math.sin(t * 1.9) * 0.2 * amp;
      sb('hips', 0, 0.06, 0, k); sb('spine', 0.06 + br, 0, 0, k); sb('chest', 0.03, sc * 0.3, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', 0.03 * Math.sin(t * 2.5) * amp, sc, 0.05 * Math.sin(t * 1.4) * amp, k);
      sb('leftUpperArm', -0.42, -0.18, -1.08, k); sb('leftLowerArm', -0.3, -0.78, 0, k);
      sb('rightUpperArm', -0.92, 0.25, 0.72, k); sb('rightLowerArm', -0.45, 0.95 + sc * 0.3, 0, k);
      if (rig.bones.rightHand) { rig.bones.rightHand.n.getWorldPosition(_v); root.worldToLocal(_v); props.mag.position.set(_v.x, _v.y + 0.13, _v.z + 0.11); props.mag.rotation.set(0.22, sc * 0.8, -0.2); }
      props.papers.rotation.y = t * 0.75 * amp;
    } else if (state === 'queued') {
      sb('hips', 0, 0, 0, k); sb('spine', 0.02 + br, 0, 0, k); sb('chest', 0, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', -0.02, 0.15 * Math.sin(t * 1.3) * amp, 0.09 * Math.sin(t * 0.9) * amp, k);
      sb('leftUpperArm', -0.34, -0.12, -1.14, k); sb('leftLowerArm', -0.22, -0.75, 0, k);
      sb('rightUpperArm', -0.34, 0.12, 1.14, k); sb('rightLowerArm', -0.22, 0.75, 0, k);
    } else if (state === 'blocked') {
      const sh = Math.sin(t * 5.2) * 0.14 * amp;
      sb('hips', 0.05, 0, 0, k); sb('spine', 0.22, 0, 0, k); sb('chest', 0.12, 0, 0, k);
      sb('neck', 0.06, 0, 0, k); sb('head', 0.22, sh, sh * 0.35, k);
      sb('leftUpperArm', -1.16, -0.35, -0.52, k); sb('leftLowerArm', -0.25, -1.7, 0, k);
      sb('rightUpperArm', -1.16, 0.35, 0.52, k); sb('rightLowerArm', -0.25, 1.7, 0, k);
      props.excl.position.y = 1.54 + Math.sin(t * 6) * 0.07 * amp;
    } else if (state === 'quota_locked') {
      sb('hips', 0.04, 0, 0, k); sb('spine', 0.2 + br * 1.4, 0, 0.06, k); sb('chest', 0.12, 0, 0.04, k);
      sb('neck', 0.12, 0, 0, k); sb('head', 0.38 + 0.14 * Math.sin(t * 0.9) * amp, 0.12, 0.16, k);
      sb('leftUpperArm', -0.45, -0.35, -1.06, k); sb('leftLowerArm', -0.2, -1.25, 0, k);
      sb('rightUpperArm', -0.45, 0.35, 1.06, k); sb('rightLowerArm', -0.2, 1.25, 0, k);
      for (const o of props.zOrbs) { const ph2 = (t * 0.48 + o.userData.i * 0.33) % 1; o.position.set(0.18 + ph2 * 0.24, 1.26 + ph2 * 0.46, 0.12); o.scale.setScalar(0.5 + ph2 * 0.8); }
    } else if (state === 'idle') {
      const sip = Math.max(0, Math.sin(t * 0.85)) ** 4 * amp;
      sb('hips', sit ? -0.06 : 0, 0, 0, k); sb('spine', (sit ? -0.08 : 0) + br, 0, 0, k); sb('chest', 0, 0.05 * Math.sin(t * 0.7) * amp, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', -0.02 - sip * 0.08, 0.16 * Math.sin(t * 0.65) * amp, 0.04 * Math.sin(t * 0.9) * amp, k);
      sb('leftUpperArm', sit ? -0.28 : 0.02, -0.08, -1.16, k); sb('leftLowerArm', 0, -0.45, 0, k);
      sb('rightUpperArm', -0.42 - sip * 0.45, 0.18, 1.05 - sip * 0.25, k); sb('rightLowerArm', -0.25 - sip * 0.25, 0.95 + sip * 0.4, 0, k);
      if (rig.bones.rightHand) { rig.bones.rightHand.n.getWorldPosition(_v); root.worldToLocal(_v); props.cup.position.set(_v.x, _v.y + 0.02, _v.z + 0.05); }
    } else {
      sb('hips', 0, 0, 0, k); sb('spine', 0.08, 0, 0, k); sb('chest', 0.04, 0, 0, k);
      sb('neck', 0.04, 0, 0, k); sb('head', 0.14, 0, 0, k);
      sb('leftUpperArm', -0.22, -0.08, -1.2, k); sb('leftLowerArm', 0, -0.5, 0, k);
      sb('rightUpperArm', -0.22, 0.08, 1.2, k); sb('rightLowerArm', 0, 0.5, 0, k);
    }
  }

  return {
    meta, root,
    isLoaded: () => Boolean(rig),
    updateLabel: (ag, night) => label.update(meta, ag, night),
    updatePose,
    dispose() { dead = true; label.dispose(); ring.geometry.dispose(); ringMat.dispose(); if (rig) for (const m of rig.mats) m.dispose(); else ph.userData.dispose?.(); },
  };
}
