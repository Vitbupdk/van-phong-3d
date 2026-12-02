// Bước 0b micro-probe: can Space S8 run a classic-script Three.js scene + board-public.js?
// Result: window.__VP3D_PROBE_RESULT__ = { ok, webgl, boardScript, loadToFirstFrameMs, fps, threeVersion }.
import {
  WebGLRenderer, Scene, OrthographicCamera, BoxGeometry, MeshStandardMaterial, Mesh, AmbientLight, DirectionalLight, Group,
  PCFSoftShadowMap, SRGBColorSpace, ACESFilmicToneMapping,
} from 'three';
import { DEFAULT_HUB_URL, THREE_VERSION } from './constants.js';
import { loadBoardViaScript } from './data-adapter.js';

const result = { ok: false, webgl: 'none', boardScript: 'pending', loadToFirstFrameMs: null, fps: null, threeVersion: THREE_VERSION };
window.__VP3D_PROBE_RESULT__ = result;

const params = new URLSearchParams(location.search);
const cfg = window.__VP3D_PROBE_CONFIG__ || {};
const publicKey = (params.get('demo') === '1' ? '' : params.get('k') || cfg.publicKey || '').trim();

const host = document.getElementById('vp3d-probe') || document.body.appendChild(document.createElement('div'));
host.style.cssText += ';position:relative;width:100%;max-width:640px;aspect-ratio:4/3;margin:0 auto;border-radius:16px;overflow:hidden;background:linear-gradient(160deg,#e0f2fe,#fdf2f8);font:14px/1.4 system-ui,sans-serif';
const card = document.createElement('pre');
card.style.cssText = 'position:absolute;left:8px;top:8px;margin:0;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,.82);color:#e2e8f0;font:12px/1.45 ui-monospace,monospace;white-space:pre-wrap;max-width:calc(100% - 16px)';
host.appendChild(card);

function show() {
  result.ok = result.webgl !== 'none' && result.loadToFirstFrameMs !== null && result.boardScript !== 'error' && result.boardScript !== 'timeout';
  card.textContent = [
    `VP3D probe S8 · three ${result.threeVersion}`,
    `ok: ${result.ok}`,
    `webgl: ${result.webgl}`,
    `boardScript: ${result.boardScript}`,
    `loadToFirstFrame: ${result.loadToFirstFrameMs ?? '…'} ms`,
    `fps: ${result.fps ?? '…'}`,
  ].join('\n');
  host.dataset.ok = String(result.ok);
}

function detectWebgl() {
  try {
    const c = document.createElement('canvas');
    if (c.getContext('webgl2')) return 'webgl2';
    if (c.getContext('webgl') || c.getContext('experimental-webgl')) return 'webgl1';
  } catch { /* no webgl */ }
  return 'none';
}

function startScene() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  host.insertBefore(renderer.domElement, card);

  const scene = new Scene();
  const camera = new OrthographicCamera(-4, 4, 3, -3, 0.1, 100);
  camera.position.set(6, 6, 6);
  camera.lookAt(0, 0.5, 0);
  scene.add(new AmbientLight(0xffffff, 0.8));
  const sun = new DirectionalLight(0xffffff, 1.8);
  sun.position.set(3, 8, 4);
  sun.castShadow = true;
  scene.add(sun);

  const box = (w, h, d, color, x, y, z, parent) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ color, roughness: 0.8 }));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  box(6, 0.1, 6, 0xebe5da, 0, -0.05, 0, scene);
  const desk = new Group();
  scene.add(desk);
  box(2, 0.08, 1, 0xc8a27a, 0, 0.75, 0, desk);
  for (const s of [-1, 1]) box(0.08, 0.72, 0.9, 0x8b6b4a, s * 0.9, 0.37, 0, desk);
  box(0.9, 0.55, 0.06, 0x1f2937, 0, 1.12, -0.3, desk);
  box(0.8, 0.45, 0.01, 0x22d3ee, 0, 1.12, -0.265, desk);
  const cube = box(0.4, 0.4, 0.4, 0xf472b6, 0.6, 1.05, 0.15, desk);

  const fit = () => {
    const w = host.clientWidth || 320;
    const h = host.clientHeight || 240;
    const half = Math.max(2.4, 3.2 / (w / h));
    Object.assign(camera, { left: -half * (w / h), right: half * (w / h), top: half, bottom: -half });
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  fit();
  addEventListener('resize', fit);

  let frames = 0;
  let windowStart = 0;
  let raf = 0;
  const loop = (t) => {
    raf = requestAnimationFrame(loop);
    desk.rotation.y = t * 0.0004;
    cube.rotation.x = cube.rotation.y = t * 0.002;
    renderer.render(scene, camera);
    if (result.loadToFirstFrameMs === null) {
      result.loadToFirstFrameMs = Math.round(performance.now());
      windowStart = t;
      show();
    }
    frames += 1;
    if (t - windowStart >= 1000) {
      result.fps = Math.round((frames * 1000) / (t - windowStart));
      frames = 0;
      windowStart = t;
      show();
    }
  };
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    frames = 0;
    if (!document.hidden) raf = requestAnimationFrame((t) => { windowStart = t; loop(t); });
  });
  raf = requestAnimationFrame(loop);
}

result.webgl = detectWebgl();
if (result.webgl === 'webgl2') {
  try { startScene(); } catch (e) { result.webgl = 'none'; result.error = String(e?.message || e); }
} else if (result.webgl === 'webgl1') result.error = 'three r187 cần WebGL2';

if (!publicKey) {
  result.boardScript = 'skipped-no-key';
} else {
  loadBoardViaScript({ hubUrl: cfg.hubUrl || DEFAULT_HUB_URL, publicKey, bucket: Math.floor(Date.now() / 300_000), timeoutMs: 10_000 })
    .then((b) => { result.boardScript = 'ok'; result.boardVersion = String(b.version || ''); result.boardAgents = Array.isArray(b.agents) ? b.agents.length : 0; })
    .catch((e) => { result.boardScript = /thời gian/i.test(e.message) ? 'timeout' : 'error'; })
    .finally(show);
}
show();
