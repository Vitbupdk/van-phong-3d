// Copies the pinned Three.js ESM build into vendor/three/ for the PWA importmap.
import { copyFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
