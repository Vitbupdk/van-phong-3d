// Stylized SVG portrait fallback + lightweight loading silhouette placeholder while GLB streams in.
import * as THREE from 'three';
import { ROSTER_BY_ID } from './constants.js';

const hex = (v, d) => (/^#[0-9a-f]{3,8}$/i.test(String(v)) ? v : d);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Lightweight placeholder silhouette displayed briefly before the rigged GLB avatar finishes loading. */
export function createPlaceholderFigure(meta) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: meta.color || '#94a3b8', roughness: 0.45, transparent: true, opacity: 0.55,
  });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.52, 6, 12), mat);
  body.position.y = 0.88;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat);
  head.position.y = 1.44;
  g.add(body, head);
  g.userData.dispose = () => { body.geometry.dispose(); head.geometry.dispose(); mat.dispose(); };
  return g;
}

/** Stylized SVG portrait data URL — instant zero-network fallback. */
export function createCanvasPortraitDataUrl(meta = {}) {
  const bg = hex(meta.color, '#64748b');
  const skin = hex(meta.skin, '#f5d4bc');
  const hair = hex(meta.hair, '#2b2b2b');
  const shirt = hex(meta.shirt, '#94a3b8');
  const init = esc((meta.initial || meta.name || '?').slice(0, 2));
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">',
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="#1e293b"/></linearGradient></defs>`,
    '<rect width="96" height="96" rx="22" fill="url(#g)"/>',
    `<ellipse cx="48" cy="88" rx="28" ry="20" fill="${shirt}"/>`,
    `<rect x="42" y="61" width="12" height="12" rx="5" fill="${skin}"/>`,
    `<circle cx="48" cy="40" r="22" fill="${hair}"/>`,
    `<ellipse cx="48" cy="45" rx="17" ry="19" fill="${skin}"/>`,
    `<path d="M29 40Q48 18 67 40Q65 21 48 20Q31 21 29 40Z" fill="${hair}"/>`,
    '<circle cx="41" cy="45" r="2.7" fill="#1e293b"/><circle cx="55" cy="45" r="2.7" fill="#1e293b"/>',
    '<circle cx="41.8" cy="44" r="0.9" fill="#fff"/><circle cx="55.8" cy="44" r="0.9" fill="#fff"/>',
    '<ellipse cx="36" cy="50" rx="3" ry="1.6" fill="#f472b6" opacity=".35"/>',
    '<ellipse cx="60" cy="50" rx="3" ry="1.6" fill="#f472b6" opacity=".35"/>',
    '<path d="M43 54Q48 58 53 54" stroke="#9a5c4f" stroke-width="2" fill="none" stroke-linecap="round"/>',
    `<text x="86" y="89" text-anchor="end" font-size="11" font-weight="700" font-family="system-ui" fill="#fff" opacity=".8">${init}</text>`,
    '</svg>',
  ].join('');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const AVATAR_PATH_RE = /^assets\/avatars\/[A-Za-z0-9_-]+\.(?:webp|png|jpg)$/;
const portraitCache = new Map();

export function resolveAvatarSrc(agentId, manifest) {
  const custom = manifest?.avatars?.[agentId];
  if (typeof custom === 'string' && AVATAR_PATH_RE.test(custom)) return `./${custom}`;
  if (!portraitCache.has(agentId)) {
    portraitCache.set(agentId, createCanvasPortraitDataUrl(ROSTER_BY_ID[agentId] || { agent_id: agentId }));
  }
  return portraitCache.get(agentId);
}
