// Builds one skinned mesh for a person out of many smooth pieces (render/shapes.js). Each piece
// is any three.js geometry placed in the rest pose with a colour and the bone that carries it, or
// a rule that splits a vertex between two bones: a knee ring that is half thigh, half shin bends
// with the leg instead of breaking at the seam. Faces that turn to the ground come out a shade
// darker, a cheap stand-in for the shadow under a chin, an arm or a jacket hem.
import * as THREE from 'three';

const v = new THREE.Vector3();
const n = new THREE.Vector3();
const c = new THREE.Color();
const normalMatrix = new THREE.Matrix3();

export class SkinnedBuilder {
  constructor(boneNames) {
    this.bone = Object.fromEntries(boneNames.map((name, i) => [name, i]));
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.skinIndex = [];
    this.skinWeight = [];
    this.index = [];
  }

  // `bones` is a bone name, or (x, y, z) => [[name, weight], [name, weight]] in rest-pose metres.
  add(geo, matrix, colour, bones, shade = 0.18) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const p = geo.attributes.position;
    const nr = geo.attributes.normal;
    normalMatrix.getNormalMatrix(matrix);
    const base = this.pos.length / 3;
    c.set(colour);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      n.fromBufferAttribute(nr, i).applyMatrix3(normalMatrix).normalize();
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(n.x, n.y, n.z);
      const k = 1 - shade * (0.5 - n.y * 0.5);
      this.col.push(c.r * k, c.g * k, c.b * k);
      if (typeof bones === 'string') {
        this.skinIndex.push(this.bone[bones], 0, 0, 0);
        this.skinWeight.push(1, 0, 0, 0);
      } else {
        const [[a, wa], [b, wb]] = bones(v.x, v.y, v.z);
        this.skinIndex.push(this.bone[a], this.bone[b], 0, 0);
        this.skinWeight.push(wa, wb, 0, 0);
      }
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.index.push(base + geo.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.index.push(base + i);
  }

  get triangles() { return this.index.length / 3; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeight, 4));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.index, 1) : new THREE.Uint16BufferAttribute(this.index, 1));
    g.computeBoundingSphere();
    return g;
  }
}
