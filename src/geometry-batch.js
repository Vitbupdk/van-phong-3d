// Merge many axis-aligned (optionally Y-rotated) boxes into ONE BufferGeometry with vertex colors,
// so all static architecture renders in a single draw call.
const FACES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

export function mergeBoxGeometries(specs, THREE) {
  const count = specs.length * 24;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const idx = new (count > 65535 ? Uint32Array : Uint16Array)(specs.length * 36);
  const c = new THREE.Color();
  let v = 0;
  let i = 0;
  for (const s of specs) {
    const half = [s.w / 2, s.h / 2, s.d / 2];
    const cos = Math.cos(s.ry || 0);
    const sin = Math.sin(s.ry || 0);
    c.set(s.color);
    for (const [n, u, w] of FACES) {
      const start = v;
      for (const [a, b] of CORNERS) {
        const lx = (n[0] + u[0] * a + w[0] * b) * half[0];
        const ly = (n[1] + u[1] * a + w[1] * b) * half[1];
        const lz = (n[2] + u[2] * a + w[2] * b) * half[2];
        const o = v * 3;
        pos[o] = s.x + lx * cos + lz * sin;
        pos[o + 1] = s.y + ly;
        pos[o + 2] = s.z - lx * sin + lz * cos;
        nor[o] = n[0] * cos + n[2] * sin;
        nor[o + 1] = n[1];
        nor[o + 2] = -n[0] * sin + n[2] * cos;
        col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
        v += 1;
      }
      idx.set([start, start + 1, start + 2, start, start + 2, start + 3], i);
      i += 6;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}
