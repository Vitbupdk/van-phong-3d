// Builds classic (IIFE) bundles for Space S1 & S8, which forbid type="module" / importmap.
import { build } from 'esbuild';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pagesDefaultsPlugin = {
  name: 'pages-defaults',
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/]constants\.js$/ }, (args) => {
      const contents = readFileSync(args.path, 'utf8')
        .replace('https://muse-teamwork-v2-hub.muse-teamwork-v2.workers.dev', 'https://van-phong-3d.pages.dev')
        .replace('https://muse-next-core.musenext-spike-7k3q.workers.dev/public/office', 'https://van-phong-3d.pages.dev/api/office');
      return { contents, loader: 'js' };
    });
  },
};

const targets = [
  ['src/probe-3d-s8.js', 'dist/probe-3d-s8.bundle.js', false],
  ['src/space-entry.js', 'dist/vp3d-space.bundle.js', true],
  ['scripts/s1-space-entry.js', 'dist/vp3d-s1.bundle.js', true],
];

for (const [entry, outfile, usePagesDefaults] of targets) {
  await build({
    absWorkingDir: root,
    entryPoints: [entry],
    outfile,
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['es2020'],
    define: { 'import.meta.url': 'location.href' },
    plugins: usePagesDefaults ? [pagesDefaultsPlugin] : [],
    legalComments: 'none',
    loader: { '.css': 'text' },
    logLevel: 'warning',
  });
  const kb = (statSync(join(root, outfile)).size / 1024).toFixed(1);
  console.log(`built ${outfile} (${kb} KB)`);
}
