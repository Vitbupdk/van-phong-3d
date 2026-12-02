import * as THREE from 'three';
import { MUSE_ROSTER, ROSTER_BY_ID, BUCKET_COLORS } from './constants.js';
import { mergeBoxGeometries } from './geometry-batch.js';
import { buildAgentFigureGeometry, getFigureMaterial, disposeFigureCache } from './avatar-figure.js';
import { createAdaptiveQualityController } from './adaptive-quality.js';
import { formatAge } from './perf-hud.js';

// [x, z, ry] of each workstation (Muse sits on the -z side of its desk, facing +z).
export const DESKS = {
  'muse-main': [-8, -4.4, 0],
  'muse-1': [-2.6, -5.4, 0], 'muse-2': [0.6, -5.4, 0], 'muse-3': [3.8, -5.4, 0],
  'muse-5': [-1, -2, 0], 'muse-6': [2.2, -2, 0],
  'muse-4': [8.6, -4.4, -0.5],
};
// Khu nghỉ slots [x, z, ry, pose]
const LOUNGE = [
  [1.8, 2.9, 0, 'sofa'], [3, 2.9, 0, 'sofa'], [4.2, 2.9, 0, 'sofa'], [6.35, 4.8, -Math.PI / 2, 'sofa'],
  [0.3, 5.6, 0.8, 'stand'], [5.1, 6.4, -0.6, 'stand'], [2.6, 6.6, 0.2, 'stand'],
];
const OFFSET = new THREE.Vector3(16, 15, 16);
const BOUNDS = { x: 12, z: 8 };
const rot = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

