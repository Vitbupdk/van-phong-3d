// M1c Full 10-Agent 3D Engine — Cycles baked Day/Night, opaque Phong/Lambert avatars, LOD1, §3b life FSM.
import * as THREE from 'three';
import {
  OrbitControls, GLTFLoader, DRACOLoader,
  EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass, MeshoptDecoder,
} from '../vendor/three/three-addons.module.js';
import { NEXT_ROSTER, ROSTER_BY_ID, STATE_COLORS, STATE_LABELS } from './constants.js';
import { createAdaptiveQualityController } from './adaptive-quality.js';
import { createAvatarActor } from './avatar-rig.js';
import { buildM1Office, makeSoftDotTex } from './office-m1.js';
import {
  LIFE_EVENTS, LIFE_SLOTS, SPECIAL_SPOTS, buildWalkPath, createLifeFsm, deskHome, rot2,
} from './life-fsm.js';

export { LIFE_EVENTS };
const IS_MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
export const isVietnamNight = (d = new Date()) => { const h = (d.getUTCHours() + 7) % 24; return h >= 18 || h < 6; };

const CAM_PRESETS = {
  wide:     { pos: [8.9, 8.0, 10.8],    target: [0.05, 0.64, 0.30] },
  close:    { pos: [-1.15, 1.54, 3.68], target: [-1.62, 1.04, 1.48] },
  close3:   { pos: [-0.02, 1.48, 4.18], target: [-0.02, 1.16, 0.72] },
  life3b:   { pos: [1.15, 5.45, 11.85], target: [1.15, 0.62, 2.20] },
  pantry:   { pos: [-1.95, 2.15, -0.35],target: [-4.65, 1.04, -2.95] },
  highfive: { pos: [-0.14, 1.78, 4.18], target: [-0.14, 1.24, 0.76] },
};

