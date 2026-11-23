// Heads for every person in Ditbury: a skull bent out of a sphere (a jaw that narrows to the
// chin, a flatter face, a fuller crown), a face (eyes with whites, brows, a nose, lips, ears),
// and what grows on it or sits on it: hair by style (curls, swept, buzz, short, bob, long, bun),
// a beard or stubble, a ball cap or the DPD's peaked cap, dark glasses, an earpiece. All of it
// rides the head bone; actors/humanoid-model.js calls addHead with a look from cast-looks.js.
import * as THREE from 'three';
import { ellipsoid, weld, tube, place } from '../render/shapes.js';

// the middle of the skull in the rest pose (the head bone sits at the top of the neck, y 1.54)
const C = new THREE.Vector3(0, 1.675, 0.005);
const S = [0.098, 0.122, 0.112];

// A direction from the middle of the head to the point on the skull that way, in metres.
function skull(ux, uy, uz) {
  let x = ux; let z = uz;
  if (uy < 0) {
    const k = -uy;
    x *= 1 - 0.26 * k;                       // the jaw narrows to the chin
    z *= z < 0 ? 1 - 0.34 * k : 1 - 0.03 * k; // and the back of the head curves into the neck
  }
  if (z < 0 && uy > -0.25) z *= 1.08;        // a fuller crown
  if (z > 0.45) z = 0.45 + (z - 0.45) * 0.62; // a flatter face
  if (uy > 0.25 && z > 0) z *= 1 - 0.08 * (uy - 0.25); // the forehead slopes back
  return new THREE.Vector3(x * S[0], uy * S[1], z * S[2]);
}

// A point on the face, `ux` across and `uy` up (each -1..1, as on the unit sphere), in metres.
function onFace(ux, uy, out = 0) {
  const p = skull(ux, uy, Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy))).add(C);
  p.z += out;
  return p;
}

// The skull once per process: positions, normals, and for each triangle the direction of its
// middle, so a style can take the triangles it covers.
let skullCache = null;
function skullMesh() {
  if (skullCache) return skullCache;
  const g = weld(new THREE.SphereGeometry(1, 18, 13));
  const p = g.attributes.position;
  const unit = [];
  for (let i = 0; i < p.count; i++) {
    const u = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
    unit.push(u);
    p.setXYZ(i, ...skull(u.x, u.y, u.z).add(C).toArray());
  }
  g.computeVertexNormals();
  const idx = g.index.array;
  const mids = [];
  for (let t = 0; t < idx.length; t += 3) mids.push(unit[idx[t]].clone().add(unit[idx[t + 1]]).add(unit[idx[t + 2]]).normalize());
  skullCache = { g, mids };
  return skullCache;
}

// The skull's triangles that `test(direction)` picks, pushed out along their normals by `lift`.
function patch(test, lift = 0) {
  const { g, mids } = skullMesh();
  const src = g.attributes.position;
  const nor = g.attributes.normal;
  const idx = g.index.array;
  // only the vertices the picked triangles use, renumbered
  const slot = new Map();
  const pos = [];
  const nrm = [];
  const index = [];
  const use = (i) => {
    if (!slot.has(i)) {
      slot.set(i, pos.length / 3);
      pos.push(src.getX(i) + nor.getX(i) * lift, src.getY(i) + nor.getY(i) * lift, src.getZ(i) + nor.getZ(i) * lift);
      nrm.push(nor.getX(i), nor.getY(i), nor.getZ(i));
    }
    return slot.get(i);
  };
  for (let t = 0; t < mids.length; t++) if (test(mids[t])) index.push(use(idx[t * 3]), use(idx[t * 3 + 1]), use(idx[t * 3 + 2]));
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setIndex(index);
  return out;
}

// Where hair grows for each style: a hairline that is high over the forehead, above the ears at
// the sides and low at the nape; a bob and long hair frame the face and fall to the jaw.
const hairline = (u) => (u.z >= 0 ? 0.12 + 0.26 * u.z : 0.12 + 0.57 * u.z);
const SCALP = (u) => u.y > hairline(u);
const FRAMED = (u) => (u.z > 0.3 ? u.y > 0.36 || (Math.abs(u.x) > 0.74 && u.y > -0.6) : u.y > -0.62);
const BEARD = (u) => u.z > -0.15 && (u.z > 0.55 ? u.y < -0.2 : u.y < 0.06)
  && !(Math.abs(u.x) < 0.3 && u.y > -0.62 && u.y < -0.4 && u.z > 0.6);
const UNIT = new THREE.Matrix4();