function buildStaticSpecs() {
  const B = [];
  const b = (x, y, z, w, h, d, color, ry = 0) => B.push({ x, y, z, w, h, d, color, ry });
  // floor, zone tiles, walls, windows
  b(0, -0.05, 0, 24, 0.1, 16, '#ebe5da');
  b(-8, 0.005, -3.6, 6.4, 0.01, 6.4, '#f3d6e4');
  b(0.6, 0.005, -3.8, 9.4, 0.01, 6.6, '#dbe4f0');
  b(8.7, 0.005, -4.6, 5.8, 0.01, 6.6, '#cdeff3');
  b(3.4, 0.005, 4.7, 9, 0.01, 5.6, '#f1e3c8');
  b(0, 1.3, -8.1, 24.4, 2.6, 0.2, '#cfd8e3');
  b(-12.1, 1.3, 0, 0.2, 2.6, 16.4, '#c3cfdc');
  for (const x of [-2.4, 2.6]) b(x, 1.65, -7.98, 3.6, 1.1, 0.04, '#bfe3ff');
  b(5.7, 0.6, -5.1, 0.12, 1.2, 5.8, '#a5d8e0');
  // workstations
  for (const [id, [x, z, ry]] of Object.entries(DESKS)) {
    const accent = ROSTER_BY_ID[id].color;
    const wide = id === 'muse-main' ? 2.4 : id === 'muse-4' ? 2 : 1.6;
    const p = (lx, ly, lz, w, h, d, color) => { const [px, pz] = rot(x, z, ry, lx, lz); b(px, ly, pz, w, h, d, color, ry); };
    p(0, 0.74, 0, wide, 0.06, 0.8, '#c8a27a');
    for (const s of [-1, 1]) p(s * (wide / 2 - 0.06), 0.37, 0, 0.06, 0.72, 0.7, '#8b6b4a');
    p(0, 1.08, 0.26, 0.74, 0.44, 0.05, '#1f2937');
    p(0, 1.08, 0.228, 0.66, 0.36, 0.01, accent);
    p(0, 0.86, 0.28, 0.07, 0.22, 0.06, '#374151');
    p(0, 0.78, -0.12, 0.5, 0.02, 0.16, '#e5e7eb');
    p(0.42, 0.78, -0.1, 0.08, 0.02, 0.12, '#e5e7eb');
    p(-wide / 2 + 0.22, 0.83, 0.1, 0.1, 0.12, 0.1, accent);
    p(0, 0.46, -0.68, 0.5, 0.08, 0.44, '#475569');
    p(0, 0.82, -0.94, 0.5, 0.6, 0.07, '#475569');
    p(0, 0.22, -0.68, 0.08, 0.44, 0.08, '#334155');
    p(0, 0.03, -0.68, 0.5, 0.04, 0.5, '#334155');
    if (id === 'muse-main') p(0, 0.4, 0.42, wide, 0.74, 0.04, '#f9a8d4');
    if (id === 'muse-4') { p(0.72, 1.06, 0.18, 0.5, 0.36, 0.05, '#1f2937'); p(0.72, 1.06, 0.152, 0.44, 0.3, 0.01, '#5eead4'); }
  }
  // lobby: wall display frame, ANDON pole, bookshelf
  b(-8, 1.75, -7.97, 3.5, 1.9, 0.06, '#1e293b');
  b(-10.4, 1.1, -7.3, 0.1, 2.2, 0.1, '#475569');
  b(-10.4, 0.05, -7.3, 0.5, 0.1, 0.5, '#334155');
  b(-4.6, 0.9, -7.75, 1.6, 1.8, 0.4, '#a47551');
  ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7'].forEach((c, i) => b(-5.2 + i * 0.3, 1.25, -7.7, 0.18, 0.4, 0.3, c));
  // QA corner: lamp pole + review shelf
  b(10.9, 0.9, -7.2, 0.08, 1.8, 0.08, '#475569');
  b(10.9, 0.05, -7.2, 0.4, 0.1, 0.4, '#334155');
  b(9.6, 0.6, -7.75, 2, 1.2, 0.4, '#e2e8f0');
  // lounge: sofa, armchair, coffee table, coffee bar, plants
  b(3, 0.25, 2.85, 3.8, 0.5, 0.6, '#7c9cbf');
  b(3, 0.7, 2.42, 3.8, 0.9, 0.25, '#6b8bb0');
  for (const x of [0.98, 5.02]) b(x, 0.4, 2.75, 0.25, 0.8, 0.85, '#6b8bb0');
  b(6.3, 0.25, 4.8, 0.6, 0.5, 0.9, '#c084fc');
  b(6.72, 0.7, 4.8, 0.25, 0.9, 0.9, '#a855f7');
  for (const z of [4.27, 5.33]) b(6.4, 0.4, z, 0.8, 0.8, 0.16, '#a855f7');
  b(3, 0.42, 4.4, 1.8, 0.08, 0.9, '#a47551');
  b(3, 0.2, 4.4, 1.2, 0.4, 0.5, '#8a5f3f');
  b(2.6, 0.52, 4.3, 0.12, 0.14, 0.12, '#ffffff');
  b(3.3, 0.52, 4.5, 0.12, 0.14, 0.12, '#fde68a');
  b(8.4, 0.45, 2.2, 1.4, 0.9, 0.6, '#e2e8f0');
  b(8.2, 1.1, 2.2, 0.4, 0.4, 0.35, '#334155');
  for (const [x, z] of [[-3.6, 7.2], [9.8, 7.2], [11.2, 0.6], [-11.3, 1.4], [-11.3, -7.3]]) {
    b(x, 0.25, z, 0.5, 0.5, 0.5, '#c2410c');
    b(x, 0.85, z, 0.7, 0.7, 0.7, '#4d9a5b', Math.PI / 4);
    b(x, 1.32, z, 0.42, 0.42, 0.42, '#5fb36d');
  }
  return B;
}

const webgl2Available = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch { return false; }
};

