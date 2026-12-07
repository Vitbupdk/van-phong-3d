// Stages clean static files into .pages-dist/ for Cloudflare Pages (excludes node_modules, tests, scripts, tmp, .git).
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.pages-dist');
const INCLUDE = [
  'index.html', 'lite.html', 'dashboard.html', 'styles.css', 'manifest.webmanifest', 'sw.js',
  '_headers', '_redirects', 'ASSETS_LICENSES.md', 'probe-3d-s8.html',
  'src', 'dist', 'vendor', 'assets',
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const rel of INCLUDE) {
  const src = join(root, rel);
  if (!existsSync(src)) continue;
  cpSync(src, join(out, rel), { recursive: true });
}

let files = 0; let bytes = 0; let largest = { rel: '', bytes: 0 };
function walk(dir, prefix = '') {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    const st = statSync(full);
    if (st.isDirectory()) walk(full, rel);
    else { files++; bytes += st.size; if (st.size > largest.bytes) largest = { rel, bytes: st.size }; }
  }
}
walk(out);
// Cloudflare Pages free tier limit: 25 MiB per single file, 20,000 files
if (largest.bytes >= 25 * 1024 * 1024) {
  console.error(`FAIL: ${largest.rel} exceeds Cloudflare Pages 25 MiB single-file limit`);
  process.exit(1);
}
console.log(`staged .pages-dist: ${files} files, ${(bytes / (1024 * 1024)).toFixed(2)} MB (largest: ${largest.rel} ${(largest.bytes / 1024).toFixed(1)} KB)`);
