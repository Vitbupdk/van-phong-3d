// M0b Showcase 3D Engine — Cycles baked Day/Night crossfade, AgX/ACES tone mapping,
// subtle bloom + vignette (PC high tier), LOD1 auto-switch (mobile), Mục 3b life events.
import * as THREE from 'three';
import {
  OrbitControls, GLTFLoader, DRACOLoader, HDRLoader, RoomEnvironment,
  EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass, MeshoptDecoder,
} from '../vendor/three/three-addons.module.js';
import { ROSTER_BY_ID, STATE_COLORS, STATE_LABELS } from './constants.js';
import { createAdaptiveQualityController } from './adaptive-quality.js';
import { createAvatarActor } from './avatar-rig.js';
import {
  buildM0bShowcase, makeSoftDotTex, M0B_DESKS, M0B_SPOTS, M0B_HERO_IDS, rot2,
} from './showcase-m0b.js';

const IS_MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
export const isVietnamNight = (d = new Date()) => { const h = (d.getUTCHours() + 7) % 24; return h >= 18 || h < 6; };

// Standardized Mục 4 camera presets for repeatable screenshot comparison across milestones!
const CAM_PRESETS = {
  wide:     { pos: [7.6, 7.2, 9.6],    target: [-0.25, 0.72, -0.25] }, // Toàn cảnh khu mẫu (thấy trọn nắng xiên + pantry + 3 bàn + phòng kính QA)
  close:    { pos: [-0.30, 1.56, 3.00], target: [-0.55, 1.05, 0.88] }, // Cận 1 nhân vật: Chị Bẹp ngồi đúng ghế gõ phím!
  closeU:   { pos: [-0.15, 1.55, 0.05], target: [-0.35, 1.04, -2.18] },// Cận Ú ngồi gõ phím
  pantry:   { pos: [-0.65, 1.85, 0.85], target: [-2.85, 1.05, -2.05] },// Cận cảnh tán dóc uống nước ở pantry
  highfive: { pos: [-1.17, 1.80, 3.82], target: [-1.17, 1.32, -0.03] },// Cận cảnh đập tay QA ĐẠT (rộng thoáng, trọn vẹn banner + 2 nhãn!)
};

export const LIFE_EVENTS = [
  { id: 'chat',     label: '☕ Tán dóc uống nước (Pantry)' },
  { id: 'highfive', label: '★ QA ĐẠT · Đập tay chúc mừng!' },
  { id: 'work',     label: '💻 Cả nhóm ngồi bàn làm việc' },
  { id: 'qafail',   label: '⚠ QA FAIL · Trao đổi tại bàn' },
];

