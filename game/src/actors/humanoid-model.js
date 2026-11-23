// People in Ditbury: Andrei, passers-by, the DPD, MADDOX SECURE and the cast share one rig of
// eleven bones that actors/body-animation.js poses (hips, spine, head, two-part arms and legs).
// Each person is one skinned mesh (one draw call) shaped from smooth pieces: a torso wider at
// the chest than the waist, limbs that taper to wrists and ankles and bend at elbow and knee,
// hands with a thumb, shoes with soles, and a head from actors/head-model.js. Clothes are part
// of the shape: collars, open jackets with lapels, a bomber's ribbed hem and cuffs, a fleece
// vest, belts, the DPD's duty belt, badge and radio, ties, short or long sleeves, shorts, skirts
// and gowns. What each person wears is a look from actors/cast-looks.js or passer-by-looks.js.
import * as THREE from 'three';
import { SkinnedBuilder } from './skinned-builder.js';
import { tube, ellipsoid, place } from '../render/shapes.js';
import { addHead, mix } from './head-model.js';

export const BONES = ['hips', 'spine', 'head', 'upperArmL', 'lowerArmL', 'upperArmR', 'lowerArmR', 'thighL', 'shinL', 'thighR', 'shinR'];
const PARENT = { spine: 'hips', head: 'spine', upperArmL: 'spine', lowerArmL: 'upperArmL', upperArmR: 'spine', lowerArmR: 'upperArmR', thighL: 'hips', shinL: 'thighL', thighR: 'hips', shinR: 'thighR' };
const REST = {
  hips: [0, 0.94, 0], spine: [0, 0.07, 0], head: [0, 0.53, 0],
  upperArmL: [0.255, 0.46, 0], lowerArmL: [0, -0.29, 0], upperArmR: [-0.255, 0.46, 0], lowerArmR: [0, -0.29, 0],
  thighL: [0.1, -0.02, 0], shinL: [0, -0.44, 0], thighR: [-0.1, -0.02, 0], shinR: [0, -0.44, 0],
};

// A vertex shared by two bones across a joint: all `a` at height `ya`, all `b` at `yb`.
const blend = (a, b, ya, yb) => (x, y) => {
  const t = Math.min(1, Math.max(0, (y - ya) / (yb - ya)));
  return [[a, 1 - t], [b, t]];
};
const scaled = (rings, k, add = 0) => rings.map((r) => ({ ...r, rx: r.rx * k + add, rz: (r.rz ?? r.rx) * k + add }));
const darker = (colour, t = 0.25) => mix(colour, '#000000', t);
const LIGHT = new THREE.Color();
const isLight = (colour) => LIGHT.set(colour).getHSL({ h: 0, s: 0, l: 0 }).l > 0.72;

// The torso as rings from the waist to the base of the neck; a jacket follows it a little out.
function torsoRings(sb, wb, f) {
  return [
    { y: 0.99, rx: 0.148 * wb, rz: 0.104 },
    { y: 1.1, rx: 0.15 * wb, rz: 0.106, z: 0.004 },
    { y: 1.21, rx: 0.166 * sb, rz: 0.117 + 0.008 * f, z: 0.012 },
    { y: 1.31, rx: 0.184 * sb, rz: 0.124 + 0.01 * f, z: 0.016 },
    { y: 1.4, rx: 0.196 * sb, rz: 0.114, z: 0.006 },
    { y: 1.455, rx: 0.18 * sb, rz: 0.098, z: -0.004 },
    { y: 1.495, rx: 0.115 * sb, rz: 0.078, z: -0.006 },
    { y: 1.515, rx: 0.07, rz: 0.062, z: -0.006 },
  ];
}

