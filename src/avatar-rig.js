// Rigged VRM/GLB loader + bind-pose-agnostic quaternion animator (8 states + Mục 3b life actions).
import * as THREE from 'three';
import { STATE_COLORS, STATE_LABELS } from './constants.js';
import { createPlaceholderFigure } from './avatar-figure.js';

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _box = new THREE.Box3();
const { sin, cos, max, min, abs, pow } = Math;
const H_MAP = { Bep: 1.65, U: 1.61, Vit: 1.59, Bup: 1.65, Lumi: 1.63, Aria: 1.62, QA: 1.64, AntiHome: 1.72, AntiWork: 1.74, Mate20X: 1.60 };
const [H,S,C,N,HD,LA,LF,LH,RA,RF,RH,LL,LK,LFT,RL,RK,RFT] = ['hips','spine','chest','neck','head','leftUpperArm','leftLowerArm','leftHand','rightUpperArm','rightLowerArm','rightHand','leftUpperLeg','leftLowerLeg','leftFoot','rightUpperLeg','rightLowerLeg','rightFoot'];

/** Crisp bold HiDPI name pill — hidden in wide shot, smoothly fades in when close / hovered / selected! */
function createLabelSprite() {
  const c = document.createElement('canvas');
  c.width = 448; c.height = 124;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.18, 0.33, 1);
  sp.renderOrder = 16;
  sp.visible = false;
  let last = '';
  function update(meta, subText, colHex, night) {
    const key = `${meta.name}|${subText}|${colHex}|${night ? 1 : 0}`;
    if (key === last) return;
    last = key;
    g.clearRect(0, 0, 448, 124);
    g.beginPath(); g.roundRect(10, 10, 428, 104, 30);
    g.fillStyle = night ? 'rgba(15,23,42,0.92)' : 'rgba(255,253,249,0.95)';
    g.fill();
    g.lineWidth = 5; g.strokeStyle = colHex; g.stroke();
    g.fillStyle = colHex; g.beginPath(); g.arc(46, 48, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = night ? '#f8fafc' : '#0f172a';
    g.font = '800 36px system-ui,-apple-system,"Segoe UI",sans-serif';
    g.textBaseline = 'middle';
    g.fillText(meta.name, 72, 47);
    g.fillStyle = night ? '#cbd5e1' : '#334155';
    g.font = '700 24px system-ui,-apple-system,"Segoe UI",sans-serif';
    g.fillText(subText.slice(0, 24), 40, 86);
    tex.needsUpdate = true;
  }
  return { sprite: sp, mat, update, dispose: () => { tex.dispose(); mat.dispose(); } };
}

function createStateProps(accent) {
  const g = new THREE.Group();
  const mag = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.016, 8, 18), new THREE.MeshLambertMaterial({ color: 0xe8c46a, toneMapped: false }));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.088, 14), new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
  const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.14, 8), new THREE.MeshLambertMaterial({ color: 0x6b472b, toneMapped: false }));
  hdl.position.y = -0.16;
  mag.add(rim, lens, hdl); mag.visible = false; g.add(mag);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.086, 10), new THREE.MeshLambertMaterial({ color: accent || '#fff7ed', toneMapped: false }));
  cup.visible = false; g.add(cup);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.014, 10), new THREE.MeshLambertMaterial({ color: accent === '#fb923c' ? 0x2563eb : 0xef4444, toneMapped: false }));
  pad.visible = false; g.add(pad);
  const excl = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 4, 8), new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false }));
  excl.position.set(0.28, 1.56, 0.1); excl.visible = false; g.add(excl);
  return { group: g, mag, cup, pad, excl };
}

