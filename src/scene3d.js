import * as THREE from 'three';
import {
  OrbitControls, GLTFLoader, DRACOLoader, RGBELoader, RoomEnvironment,
  EffectComposer, RenderPass, UnrealBloomPass, OutputPass, MeshoptDecoder,
} from '../vendor/three/three-addons.module.js';
import { NEXT_ROSTER, ROSTER_BY_ID } from './constants.js';
import { createAdaptiveQualityController } from './adaptive-quality.js';
import { createAvatarActor } from './avatar-rig.js';
import { buildOfficeEnvironment, makeContactShadowTex, DESKS, LOUNGE_SLOTS, rot2 } from './office-build.js';

const IS_MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
export const isVietnamNight = (d = new Date()) => { const h = (d.getUTCHours() + 7) % 24; return h >= 18 || h < 6; };

const CAM_PRESETS = {
  wide:   { pos: [8.8, 13.8, 21.0], target: [0.0, 0.35, 0.25] },    // Toàn cảnh trọn vẹn cả 9 khu + cửa sổ thành phố
  close:  { pos: [-0.15, 2.02, 0.82], target: [0.0, 1.18, -4.65] }, // Cận 3 nhân vật Ú · Vịt Búp · Búp
  close2: { pos: [-0.15, 2.05, 4.25], target: [-0.15, 1.06, 0.65] }, // Cận Chị Bẹp · Lumi · Aria
  qa:     { pos: [6.4, 2.35, -0.4],  target: [7.5, 1.08, -4.6] },
  lounge: { pos: [2.1, 2.5, 9.2],    target: [1.5, 0.85, 4.6] },
  server: { pos: [-4.4, 2.5, 4.8],   target: [-8.2, 1.0, 0.8] },
};

const webgl2Ok = () => {
  try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return Boolean(g); }
  catch { return false; }
};
const angDiff = (a, b) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; return d < -Math.PI ? d + Math.PI * 2 : d; };

