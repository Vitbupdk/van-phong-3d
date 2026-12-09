// Budget + hygiene gate for van-phong-3d. Usable as CLI and as a library (tests).
// Forbidden literals are assembled from fragments so this file never contains them verbatim.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// NEXT stylized-realistic 9-zone / 10-agent / 8-state + Dashboard UI source gates (raw <= 192 KB, gzip <= 72 KB)
export const UI_BUDGET_BYTES = 196_608;
export const UI_GZIP_BUDGET_BYTES = 73_728;
export const BUNDLES = ['dist/probe-3d-s8.bundle.js', 'dist/vp3d-space.bundle.js', 'dist/vp3d-s1.bundle.js'];
export const LEGACY_FILES = [
  'probe-350-target.html', 'probe-350-target.js', 'probe-350-target.png',
  'probe-v2-target.html', 'probe-v2-target.js', 'probe-v2-target.png',
];

const j = (...parts) => parts.join('');
export const FORBIDDEN_LITERALS = [
  j('BOSS', '_PIN'),
  j('BOARD_PUBLIC', '_KEY'),
  j('gh', 'p_'),
  j('github', '_pat_'),
  j('at', 'ob('),
  j('hub-state', '.json'),
  j('C:', '\\', 'Users'),
  j('C:', '/', 'Users'),
  j('D:', '\\', '01_ANTIGRAVITY'),
  j('D:', '/', '01_ANTIGRAVITY'),
  j('/', 'Users', '/'),
];
const SECRET_PATTERNS = [
  /\b\d{8,12}:[A-Za-z0-9_-]{35}\b/, // telegram bot token
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAuthorization\s*:\s*Bearer\s+[A-Za-z0-9._-]{32,}/i,
  /X-Boss-Pin['"]?\s*[:,]\s*['"][0-9A-Za-z]{4,}['"]/, // hardcoded PIN header value
];
const CDN_HOSTS = [j('jsdel', 'ivr'), j('un', 'pkg'), j('cdn', 'js')];
const IFRAME_TAG = j('<', 'iframe');

const listDir = (root, dir, filter) => {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .filter((f) => filter(f) && statSync(join(abs, f)).isFile())
    .map((f) => `${dir}/${f}`);
};

export function uiSourceFiles(root) {
  return ['index.html', 'styles.css', 'manifest.webmanifest', ...listDir(root, 'src', (f) => f.endsWith('.js'))];
}

export function verifyProject(rootDir) {
  const root = resolve(rootDir);
  const errors = [];
  const read = (rel) => readFileSync(join(root, rel), 'utf8');

  // 1. UI source budget (raw + gzip)
  let uiBytes = 0;
  let uiGzipBytes = 0;
  for (const rel of uiSourceFiles(root)) {
    const abs = join(root, rel);
    if (!existsSync(abs)) { errors.push(`missing UI file: ${rel}`); continue; }
    const buf = readFileSync(abs);
    uiBytes += buf.length;
    uiGzipBytes += gzipSync(buf).length;
  }
  if (uiBytes >= UI_BUDGET_BYTES) errors.push(`UI source ${uiBytes} B >= budget ${UI_BUDGET_BYTES} B`);
  if (uiGzipBytes >= UI_GZIP_BUDGET_BYTES) errors.push(`UI gzip ${uiGzipBytes} B >= budget ${UI_GZIP_BUDGET_BYTES} B`);

  // 2. Classic bundles
  const bundleSizes = {};
  for (const rel of BUNDLES) {
    if (!existsSync(join(root, rel))) { errors.push(`missing bundle: ${rel}`); continue; }
    const code = read(rel);
    bundleSizes[rel] = Buffer.byteLength(code);
    if (!code.trim()) errors.push(`empty bundle: ${rel}`);
    if (/^\s*(?:import|export)\b(?!\s*\()/m.test(code)) errors.push(`ESM import/export found in ${rel}`);
    if (!/^\s*(?:"use strict";)?\s*(?:\(\(\)\s*=>\s*\{|\(function\s*\(|!function)/.test(code)) errors.push(`${rel} is not an IIFE`);
  }

  // 3. probe-3d-s8.html must be a pure classic page
  if (!existsSync(join(root, 'probe-3d-s8.html'))) errors.push('missing probe-3d-s8.html');
  else {
    const html = read('probe-3d-s8.html');
    if (html.toLowerCase().includes(IFRAME_TAG)) errors.push('probe-3d-s8.html contains an iframe');
    if (/type\s*=\s*["']?module/i.test(html)) errors.push('probe-3d-s8.html uses type="module"');
    if (/importmap/i.test(html)) errors.push('probe-3d-s8.html uses importmap');
    if (/<script[^>]*\ssrc\s*=\s*["']?(?:https?:)?\/\//i.test(html)) errors.push('probe-3d-s8.html loads an external script');
  }

  // 4. Secrets / local paths / CDN / iframe hygiene
  const scanned = [
    'index.html', 'lite.html', 'dashboard.html', 'styles.css', 'manifest.webmanifest', 'probe-3d-s8.html',
    ...listDir(root, 'src', (f) => f.endsWith('.js')),
    ...listDir(root, 'dist', (f) => f.endsWith('.js')),
    ...listDir(root, 'docs', (f) => f.endsWith('.md')),
    ...listDir(root, 'assets/avatars', (f) => /\.(md|json)$/.test(f)),
  ].filter((rel) => existsSync(join(root, rel)));
  for (const rel of scanned) {
    const text = read(rel);
    for (const lit of FORBIDDEN_LITERALS) if (text.includes(lit)) errors.push(`forbidden literal "${lit}" in ${rel}`);
    for (const re of SECRET_PATTERNS) if (re.test(text)) errors.push(`secret-like pattern ${re} in ${rel}`);
    if (!rel.startsWith('dist/')) {
      for (const host of CDN_HOSTS) if (text.toLowerCase().includes(host)) errors.push(`CDN reference "${host}" in ${rel}`);
      if (text.toLowerCase().includes(IFRAME_TAG)) errors.push(`iframe tag in ${rel}`);
    }
  }

  // 5. Legacy files intact
  for (const rel of LEGACY_FILES) if (!existsSync(join(root, rel))) errors.push(`legacy file missing: ${rel}`);

  return { ok: errors.length === 0, errors, uiBytes, uiGzipBytes, budgetBytes: UI_BUDGET_BYTES, gzipBudgetBytes: UI_GZIP_BUDGET_BYTES, bundleSizes, scannedFiles: scanned.length };
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isCli) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const r = verifyProject(root);
  console.log(`UI source: ${r.uiBytes} / ${r.budgetBytes} bytes (${((r.uiBytes / r.budgetBytes) * 100).toFixed(1)}%) | gzip: ${r.uiGzipBytes} / ${r.gzipBudgetBytes} bytes`);
  for (const [k, v] of Object.entries(r.bundleSizes)) console.log(`bundle ${k}: ${(v / 1024).toFixed(1)} KB`);
  console.log(`scanned ${r.scannedFiles} files for secrets/local paths`);
  if (!r.ok) {
    for (const e of r.errors) console.error(`FAIL: ${e}`);
    process.exit(1);
  }
  console.log('check:budget OK');
}
