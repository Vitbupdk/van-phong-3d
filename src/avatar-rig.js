// Rigged VRM/GLB loader + bind-pose-agnostic quaternion animator (8 states + Mục 3b life actions).
import * as THREE from 'three';
import { STATE_COLORS, STATE_LABELS } from './constants.js';
import { createPlaceholderFigure } from './avatar-figure.js';

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _box = new THREE.Box3();
const H_MAP = { Bep: 1.65, U: 1.61, Vit: 1.59, Bup: 1.65, Lumi: 1.63, Aria: 1.62, QA: 1.64, AntiHome: 1.72, AntiWork: 1.74, Mate20X: 1.60 };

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
  // Magnifying glass (reviewing QA)
  const mag = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.016, 8, 18), new THREE.MeshStandardMaterial({ color: 0xe8c46a, metalness: 0.72, roughness: 0.25 }));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.088, 14), new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
  const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.14, 8), new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.65 }));
  hdl.position.y = -0.16;
  mag.add(rim, lens, hdl); mag.visible = false; g.add(mag);
  // Water / coffee cup held while chatting or sipping!
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.030, 0.088, 10), new THREE.MeshStandardMaterial({ color: accent || '#fff7ed', roughness: 0.35 }));
  cup.visible = false; g.add(cup);
  // Blocked ! icon
  const excl = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 4, 8), new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false }));
  excl.position.set(0.28, 1.56, 0.1); excl.visible = false; g.add(excl);
  return { group: g, mag, cup, excl };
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
      m.color.copy(off ? new THREE.Color(0x64748b) : b.col);
      m.emissiveIntensity = off ? 0.01 : b.em;
      m.transparent = off ? true : b.tr;
      m.opacity = off ? 0.46 : b.op;
      m.depthWrite = off ? false : b.dw; m.needsUpdate = true;
    }
  };

  /** action: 'working' | 'chat' | 'highfive' | 'clap' | 'explain' | 'reviewing' | 'queued' | 'blocked' | 'quota_locked' | 'offline' | 'idle' */
  function updatePose({
    state = 'working', action = 'working', sit = true, moving = false,
    t = 0, dt = 0.016, amp = 1, seatY = 0.44, camDist = 12,
    showLabel = false, nightBlend = 0, labelSub = null,
  }) {
    const colHex = STATE_COLORS[state] || meta.color;
    if (ringMat) {
      ringMat.color.set(colHex);
      ringMat.opacity = state === 'offline' ? 0.1 : (action === 'highfive' ? 0.72 : 0.42);
    }
    if (shMesh) { shMesh.visible = !sit; shMesh.material.opacity = 0.36 * (1 - nightBlend * 0.35); }

    // Smooth big bold name pill: ONLY visible when near / hovered / selected!
    const targetOp = showLabel ? 1 : 0;
    label.mat.opacity += (targetOp - label.mat.opacity) * Math.min(1, dt * 10);
    label.sprite.visible = label.mat.opacity > 0.03;
    const ls = Math.max(0.68, Math.min(1.18, camDist * 0.135));
    label.sprite.scale.set(1.08 * ls, 0.30 * ls, 1);
    if (labelSub != null) label.update(meta, labelSub, colHex, nightBlend > 0.5);

    props.mag.visible = action === 'reviewing' && !moving;
    props.cup.visible = (action === 'chat' || action === 'idle') && !moving;
    props.excl.visible = action === 'blocked' && !moving;

    if (!rig) { ph.position.y = Math.sin(t * 3) * 0.015 * amp; return; }
    setOff(state === 'offline');
    // Subtle warm night illumination shift on avatars so they blend naturally into the Cycles night bake!
    if (!lastOff) {
      for (const m of rig.mats) {
        const b = m.userData.base;
        m.emissiveIntensity = b.em * (1.0 - nightBlend * 0.22);
      }
    }

    const k = Math.min(1, 1 - Math.exp(-dt * 9));
    const isNap = action === 'nap' && !moving;
    const hipsOnSeat = seatY + 0.13;
    const drop = Math.max(0.24, rig.hy - hipsOnSeat);
    const ty = isNap ? 0.22 : (sit && !moving) ? (rig.by - drop) : rig.by;
    const tz = isNap ? 0.70 : (sit && !moving) ? 0.04 : 0.0;
    const trx = isNap ? -1.32 : 0.0;
    const jump = (action === 'highfive' && !moving) ? Math.pow(Math.max(0, Math.sin(t * 3.8)), 3) * 0.055 * amp : 0;
    const bob = moving ? Math.abs(Math.sin(t * 8.5)) * 0.038 * amp : jump;
    rig.inner.position.y += (ty + bob - rig.inner.position.y) * k;
    rig.inner.position.z += (tz - rig.inner.position.z) * k;
    rig.inner.rotation.x += (trx - rig.inner.rotation.x) * k;
    label.sprite.position.y = isNap ? 1.04 : (sit && !moving ? rig.th - drop : rig.th) + 0.25 + 0.02 * Math.sin(t * 2.2) * amp;

    // Reset & apply realistic blinking + emotion morphs
    for (const m of rig.byIdx.values()) if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0);
    const bc = (t * 0.29 + meta.agent_id.charCodeAt(0) * 0.41) % 1;
    expr('blink', action === 'nap' || action === 'quota_locked' ? 1 : state === 'offline' ? 0.85 : bc > 0.96 ? Math.sin(((bc - 0.96) / 0.04) * Math.PI) : 0);
    if (action === 'highfive' || action === 'clap' || action === 'pingpong' || action === 'waiting') expr('happy', 0.86);
    else if (action === 'chat' || action === 'game' || action === 'stretch' || action === 'balcony' || action === 'idle') expr('happy', 0.50);
    else if (action === 'working' || action === 'read') expr('relaxed', 0.30);
    else if (action === 'blocked') expr('sad', 0.82);

    const br = Math.sin(t * 2.0) * 0.018 * amp;

    if (moving) {
      const sw = Math.sin(t * 8.5) * 0.52 * amp;
      sb('hips', 0.04, Math.sin(t * 8.5) * 0.07 * amp, 0, k); sb('spine', 0.05, -sw * 0.1, 0, k); sb('chest', br, 0, 0, k);
      sb('neck', -0.03, 0, 0, k); sb('head', -0.02, 0.04 * Math.sin(t * 2) * amp, 0, k);
      sb('leftUpperLeg', -sw, 0, -0.03, k); sb('leftLowerLeg', Math.max(0, -Math.cos(t * 8.5)) * 0.58 * amp, 0, 0, k);
      sb('rightUpperLeg', sw, 0, 0.03, k); sb('rightLowerLeg', Math.max(0, Math.cos(t * 8.5)) * 0.58 * amp, 0, 0, k);
      sb('leftUpperArm', sw * 0.58, 0, -1.24, k); sb('leftLowerArm', 0, -0.25, 0, k);
      sb('rightUpperArm', -sw * 0.58, 0, 1.24, k); sb('rightLowerArm', 0, 0.25, 0, k);
      return;
    }

    // Legs: reclined on daybed, firmly seated 90° on chair, or relaxed stance
    if (action === 'nap') {
      sb('leftUpperLeg', -0.32, -0.04, -0.05, k); sb('leftLowerLeg', 0.44, 0, 0, k);
      sb('rightUpperLeg', -0.26, 0.04, 0.05, k); sb('rightLowerLeg', 0.36, 0, 0, k);
      sb('leftFoot', 0.18, 0, 0, k); sb('rightFoot', 0.18, 0, 0, k);
    } else if (sit) {
      sb('leftUpperLeg', -1.52, -0.03, -0.04, k); sb('leftLowerLeg', 1.48, 0, 0, k);
      sb('rightUpperLeg', -1.52, 0.03, 0.04, k); sb('rightLowerLeg', 1.48, 0, 0, k);
      sb('leftFoot', 0.04, 0, 0, k); sb('rightFoot', 0.04, 0, 0, k);
    } else {
      sb('leftUpperLeg', 0.02, -0.04, -0.04, k); sb('leftLowerLeg', 0.02, 0, 0, k);
      sb('rightUpperLeg', -0.02, 0.04, 0.04, k); sb('rightLowerLeg', 0.02, 0, 0, k);
      sb('leftFoot', 0, 0, 0, k); sb('rightFoot', 0, 0, 0, k);
    }

    if (action === 'working' || action === 'queued') {
      // Natural seated keyboard typing! Upper arms drop cleanly along torso, elbows slightly forward,
      // forearms angled forward & slightly inward resting RIGHT over the white keyboard keys (y=0.77m)!
      const micro = (t * 0.14 + meta.agent_id.charCodeAt(0) * 0.3) % 1;
      const glancing = micro > 0.84; // subtle natural glance toward screen / colleague (mục 3b)
      const tl = action === 'working' ? Math.sin(t * 15) * 0.06 * amp : 0;
      const tr = action === 'working' ? Math.sin(t * 15 + 2.4) * 0.06 * amp : 0;
      sb('hips', 0.04, 0, 0, k);
      sb('spine', 0.10 + br, 0, 0, k);
      sb('chest', 0.06, glancing ? 0.12 : 0.03 * Math.sin(t * 0.9) * amp, 0, k);
      sb('neck', 0.02, 0, 0, k);
      sb('head', 0.05 + 0.02 * Math.sin(t * 2.5) * amp, glancing ? 0.34 : 0.18 * Math.sin(t * 0.85) * amp, 0.03 * Math.sin(t * 1.4) * amp, k);
      sb('leftUpperArm', -0.58 + tl * 0.16, -0.34, -1.16, k);
      sb('leftLowerArm', -0.28 + tl, -1.18, 0.16, k);
      sb('leftHand', 0.22, 0, -0.06, k);
      sb('rightUpperArm', -0.58 + tr * 0.16, 0.34, 1.16, k);
      sb('rightLowerArm', -0.28 + tr, 1.18, -0.16, k);
      sb('rightHand', 0.22, 0, 0.06, k);
    } else if (action === 'chat') {
      // Standing at pantry water dispenser chatting warmly & taking alternating sips of water!
      const sip = Math.pow(Math.max(0, Math.sin(t * 0.95)), 6) * amp;
      const talk = Math.sin(t * 4.2) * 0.12 * amp;
      sb('hips', 0, Math.sin(t * 1.1) * 0.05 * amp, 0, k);
      sb('spine', 0.02 + br, Math.sin(t * 0.8) * 0.05 * amp, 0, k);
      sb('chest', 0.02, 0.06 * Math.sin(t * 1.3) * amp, 0, k);
      sb('neck', 0, 0, 0, k);
      sb('head', -0.03 + Math.sin(t * 2.6) * 0.08 * amp - sip * 0.10, 0.12 * Math.sin(t * 1.1) * amp, 0.06 * Math.sin(t * 1.7) * amp, k);
      // Left hand gesturing animatedly while talking
      sb('leftUpperArm', -0.35 + talk * 0.6, -0.18, -1.10 + talk * 0.3, k);
      sb('leftLowerArm', -0.55 + talk, -0.65, 0, k);
      // Right hand holding water cup, lifting periodically for a sip!
      sb('rightUpperArm', -0.42 - sip * 0.52, 0.20, 1.12 - sip * 0.22, k);
      sb('rightLowerArm', -0.65 - sip * 0.45, 0.72 + sip * 0.35, 0, k);
      if (rig.bones.rightHand) {
        rig.bones.rightHand.n.getWorldPosition(_v); root.worldToLocal(_v);
        props.cup.position.set(_v.x, _v.y + 0.02, _v.z + 0.04);
      }
    } else if (action === 'highfive') {
      // Energetic celebratory QA PASS high-five! Right arm reaches UP (+Y) & FORWARD (+Z) so palms slap together!
      const slap = Math.pow(0.5 + 0.5 * Math.sin(t * 3.8), 2) * amp;
      sb('hips', -0.02, 0.06, 0, k);
      sb('spine', 0.04 + slap * 0.05, 0.08, 0, k);
      sb('chest', br, 0.06, 0, k);
      sb('neck', 0, 0, 0, k);
      sb('head', -0.08, -0.10, 0.04 * slap, k);
      sb('leftUpperArm', 0.10, -0.10, -1.16, k); sb('leftLowerArm', -0.25, -0.45, 0, k);
      // Euler 'XYZ' applies Rz -> Ry -> Rx on rest (-1,0,0): rz=-0.72 lifts up 41°, ry=+1.54 aims straight +Z toward partner!
      sb('rightUpperArm', -0.06 * slap, 1.54 + slap * 0.08, -0.72 - slap * 0.08, k);
      sb('rightLowerArm', -0.06, 0.22 + slap * 0.14, -0.34, k);
      sb('rightHand', 0.24, 0, -0.22, k);
    } else if (action === 'clap') {
      // Seated cheerful applause (Chị Bẹp celebrating QA PASS!)
      const cl = Math.abs(Math.sin(t * 9.0)) * amp;
      sb('hips', 0.02, 0, 0, k); sb('spine', 0.04 + br, 0, 0, k); sb('chest', 0.02, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', -0.04 + 0.05 * cl, 0.14 * Math.sin(t * 2.0) * amp, 0.06 * Math.sin(t * 2.5) * amp, k);
      sb('leftUpperArm', -0.62, -0.26, -1.04, k); sb('leftLowerArm', -0.58, -1.05 + cl * 0.32, 0, k);
      sb('rightUpperArm', -0.62, 0.26, 1.04, k); sb('rightLowerArm', -0.58, 1.05 - cl * 0.32, 0, k);
    } else if (action === 'explain') {
      // QA FAIL: standing next to maker desk pointing at monitor & discussing constructively
      const pt = Math.sin(t * 3.0) * 0.08 * amp;
      sb('hips', 0.04, 0, 0, k); sb('spine', 0.12 + br, 0, 0, k); sb('chest', 0.06, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', 0.08, 0.15 * Math.sin(t * 1.6) * amp, 0.05, k);
      sb('leftUpperArm', -0.25, -0.1, -1.2, k); sb('leftLowerArm', -0.4, -0.5, 0, k);
      sb('rightUpperArm', -0.95 + pt, 0.15, 0.85, k); sb('rightLowerArm', -0.25 + pt, 0.35, 0, k);
    } else if (action === 'reviewing') {
      const sc = Math.sin(t * 1.9) * 0.2 * amp;
      sb('hips', 0, 0.05, 0, k); sb('spine', 0.04 + br, 0, 0, k); sb('chest', 0.02, sc * 0.25, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', 0.02 * Math.sin(t * 2.5) * amp, sc, 0.05 * Math.sin(t * 1.4) * amp, k);
      sb('leftUpperArm', -0.18, -0.08, -1.22, k); sb('leftLowerArm', -0.35, -0.45, 0, k);
      sb('rightUpperArm', -0.88, 0.22, 0.78, k); sb('rightLowerArm', -0.65, 0.85 + sc * 0.25, 0, k);
      if (rig.bones.rightHand) {
        rig.bones.rightHand.n.getWorldPosition(_v); root.worldToLocal(_v);
        props.mag.position.set(_v.x, _v.y + 0.12, _v.z + 0.10);
        props.mag.rotation.set(0.2, sc * 0.7, -0.2);
      }
    } else if (action === 'blocked') {
      const sh = Math.sin(t * 5.0) * 0.12 * amp;
      sb('hips', 0.05, 0, 0, k); sb('spine', 0.2, 0, 0, k); sb('chest', 0.1, 0, 0, k);
      sb('neck', 0.06, 0, 0, k); sb('head', 0.2, sh, sh * 0.3, k);
      sb('leftUpperArm', -1.12, -0.35, -0.55, k); sb('leftLowerArm', -0.25, -1.65, 0, k);
      sb('rightUpperArm', -1.12, 0.35, 0.55, k); sb('rightLowerArm', -0.25, 1.65, 0, k);
      props.excl.position.y = 1.54 + Math.sin(t * 6) * 0.06 * amp;
    } else if (action === 'pingpong') {
      const sw = Math.sin(t * 4.2) * amp;
      sb('hips', 0.08, sw * 0.22, 0, k); sb('spine', 0.14 + br, sw * 0.24, 0, k); sb('chest', 0.06, sw * 0.18, 0, k);
      sb('neck', -0.06, 0, 0, k); sb('head', -0.08, -sw * 0.18, 0, k);
      sb('leftUpperArm', -0.35, -0.2, -1.02, k); sb('leftLowerArm', -0.45, -0.7, 0, k);
      sb('rightUpperArm', -0.58 + sw * 0.38, 0.52 + sw * 0.58, 0.72, k);
      sb('rightLowerArm', -0.38, 0.85 + sw * 0.42, 0, k);
    } else if (action === 'game') {
      const ch = Math.sin(t * 6.5) * 0.12 * amp;
      sb('hips', -0.06, 0, 0, k); sb('spine', 0.08 + br, ch * 0.4, 0, k); sb('chest', 0.04, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', 0.06 + ch * 0.3, Math.sin(t * 1.9) * 0.16 * amp, ch * 0.25, k);
      sb('leftUpperArm', -0.55 + ch, -0.25, -1.08, k); sb('leftLowerArm', -0.55, -1.15, 0, k);
      sb('rightUpperArm', -0.55 - ch, 0.25, 1.08, k); sb('rightLowerArm', -0.55, 1.15, 0, k);
    } else if (action === 'stretch') {
      const st = Math.sin(t * 1.7) * amp;
      sb('hips', 0, 0, st * 0.06, k); sb('spine', -0.05, 0, st * 0.14, k); sb('chest', -0.06, 0, st * 0.12, k);
      sb('neck', -0.04, 0, 0, k); sb('head', -0.10, st * 0.12, st * 0.08, k);
      sb('leftUpperArm', -0.2, -0.4, 0.78 + st * 0.22, k); sb('leftLowerArm', 0, -0.35, 0.2, k);
      sb('rightUpperArm', -0.2, 0.4, -0.78 + st * 0.22, k); sb('rightLowerArm', 0, 0.35, -0.2, k);
    } else if (action === 'nap' || action === 'quota_locked') {
      const nd = Math.sin(t * 1.4) * 0.03 * amp;
      sb('hips', 0, 0, 0, k); sb('spine', 0.04 + br * 1.3, 0, 0, k); sb('chest', 0.04, 0, 0, k);
      sb('neck', 0.08, 0, 0, k); sb('head', 0.10 + nd, 0.16, 0.10, k);
      sb('leftUpperArm', 0.04, -0.06, -1.38, k); sb('leftLowerArm', -0.18, -0.62, 0, k);
      sb('rightUpperArm', 0.04, 0.06, 1.38, k); sb('rightLowerArm', -0.18, 0.62, 0, k);
    } else if (action === 'waiting') {
      const wv = Math.sin(t * 5.8) * 0.26 * amp;
      sb('hips', 0, 0, 0, k); sb('spine', 0.02 + br, 0, 0, k); sb('chest', 0, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', -0.05, Math.sin(t * 1.8) * 0.15 * amp, 0.08, k);
      sb('leftUpperArm', 0.05, -0.08, -1.24, k); sb('leftLowerArm', -0.18, -0.3, 0, k);
      sb('rightUpperArm', -0.1, 1.15, -0.88, k); sb('rightLowerArm', 0, 0.15, -0.55 + wv, k);
    } else if (action === 'balcony' || action === 'read') {
      const rd = action === 'read';
      sb('hips', 0.04, 0, 0, k); sb('spine', rd ? 0.08 : 0.12 + br, 0, 0, k); sb('chest', 0.04, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', rd ? 0.22 : -0.04, Math.sin(t * 0.7) * 0.22 * amp, 0, k);
      sb('leftUpperArm', rd ? -0.52 : -0.36, -0.18, -1.08, k); sb('leftLowerArm', -0.58, -0.92, 0, k);
      sb('rightUpperArm', rd ? -0.52 : -0.36, 0.18, 1.08, k); sb('rightLowerArm', -0.58, 0.92, 0, k);
    } else {
      sb('hips', 0, 0, 0, k); sb('spine', 0.02 + br, 0, 0, k); sb('chest', 0, 0, 0, k);
      sb('neck', 0, 0, 0, k); sb('head', 0, 0.12 * Math.sin(t * 0.8) * amp, 0, k);
      sb('leftUpperArm', -0.15, -0.08, -1.22, k); sb('leftLowerArm', -0.2, -0.35, 0, k);
      sb('rightUpperArm', -0.15, 0.08, 1.22, k); sb('rightLowerArm', -0.2, 0.35, 0, k);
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
