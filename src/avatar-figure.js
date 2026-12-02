/*
 * Procedural Muse figure builder.
 * Adapted from AgentMiniOffice `public/avatar-figure.js` (createShapes / buildFigure),
 * used under the MIT License — Copyright (c) the AgentMiniOffice authors.
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 * and associated documentation files, to deal in the Software without restriction, subject to
 * including the above copyright notice and this permission notice in all copies or substantial
 * portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 *
 * Changes for van-phong-3d: parts are baked into ONE vertex-coloured BufferGeometry per Muse/pose
 * (1 draw call per character), shared primitive geometries + one shared material, sit/stand poses,
 * and an SVG portrait fallback (zero network requests).
 */
import * as THREE from 'three';
import { ROSTER_BY_ID } from './constants.js';

let G = null;
const prims = () => G || (G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 12, 8),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  skirt: new THREE.CylinderGeometry(0.675, 1, 1, 12),
});
const cache = new Map();
let material = null;

export function getFigureMaterial() {
  return material || (material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
}

function shapes() {
  const g = prims();
  const part = (p, geo, x, y, z, sx, sy, sz, color) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.userData.part = { geo, color };
    p.add(o);
    return o;
  };
  return {
    group(p, x = 0, y = 0, z = 0) { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; },
    box: (p, x, y, z, w, h, d, c) => part(p, g.box, x, y, z, w, h, d, c),
    oval: (p, x, y, z, sx, sy, sz, c) => part(p, g.sphere, x, y, z, sx, sy, sz, c),
    cyl: (p, x, y, z, r, h, c) => part(p, g.cyl, x, y, z, r, h, r, c),
    skirt: (p, x, y, z, r, h, c) => part(p, g.skirt, x, y, z, r, h, r, c),
  };
}

