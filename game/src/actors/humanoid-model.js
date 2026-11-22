// Low-poly people: Andrei, pedestrians, cops and drivers share one rig. Each person is a single
// rigidly skinned mesh (one draw call) built from boxes, with eleven bones that the body
// animation poses: hips, spine, head, two-part arms and legs. What each one wears is a look from
// actors/cast-looks.js.
import * as THREE from 'three';

export const BONES = ['hips', 'spine', 'head', 'upperArmL', 'lowerArmL', 'upperArmR', 'lowerArmR', 'thighL', 'shinL', 'thighR', 'shinR'];
const PARENT = { spine: 'hips', head: 'spine', upperArmL: 'spine', lowerArmL: 'upperArmL', upperArmR: 'spine', lowerArmR: 'upperArmR', thighL: 'hips', shinL: 'thighL', thighR: 'hips', shinR: 'thighR' };
const REST = {
  hips: [0, 0.94, 0], spine: [0, 0.07, 0], head: [0, 0.53, 0],
  upperArmL: [0.255, 0.46, 0], lowerArmL: [0, -0.29, 0], upperArmR: [-0.255, 0.46, 0], lowerArmR: [0, -0.29, 0],
  thighL: [0.1, -0.02, 0], shinL: [0, -0.44, 0], thighR: [-0.1, -0.02, 0], shinR: [0, -0.44, 0],
};

function boneWorldRest(name) {
  const p = [0, 0, 0];
  for (let b = name; b; b = PARENT[b]) for (let i = 0; i < 3; i++) p[i] += REST[b][i];
  return p;
}

export function buildHumanoid(look) {
  const pos = [];
  const col = [];
  const skinIdx = [];
  const skinW = [];
  const c = new THREE.Color();
  const piece = (bone, ox, oy, oz, w, h, d, colour) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const base = boneWorldRest(bone);
    const bi = BONES.indexOf(bone);
    c.set(colour);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) + base[0] + ox, p.getY(i) + base[1] + oy, p.getZ(i) + base[2] + oz);
      col.push(c.r, c.g, c.b);
      skinIdx.push(bi, 0, 0, 0);
      skinW.push(1, 0, 0, 0);
    }
  };
  const b = look.build ?? 1;
  const top = look.jacket ? look.top : look.under;
  piece('hips', 0, -0.02, 0, 0.34 * b, 0.18, 0.21, look.bottom);
  piece('spine', 0, 0.26, 0, 0.42 * b, 0.5, 0.24 * b, top);
  if (look.jacket) {
    piece('spine', 0, 0.24, 0.115 * b, 0.13, 0.42, 0.03, look.under);
    piece('spine', 0, 0.5, -0.02, 0.36 * b, 0.06, 0.26, look.top);
  }
  if (look.badge) piece('spine', 0.1, 0.38, 0.125, 0.06, 0.07, 0.02, '#e8c34a');
  piece('spine', 0, 0.53, 0, 0.12, 0.08, 0.12, look.skin);
  piece('head', 0, 0.13, 0.01, 0.23, 0.27, 0.25, look.skin);
  piece('head', 0.055, 0.15, 0.135, 0.04, 0.03, 0.01, '#1a1a1a');
  piece('head', -0.055, 0.15, 0.135, 0.04, 0.03, 0.01, '#1a1a1a');
  piece('head', 0, 0.09, 0.14, 0.035, 0.05, 0.03, look.skin);
  // stubble stands a few millimetres proud of the face: flush with it, the two flicker
  if (look.stubble) piece('head', 0, 0.03, 0.122, 0.2, 0.08, 0.04, '#7a5a46');
  if (look.shades) piece('head', 0, 0.15, 0.142, 0.21, 0.05, 0.02, '#07080a');
  if (!look.bald) {
    piece('head', 0, 0.29, -0.005, 0.26, 0.08, 0.27, look.hair);
    piece('head', 0, 0.18, -0.115, 0.25, 0.2, 0.05, look.hair);
  }
  if (look.cap) {
    piece('head', 0, 0.3, 0, 0.27, 0.07, 0.28, look.cap);
    piece('head', 0, 0.28, 0.17, 0.22, 0.02, 0.1, look.cap);
  }
  // a vest leaves the shirt sleeves showing
  const coat = (look.jacket && !look.vest) || look.badge;
  const sleeve = coat ? look.top : (look.shorts ? look.skin : look.under);
  for (const s of ['L', 'R']) {
    piece(`upperArm${s}`, 0, -0.145, 0, 0.11, 0.31, 0.12, coat ? look.top : look.under);
    piece(`lowerArm${s}`, 0, -0.13, 0, 0.095, 0.27, 0.1, coat ? look.top : sleeve);
    piece(`lowerArm${s}`, 0, -0.31, 0.01, 0.085, 0.1, 0.1, look.skin);
    piece(`thigh${s}`, 0, -0.22, 0, 0.15 * b, 0.46, 0.17, look.bottom);
    piece(`shin${s}`, 0, -0.2, 0, 0.13, 0.4, 0.14, look.shorts ? look.skin : look.bottom);
    piece(`shin${s}`, 0, -0.44, 0.04, 0.135, 0.09, 0.27, look.shoes);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinW, 4));
  geo.computeVertexNormals();

  const bones = BONES.map((name) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.fromArray(REST[name]);
    return bone;
  });
  for (const name of BONES) if (PARENT[name]) bones[BONES.indexOf(PARENT[name])].add(bones[BONES.indexOf(name)]);
  const mesh = new THREE.SkinnedMesh(geo, PERSON_MATERIAL);
  mesh.add(bones[0]);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const root = new THREE.Group();
  root.add(mesh);
  root.scale.setScalar(look.height ?? 1);
  const rig = Object.fromEntries(BONES.map((n, i) => [n, bones[i]]));
  return { root, mesh, rig, look };
}

const PERSON_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true });
