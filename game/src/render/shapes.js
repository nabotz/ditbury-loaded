// Smooth shapes built in code for people and machines: tubes through elliptical rings (a torso,
// a sleeve, a helicopter's fuselage), low-segment ellipsoids (hands, eyes, shoes), vertex welding
// so bent spheres shade without seams, and a one-line placing matrix.
import * as THREE from 'three';

// A tube through elliptical rings { y, rx, rz?, x?, z? } with `seg` sides, smooth all round.
// `arc: [from, to]` (radians, 0 facing +z, +x at a quarter turn) leaves it open, like the front
// of a jacket; `capStart`/`capEnd` close the ends. Triangles face away from the axis whichever
// way the rings run, so arms and legs can be listed top to bottom.
export function tube(rings, seg, { arc = null, capStart = false, capEnd = false } = {}) {
  const pos = [];
  const index = [];
  const cols = arc ? seg + 1 : seg;
  for (const r of rings) {
    for (let j = 0; j < cols; j++) {
      const a = arc ? arc[0] + ((arc[1] - arc[0]) * j) / seg : (j / seg) * Math.PI * 2;
      pos.push((r.x ?? 0) + Math.sin(a) * r.rx, r.y, (r.z ?? 0) + Math.cos(a) * (r.rz ?? r.rx));
    }
  }
  const centre = (i) => [rings[i].x ?? 0, rings[i].y, rings[i].z ?? 0];
  const tri = (a, b, d, out) => {
    // wind the triangle so its normal points along `out`
    const p = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
    const [A, B, D] = [p(a), p(b), p(d)];
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    const nx = u[1] * w[2] - u[2] * w[1];
    const ny = u[2] * w[0] - u[0] * w[2];
    const nz = u[0] * w[1] - u[1] * w[0];
    if (nx * out[0] + ny * out[1] + nz * out[2] >= 0) index.push(a, b, d);
    else index.push(a, d, b);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const [cx, , cz] = centre(i);
    for (let j = 0; j < seg; j++) {
      const a = i * cols + j;
      const b = i * cols + ((j + 1) % cols);
      const d = (i + 1) * cols + j;
      const e = (i + 1) * cols + ((j + 1) % cols);
      const out = [(pos[a * 3] + pos[e * 3]) / 2 - cx, 0, (pos[a * 3 + 2] + pos[e * 3 + 2]) / 2 - cz];
      tri(a, b, d, out);
      tri(b, e, d, out);
    }
  }
  const cap = (ring, dir) => {
    const k = pos.length / 3;
    pos.push(...centre(ring));
    pos[k * 3 + 1] += dir * 0.004;
    for (let j = 0; j < seg; j++) tri(k, ring * cols + j, ring * cols + ((j + 1) % cols), [0, dir, 0]);
  };
  const dir = Math.sign(rings[rings.length - 1].y - rings[0].y) || 1;
  if (capStart) cap(0, -dir);
  if (capEnd) cap(rings.length - 1, dir);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// An ellipsoid with radii (rx, ry, rz), low on segments: hands, eyes, noses, shoes.
export function ellipsoid(rx, ry, rz, w = 8, h = 6) {
  return weld(new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz));
}

// Merges vertices that share a position, so a sphere's seam and poles shade smoothly once it
// has been bent out of shape and its normals are worked out again.
export function weld(geo) {
  const p = geo.attributes.position;
  const keyOf = (i) => `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`;
  const first = new Map();
  const remap = [];
  const pos = [];
  for (let i = 0; i < p.count; i++) {
    const key = keyOf(i);
    if (!first.has(key)) { first.set(key, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    remap.push(first.get(key));
  }
  const src = geo.index ? Array.from(geo.index.array) : remap.map((_, i) => i);
  const index = [];
  for (let t = 0; t < src.length; t += 3) {
    const a = remap[src[t]]; const b = remap[src[t + 1]]; const d = remap[src[t + 2]];
    if (a !== b && b !== d && a !== d) index.push(a, b, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// A matrix from a position, Euler angles and a scale (a number or [x, y, z]).
export const place = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
  typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
