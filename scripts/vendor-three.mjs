// Copies the pinned Three.js ESM build + bundled addons into vendor/three/ for the PWA importmap.
import { copyFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'three', 'build');
const out = join(root, 'vendor', 'three');
const files = ['three.module.js', 'three.core.js'];

const pkgPath = join(root, 'node_modules', 'three', 'package.json');
if (!existsSync(pkgPath)) {
  console.error('three is not installed — run `npm install` first.');
  process.exit(1);
}
const { version } = JSON.parse(readFileSync(pkgPath, 'utf8'));
if (version !== '0.187.0') {
  console.error(`Expected three@0.187.0, found ${version}.`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
for (const f of files) {
  copyFileSync(join(src, f), join(out, f));
  console.log(`vendored three@${version} -> vendor/three/${f}`);
}

// Bundle selected Three.js JSM addons into a single ESM chunk (keeping `three` external
// so index.html keeps the exact vendored importmap with zero extra HTTP waterfall).
const addonsEntry = `
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
export { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
export { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
`;
await build({
  absWorkingDir: root,
  stdin: { contents: addonsEntry, resolveDir: root, loader: 'js' },
  outfile: join(out, 'three-addons.module.js'),
  bundle: true,
  format: 'esm',
  minify: true,
  target: ['es2020'],
  plugins: [{
    name: 'external-three-core-only',
    setup(b) {
      b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', external: true }));
    },
  }],
  legalComments: 'none',
});
console.log(`vendored three@${version} addons -> vendor/three/three-addons.module.js`);

// Copy Draco glTF WASM decoder locally (zero CDN)
const dracoSrc = join(root, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');
const dracoOut = join(out, 'draco');
mkdirSync(dracoOut, { recursive: true });
for (const f of ['draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
  if (existsSync(join(dracoSrc, f))) {
    copyFileSync(join(dracoSrc, f), join(dracoOut, f));
  }
}
console.log(`vendored three@${version} draco -> vendor/three/draco/`);