const VIGNETTE_SHADER = {
  uniforms: { tDiffuse: { value: null }, uStrength: { value: 0.20 }, uNight: { value: 0.0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uStrength; uniform float uNight; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 p = (vUv - 0.5) * 1.414;
      c.rgb *= clamp(1.0 - dot(p, p) * mix(uStrength, uStrength + 0.14, uNight), 0.70, 1.0);
      gl_FragColor = c;
    }
  `,
};

const webgl2Ok = () => {
  try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return Boolean(g); }
  catch { return false; }
};
const angDiff = (a, b) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; return d < -Math.PI ? d + Math.PI * 2 : d; };

export function createOfficeScene({
  container, perfHud, onSelectAgent, onFallback,
  initialDpr = IS_MOBILE ? 1.15 : 1.0,
  timeMode: initTime = 'auto', camPreset: initCam = 'wide',
  eventMode: initEvent = 'auto',
  onTimeChange, onEventChange, onReady,
} = {}) {
  const loadStartMs = performance.now();
  if (!webgl2Ok()) { onFallback?.('webgl-unavailable'); return null; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: IS_MOBILE ? 'default' : 'high-performance' });
  } catch { onFallback?.('webgl-unavailable'); return null; }
  const gl = renderer.getContext();
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
  const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
  const isLegacyGpu = /Intel.*HD Graphics\s*(2\d\d\d|3\d\d\d|4000)?\b|SwiftShader|llvmpipe/i.test(gpuStr);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLegacyGpu ? 0.85 : initialDpr, IS_MOBILE ? 1.25 : 1.5));
  renderer.shadowMap.enabled = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // Cycles bake & calibrated Lambert/Phong chars share crisp vibrant sRGB!

  const canvas = renderer.domElement;
  canvas.className = 'vp3d-canvas';
  canvas.setAttribute('aria-label', 'Văn phòng 3D rực rỡ 9 khu + §3b (Cycles baked) · 10 Agent NEXT.');
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const bgDay = new THREE.Color(0xf6ecdc);   // Warm sunlit cream backdrop harmonizing with honey-oak!
  const bgNight = new THREE.Color(0x0b1024); // Cozy twilight indigo backdrop
  scene.background = bgDay.clone();
  scene.fog = new THREE.FogExp2(0xf6ecdc, 0.0085);

  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.15, 95);
  const sp = CAM_PRESETS[initCam] || CAM_PRESETS.wide;
  camera.position.set(...sp.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...sp.target);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.46; controls.minPolarAngle = 0.24;
  controls.minAzimuthAngle = -0.45; controls.maxAzimuthAngle = Math.PI * 0.58;
  controls.minDistance = 2.0; controls.maxDistance = 22.0;
  controls.update();

  // Calibrated 3-point stylized lighting for 10 rigged characters (1/PI Lambert/Phong BRDF -> true vivid portrait colors!)
  const hemi = new THREE.HemisphereLight(0xfff6e8, 0xd8b692, 1.48);
  const key = new THREE.DirectionalLight(0xffe9c2, 1.58); key.position.set(-7, 10, 8);
  const rim = new THREE.DirectionalLight(0xd4ecff, 0.72); rim.position.set(8, 5, -7);
  scene.add(hemi, key, rim);

  // Subtle post-processing on capable desktop GPUs only (skip on mobile & legacy iGPU for smooth >=30 FPS!)
  let usePost = !IS_MOBILE && !isLegacyGpu;
  let composer = null; let bloom = null; let vigPass = null;
  if (usePost) {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(480, 270), 0.11, 0.55, 0.96);
      vigPass = new ShaderPass(VIGNETTE_SHADER);
      composer.addPass(bloom); composer.addPass(vigPass); composer.addPass(new OutputPass());
    } catch { usePost = false; composer = null; }
  }

  const gltfLoader = new GLTFLoader();
  const draco = new DRACOLoader(); draco.setDecoderPath('./vendor/three/draco/');
  gltfLoader.setDRACOLoader(draco); gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  const office = buildM1Office(scene, gltfLoader, { isMobile: IS_MOBILE });
  const shadowTex = makeSoftDotTex('rgba(28,18,10,0.62)', 'rgba(28,18,10,0)');

  // Selection ring marker
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.95, side: THREE.DoubleSide, toneMapped: false });
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 28), markerMat);
  marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);

  // Instanced floor status rings (thick luminous pop!) + standing contact shadows (ONLY 2 draw calls for ALL 10!)
  const nAgents = NEXT_ROSTER.length;
  const ringGeo = new THREE.RingGeometry(0.28, 0.40, 24); ringGeo.rotateX(-Math.PI / 2);
  const ringIMMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const ringIM = new THREE.InstancedMesh(ringGeo, ringIMMat, nAgents); ringIM.frustumCulled = false; scene.add(ringIM);
  const shGeo = new THREE.PlaneGeometry(0.90, 0.90); shGeo.rotateX(-Math.PI / 2);
  const shIMMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.42, depthWrite: false });
  const shIM = new THREE.InstancedMesh(shGeo, shIMMat, nAgents); shIM.frustumCulled = false; scene.add(shIM);
  const imM = new THREE.Matrix4(); const imC = new THREE.Color();

  let timeMode = initTime === 'day' || initTime === 'night' ? initTime : 'auto';
  const isNight = () => (timeMode === 'night' ? true : timeMode === 'day' ? false : isVietnamNight());
  let nightBlend = isNight() ? 1 : 0;
  let eventMode = LIFE_EVENTS.some((e) => e.id === initEvent) ? initEvent : 'auto';
  let data = null; let dataAgeSec = null; let selectedId = null; let hoveredId = null;
  let camAnim = null; let loadedCount = 0;

  const PC_HI = new Set(['Bep']);
  const fsm = createLifeFsm(NEXT_ROSTER.map((m) => m.agent_id), { minHoldSec: 8, maxHoldSec: 15 });
  const actors = NEXT_ROSTER.map((meta, i) => {
    const id = meta.agent_id;
    const home = deskHome(id);
    const actor = createAvatarActor(meta, gltfLoader, {
      shadowTex: null,
      useLod: IS_MOBILE || !PC_HI.has(id),
      onLoaded: () => { if (++loadedCount === nAgents) onReady?.(); },
    });
    actor.root.position.set(home[0], 0, home[1]); actor.root.rotation.y = home[2];
    scene.add(actor.root);
    return {
      meta, actor, id, home,
      goal: [...home], path: [], ry: home[2], phase: i * 1.15, walkDist: 0, greetLeft: 0, greetT: 0,
      state: 'working', action: 'working', sit: true, seatY: 0.44, sub: 'Đang làm',
    };
  });
  const byId = Object.fromEntries(actors.map((a) => [a.id, a]));

  const sendTo = (a, pos, state, action, sit, seatY, sub, instant = false) => {
    a.state = state; a.action = action; a.sit = sit; a.seatY = seatY; a.sub = sub;
    const [gx, gz, gry] = pos;
    a.goal = [gx, gz, gry];
    if (instant) {
      a.path = []; a.actor.root.position.set(gx, 0, gz); a.ry = gry; a.actor.root.rotation.y = gry;
    } else {
      const p = a.actor.root.position;
      if (Math.hypot(gx - p.x, gz - p.z) > 0.12) a.path = buildWalkPath(p.x, p.z, gx, gz);
      else a.path = [];
    }
  };

  function applyTargets(instant = false) {
    const snap = Object.fromEntries((data?.agents || []).map((x) => [x.agent_id, x]));
    if (eventMode === 'chat') {
      // Rich §3b office-life showcase: ping-pong rally + pantry chat + sofa gaming + yoga + balcony + nap!
      const map = {
        Bep:      ['yoga',       'idle'],
        Vit:      ['pantry_a',   'idle'],
        Lumi:     ['pantry_b',   'idle'],
        Bup:      ['pingpong_a', 'idle'],
        Aria:     ['pingpong_b', 'idle'],
        AntiHome: ['sofa_l',     'idle'],
        U:        ['sofa_r',     'idle'],
        AntiWork: ['balcony',    'idle'],
      };
      for (const a of actors) {
        if (map[a.id]) {
          const [sk, st] = map[a.id]; const sl = LIFE_SLOTS[sk];
          sendTo(a, sl.pos, st, sl.action, sl.sit, sl.seatY, sl.sub, instant);
        } else if (a.id === 'Mate20X') {
          const spn = SPECIAL_SPOTS.nap_bed;
          sendTo(a, spn.pos, 'quota_locked', spn.action, spn.sit, spn.seatY, spn.sub, instant);
        } else {
          const spq = SPECIAL_SPOTS.qa_patrol;
          sendTo(a, spq.pos, 'reviewing', spq.action, spq.sit, spq.seatY, spq.sub, instant);
        }
      }
    } else if (eventMode === 'highfive') {
      for (const a of actors) {
        if (a.id === 'U') sendTo(a, SPECIAL_SPOTS.highfive_a.pos, 'working', 'highfive', false, 0.44, '★ Đập tay QA ĐẠT!', instant);
        else if (a.id === 'QA') sendTo(a, SPECIAL_SPOTS.highfive_b.pos, 'reviewing', 'highfive', false, 0.44, '★ T-12 QA ĐẠT!', instant);
        else if (a.id === 'Bep' || a.id === 'Lumi' || a.id === 'Aria') sendTo(a, a.home, 'working', 'clap', true, 0.44, '👏 Chúc mừng QA ĐẠT!', instant);
        else if (a.id === 'Bup') sendTo(a, LIFE_SLOTS.pingpong_a.pos, 'idle', 'clap', false, 0.44, '👏 QA ĐẠT!', instant);
        else if (a.id === 'Vit') sendTo(a, LIFE_SLOTS.pantry_a.pos, 'idle', 'clap', false, 0.44, '👏 QA ĐẠT!', instant);
        else sendTo(a, a.home, 'working', 'working', true, 0.44, 'Đang làm', instant);
      }
    } else if (eventMode === 'standup') {
      // 8h VN short standup huddle facing wall-mounted Planning Whiteboard (-0.95, -4.31)!
      const ring = [
        ['Bep', -0.95, -3.45, Math.PI, 'explain', '📋 Điều phối họp 8h'],
        ['U',   -2.10, -1.62, Math.PI, 'chat', 'Họp đứng 8h'],
        ['Vit', -1.35, -1.52, Math.PI, 'chat', 'Họp đứng 8h'],
        ['Bup', -0.55, -1.52, Math.PI, 'chat', 'Họp đứng 8h'],
        ['Lumi', 0.25, -1.60, Math.PI, 'chat', 'Họp đứng 8h'],
        ['Aria', 1.05, -1.68, -2.7,    'chat', 'Họp đứng 8h'],
        ['QA',   1.80, -1.85, -2.5,    'chat', 'Báo cáo QA'],
      ];
      const setIds = new Set(ring.map((r) => r[0]));
      for (const [id, x, z, ry, act, sub] of ring) sendTo(byId[id], [x, z, ry], 'working', act, false, 0.44, sub, instant);
      for (const a of actors) if (!setIds.has(a.id)) sendTo(a, a.home, 'working', 'working', true, 0.44, 'Trực hệ thống', instant);
    } else if (eventMode === 'trio') {
      const line = [
        ['Bep',      -1.20, 0.74,  0.08, 'working', 'stand', 'Tóc đỏ ruby · Điều phối'],
        ['Vit',      -0.40, 0.70,  0.04, 'idle',    'stand', 'Tóc nâu hạt dẻ · Vàng'],
        ['Bup',       0.40, 0.70, -0.04, 'waiting_operator', 'stand', 'Tóc vàng · Ruy-băng ngọc'],
        ['AntiHome',  1.20, 0.76, -0.10, 'working', 'stand', 'Tóc cam đồng · Áo chàm'],
      ];
      const ids = new Set(line.map((x) => x[0]));
      for (const [id, x, z, ry, st, act, sub] of line) sendTo(byId[id], [x, z, ry], st, act, false, 0.44, sub, instant);
      for (const a of actors) if (!ids.has(a.id)) sendTo(a, a.home, 'working', 'working', true, 0.44, 'Đang làm', instant);
    } else if (eventMode === 'qafail') {
      for (const a of actors) {
        if (a.id === 'QA') sendTo(a, SPECIAL_SPOTS.qafail_qa.pos, 'blocked', 'explain', false, 0.44, '⚠ Trao đổi QA FAIL', instant);
        else if (a.id === 'U') sendTo(a, a.home, 'blocked', 'blocked', true, 0.44, 'T-12 · Sửa lỗi QA', instant);
        else sendTo(a, a.home, 'working', 'working', true, 0.44, STATE_LABELS.working, instant);
      }
    } else {
      // 'auto': real canonical payload states + autonomous §3b idle FSM walking between zones!
      // On initial vibrant showcase when no live agent is ping-ponging, seed attractive preferred slots.
      const prefOrder = ['pingpong_a', 'pingpong_b', 'pantry_a', 'pantry_b', 'sofa_l', 'yoga', 'balcony', 'sofa_r', 'bookshelf', 'pet_cat'];
      let pi = 0; let napTaken = false; let noticeTaken = false;
      for (const a of actors) {
        const info = snap[a.id];
        const st = info?.state || (a.id === 'QA' ? 'reviewing' : (a.id === 'Vit' || a.id === 'Lumi') ? 'idle' : a.id === 'Mate20X' ? 'quota_locked' : a.id === 'Bup' ? 'waiting_operator' : 'working');
        const tag = info?.taskRef ? `${info.taskRef} · ${STATE_LABELS[st]}` : STATE_LABELS[st];
        if (st === 'idle') {
          let sl = fsm.getSlot(a.id);
          if (!sl) { const k = fsm.assignIdle(a.id, prefOrder[pi++ % prefOrder.length]); sl = k ? { key: k, ...LIFE_SLOTS[k] } : null; }
          if (sl) sendTo(a, sl.pos, 'idle', sl.action, sl.sit, sl.seatY, sl.sub, instant);
          else sendTo(a, a.home, 'idle', 'idle', true, 0.44, tag, instant);
        } else {
          fsm.release(a.id);
          if (st === 'reviewing' && a.id === 'QA') sendTo(a, SPECIAL_SPOTS.qa_patrol.pos, st, 'reviewing', false, 0.44, info?.taskRef ? `${info.taskRef} · Đang QA` : '🔍 Đang QA', instant);
          else if (st === 'waiting_operator' && !noticeTaken) { noticeTaken = true; sendTo(a, SPECIAL_SPOTS.notice.pos, st, 'waiting', false, 0.44, info?.taskRef ? `${info.taskRef} · Chờ duyệt` : '✋ Chờ anh duyệt', instant); }
          else if (st === 'quota_locked' && !napTaken) { napTaken = true; sendTo(a, SPECIAL_SPOTS.nap_bed.pos, st, 'nap', true, 0.37, '💤 Hết hạn mức · ngủ trưa', instant); }
          else if (st === 'blocked') sendTo(a, a.home, st, 'blocked', true, 0.44, tag, instant);
          else if (st === 'offline') sendTo(a, a.home, st, 'idle', true, 0.44, 'Ngoại tuyến', instant);
          else sendTo(a, a.home, st, st === 'queued' ? 'queued' : 'working', true, 0.44, a.id === 'Bep' ? 'T-12 · Lập kế hoạch' : tag, instant);
        }
      }
      const idleCount = actors.filter((a) => a.state === 'idle').length;
      if (idleCount <= 1 && !data?.isLive) {
        const pair = [['Vit', 'pantry_a'], ['Lumi', 'pantry_b'], ['AntiWork', 'yoga']];
        for (const [id, sk] of pair) {
          if (['working', 'queued', 'idle', 'offline'].includes(byId[id].state)) {
            fsm.assignIdle(id, sk);
            const sl = LIFE_SLOTS[sk];
            sendTo(byId[id], sl.pos, 'idle', sl.action, sl.sit, sl.seatY, sl.sub, instant);
          }
        }
      }
    }
    const evObj = LIFE_EVENTS.find((e) => e.id === eventMode) || LIFE_EVENTS[0];
    office.updateWhiteboard(data, evObj.label, isNight());
    onEventChange?.(eventMode);
  }
  applyTargets(true);

  function syncDynamicLights(nb) {
    scene.background.copy(bgDay).lerp(bgNight, nb);
    scene.fog.color.copy(scene.background);
    hemi.color.set(0xfff6e8).lerp(new THREE.Color(0x9ab2e8), nb);
    hemi.groundColor.set(0xd8b692).lerp(new THREE.Color(0x4a3423), nb);
    hemi.intensity = 1.48 - nb * 0.56;
    key.color.set(0xffe9c2).lerp(new THREE.Color(0xffc273), nb);
    key.intensity = 1.58 - nb * 0.24;
    rim.color.set(0xd4ecff).lerp(new THREE.Color(0x78b0ff), nb);
    rim.intensity = 0.72 - nb * 0.16;
    if (bloom) { bloom.strength = 0.11 + nb * 0.24; bloom.threshold = 0.96 - nb * 0.14; }
    if (vigPass) vigPass.uniforms.uNight.value = nb;
  }
  syncDynamicLights(nightBlend);

  function setCameraPreset(name, instant = false) {
    const p = CAM_PRESETS[name] || CAM_PRESETS.wide;
    if (instant) { camAnim = null; camera.position.set(...p.pos); controls.target.set(...p.target); controls.update(); }
    else camAnim = { pos: new THREE.Vector3(...p.pos), target: new THREE.Vector3(...p.target) };
  }
  function focusAgent(id, instant = false) {
    const a = byId[id]; if (!a) return;
    const p = a.actor.root.position;
    const [cx, cz] = rot2(p.x, p.z, a.ry, 0.24, 2.35);
    const gp = new THREE.Vector3(cx, 1.54, cz);
    const gt = new THREE.Vector3(p.x, a.sit ? 1.02 : 1.18, p.z);
    if (instant) { camAnim = null; camera.position.copy(gp); controls.target.copy(gt); controls.update(); }
    else camAnim = { pos: gp, target: gt };
  }
  function setData(next) {
    data = next; dataAgeSec = next?.dataAgeSec ?? null;
    if (eventMode === 'auto') applyTargets(false);
    else { const evObj = LIFE_EVENTS.find((e) => e.id === eventMode) || LIFE_EVENTS[0]; office.updateWhiteboard(data, evObj.label, isNight()); }
  }
  function fit() {
    const w = Math.max(1, container.clientWidth || 1); const h = Math.max(1, container.clientHeight || 1);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    if (bloom) bloom.resolution.set(Math.max(1, w >> 1), Math.max(1, h >> 1));
  }
  function zoomBy(f) {
    camAnim = null;
    const off = camera.position.clone().sub(controls.target);
    off.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, off.length() / f)));
    camera.position.copy(controls.target).add(off); controls.update();
  }

  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  let down = null; let lastHover = 0;
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); return () => el.removeEventListener(ev, fn, opt); };
  const hitAgent = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(actors.map((a) => a.actor.root), true).find((h) => h.object.userData?.agentId)?.object.userData.agentId || null;
  };
  const selectAgent = (id) => {
    selectedId = ROSTER_BY_ID[id] ? id : null;
    marker.visible = Boolean(selectedId && byId[selectedId]);
    if (selectedId && byId[selectedId]) { byId[selectedId].greetLeft = 2.6; byId[selectedId].greetT = 0; }
  };

  const offs = [
    on(canvas, 'pointerdown', (e) => { camAnim = null; down = [e.clientX, e.clientY]; }),
    on(canvas, 'pointermove', (e) => {
      if (IS_MOBILE || e.buttons) return;
      const now = performance.now(); if (now - lastHover < 90) return; lastHover = now;
      hoveredId = hitAgent(e.clientX, e.clientY);
      canvas.style.cursor = hoveredId ? 'pointer' : 'grab';
    }),
    on(canvas, 'pointerup', (e) => {
      if (!down) return; const d = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
      if (d > 6) return;
      const id = hitAgent(e.clientX, e.clientY);
      if (id) { selectAgent(id); focusAgent(id, false); onSelectAgent?.(id); }
    }),
  ];

  const aq = createAdaptiveQualityController({
    initialDpr: renderer.getPixelRatio(), lowDpr: IS_MOBILE ? 0.9 : 0.80, fpsThreshold: 30, evalWindowMs: 2800, loadStartMs,
    onChange: ({ dpr }) => { usePost = false; renderer.setPixelRatio(dpr); fit(); },
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const amp = reduced ? 0 : 1;
  let raf = 0; let lastT = performance.now(); let lastHud = 0; let time = 0;

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0.001, (t - lastT) / 1000)); lastT = t; time += dt;
    if (dataAgeSec !== null) dataAgeSec += dt;

    const targetNight = isNight() ? 1 : 0;
    if (Math.abs(targetNight - nightBlend) > 0.002) {
      nightBlend += (targetNight - nightBlend) * Math.min(1, dt * 4.5);
      syncDynamicLights(nightBlend);
    }

    if (eventMode === 'auto' && !reduced) {
      const idleIds = actors.filter((a) => a.state === 'idle').map((a) => a.id);
      const swaps = fsm.step(dt, idleIds);
      for (const [id, sk] of swaps) {
        let pick = sk;
        if ((sk === 'pingpong_a' || sk === 'pingpong_b') && idleIds.length >= 2) {
          const mate = idleIds.find((x) => x !== id && fsm.getSlot(x)?.key !== (sk === 'pingpong_a' ? 'pingpong_b' : 'pingpong_a'));
          const osk = sk === 'pingpong_a' ? 'pingpong_b' : 'pingpong_a';
          if (mate) { fsm.assignIdle(mate, osk); const osl = LIFE_SLOTS[osk]; sendTo(byId[mate], osl.pos, 'idle', osl.action, osl.sit, osl.seatY, osl.sub, false); }
        } else if ((sk === 'pingpong_a' || sk === 'pingpong_b') && idleIds.length < 2) {
          pick = fsm.assignIdle(id, 'yoga') || sk;
        }
        const sl = LIFE_SLOTS[pick];
        if (sl && byId[id]) sendTo(byId[id], sl.pos, 'idle', sl.action, sl.sit, sl.seatY, sl.sub, false);
      }
    }

    shIMMat.opacity = 0.42 * (1 - nightBlend * 0.35);
    let ppCount = 0; let panCount = 0; let napOn = false;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i]; const p = a.actor.root.position;
      let moving = false;
      if (a.path.length && !reduced) {
        const [wx, wz] = a.path[0];
        const dx = wx - p.x; const dz = wz - p.z; const d = Math.hypot(dx, dz);
        if (d > 0.08) {
          moving = true;
          const st = Math.min(d, 1.85 * dt);
          p.x += (dx / d) * st; p.z += (dz / d) * st; a.walkDist += st;
          a.ry += angDiff(a.ry, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
        } else {
          p.x = wx; p.z = wz; a.path.shift();
          moving = a.path.length > 0;
        }
      } else {
        p.x = a.goal[0]; p.z = a.goal[1];
        a.ry += angDiff(a.ry, a.goal[2]) * Math.min(1, dt * 8);
      }
      a.actor.root.rotation.y = a.ry;
      if (a.greetLeft > 0) { a.greetLeft = Math.max(0, a.greetLeft - dt); a.greetT += dt; }
      if (a.action === 'pingpong' && !moving) ppCount++;
      if (a.action === 'chat' && !moving && p.x < -3.8 && p.z < -2.3) panCount++;
      if (a.action === 'nap' && !moving) napOn = true;

      imM.makeTranslation(p.x, 0.022, p.z); ringIM.setMatrixAt(i, imM);
      ringIM.setColorAt(i, imC.set(STATE_COLORS[a.state] || a.meta.color));
      if (!a.sit || moving) imM.makeTranslation(p.x, 0.019, p.z); else imM.makeScale(0, 0, 0);
      shIM.setMatrixAt(i, imM);

      const camDist = camera.position.distanceTo(p);
      const hideBg = eventMode === 'highfive' && a.action !== 'highfive' && a.id !== hoveredId && a.id !== selectedId && camDist < 4.5;
      const showLabel = !hideBg && (camDist < 4.9 || a.id === hoveredId || a.id === selectedId);
      a.actor.updatePose({
        state: a.state, action: a.action, sit: a.sit, moving,
        walkDist: a.walkDist, worldT: time, greet: Math.min(1, a.greetLeft * 2.5), greetT: a.greetT, ppSide: p.z < 2.97 ? 1 : -1,
        t: time + a.phase, dt, amp, seatY: a.seatY, camDist, showLabel,
        nightBlend, labelSub: a.sub || STATE_LABELS[a.state],
      });
      if (a.id === selectedId) marker.position.set(p.x, 0.026, p.z);
    }
    ringIM.instanceMatrix.needsUpdate = true;
    if (ringIM.instanceColor) ringIM.instanceColor.needsUpdate = true;
    shIM.instanceMatrix.needsUpdate = true;

    office.update(time, nightBlend, eventMode, amp, {
      pingPongActive: ppCount >= 2,
      pantryChatActive: panCount >= 2,
      napActive: napOn,
      remoteOffline: byId.AntiWork?.state === 'offline',
    });

    if (camAnim) {
      const ck = Math.min(1, 1 - Math.exp(-dt * 6));
      camera.position.lerp(camAnim.pos, ck); controls.target.lerp(camAnim.target, ck);
      if (camera.position.distanceTo(camAnim.pos) < 0.025) camAnim = null;
    }
    controls.update();

    if (usePost && composer) composer.render(); else renderer.render(scene, camera);
    aq.recordFrame(t);
    if (t - lastHud > 250) {
      lastHud = t;
      perfHud?.update({ ...aq.getMetrics(), drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dataAgeSec });
    }
  }

  const start = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  offs.push(on(document, 'visibilitychange', () => { if (document.hidden) { stop(); aq.pause(performance.now()); } else { aq.resume(performance.now()); start(); } }));
  offs.push(on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); destroy(); onFallback?.('webgl-context-lost'); }));
  const ro = new ResizeObserver(fit); ro.observe(container);
  onTimeChange?.(timeMode, isNight()); fit();
  if (!document.hidden) start(); else aq.pause();

  let dead = false;
  function destroy() {
    if (dead) return; dead = true; stop(); ro.disconnect(); for (const o of offs) o();
    controls.dispose(); for (const a of actors) a.actor.dispose(); office.dispose();
    draco.dispose(); shadowTex.dispose();
    marker.geometry.dispose(); markerMat.dispose(); ringGeo.dispose(); ringIMMat.dispose(); shGeo.dispose(); shIMMat.dispose();
    composer?.dispose?.(); renderer.dispose(); canvas.remove();
  }

  return {
    setData, selectAgent, zoomBy, resetCamera: () => setCameraPreset('wide'), setCameraPreset, focusAgent,
    setTimeMode(m, instant = false) {
      timeMode = m === 'day' || m === 'night' ? m : 'auto';
      const n = isNight();
      if (instant) { nightBlend = n ? 1 : 0; syncDynamicLights(nightBlend); }
      const evObj = LIFE_EVENTS.find((e) => e.id === eventMode) || LIFE_EVENTS[0];
      office.updateWhiteboard(data, evObj.label, n);
      onTimeChange?.(timeMode, n);
    },
    setEventMode(ev, instant = false) {
      if (ev !== 'trio' && !LIFE_EVENTS.some((x) => x.id === ev)) return;
      eventMode = ev; applyTargets(instant);
    },
    getEventMode: () => eventMode,
    getTimeMode: () => ({ mode: timeMode, night: isNight() }),
    getMetrics: () => ({
      ...aq.getMetrics(),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      postFx: usePost,
      roomLoaded: office.isLoaded(),
      loadedAvatars: loadedCount,
      totalAvatars: nAgents,
      night: isNight(),
      eventMode,
      dataAgeSec,
    }),
    destroy,
  };
}