export function createOfficeScene({ container, perfHud, onSelectAgent, onFallback, initialDpr = 1.5 } = {}) {
  const loadStartMs = performance.now();
  if (!webgl2Available()) { onFallback?.('webgl-unavailable'); return null; }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    onFallback?.('webgl-unavailable');
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialDpr, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const canvas = renderer.domElement;
  canvas.className = 'vp3d-canvas';
  canvas.setAttribute('aria-label', 'Văn phòng 3D của 7 Muse. Chạm vào nhân vật hoặc bàn để xem chi tiết.');
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  const target = new THREE.Vector3(0, 0, 0);
  const disposables = [];
  const keep = (x) => (disposables.push(x), x);

  scene.add(new THREE.HemisphereLight(0xf8fbff, 0xd9cbb5, 0.9));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(8, 16, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 1, far: 50 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const staticMat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  const staticMesh = new THREE.Mesh(keep(mergeBoxGeometries(buildStaticSpecs(), THREE)), staticMat);
  staticMesh.castShadow = staticMesh.receiveShadow = true;
  scene.add(staticMesh);

  // Wall status display (lobby)
  const dcan = document.createElement('canvas');
  dcan.width = 512; dcan.height = 256;
  const dctx = dcan.getContext('2d');
  const dtex = keep(new THREE.CanvasTexture(dcan));
  dtex.colorSpace = THREE.SRGBColorSpace;
  const display = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.2, 1.6)), keep(new THREE.MeshBasicMaterial({ map: dtex, toneMapped: false })));
  display.position.set(-8, 1.75, -7.93);
  scene.add(display);

  const sphere = keep(new THREE.SphereGeometry(1, 16, 12));
  const beaconMat = keep(new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0xf43f5e, emissiveIntensity: 0 }));
  const beacon = new THREE.Mesh(sphere, beaconMat);
  beacon.position.set(-10.4, 2.32, -7.3);
  beacon.scale.setScalar(0.2);
  const qaMat = keep(new THREE.MeshStandardMaterial({ color: 0x99f6e4, emissive: 0x22d3ee, emissiveIntensity: 1.2 }));
  const qaLamp = new THREE.Mesh(sphere, qaMat);
  qaLamp.position.set(10.9, 1.95, -7.2);
  qaLamp.scale.setScalar(0.22);
  scene.add(beacon, qaLamp);

  // Muse figures + instanced status rings + selection marker
  const figMat = getFigureMaterial();
  const ringGeo = keep(new THREE.TorusGeometry(0.26, 0.05, 8, 28));
  const rings = keep(new THREE.InstancedMesh(ringGeo, keep(new THREE.MeshBasicMaterial({ toneMapped: false })), MUSE_ROSTER.length));
  rings.frustumCulled = false;
  scene.add(rings);
  const marker = new THREE.Mesh(keep(new THREE.RingGeometry(0.55, 0.7, 32)), keep(new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.85, toneMapped: false })));
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);

  const tmpColor = new THREE.Color();
  const actors = MUSE_ROSTER.map((meta, i) => {
    const [x, z, ry] = DESKS[meta.agent_id];
    const [sx, sz] = rot(x, z, ry, 0, -0.68);
    const mesh = new THREE.Mesh(buildAgentFigureGeometry(meta, 'desk'), figMat);
    mesh.castShadow = true;
    mesh.userData.agentId = meta.agent_id;
    mesh.position.set(sx, 0, sz);
    mesh.rotation.y = ry;
    scene.add(mesh);
    rings.setColorAt(i, tmpColor.set(BUCKET_COLORS.lounge));
    return { meta, mesh, pose: 'desk', bucket: 'lounge', home: [sx, sz, ry], goal: [sx, sz, ry], phase: i * 1.7 };
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let data = null;
  let dataAgeSec = null;
  let selectedId = null;

  function drawDisplay() {
    const g = dctx;
    const c = data?.counts || {};
    g.fillStyle = '#0f172a'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#38bdf8'; g.font = 'bold 30px system-ui,sans-serif';
    g.fillText('MUSE · Văn phòng 3D', 24, 50);
    [['Đang làm', c.working, BUCKET_COLORS.working], ['Chờ duyệt', c.waiting, BUCKET_COLORS.waiting],
      ['ANDON', c.andon, BUCKET_COLORS.error], ['Nghỉ', c.lounge, BUCKET_COLORS.lounge]].forEach(([label, n, col], i) => {
      const x = 24 + (i % 2) * 244;
      const y = 108 + Math.floor(i / 2) * 56;
      g.fillStyle = col; g.fillRect(x, y - 24, 10, 30);
      g.fillStyle = '#e2e8f0'; g.font = '26px system-ui,sans-serif';
      g.fillText(`${label}: ${n ?? '–'}`, x + 20, y);
    });
    g.fillStyle = data?.stale ? '#fbbf24' : '#94a3b8'; g.font = '20px system-ui,sans-serif';
    g.fillText(data ? `${data.stale ? 'Dữ liệu cũ' : 'Cập nhật'} · ${formatAge(dataAgeSec)} trước` : 'Đang tải dữ liệu…', 24, 232);
    dtex.needsUpdate = true;
  }
  drawDisplay();

  function setData(next) {
    data = next;
    dataAgeSec = next?.dataAgeSec ?? null;
    let lounge = 0;
    for (const [i, a] of actors.entries()) {
      const ag = next?.agents?.find((x) => x.agent_id === a.meta.agent_id);
      a.bucket = ag?.statusBucket || 'lounge';
      let pose = 'desk';
      if (a.bucket === 'lounge') {
        const s = LOUNGE[lounge++ % LOUNGE.length];
        a.goal = [s[0], s[1], s[2]];
        pose = s[3];
      } else a.goal = a.home;
      if (pose !== a.pose) { a.pose = pose; a.mesh.geometry = buildAgentFigureGeometry(a.meta, pose); }
      rings.setColorAt(i, tmpColor.set(BUCKET_COLORS[a.bucket]));
    }
    rings.instanceColor.needsUpdate = true;
    drawDisplay();
  }

  // camera
  function fit() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const aspect = w / h;
    const half = Math.max(7.6, 13.6 / aspect);
    Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half });
    camera.position.copy(target).add(OFFSET);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  const setZoom = (z) => { camera.zoom = Math.min(3.2, Math.max(0.55, z)); camera.updateProjectionMatrix(); };
  function resetCamera() { target.set(0, 0, 0); setZoom(1); fit(); }
  const viewDir = new THREE.Vector3();
  const vx = new THREE.Vector3();
  const vy = new THREE.Vector3();
  function pan(dx, dy) {
    const wpp = (camera.top - camera.bottom) / camera.zoom / (canvas.clientHeight || 1);
    vx.setFromMatrixColumn(camera.matrix, 0).multiplyScalar(-dx * wpp);
    vy.setFromMatrixColumn(camera.matrix, 1).multiplyScalar(dy * wpp);
    vx.add(vy);
    camera.getWorldDirection(viewDir);
    vx.addScaledVector(viewDir, -vx.y / viewDir.y);
    target.add(vx);
    target.x = Math.max(-BOUNDS.x, Math.min(BOUNDS.x, target.x));
    target.z = Math.max(-BOUNDS.z, Math.min(BOUNDS.z, target.z));
    target.y = 0;
    camera.position.copy(target).add(OFFSET);
  }

  // picking
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(actors.map((a) => a.mesh), false);
    let id = hits[0]?.object.userData.agentId;
    if (!id && ray.ray.intersectPlane(ground, hit)) {
      let best = 1.4;
      for (const a of actors) {
        for (const [x, z] of [[a.mesh.position.x, a.mesh.position.z], DESKS[a.meta.agent_id]]) {
          const d = Math.hypot(hit.x - x, hit.z - z);
          if (d < best) { best = d; id = a.meta.agent_id; }
        }
      }
    }
    if (id) { selectAgent(id); onSelectAgent?.(id); }
  }
  function selectAgent(id) { selectedId = ROSTER_BY_ID[id] ? id : null; marker.visible = Boolean(selectedId); }

  const pointers = new Map();
  let pinch = null;
  let moved = 0;
  const dist = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); return () => el.removeEventListener(ev, fn, opt); };
  const offs = [
    on(canvas, 'pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) moved = 0;
      if (pointers.size === 2) { pinch = { d: dist(), zoom: camera.zoom }; moved = 99; }
    }),
    on(canvas, 'pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pinch && pointers.size === 2) setZoom((pinch.zoom * dist()) / pinch.d);
      else if (pointers.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 4) pan(dx, dy); }
    }),
    ...['pointerup', 'pointercancel'].map((ev) => on(canvas, ev, (e) => {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size < 2) pinch = null;
      if (ev === 'pointerup' && pointers.size === 0 && moved <= 6) pick(e.clientX, e.clientY);
    })),
    on(canvas, 'wheel', (e) => { e.preventDefault(); setZoom(camera.zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false }),
  ];

  // adaptive quality
  const aq = createAdaptiveQualityController({
    initialDpr: renderer.getPixelRatio(),
    loadStartMs,
    onChange: ({ dpr }) => {
      renderer.setPixelRatio(dpr);
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.needsUpdate = true;
      sun.castShadow = false;
      for (const m of [staticMat, figMat, beaconMat, qaMat]) m.needsUpdate = true;
      fit();
    },
  });

  let raf = 0;
  let lastT = performance.now();
  let lastHud = 0;
  let lastDisplay = 0;
  let time = 0;
  const dummy = new THREE.Object3D();
  const amp = reduced ? 0 : 1;

  function animate(dt) {
    const k = 1 - Math.exp(-dt * 4);
    for (const [i, a] of actors.entries()) {
      const m = a.mesh;
      const [gx, gz, gry] = a.goal;
      m.position.x += (gx - m.position.x) * k;
      m.position.z += (gz - m.position.z) * k;
      a.ry = (a.ry ?? gry) + (gry - (a.ry ?? gry)) * k;
      const t = time + a.phase;
      let y = 0;
      let yaw = 0;
      let shake = 0;
      let breathe = 0;
      if (a.bucket === 'working') { y = 0.025 * Math.abs(Math.sin(t * 9)); yaw = 0.05 * Math.sin(t * 1.3); }
      else if (a.bucket === 'waiting') yaw = 0.3 * Math.sin(t * 1.1);
      else if (a.bucket === 'error') shake = Math.sin(t * 2) > 0.3 ? 0.035 * Math.sin(t * 38) : 0;
      else breathe = 0.015 * Math.sin(t * 2);
      m.scale.y = 1 + breathe * amp;
      m.position.y = y * amp;
      m.rotation.z = shake * amp;
      m.rotation.y = a.ry + yaw * amp;
      dummy.position.set(m.position.x, (a.pose === 'stand' ? 2.4 : 2.22) + 0.06 * Math.sin(t * 2.2) * amp, m.position.z);
      dummy.rotation.set(Math.PI / 2, 0, time * amp);
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
      if (a.meta.agent_id === selectedId) marker.position.set(m.position.x, 0.02, m.position.z);
    }
    rings.instanceMatrix.needsUpdate = true;
    const andon = (data?.counts?.andon || 0) > 0;
    beaconMat.color.set(andon ? 0xf43f5e : 0x64748b);
    beaconMat.emissiveIntensity = andon ? 1.2 + Math.sin(time * 6) * (amp || 0.01) : 0;
    qaMat.emissiveIntensity = 1 + 0.3 * Math.sin(time * 1.5) * amp;
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (t - lastT) / 1000));
    lastT = t;
    time += dt;
    if (dataAgeSec !== null) dataAgeSec += dt;
    animate(dt);
    renderer.render(scene, camera);
    aq.recordFrame(t);
    if (t - lastHud > 250) {
      lastHud = t;
      perfHud?.update({ ...aq.getMetrics(), drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dataAgeSec });
    }
    if (t - lastDisplay > 30_000) { lastDisplay = t; drawDisplay(); }
  }
  const start = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  offs.push(on(document, 'visibilitychange', () => {
    if (document.hidden) { stop(); aq.pause(performance.now()); } else { aq.resume(performance.now()); start(); }
  }));
  offs.push(on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); destroy(); onFallback?.('webgl-context-lost'); }));
  const ro = new ResizeObserver(() => fit());
  ro.observe(container);
  fit();
  if (!document.hidden) start(); else aq.pause();

  let destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stop();
    ro.disconnect();
    offs.forEach((off) => off());
    disposables.forEach((d) => d.dispose());
    disposeFigureCache();
    renderer.dispose();
    canvas.remove();
  }

  return {
    setData,
    selectAgent,
    resetCamera,
    zoomBy: (f) => setZoom(camera.zoom * f),
    getMetrics: () => ({ ...aq.getMetrics(), drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    destroy,
  };
}