const VIGNETTE_SHADER = {
  uniforms: { tDiffuse: { value: null }, uStrength: { value: 0.24 }, uNight: { value: 0.0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uStrength; uniform float uNight; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 p = (vUv - 0.5) * 1.414;
      float vig = 1.0 - dot(p, p) * mix(uStrength, uStrength + 0.14, uNight);
      c.rgb *= clamp(vig, 0.68, 1.0);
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
  initialDpr = IS_MOBILE ? 1.15 : 1.5,
  timeMode: initTime = 'auto', camPreset: initCam = 'wide',
  eventMode: initEvent = 'chat',
  onTimeChange, onEventChange, onReady,
} = {}) {
  const loadStartMs = performance.now();
  if (!webgl2Ok()) { onFallback?.('webgl-unavailable'); return null; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !IS_MOBILE, alpha: false,
      powerPreference: IS_MOBILE ? 'default' : 'high-performance',
    });
  } catch { onFallback?.('webgl-unavailable'); return null; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialDpr, IS_MOBILE ? 1.25 : 1.75));
  renderer.shadowMap.enabled = false; // Static shadows + GI + AO are Cycles-baked (massive FPS win!)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const canvas = renderer.domElement;
  canvas.className = 'vp3d-canvas';
  canvas.setAttribute('aria-label', 'Khu mẫu Văn phòng 3D (Cycles baked) · Đội NEXT.');
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const bgDay = new THREE.Color(0xebe4d8);   // Soft warm studio cream backdrop harmonizing with light oak!
  const bgNight = new THREE.Color(0x0b1022); // Deep cozy twilight indigo backdrop!
  scene.background = bgDay.clone();
  scene.fog = new THREE.FogExp2(0xebe4d8, 0.011);

  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.15, 90);
  const sp = CAM_PRESETS[initCam] || CAM_PRESETS.wide;
  camera.position.set(...sp.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...sp.target);
  controls.enableDamping = true; controls.dampingFactor = 0.075;
  // Constrained dollhouse diorama orbit angles (Mục 2)
  controls.maxPolarAngle = Math.PI * 0.46; controls.minPolarAngle = 0.24;
  controls.minAzimuthAngle = -0.35; controls.maxAzimuthAngle = Math.PI * 0.56;
  controls.minDistance = 1.65; controls.maxDistance = 21.0;
  controls.update();

  // Lightweight HDRI IBL for dynamic characters, swaying plants & QA glass reflections!
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = roomEnv;
  const env = { day: null, night: null };
  const rgbe = new HDRLoader();
  for (const [k, f] of [['day', 'day.hdr'], ['night', 'night.hdr']]) {
    rgbe.load(`./assets/env/${f}`, (h) => {
      h.mapping = THREE.EquirectangularReflectionMapping;
      env[k] = pmrem.fromEquirectangular(h).texture; h.dispose();
      scene.environment = (isNight() ? env.night : env.day) || roomEnv;
    }, undefined, () => {});
  }

  // Minimal high-craft 3-light rig solely for dynamic characters & swaying plants (zero shadow map cost!)
  const hemi = new THREE.HemisphereLight(0xfff6e5, 0xc7a889, 0.85);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe4b3, 1.55); // Matches Cycles left-window sun direction!
  key.position.set(-10, 6.2, -0.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc2e2ff, 0.55);
  rim.position.set(6, 7, 8);
  scene.add(rim);

  // Post-processing: gentle UnrealBloom + soft radial Vignette + OutputPass (PC high tier only!)
  let usePost = !IS_MOBILE;
  let composer = null; let bloom = null; let vigPass = null;
  if (usePost) {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.14, 0.45, 0.94);
      composer.addPass(bloom);
      vigPass = new ShaderPass(VIGNETTE_SHADER);
      composer.addPass(vigPass);
      composer.addPass(new OutputPass());
    } catch { composer = null; usePost = false; }
  }

  const draco = new DRACOLoader(); draco.setDecoderPath('./vendor/three/draco/');
  const gltfLoader = new GLTFLoader(); gltfLoader.setDRACOLoader(draco); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  const shadowTex = makeSoftDotTex('rgba(42,30,20,0.68)', 'rgba(42,30,20,0)');

  const showcase = buildM0bShowcase(scene, gltfLoader, { isMobile: IS_MOBILE });

  // Selection ring marker
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false });
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.48, 28), markerMat);
  marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);

  let timeMode = initTime === 'day' || initTime === 'night' ? initTime : 'auto';
  const isNight = () => (timeMode === 'night' ? true : timeMode === 'day' ? false : isVietnamNight());
  let nightBlend = isNight() ? 1 : 0;
  let eventMode = LIFE_EVENTS.some((e) => e.id === initEvent) ? initEvent : 'chat';
  let data = null; let dataAgeSec = null; let selectedId = null; let hoveredId = null;
  let camAnim = null; let loadedCount = 0;

  // Build 4 hero VRoid CC0 characters (auto LOD1 on mobile; instanced rings + shadows = 2 DC total!)
  const ringGeo = new THREE.RingGeometry(0.28, 0.35, 24); ringGeo.rotateX(-Math.PI / 2);
  const ringIMMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.46, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const ringIM = new THREE.InstancedMesh(ringGeo, ringIMMat, M0B_HERO_IDS.length);
  ringIM.frustumCulled = false; scene.add(ringIM);
  const shGeo = new THREE.PlaneGeometry(0.86, 0.86); shGeo.rotateX(-Math.PI / 2);
  const shIMMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.36, depthWrite: false });
  const shIM = new THREE.InstancedMesh(shGeo, shIMMat, M0B_HERO_IDS.length);
  shIM.frustumCulled = false; scene.add(shIM);
  const imM = new THREE.Matrix4(); const imC = new THREE.Color();

  const actors = M0B_HERO_IDS.map((id, i) => {
    const meta = ROSTER_BY_ID[id];
    const [dx, dz, dry] = M0B_DESKS[id];
    const chairDist = id === 'Bep' ? -0.62 : -0.60;
    const [sx, sz] = id === 'QA' ? M0B_SPOTS.qaPatrol : rot2(dx, dz, dry, 0, chairDist);
    const actor = createAvatarActor(meta, gltfLoader, {
      shadowTex: null, useLod: IS_MOBILE,
      onLoaded: () => { if (++loadedCount === M0B_HERO_IDS.length) onReady?.(); },
    });
    actor.root.position.set(sx, 0, sz); actor.root.rotation.y = dry;
    scene.add(actor.root);
    return {
      meta, actor, id,
      home: [sx, sz, id === 'QA' ? M0B_SPOTS.qaPatrol[2] : dry],
      goal: [sx, sz, dry],
      ry: dry, phase: i * 1.45,
      state: 'working', action: 'working', sit: id !== 'QA', sub: 'Đang làm',
    };
  });

  function applyEventTargets(instant = false) {
    const by = Object.fromEntries(actors.map((a) => [a.id, a]));
    const set = (id, goal, state, action, sit, sub) => {
      const a = by[id]; if (!a) return;
      a.goal = goal; a.state = state; a.action = action; a.sit = sit; a.sub = sub;
      if (instant) {
        a.actor.root.position.set(goal[0], 0, goal[1]);
        a.ry = goal[2]; a.actor.root.rotation.y = goal[2];
      }
    };
    if (eventMode === 'chat') {
      // Bẹp & Ú ngồi gõ phím đúng ghế; Vịt Búp & QA đứng tán dóc uống nước bên pantry!
      set('Bep', by.Bep.home, 'working', 'working', true, 'T-12 · Điều phối');
      set('U',   by.U.home,   'working', 'working', true, 'T-12 · Đang code');
      set('Vit', M0B_SPOTS.chatA, 'idle', 'chat', false, '☕ Tán dóc uống nước');
      set('QA',  M0B_SPOTS.chatB, 'idle', 'chat', false, '☕ Nghỉ giải lao');
    } else if (eventMode === 'highfive') {
      // QA ĐẠT: đèn xanh, QA bước ra đập tay (high-five!) với Ú; Bẹp vỗ tay; Vịt ngồi làm việc!
      set('Bep', by.Bep.home, 'working', 'clap', true, '👏 Chúc mừng QA ĐẠT');
      set('U',   M0B_SPOTS.highfiveA, 'working', 'highfive', false, '★ Đập tay QA ĐẠT!');
      set('QA',  M0B_SPOTS.highfiveB, 'reviewing', 'highfive', false, '★ T-12 QA ĐẠT!');
      set('Vit', by.Vit.home, 'working', 'working', true, 'T-15 · Đang làm');
    } else if (eventMode === 'qafail') {
      // QA FAIL: đèn đỏ, QA ra bàn Ú chỉ màn hình trao đổi!
      set('Bep', by.Bep.home, 'working', 'working', true, 'T-16 · Theo dõi');
      set('U',   by.U.home,   'blocked', 'blocked', true, '⚠ T-12 · Sửa lỗi QA');
      set('Vit', by.Vit.home, 'working', 'working', true, 'T-15 · Research');
      set('QA',  M0B_SPOTS.qafailQA, 'reviewing', 'explain', false, '🔴 Trao đổi QA FAIL');
    } else {
      // Tất cả ngồi đúng ghế làm việc + QA cầm kính lúp kiểm tra trong phòng kính!
      set('Bep', by.Bep.home, 'working', 'working', true, 'T-12 · Lập kế hoạch');
      set('U',   by.U.home,   'working', 'working', true, 'T-12 · Gõ phím');
      set('Vit', by.Vit.home, 'queued',  'working', true, 'T-15 · Đang làm');
      set('QA',  M0B_SPOTS.qaPatrol, 'reviewing', 'reviewing', false, '🔍 T-10 · Đang QA');
    }
    const evObj = LIFE_EVENTS.find((e) => e.id === eventMode) || LIFE_EVENTS[0];
    showcase.updateWhiteboard(data, evObj.label, isNight());
    onEventChange?.(eventMode, evObj.label);
  }
  applyEventTargets(true);

  const _c = new THREE.Color();
  function syncDynamicLights(nb) {
    _c.copy(bgDay).lerp(bgNight, nb);
    scene.background.copy(_c);
    scene.fog.color.copy(_c);
    scene.fog.density = 0.008 + nb * 0.010;
    scene.environmentIntensity = 0.62 - nb * 0.34;
    // Match character lighting smoothly to Cycles Day sunlit vs Night warm pendant bake!
    hemi.color.set(0xfff6e5).lerp(new THREE.Color(0x4a558c), nb);
    hemi.groundColor.set(0xc9a98a).lerp(new THREE.Color(0x4a2f1a), nb);
    hemi.intensity = 0.88 - nb * 0.46;
    key.color.set(0xffe4b3).lerp(new THREE.Color(0xffbe73), nb);
    key.position.set(-10 + nb * 10, 6.2 + nb * 2.5, -0.5 + nb * 1.5);
    key.intensity = 1.52 - nb * 0.42;
    rim.color.set(0xc2e2ff).lerp(new THREE.Color(0x60a5fa), nb);
    rim.intensity = 0.56 - nb * 0.14;
    if (bloom) { bloom.strength = 0.12 + nb * 0.24; bloom.threshold = 0.96 - nb * 0.12; }
    if (vigPass) { vigPass.uniforms.uNight.value = nb; }
  }
  syncDynamicLights(nightBlend);

  function setCameraPreset(name, instant = false) {
    const p = CAM_PRESETS[name] || CAM_PRESETS.wide;
    if (instant) { camAnim = null; camera.position.set(...p.pos); controls.target.set(...p.target); controls.update(); }
    else camAnim = { pos: new THREE.Vector3(...p.pos), target: new THREE.Vector3(...p.target) };
  }
  function focusAgent(id, instant = false) {
    const a = actors.find((x) => x.id === id); if (!a) return;
    const p = a.actor.root.position;
    const [cx, cz] = rot2(p.x, p.z, a.ry, 0.22, 2.25);
    const gp = new THREE.Vector3(cx, 1.54, cz);
    const gt = new THREE.Vector3(p.x, a.sit ? 1.02 : 1.18, p.z);
    if (instant) { camAnim = null; camera.position.copy(gp); controls.target.copy(gt); controls.update(); }
    else camAnim = { pos: gp, target: gt };
  }
  function setData(next) {
    data = next; dataAgeSec = next?.dataAgeSec ?? null;
    const evObj = LIFE_EVENTS.find((e) => e.id === eventMode) || LIFE_EVENTS[0];
    showcase.updateWhiteboard(data, evObj.label, isNight());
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

  // Pointer pick + hover label reveal (Mục 2: chạm nhân vật → camera bay tới!)
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  let down = null; let lastHoverT = 0;
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); return () => el.removeEventListener(ev, fn, opt); };
  const hitAgent = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(actors.map((a) => a.actor.root), true).find((h) => h.object.userData?.agentId)?.object.userData.agentId || null;
  };
  const selectAgent = (id) => { selectedId = ROSTER_BY_ID[id] ? id : null; marker.visible = actors.some((a) => a.id === selectedId); };

  const offs = [
    on(canvas, 'pointerdown', (e) => { camAnim = null; down = [e.clientX, e.clientY]; }),
    on(canvas, 'pointermove', (e) => {
      if (IS_MOBILE || e.buttons) return;
      const now = performance.now(); if (now - lastHoverT < 90) return; lastHoverT = now;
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
    initialDpr: renderer.getPixelRatio(), lowDpr: IS_MOBILE ? 0.9 : 1.0, fpsThreshold: 28, evalWindowMs: 3000, loadStartMs,
    onChange: ({ dpr }) => {
      usePost = false; // Keep 100% of the Cycles-baked lightmap! Only drop post-processing composer.
      renderer.setPixelRatio(dpr);
      fit();
    },
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const amp = reduced ? 0 : 1;
  let raf = 0; let lastT = performance.now(); let lastHud = 0; let time = 0;

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0.001, (t - lastT) / 1000)); lastT = t; time += dt;
    if (dataAgeSec !== null) dataAgeSec += dt;

    // Smooth Day <-> Night lightmap crossfade (0.8s glide!)
    const targetNight = isNight() ? 1 : 0;
    if (Math.abs(targetNight - nightBlend) > 0.002) {
      nightBlend += (targetNight - nightBlend) * Math.min(1, dt * 4.5);
      syncDynamicLights(nightBlend);
    }

    shIMMat.opacity = 0.36 * (1 - nightBlend * 0.35);
    for (let ai = 0; ai < actors.length; ai++) {
      const a = actors[ai];
      const p = a.actor.root.position; const [gx, gz, gry] = a.goal;
      const dx = gx - p.x; const dz = gz - p.z; const dist = Math.hypot(dx, dz);
      const moving = dist > 0.06 && !reduced;
      if (moving) {
        const st = Math.min(dist, 2.2 * dt);
        p.x += (dx / dist) * st; p.z += (dz / dist) * st;
        a.ry += angDiff(a.ry, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
      } else {
        p.x = gx; p.z = gz;
        a.ry += angDiff(a.ry, gry) * Math.min(1, dt * 8);
      }
      a.actor.root.rotation.y = a.ry;
      imM.makeTranslation(p.x, 0.020, p.z); ringIM.setMatrixAt(ai, imM);
      ringIM.setColorAt(ai, imC.set(STATE_COLORS[a.state] || a.meta.color));
      if (!a.sit || moving) imM.makeTranslation(p.x, 0.018, p.z);
      else imM.makeScale(0, 0, 0);
      shIM.setMatrixAt(ai, imM);
      const camDist = camera.position.distanceTo(p);
      // Show big bold name label ONLY when zoomed close (< 4.5m), hovered, or selected (hide foreground bystander in highfive shot!)
      const hideBg = eventMode === 'highfive' && a.action !== 'highfive' && a.id !== hoveredId && a.id !== selectedId && camDist < 3.6;
      const showLabel = !hideBg && (camDist < 4.5 || a.id === hoveredId || a.id === selectedId);
      a.actor.updatePose({
        state: a.state, action: a.action, sit: a.sit, moving,
        t: time + a.phase, dt, amp, seatY: 0.44, camDist, showLabel,
        nightBlend, labelSub: a.sub || STATE_LABELS[a.state],
      });
      if (a.id === selectedId) marker.position.set(p.x, 0.025, p.z);
    }
    ringIM.instanceMatrix.needsUpdate = true;
    if (ringIM.instanceColor) ringIM.instanceColor.needsUpdate = true;
    shIM.instanceMatrix.needsUpdate = true;

    showcase.update(time, nightBlend, eventMode, amp);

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
  onTimeChange?.(timeMode, isNight());
  fit();
  if (!document.hidden) start(); else aq.pause();

  let dead = false;
  function destroy() {
    if (dead) return; dead = true; stop(); ro.disconnect(); for (const o of offs) o();
    controls.dispose(); for (const a of actors) a.actor.dispose(); showcase.dispose();
    draco.dispose(); shadowTex.dispose(); roomEnv.dispose(); env.day?.dispose(); env.night?.dispose(); pmrem.dispose();
    marker.geometry.dispose(); markerMat.dispose(); ringGeo.dispose(); ringIMMat.dispose(); shGeo.dispose(); shIMMat.dispose(); composer?.dispose?.(); renderer.dispose(); canvas.remove();
  }

  return {
    setData, selectAgent, zoomBy, resetCamera: () => setCameraPreset('wide'), setCameraPreset, focusAgent,
    setTimeMode(m, instant = false) {
      timeMode = m === 'day' || m === 'night' ? m : 'auto';
      const n = isNight();
      scene.environment = (n ? env.night : env.day) || roomEnv;
      if (instant) { nightBlend = n ? 1 : 0; syncDynamicLights(nightBlend); }
      const evObj = LIFE_EVENTS.find((e) => e.id === eventMode) || LIFE_EVENTS[0];
      showcase.updateWhiteboard(data, evObj.label, n);
      onTimeChange?.(timeMode, n);
    },
    setEventMode(ev, instant = false) {
      if (!LIFE_EVENTS.some((x) => x.id === ev)) return;
      eventMode = ev; applyEventTargets(instant);
    },
    getEventMode: () => eventMode,
    getTimeMode: () => ({ mode: timeMode, night: isNight() }),
    getMetrics: () => ({
      ...aq.getMetrics(),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      postFx: usePost,
      roomLoaded: showcase.isLoaded(),
      loadedAvatars: loadedCount,
      totalAvatars: M0B_HERO_IDS.length,
      night: isNight(),
      eventMode,
      dataAgeSec,
    }),
    destroy,
  };
}
