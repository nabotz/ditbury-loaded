// Accumulates quads and boxes with normals, UVs and vertex colours into one BufferGeometry, so a
// whole district of buildings or a whole car body is a single draw call.
import * as THREE from 'three';

const tmp = new THREE.Color();

export class GeometryBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
  }

  quad(a, b, c, d, n, uvs, colour) {
    tmp.set(colour);
    for (const [p, t] of [[a, uvs[0]], [b, uvs[1]], [c, uvs[2]], [a, uvs[0]], [c, uvs[2]], [d, uvs[3]]]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(t[0], t[1]);
      this.col.push(tmp.r, tmp.g, tmp.b);
    }
  }

  // An axis-aligned box centred on (x, y, z). `uvFor(face, w, h)` may map each face's UVs;
  // by default every face spans 0..1. Pass {bottom: true} for boxes seen from below.
  box(x, y, z, w, h, d, colour, { top = true, bottom = false, sides = true, uvFor = null, topColour = null } = {}) {
    const x0 = x - w / 2; const x1 = x + w / 2;
    const y0 = y - h / 2; const y1 = y + h / 2;
    const z0 = z - d / 2; const z1 = z + d / 2;
    const uv = (face, fw, fh) => (uvFor ? uvFor(face, fw, fh) : [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (sides) {
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv('pz', w, h), colour);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv('nz', w, h), colour);
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv('px', d, h), colour);
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv('nx', d, h), colour);
    }
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], uv('top', w, d), topColour ?? colour);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], uv('bottom', w, d), colour);
  }

  // A flat polygon (3 or more corners, convex) facing `n`; the corners may come in either order.
  polygon(points, n, colour) {
    const [a, b, c] = points;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const flip = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0;
    const p = flip ? [...points].reverse() : points;
    tmp.set(colour);
    for (let i = 1; i < p.length - 1; i++) {
      for (const q of [p[0], p[i], p[i + 1]]) {
        this.pos.push(q[0], q[1], q[2]);
        this.nor.push(n[0], n[1], n[2]);
        this.uv.push(0, 0);
        this.col.push(tmp.r, tmp.g, tmp.b);
      }
    }
  }

  // A flat rectangle on the ground (normal up), UVs in world metres divided by `tile`.
  flat(x, y, z, w, d, colour, tile = 0) {
    const x0 = x - w / 2; const x1 = x + w / 2; const z0 = z - d / 2; const z1 = z + d / 2;
    const u = (px, pz) => (tile ? [px / tile, -pz / tile] : [(px - x0) / w, (z1 - pz) / d]);
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [u(x0, z1), u(x1, z1), u(x1, z0), u(x0, z0)], colour);
  }

  // Appends another geometry (any three.js geometry) transformed by a matrix, in one colour.
  addGeometry(geo, matrix, colour) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const t = g.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const v = new THREE.Vector3();
    tmp.set(colour);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      this.nor.push(v.x, v.y, v.z);
      this.uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
      this.col.push(tmp.r, tmp.g, tmp.b);
    }
  }

  get empty() { return this.pos.length === 0; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export const at = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