function buildFigure(root, st, pose) {
  const { group, box, oval, cyl, skirt } = shapes();
  const sit = pose !== 'stand';
  const body = group(root, 0, sit ? -0.12 : 0, 0);
  const trim = st.trim || '#f1e8d6';
  const leather = '#4a3b33';
  // torso + outfit
  oval(body, 0, 0.96, 0, 0.29, 0.38, 0.2, st.shirt);
  const o = st.outfit;
  if (o === 'tunic') box(body, 0, 0.73, 0, 0.46, 0.27, 0.32, st.shirt);
  if (o === 'hoodie') {
    oval(body, 0, 1.22, -0.1, 0.3, 0.21, 0.23, st.shirt);
    box(body, 0, 0.87, 0.178, 0.28, 0.13, 0.044, trim);
  }
  if (o === 'striped tee') for (const y of [0.91, 1.04, 1.15]) oval(body, 0, y, 0.013, 0.282, 0.038, 0.198, '#f8fafc');
  if (o === 'polo') for (const s of [-1, 1]) box(body, s * 0.065, 1.21, 0.145, 0.1, 0.12, 0.055, trim).rotation.z = s * 0.38;
  if (o === 'vest') for (const s of [-1, 1]) box(body, s * 0.115, 1.01, 0.174, 0.165, 0.37, 0.065, st.pants).rotation.z = s * 0.09;
  if (o === 'cardigan' || o === 'jacket') {
    box(body, 0, 1.02, 0.19, 0.12, 0.4, 0.025, trim);
    for (const s of [-1, 1]) box(body, s * 0.07, 1.18, 0.19, 0.08, 0.15, 0.04, st.shirt).rotation.z = s * 0.4;
    if (o === 'jacket') box(body, 0, 0.79, 0, 0.48, 0.11, 0.31, '#1f2937');
  }
  cyl(body, 0, 1.26, 0, 0.09, 0.16, st.skin);
  // head
  const head = group(body, 0, 1.57, 0);
  const h = st.hair;
  oval(head, 0, 0, 0, 0.36, 0.36, 0.31, st.skin);
  oval(head, 0, 0.21, -0.03, 0.37, 0.2, 0.31, h);
  const hs = st.hairStyle;
  if (hs === 'crop' || hs === 'bob') oval(head, -0.16, 0.18, 0.22, 0.22, 0.12, 0.13, h);
  if (hs === 'side-part') oval(head, -0.1, 0.24, 0.18, 0.26, 0.1, 0.17, h).rotation.z = 0.29;
  if (hs === 'twin buns') for (const s of [-1, 1]) oval(head, 0.28 * s, 0.34, -0.07, 0.16, 0.16, 0.15, h);
  if (hs === 'bob') {
    oval(head, 0, -0.05, -0.24, 0.34, 0.29, 0.15, h);
    for (const s of [-1, 1]) oval(head, s * 0.3, -0.055, 0.025, 0.105, 0.29, 0.24, h);
  }
  if (hs === 'ponytail') {
    oval(head, 0, 0.14, -0.32, 0.13, 0.12, 0.12, st.color);
    oval(head, 0, -0.08, -0.4, 0.17, 0.37, 0.18, h);
  }
  if (hs === 'bun') oval(head, 0.04, 0.4, -0.13, 0.18, 0.17, 0.17, h);
  if (hs === 'curls') for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    oval(head, Math.cos(a) * 0.27, 0.2 + (i % 2) * 0.08, Math.sin(a) * 0.2, 0.17, 0.17, 0.17, h);
  }
  for (const s of [-1, 1]) {
    oval(head, s * 0.12, 0, 0.287, 0.045, 0.05, 0.022, '#302f34');
    oval(head, s * 0.12, 0.081, 0.284, 0.061, 0.014, 0.018, h);
    oval(head, s * 0.22, -0.11, 0.25, 0.055, 0.025, 0.015, '#d39683');
    if (st.eyewear === 'square') box(head, s * 0.13, 0.01, 0.32, 0.19, 0.03, 0.035, '#4b565b');
    if (st.eyewear === 'round') oval(head, s * 0.13, 0.01, 0.314, 0.11, 0.09, 0.025, '#6e8d95');
    if (st.earwear === 'headphones') oval(head, s * 0.36, 0.04, -0.02, 0.075, 0.14, 0.13, st.color);
    if (st.earwear === 'earrings') oval(head, s * 0.355, -0.156, 0.061, 0.033, 0.06, 0.026, '#d8a95d');
  }
  if (st.earwear === 'headphones') oval(head, 0, 0.38, -0.02, 0.34, 0.05, 0.08, '#1f2937');
  oval(head, 0, -0.062, 0.309, 0.043, 0.042, 0.046, st.skin);
  box(head, 0, -0.14, 0.29, 0.09, 0.025, 0.02, '#9a6253');
  if (st.bottom === 'skirt') skirt(body, 0, 0.655, 0, 0.335, 0.29, st.pants);
  // limbs
  for (const s of [-1, 1]) {
    const arm = group(body, s * 0.32, 1.12, 0);
    oval(arm, 0, -0.14, 0, 0.1, 0.23, 0.1, st.shirt);
    oval(arm, 0, -0.34, 0, 0.09, 0.1, 0.09, st.skin);
    arm.rotation.x = pose === 'desk' ? -1.05 : sit ? -0.35 : 0;
    if (!sit) arm.rotation.z = s * 0.08;
    const leg = group(body, s * 0.13, 0.68, 0);
    box(leg, 0, -0.15, 0, 0.17, 0.3, 0.19, st.pants);
    const knee = group(leg, 0, -0.3, 0);
    box(knee, 0, -0.13, 0, 0.16, 0.26, 0.18, st.bottom === 'skirt' ? st.skin : st.pants);
    oval(knee, 0, -0.26, 0.06, 0.12, 0.074, 0.19, leather);
    if (sit) { leg.rotation.x = -Math.PI / 2; knee.rotation.x = Math.PI / 2; }
  }
}