function addTorso(B, look, sb, wb, hb, f) {
  const torso = torsoRings(sb, wb, f);
  // trousers up to the belt, the shirt or tee from there
  B.add(tube([
    { y: 0.79, rx: 0.1 * hb, rz: 0.085 }, { y: 0.84, rx: 0.148 * hb, rz: 0.106 },
    { y: 0.92, rx: 0.163 * hb, rz: 0.113, z: -0.004 }, { y: 1.02, rx: 0.145 * wb, rz: 0.1 },
  ], 12, { capStart: true }), place(0, 0, 0), look.bottom, 'hips');
  B.add(tube(torso, 14, { capEnd: true }), place(0, 0, 0), look.jacket ? look.under : look.top, 'spine');
  // how far forward the shirt is at height y, for things pinned to the chest
  const front = (y) => {
    let i = torso.findIndex((r) => r.y >= y);
    if (i < 0) i = torso.length - 1;
    const a = torso[Math.max(0, i - 1)];
    const b = torso[Math.max(1, i)];
    const t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
    const za = (a.z ?? 0) + a.rz;
    return za + ((b.z ?? 0) + b.rz - za) * t;
  };
  if (look.skirt) {
    const long = look.skirt === 'gown';
    B.add(tube([
      { y: 1.03, rx: 0.15 * wb, rz: 0.106 }, { y: 0.9, rx: 0.19 * hb, rz: 0.14 },
      { y: 0.5, rx: long ? 0.25 : 0.23, rz: long ? 0.22 : 0.2 }, ...(long ? [{ y: 0.06, rx: 0.3, rz: 0.27 }] : []),
    ], 14), place(0, 0, 0), look.bottom, 'hips', 0.3);
  } else {
    // the belt and its buckle (the DPD's is a duty belt, with a holster and a radio pouch)
    const duty = !!look.badge;
    B.add(tube([{ y: duty ? 0.96 : 0.975, rx: 0.159 * hb, rz: 0.113 }, { y: 1.025, rx: 0.154 * wb + 0.004, rz: 0.11 }], 14), place(0, 0, 0), duty ? '#101215' : (look.belt ?? '#2a211b'), 'hips');
    B.add(new THREE.BoxGeometry(0.04, 0.032, 0.012), place(0, 0.998, 0.117), duty ? '#b9bec6' : '#c9b37a', 'hips', 0);
    if (duty) {
      B.add(new THREE.BoxGeometry(0.05, 0.13, 0.075), place(-0.17 * hb, 0.93, 0.0, 0, 0, 0.05), '#0d0f12', 'hips');
      B.add(new THREE.BoxGeometry(0.045, 0.06, 0.035), place(0.16 * hb, 0.97, 0.05, 0, 0, -0.05), '#0d0f12', 'hips');
    }
  }
  if (look.jacket) {
    const gap = look.vest ? 0.05 : 0.3;
    const coat = scaled([{ y: 0.92, rx: 0.16 * Math.max(wb, hb), rz: 0.112 }, ...torso.slice(0, 7)], 1, look.vest ? 0.02 : 0.013);
    B.add(tube(coat, 16, { arc: [gap, Math.PI * 2 - gap] }), place(0, 0, 0), look.top, 'spine', 0.3);
    if (look.bomber) {
      // a ribbed hem and a knitted collar in a darker shade
      B.add(tube(scaled([{ y: 0.915, rx: 0.155 * wb, rz: 0.108 }, { y: 0.965, rx: 0.152 * wb, rz: 0.106 }], 1, 0.016), 16, { arc: [gap, Math.PI * 2 - gap] }), place(0, 0, 0), darker(look.top), 'spine');
    }
    if (look.lapels) {
      for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(0.05, 0.22, 0.012), place(s * 0.052, 1.34, front(1.34) + 0.02, -0.12, 0, s * -0.32), darker(look.top, 0.12), 'spine');
    }
  }
  // a collar: shirts have one, a bomber has a knitted one, a tee has a plain neckline
  const collar = look.bomber ? darker(look.top) : look.jacket && !look.vest ? look.under : look.top;
  B.add(tube([{ y: 1.465, rx: 0.084, rz: 0.074, z: -0.004 }, { y: 1.53, rx: 0.072, rz: 0.064, z: -0.008 }], 12, { arc: look.tie || look.lapels || look.badge ? [0.35, Math.PI * 2 - 0.35] : null }), place(0, 0, 0), collar, 'spine');
  if (look.tie) {
    B.add(new THREE.BoxGeometry(0.036, 0.25, 0.012), place(0, 1.31, front(1.31) + 0.006, -0.1), look.tie, 'spine', 0);
    B.add(new THREE.BoxGeometry(0.03, 0.03, 0.02), place(0, 1.445, front(1.44) + 0.012), look.tie, 'spine', 0);
  }
  if (look.bowtie) for (const s of [-1, 1]) B.add(ellipsoid(0.024, 0.014, 0.01, 6, 4), place(s * 0.02, 1.46, front(1.46) + 0.022, 0, 0, s * 0.2), look.bowtie, 'spine', 0);
  if (look.badge) {
    // the DPD: a gold badge, a name bar, a shoulder radio and epaulettes
    B.add(new THREE.BoxGeometry(0.05, 0.058, 0.012), place(0.085, 1.34, front(1.34) - 0.008), '#e8c34a', 'spine', 0);
    B.add(new THREE.BoxGeometry(0.06, 0.014, 0.01), place(-0.085, 1.33, front(1.33) - 0.01), '#d9dde3', 'spine', 0);
    B.add(new THREE.BoxGeometry(0.035, 0.06, 0.025), place(-0.11, 1.43, front(1.43) - 0.012), '#0d0f12', 'spine');
    for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(0.06, 0.014, 0.12), place(s * 0.17 * sb, 1.47, -0.005, 0, 0, s * -0.35), darker(look.top, 0.2), 'spine');
  }
}