export function createOfficeScene({
  container, perfHud, onSelectAgent, onFallback,
  initialDpr = IS_MOBILE ? 1.15 : 1.5,
  timeMode: initTime = 'auto', camPreset: initCam = 'wide', onTimeChange, onReady,
} = {}) {
  const loadStartMs = performance.now();
  if (!webgl2Ok()) { onFallback?.('webgl-unavailable'); return null; }

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: !IS_MOBILE, alpha: false, powerPreference: IS_MOBILE ? 'default' : 'high-performance' }); }
  catch { onFallback?.('webgl-unavailable'); return null; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialDpr, IS_MOBILE ? 1.2 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // Three 0.187 default soft PCF (zero deprecation warning)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;

  const canvas = renderer.domElement;
  canvas.className = 'vp3d-canvas';
  canvas.setAttribute('aria-label', 'Văn phòng 3D của 10 Agent NEXT.');
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const bgDay = new THREE.Color(0xcfe4fb);
  const bgNight = new THREE.Color(0x070b18);
  scene.background = bgDay.clone();
  scene.fog = new THREE.FogExp2(0xcfe4fb, 0.0055);

  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.25, 140);
  const sp = CAM_PRESETS[initCam] || CAM_PRESETS.wide;
  camera.position.set(...sp.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...sp.target);
  controls.enableDamping = true; controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.47; controls.minPolarAngle = 0.22;
  controls.minDistance = 2.0; controls.maxDistance = 40;
  controls.update();

  // HDRI IBL (instant RoomEnvironment -> Poly Haven CC0 day/night HDRIs)
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = roomEnv;
  const env = { day: null, night: null };
  const rgbe = new RGBELoader();
  for (const [k, f] of [['day', 'day.hdr'], ['night', 'night.hdr']]) {
    rgbe.load(`./assets/env/${f}`, (h) => {
      h.mapping = THREE.EquirectangularReflectionMapping;
      env[k] = pmrem.fromEquirectangular(h).texture; h.dispose(); applyLighting();
    }, undefined, () => {});
  }

  // Lighting rig (balanced warm vibrant day <-> cozy moody amber night!)
  const hemi = new THREE.HemisphereLight(0xfff6e8, 0xb89674, 0.62);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffebc8, 1.75);
  sun.position.set(11, 18, 12); sun.castShadow = true;
  const sm = IS_MOBILE ? 1024 : 1536;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -14.5, right: 14.5, top: 12.5, bottom: -12.5, near: 2, far: 52 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
  rim.position.set(-10, 9, -8); scene.add(rim);

  // Cozy warm interior pendant pools (dramatic golden glow at night!)
  const warmLights = [
    [-0.2, 2.55, 1.2, 0xffaa44, 8.5],
    [0.0, 2.55, -3.4, 0xffbe66, 9.5],
    [1.1, 2.55, 4.8, 0xff9f40, 8.0],
    [7.6, 2.55, 2.6, 0xffad4a, 8.5],
    [-7.8, 2.55, -1.6, 0x60a5fa, 8.0],
    [7.5, 2.55, -4.4, 0x34d399, 7.0],
  ].map(([x, y, z, col, dist]) => {
    const pl = new THREE.PointLight(col, 0.25, dist, 1.6);
    pl.position.set(x, y, z); scene.add(pl); return pl;
  });

  // Subtle UnrealBloom on PC high-tier only
  let useBloom = !IS_MOBILE;
  let composer = null; let bloom = null;
  if (useBloom) {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.4, 0.96);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch { composer = null; useBloom = false; }
  }

  const draco = new DRACOLoader(); draco.setDecoderPath('./vendor/three/draco/');
  const gltfLoader = new GLTFLoader(); gltfLoader.setDRACOLoader(draco); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  const shadowTex = makeContactShadowTex();
  const office = buildOfficeEnvironment(scene, gltfLoader, shadowTex);

  const markerMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false });
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 28), markerMat);
  marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);

  // Flying golden task folder (maker -> QA)
  const folder = new THREE.Group();
  const fMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
  folder.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.25), fMat));
  const fPap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.065, 0.2), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  folder.add(fPap); folder.visible = false; scene.add(folder);
  let transfer = null; let lastTk = '';

  let loadedCount = 0;
  let timeMode = initTime === 'day' || initTime === 'night' ? initTime : 'auto';
  const isNight = () => (timeMode === 'night' ? true : timeMode === 'day' ? false : isVietnamNight());

  const actors = NEXT_ROSTER.map((meta, i) => {
    const [dx, dz, dry] = DESKS[meta.agent_id];
    const [sx, sz] = rot2(dx, dz, dry, 0, -0.64);
    const actor = createAvatarActor(meta, gltfLoader, { shadowTex, onLoaded: () => { if (++loadedCount === NEXT_ROSTER.length) onReady?.(); } });
    actor.root.position.set(sx, 0, sz); actor.root.rotation.y = dry; scene.add(actor.root);
    return { meta, actor, state: 'idle', pose: 'desk', seatY: 0.44, home: [sx, sz, dry], goal: [sx, sz, dry], ry: dry, phase: i * 1.37, ag: null };
  });

  function applyLighting() {
    const night = isNight();
    scene.background.copy(night ? bgNight : bgDay);
    scene.fog.color.copy(night ? bgNight : bgDay);
    scene.fog.density = night ? 0.014 : 0.0045;
    scene.environment = (night ? env.night : env.day) || roomEnv;
    scene.environmentIntensity = night ? 0.16 : 0.48;
    renderer.toneMappingExposure = night ? 1.06 : 0.94;
    if (night) {
      hemi.color.set(0x312e81); hemi.groundColor.set(0x231710); hemi.intensity = 0.24;
      sun.color.set(0x818cf8); sun.intensity = 0.34; sun.position.set(-8, 16, 11);
      rim.color.set(0xf59e0b); rim.intensity = 0.44;
      warmLights.forEach((pl, i) => {
        pl.visible = true;
        pl.intensity = i === 4 ? 3.8 : i === 5 ? 3.4 : 6.2;
        if (i === 5) pl.color.set(data?.qaFail ? 0xf43f5e : 0x34d399);
      });
      if (bloom) { bloom.strength = 0.36; bloom.threshold = 0.82; }
    } else {
      hemi.color.set(0xfff7eb); hemi.groundColor.set(0xb5916d); hemi.intensity = 0.68;
      sun.color.set(0xffe9c2); sun.intensity = 1.78; sun.position.set(11, 18, 12);
      rim.color.set(0x93c5fd); rim.intensity = 0.58;
      warmLights.forEach((pl) => { pl.visible = false; pl.intensity = 0; });
      if (bloom) { bloom.strength = 0.14; bloom.threshold = 0.98; }
    }
    office.setSkyMode(night);
    office.updateBoards(data, night);
    for (const a of actors) a.actor.updateLabel(a.ag, night);
    onTimeChange?.(timeMode, night);
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let data = null; let dataAgeSec = null; let selectedId = null; let first = true; let camAnim = null;

  function setCameraPreset(name, instant = false) {
    const p = CAM_PRESETS[name] || CAM_PRESETS.wide;
    if (instant) { camAnim = null; camera.position.set(...p.pos); controls.target.set(...p.target); controls.update(); }
    else camAnim = { pos: new THREE.Vector3(...p.pos), target: new THREE.Vector3(...p.target) };
  }
  function focusAgent(id, instant = false) {
    const a = actors.find((x) => x.meta.agent_id === id); if (!a) return;
    const p = a.actor.root.position; const [cx, cz] = rot2(p.x, p.z, a.ry, 0.15, 2.55);
    const gp = new THREE.Vector3(cx, 1.72, cz); const gt = new THREE.Vector3(p.x, 1.12, p.z);
    if (instant) { camAnim = null; camera.position.copy(gp); controls.target.copy(gt); controls.update(); }
    else camAnim = { pos: gp, target: gt };
  }
  function setData(next) {
    data = next; dataAgeSec = next?.dataAgeSec ?? null;
    const night = isNight(); let li = 0;
    for (const a of actors) {
      const ag = next?.agents?.find((x) => x.agent_id === a.meta.agent_id) || null;
      a.ag = ag; a.state = ag?.state || 'idle';
      if (a.state === 'idle') {
        const s = LOUNGE_SLOTS[li++ % LOUNGE_SLOTS.length];
        a.goal = [s[0], s[1], s[2]]; a.pose = s[3]; a.seatY = s[4];
      } else { a.goal = a.home; a.pose = 'desk'; a.seatY = 0.44; }
      if (first) { a.actor.root.position.set(a.goal[0], 0, a.goal[1]); a.ry = a.goal[2]; a.actor.root.rotation.y = a.ry; }
      a.actor.updateLabel(ag, night);
    }
    first = false;
    if (night) warmLights[5].color.set(next?.qaFail ? 0xf43f5e : 0x34d399);
    office.updateBoards(next, night);
    if (next?.transfer?.from) {
      const tk = `${next.scenarioIndex}:${next.transfer.from}:${next.transfer.ref}`;
      if (tk !== lastTk) {
        lastTk = tk;
        const fd = DESKS[next.transfer.from]; const td = DESKS[next.transfer.to || 'QA'];
        if (fd && td) { transfer = { from: new THREE.Vector3(fd[0], 1.15, fd[1]), to: new THREE.Vector3(td[0], 1.25, td[1]), t: 0, dur: 2.4 }; folder.visible = true; }
      }
    }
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

  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); const gnd = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3();
  let down = null;
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); return () => el.removeEventListener(ev, fn, opt); };
  const selectAgent = (id) => { selectedId = ROSTER_BY_ID[id] ? id : null; marker.visible = Boolean(selectedId); };
  const offs = [
    on(canvas, 'pointerdown', (e) => { camAnim = null; down = [e.clientX, e.clientY]; }),
    on(canvas, 'pointerup', (e) => {
      if (!down) return; const d = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
      if (d > 6) return;
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      let id = ray.intersectObjects(actors.map((a) => a.actor.root), true).find((h) => h.object.userData?.agentId)?.object.userData.agentId;
      if (!id && ray.ray.intersectPlane(gnd, hit)) {
        let best = 1.2;
        for (const a of actors) { const dd = Math.hypot(hit.x - a.actor.root.position.x, hit.z - a.actor.root.position.z); if (dd < best) { best = dd; id = a.meta.agent_id; } }
      }
      if (id) { selectAgent(id); onSelectAgent?.(id); }
    }),
  ];

  const aq = createAdaptiveQualityController({
    initialDpr: renderer.getPixelRatio(), lowDpr: IS_MOBILE ? 0.85 : 1.0, fpsThreshold: 28, evalWindowMs: 3000, loadStartMs,
    onChange: ({ dpr }) => {
      useBloom = false; renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = false; sun.castShadow = false;
      scene.traverse((o) => { if (o.isMesh && o.material) o.material.needsUpdate = true; });
      fit();
    },
  });

  let raf = 0; let lastT = performance.now(); let lastHud = 0; let lastBd = 0; let time = 0;
  const amp = reduced ? 0 : 1;

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0.001, (t - lastT) / 1000)); lastT = t; time += dt;
    if (dataAgeSec !== null) dataAgeSec += dt;
    const night = isNight();
    for (const a of actors) {
      const p = a.actor.root.position; const [gx, gz, gry] = a.goal;
      const dx = gx - p.x; const dz = gz - p.z; const dist = Math.hypot(dx, dz);
      const mov = dist > 0.08 && !reduced;
      if (mov) { const st = Math.min(dist, 2.6 * dt); p.x += (dx / dist) * st; p.z += (dz / dist) * st; a.ry += angDiff(a.ry, Math.atan2(dx, dz)) * Math.min(1, dt * 8); }
      else { p.x = gx; p.z = gz; a.ry += angDiff(a.ry, gry) * Math.min(1, dt * 7); }
      a.actor.root.rotation.y = a.ry;
      a.actor.updatePose(a.state, a.pose, mov, time + a.phase, dt, amp, a.seatY, camera.position.distanceTo(p));
      if (a.meta.agent_id === selectedId) marker.position.set(p.x, 0.03, p.z);
    }
    if (transfer) {
      transfer.t += dt; const u = transfer.t / transfer.dur;
      if (u >= 1) { transfer.t = 0; if (!data?.transfer) { transfer = null; folder.visible = false; } }
      else { folder.position.lerpVectors(transfer.from, transfer.to, u); folder.position.y += Math.sin(u * Math.PI) * 2.1; folder.rotation.set(0.25 * Math.sin(u * Math.PI * 2), u * Math.PI * 2, 0.1); }
    }
    office.updateVisualState(data, time, night, amp);
    if (camAnim) {
      const ck = Math.min(1, 1 - Math.exp(-dt * 6));
      camera.position.lerp(camAnim.pos, ck); controls.target.lerp(camAnim.target, ck);
      if (camera.position.distanceTo(camAnim.pos) < 0.03) camAnim = null;
    }
    controls.update();
    if (useBloom && composer) composer.render(); else renderer.render(scene, camera);
    aq.recordFrame(t);
    if (t - lastHud > 250) {
      lastHud = t;
      perfHud?.update({ ...aq.getMetrics(), drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dataAgeSec });
    }
    if (t - lastBd > 15_000) { lastBd = t; if (timeMode === 'auto') applyLighting(); else office.updateBoards(data, night); }
  }
  const start = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  offs.push(on(document, 'visibilitychange', () => { if (document.hidden) { stop(); aq.pause(performance.now()); } else { aq.resume(performance.now()); start(); } }));
  offs.push(on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); destroy(); onFallback?.('webgl-context-lost'); }));
  const ro = new ResizeObserver(fit); ro.observe(container);
  applyLighting(); fit();
  if (!document.hidden) start(); else aq.pause();

  let dead = false;
  function destroy() {
    if (dead) return; dead = true; stop(); ro.disconnect(); for (const o of offs) o();
    controls.dispose(); for (const a of actors) a.actor.dispose(); office.dispose();
    draco.dispose(); shadowTex.dispose(); roomEnv.dispose(); env.day?.dispose(); env.night?.dispose(); pmrem.dispose();
    marker.geometry.dispose(); markerMat.dispose(); composer?.dispose?.(); renderer.dispose(); canvas.remove();
  }
  return {
    setData, selectAgent, zoomBy, resetCamera: () => setCameraPreset('wide'), setCameraPreset, focusAgent,
    setTimeMode: (m) => { timeMode = m === 'day' || m === 'night' ? m : 'auto'; applyLighting(); },
    getTimeMode: () => ({ mode: timeMode, night: isNight() }),
    getMetrics: () => ({ ...aq.getMetrics(), drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, bloom: useBloom, loadedAvatars: loadedCount, totalAvatars: NEXT_ROSTER.length, night: isNight(), dataAgeSec }),
    destroy,
  };
}