function enhanceMaterial(mat) {
  const k = mat.userData?.matKind || '';
  const map = mat.map || null;
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 2; }
  const isEye = k === 'eye';
  const isSkin = k === 'skin' || k === 'faceDetail';
  const isHair = k === 'hair';
  const isFaceBlend = k === 'faceBlend' || (mat.transparent && /eyeline|eyelash|brow|highlight|extra|_fdk|_fhi/i.test(mat.name || ''));
  const alphaTest = isFaceBlend ? 0 : (mat.alphaTest || (isHair || k === 'cloth' || isEye ? 0.45 : 0));
  const opts = {
    name: mat.name, map, color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
    transparent: isFaceBlend, depthWrite: !isFaceBlend, alphaTest,
    side: isHair || k === 'cloth' ? THREE.DoubleSide : mat.side,
    toneMapped: false,
  };
  const m = (isHair || isEye)
    ? new THREE.MeshPhongMaterial({ ...opts, shininess: isEye ? 58 : 26, specular: new THREE.Color(isEye ? 0x606060 : 0x3b2e28) })
    : new THREE.MeshLambertMaterial(opts);
  if (map) {
    m.emissive.set(isSkin ? 0xffe4d0 : 0xffffff);
    m.emissiveMap = map;
    m.emissiveIntensity = isEye ? 0.24 : isSkin ? 0.14 : isHair ? 0.08 : 0.06;
  }
  m.userData.base = { em: m.emissiveIntensity, col: m.color.clone(), tr: m.transparent, dw: m.depthWrite, op: 1 };
  return m;
}

