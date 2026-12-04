// Builds classic (IIFE) bundles for Space S8, which forbids type="module" / importmap.
import { build } from 'esbuild';
import { statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const targets = [
  ['src/probe-3d-s8.js', 'dist/probe-3d-s8.bundle.js'],
  ['src/space-entry.js', 'dist/vp3d-space.bundle.js'],
];

for (const [entry, outfile] of targets) {
  await build({
    absWorkingDir: root,
    entryPoints: [entry],
    outfile,
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['es2020'],
    define: { 'import.meta.url': 'location.href' },
    legalComments: 'none',
    loader: { '.css': 'text' },
    logLevel: 'warning',
  });
  const kb = (statSync(join(root, outfile)).size / 1024).toFixed(1);
  console.log(`built ${outfile} (${kb} KB)`);
}