const ARM = [
  { y: 1.49, rx: 0.022 }, { y: 1.476, rx: 0.05 }, { y: 1.44, rx: 0.058 }, { y: 1.37, rx: 0.054 },
  { y: 1.28, rx: 0.052 }, { y: 1.2, rx: 0.046 }, { y: 1.13, rx: 0.048 }, { y: 1.04, rx: 0.041 },
  { y: 0.96, rx: 0.032 }, { y: 0.935, rx: 0.029 },
].map((r) => ({ ...r, rz: r.rx * 0.94 }));

function addArm(B, look, s, armX, b) {
  const side = s > 0 ? 'L' : 'R';
  const bend = blend(`upperArm${side}`, `lowerArm${side}`, 1.22, 1.15);
  const coat = (look.jacket && !look.vest) || look.badge;
  const sleeveColour = coat ? look.top : look.under;
  const shortSleeves = !coat && look.sleeves === 'short';
  const at = place(armX, 0, 0);
  const arm = scaled(ARM, Math.sqrt(b));
  if (shortSleeves) {
    B.add(tube(arm.slice(1), 8, { capEnd: true }), at, look.skin, bend);
    B.add(tube(scaled([...arm.slice(0, 4), { y: 1.31, rx: 0.06, rz: 0.057 }], 1, 0.012), 9, { capStart: true }), at, sleeveColour, bend, 0.3);
  } else {
    const k = coat ? 1.12 : 1.07;
    B.add(tube(scaled([...arm.slice(0, 8), { y: 0.965, rx: 0.038, rz: 0.036 }], k, 0.002), 9, { capStart: true }), at, sleeveColour, bend, 0.3);
    if (look.bomber) B.add(tube(scaled([{ y: 0.99, rx: 0.037 }, { y: 0.955, rx: 0.035 }], 1, 0.008), 9), at, darker(look.top), `lowerArm${side}`);
    B.add(tube(arm.slice(7), 8, { capEnd: true }), at, look.skin, `lowerArm${side}`);
  }
  // the hand: palm, fingers curled a little, a thumb in front
  const hand = `lowerArm${side}`;
  B.add(ellipsoid(0.022, 0.046, 0.04, 7, 5), place(armX, 0.892, 0.006), look.skin, hand);
  B.add(ellipsoid(0.019, 0.04, 0.035, 7, 5), place(armX - s * 0.002, 0.845, 0.014, 0.15), look.skin, hand);
  B.add(ellipsoid(0.013, 0.028, 0.013, 6, 4), place(armX - s * 0.012, 0.9, 0.038, -0.5, 0, s * 0.3), look.skin, hand);
}