export function createAvatarActor(meta, loader, { onLoaded, shadowTex, useLod = false } = {}) {
  const root = new THREE.Group();
  root.userData.agentId = meta.agent_id;
  const ph = createPlaceholderFigure(meta);
  root.add(ph);

  // Floor status rings & standing contact shadows are optional (batched via InstancedMesh in scene3d for <100 draw calls!)
  let shMesh = null;
  if (shadowTex) {
    shMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.38, depthWrite: false }));
    shMesh.rotation.x = -Math.PI / 2; shMesh.position.y = 0.018; root.add(shMesh);
  }
  const ringMat = shadowTex ? new THREE.MeshBasicMaterial({ color: meta.color, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }) : null;
  if (ringMat) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.35, 24), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.020; root.add(ring);
  }

  const label = createLabelSprite();
  label.sprite.position.set(0, 1.94, 0);
  root.add(label.sprite);

  const props = createStateProps(meta.color);
  root.add(props.group);

  let rig = null; let lastOff = false; let dead = false;
  const sm = {};
  const glbPath = useLod ? `assets/models/chars/${meta.slug}_lod.glb` : meta.modelPath;

  const onGltf = (gltf) => {
    if (dead) return;
    const model = gltf.scene;
    const info = model.userData?.vp3d || {};
    const inner = new THREE.Group();
    if (info.facingZ === -1) inner.rotation.y = Math.PI;
    inner.add(model);
    inner.updateMatrixWorld(true);
    _box.setFromObject(inner);
    const th = H_MAP[meta.agent_id] || 1.63;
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
        o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
        o.material = Array.isArray(o.material)
          ? o.material.map((x) => { const em = enhanceMaterial(x); mats.push(em); return em; })
          : (() => { const em = enhanceMaterial(o.material); mats.push(em); return em; })();
        const mi = o.userData?.vp3dMeshIdx;
        if (mi != null) byIdx.set(mi, o);
        else if (o.morphTargetInfluences?.length) byIdx.set(0, o);
      }
    });
    let hy = th * 0.52;
    let upperLegY = hy - 0.04;
    let lowerLegY = hy * 0.52;
    if (bones.hips) { bones.hips.n.getWorldPosition(_v); hy = _v.y; }
    if (bones.leftUpperLeg) { bones.leftUpperLeg.n.getWorldPosition(_v); upperLegY = _v.y; }
    if (bones.leftLowerLeg) { bones.leftLowerLeg.n.getWorldPosition(_v); lowerLegY = _v.y; }
    const thighLen = Math.max(0.28, upperLegY - lowerLegY);
    ph.userData.dispose?.(); root.remove(ph); root.add(inner);
    rig = { inner, bones, mats, byIdx, expr: info.expr || {}, hy, thighLen, by: inner.position.y, th };
    onLoaded?.(meta.agent_id);
  };
  loader.load(`./${glbPath}`, onGltf, undefined, () => {
    if (useLod) loader.load(`./${meta.modelPath}`, onGltf);
  });

  let waveOv = false;
  const sb = (name, rx, ry, rz, k) => {
    if (waveOv && (name === HD || name === RA || name === RF || name === RH)) return;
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
      m.color.copy(off ? new THREE.Color(0x64748b) : b.col);
      m.emissiveIntensity = off ? 0.01 : b.em;
      m.transparent = off ? true : b.tr;
      m.opacity = off ? 0.46 : b.op;
      m.depthWrite = off ? false : b.dw; m.needsUpdate = true;
    }
  };

  const ar = /Bep|Vit|Bup/.test(meta.agent_id) ? 1.33 : 1.41;
  const seed = meta.agent_id.charCodeAt(0) * 0.41;
  const attachRH = (obj, ox, oy, oz) => {
    if (!rig.bones.rightHand) return;
    rig.bones.rightHand.n.getWorldPosition(_v); root.worldToLocal(_v);
    obj.position.set(_v.x + ox, _v.y + oy, _v.z + oz);
  };

  function updatePose({
    state = 'working', action = 'working', sit = true, moving = false,
    walkDist = 0, worldT = 0, greet = 0, greetT = 0, ppSide = 1,
    t = 0, dt = 0.016, amp = 1, seatY = 0.44, camDist = 12,
    showLabel = false, nightBlend = 0, labelSub = null,
  }) {
    const colHex = STATE_COLORS[state] || meta.color;
    if (ringMat) {
      ringMat.color.set(colHex);
      ringMat.opacity = state === 'offline' ? 0.1 : (action === 'highfive' ? 0.72 : 0.42);
    }
    if (shMesh) { shMesh.visible = !sit; shMesh.material.opacity = 0.36 * (1 - nightBlend * 0.35); }

    const targetOp = showLabel ? 1 : 0;
    label.mat.opacity += (targetOp - label.mat.opacity) * Math.min(1, dt * 10);
    label.sprite.visible = label.mat.opacity > 0.03;
    const ls = Math.max(0.68, Math.min(1.18, camDist * 0.135));
    label.sprite.scale.set(1.08 * ls, 0.30 * ls, 1);
    if (labelSub != null) label.update(meta, labelSub, colHex, nightBlend > 0.5);

    const waving = greet > 0.04 && !moving && action !== 'nap' && state !== 'offline';
    props.mag.visible = action === 'reviewing' && !moving && !waving;
    props.cup.visible = action === 'chat' && !moving && !waving;
    props.pad.visible = action === 'pingpong' && !moving && !waving;
    props.excl.visible = action === 'blocked' && !moving;

    if (!rig) { ph.position.y = sin(t * 3) * 0.015 * amp; return; }
    setOff(state === 'offline');
    if (!lastOff) for (const m of rig.mats) m.emissiveIntensity = m.userData.base.em * (1 - nightBlend * 0.22);

    const k = min(1, 1 - Math.exp(-dt * 9));
    const isNap = action === 'nap' && !moving;
    const drop = max(0.24, rig.hy - (seatY + 0.13));
    const wp = walkDist > 0 ? walkDist * 4.9 : t * 8.2;
    const ws = sin(t * 0.68) * amp;
    const tx = (!sit && !moving && !isNap && (action === 'stand' || action === 'idle' || action === 'chat' || action === 'waiting')) ? ws * 0.022 : 0;
    const ty = isNap ? 0.22 : (sit && !moving) ? (rig.by - drop) : rig.by;
    const tz = isNap ? 0.70 : (sit && !moving) ? 0.04 : 0;
    const trx = isNap ? -1.32 : 0;
    const jump = (action === 'highfive' && !moving) ? pow(max(0, sin(t * 3.8)), 3) * 0.055 * amp : 0;
    const bob = moving ? abs(sin(wp)) * 0.042 * amp : jump;
    rig.inner.position.x += (tx - rig.inner.position.x) * k;
    rig.inner.position.y += (ty + bob - rig.inner.position.y) * k;
    rig.inner.position.z += (tz - rig.inner.position.z) * k;
    rig.inner.rotation.x += (trx - rig.inner.rotation.x) * k;
    label.sprite.position.y = isNap ? 1.04 : (sit && !moving ? rig.th - drop : rig.th) + 0.25 + 0.02 * sin(t * 2.2) * amp;

    const sc0 = sin(t * 0.95);
    const sip = (action === 'chat' && !moving && sc0 > 0.15) ? pow((sc0 - 0.15) / 0.85, 1.5) * amp : 0;

    for (const m of rig.byIdx.values()) if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0);
    const bt = t * 0.28 + seed; const bc = bt % 1;
    const dbl = Math.floor(bt) % 3 === 0 && bc > 0.89 && bc < 0.935 ? sin(((bc - 0.89) / 0.045) * Math.PI) : 0;
    const blk = bc > 0.955 ? sin(((bc - 0.955) / 0.045) * Math.PI) : dbl;
    expr('blink', isNap || action === 'quota_locked' ? 1 : state === 'offline' ? 0.85 : max(blk, sip * 0.35));
    if (waving) expr('happy', 0.86);
    else if (action === 'highfive' || action === 'clap' || action === 'pingpong' || action === 'waiting') expr('happy', 0.84);
    else if (action === 'chat' || action === 'game' || action === 'stretch' || action === 'balcony') { expr('happy', sip > 0.4 ? 0.32 : 0.56); if (sip > 0.4) expr('relaxed', 0.52); }
    else if (action === 'stand' || action === 'idle') expr('happy', 0.38);
    else if (action === 'blocked') expr('sad', 0.80);
    else if (isNap || action === 'quota_locked') expr('relaxed', 0.55);
    else { expr('happy', 0.24); expr('relaxed', 0.22); }

    const br = sin(t * 2) * 0.02 * amp;
    waveOv = false;

    if (moving) {
      const sw = sin(wp) * 0.58 * amp;
      const lk = max(0, sin(wp + 0.92)) * 0.78 * amp;
      const rk = max(0, -sin(wp + 0.92)) * 0.78 * amp;
      sb(H, 0.05, sin(wp) * 0.09 * amp, cos(wp) * 0.025 * amp, k);
      sb(S, 0.06 + br, -sw * 0.14, 0, k); sb(C, br, -sw * 0.1, 0, k);
      sb(N, -0.04, 0, 0, k); sb(HD, -0.02, 0.05 * sin(t * 1.8) * amp, 0, k);
      sb(LL, -sw, 0, -0.025, k); sb(LK, lk, 0, 0, k); sb(LFT, cos(wp) * 0.18 * amp, 0, 0, k);
      sb(RL, sw, 0, 0.025, k); sb(RK, rk, 0, 0, k); sb(RFT, -cos(wp) * 0.18 * amp, 0, 0, k);
      sb(LA, sw * 0.72, -0.03, -ar, k); sb(LF, 0, -(0.22 + max(0, -sw) * 0.42), 0, k); sb(LH, 0, 0, 0, k);
      sb(RA, -sw * 0.72, 0.03, ar, k); sb(RF, 0, 0.22 + max(0, sw) * 0.42, 0, k); sb(RH, 0, 0, 0, k);
      return;
    }

    if (action === 'nap') {
      sb(LL, -0.32, -0.04, -0.05, k); sb(LK, 0.44, 0, 0, k);
      sb(RL, -0.26, 0.04, 0.05, k); sb(RK, 0.36, 0, 0, k);
      sb(LFT, 0.18, 0, 0, k); sb(RFT, 0.18, 0, 0, k);
    } else if (action === 'stretch' && sit) {
      const pd = t * 5.4;
      sb(LL, -1.16 - sin(pd) * 0.36 * amp, -0.03, -0.04, k); sb(LK, 1.24 + cos(pd) * 0.42 * amp, 0, 0, k);
      sb(RL, -1.16 + sin(pd) * 0.36 * amp, 0.03, 0.04, k); sb(RK, 1.24 - cos(pd) * 0.42 * amp, 0, 0, k);
      sb(LFT, 0.12, 0, 0, k); sb(RFT, 0.12, 0, 0, k);
    } else if (sit) {
      sb(LL, -1.52, -0.03, -0.04, k); sb(LK, 1.48, 0, 0, k);
      sb(RL, -1.52, 0.03, 0.04, k); sb(RK, 1.48, 0, 0, k);
      sb(LFT, 0.04, 0, 0, k); sb(RFT, 0.04, 0, 0, k);
    } else if (action === 'pingpong') {
      sb(LL, -0.24, -0.08, -0.1, k); sb(LK, 0.34, 0, 0, k);
      sb(RL, -0.2, 0.08, 0.1, k); sb(RK, 0.3, 0, 0, k);
      sb(LFT, -0.08, 0, 0, k); sb(RFT, -0.08, 0, 0, k);
    } else {
      const sp = action === 'stretch' ? 0.08 : 0.03;
      sb(LL, 0.02 + max(0, ws) * 0.07, -0.05, -sp - ws * 0.025, k); sb(LK, 0.02 + max(0, ws) * 0.09, 0, 0, k);
      sb(RL, 0.02 + max(0, -ws) * 0.07, 0.05, sp - ws * 0.025, k); sb(RK, 0.02 + max(0, -ws) * 0.09, 0, 0, k);
      sb(LFT, 0, 0, 0, k); sb(RFT, 0, 0, 0, k);
    }

    waveOv = waving;
    if (action === 'working' || action === 'queued') {
      const gl = ((t * 0.14 + meta.agent_id.charCodeAt(0) * 0.3) % 1) > 0.84;
      const tl = action === 'working' ? sin(t * 15) * 0.06 * amp : 0;
      const tr = action === 'working' ? sin(t * 15 + 2.4) * 0.06 * amp : 0;
      sb(H, 0.04, 0, 0, k); sb(S, 0.1 + br, 0, 0, k);
      sb(C, 0.06, gl ? 0.12 : 0.03 * sin(t * 0.9) * amp, 0, k); sb(N, 0.02, 0, 0, k);
      sb(HD, 0.05 + 0.02 * sin(t * 2.5) * amp, gl ? 0.34 : 0.18 * sin(t * 0.85) * amp, 0.03 * sin(t * 1.4) * amp, k);
      sb(LA, -0.58 + tl * 0.16, -0.34, -1.16, k); sb(LF, -0.28 + tl, -1.18, 0.16, k); sb(LH, 0.22, 0, -0.06, k);
      sb(RA, -0.58 + tr * 0.16, 0.34, 1.16, k); sb(RF, -0.28 + tr, 1.18, -0.16, k); sb(RH, 0.22, 0, 0.06, k);
    } else if (action === 'chat') {
      const talk = sin(t * 3.8) * 0.14 * amp;
      sb(H, 0.01, ws * 0.06, ws * 0.04, k); sb(S, 0.02 + br, -ws * 0.03, -ws * 0.03, k);
      sb(C, 0.02, 0.05 * sin(t * 1.3) * amp, 0, k); sb(N, 0, 0, 0, k);
      sb(HD, -0.02 + sin(t * 2.4) * 0.06 * amp - sip * 0.16, 0.1 * sin(t * 1.1) * amp, 0.05 * sin(t * 1.6) * amp, k);
      sb(LA, -0.18 + talk * 0.45, -0.06, -(ar - 0.06), k); sb(LF, 0, -0.62 - talk * 0.5, -0.1, k); sb(LH, 0, 0, 0, k);
      sb(RA, -0.34 - sip * 0.72, 0.14 + sip * 0.18, ar - 0.08 - sip * 0.18, k);
      sb(RF, 0, 1.02 + sip * 0.72, 0.14 + sip * 0.28, k); sb(RH, 0.16 + sip * 0.28, 0, 0, k);
      attachRH(props.cup, 0, 0.03, 0.03);
    } else if (action === 'highfive') {
      const slap = pow(0.5 + 0.5 * sin(t * 3.8), 2) * amp;
      sb(H, -0.02, 0.06, 0, k); sb(S, 0.04 + slap * 0.05, 0.08, 0, k); sb(C, br, 0.06, 0, k);
      sb(N, 0, 0, 0, k); sb(HD, -0.08, -0.1, 0.04 * slap, k);
      sb(LA, 0.06, -0.05, -ar, k); sb(LF, 0, -0.34, 0, k);
      sb(RA, -0.06 * slap, 1.54 + slap * 0.08, -0.72 - slap * 0.08, k);
      sb(RF, -0.06, 0.22 + slap * 0.14, -0.34, k); sb(RH, 0.24, 0, -0.22, k);
    } else if (action === 'clap') {
      const cl = abs(sin(t * 9)) * amp;
      sb(H, 0.02, 0, 0, k); sb(S, 0.04 + br, 0, 0, k); sb(C, 0.02, 0, 0, k);
      sb(N, 0, 0, 0, k); sb(HD, -0.04 + 0.05 * cl, 0.14 * sin(t * 2) * amp, 0.06 * sin(t * 2.5) * amp, k);
      sb(LA, -0.58, -0.22, -1.14, k); sb(LF, 0, -1.18 + cl * 0.34, -0.18, k);
      sb(RA, -0.58, 0.22, 1.14, k); sb(RF, 0, 1.18 - cl * 0.34, 0.18, k);
    } else if (action === 'explain') {
      const pt = sin(t * 3) * 0.08 * amp;
      sb(H, 0.03, 0, 0, k); sb(S, 0.1 + br, 0, 0, k); sb(C, 0.05, 0, 0, k);
      sb(N, 0, 0, 0, k); sb(HD, 0.06, 0.15 * sin(t * 1.6) * amp, 0.04, k);
      sb(LA, -0.08, -0.05, -ar, k); sb(LF, 0, -0.32, 0, k);
      sb(RA, -0.82 + pt, 0.14, 1.12, k); sb(RF, 0, 0.48 + pt, 0.06, k);
    } else if (action === 'reviewing') {
      const sc = sin(t * 1.9) * 0.2 * amp;
      sb(H, 0, 0.05, 0, k); sb(S, 0.04 + br, 0, 0, k); sb(C, 0.02, sc * 0.25, 0, k);
      sb(N, 0, 0, 0, k); sb(HD, 0.02 * sin(t * 2.5) * amp, sc, 0.05 * sin(t * 1.4) * amp, k);
      sb(LA, -0.06, -0.04, -ar, k); sb(LF, 0, -0.26, 0, k);
      sb(RA, -0.78, 0.2, 1.1, k); sb(RF, 0, 0.96 + sc * 0.25, 0.12, k);
      attachRH(props.mag, 0, 0.12, 0.09); props.mag.rotation.set(0.2, sc * 0.7, -0.2);
    } else if (action === 'blocked') {
      const sh = sin(t * 5) * 0.12 * amp;
      sb(H, 0.05, 0, 0, k); sb(S, 0.2, 0, 0, k); sb(C, 0.1, 0, 0, k);
      sb(N, 0.06, 0, 0, k); sb(HD, 0.2, sh, sh * 0.3, k);
      sb(LA, -1.08, -0.26, -0.78, k); sb(LF, 0, -1.65, -0.22, k);
      sb(RA, -1.08, 0.26, 0.78, k); sb(RF, 0, 1.65, 0.22, k);
      props.excl.position.y = 1.54 + sin(t * 6) * 0.06 * amp;
    } else if (action === 'pingpong') {
      const hit = cos((worldT * 2.1 - (ppSide > 0 ? 0 : 1)) * Math.PI) * amp;
      sb(H, 0.1, -hit * 0.24, 0, k); sb(S, 0.16 + br, -hit * 0.28, 0, k); sb(C, 0.08, -hit * 0.18, 0, k);
      sb(N, -0.08, 0, 0, k); sb(HD, -0.1, hit * 0.22, 0, k);
      sb(LA, -0.26, -0.1, -(ar - 0.12), k); sb(LF, 0, -0.78, -0.08, k);
      sb(RA, -0.44 - hit * 0.48, 0.24 + hit * 0.48, 1.04 - max(0, hit) * 0.24, k);
      sb(RF, 0, 0.86 + hit * 0.46, 0.16, k); sb(RH, 0.1, hit * 0.25, 0, k);
      attachRH(props.pad, 0, 0.02, 0.07); props.pad.rotation.set(Math.PI * 0.46, hit * 0.45, 0.18);
    } else if (action === 'game') {
      const ch = sin(t * 6.5) * 0.1 * amp;
      sb(H, -0.06, 0, 0, k); sb(S, 0.08 + br, ch * 0.35, 0, k); sb(C, 0.04, 0, 0, k);
      sb(N, 0, 0, 0, k); sb(HD, 0.06 + ch * 0.25, sin(t * 1.9) * 0.14 * amp, ch * 0.2, k);
      sb(LA, -0.48 + ch, -0.18, -1.24, k); sb(LF, 0, -1.18, -0.16, k);
      sb(RA, -0.48 - ch, 0.18, 1.24, k); sb(RF, 0, 1.18, 0.16, k);
    } else if (action === 'stretch') {
      if (sit) {
        const pd = sin(t * 5.4) * 0.04 * amp;
        sb(H, 0.06, pd, 0, k); sb(S, 0.16 + br, -pd, 0, k); sb(C, 0.08, 0, 0, k);
        sb(N, -0.08, 0, 0, k); sb(HD, -0.06, sin(t * 1.4) * 0.1 * amp, 0, k);
        sb(LA, -0.72, -0.1, -1.24, k); sb(LF, 0, -0.45, 0, k);
        sb(RA, -0.72, 0.1, 1.24, k); sb(RF, 0, 0.45, 0, k);
      } else {
        const st = sin(t * 1.45) * amp;
        sb(H, 0, 0, st * 0.07, k); sb(S, -0.04, 0, st * 0.2, k); sb(C, -0.05, 0, st * 0.16, k);
        sb(N, -0.04, 0, 0, k); sb(HD, -0.08, st * 0.1, st * 0.12, k);
        sb(LA, -0.14, -0.16, 1.04 + st * 0.2, k); sb(LF, 0, -0.18, 0.34, k);
        sb(RA, -0.14, 0.16, -1.04 + st * 0.2, k); sb(RF, 0, 0.18, -0.34, k);
      }
    } else if (action === 'nap' || action === 'quota_locked') {
      sb(H, 0, 0, 0, k); sb(S, 0.04 + br * 1.3, 0, 0, k); sb(C, 0.04, 0, 0, k);
      sb(N, 0.08, 0, 0, k); sb(HD, 0.1 + sin(t * 1.4) * 0.03 * amp, 0.16, 0.1, k);
      sb(LA, 0.04, -0.06, -1.38, k); sb(LF, 0, -0.35, -0.08, k);
      sb(RA, 0.04, 0.06, 1.38, k); sb(RF, 0, 0.35, 0.08, k);
    } else if (action === 'waiting') {
      const wv = sin(t * 5.8) * 0.28 * amp;
      sb(H, 0, ws * 0.05, ws * 0.035, k); sb(S, 0.02 + br, 0, -ws * 0.025, k); sb(C, 0, 0, 0, k);
      sb(N, 0, 0, 0, k); sb(HD, -0.04, sin(t * 1.8) * 0.14 * amp, 0.07, k);
      sb(LA, -0.04, -0.04, -ar, k); sb(LF, 0, -0.22, -0.04, k);
      sb(RA, -0.08, 1.05, -0.84, k); sb(RF, 0, 0.18, -0.62 + wv, k);
    } else if (action === 'balcony' || action === 'read') {
      const rd = action === 'read';
      sb(H, 0.04, 0, 0, k); sb(S, rd ? 0.07 : 0.11 + br, 0, 0, k); sb(C, 0.04, 0, 0, k);
      sb(N, 0, 0, 0, k); sb(HD, rd ? 0.2 : -0.03, sin(t * 0.7) * 0.2 * amp, 0, k);
      sb(LA, rd ? -0.42 : -0.32, -0.1, -1.24, k); sb(LF, 0, rd ? -1.05 : -0.82, -0.1, k);
      sb(RA, rd ? -0.42 : -0.32, 0.1, 1.24, k); sb(RF, 0, rd ? 1.05 : 0.82, 0.1, k);
    } else {
      sb(H, 0.01, ws * 0.07, ws * 0.045, k); sb(S, 0.02 + br, -ws * 0.04, -ws * 0.032, k);
      sb(C, br * 0.8, sin(t * 0.5) * 0.04 * amp, -ws * 0.012, k); sb(N, 0, 0, 0, k);
      sb(HD, 0.01 + sin(t * 1.1) * 0.025 * amp, sin(t * 0.75) * 0.1 * amp, 0.035 * sin(t * 0.62) * amp, k);
      sb(LA, -0.04 + sin(t * 0.9) * 0.025 * amp, -0.04, -(ar - br * 0.5), k);
      sb(LF, 0, -0.22, -0.04, k); sb(LH, 0, 0, -0.05, k);
      sb(RA, -0.05 - sin(t * 0.9) * 0.025 * amp, 0.04, ar - br * 0.5, k);
      sb(RF, 0, 0.22, 0.04, k); sb(RH, 0, 0, 0.05, k);
    }

    if (waving) {
      waveOv = false;
      const wv = sin(greetT * 8.8) * 0.34 * amp;
      sb(HD, -0.04 + sin(greetT * 6.4) * 0.11 * amp, 0.08 * sin(greetT * 2.4) * amp, 0.08, k);
      sb(RA, -0.1, 1.12, -0.88, k); sb(RF, 0, 0.16, -0.58 + wv, k); sb(RH, 0.1, 0, wv * 0.24, k);
    }
  }

  return {
    meta, root,
    isLoaded: () => Boolean(rig),
    updateLabel: (sub, col, night) => label.update(meta, sub || STATE_LABELS[meta.state] || '', col || meta.color, night),
    updatePose,
    dispose() { dead = true; label.dispose(); ringMat?.dispose(); if (rig) for (const m of rig.mats) m.dispose(); else ph.userData.dispose?.(); },
  };
}