function bake(root) {
  root.updateMatrixWorld(true);
  const parts = [];
  let total = 0;
  root.traverse((o) => {
    const p = o.userData.part;
    if (!p) return;
    const n = p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
    parts.push([o, p, n]);
    total += n;
  });
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const c = new THREE.Color();
  let k = 0;
  for (const [o, p, n] of parts) {
    const P = p.geo.attributes.position;
    const N = p.geo.attributes.normal;
    const I = p.geo.index;
    nm.getNormalMatrix(o.matrixWorld);
    c.set(p.color);
    for (let i = 0; i < n; i++, k += 3) {
      const j = I ? I.getX(i) : i;
      v.fromBufferAttribute(P, j).applyMatrix4(o.matrixWorld);
      pos[k] = v.x; pos[k + 1] = v.y; pos[k + 2] = v.z;
      v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize();
      nor[k] = v.x; nor[k + 1] = v.y; nor[k + 2] = v.z;
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/** Baked, cached geometry for a Muse in pose 'desk' | 'sofa' | 'stand'. */
export function buildAgentFigureGeometry(meta, pose = 'stand') {
  const key = `${meta.agent_id}:${pose}`;
  if (!cache.has(key)) {
    const root = new THREE.Object3D();
    buildFigure(root, meta, pose);
    cache.set(key, bake(root));
  }
  return cache.get(key);
}

export function disposeFigureCache() {
  for (const g of cache.values()) g.dispose();
  cache.clear();
  material?.dispose();
  material = null;
}

const hex = (v, d) => (/^#[0-9a-f]{3,8}$/i.test(String(v)) ? v : d);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Stylised SVG portrait as a data URL — no network, no 404s. */
export function createCanvasPortraitDataUrl(meta = {}) {
  const bg = hex(meta.color, '#64748b');
  const skin = hex(meta.skin, '#f1c7a1');
  const hair = hex(meta.hair, '#2b2b2b');
  const shirt = hex(meta.shirt, '#94a3b8');
  const f = (d) => `<path d="${d}" fill="${hair}"/>`;
  const circ = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hair}"/>`;
  const back = {
    bun: circ(48, 19, 10),
    'twin buns': circ(27, 26, 9) + circ(69, 26, 9),
    ponytail: `<ellipse cx="72" cy="56" rx="7" ry="15" fill="${hair}"/>`,
    bob: f('M24 44Q21 72 36 72L36 40ZM72 44Q75 72 60 72L60 40Z'),
    curls: [[28, 34], [36, 25], [48, 22], [60, 25], [68, 34]].map(([x, y]) => circ(x, y, 8)).join(''),
  }[meta.hairStyle] || '';
  const front = meta.hairStyle === 'side-part' ? f('M28 40Q36 24 62 28Q52 30 44 38Z') : '';
  const glasses = meta.eyewear ? `<g fill="none" stroke="#334155" stroke-width="2"><circle cx="40" cy="47" r="6"/><circle cx="56" cy="47" r="6"/><path d="M46 47h4"/></g>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="${bg}"/>`
    + `<path d="M14 96Q14 70 48 68Q82 70 82 96Z" fill="${shirt}"/>${back}`
    + `<circle cx="48" cy="46" r="22" fill="${skin}"/>${f('M26 45Q25 22 48 22Q71 22 70 45Q61 32 48 33Q35 32 26 45Z')}${front}`
    + `<circle cx="40" cy="47" r="2.6" fill="#302f34"/><circle cx="56" cy="47" r="2.6" fill="#302f34"/>${glasses}`
    + `<circle cx="34" cy="55" r="3.2" fill="#e8a090" opacity=".55"/><circle cx="62" cy="55" r="3.2" fill="#e8a090" opacity=".55"/>`
    + `<path d="M42 57Q48 62 54 57" stroke="#9a6253" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
    + `<rect x="60" y="72" width="30" height="18" rx="9" fill="#0f172a" opacity=".8"/>`
    + `<text x="75" y="85" font-family="system-ui,sans-serif" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">${esc(meta.initial || '?')}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function resolveAvatarSrc(agentId, manifest) {
  const src = manifest?.avatars?.[agentId];
  if (typeof src === 'string' && /^(?:assets\/avatars\/[\w.-]+\.(?:webp|png|jpe?g)|data:image\/)/i.test(src)) return src;
  return createCanvasPortraitDataUrl(ROSTER_BY_ID[agentId] || { initial: String(agentId || '?').slice(0, 2) });
}