export function addHead(B, look) {
  const style = look.bald ? 'bald' : (look.hairStyle ?? 'short');
  const skin = look.skin;
  const hair = look.hair;
  // the skull itself, a buzz cut and stubble painted on where they grow
  const buzz = style === 'buzz';
  const stubble = look.stubble && !look.beard;
  const isScalp = (u) => buzz && SCALP(u);
  const isStubble = (u) => stubble && BEARD(u);
  B.add(patch((u) => !isScalp(u) && !isStubble(u)), UNIT, skin, 'head');
  if (buzz) B.add(patch(SCALP), UNIT, hair, 'head');
  if (stubble) B.add(patch(isStubble), UNIT, mix(skin, look.hair, 0.55), 'head');
  if (look.beard) B.add(patch(BEARD, 0.016), UNIT, look.beard, 'head', 0.3);

  // the face
  for (const s of [-1, 1]) {
    const eye = onFace(s * 0.37, 0.12, -0.004);
    B.add(ellipsoid(0.017, 0.011, 0.008, 7, 5), place(eye.x, eye.y, eye.z), '#f3efe8', 'head', 0);
    B.add(ellipsoid(0.0075, 0.0085, 0.004, 6, 4), place(eye.x, eye.y, eye.z + 0.006), look.eyes ?? '#2b1a0f', 'head', 0);
    const brow = onFace(s * 0.37, 0.33, 0.003);
    B.add(new THREE.BoxGeometry(0.036, 0.008, 0.012), place(brow.x, brow.y, brow.z, 0, 0, s * -0.1), look.beard ?? hair, 'head', 0);
    B.add(ellipsoid(0.012, 0.028, 0.019, 6, 5), place(s * 0.094, C.y - 0.005, C.z - 0.012, 0, s * 0.25, 0), skin, 'head');
  }
  const bridge = onFace(0, -0.04, 0.005);
  B.add(ellipsoid(0.011, 0.025, 0.015, 6, 5), place(bridge.x, bridge.y, bridge.z, -0.2), skin, 'head');
  const tip = onFace(0, -0.2, 0.011);
  B.add(ellipsoid(0.015, 0.012, 0.013, 7, 5), place(tip.x, tip.y, tip.z), skin, 'head');
  const lips = onFace(0, -0.5, 0.0);
  B.add(ellipsoid(0.025, 0.007, 0.008, 7, 4), place(lips.x, lips.y, lips.z), mix(skin, '#8a2e2e', 0.35), 'head', 0);

  // hair
  if (style === 'short' || style === 'curls' || style === 'swept' || style === 'bun') {
    B.add(patch(SCALP, style === 'short' ? 0.014 : 0.02), UNIT, hair, 'head', 0.35);
  }
  if (style === 'curls') {
    // tight curls: a crown of lumps over the scalp
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = 0.25 + 0.65 * ((i * 7) % 16) / 16;
      const u = new THREE.Vector3(Math.sin(a) * r, 0.7 + 0.3 * (1 - r), Math.cos(a) * r * 0.9 - 0.08).normalize();
      if (!SCALP(u)) continue;
      const p = skull(u.x, u.y, u.z).add(C).addScaledVector(u, 0.018);
      B.add(new THREE.IcosahedronGeometry(0.026, 0), place(p.x, p.y, p.z, i, i * 2, 0), hair, 'head', 0.3);
    }
  }
  if (style === 'swept') {
    // a silver swoop lifted off the forehead and combed back to one side
    B.add(ellipsoid(0.088, 0.034, 0.075, 9, 6), place(0.012, C.y + 0.098, C.z + 0.022, 0.25, 0, -0.18), hair, 'head', 0.3);
  }
  if (style === 'bun') B.add(ellipsoid(0.042, 0.04, 0.042, 8, 6), place(0, C.y + 0.1, C.z - 0.1), hair, 'head', 0.3);
  if (style === 'bob' || style === 'long') {
    B.add(patch(FRAMED, 0.022), UNIT, hair, 'head', 0.35);
    if (style === 'long') {
      B.add(tube([{ y: C.y + 0.02, rx: 0.09, rz: 0.05, z: C.z - 0.07 }, { y: C.y - 0.12, rx: 0.1, rz: 0.045, z: C.z - 0.09 }, { y: C.y - 0.24, rx: 0.085, rz: 0.03, z: C.z - 0.1 }], 8, { capEnd: true }), UNIT, hair, 'head', 0.3);
    }
  }

  // headwear
  if (look.cap && look.capStyle === 'police') {
    B.add(tube([{ y: C.y + 0.03, rx: 0.104, rz: 0.118 }, { y: C.y + 0.085, rx: 0.106, rz: 0.12 }], 14), place(0, 0, C.z), look.cap, 'head');
    B.add(tube([{ y: C.y + 0.084, rx: 0.106, rz: 0.12 }, { y: C.y + 0.13, rx: 0.126, rz: 0.138 }, { y: C.y + 0.14, rx: 0.12, rz: 0.13 }], 14, { capEnd: true }), place(0, 0, C.z - 0.008), look.cap, 'head');
    B.add(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 12, 1, false, -0.85, 1.7), place(0, C.y + 0.05, C.z + 0.045, 0.14), '#0b0d12', 'head');
    B.add(new THREE.BoxGeometry(0.028, 0.03, 0.01), place(0, C.y + 0.07, C.z + 0.122), '#e8c34a', 'head', 0);
  } else if (look.cap) {
    B.add(patch((u) => u.y > 0.2, 0.026), UNIT, look.cap, 'head', 0.3);
    B.add(new THREE.CylinderGeometry(0.118, 0.118, 0.012, 12, 1, false, -1.0, 2.0), place(0, C.y + 0.048, C.z + 0.05, 0.14), look.cap, 'head');
    B.add(ellipsoid(0.012, 0.008, 0.012, 6, 4), place(0, C.y + 0.148, C.z - 0.01), look.cap, 'head');
  }
  if (look.shades) {
    for (const s of [-1, 1]) {
      const eye = onFace(s * 0.37, 0.12, 0.011);
      B.add(ellipsoid(0.03, 0.018, 0.008, 8, 5), place(eye.x, eye.y, eye.z), '#07080a', 'head', 0);
    }
    const mid = onFace(0, 0.14, 0.014);
    B.add(new THREE.BoxGeometry(0.05, 0.008, 0.008), place(mid.x, mid.y, mid.z), '#07080a', 'head', 0);
    // and the earpiece that goes with them
    B.add(ellipsoid(0.008, 0.01, 0.008, 6, 4), place(-0.1, C.y - 0.005, C.z - 0.005), '#15171c', 'head');
  }
}

const ca = new THREE.Color();
const cb = new THREE.Color();
export function mix(a, b, t) {
  return '#' + ca.set(a).lerp(cb.set(b), t).getHexString();
}