const LEG = [
  { y: 0.98, rx: 0.078 }, { y: 0.9, rx: 0.087 }, { y: 0.78, rx: 0.079 }, { y: 0.66, rx: 0.069 },
  { y: 0.55, rx: 0.058 }, { y: 0.48, rx: 0.054 }, { y: 0.41, rx: 0.056 }, { y: 0.32, rx: 0.059, z: -0.01 },
  { y: 0.22, rx: 0.047 }, { y: 0.13, rx: 0.037 }, { y: 0.085, rx: 0.035 },
];

function addLeg(B, look, s, hb) {
  const side = s > 0 ? 'L' : 'R';
  const bend = blend(`thigh${side}`, `shin${side}`, 0.53, 0.43);
  const at = place(s * 0.1, 0, 0);
  const leg = scaled(LEG, Math.sqrt(hb));
  const bare = look.skirt || look.shorts;
  if (bare) {
    B.add(tube(leg.slice(look.skirt === 'gown' ? 4 : 3), 9), at, look.skin, bend);
    if (look.shorts) B.add(tube(scaled([...leg.slice(0, 4), { y: 0.56, rx: 0.07 }], 1.12, 0.008), 10), at, look.bottom, bend, 0.3);
  } else {
    // trousers fall loose to a hem over the shoe
    B.add(tube(scaled([...leg.slice(0, 10), { y: 0.1, rx: 0.046 }], 1.13, 0.004), 10), at, look.bottom, bend, 0.25);
  }
  // shoes: an upper and a sole that runs round it (white on trainers)
  const shin = `shin${side}`;
  const dress = !isLight(look.shoes) && /^#[0-3]/.test(look.shoes);
  const sole = isLight(look.shoes) ? '#e9e6e0' : dress ? '#151515' : '#f0eee8';
  B.add(ellipsoid(0.052, dress ? 0.044 : 0.052, 0.118, 9, 6), place(s * 0.1, 0.062, 0.046), look.shoes, shin);
  B.add(new THREE.CylinderGeometry(1, 1, 1, 12).scale(0.056, 0.026, 0.132), place(s * 0.1, 0.013, 0.045), sole, shin, 0.1);
}

export function buildHumanoid(look) {
  const B = new SkinnedBuilder(BONES);
  const b = look.build ?? 1;
  const f = look.figure ?? 0; // 0 broad shoulders, 1 narrower shoulders and fuller hips
  const sb = b * (1 - 0.07 * f);
  const wb = b * (1 - 0.1 * f);
  const hb = b * (1 + 0.08 * f);
  const armX = 0.255 * sb;
  addTorso(B, look, sb, wb, hb, f);
  for (const s of [1, -1]) {
    addArm(B, look, s, s * armX, sb);
    addLeg(B, look, s, hb);
  }
  // the neck turns with the head at the top and with the chest at the bottom
  B.add(tube([{ y: 1.44, rx: 0.056, rz: 0.052, z: -0.006 }, { y: 1.53, rx: 0.049, rz: 0.047 }, { y: 1.6, rx: 0.047, rz: 0.045, z: 0.004 }], 10), place(0, 0, 0), look.skin, blend('spine', 'head', 1.5, 1.58));
  addHead(B, look);
  const geo = B.build();

  const rest = { ...REST, upperArmL: [armX, 0.46, 0], upperArmR: [-armX, 0.46, 0] };
  const bones = BONES.map((name) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.fromArray(rest[name]);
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

const PERSON_MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0 });
