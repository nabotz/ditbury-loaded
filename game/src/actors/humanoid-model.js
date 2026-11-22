// Low-poly people: Andrei, pedestrians, cops and drivers share one rig. Each person is a single
// rigidly skinned mesh (one draw call) built from boxes, with eleven bones that the body
// animation poses: hips, spine, head, two-part arms and legs.
import * as THREE from 'three';

export const BONES = ['hips', 'spine', 'head', 'upperArmL', 'lowerArmL', 'upperArmR', 'lowerArmR', 'thighL', 'shinL', 'thighR', 'shinR'];
const PARENT = { spine: 'hips', head: 'spine', upperArmL: 'spine', lowerArmL: 'upperArmL', upperArmR: 'spine', lowerArmR: 'upperArmR', thighL: 'hips', shinL: 'thighL', thighR: 'hips', shinR: 'thighR' };
const REST = {
  hips: [0, 0.94, 0], spine: [0, 0.07, 0], head: [0, 0.53, 0],
  upperArmL: [0.255, 0.46, 0], lowerArmL: [0, -0.29, 0], upperArmR: [-0.255, 0.46, 0], lowerArmR: [0, -0.29, 0],
  thighL: [0.1, -0.02, 0], shinL: [0, -0.44, 0], thighR: [-0.1, -0.02, 0], shinR: [0, -0.44, 0],
};

const SKIN = ['#f1c7a3', '#d9a27c', '#b97a52', '#8d5a3b', '#5e3b26', '#e6b48f'];
const HAIR = ['#1d1612', '#3b2516', '#6b4423', '#a8763d', '#d9c38a', '#9a9a9a', '#121212'];
const TOPS = ['#e85d4a', '#3b7dd8', '#f2c14e', '#ffffff', '#2fb38e', '#e86fa6', '#7a5cc7', '#ff8c42', '#4ad0e0', '#f0f0e0', '#333a44'];
const BOTTOMS = ['#2c3e5c', '#3d3d3d', '#c9b48a', '#5a6e3a', '#1e2a3a', '#e8e1d0', '#7a4a3a'];
const SHOES = ['#f5f5f5', '#222222', '#8b5a2b', '#d94f4f', '#3a6fd9'];

// Andrei: dark curly hair, stubble, teal bomber jacket over a white tee, dark jeans, white sneakers.
export const ANDREI_LOOK = { skin: '#c98d66', hair: '#1a120d', top: '#1f8a8c', under: '#f4f1ea', bottom: '#1f2a3d', shoes: '#f2f2f2', jacket: true, stubble: true };
export const COP_LOOK = { skin: '#d9a27c', hair: '#2a1d14', top: '#1b2f5e', under: '#1b2f5e', bottom: '#14213d', shoes: '#111111', cap: '#14213d', badge: true };
// MADDOX SECURE: black suit, white shirt, dark glasses, a grey buzz cut.
export const GUARD_LOOK = { skin: '#b97a52', hair: '#3d3d3d', top: '#15171c', under: '#f4f4f4', bottom: '#15171c', shoes: '#0b0b0b', jacket: true, shades: true, build: 1.12, height: 1.04 };
// Charles: grey hair under an orange tow-yard cap, an orange work jacket over a dark shirt.
export const CHARLES_LOOK = { skin: '#8d5a3b', hair: '#9a9a9a', top: '#e8892b', under: '#2f3338', bottom: '#2c3e5c', shoes: '#3a2a1e', jacket: true, cap: '#e8892b', build: 1.08 };
// GOLDEN PARACHUTE's guests: black tie, or a long gown in one colour.
export function partyLook(i) {
  const skin = SKIN[(i * 3) % SKIN.length];
  const hair = HAIR[(i * 5) % HAIR.length];
  if (i % 2 === 0) return { skin, hair, top: '#121216', under: '#f4f4f4', bottom: '#121216', shoes: '#0b0b0b', jacket: true };
  const gown = ['#b0123a', '#d9a520', '#0f6f73', '#6a2bb5'][(i >> 1) % 4];
  return { skin, hair, top: gown, under: gown, bottom: gown, shoes: gown, build: 0.94 };
}
// Preston Maddox: tan, a silver swoop of hair, a grey fleece vest over a white shirt, chinos.
export const MADDOX_LOOK = { skin: '#e0a27a', hair: '#d7dbe0', top: '#5c6f8a', under: '#f4f6f8', bottom: '#c9b48a', shoes: '#f5f5f5', jacket: true, vest: true, height: 1.03 };

export function randomLook(rng) {
  const top = rng.pick(TOPS);
  return {
    skin: rng.pick(SKIN), hair: rng.pick(HAIR), top, under: top, bottom: rng.pick(BOTTOMS), shoes: rng.pick(SHOES),
    jacket: rng.chance(0.2), cap: rng.chance(0.2) ? rng.pick(TOPS) : null, shorts: rng.chance(0.35), bald: rng.chance(0.1),
    build: rng.range(0.92, 1.08), height: rng.range(0.93, 1.06),
  };
}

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
